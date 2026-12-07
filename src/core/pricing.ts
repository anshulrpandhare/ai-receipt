import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeTokenCostPico } from './money.js';
import type { PriceEntry, PricingTable, ResolvedPrice } from './types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BUNDLED_PRICES_PATH = join(__dirname, '..', '..', 'pricing', 'prices.json');

export function loadBundledPricingTable(customPath?: string): PricingTable {
  const filePath = customPath ?? BUNDLED_PRICES_PATH;
  const raw = readFileSync(filePath, 'utf8');
  return JSON.parse(raw) as PricingTable;
}

export interface PriceResolverOptions {
  table?: PricingTable;
  overrides?: Record<
    string,
    Partial<PriceEntry> & { inputPerMillion: string; outputPerMillion: string }
  >;
}

export class PricingEngine {
  private readonly table: PricingTable;
  private readonly aliasMap = new Map<string, string>();
  private readonly overrides: Record<string, PriceEntry> = {};

  constructor(options: PriceResolverOptions = {}) {
    this.table = options.table ?? loadBundledPricingTable();

    for (const [modelId, entry] of Object.entries(this.table.models)) {
      this.aliasMap.set(modelId.toLowerCase(), modelId);
      for (const alias of entry.aliases ?? []) {
        this.aliasMap.set(alias.toLowerCase(), modelId);
      }
    }

    if (options.overrides) {
      for (const [modelId, ov] of Object.entries(options.overrides)) {
        const base = this.table.models[modelId];
        const merged: PriceEntry = {
          provider: ov.provider ?? base?.provider ?? 'custom',
          displayName: ov.displayName ?? base?.displayName ?? modelId,
          inputPerMillion: ov.inputPerMillion,
          outputPerMillion: ov.outputPerMillion,
          source_url: ov.source_url ?? base?.source_url ?? 'user-override://~/.receipt/config.json',
          retrieved_on: ov.retrieved_on ?? base?.retrieved_on ?? 'local-override',
          isOverride: true,
        };
        const cachedRead = ov.cachedReadPerMillion ?? base?.cachedReadPerMillion;
        if (cachedRead !== undefined) {
          merged.cachedReadPerMillion = cachedRead;
        }
        const cachedWrite = ov.cachedWritePerMillion ?? base?.cachedWritePerMillion;
        if (cachedWrite !== undefined) {
          merged.cachedWritePerMillion = cachedWrite;
        }
        const reasoningAsOutput = ov.reasoningBilledAsOutput ?? base?.reasoningBilledAsOutput;
        if (reasoningAsOutput !== undefined) {
          merged.reasoningBilledAsOutput = reasoningAsOutput;
        }
        this.overrides[modelId.toLowerCase()] = merged;
      }
    }
  }

  public resolveModel(rawModel: string): ResolvedPrice {
    const cleaned = rawModel.trim();
    if (!cleaned) {
      return { status: 'UNKNOWN', canonicalModelId: 'unknown' };
    }
    const lower = cleaned.toLowerCase();

    const override = this.overrides[lower];
    if (override) {
      return { status: 'KNOWN', canonicalModelId: cleaned, entry: override };
    }

    const directId = this.aliasMap.get(lower);
    if (directId && this.table.models[directId]) {
      return { status: 'KNOWN', canonicalModelId: directId, entry: this.table.models[directId] };
    }

    // Match explicit date-suffixed or runtime-effort snapshots (e.g. `-20250514`, `-high`, `-preview`, `-latest`)
    // only when stripping the trailing tag yields an exact known model ID.
    const candidates = new Set<string>();
    const dateStripped = lower.replace(/(?:-\d{8}|-\d{4}-\d{2}-\d{2})$/, '');
    if (dateStripped !== lower) candidates.add(dateStripped);
    const tierStripped = lower.replace(/-(?:high|medium|low|minimal|preview|latest)$/, '');
    if (tierStripped !== lower) candidates.add(tierStripped);
    const bothStripped = tierStripped.replace(/(?:-\d{8}|-\d{4}-\d{2}-\d{2})$/, '');
    if (bothStripped !== lower) candidates.add(bothStripped);

    for (const candidate of candidates) {
      const strippedOverride = this.overrides[candidate];
      if (strippedOverride) {
        return { status: 'KNOWN', canonicalModelId: candidate, entry: strippedOverride };
      }
      const strippedId = this.aliasMap.get(candidate);
      if (strippedId && this.table.models[strippedId]) {
        return {
          status: 'KNOWN',
          canonicalModelId: strippedId,
          entry: this.table.models[strippedId],
        };
      }
    }

    return { status: 'UNKNOWN', canonicalModelId: cleaned };
  }

  public computeCost(
    entry: PriceEntry,
    usage: {
      inputTokens: number;
      outputTokens: number;
      cachedReadTokens: number;
      cachedWriteTokens: number;
      reasoningTokens: number;
      reasoningIncludedInOutput?: boolean;
    }
  ): {
    inputCostPico: bigint;
    outputCostPico: bigint;
    cachedCostPico: bigint;
    totalCostPico: bigint;
  } {
    const inputCostPico = computeTokenCostPico(usage.inputTokens, entry.inputPerMillion);

    const extraReasoning =
      usage.reasoningIncludedInOutput || usage.reasoningTokens <= 0 ? 0 : usage.reasoningTokens;
    const billableOutputTokens = usage.outputTokens + extraReasoning;
    const outputCostPico = computeTokenCostPico(billableOutputTokens, entry.outputPerMillion);

    let cachedCostPico = 0n;
    if (usage.cachedReadTokens > 0) {
      const readRate = entry.cachedReadPerMillion ?? entry.inputPerMillion;
      cachedCostPico += computeTokenCostPico(usage.cachedReadTokens, readRate);
    }
    if (usage.cachedWriteTokens > 0) {
      const writeRate = entry.cachedWritePerMillion ?? entry.inputPerMillion;
      cachedCostPico += computeTokenCostPico(usage.cachedWriteTokens, writeRate);
    }

    return {
      inputCostPico,
      outputCostPico,
      cachedCostPico,
      totalCostPico: inputCostPico + outputCostPico + cachedCostPico,
    };
  }
}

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
  extraModels?: Record<string, PriceEntry>;
  overrides?: Record<
    string,
    Partial<PriceEntry> & { inputPerMillion: string; outputPerMillion: string }
  >;
}

const SUFFIX_RE =
  /(?:-\d{8}|-\d{4}-\d{2}-\d{2}|-tiered-(?:xhigh|high|medium|low)|-(?:tiered|xhigh|high|medium|low|minimal|preview|latest))$/;

export class PricingEngine {
  private readonly models: Record<string, PriceEntry> = {};
  private readonly aliasMap = new Map<string, string>();
  private readonly overrides: Record<string, PriceEntry> = {};

  constructor(options: PriceResolverOptions = {}) {
    const baseTable = options.table ?? loadBundledPricingTable();

    // Load cached/external models first so bundled curated rates always take precedence.
    if (options.extraModels) {
      for (const [modelId, entry] of Object.entries(options.extraModels)) {
        this.registerModel(modelId, entry, false);
      }
    }

    for (const [modelId, entry] of Object.entries(baseTable.models)) {
      this.registerModel(modelId, entry, true);
    }

    if (options.overrides) {
      for (const [modelId, ov] of Object.entries(options.overrides)) {
        const base = this.models[modelId];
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

  private registerModel(modelId: string, entry: PriceEntry, overwrite: boolean): void {
    const keyLower = modelId.toLowerCase();
    if (!overwrite && (this.models[modelId] || this.aliasMap.has(keyLower))) {
      return;
    }
    this.models[modelId] = entry;
    this.aliasMap.set(keyLower, modelId);
    for (const alias of entry.aliases ?? []) {
      const aliasLower = alias.toLowerCase();
      if (overwrite || !this.aliasMap.has(aliasLower)) {
        this.aliasMap.set(aliasLower, modelId);
      }
    }
  }

  private lookupCandidate(candidate: string): ResolvedPrice | undefined {
    const override = this.overrides[candidate];
    if (override) {
      return { status: 'KNOWN', canonicalModelId: candidate, entry: override };
    }
    const id = this.aliasMap.get(candidate);
    if (id && this.models[id]) {
      return { status: 'KNOWN', canonicalModelId: id, entry: this.models[id] };
    }
    return undefined;
  }

  public resolveModel(rawModel: string): ResolvedPrice {
    const cleaned = rawModel.trim();
    if (!cleaned) {
      return { status: 'UNKNOWN', canonicalModelId: 'unknown' };
    }
    const lower = cleaned.toLowerCase();

    const directOverride = this.overrides[lower];
    if (directOverride) {
      return { status: 'KNOWN', canonicalModelId: cleaned, entry: directOverride };
    }
    const directId = this.aliasMap.get(lower);
    if (directId && this.models[directId]) {
      return { status: 'KNOWN', canonicalModelId: directId, entry: this.models[directId] };
    }

    // Build candidate variants: strip provider prefix and iterative effort/tier/date tags
    const bases = [lower];
    const slashIdx = lower.indexOf('/');
    if (slashIdx > 0 && slashIdx < lower.length - 1) {
      bases.push(lower.slice(slashIdx + 1));
    }

    const candidates = new Set<string>(bases);
    for (const base of bases) {
      let current = base;
      for (let i = 0; i < 4; i++) {
        const next = current.replace(SUFFIX_RE, '');
        if (next === current || !next) break;
        candidates.add(next);
        current = next;
      }
    }

    for (const candidate of candidates) {
      const hit = this.lookupCandidate(candidate);
      if (hit) return hit;
    }

    return { status: 'UNKNOWN', canonicalModelId: cleaned };
  }

  /**
   * Lists known pricing entries across bundled catalog, cached public models, and user overrides.
   */
  public listModels(options: { query?: string; provider?: string } = {}): Array<{
    id: string;
    entry: PriceEntry;
    isOverride: boolean;
  }> {
    const merged = new Map<string, { id: string; entry: PriceEntry; isOverride: boolean }>();
    for (const [id, entry] of Object.entries(this.models)) {
      merged.set(id.toLowerCase(), { id, entry, isOverride: false });
    }
    for (const [idLower, entry] of Object.entries(this.overrides)) {
      const existing = merged.get(idLower);
      merged.set(idLower, {
        id: existing?.id ?? idLower,
        entry,
        isOverride: true,
      });
    }

    const q = options.query?.trim().toLowerCase();
    const prov = options.provider?.trim().toLowerCase();

    return Array.from(merged.values())
      .filter((item) => {
        if (prov && item.entry.provider.toLowerCase() !== prov) return false;
        if (!q) return true;
        return (
          item.id.toLowerCase().includes(q) ||
          item.entry.displayName.toLowerCase().includes(q) ||
          item.entry.provider.toLowerCase().includes(q) ||
          (item.entry.aliases ?? []).some((a) => a.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        const pCmp = a.entry.provider.localeCompare(b.entry.provider);
        if (pCmp !== 0) return pCmp;
        return a.id.localeCompare(b.id);
      });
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
    cacheSavingsPico: bigint;
    totalCostPico: bigint;
  } {
    const inputCostPico = computeTokenCostPico(usage.inputTokens, entry.inputPerMillion);

    const extraReasoning =
      usage.reasoningIncludedInOutput || usage.reasoningTokens <= 0 ? 0 : usage.reasoningTokens;
    const billableOutputTokens = usage.outputTokens + extraReasoning;
    const outputCostPico = computeTokenCostPico(billableOutputTokens, entry.outputPerMillion);

    let cachedReadCostPico = 0n;
    if (usage.cachedReadTokens > 0) {
      const readRate = entry.cachedReadPerMillion ?? entry.inputPerMillion;
      cachedReadCostPico = computeTokenCostPico(usage.cachedReadTokens, readRate);
    }
    let cachedWriteCostPico = 0n;
    if (usage.cachedWriteTokens > 0) {
      const writeRate = entry.cachedWritePerMillion ?? entry.inputPerMillion;
      cachedWriteCostPico = computeTokenCostPico(usage.cachedWriteTokens, writeRate);
    }
    const cachedCostPico = cachedReadCostPico + cachedWriteCostPico;

    const uncachedReadPico =
      usage.cachedReadTokens > 0
        ? computeTokenCostPico(usage.cachedReadTokens, entry.inputPerMillion)
        : 0n;
    const cacheSavingsPico =
      uncachedReadPico > cachedReadCostPico ? uncachedReadPico - cachedReadCostPico : 0n;

    return {
      inputCostPico,
      outputCostPico,
      cachedCostPico,
      cacheSavingsPico,
      totalCostPico: inputCostPico + outputCostPico + cachedCostPico,
    };
  }
}

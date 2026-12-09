import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { deduplicateEvents } from '../src/core/dedupe.js';
import {
  mergeBundledPricingCatalog,
  parseLiteLLMCatalog,
  parseOpenRouterCatalog,
  perTokenToPerMillionString,
  syncOnlinePrices,
} from '../src/core/online-pricing.js';
import { PricingEngine } from '../src/core/pricing.js';
import type { UsageEvent } from '../src/core/types.js';
import { generateSessionReceipt } from '../src/service.js';

describe('PricingEngine, online catalog sync, and deduplication', () => {
  it('resolves exact model IDs, aliases, provider prefixes, and chained tier/date suffixes', () => {
    const engine = new PricingEngine({
      extraModels: {
        'google/gemini-4-hydrogen': {
          provider: 'google',
          displayName: 'Google: Gemini 4 Hydrogen',
          inputPerMillion: '1.50',
          outputPerMillion: '7.50',
          cachedReadPerMillion: '0.075',
          cachedWritePerMillion: '0.083333',
          source_url: 'https://openrouter.ai/api/v1/models',
          retrieved_on: '2026-12-08',
          aliases: ['gemini-4-hydrogen'],
        },
      },
    });
    expect(engine.resolveModel('claude-sonnet-4').status).toBe('KNOWN');
    expect(engine.resolveModel('claude-sonnet-4-20250514').canonicalModelId).toBe(
      'claude-sonnet-4'
    );
    expect(engine.resolveModel('gpt-4o-2024-11-20').canonicalModelId).toBe('gpt-4o');
    expect(engine.resolveModel('gemini-2.5-pro').status).toBe('KNOWN');
    expect(engine.resolveModel('gpt-5.3-codex-high').canonicalModelId).toBe('gpt-5.3-codex');
    expect(engine.resolveModel('gemini-3-flash-preview').canonicalModelId).toBe('gemini-3-flash');
    expect(engine.resolveModel('deepseek-flash').status).toBe('KNOWN');
    expect(engine.resolveModel('gemini-4-hydrogen-tiered-high').canonicalModelId).toBe(
      'google/gemini-4-hydrogen'
    );
    expect(engine.resolveModel('gemini-4-hydrogen-xhigh').canonicalModelId).toBe(
      'google/gemini-4-hydrogen'
    );
    expect(engine.resolveModel('gemini-4-hydrogen-tiered-xhigh').canonicalModelId).toBe(
      'google/gemini-4-hydrogen'
    );
  });

  it('converts per-token USD strings to exact per-million decimals and parses catalogs', () => {
    expect(perTokenToPerMillionString('0.0000015')).toBe('1.50');
    expect(perTokenToPerMillionString('0.00000025')).toBe('0.25');
    expect(perTokenToPerMillionString('0.0000000833333333')).toBe('0.083333');
    expect(perTokenToPerMillionString('2e-6')).toBe('2.00');
    expect(perTokenToPerMillionString('-0.1')).toBeUndefined();

    const orModels = parseOpenRouterCatalog(
      {
        data: [
          {
            id: 'nvidia/nemotron-3-ultra-550b-a55b',
            name: 'NVIDIA: Nemotron 3 Ultra',
            pricing: {
              prompt: '0.00000025',
              completion: '0.000002',
              input_cache_read: '0.0000001',
            },
          },
          {
            id: 'nvidia/nemotron-3.5-super-vl',
            name: 'NVIDIA: Nemotron 3.5 Super VL',
            hugging_face_id: 'nvidia/NVIDIA-Nemotron-3.5-Super-VL-120B-A12B-BF16',
            pricing: {
              prompt: '0.00000015',
              completion: '0.00000047',
            },
          },
          {
            id: 'nvidia/nemotron-3-ultra-550b-a55b:free',
            pricing: { prompt: '0', completion: '0' },
          },
        ],
      },
      '2026-12-08'
    );
    expect(orModels['nvidia/nemotron-3-ultra-550b-a55b']?.inputPerMillion).toBe('0.25');
    expect(orModels['nvidia/nemotron-3-ultra-550b-a55b']?.aliases).toContain(
      'nemotron-3-ultra-550b-a55b'
    );
    expect(orModels['nvidia/nemotron-3.5-super-vl']?.aliases).toContain(
      'nvidia/nemotron-3.5-super-vl-120b-a12b'
    );

    const liteModels = parseLiteLLMCatalog(
      {
        sample_spec: { input_cost_per_token: 0.1 },
        'custom-vendor/model-x': {
          input_cost_per_token: 0.000003,
          output_cost_per_token: 0.000015,
          litellm_provider: 'custom-vendor',
        },
      },
      '2026-12-08'
    );
    expect(liteModels['custom-vendor/model-x']?.outputPerMillion).toBe('15.00');
  });

  it('auto-fetches unknown model pricing into cache and respects offline mode', async () => {
    const sandbox = mkdtempSync(join(tmpdir(), 'receipt-online-price-'));
    try {
      const mockFetch = async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            {
              id: 'nvidia/nemotron-3-ultra-550b-a55b',
              name: 'NVIDIA: Nemotron 3 Ultra 550B',
              pricing: {
                prompt: '0.00000025',
                completion: '0.000002',
                input_cache_read: '0.0000001',
              },
            },
          ],
        }),
      });

      const cache = await syncOnlinePrices({ homeDir: sandbox, fetchFn: mockFetch });
      expect(Object.keys(cache.models)).toContain('nvidia/nemotron-3-ultra-550b-a55b');

      // Offline receipt should still resolve from ~/.receipt/price-cache.json even if network is disabled
      const fromCache = await generateSessionReceipt({
        host: 'deepseek-harness',
        filePath: resolve('fixtures', 'deepseek-harness-session.jsonl'),
        homeDir: sandbox,
        offline: true,
      });
      const nemotronLine = fromCache.lineItems.find((m) =>
        m.model.includes('nemotron-3-ultra-550b-a55b')
      );
      expect(nemotronLine?.costStatus).toBe('KNOWN');
      expect(fromCache.unknownModels).toHaveLength(0);
    } finally {
      rmSync(sandbox, { recursive: true, force: true });
    }

    // Automatic online resolution when unknown model appears and cache does not exist yet
    const autoSandbox = mkdtempSync(join(tmpdir(), 'receipt-auto-online-'));
    try {
      const autoFetched = await generateSessionReceipt({
        host: 'deepseek-harness',
        filePath: resolve('fixtures', 'deepseek-harness-session.jsonl'),
        homeDir: autoSandbox,
        priceFetchFn: async () => ({
          ok: true,
          status: 200,
          json: async () => ({
            data: [
              {
                id: 'nvidia/nemotron-3-ultra-550b-a55b',
                pricing: { prompt: '0.00000025', completion: '0.000002' },
              },
            ],
          }),
        }),
      });
      expect(autoFetched.unknownModels).toHaveLength(0);
      expect(autoFetched.totals.grandTotalPico > 0n).toBe(true);
    } finally {
      rmSync(autoSandbox, { recursive: true, force: true });
    }
  });

  it('returns UNKNOWN for unverified/unlisted models without guessing', () => {
    const engine = new PricingEngine();
    const res = engine.resolveModel('my-private-finetune-v9');
    expect(res.status).toBe('UNKNOWN');
    expect(res.entry).toBeUndefined();
    expect(engine.resolveModel('').status).toBe('UNKNOWN');
  });

  it('applies user price overrides cleanly', () => {
    const engine = new PricingEngine({
      overrides: {
        'custom-local-llm': {
          provider: 'local',
          displayName: 'Custom LLM',
          inputPerMillion: '0.50',
          outputPerMillion: '1.50',
          cachedReadPerMillion: '0.05',
          cachedWritePerMillion: '0.60',
          reasoningBilledAsOutput: true,
        },
      },
    });
    const res = engine.resolveModel('custom-local-llm-20261201');
    expect(res.status).toBe('KNOWN');
    expect(res.entry?.isOverride).toBe(true);
    const cost = engine.computeCost(res.entry!, {
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
      cachedReadTokens: 1_000_000,
      cachedWriteTokens: 1_000_000,
      reasoningTokens: 0,
    });
    expect(cost.totalCostPico).toBe(2_650_000_000_000n);
  });

  it('bills separate reasoning tokens for Gemini/OpenCode but avoids double-counting Codex/Claude', () => {
    const engine = new PricingEngine();
    const gemini = engine.resolveModel('gemini-2.5-pro').entry!;
    const separate = engine.computeCost(gemini, {
      inputTokens: 1_000_000,
      outputTokens: 500_000,
      cachedReadTokens: 0,
      cachedWriteTokens: 0,
      reasoningTokens: 500_000,
      reasoningIncludedInOutput: false,
    });
    // Input $1.25 + (500k + 500k) output @ $10.00 = $11.25
    expect(separate.totalCostPico).toBe(11_250_000_000_000n);

    const included = engine.computeCost(gemini, {
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
      cachedReadTokens: 0,
      cachedWriteTokens: 0,
      reasoningTokens: 500_000,
      reasoningIncludedInOutput: true,
    });
    expect(included.totalCostPico).toBe(11_250_000_000_000n);
  });

  it('deduplicates streaming chunks by keeping the highest-token final chunk', () => {
    const base: Omit<UsageEvent, 'outputTokens'> = {
      dedupeKey: 'claude-code:s1:req_1',
      host: 'claude-code',
      sessionId: 's1',
      projectName: 'proj',
      timestamp: '2026-12-01T10:00:00Z',
      model: 'claude-sonnet-4',
      calls: 1,
      inputTokens: 1000,
      cachedReadTokens: 0,
      cachedWriteTokens: 0,
      reasoningTokens: 0,
      subagentTokens: 0,
      toolTokens: 0,
      accuracy: 'EXACT',
    };
    const deduped = deduplicateEvents([
      { ...base, outputTokens: 25 },
      { ...base, outputTokens: 310 },
      { ...base, outputTokens: 120 }, // out-of-order partial chunk should not overwrite 310
    ]);
    expect(deduped).toHaveLength(1);
    expect(deduped[0]!.outputTokens).toBe(310);
  });

  it('lists catalog models with filters, computes cache savings, and merges catalog refreshes cleanly', () => {
    const engine = new PricingEngine({
      overrides: {
        'custom-local-model': {
          provider: 'custom',
          displayName: 'Custom Local',
          inputPerMillion: '2.00',
          outputPerMillion: '8.00',
        },
      },
    });
    const claudeModels = engine.listModels({ query: 'sonnet', provider: 'anthropic' });
    expect(claudeModels.some((m) => m.id === 'claude-sonnet-4')).toBe(true);
    const customList = engine.listModels({ provider: 'custom' });
    expect(customList[0]?.isOverride).toBe(true);

    const sonnet = engine.resolveModel('claude-sonnet-4').entry!;
    const cost = engine.computeCost(sonnet, {
      inputTokens: 1_000_000,
      outputTokens: 0,
      cachedReadTokens: 1_000_000,
      cachedWriteTokens: 0,
      reasoningTokens: 0,
      reasoningIncludedInOutput: true,
    });
    // Cached read @ $0.30 vs input @ $3.00 -> saves $2.70 = 2.7e12 picoUsd
    expect(cost.cachedCostPico).toBe(300_000_000_000n);
    expect(cost.cacheSavingsPico).toBe(2_700_000_000_000n);

    const baseTable = {
      schemaVersion: 2,
      currency: 'USD' as const,
      updatedAt: '2026-12-01',
      models: {
        'claude-sonnet-4': {
          provider: 'anthropic',
          displayName: 'Claude Sonnet 4',
          inputPerMillion: '3.00',
          outputPerMillion: '15.00',
          cachedReadPerMillion: '0.30',
          source_url: 'https://anthropic.com/pricing',
          retrieved_on: '2026-12-01',
        },
      },
    };
    const merged = mergeBundledPricingCatalog(
      baseTable,
      {
        'anthropic/claude-sonnet-4': {
          provider: 'anthropic',
          displayName: 'Claude Sonnet 4 (OR)',
          inputPerMillion: '3',
          outputPerMillion: '15.0',
          cachedReadPerMillion: '0.3',
          source_url: 'https://openrouter.ai',
          retrieved_on: '2026-12-08',
        },
        'openai/gpt-5-mini': {
          provider: 'openai',
          displayName: 'GPT-5 Mini',
          inputPerMillion: '0.25',
          outputPerMillion: '2.00',
          source_url: 'https://openrouter.ai',
          retrieved_on: '2026-12-08',
        },
        'openai/gpt-5:free': {
          provider: 'openai',
          displayName: 'Free Variant Ignored',
          inputPerMillion: '0.00',
          outputPerMillion: '0.00',
          source_url: 'https://openrouter.ai',
          retrieved_on: '2026-12-08',
        },
      },
      '2026-12-08'
    );
    // Numerically identical sonnet rate should not count as an update; gpt-5-mini flagship added; :free skipped
    expect(merged.updatedCount).toBe(0);
    expect(merged.addedCount).toBe(1);
    expect(merged.table.models['claude-sonnet-4']?.displayName).toBe('Claude Sonnet 4');
    expect(merged.table.models['gpt-5-mini']?.inputPerMillion).toBe('0.25');
    expect(merged.table.models['gpt-5:free']).toBeUndefined();
    expect(merged.table.updatedAt).toBe('2026-12-08');
  });
});

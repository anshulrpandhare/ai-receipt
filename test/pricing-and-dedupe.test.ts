import { describe, expect, it } from 'vitest';
import { deduplicateEvents } from '../src/core/dedupe.js';
import { PricingEngine } from '../src/core/pricing.js';
import type { UsageEvent } from '../src/core/types.js';

describe('PricingEngine and deduplication', () => {
  it('resolves exact model IDs, aliases, dated snapshots, and effort suffixes', () => {
    const engine = new PricingEngine();
    expect(engine.resolveModel('claude-sonnet-4').status).toBe('KNOWN');
    expect(engine.resolveModel('claude-sonnet-4-20250514').canonicalModelId).toBe(
      'claude-sonnet-4'
    );
    expect(engine.resolveModel('gpt-4o-2024-11-20').canonicalModelId).toBe('gpt-4o');
    expect(engine.resolveModel('gemini-2.5-pro').status).toBe('KNOWN');
    expect(engine.resolveModel('gpt-5.3-codex-high').canonicalModelId).toBe('gpt-5.3-codex');
    expect(engine.resolveModel('gemini-3-flash-preview').canonicalModelId).toBe('gemini-3-flash');
    expect(engine.resolveModel('deepseek-flash').status).toBe('KNOWN');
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
});

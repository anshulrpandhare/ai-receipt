import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadUserConfig, saveUserConfig, setUserConfigKey } from '../src/config/config.js';
import { parseTriggerInput } from '../src/triggers/parser.js';

describe('Triggers and User Config', () => {
  it('parses !receipt, @receipt, and #receipt triggers with audit windows and formats', () => {
    expect(parseTriggerInput('!receipt')).toEqual({
      matched: true,
      prefix: '!receipt',
      mode: 'receipt',
      allHosts: false,
    });
    expect(parseTriggerInput('!receipt functions')).toEqual({
      matched: true,
      prefix: '!receipt',
      mode: 'functions',
    });
    expect(parseTriggerInput('!receipt funcions')).toEqual({
      matched: true,
      prefix: '!receipt',
      mode: 'functions',
    });
    expect(parseTriggerInput('!receipt projects')).toEqual({
      matched: true,
      prefix: '!receipt',
      mode: 'projects',
      allHosts: false,
    });
    expect(parseTriggerInput('!receipt projects all')).toEqual({
      matched: true,
      prefix: '!receipt',
      mode: 'projects',
      allHosts: true,
    });
    expect(parseTriggerInput('!receipt project legacy-app')).toEqual({
      matched: true,
      prefix: '!receipt',
      mode: 'receipt',
      projectName: 'legacy-app',
      allHosts: false,
    });
    expect(parseTriggerInput('@receipt html')).toEqual({
      matched: true,
      prefix: '@receipt',
      mode: 'receipt',
      allHosts: false,
      format: 'html',
    });
    expect(parseTriggerInput('#receipt audit week')).toEqual({
      matched: true,
      prefix: '#receipt',
      mode: 'audit',
      windowExpr: 'week',
      allHosts: false,
    });
    expect(parseTriggerInput('!receipt audit week all')).toEqual({
      matched: true,
      prefix: '!receipt',
      mode: 'audit',
      windowExpr: 'week',
      allHosts: true,
    });
    expect(parseTriggerInput('!receipt audit all')).toEqual({
      matched: true,
      prefix: '!receipt',
      mode: 'audit',
      windowExpr: 'all',
      allHosts: false,
    });
    expect(parseTriggerInput('!receipt audit last 7 days --format png')).toEqual({
      matched: true,
      prefix: '!receipt',
      mode: 'audit',
      windowExpr: 'last 7 days',
      allHosts: false,
      format: 'png',
    });
    expect(parseTriggerInput('!receipt audit 2026-12-01..2026-12-07 pdf')).toEqual({
      matched: true,
      prefix: '!receipt',
      mode: 'audit',
      windowExpr: '2026-12-01..2026-12-07',
      allHosts: false,
      format: 'pdf',
    });
    expect(parseTriggerInput('hello world').matched).toBe(false);
    expect(parseTriggerInput('@receipt', '!receipt').matched).toBe(false);
    expect(parseTriggerInput('!receipt csv').format).toBe('csv');
    expect(parseTriggerInput('@receipt md').format).toBe('md');
    expect(parseTriggerInput('!receipt export')).toEqual({
      matched: true,
      prefix: '!receipt',
      mode: 'export',
      allHosts: false,
    });
    expect(parseTriggerInput('!receipt export week all')).toEqual({
      matched: true,
      prefix: '!receipt',
      mode: 'export',
      windowExpr: 'week',
      allHosts: true,
    });
    expect(parseTriggerInput('!receipt full')).toEqual({
      matched: true,
      prefix: '!receipt',
      mode: 'functions',
      unrecognizedCommand: 'full',
    });
    expect(parseTriggerInput('!receipt --unknown')).toEqual({
      matched: true,
      prefix: '!receipt',
      mode: 'functions',
      unrecognizedCommand: '--unknown',
    });
    expect(parseTriggerInput('!receipt can you calculate how much this costs?')).toEqual({
      matched: true,
      prefix: '!receipt',
      mode: 'receipt',
      allHosts: false,
      trailingText: 'can you calculate how much this costs?',
    });
    expect(parseTriggerInput('!receipt calculate total cost for today')).toEqual({
      matched: true,
      prefix: '!receipt',
      mode: 'receipt',
      allHosts: false,
      trailingText: 'calculate total cost for today',
    });
  });

  it('loads defaults, ~/.receipt/config.json, and extensionless ~/.receipt/config', () => {
    const home = mkdtempSync(join(tmpdir(), 'receipt-cfg-'));
    try {
      const def = loadUserConfig(home);
      expect(def.trigger).toBe('!receipt');
      expect(def.currency.code).toBe('USD');

      // Write extensionless ~/.receipt/config
      mkdirSync(join(home, '.receipt'), { recursive: true });
      writeFileSync(
        join(home, '.receipt', 'config'),
        JSON.stringify({
          trigger: '@receipt',
          weekStartsOn: 'sunday',
          currency: { code: 'EUR', symbol: '€', exchangeRate: '0.92' },
          priceOverrides: {
            'custom-x': { inputPerMillion: '1.00', outputPerMillion: '2.00' },
          },
        })
      );

      const loaded = loadUserConfig(home);
      expect(loaded.trigger).toBe('@receipt');
      expect(loaded.weekStartsOn).toBe('sunday');
      expect(loaded.currency.code).toBe('EUR');
      expect(loaded.priceOverrides['custom-x']?.inputPerMillion).toBe('1.00');

      const savedPath = saveUserConfig(loaded, home);
      expect(savedPath.endsWith('config.json')).toBe(true);
      writeFileSync(
        join(home, '.receipt', 'config.json'),
        JSON.stringify({
          budget: { dailyUsd: '5.00', weeklyUsd: '25.00' },
          onlinePricing: { enabled: false, ttlHours: 12 },
        })
      );
      const custom = loadUserConfig(home);
      expect(custom.budget?.dailyUsd).toBe('5.00');
      expect(custom.onlinePricing.enabled).toBe(false);
      expect(custom.onlinePricing.ttlHours).toBe(12);

      const { config: updated } = setUserConfigKey('budget.dailyUsd', '15.50', home);
      expect(updated.budget?.dailyUsd).toBe('15.50');
      setUserConfigKey('currency.code', 'eur', home);
      setUserConfigKey('currency.symbol', '€', home);
      setUserConfigKey('currency.exchangeRate', '0.92', home);
      setUserConfigKey('budget.dailyUsd', 'off', home);
      const reloaded = loadUserConfig(home);
      expect(reloaded.currency.code).toBe('EUR');
      expect(reloaded.currency.exchangeRate).toBe('0.92');
      expect(reloaded.budget?.dailyUsd).toBeUndefined();
      expect(() => setUserConfigKey('unknown.key', '1', home)).toThrow();
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
});

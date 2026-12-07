import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadUserConfig, saveUserConfig } from '../src/config/config.js';
import { parseTriggerInput } from '../src/triggers/parser.js';

describe('Triggers and User Config', () => {
  it('parses !receipt, @receipt, and #receipt triggers with audit windows and formats', () => {
    expect(parseTriggerInput('!receipt')).toEqual({
      matched: true,
      prefix: '!receipt',
      mode: 'receipt',
    });
    expect(parseTriggerInput('@receipt html')).toEqual({
      matched: true,
      prefix: '@receipt',
      mode: 'receipt',
      format: 'html',
    });
    expect(parseTriggerInput('#receipt audit week')).toEqual({
      matched: true,
      prefix: '#receipt',
      mode: 'audit',
      windowExpr: 'week',
    });
    expect(parseTriggerInput('!receipt audit last 7 days --format png')).toEqual({
      matched: true,
      prefix: '!receipt',
      mode: 'audit',
      windowExpr: 'last 7 days',
      format: 'png',
    });
    expect(parseTriggerInput('!receipt audit 2026-12-01..2026-12-07 pdf')).toEqual({
      matched: true,
      prefix: '!receipt',
      mode: 'audit',
      windowExpr: '2026-12-01..2026-12-07',
      format: 'pdf',
    });
    expect(parseTriggerInput('hello world').matched).toBe(false);
    expect(parseTriggerInput('@receipt', '!receipt').matched).toBe(false);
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
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
});

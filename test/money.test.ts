import { describe, expect, it } from 'vitest';
import {
  PICO_PER_USD,
  computeTokenCostPico,
  convertPicoCurrency,
  formatMoney,
  parseDecimalToScaledInt,
  perMillionToPicoPerToken,
} from '../src/core/money.js';

describe('money math (exact bigint pico-dollars)', () => {
  it('converts per-million rates to exact pico-dollars per token', () => {
    expect(perMillionToPicoPerToken('3.00')).toBe(3_000_000n);
    expect(perMillionToPicoPerToken('0.005')).toBe(5_000n);
    expect(perMillionToPicoPerToken('0.075')).toBe(75_000n);
    expect(perMillionToPicoPerToken('0')).toBe(0n);
  });

  it('handles zero usage and huge usage without floating-point drift', () => {
    expect(computeTokenCostPico(0, '15.00')).toBe(0n);
    // 500,000,000 tokens at $15.00 / 1M = $7,500.00 exactly
    const huge = computeTokenCostPico(500_000_000, '15.00');
    expect(huge).toBe(7_500n * PICO_PER_USD);
    expect(formatMoney(huge)).toBe('$7,500.00');
  });

  it('avoids 0.1 + 0.2 floating-point inaccuracies across micro-transactions', () => {
    // 100,000 tokens at $1.00 / 1M = $0.10; 200,000 tokens at $1.00 / 1M = $0.20
    const a = computeTokenCostPico(100_000, '1.00');
    const b = computeTokenCostPico(200_000, '1.00');
    expect(a + b).toBe(300_000_000_000n);
    expect(formatMoney(a + b)).toBe('$0.30');
  });

  it('uses half-up rounding and expands to 4 decimals for tiny non-zero sub-cent totals', () => {
    // $0.0050 -> rounds half-up to $0.01
    expect(formatMoney(5_000_000_000n)).toBe('$0.01');
    // $0.0049 -> < 0.005 so expands to 4 decimals: $0.0049
    expect(formatMoney(4_900_000_000n)).toBe('$0.0049');
    // Explicit 2 decimals rounds $0.0049 -> $0.00
    expect(formatMoney(4_900_000_000n, { code: 'USD', symbol: '$', exchangeRate: '1' }, 2)).toBe(
      '$0.00'
    );
    // Zero stays $0.00
    expect(formatMoney(0n)).toBe('$0.00');
  });

  it('converts currencies using user-supplied decimal string exchange rates', () => {
    const usd = 10n * PICO_PER_USD;
    const eur = convertPicoCurrency(usd, '0.92');
    expect(eur).toBe(9_200_000_000_000n);
    expect(formatMoney(usd, { code: 'EUR', symbol: '€', exchangeRate: '0.92' })).toBe('€9.20');
  });

  it('throws clear errors on invalid decimals, negative tokens, or zero exchange rate', () => {
    expect(() => parseDecimalToScaledInt('-1.5', 6)).toThrow();
    expect(() => parseDecimalToScaledInt('1.1234567', 6)).toThrow();
    expect(() => computeTokenCostPico(-5, '1.00')).toThrow();
    expect(() => convertPicoCurrency(100n, '0')).toThrow();
  });
});

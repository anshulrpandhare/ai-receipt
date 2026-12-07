import type { CurrencySpec } from './types.js';

/** 1 USD = 10^12 pico-dollars. Allows exact integer pricing down to $0.000001 / 1M tokens. */
export const PICO_PER_USD = 1_000_000_000_000n;
const RATE_SCALE = 1_000_000_000n; // 10^9 for exchange rates

export const DEFAULT_CURRENCY: CurrencySpec = {
  code: 'USD',
  symbol: '$',
  exchangeRate: '1',
  decimals: 2,
};

export const ROUNDING_RULE =
  'Exact integer pico-dollar (10^-12 USD) math; half-up rounding on display (2 decimals, 4 if non-zero < 0.01).';

/**
 * Parses a non-negative decimal string (e.g. "3.00", "0.075") into an integer scaled by 10^scaleDigits.
 * Throws a descriptive error on invalid input. Never uses floating-point math.
 */
export function parseDecimalToScaledInt(raw: string, scaleDigits: number): bigint {
  const trimmed = raw.trim();
  if (!/^\d+(?:\.\d+)?$/.test(trimmed)) {
    throw new Error(`Invalid non-negative decimal money/rate value: "${raw}"`);
  }
  const [wholePart = '0', fracPart = ''] = trimmed.split('.');
  if (fracPart.length > scaleDigits) {
    throw new Error(
      `Decimal precision exceeds maximum ${scaleDigits} fractional digits for "${raw}"`
    );
  }
  const paddedFrac = fracPart.padEnd(scaleDigits, '0');
  return BigInt(wholePart) * 10n ** BigInt(scaleDigits) + BigInt(paddedFrac || '0');
}

/**
 * Converts a USD price-per-million-tokens string into pico-dollars per single token.
 * Since 1 USD = 10^12 pico-dollars and 1M = 10^6 tokens, $1.00 / 1M tokens = 10^6 pico-dollars/token.
 */
export function perMillionToPicoPerToken(perMillionStr: string): bigint {
  return parseDecimalToScaledInt(perMillionStr, 6);
}

/**
 * Computes exact cost in pico-dollars for a non-negative integer token count and a per-million rate string.
 */
export function computeTokenCostPico(tokens: number, perMillionStr: string): bigint {
  if (!Number.isFinite(tokens) || tokens < 0) {
    throw new Error(`Token count must be a non-negative finite number, got ${tokens}`);
  }
  const intTokens = BigInt(Math.trunc(tokens));
  return intTokens * perMillionToPicoPerToken(perMillionStr);
}

/**
 * Converts a USD pico-dollar amount to target currency pico-units using a decimal exchange rate string.
 */
export function convertPicoCurrency(picoUsd: bigint, exchangeRateStr: string): bigint {
  const rateScaled = parseDecimalToScaledInt(exchangeRateStr, 9);
  if (rateScaled === 0n) {
    throw new Error('Currency exchangeRate must be greater than zero.');
  }
  if (rateScaled === RATE_SCALE) {
    return picoUsd;
  }
  const product = picoUsd * rateScaled;
  const half = RATE_SCALE / 2n;
  return product >= 0n ? (product + half) / RATE_SCALE : (product - half) / RATE_SCALE;
}

/**
 * Formats an integer pico-dollar amount into a currency string using half-up rounding.
 */
export function formatMoney(
  picoUsd: bigint,
  currency: CurrencySpec = DEFAULT_CURRENCY,
  explicitDecimals?: number
): string {
  const converted = convertPicoCurrency(picoUsd, currency.exchangeRate);
  const sign = converted < 0n ? '-' : '';
  const absPico = converted < 0n ? -converted : converted;

  const baseDecimals = explicitDecimals ?? currency.decimals ?? 2;
  let decimals = baseDecimals;
  if (explicitDecimals === undefined && absPico > 0n) {
    const oneCentThreshold = PICO_PER_USD / 10n ** BigInt(baseDecimals);
    // Half-up threshold at 0.5 of the lowest displayed unit
    if (absPico < oneCentThreshold / 2n && baseDecimals < 4) {
      decimals = 4;
    }
  }

  const divisor = PICO_PER_USD / 10n ** BigInt(decimals);
  const roundedUnits = (absPico + divisor / 2n) / divisor;
  const scaleFactor = 10n ** BigInt(decimals);
  const whole = roundedUnits / scaleFactor;
  const frac = roundedUnits % scaleFactor;

  const wholeFormatted = formatWithCommas(whole);
  const fracFormatted = decimals > 0 ? `.${frac.toString().padStart(decimals, '0')}` : '';
  return `${sign}${currency.symbol}${wholeFormatted}${fracFormatted}`;
}

export function formatWithCommas(n: bigint | number): string {
  const str = typeof n === 'bigint' ? n.toString() : Math.trunc(n).toString();
  return str.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

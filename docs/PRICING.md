# Pricing Engine & Manual Price Updates

## Philosophy: Accuracy & Zero Silent Guessing

Receipt resolves prices in the following deterministic order:

1. **User Overrides (`~/.receipt/config.json`)**: Highest priority custom per-million rates.
2. **Bundled Verified Table ([`pricing/prices.json`](../pricing/prices.json))**: Curated official provider pricing with `source_url` and `retrieved_on`.
3. **Cached Public Catalogs (`~/.receipt/price-cache.json`)**: Automatically synced read-only from public model price JSON catalogs (`https://openrouter.ai/api/v1/models`, fallback to LiteLLM's public JSON) whenever an unlisted model ID appears (24h cache TTL; zero user/prompt/model-query telemetry sent). Disable anytime with `--offline`, `RECEIPT_OFFLINE=1`, or `"onlinePricing": false`.
4. **`PRICE UNKNOWN` Safeguard**: If a private or custom model still does not match any override, bundled entry, or public catalog, Receipt displays **`PRICE UNKNOWN`**, excludes that model from the currency subtotal and grand total, and prints a visible warning. It **never** falls back to a guessed rate.

Run `receipt pricing sync` (or `receipt pricing sync --all` to also merge LiteLLM) to refresh the local cache manually, `receipt models [query]` to inspect rates per 1M tokens (`--provider`, `--json`), or `receipt estimate [query] --in 500k --output 50k` to estimate workload cost across models.

---

## Exact Money Arithmetic

All calculations use JavaScript `bigint` in **pico-dollars** (`1 USD = 10^12 pico-dollars`):

- A rate of `$1.00 / 1M tokens` equals `1_000_000n` pico-dollars per token.
- Even fractional-cent rates like `$0.005 / 1M tokens` equal `5_000n` pico-dollars per token with zero floating-point error.
- **Rounding Rule** (printed on every receipt): Half-up rounding is applied **only at display formatting time** to 2 decimal places (expanding to 4 decimal places when non-zero amounts are smaller than half of the smallest 2-decimal unit).

---

## Automated & Manual Catalog Updates (`pricing/prices.json`)

The bundled pricing catalog is refreshed weekly via `.github/workflows/refresh-prices.yml` (calling `scripts/refresh-bundled-prices.mjs`) which opens a tested PR whenever upstream rates change, and you can also update entries manually via pull request:

1. Check the official pricing page for each provider (`https://www.anthropic.com/pricing`, `https://openai.com/api/pricing`, `https://ai.google.dev/gemini-api/docs/pricing`).
2. Update or add entries in `pricing/prices.json` with string decimal rates (`"inputPerMillion"`, `"outputPerMillion"`, optional `"cachedReadPerMillion"` / `"cachedWritePerMillion"`), `source_url`, and today's `retrieved_on` date (`YYYY-MM-DD`).
3. Update top-level `"updatedAt"` in `pricing/prices.json`.
4. Run `npm run typecheck && npm test` (note: update golden snapshots only if sample fixture rates changed, and review the diff carefully).

---

## User Price Overrides (`~/.receipt/config.json`)

Users can define custom rates or override bundled rates locally in `~/.receipt/config.json` (or `~/.receipt/config`):

```json
{
  "priceOverrides": {
    "my-custom-model": {
      "displayName": "My Custom Model",
      "provider": "custom",
      "inputPerMillion": "1.50",
      "outputPerMillion": "6.00",
      "cachedReadPerMillion": "0.15"
    }
  }
}
```

Overridden rates are annotated on the receipt (`* rate from user config override`).

# Pricing Engine & Manual Price Updates

## Philosophy: Accuracy & Zero Silent Guessing

Receipt uses a static, versioned pricing table at [`pricing/prices.json`](../pricing/prices.json).

- **No Live Price Lookups**: Receipt never queries provider APIs or scraping endpoints.
- **Provenance Per Model**: Every entry in `pricing/prices.json` records `source_url` and `retrieved_on` (ISO date).
- **Unknown Models**: If a transcript uses a model not present in `pricing/prices.json` or `~/.receipt/config.json` overrides, Receipt displays **`PRICE UNKNOWN`**, excludes that model from the currency subtotal and grand total, and prints a visible warning. It **never** falls back to a guessed rate.

---

## Exact Money Arithmetic

All calculations use JavaScript `bigint` in **pico-dollars** ($1\text{ USD} = 10^{12}\text{ pico-dollars}$):

- A rate of `$1.00 / 1M tokens` equals `1_000_000n` pico-dollars per token.
- Even fractional-cent rates like `$0.005 / 1M tokens` equal `5_000n` pico-dollars per token—zero floating-point error.
- **Rounding Rule** (printed on every receipt): Half-up rounding is applied **only at display formatting time** to 2 decimal places (expanding to 4 decimal places when non-zero amounts are smaller than half of the smallest 2-decimal unit).

---

## Manual Process for Updating `pricing/prices.json`

Prices are updated **manually** via pull request—never via automated runtime downloads:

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

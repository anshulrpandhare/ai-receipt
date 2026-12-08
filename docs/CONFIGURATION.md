# Configuration

Receipt reads optional user configuration from `~/.receipt/config.json` (or `~/.receipt/config`).

Run `receipt config init` to write a default configuration file, or update settings directly from terminal with `receipt config set <key> <value>` (for example `receipt config set budget.dailyUsd 10.00` or `receipt config set currency.code EUR`).

---

## Full Schema

```json
{
  "trigger": "!receipt",
  "currency": {
    "code": "USD",
    "symbol": "$",
    "exchangeRate": "1",
    "decimals": 2
  },
  "weekStartsOn": "monday",
  "defaultTheme": "default",
  "outputDir": "~/.receipt/output",
  "onlinePricing": {
    "enabled": true,
    "ttlHours": 24
  },
  "budget": {
    "dailyUsd": "5.00",
    "weeklyUsd": "25.00",
    "monthlyUsd": "100.00"
  },
  "priceOverrides": {
    "custom-model-v1": {
      "displayName": "Custom Model v1",
      "provider": "custom",
      "inputPerMillion": "1.20",
      "outputPerMillion": "4.80",
      "cachedReadPerMillion": "0.12"
    }
  }
}
```

---

## Options

| Key                     | Default                 | Description                                                                                       |
| :---------------------- | :---------------------- | :------------------------------------------------------------------------------------------------ |
| `trigger`               | `"!receipt"`            | Default trigger prefix (`!receipt`, `@receipt`, or `#receipt`).                                   |
| `currency.code`         | `"USD"`                 | Display currency code (3-letter ISO code or custom label).                                        |
| `currency.symbol`       | `"$"`                   | Currency prefix symbol.                                                                           |
| `currency.exchangeRate` | `"1"`                   | User-supplied decimal string multiplier relative to USD (no live FX lookups).                     |
| `currency.decimals`     | `2`                     | Minimum decimal places displayed on formatted totals.                                             |
| `weekStartsOn`          | `"monday"`              | `"monday"` (ISO-8601) or `"sunday"` for `audit week`.                                             |
| `defaultTheme`          | _(auto from host)_      | Force a specific theme ID from `themes/` or `~/.receipt/themes/`.                                 |
| `outputDir`             | `~/.receipt/output`     | Directory where rendered HTML/SVG/PNG/PDF/JSON artifacts are written by default.                  |
| `onlinePricing`         | `{enabled:true,ttl:24}` | Auto-fetch public model pricing catalogs into `~/.receipt/price-cache.json` (`false` = offline).  |
| `budget`                | _(unset)_               | Optional spend thresholds (`dailyUsd`, `weeklyUsd`, `monthlyUsd`) shown on receipts & statusline. |
| `priceOverrides`        | `{}`                    | Map of model ID -> manual rate strings per 1M tokens.                                             |

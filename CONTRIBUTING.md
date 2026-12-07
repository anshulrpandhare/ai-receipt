# Contributing to Receipt (`ai-receipt`)

Thank you for helping make **Receipt** better!

## Development Setup

```bash
npm ci
npm run lint
npm run typecheck
npm run build
npm test
npm run test:coverage
```

## Contribution Rules

1. **Zero Network & Zero Telemetry**: Never add runtime network calls, HTTP clients, analytics, or live pricing fetchers. `test/network-isolation.test.ts` and ESLint `no-restricted-imports` must pass.
2. **Never Store Message Contents**: Adapters and renderers must process metadata only.
3. **Synthetic Fixtures Only**: Never commit real user session logs, personal paths, or API keys.
4. **Pricing Updates**: Only add/edit prices in `pricing/prices.json` with a verifiable official `source_url` and `retrieved_on` date (`YYYY-MM-DD`). See [`docs/PRICING.md`](docs/PRICING.md).
5. **Tests & Coverage**: Core coverage (`src/core/`) must remain >= 90%. Add unit tests and update golden snapshots intentionally (`npx vitest run -u`) when output formats change.
6. **Commit Style**: Use clear, descriptive commit messages and update `CHANGELOG.md` under `[Unreleased]`.

## Summary
Describe the change and link any relevant issue or ADR in `docs/DECISIONS.md`.

## Checklist
- [ ] `npm run lint && npm run typecheck && npm run build && npm test` pass locally
- [ ] Zero network imports/calls (`test/network-isolation.test.ts` passes)
- [ ] Core coverage >= 90% (`npm run test:coverage`)
- [ ] Synthetic fixtures only (no secrets, real chat data, or personal paths)
- [ ] Documentation / `CHANGELOG.md` updated if needed

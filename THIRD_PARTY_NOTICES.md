> NOTE: This document is a good-faith template and should be reviewed by a qualified lawyer before the project is published or relied upon.

# Third-Party Notices

**Receipt** (`ai-receipt`) uses the following runtime dependencies, verified directly from `node_modules/*/package.json`:

| Package                     | Version   | License      | Purpose                                                                      |
| :-------------------------- | :-------- | :----------- | :--------------------------------------------------------------------------- |
| `@modelcontextprotocol/sdk` | `1.32.2`  | MIT          | Official Model Context Protocol TypeScript SDK (stdio server transport only) |
| `@resvg/resvg-js`           | `2.6.2`   | MPL-2.0      | Offline SVG-to-PNG rasterizer                                                |
| `fzstd`                     | `0.1.1`   | MIT          | Pure-JS offline Zstandard decompressor for `.jsonl.zstd` transcripts         |
| `gpt-tokenizer`             | `2.9.0`   | MIT          | Offline BPE tokenizer fallback for `ESTIMATED` mode                          |
| `pdfkit`                    | `0.16.0`  | MIT          | Offline vector PDF receipt renderer                                          |
| `smol-toml`                 | `1.9.1`   | BSD-3-Clause | Pure-JS TOML parser/serializer for Codex CLI & Gemini CLI configs            |
| `zod`                       | `3.25.76` | MIT          | Schema validation required by `@modelcontextprotocol/sdk`                    |

## Development & Test Tooling (`devDependencies`)

- `@modelcontextprotocol/ext-apps` (`MIT`) — MCP Apps client SDK bundled into `ui/receipt-app.html`
- `esbuild` (`MIT`) — Build-time bundler for the self-contained MCP App HTML UI
- `typescript` (`Apache-2.0`)
- `vitest` (`MIT`)
- `@vitest/coverage-v8` (`MIT`)
- `eslint` (`MIT`), `@eslint/js` (`MIT`), `typescript-eslint` (`MIT`)
- `prettier` (`MIT`)
- `@types/node` (`MIT`), `@types/pdfkit` (`MIT`)

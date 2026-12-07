#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const cliEntry = join(__dirname, '..', 'dist', 'cli.js');

if (!existsSync(cliEntry)) {
  console.error('ai-receipt is not compiled yet (missing dist/cli.js). Run "npm run build" first.');
  process.exit(1);
}

const { runCli } = await import(pathToFileURL(cliEntry).href);
try {
  const code = await runCli(process.argv.slice(2));
  process.exitCode = code;
} catch (err) {
  console.error(`receipt error: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
}

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { mergeBundledPricingCatalog, syncOnlinePrices } from '../dist/core/online-pricing.js';

const PRICES_PATH = resolve('pricing', 'prices.json');

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const current = JSON.parse(readFileSync(PRICES_PATH, 'utf8'));
  const tempHome = mkdtempSync(join(tmpdir(), 'receipt-refresh-'));

  try {
    const synced = await syncOnlinePrices({
      homeDir: tempHome,
      includeLiteLLM: true,
    });
    const remoteCount = Object.keys(synced.models).length;
    if (remoteCount === 0) {
      console.error('No remote models fetched; leaving pricing/prices.json unchanged.');
      process.exitCode = 1;
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const { table, updatedCount, addedCount } = mergeBundledPricingCatalog(
      current,
      synced.models,
      today
    );

    if (updatedCount === 0 && addedCount === 0) {
      console.log(`pricing/prices.json is already up to date (checked ${remoteCount} remote entries).`);
      return;
    }

    if (dryRun) {
      console.log(
        `[dry-run] Would update ${updatedCount} existing models and add ${addedCount} flagship models.`
      );
      return;
    }

    writeFileSync(PRICES_PATH, JSON.stringify(table, null, 2) + '\n', 'utf8');
    console.log(
      `Updated pricing/prices.json: ${updatedCount} rates refreshed, ${addedCount} flagship models added.`
    );
  } finally {
    rmSync(tempHome, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

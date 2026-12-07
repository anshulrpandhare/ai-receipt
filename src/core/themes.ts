import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ThemePack } from './types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BUNDLED_THEMES_DIR = join(__dirname, '..', '..', 'themes');

export function loadTheme(themeOrHost: string | undefined, extraThemesDir?: string): ThemePack {
  const candidates = new Map<string, ThemePack>();

  const loadDir = (dir: string): void => {
    if (!existsSync(dir)) return;
    for (const file of readdirSync(dir)) {
      if (!file.endsWith('.json')) continue;
      try {
        const parsed = JSON.parse(readFileSync(join(dir, file), 'utf8')) as ThemePack;
        if (parsed && typeof parsed.id === 'string') {
          candidates.set(parsed.id, parsed);
        }
      } catch {
        // Ignore malformed custom theme files rather than crashing
      }
    }
  };

  loadDir(BUNDLED_THEMES_DIR);
  if (extraThemesDir) {
    loadDir(extraThemesDir);
  }

  if (themeOrHost && candidates.has(themeOrHost)) {
    return candidates.get(themeOrHost)!;
  }
  const fallback = candidates.get('default');
  if (fallback) {
    return fallback;
  }
  throw new Error(`Unable to load default theme from ${BUNDLED_THEMES_DIR}`);
}

export function listAvailableThemes(extraThemesDir?: string): string[] {
  const ids = new Set<string>();
  for (const dir of [BUNDLED_THEMES_DIR, extraThemesDir]) {
    if (!dir || !existsSync(dir)) continue;
    for (const file of readdirSync(dir)) {
      if (file.endsWith('.json')) {
        ids.add(file.replace(/\.json$/, ''));
      }
    }
  }
  return Array.from(ids).sort();
}

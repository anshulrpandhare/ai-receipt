import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
export const OPENROUTER_MODELS_URL = 'https://openrouter.ai/api/v1/models';
export const LITELLM_PRICES_URL = 'https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json';
export const DEFAULT_PRICE_CACHE_TTL_HOURS = 24;
const FETCH_TIMEOUT_MS = 8_000;
const ALLOWED_CATALOG_URLS = new Set([OPENROUTER_MODELS_URL, LITELLM_PRICES_URL]);
/**
 * Converts a per-token USD price (string or number, including scientific notation)
 * into a USD-per-1M-tokens decimal string with at most 6 fractional digits.
 * Never uses floating-point arithmetic on money digits.
 */
export function perTokenToPerMillionString(raw) {
    if (raw === null || raw === undefined)
        return undefined;
    let str;
    if (typeof raw === 'number') {
        if (!Number.isFinite(raw) || raw < 0)
            return undefined;
        str = String(raw);
    }
    else if (typeof raw === 'string') {
        str = raw.trim();
    }
    else {
        return undefined;
    }
    if (!str || str.startsWith('-'))
        return undefined;
    const match = /^([+]?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(str);
    if (!match)
        return undefined;
    const wholeDigits = match[2] ?? '0';
    const fracDigits = match[3] ?? '';
    const exp = match[4] ? Number.parseInt(match[4], 10) : 0;
    if (!Number.isFinite(exp))
        return undefined;
    const digits = `${wholeDigits}${fracDigits}`.replace(/^0+/, '');
    if (!digits)
        return '0.00';
    // Position of decimal point from the left of `digits`, shifted right by 6 for * 1,000,000
    const decimalPos = wholeDigits.replace(/^0+/, '').length > 0
        ? wholeDigits.replace(/^0+/, '').length + exp + 6
        : -(fracDigits.length - digits.length) + exp + 6;
    // Build integer scaled by 10^6 (6 fractional digits max), half-up rounded
    const targetFrac = 6;
    const targetTotalPos = decimalPos + targetFrac;
    let roundedDigits;
    if (targetTotalPos <= 0) {
        // Rounds to 0.000001 only if targetTotalPos === 0 and first digit >= 5
        if (targetTotalPos === 0 && Number(digits[0]) >= 5) {
            roundedDigits = '1';
        }
        else {
            return '0.00';
        }
    }
    else if (targetTotalPos >= digits.length) {
        roundedDigits = digits + '0'.repeat(targetTotalPos - digits.length);
    }
    else {
        const keep = digits.slice(0, targetTotalPos);
        const nextDigit = Number(digits[targetTotalPos] ?? '0');
        if (nextDigit >= 5) {
            roundedDigits = (BigInt(keep) + 1n).toString();
        }
        else {
            roundedDigits = keep;
        }
    }
    const padded = roundedDigits.padStart(targetFrac + 1, '0');
    const intPart = padded.slice(0, padded.length - targetFrac) || '0';
    let fracPart = padded.slice(padded.length - targetFrac).replace(/0+$/, '');
    if (fracPart.length < 2) {
        fracPart = fracPart.padEnd(2, '0');
    }
    return `${intPart}.${fracPart}`;
}
function inferProviderFromId(modelId, fallback = 'online') {
    const cleaned = modelId.replace(/^~+/, '');
    const slash = cleaned.indexOf('/');
    if (slash > 0) {
        return cleaned.slice(0, slash).toLowerCase();
    }
    const lower = cleaned.toLowerCase();
    if (lower.startsWith('claude'))
        return 'anthropic';
    if (lower.startsWith('gpt-') ||
        lower.startsWith('o1') ||
        lower.startsWith('o3') ||
        lower.startsWith('o4') ||
        lower.startsWith('codex')) {
        return 'openai';
    }
    if (lower.startsWith('gemini'))
        return 'google';
    if (lower.startsWith('deepseek'))
        return 'deepseek';
    if (lower.includes('nemotron'))
        return 'nvidia';
    return fallback;
}
function isVariantSuffixId(id) {
    return /:(?:free|batch|tee|extended|nitro|floor|exacto)$/i.test(id);
}
/**
 * Parses OpenRouter's public GET /api/v1/models JSON into local PriceEntry records.
 */
export function parseOpenRouterCatalog(payload, retrievedOn) {
    const out = {};
    if (!payload || typeof payload !== 'object')
        return out;
    const data = payload.data;
    if (!Array.isArray(data))
        return out;
    const bareAliases = new Map();
    for (const item of data) {
        if (!item || typeof item !== 'object')
            continue;
        const rec = item;
        const rawId = typeof rec['id'] === 'string' ? rec['id'].trim() : '';
        if (!rawId)
            continue;
        const pricing = rec['pricing'];
        if (!pricing || typeof pricing !== 'object')
            continue;
        const p = pricing;
        const inputPerMillion = perTokenToPerMillionString(p['prompt']);
        const outputPerMillion = perTokenToPerMillionString(p['completion']);
        if (!inputPerMillion || !outputPerMillion)
            continue;
        const cachedReadPerMillion = perTokenToPerMillionString(p['input_cache_read']);
        const cachedWritePerMillion = perTokenToPerMillionString(p['input_cache_write']);
        const canonicalId = rawId.replace(/^~+/, '');
        const provider = inferProviderFromId(canonicalId);
        const displayName = typeof rec['name'] === 'string' && rec['name'].trim() ? rec['name'].trim() : canonicalId;
        const entry = {
            provider,
            displayName,
            inputPerMillion,
            outputPerMillion,
            ...(cachedReadPerMillion ? { cachedReadPerMillion } : {}),
            ...(cachedWritePerMillion ? { cachedWritePerMillion } : {}),
            reasoningBilledAsOutput: provider === 'openai' ||
                provider === 'google' ||
                provider === 'deepseek' ||
                provider === 'nvidia',
            source_url: OPENROUTER_MODELS_URL,
            retrieved_on: retrievedOn,
            notes: 'Synced from public OpenRouter model pricing catalog.',
        };
        const entryAliases = [];
        if (!isVariantSuffixId(canonicalId) && !rawId.startsWith('~')) {
            const canonicalSlug = typeof rec['canonical_slug'] === 'string' ? rec['canonical_slug'].trim().toLowerCase() : '';
            if (canonicalSlug && canonicalSlug !== canonicalId.toLowerCase()) {
                entryAliases.push(canonicalSlug);
            }
            const hfIdRaw = typeof rec['hugging_face_id'] === 'string'
                ? rec['hugging_face_id'].trim().toLowerCase()
                : '';
            if (hfIdRaw) {
                entryAliases.push(hfIdRaw);
                const quantStripped = hfIdRaw.replace(/-(?:bf16|fp16|fp8|int8|int4|gguf)$/, '');
                if (quantStripped && quantStripped !== hfIdRaw) {
                    entryAliases.push(quantStripped);
                }
                const slashIdx = quantStripped.indexOf('/');
                if (slashIdx > 0) {
                    const org = quantStripped.slice(0, slashIdx);
                    const repo = quantStripped.slice(slashIdx + 1);
                    if (repo.startsWith(`${org}-`)) {
                        entryAliases.push(`${org}/${repo.slice(org.length + 1)}`);
                    }
                }
            }
            const slash = canonicalId.indexOf('/');
            if (slash > 0) {
                const bare = canonicalId.slice(slash + 1);
                if (bare && !bareAliases.has(bare.toLowerCase())) {
                    bareAliases.set(bare.toLowerCase(), canonicalId);
                }
            }
        }
        if (entryAliases.length > 0) {
            entry.aliases = Array.from(new Set(entryAliases));
        }
        out[canonicalId] = entry;
    }
    for (const [bareLower, targetId] of bareAliases.entries()) {
        const target = out[targetId];
        if (!target)
            continue;
        const aliases = target.aliases ?? [];
        if (!aliases.some((a) => a.toLowerCase() === bareLower)) {
            target.aliases = [...aliases, bareLower];
        }
    }
    return out;
}
/**
 * Parses LiteLLM's public model_prices_and_context_window.json catalog into local PriceEntry records.
 */
export function parseLiteLLMCatalog(payload, retrievedOn) {
    const out = {};
    if (!payload || typeof payload !== 'object' || Array.isArray(payload))
        return out;
    for (const [rawId, val] of Object.entries(payload)) {
        if (!val || typeof val !== 'object' || rawId === 'sample_spec')
            continue;
        const rec = val;
        const inputPerMillion = perTokenToPerMillionString(rec['input_cost_per_token']);
        const outputPerMillion = perTokenToPerMillionString(rec['output_cost_per_token']);
        if (!inputPerMillion || !outputPerMillion)
            continue;
        const cachedReadPerMillion = perTokenToPerMillionString(rec['cache_read_input_token_cost']);
        const cachedWritePerMillion = perTokenToPerMillionString(rec['cache_creation_input_token_cost']);
        const providerRaw = typeof rec['litellm_provider'] === 'string' && rec['litellm_provider'].trim()
            ? rec['litellm_provider'].trim().toLowerCase()
            : inferProviderFromId(rawId);
        out[rawId] = {
            provider: providerRaw,
            displayName: rawId,
            inputPerMillion,
            outputPerMillion,
            ...(cachedReadPerMillion ? { cachedReadPerMillion } : {}),
            ...(cachedWritePerMillion ? { cachedWritePerMillion } : {}),
            reasoningBilledAsOutput: providerRaw === 'openai' || providerRaw === 'google' || providerRaw === 'deepseek',
            source_url: LITELLM_PRICES_URL,
            retrieved_on: retrievedOn,
            notes: 'Synced from public LiteLLM model pricing catalog.',
        };
    }
    return out;
}
export function getPriceCachePath(homeDir) {
    return join(homeDir, '.receipt', 'price-cache.json');
}
export function loadOnlinePriceCache(homeDir) {
    const cachePath = getPriceCachePath(homeDir);
    if (!existsSync(cachePath))
        return undefined;
    try {
        const parsed = JSON.parse(readFileSync(cachePath, 'utf8'));
        if (!parsed ||
            typeof parsed !== 'object' ||
            !parsed.models ||
            typeof parsed.models !== 'object') {
            return undefined;
        }
        return {
            schemaVersion: 1,
            fetchedAt: typeof parsed.fetchedAt === 'string' ? parsed.fetchedAt : new Date(0).toISOString(),
            sources: Array.isArray(parsed.sources)
                ? parsed.sources.filter((s) => typeof s === 'string')
                : [],
            models: parsed.models,
        };
    }
    catch {
        return undefined;
    }
}
export function saveOnlinePriceCache(homeDir, cache) {
    try {
        const cachePath = getPriceCachePath(homeDir);
        mkdirSync(join(homeDir, '.receipt'), { recursive: true });
        writeFileSync(cachePath, JSON.stringify(cache, null, 2) + '\n', 'utf8');
    }
    catch {
        // Best-effort cache write; read-only homes should not block receipts.
    }
}
async function fetchJsonSafely(url, fetchFn, timeoutMs) {
    if (!ALLOWED_CATALOG_URLS.has(url)) {
        throw new Error(`Refusing non-allowlisted pricing URL: ${url}`);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetchFn(url, {
            method: 'GET',
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        });
        if (!res.ok)
            return undefined;
        return await res.json();
    }
    catch {
        return undefined;
    }
    finally {
        clearTimeout(timer);
    }
}
/**
 * Fetches public model pricing JSON catalogs (with zero prompt, session, or model telemetry sent)
 * and persists the parsed pricing dictionary in `~/.receipt/price-cache.json`.
 */
export async function syncOnlinePrices(options) {
    const now = options.now ?? new Date();
    const retrievedOn = now.toISOString().slice(0, 10);
    const fetchFn = options.fetchFn ?? ((input, init) => globalThis.fetch(input, init));
    const timeoutMs = options.timeoutMs ?? FETCH_TIMEOUT_MS;
    const merged = {};
    const sources = [];
    if (options.includeLiteLLM) {
        const litePayload = await fetchJsonSafely(LITELLM_PRICES_URL, fetchFn, timeoutMs);
        const liteModels = parseLiteLLMCatalog(litePayload, retrievedOn);
        if (Object.keys(liteModels).length > 0) {
            Object.assign(merged, liteModels);
            sources.push(LITELLM_PRICES_URL);
        }
    }
    const orPayload = await fetchJsonSafely(OPENROUTER_MODELS_URL, fetchFn, timeoutMs);
    const orModels = parseOpenRouterCatalog(orPayload, retrievedOn);
    if (Object.keys(orModels).length > 0) {
        Object.assign(merged, orModels);
        sources.push(OPENROUTER_MODELS_URL);
    }
    else if (!options.includeLiteLLM) {
        // Fallback to LiteLLM if OpenRouter is unreachable
        const litePayload = await fetchJsonSafely(LITELLM_PRICES_URL, fetchFn, timeoutMs);
        const liteModels = parseLiteLLMCatalog(litePayload, retrievedOn);
        if (Object.keys(liteModels).length > 0) {
            Object.assign(merged, liteModels);
            sources.push(LITELLM_PRICES_URL);
        }
    }
    const cache = {
        schemaVersion: 1,
        fetchedAt: now.toISOString(),
        sources,
        models: merged,
    };
    if (Object.keys(merged).length > 0) {
        saveOnlinePriceCache(options.homeDir, cache);
    }
    return cache;
}
export function shouldRefreshPriceCache(cache, hasUnknownModels, ttlHours, nowMs = Date.now()) {
    if (!hasUnknownModels)
        return false;
    if (!cache || Object.keys(cache.models).length === 0)
        return true;
    const fetchedMs = Date.parse(cache.fetchedAt);
    if (!Number.isFinite(fetchedMs))
        return true;
    const ageMs = Math.max(0, nowMs - fetchedMs);
    const ttlMs = Math.max(1, ttlHours) * 60 * 60 * 1000;
    // Respect the configured TTL once a catalog snapshot is cached; callers can pass
    // --refresh-pricing or run `receipt pricing sync` for an immediate refresh.
    return ageMs > ttlMs;
}
const FLAGSHIP_MODEL_RE = /^(?:claude-(?:3|4|sonnet|opus|haiku)|gpt-(?:4|5|6)|o[134](?:-|$)|codex-|gemini-(?:2|3|4)|deepseek-(?:chat|reasoner|r1|v3)|qwen3|grok-(?:3|4))/i;
function normalizeRateDecimal(raw) {
    const s = raw.trim();
    if (!s.includes('.'))
        return s;
    const trimmed = s.replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '');
    return trimmed || '0';
}
function ratesDiffer(a, b) {
    if (normalizeRateDecimal(a.inputPerMillion) !== normalizeRateDecimal(b.inputPerMillion)) {
        return true;
    }
    if (normalizeRateDecimal(a.outputPerMillion) !== normalizeRateDecimal(b.outputPerMillion)) {
        return true;
    }
    if (b.cachedReadPerMillion !== undefined) {
        if (a.cachedReadPerMillion === undefined ||
            normalizeRateDecimal(a.cachedReadPerMillion) !== normalizeRateDecimal(b.cachedReadPerMillion)) {
            return true;
        }
    }
    if (b.cachedWritePerMillion !== undefined) {
        if (a.cachedWritePerMillion === undefined ||
            normalizeRateDecimal(a.cachedWritePerMillion) !==
                normalizeRateDecimal(b.cachedWritePerMillion)) {
            return true;
        }
    }
    return false;
}
/**
 * Deterministically merges freshly fetched public pricing entries into a bundled PricingTable
 * for automated weekly PR refreshes, preserving curated display names, aliases, and key order.
 */
export function mergeBundledPricingCatalog(currentTable, remoteModels, updatedDateIso) {
    const remoteLookup = new Map();
    for (const [key, entry] of Object.entries(remoteModels)) {
        const kLow = key.toLowerCase();
        remoteLookup.set(kLow, entry);
        const slash = kLow.indexOf('/');
        if (slash > 0) {
            const stripped = kLow.slice(slash + 1);
            if (!remoteLookup.has(stripped)) {
                remoteLookup.set(stripped, entry);
            }
        }
    }
    const nextModels = {};
    const coveredKeys = new Set();
    let updatedCount = 0;
    let addedCount = 0;
    for (const [id, cur] of Object.entries(currentTable.models)) {
        coveredKeys.add(id.toLowerCase());
        for (const a of cur.aliases ?? [])
            coveredKeys.add(a.toLowerCase());
        const candidates = [id.toLowerCase(), `${cur.provider.toLowerCase()}/${id.toLowerCase()}`];
        for (const a of cur.aliases ?? []) {
            candidates.push(a.toLowerCase());
            candidates.push(`${cur.provider.toLowerCase()}/${a.toLowerCase()}`);
        }
        let match;
        for (const cand of candidates) {
            match = remoteLookup.get(cand);
            if (match)
                break;
        }
        if (match && ratesDiffer(cur, match)) {
            const merged = {
                ...cur,
                inputPerMillion: match.inputPerMillion,
                outputPerMillion: match.outputPerMillion,
                retrieved_on: updatedDateIso,
            };
            if (match.cachedReadPerMillion !== undefined) {
                merged.cachedReadPerMillion = match.cachedReadPerMillion;
            }
            if (match.cachedWritePerMillion !== undefined) {
                merged.cachedWritePerMillion = match.cachedWritePerMillion;
            }
            nextModels[id] = merged;
            updatedCount += 1;
        }
        else {
            nextModels[id] = cur;
        }
    }
    for (const [rawId, entry] of Object.entries(remoteModels)) {
        if (rawId.includes(':'))
            continue; // skip :free, :beta, :extended routing variants
        const slash = rawId.indexOf('/');
        const shortId = slash > 0 ? rawId.slice(slash + 1) : rawId;
        if (!FLAGSHIP_MODEL_RE.test(shortId))
            continue;
        if (coveredKeys.has(shortId.toLowerCase()) || coveredKeys.has(rawId.toLowerCase()))
            continue;
        coveredKeys.add(shortId.toLowerCase());
        nextModels[shortId] = {
            ...entry,
            retrieved_on: updatedDateIso,
        };
        addedCount += 1;
    }
    const sortedModels = {};
    for (const key of Object.keys(nextModels).sort()) {
        sortedModels[key] = nextModels[key];
    }
    const changed = updatedCount > 0 || addedCount > 0;
    return {
        table: {
            ...currentTable,
            updatedAt: changed ? updatedDateIso : currentTable.updatedAt,
            models: sortedModels,
        },
        updatedCount,
        addedCount,
    };
}
//# sourceMappingURL=online-pricing.js.map
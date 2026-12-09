import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { DEFAULT_CURRENCY, parseDecimalToScaledInt } from '../core/money.js';
export function getReceiptHomeDir(homeDir = homedir()) {
    return join(homeDir, '.receipt');
}
export function getDefaultConfig(homeDir = homedir()) {
    return {
        trigger: '!receipt',
        currency: { ...DEFAULT_CURRENCY },
        weekStartsOn: 'monday',
        outputDir: join(getReceiptHomeDir(homeDir), 'output'),
        onlinePricing: {
            enabled: true,
            ttlHours: 24,
        },
        priceOverrides: {},
    };
}
export function resolveConfigFilePath(homeDir = homedir()) {
    const base = getReceiptHomeDir(homeDir);
    const jsonPath = join(base, 'config.json');
    if (existsSync(jsonPath))
        return jsonPath;
    const plainPath = join(base, 'config');
    if (existsSync(plainPath))
        return plainPath;
    return jsonPath;
}
export function loadUserConfig(homeDir = homedir()) {
    const defaults = getDefaultConfig(homeDir);
    const path = resolveConfigFilePath(homeDir);
    if (!existsSync(path)) {
        return defaults;
    }
    let raw;
    try {
        raw = JSON.parse(readFileSync(path, 'utf8'));
    }
    catch (err) {
        throw new Error(`Failed to parse receipt config at ${path}: ${err instanceof Error ? err.message : String(err)}`);
    }
    const trigger = raw['trigger'];
    if (trigger === '!receipt' || trigger === '@receipt' || trigger === '#receipt') {
        defaults.trigger = trigger;
    }
    if (raw['weekStartsOn'] === 'monday' || raw['weekStartsOn'] === 'sunday') {
        defaults.weekStartsOn = raw['weekStartsOn'];
    }
    if (typeof raw['defaultTheme'] === 'string' &&
        raw['defaultTheme'].trim() &&
        raw['defaultTheme'].trim().toLowerCase() !== 'auto') {
        defaults.defaultTheme = raw['defaultTheme'].trim();
    }
    if (typeof raw['outputDir'] === 'string' && raw['outputDir'].trim()) {
        defaults.outputDir = raw['outputDir'].trim();
    }
    if (typeof raw['onlinePricing'] === 'boolean') {
        defaults.onlinePricing.enabled = raw['onlinePricing'];
    }
    else if (raw['onlinePricing'] && typeof raw['onlinePricing'] === 'object') {
        const op = raw['onlinePricing'];
        if (typeof op['enabled'] === 'boolean') {
            defaults.onlinePricing.enabled = op['enabled'];
        }
        if (typeof op['ttlHours'] === 'number' &&
            Number.isFinite(op['ttlHours']) &&
            op['ttlHours'] > 0) {
            defaults.onlinePricing.ttlHours = op['ttlHours'];
        }
    }
    if (raw['budget'] && typeof raw['budget'] === 'object') {
        const b = raw['budget'];
        const parsedBudget = {};
        for (const key of ['dailyUsd', 'weeklyUsd', 'monthlyUsd']) {
            const val = b[key];
            const str = typeof val === 'string' ? val.trim() : typeof val === 'number' ? String(val) : '';
            if (str) {
                parseDecimalToScaledInt(str, 6);
                parsedBudget[key] = str;
            }
        }
        if (parsedBudget.dailyUsd || parsedBudget.weeklyUsd || parsedBudget.monthlyUsd) {
            defaults.budget = parsedBudget;
        }
    }
    if (raw['currency'] && typeof raw['currency'] === 'object') {
        const c = raw['currency'];
        const code = typeof c['code'] === 'string' && c['code'].trim() ? c['code'].trim() : 'USD';
        const symbol = typeof c['symbol'] === 'string' && c['symbol'].trim() ? c['symbol'].trim() : '$';
        const exchangeRate = typeof c['exchangeRate'] === 'string' && c['exchangeRate'].trim()
            ? c['exchangeRate'].trim()
            : typeof c['exchangeRate'] === 'number'
                ? String(c['exchangeRate'])
                : '1';
        // Validate exchange rate early
        const rate = parseDecimalToScaledInt(exchangeRate, 9);
        if (rate <= 0n) {
            throw new Error(`Invalid currency.exchangeRate in ${path}: must be > 0`);
        }
        const decimals = typeof c['decimals'] === 'number' && Number.isInteger(c['decimals']) && c['decimals'] >= 0
            ? c['decimals']
            : 2;
        defaults.currency = { code, symbol, exchangeRate, decimals };
    }
    if (raw['priceOverrides'] && typeof raw['priceOverrides'] === 'object') {
        const ovMap = raw['priceOverrides'];
        for (const [modelId, val] of Object.entries(ovMap)) {
            if (!val || typeof val !== 'object')
                continue;
            const entry = val;
            const rawIn = entry['inputPerMillion'];
            const rawOut = entry['outputPerMillion'];
            const inputPerMillion = typeof rawIn === 'string' ? rawIn : typeof rawIn === 'number' ? String(rawIn) : '';
            const outputPerMillion = typeof rawOut === 'string' ? rawOut : typeof rawOut === 'number' ? String(rawOut) : '';
            if (!inputPerMillion || !outputPerMillion)
                continue;
            parseDecimalToScaledInt(inputPerMillion, 6);
            parseDecimalToScaledInt(outputPerMillion, 6);
            const ov = { inputPerMillion, outputPerMillion };
            if (typeof entry['cachedReadPerMillion'] === 'string') {
                parseDecimalToScaledInt(entry['cachedReadPerMillion'], 6);
                ov.cachedReadPerMillion = entry['cachedReadPerMillion'];
            }
            if (typeof entry['cachedWritePerMillion'] === 'string') {
                parseDecimalToScaledInt(entry['cachedWritePerMillion'], 6);
                ov.cachedWritePerMillion = entry['cachedWritePerMillion'];
            }
            if (typeof entry['displayName'] === 'string')
                ov.displayName = entry['displayName'];
            if (typeof entry['provider'] === 'string')
                ov.provider = entry['provider'];
            defaults.priceOverrides[modelId] = ov;
        }
    }
    return defaults;
}
export function saveUserConfig(config, homeDir = homedir()) {
    const path = join(getReceiptHomeDir(homeDir), 'config.json');
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify(config, null, 2) + '\n', 'utf8');
    return path;
}
function parseBoolFlag(raw, keyPath) {
    const norm = raw.trim().toLowerCase();
    if (norm === 'true' || norm === '1' || norm === 'yes' || norm === 'on')
        return true;
    if (norm === 'false' || norm === '0' || norm === 'no' || norm === 'off')
        return false;
    throw new Error(`Invalid boolean value "${raw}" for ${keyPath} (expected true/false).`);
}
function assignBudgetPeriod(config, period, rawValue) {
    const trimmed = rawValue.trim();
    const clear = !trimmed || ['off', 'none', 'null', 'clear'].includes(trimmed.toLowerCase());
    if (clear) {
        if (config.budget) {
            delete config.budget[period];
            if (!config.budget.dailyUsd && !config.budget.weeklyUsd && !config.budget.monthlyUsd) {
                delete config.budget;
            }
        }
        return;
    }
    const val = parseDecimalToScaledInt(trimmed, 6);
    if (val <= 0n) {
        throw new Error(`Budget ${period} must be greater than zero (got "${rawValue}").`);
    }
    config.budget ??= {};
    config.budget[period] = trimmed;
}
export function setUserConfigKey(keyPath, rawValue, homeDir = homedir()) {
    const config = loadUserConfig(homeDir);
    const key = keyPath.trim();
    const val = rawValue.trim();
    switch (key) {
        case 'trigger': {
            if (val !== '!receipt' && val !== '@receipt' && val !== '#receipt') {
                throw new Error(`Invalid trigger "${rawValue}". Use: !receipt, @receipt, or #receipt.`);
            }
            config.trigger = val;
            break;
        }
        case 'defaultTheme':
        case 'theme': {
            if (!val || val.toLowerCase() === 'auto' || val.toLowerCase() === 'none') {
                delete config.defaultTheme;
            }
            else {
                config.defaultTheme = val;
            }
            break;
        }
        case 'outputDir': {
            if (!val)
                throw new Error('outputDir cannot be empty.');
            config.outputDir = val;
            break;
        }
        case 'weekStartsOn': {
            if (val !== 'monday' && val !== 'sunday') {
                throw new Error(`Invalid weekStartsOn "${rawValue}". Use: monday or sunday.`);
            }
            config.weekStartsOn = val;
            break;
        }
        case 'currency':
        case 'currency.code': {
            if (!val)
                throw new Error('currency.code cannot be empty.');
            config.currency.code = val.toUpperCase();
            break;
        }
        case 'currency.symbol': {
            if (!val)
                throw new Error('currency.symbol cannot be empty.');
            config.currency.symbol = val;
            break;
        }
        case 'currency.rate':
        case 'currency.exchangeRate': {
            const scaled = parseDecimalToScaledInt(val, 9);
            if (scaled <= 0n)
                throw new Error('currency.exchangeRate must be greater than zero.');
            config.currency.exchangeRate = val;
            break;
        }
        case 'currency.decimals': {
            const dec = Number.parseInt(val, 10);
            if (!Number.isInteger(dec) || dec < 0 || dec > 6) {
                throw new Error('currency.decimals must be an integer between 0 and 6.');
            }
            config.currency.decimals = dec;
            break;
        }
        case 'onlinePricing':
        case 'onlinePricing.enabled': {
            config.onlinePricing.enabled = parseBoolFlag(val, key);
            break;
        }
        case 'onlinePricing.ttlHours': {
            const ttl = Number(val);
            if (!Number.isFinite(ttl) || ttl <= 0) {
                throw new Error('onlinePricing.ttlHours must be a positive number.');
            }
            config.onlinePricing.ttlHours = ttl;
            break;
        }
        case 'budget.daily':
        case 'budget.dailyUsd':
            assignBudgetPeriod(config, 'dailyUsd', val);
            break;
        case 'budget.weekly':
        case 'budget.weeklyUsd':
            assignBudgetPeriod(config, 'weeklyUsd', val);
            break;
        case 'budget.monthly':
        case 'budget.monthlyUsd':
            assignBudgetPeriod(config, 'monthlyUsd', val);
            break;
        default:
            throw new Error(`Unknown config key "${keyPath}". Supported: trigger, defaultTheme, outputDir, weekStartsOn, currency.code, currency.symbol, currency.exchangeRate, currency.decimals, onlinePricing.enabled, onlinePricing.ttlHours, budget.dailyUsd, budget.weeklyUsd, budget.monthlyUsd.`);
    }
    const path = saveUserConfig(config, homeDir);
    return { path, config };
}
//# sourceMappingURL=config.js.map
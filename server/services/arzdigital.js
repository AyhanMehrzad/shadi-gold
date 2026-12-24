import { EventEmitter } from 'node:events';
import { env } from '../config/env.js';
import { db } from '../db/database.js';

export const priceStreamBus = new EventEmitter();
priceStreamBus.setMaxListeners(100);

export const SHOP_PRICE_SLUGS = [
  'gold-gerami-18',
  'gold-gerami-24',
  'melted-gold-mithqal',
  'gold-ounce',
  'emami-gold',
  'azadi-gold-full',
  'azadi-gold-half',
  'azadi-gold-quarter',
  'gerami-gold',
  'silver-ounce',
  'united-states-dollar',
  'euro',
  'united-arab-emirates-dirham',
];

const CACHE_TTL_MS = 4 * 60 * 1000; // 4 minutes -> ~360 calls/day
const CHART_TTL_MS = 15 * 60 * 1000;

const FALLBACK_PRICES = {
  'gold-gerami-18': { slug: 'gold-gerami-18', display_name: 'طلای ۱۸ عیار', price: 78.9, price_irt: 6480000, change_24h: 1.42 },
  'gold-gerami-24': { slug: 'gold-gerami-24', display_name: 'طلای ۲۴ عیار', price: 105.2, price_irt: 8640000, change_24h: 1.38 },
  'melted-gold-mithqal': { slug: 'melted-gold-mithqal', display_name: 'مثقال طلای آب‌شده', price: 341.8, price_irt: 28080000, change_24h: 1.51 },
  'gold-ounce': { slug: 'gold-ounce', display_name: 'انس جهانی طلا', price: 2665.4, price_irt: 218960000, change_24h: 0.74 },
  'emami-gold': { slug: 'emami-gold', display_name: 'سکه امامی', price: 912.0, price_irt: 74900000, change_24h: 1.15 },
  'azadi-gold-full': { slug: 'azadi-gold-full', display_name: 'سکه تمام بهار آزادی', price: 856.0, price_irt: 70300000, change_24h: 0.92 },
  'azadi-gold-half': { slug: 'azadi-gold-half', display_name: 'نیم سکه بهار آزادی', price: 504.0, price_irt: 41400000, change_24h: 1.05 },
  'azadi-gold-quarter': { slug: 'azadi-gold-quarter', display_name: 'ربع سکه بهار آزادی', price: 294.0, price_irt: 24150000, change_24h: 0.85 },
  'gerami-gold': { slug: 'gerami-gold', display_name: 'سکه گرمی', price: 136.0, price_irt: 11200000, change_24h: 0.65 },
  'silver-ounce': { slug: 'silver-ounce', display_name: 'انس جهانی نقره', price: 31.4, price_irt: 2580000, change_24h: 0.48 },
  'united-states-dollar': { slug: 'united-states-dollar', display_name: 'دلار آمریکا', price: 1.0, price_irt: 82150, change_24h: 0.35 },
  'euro': { slug: 'euro', display_name: 'یورو', price: 1.05, price_irt: 86300, change_24h: 0.28 },
  'united-arab-emirates-dirham': { slug: 'united-arab-emirates-dirham', display_name: 'درهم امارات', price: 0.272, price_irt: 22450, change_24h: 0.31 },
};

let memoryPrices = null;
let memoryFetchedAt = 0;

function normalizeArzPayload(rawData) {
  const map = {};
  if (Array.isArray(rawData)) {
    for (const item of rawData) {
      if (item?.slug) {
        map[item.slug] = {
          slug: item.slug,
          display_name: item.display_name || item.name || FALLBACK_PRICES[item.slug]?.display_name || item.slug,
          price: Number(item.price || 0),
          price_irt: Math.round(Number(item.price_irt || item.priceIrt || 0)),
          change_24h: Number(item.price_change_percentage_24h ?? item.change_24h ?? 0),
          updated_at: item.updated_at || new Date().toISOString(),
        };
      }
    }
  } else if (rawData && typeof rawData === 'object') {
    for (const [slug, item] of Object.entries(rawData)) {
      map[slug] = {
        slug,
        display_name: item?.display_name || item?.name || FALLBACK_PRICES[slug]?.display_name || slug,
        price: Number(item?.price || 0),
        price_irt: Math.round(Number(item?.price_irt || item?.priceIrt || 0)),
        change_24h: Number(item?.price_change_percentage_24h ?? item?.change_24h ?? 0),
        updated_at: item?.updated_at || new Date().toISOString(),
      };
    }
  }
  // Ensure every expected slug has a safe fallback entry if omitted
  for (const slug of SHOP_PRICE_SLUGS) {
    if (!map[slug] || !map[slug].price_irt) {
      map[slug] = { ...FALLBACK_PRICES[slug], updated_at: new Date().toISOString() };
    }
  }
  return map;
}

export async function getLiveMarketPrices({ forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh && memoryPrices && now - memoryFetchedAt < CACHE_TTL_MS) {
    return memoryPrices;
  }

  const cachedRow = db.prepare('SELECT * FROM price_cache WHERE cache_key = ?').get('shop_prices');
  if (!forceRefresh && cachedRow) {
    const age = now - new Date(cachedRow.updated_at).getTime();
    if (age < CACHE_TTL_MS) {
      const parsed = {
        prices: JSON.parse(cachedRow.payload_json),
        source: cachedRow.source,
        updatedAt: cachedRow.updated_at,
        hasApiKey: Boolean(env.arzdigitalApiKey),
      };
      memoryPrices = parsed;
      memoryFetchedAt = new Date(cachedRow.updated_at).getTime();
      return parsed;
    }
  }

  if (!env.arzdigitalApiKey) {
    const timestamp = new Date().toISOString();
    const payload = {};
    for (const [slug, item] of Object.entries(FALLBACK_PRICES)) {
      payload[slug] = { ...item, updated_at: timestamp };
    }
    db.prepare(`
      INSERT INTO price_cache (cache_key, payload_json, source, updated_at)
      VALUES ('shop_prices', ?, 'demo_fallback', ?)
      ON CONFLICT(cache_key) DO UPDATE SET payload_json = excluded.payload_json, source = excluded.source, updated_at = excluded.updated_at
    `).run(JSON.stringify(payload), timestamp);

    const result = {
      prices: payload,
      source: 'demo_fallback',
      updatedAt: timestamp,
      hasApiKey: false,
    };
    memoryPrices = result;
    memoryFetchedAt = now;
    priceStreamBus.emit('prices-updated', result);
    return result;
  }

  try {
    const url = `${env.arzdigitalBaseUrl}/v1/prices?slugs=${encodeURIComponent(SHOP_PRICE_SLUGS.join(','))}`;
    const res = await fetch(url, {
      headers: {
        'X-API-Key': env.arzdigitalApiKey,
        'Accept-Language': 'fa-IR',
      },
      signal: AbortSignal.timeout(10000),
    });
    const body = await res.json();
    if (!res.ok || body.status !== 'success') {
      const errCode = body?.status?.error_code || res.status;
      const errMsg = body?.status?.error_message || 'ArzDigital request failed';
      throw new Error(`ArzDigital ${res.status} (${errCode}): ${errMsg}`);
    }

    const normalized = normalizeArzPayload(body.data);
    const timestamp = new Date().toISOString();

    db.prepare(`
      INSERT INTO price_cache (cache_key, payload_json, source, updated_at)
      VALUES ('shop_prices', ?, 'live_arzdigital', ?)
      ON CONFLICT(cache_key) DO UPDATE SET payload_json = excluded.payload_json, source = excluded.source, updated_at = excluded.updated_at
    `).run(JSON.stringify(normalized), timestamp);

    const result = {
      prices: normalized,
      source: 'live_arzdigital',
      updatedAt: timestamp,
      hasApiKey: true,
      creditsRemaining: Number(res.headers.get('X-Credits-Remaining') || 0),
    };
    memoryPrices = result;
    memoryFetchedAt = now;
    priceStreamBus.emit('prices-updated', result);
    return result;
  } catch (err) {
    console.warn('[ArzDigital] Falling back to cached/baseline prices:', err.message);
    if (cachedRow) {
      const stale = {
        prices: JSON.parse(cachedRow.payload_json),
        source: 'stale_cache',
        updatedAt: cachedRow.updated_at,
        hasApiKey: true,
        warning: err.message,
      };
      memoryPrices = stale;
      memoryFetchedAt = now - CACHE_TTL_MS + 30000; // retry in 30s
      return stale;
    }

    const timestamp = new Date().toISOString();
    const result = {
      prices: FALLBACK_PRICES,
      source: 'demo_fallback',
      updatedAt: timestamp,
      hasApiKey: true,
      warning: err.message,
    };
    memoryPrices = result;
    memoryFetchedAt = now - CACHE_TTL_MS + 30000;
    return result;
  }
}

export async function getAssetChart(slug = 'gold-gerami-18', range = '7d') {
  const safeRange = ['1d', '7d', '1m', '3m', '6m', '1y'].includes(range) ? range : '7d';
  const cacheKey = `chart:${slug}:${safeRange}`;
  const now = Date.now();
  const cachedRow = db.prepare('SELECT * FROM price_cache WHERE cache_key = ?').get(cacheKey);
  if (cachedRow && now - new Date(cachedRow.updated_at).getTime() < CHART_TTL_MS) {
    return {
      slug,
      range: safeRange,
      points: JSON.parse(cachedRow.payload_json),
      source: cachedRow.source,
      updatedAt: cachedRow.updated_at,
    };
  }

  if (env.arzdigitalApiKey) {
    try {
      const url = `${env.arzdigitalBaseUrl}/v1/assets/${encodeURIComponent(slug)}/chart?range=${encodeURIComponent(safeRange)}`;
      const res = await fetch(url, {
        headers: { 'X-API-Key': env.arzdigitalApiKey, 'Accept-Language': 'fa-IR' },
        signal: AbortSignal.timeout(10000),
      });
      const body = await res.json();
      if (res.ok && body.status === 'success' && Array.isArray(body.data)) {
        const points = body.data.map((pt) => ({
          t: pt.timestamp || pt.time || pt.date,
          price_usd: Number(pt.price_usd || pt.price || 0),
          price_irt: Math.round(Number(pt.price_usd || pt.price || 0) * Number(pt.irt_rate || 82150)),
        }));
        const timestamp = new Date().toISOString();
        db.prepare(`
          INSERT INTO price_cache (cache_key, payload_json, source, updated_at)
          VALUES (?, ?, 'live_arzdigital', ?)
          ON CONFLICT(cache_key) DO UPDATE SET payload_json = excluded.payload_json, source = excluded.source, updated_at = excluded.updated_at
        `).run(cacheKey, JSON.stringify(points), timestamp);
        return { slug, range: safeRange, points, source: 'live_arzdigital', updatedAt: timestamp };
      }
    } catch (err) {
      console.warn('[ArzDigital Chart] Fallback:', err.message);
    }
  }

  // Deterministic realistic historical curve anchored on current live/fallback price
  const live = await getLiveMarketPrices();
  const baseIrt = live.prices[slug]?.price_irt || FALLBACK_PRICES['gold-gerami-18'].price_irt;
  const count = safeRange === '1d' ? 24 : safeRange === '7d' ? 28 : 30;
  const stepMs = safeRange === '1d' ? 3600000 : safeRange === '7d' ? 6 * 3600000 : 24 * 3600000;
  const points = [];
  for (let i = count - 1; i >= 0; i--) {
    const wave = Math.sin(i * 0.45) * 0.012 + Math.cos(i * 0.22) * 0.008 - (i / count) * 0.018;
    const price_irt = Math.round(baseIrt * (1 + wave));
    points.push({
      t: new Date(now - i * stepMs).toISOString(),
      price_irt,
      price_usd: Number((price_irt / 82150).toFixed(2)),
    });
  }
  return { slug, range: safeRange, points, source: 'demo_fallback', updatedAt: new Date().toISOString() };
}

// Single background cache refresher so visitors receive live SSE pushes without burning extra API credits
const refresherTimer = setInterval(() => {
  if (priceStreamBus.listenerCount('prices-updated') > 0) {
    getLiveMarketPrices().catch(() => {});
  }
}, 60 * 1000);
refresherTimer.unref?.();

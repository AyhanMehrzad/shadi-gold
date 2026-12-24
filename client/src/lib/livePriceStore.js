import { apiFetch } from './api.js';

const listeners = new Set();
let state = {
  prices: null,
  settings: {
    spreadPercent: 0,
    defaultProfitPercent: 7,
    defaultVatPercent: 10,
    priceLockMinutes: 15,
    cardToCardApplyTax: false,
  },
  source: 'demo_fallback',
  updatedAt: null,
};

let eventSource = null;
let fallbackTimer = null;
let started = false;

function emit() {
  for (const fn of listeners) {
    try {
      fn(state);
    } catch {
      // isolate subscriber errors
    }
  }
}

function applyPayload(data) {
  if (!data?.prices) return;
  const changed18k =
    state.prices?.['gold-gerami-18']?.price_irt !== data.prices['gold-gerami-18']?.price_irt ||
    state.settings?.cardToCardApplyTax !== data.settings?.cardToCardApplyTax ||
    state.settings?.defaultVatPercent !== data.settings?.defaultVatPercent ||
    state.settings?.spreadPercent !== data.settings?.spreadPercent;

  state = {
    prices: data.prices,
    settings: data.settings ? { ...state.settings, ...data.settings } : state.settings,
    source: data.source || state.source,
    updatedAt: data.updatedAt || new Date().toISOString(),
    changed: changed18k,
  };
  emit();
}

function connectSse() {
  if (typeof EventSource === 'undefined' || eventSource) return;
  try {
    eventSource = new EventSource('/api/prices/stream');
    eventSource.onmessage = (ev) => {
      try {
        applyPayload(JSON.parse(ev.data));
      } catch {
        // ignore malformed frame
      }
    };
    eventSource.onerror = () => {
      eventSource?.close();
      eventSource = null;
      if (!fallbackTimer) {
        fallbackTimer = setInterval(async () => {
          if (document.hidden) return;
          try {
            const fresh = await apiFetch('/api/prices/live');
            applyPayload(fresh);
          } catch {
            // retry silently
          }
        }, 60 * 1000);
      }
    };
  } catch {
    // ignore SSE unsupported error
  }
}

export function startLivePriceStream() {
  if (started) return state;
  started = true;
  connectSse();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !eventSource) connectSse();
  });
  return state;
}

export function getLivePriceState() {
  return state;
}

export function subscribeLivePrices(fn) {
  listeners.add(fn);
  if (state.prices) fn(state);
  startLivePriceStream();
  return () => listeners.delete(fn);
}

/**
 * Mirrors server/services/pricing.js for instant zero-reload UI recalculation
 * inside the 3D Showcase Inspector, Product Cards, and Bag Drawer Calculator.
 */
export function computeLocalItemPrice(item, paymentMode = 'zibal') {
  const rates = state.prices || {};
  const settings = state.settings || {};
  const spread = Number(settings.spreadPercent || 0);
  const g18 = Number(rates['gold-gerami-18']?.price_irt || 6480000);
  const g24 = Number(rates['gold-gerami-24']?.price_irt || Math.round(g18 * (999 / 750)));
  const karat = Number(item.goldKarat || item.gold_karat || 18);

  let baseRate = g18;
  if (karat === 24) baseRate = g24;
  else if (karat === 21) baseRate = Math.round(g18 * (875 / 750));
  else if (karat === 22) baseRate = Math.round(g18 * (916 / 750));
  else if (karat === 14) baseRate = Math.round(g18 * (585 / 750));

  const unitGoldRateIrt = Math.round(baseRate * (1 + spread / 100));
  const netWeight = Number(item.netWeightGrams ?? item.net_weight_grams ?? 0);
  const goldBaseIrt = Math.round(netWeight * unitGoldRateIrt);

  const ojratType = item.ojratType || item.ojrat_type || 'percent';
  const ojratVal = Number(item.ojratValue ?? item.ojrat_value ?? 14);
  let ojratIrt = 0;
  if (ojratType === 'per_gram') ojratIrt = Math.round(netWeight * ojratVal);
  else if (ojratType === 'fixed') ojratIrt = Math.round(ojratVal);
  else ojratIrt = Math.round(goldBaseIrt * (ojratVal / 100));

  const profitPct = Number(item.profitPercent ?? settings.defaultProfitPercent ?? 7);
  const profitIrt = Math.round((goldBaseIrt + ojratIrt) * (profitPct / 100));
  const stoneIrt = Math.round(Number(item.stonePriceIrt ?? item.stone_price_irt ?? 0));

  const baseVatPct = Number(item.vatPercent ?? settings.defaultVatPercent ?? 10);
  const potentialVatIrt = Math.round((ojratIrt + profitIrt) * (baseVatPct / 100));
  const applyVat = paymentMode === 'zibal' || Boolean(settings.cardToCardApplyTax);
  const vatIrt = applyVat ? potentialVatIrt : 0;

  const rawTotal = goldBaseIrt + ojratIrt + profitIrt + stoneIrt + vatIrt;
  const totalIrt = Math.round(rawTotal / 1000) * 1000;

  return {
    unitGoldRateIrt,
    goldBaseIrt,
    ojratIrt,
    profitIrt,
    stoneIrt,
    potentialVatIrt,
    vatApplied: applyVat,
    vatIrt,
    profitPercent: profitPct,
    baseVatPercent: baseVatPct,
    totalIrt,
  };
}

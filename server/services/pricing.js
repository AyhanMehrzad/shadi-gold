export function getGoldRateForKarat(rates, karat, spreadPercent = 0) {
  const g18 = Number(rates?.['gold-gerami-18']?.price_irt || 6480000);
  const g24 = Number(rates?.['gold-gerami-24']?.price_irt || Math.round(g18 * (999 / 750)));
  let baseRate = g18;
  if (Number(karat) === 24) baseRate = g24;
  else if (Number(karat) === 21) baseRate = Math.round(g18 * (875 / 750));
  else if (Number(karat) === 22) baseRate = Math.round(g18 * (916 / 750));
  else if (Number(karat) === 14) baseRate = Math.round(g18 * (585 / 750));

  const multiplier = 1 + Number(spreadPercent || 0) / 100;
  return Math.round(baseRate * multiplier);
}

/**
 * Validates Iranian 10-digit National ID (کد ملی) using the official Mod-11 checksum.
 */
export function isValidIranNationalId(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!/^\d{10}$/.test(digits)) return false;
  if (/^(\d)\1{9}$/.test(digits)) return false;
  const check = Number(digits[9]);
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(digits[i]) * (10 - i);
  }
  const rem = sum % 11;
  return rem < 2 ? check === rem : check === 11 - rem;
}

/**
 * Computes transparent Iranian gold pricing breakdown in Toman (IRT):
 * VAT applies STRICTLY to (Ojrat + Dealer Profit) — NEVER to raw gold weight value.
 */
export function calculateJewelryPrice(product, rates, settings = {}, options = {}) {
  const spread = Number(settings.spread_percent || 0);
  const unitGoldRate = getGoldRateForKarat(rates, product.gold_karat, spread);
  const netWeight = Number(product.net_weight_grams || 0);

  const goldBaseIrt = Math.round(netWeight * unitGoldRate);

  let ojratIrt = 0;
  const ojratVal = Number(product.ojrat_value || 0);
  if (product.ojrat_type === 'per_gram') {
    ojratIrt = Math.round(netWeight * ojratVal);
  } else if (product.ojrat_type === 'fixed') {
    ojratIrt = Math.round(ojratVal);
  } else {
    ojratIrt = Math.round(goldBaseIrt * (ojratVal / 100));
  }

  const profitPct = Number(product.profit_percent ?? settings.default_profit_percent ?? 7);
  const profitIrt = Math.round((goldBaseIrt + ojratIrt) * (profitPct / 100));

  const stoneIrt = Math.round(Number(product.stone_price_irt || 0));

  const baseVatPct = Number(product.vat_percent ?? settings.default_vat_percent ?? 10);
  // Iranian Gold Guild Law: VAT is strictly on (Ojrat + Profit), 0% on raw gold value
  const taxableBaseIrt = ojratIrt + profitIrt;
  const potentialVatIrt = Math.round(taxableBaseIrt * (baseVatPct / 100));
  const applyVat = options.applyVat !== false;
  const vatPct = applyVat ? baseVatPct : 0;
  const vatIrt = applyVat ? potentialVatIrt : 0;

  const rawTotal = goldBaseIrt + ojratIrt + profitIrt + stoneIrt + vatIrt;
  const totalIrt = Math.round(rawTotal / 1000) * 1000;

  return {
    unitGoldRateIrt: unitGoldRate,
    goldBaseIrt,
    ojratIrt,
    profitIrt,
    stoneIrt,
    taxableBaseIrt,
    potentialVatIrt,
    vatApplied: applyVat,
    vatIrt,
    totalIrt,
    profitPercent: profitPct,
    vatPercent: vatPct,
    baseVatPercent: baseVatPct,
    taxRuleFa: applyVat
      ? `مالیات ${baseVatPct}٪ صرفاً بر مجموع اجرت ساخت و سود فروشنده (اصل طلا معاف از مالیات)`
      : 'در روش کارت‌به‌کارت طبق تنظیمات فروشگاه، مالیات بر ارزش افزوده محاسبه نشده است.',
    formulaText: applyVat
      ? `(${netWeight.toFixed(3)}g × ${unitGoldRate.toLocaleString('en-US')}) + اجرت + سود ${profitPct}% + مالیات ${baseVatPct}% روی (اجرت+سود)`
      : `(${netWeight.toFixed(3)}g × ${unitGoldRate.toLocaleString('en-US')}) + اجرت + سود ${profitPct}% (بدون مالیات)`,
  };
}

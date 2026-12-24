import { computeLocalItemPrice } from './livePriceStore.js';

const CART_KEY = 'sg_velvet_bag_v1';
const PAYMENT_MODE_KEY = 'sg_payment_mode_v1';

const listeners = new Set();

export function getCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function getSelectedPaymentMode() {
  try {
    const v = localStorage.getItem(PAYMENT_MODE_KEY);
    return v === 'card_to_card' ? 'card_to_card' : 'zibal';
  } catch {
    return 'zibal';
  }
}

export function setSelectedPaymentMode(mode) {
  const safe = mode === 'card_to_card' ? 'card_to_card' : 'zibal';
  try {
    localStorage.setItem(PAYMENT_MODE_KEY, safe);
  } catch {
    // ignore storage errors
  }
  listeners.forEach((fn) => fn(getCart()));
  return safe;
}

export function saveCart(items) {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
  listeners.forEach((fn) => fn(items));
}

export function onCartChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function addToCart(entry) {
  const cart = getCart();
  const key = `${entry.productId}:${entry.selectedMetal || 'yellow-gold'}:${entry.selectedGem || 'diamond'}:${entry.ringSize || ''}:${entry.engravingText || ''}`;
  const existing = cart.find((c) => c.key === key);
  if (existing) {
    existing.qty = Math.min(10, existing.qty + (entry.qty || 1));
    existing.unitTotalIrt = entry.unitTotalIrt;
  } else {
    cart.push({
      key,
      productId: entry.productId,
      slug: entry.slug,
      titleFa: entry.titleFa,
      netWeightGrams: Number(entry.netWeightGrams || 0),
      goldKarat: Number(entry.goldKarat || 18),
      ojratType: entry.ojratType || 'percent',
      ojratValue: Number(entry.ojratValue ?? 14),
      profitPercent: Number(entry.profitPercent ?? 7),
      vatPercent: Number(entry.vatPercent ?? 10),
      stonePriceIrt: Number(entry.stonePriceIrt ?? 0),
      selectedMetal: entry.selectedMetal || 'yellow-gold',
      selectedGem: entry.selectedGem || 'diamond',
      ringSize: entry.ringSize || '',
      engravingText: entry.engravingText || '',
      unitTotalIrt: entry.unitTotalIrt,
      qty: entry.qty || 1,
    });
  }
  saveCart(cart);
  return cart;
}

export function updateCartQty(key, delta) {
  const cart = getCart()
    .map((item) => (item.key === key ? { ...item, qty: item.qty + delta } : item))
    .filter((item) => item.qty > 0);
  saveCart(cart);
  return cart;
}

export function clearCart() {
  saveCart([]);
}

export function getDetailedCartBreakdown(paymentMode = getSelectedPaymentMode(), liveReady = false) {
  const cart = getCart();
  let count = 0;
  let totalGrams = 0;
  let goldBaseIrt = 0;
  let ojratIrt = 0;
  let profitIrt = 0;
  let stoneIrt = 0;
  let vatIrt = 0;
  let potentialVatIrt = 0;
  let totalIrt = 0;

  for (const item of cart) {
    const qty = item.qty || 1;
    count += qty;
    totalGrams += Number(item.netWeightGrams || 0) * qty;

    const c = computeLocalItemPrice(item, paymentMode);
    goldBaseIrt += c.goldBaseIrt * qty;
    ojratIrt += c.ojratIrt * qty;
    profitIrt += c.profitIrt * qty;
    stoneIrt += c.stoneIrt * qty;
    vatIrt += c.vatIrt * qty;
    potentialVatIrt += c.potentialVatIrt * qty;
    totalIrt += (liveReady ? c.totalIrt : c.totalIrt || item.unitTotalIrt || 0) * qty;
  }

  return {
    paymentMode,
    count,
    totalGrams: Number(totalGrams.toFixed(3)),
    goldBaseIrt,
    ojratIrt,
    profitIrt,
    stoneIrt,
    vatIrt,
    potentialVatIrt,
    totalIrt,
  };
}

export function getCartTotals() {
  const b = getDetailedCartBreakdown();
  return {
    count: b.count,
    totalIrt: b.totalIrt,
    totalGrams: b.totalGrams,
  };
}

import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { env } from '../config/env.js';
import { db } from '../db/database.js';
import { postSaleJournalEntry } from './accounting.js';

export const STORE_GUILD_PROFILE = {
  brandEn: 'SHADIGOLD',
  brandFa: 'گالری طلا و جواهرات شادی گلد',
  ownerFa: 'رنجبر خطیب',
  addressFa: 'تبریز، نصف راه، کوی اشکان، مجتمع کوه نور، طبقه منفی یک، پلاک ۴۰',
  phoneFa: '۰۹۱۴ ۹۱۴ ۵۹۴۲',
  phoneLatin: '+98 914 914 5942',
  instagram: '@shadi__goldgallery',
  guildLicense: env.shopGuildLicense,
};

export function ensureInvoiceForOrder(orderId, actorUserId = null) {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!order) return null;

  const existing = db.prepare('SELECT * FROM invoices WHERE order_id = ?').get(order.id);
  if (existing) {
    if (!order.invoice_code) {
      db.prepare('UPDATE orders SET invoice_code = ? WHERE id = ?').run(existing.invoice_code, order.id);
    }
    return existing;
  }

  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
  let totalWeight = 0;
  let goldBaseTotal = 0;
  let ojratTotal = 0;
  let profitTotal = 0;
  let stoneTotal = 0;

  for (const it of items) {
    const qty = Number(it.qty || 1);
    totalWeight += Number(it.net_weight_grams) * qty;
    goldBaseTotal += Math.round(Number(it.net_weight_grams) * Number(it.unit_gold_rate_irt) * qty);
    ojratTotal += Math.round(Number(it.ojrat_irt) * qty);
    profitTotal += Math.round(Number(it.profit_irt) * qty);
    stoneTotal += Math.round(Number(it.stone_irt) * qty);
  }

  const suffix = order.order_code.replace(/[^0-9]/g, '').slice(-4) || String(crypto.randomInt(1000, 9999));
  const invoiceCode = `INV-SG-1405-${suffix}`;
  const verifySerial = `SGV-${suffix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const sealHash = crypto
    .createHmac('sha256', env.sessionSecret)
    .update(`${invoiceCode}|${verifySerial}|${order.total_irt}|${totalWeight.toFixed(3)}`)
    .digest('hex')
    .slice(0, 20)
    .toUpperCase();

  db.prepare(
    `INSERT INTO invoices (
      invoice_code, verify_serial, order_id, buyer_name, buyer_phone, buyer_national_id,
      gold_rate_18k_irt, total_weight_grams, gold_base_total_irt, ojrat_total_irt,
      profit_total_irt, stone_total_irt, vat_irt, total_irt, seal_hash
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    invoiceCode,
    verifySerial,
    order.id,
    order.customer_name,
    order.customer_phone,
    order.customer_national_id || '',
    order.gold_rate_18k_irt,
    Number(totalWeight.toFixed(3)),
    goldBaseTotal,
    ojratTotal,
    profitTotal,
    stoneTotal,
    order.vat_irt,
    order.total_irt,
    sealHash
  );

  db.prepare('UPDATE orders SET invoice_code = ? WHERE id = ?').run(invoiceCode, order.id);

  // Sync automatically with Double-Entry Accounting Ledger
  postSaleJournalEntry(order, items, actorUserId);

  return db.prepare('SELECT * FROM invoices WHERE invoice_code = ?').get(invoiceCode);
}

export async function getInvoicePayload(invoiceCodeOrOrderCode) {
  const inv = db
    .prepare(
      `SELECT i.* FROM invoices i
       JOIN orders o ON o.id = i.order_id
       WHERE i.invoice_code = ? OR o.order_code = ?`
    )
    .get(invoiceCodeOrOrderCode, invoiceCodeOrOrderCode);
  if (!inv) return null;

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(inv.order_id);
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(inv.order_id);
  const verifyUrl = `${env.publicBaseUrl}/verify/${encodeURIComponent(inv.verify_serial)}`;
  const qrSvg = await QRCode.toString(verifyUrl, {
    type: 'svg',
    margin: 1,
    width: 148,
    color: { dark: '#0E2C1C', light: '#F8F6F1' },
  });

  return {
    store: STORE_GUILD_PROFILE,
    invoice: inv,
    order: {
      orderCode: order.order_code,
      paymentGateway: order.payment_gateway,
      paymentRef: order.payment_ref,
      shippingMethod: order.shipping_method,
      shippingFeeIrt: order.shipping_fee_irt,
      shippingAddress: order.shipping_address,
      createdAt: order.created_at,
    },
    items,
    verifyUrl,
    qrSvg,
  };
}

export function getPublicVerification(serial) {
  const inv = db.prepare('SELECT * FROM invoices WHERE verify_serial = ?').get(serial);
  if (!inv) return null;

  const items = db
    .prepare('SELECT title_fa, sku, gold_karat, net_weight_grams, stone_weight_grams, qty, selected_metal, selected_gem FROM order_items WHERE order_id = ?')
    .all(inv.order_id);

  // Mask buyer name to initials for public authenticity privacy
  const parts = String(inv.buyer_name || '').trim().split(/\s+/).filter(Boolean);
  const buyerInitials = parts.map((p) => `${p[0]}.`).join(' ') || 'مشتری گالری';

  return {
    verified: true,
    verifySerial: inv.verify_serial,
    invoiceCode: inv.invoice_code,
    sealHash: inv.seal_hash,
    issuedAt: inv.issued_at,
    buyerInitials,
    totalWeightGrams: inv.total_weight_grams,
    goldRate18kAtPurchaseIrt: inv.gold_rate_18k_irt,
    store: STORE_GUILD_PROFILE,
    items,
  };
}

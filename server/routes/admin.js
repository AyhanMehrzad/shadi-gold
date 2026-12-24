import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { ROOT_DIR } from '../config/env.js';
import { db, getPricingSettings } from '../db/database.js';
import { getAccountingSummary, postManualJournalEntry, postRepairJournalEntry } from '../services/accounting.js';
import { getLiveMarketPrices, priceStreamBus } from '../services/arzdigital.js';
import { requireAdmin } from '../services/auth.js';
import { ensureInvoiceForOrder } from '../services/invoiceService.js';
import { calculateJewelryPrice } from '../services/pricing.js';
import { ORDER_STAGE_FLOW } from '../services/shipping.js';
import { REPAIR_ISSUES, REPAIR_STAGES } from './repairs.js';
import { trackingEventsBus } from './shipping.js';

const router = Router();
router.use(requireAdmin);

router.get('/dashboard', async (_req, res) => {
  try {
    const live = await getLiveMarketPrices();
    const settings = getPricingSettings();

    const totalUsers = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
    const totalProducts = db.prepare('SELECT COUNT(*) AS c FROM products').get().c;
    const lowStockCount = db.prepare('SELECT COUNT(*) AS c FROM products WHERE stock_qty <= low_stock_threshold').get().c;
    const activeOrdersCount = db.prepare("SELECT COUNT(*) AS c FROM orders WHERE order_status NOT IN ('delivered', 'cancelled')").get().c;
    const bespokeNewCount = db.prepare("SELECT COUNT(*) AS c FROM bespoke_requests WHERE status = 'new'").get().c;

    const paidTotal = db.prepare("SELECT COALESCE(SUM(total_irt), 0) AS s FROM orders WHERE payment_status = 'paid'").get().s;
    const recentOrders = db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 6').all();
    const topProducts = db.prepare('SELECT * FROM products ORDER BY sales_count DESC LIMIT 4').all().map((p) => ({
      ...p,
      pricing: calculateJewelryPrice(p, live.prices, settings),
    }));
    const recentEvents = db.prepare('SELECT * FROM shipment_events ORDER BY id DESC LIMIT 5').all();

    res.json({
      kpis: {
        totalUsers,
        totalProducts,
        lowStockCount,
        activeOrdersCount,
        bespokeNewCount,
        paidTotalIrt: paidTotal,
        gold18kRateIrt: live.prices['gold-gerami-18']?.price_irt || 6480000,
        emamiCoinIrt: live.prices['emami-gold']?.price_irt || 74900000,
      },
      priceSource: live.source,
      priceUpdatedAt: live.updatedAt,
      recentOrders,
      topProducts,
      recentEvents,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/products', async (_req, res) => {
  const live = await getLiveMarketPrices();
  const settings = getPricingSettings();
  const rows = db.prepare('SELECT * FROM products ORDER BY id DESC').all();
  const items = rows.map((p) => ({ ...p, pricing: calculateJewelryPrice(p, live.prices, settings) }));
  res.json({
    gold18kRateIrt: live.prices['gold-gerami-18']?.price_irt || 6480000,
    source: live.source,
    items,
  });
});

router.post('/products', async (req, res) => {
  try {
    const b = req.body || {};
    const slug =
      String(b.slug || b.sku || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-') || `sg-${Date.now()}`;
    const sku = String(b.sku || `SG-${Date.now().toString().slice(-5)}`).trim().toUpperCase();

    const ins = db
      .prepare(
        `INSERT INTO products (
          slug, sku, title_fa, title_en, category_slug, collection_slug,
          short_desc_fa, description_fa, gold_karat, net_weight_grams, stone_weight_grams,
          stone_price_irt, ojrat_type, ojrat_value, profit_percent, vat_percent,
          stock_qty, low_stock_threshold, is_made_to_order, default_metal, default_gem,
          model_url, showcase_mode, showcase_slot, showcase_scale, is_featured, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        slug,
        sku,
        String(b.titleFa || '').trim(),
        String(b.titleEn || b.titleFa || 'ShadiGold Piece').trim(),
        String(b.categorySlug || 'rings'),
        String(b.collectionSlug || 'bridal-royale'),
        String(b.shortDescFa || '').trim(),
        String(b.descriptionFa || b.shortDescFa || '').trim(),
        Number(b.goldKarat || 18),
        Number(b.netWeightGrams || 3.5),
        Number(b.stoneWeightGrams || 0),
        Number(b.stonePriceIrt || 0),
        String(b.ojratType || 'percent'),
        Number(b.ojratValue ?? 14),
        Number(b.profitPercent ?? 7),
        Number(b.vatPercent ?? 10),
        Number(b.stockQty ?? 1),
        Number(b.lowStockThreshold ?? 2),
        b.isMadeToOrder ? 1 : 0,
        String(b.defaultMetal || 'yellow-gold'),
        String(b.defaultGem || 'diamond'),
        String(b.modelUrl || '/models/shadigold-solitaire-ring.glb'),
        String(b.showcaseMode || 'glb'),
        String(b.showcaseSlot || ''),
        Math.max(0.4, Math.min(2.5, Number(b.showcaseScale || 1))),
        b.isFeatured ? 1 : 0,
        String(b.status || 'active')
      );

    db.prepare(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, details_json)
       VALUES (?, 'create_product', 'product', ?, ?)`
    ).run(req.user.id, String(ins.lastInsertRowid), JSON.stringify({ sku }));

    const created = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(ins.lastInsertRowid));
    res.json({ ok: true, product: created });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.patch('/products/:id', (req, res) => {
  try {
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'محصول یافت نشد.' });
    const b = req.body || {};

    db.prepare(
      `UPDATE products SET
        title_fa = ?, net_weight_grams = ?, gold_karat = ?, ojrat_type = ?, ojrat_value = ?,
        stone_price_irt = ?, stock_qty = ?, status = ?, default_metal = ?, default_gem = ?,
        showcase_slot = ?, showcase_scale = ?
       WHERE id = ?`
    ).run(
      b.titleFa ?? existing.title_fa,
      Number(b.netWeightGrams ?? existing.net_weight_grams),
      Number(b.goldKarat ?? existing.gold_karat),
      b.ojratType ?? existing.ojrat_type,
      Number(b.ojratValue ?? existing.ojrat_value),
      Number(b.stonePriceIrt ?? existing.stone_price_irt),
      Number(b.stockQty ?? existing.stock_qty),
      b.status ?? existing.status,
      b.defaultMetal ?? existing.default_metal,
      b.defaultGem ?? existing.default_gem,
      b.showcaseSlot !== undefined ? String(b.showcaseSlot || '') : existing.showcase_slot || '',
      Math.max(0.4, Math.min(2.5, Number(b.showcaseScale ?? existing.showcase_scale ?? 1))),
      existing.id
    );
    const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(existing.id);
    res.json({ ok: true, product: updated });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/products/:id', (req, res) => {
  db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

router.post('/products/upload-glb', (req, res) => {
  try {
    const { filename, dataBase64 } = req.body || {};
    if (!dataBase64) return res.status(400).json({ error: 'فایل GLB ارسال نشده است.' });
    const raw = String(dataBase64).replace(/^data:[^;]+;base64,/, '');
    const buf = Buffer.from(raw, 'base64');
    if (buf.length < 20 || buf.toString('ascii', 0, 4) !== 'glTF') {
      return res.status(400).json({ error: 'فرمت فایل نامعتبر است (فقط فایل‌های استاندارد .glb پذیرفته می‌شوند).' });
    }
    const safeName = `${Date.now()}-${String(filename || 'model.glb').replace(/[^a-zA-Z0-9._-]/g, '')}`;
    const finalName = safeName.endsWith('.glb') ? safeName : `${safeName}.glb`;
    const pubTarget = path.join(ROOT_DIR, 'public', 'models', finalName);
    fs.mkdirSync(path.dirname(pubTarget), { recursive: true });
    fs.writeFileSync(pubTarget, buf);
    const distTarget = path.join(ROOT_DIR, 'dist', 'models', finalName);
    if (fs.existsSync(path.join(ROOT_DIR, 'dist'))) {
      fs.mkdirSync(path.dirname(distTarget), { recursive: true });
      fs.writeFileSync(distTarget, buf);
    }
    res.json({ ok: true, modelUrl: `/models/${finalName}`, sizeBytes: buf.length });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/orders', (_req, res) => {
  const orders = db
    .prepare('SELECT * FROM orders ORDER BY id DESC')
    .all()
    .map((ord) => ({
      ...ord,
      items: db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(ord.id),
      events: db.prepare('SELECT * FROM shipment_events WHERE order_id = ? ORDER BY id DESC').all(ord.id),
    }));
  res.json({ orders, stageFlow: ORDER_STAGE_FLOW });
});

router.patch('/orders/:code/status', (req, res) => {
  try {
    const order = db.prepare('SELECT * FROM orders WHERE order_code = ?').get(req.params.code);
    if (!order) return res.status(404).json({ error: 'سفارش یافت نشد.' });

    const { orderStatus, courierName, courierPhone, trackingBarcode, estimatedArrivalText, note, locationFa } = req.body || {};
    const stageMeta = ORDER_STAGE_FLOW.find((s) => s.code === orderStatus);
    if (!stageMeta && orderStatus !== 'cancelled') {
      return res.status(400).json({ error: 'وضعیت سفارش نامعتبر است.' });
    }

    db.prepare(
      `UPDATE orders SET
        order_status = ?,
        courier_name = COALESCE(NULLIF(?, ''), courier_name),
        courier_phone = COALESCE(NULLIF(?, ''), courier_phone),
        tracking_barcode = COALESCE(NULLIF(?, ''), tracking_barcode),
        estimated_arrival_text = COALESCE(NULLIF(?, ''), estimated_arrival_text),
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      orderStatus,
      courierName || '',
      courierPhone || '',
      trackingBarcode || '',
      estimatedArrivalText || '',
      order.id
    );

    db.prepare(
      `INSERT INTO shipment_events (order_id, status_code, title_fa, description_fa, location_fa, eta_text)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      order.id,
      orderStatus,
      stageMeta ? stageMeta.titleFa : 'لغو سفارش',
      note || (stageMeta ? stageMeta.descriptionFa : 'سفارش توسط مدیر لغو شد.'),
      locationFa || `${order.city}، ${order.district || 'گالری کوه نور'}`,
      estimatedArrivalText || order.estimated_arrival_text
    );

    trackingEventsBus.emit('order-updated', order.order_code);
    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id);
    res.json({ ok: true, order: updated });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/orders/:code/verify-delivery-otp', (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE order_code = ?').get(req.params.code);
  if (!order) return res.status(404).json({ error: 'سفارش یافت نشد.' });
  const otp = String(req.body?.otp || '').replace(/\D/g, '');
  if (otp !== order.delivery_otp) {
    return res.status(400).json({ error: 'کد تحویل ۴ رقمی واردشده با کد مشتری مطابقت ندارد.' });
  }

  db.prepare("UPDATE orders SET order_status = 'delivered', estimated_arrival_text = 'تحویل داده شد', updated_at = datetime('now') WHERE id = ?").run(
    order.id
  );
  db.prepare(
    `INSERT INTO shipment_events (order_id, status_code, title_fa, description_fa, location_fa, eta_text)
     VALUES (?, 'delivered', 'تحویل نهایی با کد تأیید ۴ رقمی', 'تحویل مرسوله با تطبیق کد امنیتی خریدار تأیید شد.', ?, 'تحویل شد')`
  ).run(order.id, `${order.city}، ${order.district}`);

  trackingEventsBus.emit('order-updated', order.order_code);
  res.json({ ok: true, message: 'تحویل سفارش با موفقیت تأیید شد.' });
});

router.get('/users', (_req, res) => {
  const users = db
    .prepare(
      `SELECT u.*,
        (SELECT COALESCE(SUM(total_irt), 0) FROM orders o WHERE o.user_id = u.id AND o.payment_status = 'paid') AS total_spent_irt,
        (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS order_count
       FROM users u ORDER BY u.id DESC`
    )
    .all();
  res.json({ users });
});

router.patch('/users/:id', (req, res) => {
  const { role, status } = req.body || {};
  db.prepare('UPDATE users SET role = COALESCE(?, role), status = COALESCE(?, status) WHERE id = ?').run(
    role || null,
    status || null,
    req.params.id
  );
  res.json({ ok: true });
});

router.get('/finance', async (_req, res) => {
  try {
    const live = await getLiveMarketPrices();
    const rate18k = live.prices['gold-gerami-18']?.price_irt || 6480000;
    const accounting = getAccountingSummary(rate18k);

    const orders = db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
    const transfers = db
      .prepare(
        `SELECT t.*, o.customer_name, o.customer_phone
         FROM card_transfers t JOIN orders o ON o.id = t.order_id
         ORDER BY CASE WHEN t.status = 'pending' THEN 0 ELSE 1 END, t.id DESC`
      )
      .all();
    const invoices = db.prepare('SELECT * FROM invoices ORDER BY id DESC LIMIT 50').all();

    res.json({
      accounting,
      transfers,
      invoices,
      transactions: orders.map((o) => ({
        orderCode: o.order_code,
        invoiceCode: o.invoice_code || '',
        customerName: o.customer_name,
        gateway: o.payment_gateway,
        paymentRef: o.payment_ref || 'در انتظار',
        totalIrt: o.total_irt,
        vatIrt: o.vat_irt,
        paymentStatus: o.payment_status,
        createdAt: o.created_at,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/finance/journal', async (req, res) => {
  try {
    const live = await getLiveMarketPrices();
    const rate18k = live.prices['gold-gerami-18']?.price_irt || 6480000;
    const { descriptionFa, accountCode, direction, amountIrt, gramsDelta } = req.body || {};
    if (!descriptionFa || !amountIrt) {
      return res.status(400).json({ error: 'شرح سند و مبلغ الزامی است.' });
    }
    const entryCode = postManualJournalEntry({
      descriptionFa: String(descriptionFa).trim(),
      accountCode,
      direction: direction === 'income' ? 'income' : 'expense',
      amountIrt: Number(amountIrt),
      gramsDelta: Number(gramsDelta || 0),
      goldRate18kIrt: rate18k,
      actorUserId: req.user.id,
    });
    res.json({ ok: true, entryCode });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/finance/export.csv', async (_req, res) => {
  const live = await getLiveMarketPrices();
  const rate18k = live.prices['gold-gerami-18']?.price_irt || 6480000;
  const { ledger } = getAccountingSummary(rate18k);
  const header = 'EntryCode,Date,Type,Reference,Description,Gold18kRateIRT,FlowIRT\n';
  const rows = ledger
    .map(
      (r) =>
        `"${r.entry_code}","${r.entry_date}","${r.reference_type}","${r.reference_code}","${String(r.description_fa).replace(/"/g, '""')}",${r.gold_rate_18k_irt},${r.flow_irt}`
    )
    .join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="shadigold-ledger.csv"');
  res.send('\uFEFF' + header + rows);
});

router.post('/finance/transfers/:id/approve', (req, res) => {
  const transfer = db.prepare('SELECT * FROM card_transfers WHERE id = ?').get(req.params.id);
  if (!transfer) return res.status(404).json({ error: 'رسید کارت به کارت یافت نشد.' });

  db.prepare(
    `UPDATE card_transfers SET status = 'approved', reviewer_note = ?, reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ?`
  ).run(String(req.body?.note || 'تأیید واریز توسط واحد مالی'), req.user.id, transfer.id);

  db.prepare(
    `UPDATE orders SET payment_status = 'paid', order_status = 'confirmed', payment_ref = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(transfer.tracking_code, transfer.order_id);

  const inv = ensureInvoiceForOrder(transfer.order_id, req.user.id);
  db.prepare(
    `INSERT INTO shipment_events (order_id, status_code, title_fa, description_fa, location_fa, eta_text)
     VALUES (?, 'confirmed', 'تأیید واریز کارت به کارت و صدور فاکتور رسمی', ?, 'واحد مالی گالری شادی گلد', 'آماده پردازش')`
  ).run(transfer.order_id, `واریز با کد پیگیری ${transfer.tracking_code} تأیید و فاکتور ${inv.invoice_code} صادر شد.`);

  trackingEventsBus.emit('order-updated', transfer.order_code);
  res.json({ ok: true, invoiceCode: inv.invoice_code, message: 'واریز تأیید، فاکتور رسمی صادر و سند حسابداری ثبت شد.' });
});

router.post('/finance/transfers/:id/reject', (req, res) => {
  const transfer = db.prepare('SELECT * FROM card_transfers WHERE id = ?').get(req.params.id);
  if (!transfer) return res.status(404).json({ error: 'رسید یافت نشد.' });

  const reason = String(req.body?.note || 'عدم تطابق مبلغ یا شماره پیگیری واریز');
  db.prepare(
    `UPDATE card_transfers SET status = 'rejected', reviewer_note = ?, reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ?`
  ).run(reason, req.user.id, transfer.id);

  db.prepare("UPDATE orders SET payment_status = 'failed', updated_at = datetime('now') WHERE id = ?").run(
    transfer.order_id
  );
  res.json({ ok: true, message: 'رسید رد شد و وضعیت سفارش بروزرسانی گردید.' });
});

router.get('/repairs', (_req, res) => {
  const repairs = db.prepare('SELECT * FROM repair_requests ORDER BY id DESC').all();
  res.json({ repairs, issues: REPAIR_ISSUES, stages: REPAIR_STAGES });
});

router.patch('/repairs/:code', async (req, res) => {
  const row = db.prepare('SELECT * FROM repair_requests WHERE repair_code = ?').get(req.params.code);
  if (!row) return res.status(404).json({ error: 'درخواست تعمیر یافت نشد.' });

  const { status, adminQuoteIrt, adminNote } = req.body || {};
  const nextStatus = status || row.status;
  const nextQuote = adminQuoteIrt !== undefined && adminQuoteIrt !== '' ? Number(adminQuoteIrt) : row.admin_quote_irt;

  db.prepare(
    `UPDATE repair_requests SET status = ?, admin_quote_irt = ?, admin_note = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(nextStatus, nextQuote, adminNote ?? row.admin_note, row.id);

  if (nextStatus === 'delivered') {
    const live = await getLiveMarketPrices();
    const updated = db.prepare('SELECT * FROM repair_requests WHERE id = ?').get(row.id);
    postRepairJournalEntry(updated, live.prices['gold-gerami-18']?.price_irt || 6480000, req.user.id);
  }

  res.json({ ok: true, message: 'وضعیت تعمیر بروزرسانی شد.' });
});

router.get('/bespoke', (_req, res) => {
  const requests = db.prepare('SELECT * FROM bespoke_requests ORDER BY id DESC').all();
  const appointments = db.prepare('SELECT * FROM appointments ORDER BY id DESC').all();
  res.json({ requests, appointments });
});

router.get('/settings', (_req, res) => {
  res.json({ settings: getPricingSettings() });
});

router.patch('/settings', async (req, res) => {
  const cur = getPricingSettings();
  const b = req.body || {};
  db.prepare(
    `UPDATE pricing_settings SET
      spread_percent = ?, default_profit_percent = ?, default_vat_percent = ?,
      price_lock_minutes = ?, tabriz_vip_fee_irt = ?, free_shipping_threshold_irt = ?,
      nationwide_post_fee_irt = ?, maintenance_mode = ?, card_to_card_apply_tax = ?
     WHERE id = 1`
  ).run(
    Number(b.spreadPercent ?? cur.spread_percent),
    Number(b.defaultProfitPercent ?? cur.default_profit_percent),
    Number(b.defaultVatPercent ?? cur.default_vat_percent),
    Number(b.priceLockMinutes ?? cur.price_lock_minutes),
    Number(b.tabrizVipFeeIrt ?? cur.tabriz_vip_fee_irt),
    Number(b.freeShippingThresholdIrt ?? cur.free_shipping_threshold_irt),
    Number(b.nationwidePostFeeIrt ?? cur.nationwide_post_fee_irt),
    b.maintenanceMode ? 1 : 0,
    b.cardToCardApplyTax !== undefined ? (b.cardToCardApplyTax ? 1 : 0) : cur.card_to_card_apply_tax
  );
  // Push updated pricing settings immediately over SSE to all open browsers
  getLiveMarketPrices().then((live) => priceStreamBus.emit('prices-updated', live)).catch(() => {});
  res.json({ ok: true, settings: getPricingSettings() });
});

export default router;

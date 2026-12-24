import crypto from 'node:crypto';
import { Router } from 'express';
import { db, getPricingSettings } from '../db/database.js';
import { getLiveMarketPrices } from '../services/arzdigital.js';
import { calculateJewelryPrice } from '../services/pricing.js';

const router = Router();

function hydrateProduct(row, rates, settings) {
  const pricing = calculateJewelryPrice(row, rates, settings);
  return {
    id: row.id,
    slug: row.slug,
    sku: row.sku,
    titleFa: row.title_fa,
    titleEn: row.title_en,
    categorySlug: row.category_slug,
    collectionSlug: row.collection_slug,
    shortDescFa: row.short_desc_fa,
    descriptionFa: row.description_fa,
    goldKarat: row.gold_karat,
    netWeightGrams: row.net_weight_grams,
    stoneWeightGrams: row.stone_weight_grams,
    stonePriceIrt: row.stone_price_irt,
    ojratType: row.ojrat_type,
    ojratValue: row.ojrat_value,
    profitPercent: Number(row.profit_percent ?? settings.default_profit_percent ?? 7),
    vatPercent: Number(row.vat_percent ?? settings.default_vat_percent ?? 10),
    stockQty: row.stock_qty,
    isMadeToOrder: Boolean(row.is_made_to_order),
    leadTimeDays: row.lead_time_days,
    defaultMetal: row.default_metal,
    defaultGem: row.default_gem,
    modelUrl: row.model_url,
    showcaseMode: row.showcase_mode,
    showcaseSlot: row.showcase_slot || '',
    showcaseScale: Number(row.showcase_scale || 1),
    isFeatured: Boolean(row.is_featured),
    status: row.status,
    salesCount: row.sales_count,
    pricing,
  };
}

router.get('/products', async (req, res) => {
  try {
    const live = await getLiveMarketPrices();
    const settings = getPricingSettings();
    const rows = db.prepare("SELECT * FROM products WHERE status != 'draft' ORDER BY is_featured DESC, sales_count DESC").all();

    let items = rows.map((r) => hydrateProduct(r, live.prices, settings));

    const { category, collection, metal, gem, q, maxPrice, minGrams, maxGrams, featured, inStock, sort } = req.query;
    if (category && category !== 'all') items = items.filter((p) => p.categorySlug === category);
    if (collection && collection !== 'all') items = items.filter((p) => p.collectionSlug === collection);
    if (metal && metal !== 'all') items = items.filter((p) => p.defaultMetal === metal);
    if (gem && gem !== 'all') items = items.filter((p) => p.defaultGem === gem);
    if (featured === '1') items = items.filter((p) => p.isFeatured);
    if (inStock === '1') items = items.filter((p) => p.stockQty > 0);
    if (maxPrice) items = items.filter((p) => p.pricing.totalIrt <= Number(maxPrice));
    if (minGrams) items = items.filter((p) => p.netWeightGrams >= Number(minGrams));
    if (maxGrams) items = items.filter((p) => p.netWeightGrams <= Number(maxGrams));
    if (q) {
      const needle = String(q).trim().toLowerCase();
      items = items.filter(
        (p) =>
          p.titleFa.toLowerCase().includes(needle) ||
          p.titleEn.toLowerCase().includes(needle) ||
          p.sku.toLowerCase().includes(needle) ||
          p.shortDescFa.toLowerCase().includes(needle)
      );
    }

    if (sort === 'price_asc') items.sort((a, b) => a.pricing.totalIrt - b.pricing.totalIrt);
    else if (sort === 'price_desc') items.sort((a, b) => b.pricing.totalIrt - a.pricing.totalIrt);
    else if (sort === 'weight_asc') items.sort((a, b) => a.netWeightGrams - b.netWeightGrams);
    else if (sort === 'bestseller') items.sort((a, b) => b.salesCount - a.salesCount);

    res.json({
      source: live.source,
      updatedAt: live.updatedAt,
      gold18kRateIrt: live.prices['gold-gerami-18']?.price_irt || 6480000,
      items,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/products/:slug', async (req, res) => {
  try {
    const live = await getLiveMarketPrices();
    const settings = getPricingSettings();
    const row = db.prepare('SELECT * FROM products WHERE slug = ? OR id = ?').get(req.params.slug, req.params.slug);
    if (!row) {
      return res.status(404).json({ error: 'محصول مورد نظر یافت نشد.' });
    }
    const product = hydrateProduct(row, live.prices, settings);
    const relatedRows = db
      .prepare("SELECT * FROM products WHERE id != ? AND status != 'draft' ORDER BY is_featured DESC LIMIT 4")
      .all(row.id);

    res.json({
      source: live.source,
      updatedAt: live.updatedAt,
      product,
      related: relatedRows.map((r) => hydrateProduct(r, live.prices, settings)),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/atelier', (req, res) => {
  try {
    const b = req.body || {};
    const customerName = String(b.customerName || req.user?.full_name || '').trim();
    const customerPhone = String(b.customerPhone || req.user?.phone || '').trim();
    if (!customerName || !customerPhone) {
      return res.status(400).json({ error: 'نام و شماره تماس برای ثبت سفارش اختصاصی الزامی است.' });
    }
    const requestCode = `SG-ATL-${crypto.randomInt(1000, 9999)}`;
    db.prepare(
      `INSERT INTO bespoke_requests (
        user_id, request_code, customer_name, customer_phone, silhouette,
        metal, gem, target_weight_grams, ring_size, engraving_text, budget_irt, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      req.user?.id || null,
      requestCode,
      customerName,
      customerPhone,
      String(b.silhouette || 'solitaire-ring'),
      String(b.metal || 'yellow-gold'),
      String(b.gem || 'diamond'),
      Number(b.targetWeightGrams || 4.5),
      String(b.ringSize || '54'),
      String(b.engravingText || '').slice(0, 32),
      Math.round(Number(b.budgetIrt || 0)),
      String(b.notes || '').slice(0, 600)
    );
    res.json({
      ok: true,
      requestCode,
      message: 'درخواست طراحی اختصاصی شما برای کارگاه شادی‌گلد ثبت شد.',
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/appointments', (req, res) => {
  try {
    const b = req.body || {};
    const fullName = String(b.fullName || req.user?.full_name || '').trim();
    const phone = String(b.phone || req.user?.phone || '').trim();
    const preferredDate = String(b.preferredDate || '').trim();
    const preferredSlot = String(b.preferredSlot || '۱۷:۰۰ تا ۱۹:۰۰').trim();
    if (!fullName || !phone || !preferredDate) {
      return res.status(400).json({ error: 'لطفاً نام، شماره تماس و تاریخ مراجعه را تکمیل کنید.' });
    }
    const ins = db
      .prepare(
        `INSERT INTO appointments (user_id, full_name, phone, preferred_date, preferred_slot, interest_note)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(req.user?.id || null, fullName, phone, preferredDate, preferredSlot, String(b.interestNote || ''));

    res.json({
      ok: true,
      appointmentId: Number(ins.lastInsertRowid),
      message: 'نوبت بازدید VIP در گالری مجتمع کوه نور با موفقیت ثبت شد.',
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;

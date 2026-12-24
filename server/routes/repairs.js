import crypto from 'node:crypto';
import { Router } from 'express';
import { db } from '../db/database.js';
import { getLiveMarketPrices } from '../services/arzdigital.js';
import { getGoldRateForKarat } from '../services/pricing.js';

const router = Router();

export const REPAIR_ISSUES = {
  resizing: { labelFa: 'تغییر سایز انگشتر (کوچک یا بزرگ کردن)', baseLaborIrt: 650000 },
  polishing: { labelFa: 'پرداخت، جلا و آبکاری رودیوم / طلا', baseLaborIrt: 550000 },
  stone_setting: { labelFa: 'مخراج‌کاری و تثبیت مجدد نگین / برلیان', baseLaborIrt: 1100000 },
  soldering: { labelFa: 'جوش لیزری زنجیر، قفل یا دستبند', baseLaborIrt: 480000 },
  plating: { labelFa: 'تغییر رنگ آبکاری (زرد / رزگلد / سفید)', baseLaborIrt: 750000 },
  custom_fix: { labelFa: 'ترمیم تخصصی و بازسازی کامل قطعه', baseLaborIrt: 1400000 },
};

export const REPAIR_STAGES = [
  { code: 'submitted', titleFa: 'ثبت درخواست آنلاین' },
  { code: 'quoted', titleFa: 'بررسی کارگاه و قیمت‌گذاری دقیق' },
  { code: 'in_repair', titleFa: 'در حال تعمیر در کارگاه کوه نور' },
  { code: 'ready_for_delivery', titleFa: 'آماده تحویل / ارسال VIP' },
  { code: 'delivered', titleFa: 'تحویل‌شده به مشتری' },
];

async function estimateRepairCost(issueType, extraGoldGrams = 0, karat = 18) {
  const live = await getLiveMarketPrices();
  const issue = REPAIR_ISSUES[issueType] || REPAIR_ISSUES.polishing;
  const goldRate = getGoldRateForKarat(live.prices, karat, 0);
  const grams = Math.max(0, Math.min(10, Number(extraGoldGrams || 0)));
  const goldCostIrt = Math.round(grams * goldRate);
  const laborIrt = issue.baseLaborIrt;
  const estimatedTotalIrt = Math.round((goldCostIrt + laborIrt) / 10000) * 10000;
  return {
    issueLabelFa: issue.labelFa,
    goldRateIrt: goldRate,
    goldCostIrt,
    laborIrt,
    estimatedTotalIrt,
    priceSource: live.source,
    updatedAt: live.updatedAt,
  };
}

router.get('/repairs/estimate', async (req, res) => {
  try {
    const est = await estimateRepairCost(
      String(req.query.issueType || 'resizing'),
      Number(req.query.grams || 0),
      Number(req.query.karat || 18)
    );
    res.json({ ok: true, issues: REPAIR_ISSUES, ...est });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/repairs', async (req, res) => {
  try {
    const b = req.body || {};
    const customerName = String(b.customerName || req.user?.full_name || '').trim();
    const customerPhone = String(b.customerPhone || req.user?.phone || '').trim();
    const itemType = String(b.itemType || 'انگشتر').trim();
    const issueType = REPAIR_ISSUES[b.issueType] ? b.issueType : 'resizing';
    const descriptionFa = String(b.descriptionFa || '').trim();
    const estimatedGoldGrams = Math.max(0, Math.min(10, Number(b.estimatedGoldGrams || 0)));
    const goldKarat = Number(b.goldKarat || 18);
    const photoDataUrl = typeof b.photoDataUrl === 'string' && b.photoDataUrl.startsWith('data:image/')
      ? b.photoDataUrl.slice(0, 4_000_000)
      : '';

    if (!customerName || !customerPhone || !descriptionFa) {
      return res.status(400).json({ error: 'نام، شماره تماس و شرح مشکل قطعه الزامی است.' });
    }

    const est = await estimateRepairCost(issueType, estimatedGoldGrams, goldKarat);
    const repairCode = `SG-REP-${crypto.randomInt(1000, 9999)}`;

    db.prepare(
      `INSERT INTO repair_requests (
        repair_code, user_id, customer_name, customer_phone, item_type, issue_type,
        description_fa, estimated_gold_grams, gold_karat, base_labor_irt, estimated_total_irt, photo_data_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      repairCode,
      req.user?.id || null,
      customerName,
      customerPhone,
      itemType,
      issueType,
      descriptionFa,
      estimatedGoldGrams,
      goldKarat,
      est.laborIrt,
      est.estimatedTotalIrt,
      photoDataUrl
    );

    res.json({
      ok: true,
      repairCode,
      estimatedTotalIrt: est.estimatedTotalIrt,
      message: 'درخواست تعمیر آنلاین شما ثبت شد و در صف بررسی کارگاه شادی‌گلد قرار گرفت.',
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/repairs/track/:code', (req, res) => {
  const row = db
    .prepare('SELECT repair_code, customer_name, item_type, issue_type, description_fa, estimated_gold_grams, gold_karat, base_labor_irt, estimated_total_irt, admin_quote_irt, admin_note, status, created_at, updated_at FROM repair_requests WHERE repair_code = ?')
    .get(req.params.code.trim());
  if (!row) {
    return res.status(404).json({ error: 'کد پیگیری تعمیر یافت نشد.' });
  }
  res.json({
    ...row,
    issueLabelFa: REPAIR_ISSUES[row.issue_type]?.labelFa || row.issue_type,
    stages: REPAIR_STAGES,
  });
});

export default router;

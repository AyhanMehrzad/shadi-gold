import { Router } from 'express';
import { db, getPricingSettings } from '../db/database.js';
import { getLiveMarketPrices } from '../services/arzdigital.js';
import { calculateJewelryPrice } from '../services/pricing.js';

const router = Router();

function formatFa(n) {
  return Math.round(Number(n || 0)).toLocaleString('en-US').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

router.post('/assistant/chat', async (req, res) => {
  try {
    const rawMsg = String(req.body?.message || '').trim();
    if (!rawMsg) {
      return res.status(400).json({ error: 'پیامی وارد نشده است.' });
    }
    const q = rawMsg.toLowerCase();
    const live = await getLiveMarketPrices();
    const settings = getPricingSettings();
    const rate18 = live.prices['gold-gerami-18']?.price_irt || 6480000;
    const emami = live.prices['emami-gold']?.price_irt || 74900000;

    // 1. Live price / tax formula inquiries
    if (/(قیمت|نرخ|مالیات|اجرت|سود|فرمول|طلا|سکه|price|tax|vat)/i.test(q)) {
      return res.json({
        reply: `نرخ لحظه‌ای طلای ۱۸ عیار همین الان **${formatFa(rate18)} تومان** و سکه امامی **${formatFa(emami)} تومان** است.\n\nطبق قانون رسمی اتحادیه طلا و جواهر در شادی‌گلد:\n• اصل وزن طلای خام معاف از مالیات است (۰٪).\n• مالیات ${formatFa(settings.default_vat_percent)}٪ **فقط** روی مجموع اجرت ساخت + سود قانونی (${formatFa(settings.default_profit_percent)}٪) محاسبه می‌شود.\n• در مرحله تسویه، نرخ شما به مدت ${formatFa(settings.price_lock_minutes)} دقیقه قفل می‌ماند.`,
        suggestions: [
          { label: 'مشاهده کلکسیون‌ها', href: '/collections' },
          { label: 'پیشنهاد هدیه زیر ۳۰ میلیون', prompt: 'پیشنهاد هدیه زیر 30 میلیون' },
        ],
      });
    }

    // 2. Tabriz shipping / pickup / invoice inquiries
    if (/(تبریز|ارسال|پیک|پست|حضوری|کوه نور|فاکتور|مهر|کد تحویل|track|delivery)/i.test(q)) {
      return res.json({
        reply: `برای مشتریان **داخل تبریز**، ارسال همان‌روز با **پیک امن VIP شادی‌گلد** انجام می‌شود و تحویل فقط با ارائه **کد تحویل ۴ رقمی** به پیک صورت می‌گیرد. همچنین می‌توانید **تحویل حضوری در گالری (نصف‌راه، مجتمع کوه نور، طبقه منفی یک، پلاک ۴۰)** را رایگان انتخاب کنید.\n\nتمام خریدها همراه با **فاکتور رسمی اتحادیه، مهر دیجیتال و QR استعلام اصالت** صادر می‌شوند.`,
        suggestions: [
          { label: 'سفارش‌ها و رهگیری در پروفایل', href: '/account#orders' },
          { label: 'آدرس و نوبت حضوری گالری', href: '/about' },
        ],
      });
    }

    // 4. Budget / gift / product recommendation
    const numMatch = rawMsg.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).match(/(\d{1,3})\s*(میلیون|ملیون|m)?/i);
    if (/(هدیه|کادو|پیشنهاد|بودجه|میلیون|انگشتر|گردنبند|دستبند|زمرد|برلیان|سولیتر|gift|ring)/i.test(q)) {
      const budgetM = numMatch ? Number(numMatch[1]) : 50;
      const maxIrt = budgetM * 1_000_000;
      const rows = db.prepare("SELECT * FROM products WHERE status != 'draft'").all();
      const priced = rows
        .map((r) => ({ ...r, pricing: calculateJewelryPrice(r, live.prices, settings) }))
        .filter((p) => p.pricing.totalIrt <= maxIrt)
        .sort((a, b) => b.pricing.totalIrt - a.pricing.totalIrt)
        .slice(0, 3);

      if (priced.length > 0) {
        const listText = priced
          .map((p) => `• **${p.title_fa}** (${p.net_weight_grams} گرم) — ${formatFa(p.pricing.totalIrt)} تومان`)
          .join('\n');
        return res.json({
          reply: `بر اساس نرخ لحظه‌ای طلای ۱۸ عیار، بهترین انتخاب‌های شادی‌گلد تا سقف **${formatFa(maxIrt)} تومان**:\n\n${listText}`,
          suggestions: priced.map((p) => ({
            label: p.title_fa,
            href: `/product?slug=${encodeURIComponent(p.slug)}`,
          })),
        });
      }
    }

    // Default helpful concierge greeting
    return res.json({
      reply: `سلام! من دستیار هوشمند گالری **شادی‌گلد تبریز** هستم. چطور می‌توانم کمکتان کنم؟\n\nمی‌توانید درباره **نرخ لحظه‌ای طلا (${formatFa(rate18)} تومان)**، **پیشنهاد هدیه بر اساس بودجه**، **ارسال VIP تبریز** یا **فاکتور رسمی و QR** بپرسید.`,
      suggestions: [
        { label: 'پیشنهاد هدیه زیر ۳۰ میلیون', prompt: 'پیشنهاد هدیه زیر 30 میلیون' },
        { label: 'فرمول مالیات و اجرت طلا چطور است؟', prompt: 'فرمول مالیات و اجرت طلا چطور است؟' },
        { label: 'ارسال پیک VIP تبریز چطور کار می‌کند؟', prompt: 'ارسال پیک تبریز چطور کار میکند؟' },
        { label: 'سفارش‌ها و رهگیری مرسوله', href: '/account#orders' },
      ],
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;

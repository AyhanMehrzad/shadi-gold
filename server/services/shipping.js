import { env } from '../config/env.js';

// Kouh-e Nour Complex, Ashkan St, Nesf-e Rah, Tabriz
export const SHADIGOLD_HUB = {
  nameFa: 'گالری شادی گلد — مجتمع کوه نور (نصف راه)',
  addressFa: 'تبریز، نصف راه، کوی اشکان، مجتمع کوه نور، طبقه منفی یک، پلاک ۴۰',
  lat: 38.0748,
  lng: 46.2591,
};

const TABRIZ_ZONES = [
  { prefix: '517', district: 'نصف‌راه و کوی اشکان', eta: '۳۰ تا ۵۵ دقیقه', distanceKm: 1.4, lat: 38.0732, lng: 46.2625 },
  { prefix: '518', district: 'منظریه و خطیب', eta: '۴۵ تا ۷۵ دقیقه', distanceKm: 2.9, lat: 38.0598, lng: 46.2681 },
  { prefix: '513', district: 'شهناز و مرکز شهر', eta: '۴۵ تا ۸۰ دقیقه', distanceKm: 3.4, lat: 38.0744, lng: 46.2925 },
  { prefix: '514', district: 'آبرسان و دانشگاه', eta: '۶۰ تا ۹۵ دقیقه', distanceKm: 5.2, lat: 38.0672, lng: 46.3189 },
  { prefix: '515', district: 'ولیعصر و رشدیه', eta: '۷۰ تا ۱۲۰ دقیقه', distanceKm: 8.6, lat: 38.0642, lng: 46.3575 },
  { prefix: '516', district: 'ائل‌گلی و یاغچیان', eta: '۷۵ تا ۱۲۰ دقیقه', distanceKm: 9.8, lat: 38.0278, lng: 46.3642 },
  { prefix: '519', district: 'باغمیشه و مرزداران', eta: '۷۰ تا ۱۱۰ دقیقه', distanceKm: 8.9, lat: 38.0751, lng: 46.3738 },
];

const IRAN_PREFIX_MAP = {
  '51': { province: 'آذربایجان شرقی', city: 'تبریز', isTabriz: true },
  '53': { province: 'آذربایجان شرقی', city: 'مرند / جلفا', isTabriz: false },
  '54': { province: 'آذربایجان شرقی', city: 'مراغه / میانه', isTabriz: false },
  '55': { province: 'آذربایجان شرقی', city: 'اهر / سراب', isTabriz: false },
  '57': { province: 'آذربایجان غربی', city: 'ارومیه', isTabriz: false },
  '56': { province: 'اردبیل', city: 'اردبیل', isTabriz: false },
  '11': { province: 'تهران', city: 'تهران', isTabriz: false },
  '13': { province: 'تهران', city: 'تهران', isTabriz: false },
  '14': { province: 'تهران', city: 'تهران', isTabriz: false },
  '15': { province: 'تهران', city: 'تهران', isTabriz: false },
  '19': { province: 'تهران', city: 'شمیرانات / تهران', isTabriz: false },
  '31': { province: 'البرز', city: 'کرج', isTabriz: false },
  '81': { province: 'اصفهان', city: 'اصفهان', isTabriz: false },
  '71': { province: 'فارس', city: 'شیراز', isTabriz: false },
  '91': { province: 'خراسان رضوی', city: 'مشهد', isTabriz: false },
  '41': { province: 'گیلان', city: 'رشت', isTabriz: false },
  '61': { province: 'خوزستان', city: 'اهواز', isTabriz: false },
};

export function normalizePostalCode(input) {
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  const normalized = String(input || '')
    .replace(/[۰-۹]/g, (d) => String(persianDigits.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)))
    .replace(/\D/g, '');
  return normalized;
}

export async function lookupPostalCode(rawCode, settings = {}) {
  const postalCode = normalizePostalCode(rawCode);
  if (postalCode.length !== 10) {
    throw new Error('کد پستی باید دقیقاً ۱۰ رقم بدون خط تیره باشد.');
  }

  // Adapter hook for user-supplied Iranian Postal Lookup API
  if (env.postalLookupApiUrl) {
    try {
      const res = await fetch(`${env.postalLookupApiUrl}?postalCode=${encodeURIComponent(postalCode)}`, {
        headers: env.postalLookupApiKey ? { Authorization: `Bearer ${env.postalLookupApiKey}` } : {},
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const external = await res.json();
        if (external?.city) return { postalCode, source: 'external_api', ...external };
      }
    } catch (err) {
      console.warn('[PostalLookup] External API unreachable, falling back to local Tabriz resolver:', err.message);
    }
  }

  const p2 = postalCode.slice(0, 2);
  const p3 = postalCode.slice(0, 3);
  const region = IRAN_PREFIX_MAP[p2] || { province: 'سایر شهرهای ایران', city: 'سراسر کشور', isTabriz: false };

  const tabrizVipFee = Number(settings.tabriz_vip_fee_irt ?? 250000);
  const postFee = Number(settings.nationwide_post_fee_irt ?? 380000);

  if (region.isTabriz) {
    const zone = TABRIZ_ZONES.find((z) => z.prefix === p3) || {
      district: 'منطقه شهری تبریز',
      eta: '۶۰ تا ۱۱۰ دقیقه',
      distanceKm: 6.4,
      lat: 38.0715,
      lng: 46.2982,
    };

    return {
      postalCode,
      source: 'tabriz_zone_resolver',
      province: 'آذربایجان شرقی',
      city: 'تبریز',
      district: zone.district,
      suggestedAddress: `تبریز، ${zone.district}، کد پستی ${postalCode}`,
      isTabrizZone: true,
      distanceKm: zone.distanceKm,
      lat: zone.lat,
      lng: zone.lng,
      hub: SHADIGOLD_HUB,
      shippingOptions: [
        {
          method: 'tabriz_vip',
          labelFa: 'پیک امن VIP اختصاصی شادی گلد (داخل تبریز)',
          descriptionFa: `ارسال مستقیم با پلمپ امنیتی و کد تحویل ۴ رقمی به ${zone.district}`,
          etaFa: `تحویل امروز · ${zone.eta}`,
          feeIrt: tabrizVipFee,
          insured: true,
        },
        {
          method: 'gallery_pickup',
          labelFa: 'تحویل حضوری در گالری (نصف راه · مجتمع کوه نور)',
          descriptionFa: 'مراجعه به پلاک ۴۰، طبقه منفی یک مجتمع کوه نور و بررسی حضوری کالا',
          etaFa: 'آماده تحویل طی ۱ ساعت کاری',
          feeIrt: 0,
          insured: true,
        },
      ],
    };
  }

  return {
    postalCode,
    source: 'iran_region_resolver',
    province: region.province,
    city: region.city,
    district: 'مرکز شهر',
    suggestedAddress: `${region.province}، ${region.city}، کد پستی ${postalCode}`,
    isTabrizZone: false,
    distanceKm: 620,
    lat: 35.6892,
    lng: 51.389,
    hub: SHADIGOLD_HUB,
    shippingOptions: [
      {
        method: 'iran_post',
        labelFa: 'پست پیشتاز بیمه‌شده (سراسر کشور)',
        descriptionFa: 'ارسال با پوشش کامل بیمه طلا و جواهرات و کد رهگیری ۲۴ رقمی پست',
        etaFa: '۲ تا ۴ روز کاری',
        feeIrt: postFee,
        insured: true,
      },
      {
        method: 'gallery_pickup',
        labelFa: 'تحویل حضوری در گالری تبریز',
        descriptionFa: SHADIGOLD_HUB.addressFa,
        etaFa: 'آماده تحویل در گالری',
        feeIrt: 0,
        insured: true,
      },
    ],
  };
}

export async function fetchExternalPostEvents(trackingBarcode) {
  if (!env.tabrizPostApiUrl || !trackingBarcode) return null;
  try {
    const res = await fetch(`${env.tabrizPostApiUrl}?barcode=${encodeURIComponent(trackingBarcode)}`, {
      headers: env.tabrizPostApiKey ? { 'X-API-Key': env.tabrizPostApiKey } : {},
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export const ORDER_STAGE_FLOW = [
  { code: 'pending_review', titleFa: 'ثبت سفارش و قفل نرخ طلا', descriptionFa: 'سفارش ثبت و فاکتور اولیه صادر شد.' },
  { code: 'confirmed', titleFa: 'تأیید و کنترل عیار ۷۵۰', descriptionFa: 'توزین دقیق گرم و صدور گواهی اصالت انجام شد.' },
  { code: 'crafting_packed', titleFa: 'بسته‌بندی مخمل زمردی و پلمپ امن', descriptionFa: 'مرسوله در جعبه رسمی شادی گلد پلمپ و بیمه شد.' },
  { code: 'in_transit', titleFa: 'تحویل به پیک VIP / مرکز توزیع', descriptionFa: 'مرسوله از مجتمع کوه نور خارج و وارد مسیر ارسال شد.' },
  { code: 'out_for_delivery', titleFa: 'در مسیر مقصد نهایی', descriptionFa: 'پیک در محدوده آدرس شما قرار دارد. کد تحویل را آماده نگه دارید.' },
  { code: 'delivered', titleFa: 'تحویل نهایی با کد تأیید', descriptionFa: 'مرسوله با احراز کد تحویل ۴ رقمی به خریدار تحویل داده شد.' },
];

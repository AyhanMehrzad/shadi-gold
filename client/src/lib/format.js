const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export function toPersianDigits(input) {
  return String(input ?? '').replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function formatToman(amount) {
  const n = Math.round(Number(amount || 0));
  return `${toPersianDigits(n.toLocaleString('en-US'))} تومان`;
}

export function formatNumberFa(num) {
  return toPersianDigits(Number(num || 0).toLocaleString('en-US'));
}

export function formatGrams(grams) {
  return `${toPersianDigits(Number(grams || 0).toFixed(2))} گرم`;
}

export function formatDateFa(iso) {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const METAL_PRESETS = [
  { id: 'yellow-gold', labelFa: 'طلای زرد ۱۸ عیار', labelEn: '18K Yellow Gold', hex: '#D8AD4E', roughness: 0.16, metalness: 0.98, swatch: 'linear-gradient(135deg, #F6E6B0 0%, #D4A43F 50%, #9A6F1F 100%)' },
  { id: 'champagne-gold', labelFa: 'طلای شامپاینی', labelEn: 'Champagne Foil', hex: '#E0C792', roughness: 0.2, metalness: 0.95, swatch: 'linear-gradient(135deg, #FCF3D9 0%, #D9BC82 55%, #A58954 100%)' },
  { id: 'rose-gold', labelFa: 'رزگلد ۱۸ عیار', labelEn: 'Rose Gold', hex: '#D69984', roughness: 0.17, metalness: 0.96, swatch: 'linear-gradient(135deg, #F7D7CA 0%, #D29079 55%, #9B604C 100%)' },
  { id: 'platinum', labelFa: 'طلای سفید / پلاتین', labelEn: 'Platinum / White Gold', hex: '#DDE2E6', roughness: 0.12, metalness: 0.99, swatch: 'linear-gradient(135deg, #FFFFFF 0%, #CFD5DB 55%, #8D969E 100%)' },
];

export const GEM_PRESETS = [
  { id: 'diamond', labelFa: 'الماس برلیان', labelEn: 'Diamond', color: '#F7FBFF', fireTint: '#CBE6FF', ior: 2.417, swatch: 'radial-gradient(circle at 35% 30%, #FFFFFF 0%, #DCEEFF 45%, #8EAEC8 100%)' },
  { id: 'emerald', labelFa: 'زمرد طبیعی', labelEn: 'Emerald', color: '#199A5B', fireTint: '#36DF89', ior: 1.577, swatch: 'radial-gradient(circle at 35% 30%, #74F2B3 0%, #199A5B 50%, #0A4024 100%)' },
  { id: 'sapphire', labelFa: 'یاقوت کبود', labelEn: 'Sapphire', color: '#2563C9', fireTint: '#5B9BFF', ior: 1.77, swatch: 'radial-gradient(circle at 35% 30%, #9BC1FF 0%, #2563C9 50%, #0D255B 100%)' },
  { id: 'ruby', labelFa: 'یاقوت سرخ', labelEn: 'Ruby', color: '#C72347', fireTint: '#FF5B7D', ior: 1.77, swatch: 'radial-gradient(circle at 35% 30%, #FF96AC 0%, #C72347 50%, #5B0B1D 100%)' },
  { id: 'champagne-diamond', labelFa: 'برلیان شامپاینی', labelEn: 'Champagne', color: '#F3D299', fireTint: '#FFE3A8', ior: 2.417, swatch: 'radial-gradient(circle at 35% 30%, #FFF3D4 0%, #DFB36B 52%, #8F6526 100%)' },
];

export const CATEGORY_LABELS = {
  all: 'همه محصولات',
  rings: 'انگشتر و سولیتر',
  necklaces: 'گردنبند و آویز',
  bracelets: 'دستبند و بنگل',
  earrings: 'گوشواره',
  'gift-fantasy': 'کادویی و فانتزی',
  'coins-bars': 'سکه و شمش',
};

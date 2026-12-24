import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '../..');

function loadDotEnv() {
  const envPath = path.join(ROOT_DIR, '.env');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadDotEnv();

const port = Number(process.env.PORT || 3000);
const publicBaseUrl = (process.env.PUBLIC_BASE_URL || `http://localhost:${port}`).replace(/\/$/, '');
const rawArzKey = process.env.ARZDIGITAL_API_KEY || '';

export const env = {
  port,
  publicBaseUrl,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  sessionSecret: process.env.SESSION_SECRET || 'shadigold-dev-session-secret-change-in-prod',
  arzdigitalBaseUrl: (process.env.ARZDIGITAL_API_BASE_URL || 'https://api.arzdigital.com').replace(/\/$/, ''),
  arzdigitalApiKey: rawArzKey && rawArzKey !== 'YOUR_ARZDIGITAL_API_KEY' ? rawArzKey : '',
  smsProvider: process.env.SMS_PROVIDER || 'mock',
  melliPayamakToken: process.env.MELLIPAYAMAK_API_TOKEN || '',
  melliPayamakUsername: process.env.MELLIPAYAMAK_USERNAME || '',
  melliPayamakPassword: process.env.MELLIPAYAMAK_PASSWORD || '',
  melliPayamakBodyId: process.env.MELLIPAYAMAK_BODY_ID || '',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  googleRedirectUri: process.env.GOOGLE_REDIRECT_URI || `${publicBaseUrl}/api/auth/google/callback`,
  zibalMerchant: process.env.ZIBAL_MERCHANT || 'zibal',
  zibalCallbackUrl: process.env.ZIBAL_CALLBACK_URL || `${publicBaseUrl}/api/payments/zibal/callback`,
  shopCardNumber: process.env.SHOP_CARD_NUMBER || '6037-9975-9914-5942',
  shopCardHolder: process.env.SHOP_CARD_HOLDER || 'رنجبر خطیب (گالری شادی گلد)',
  shopIban: process.env.SHOP_IBAN || 'IR620170000000109145942001',
  shopGuildLicense: process.env.SHOP_GUILD_LICENSE || 'TBZ-GOLD-1405-0040',
  postalLookupApiUrl: process.env.POSTAL_LOOKUP_API_URL || '',
  postalLookupApiKey: process.env.POSTAL_LOOKUP_API_KEY || '',
  tabrizPostApiUrl: process.env.TABRIZ_POST_API_URL || '',
  tabrizPostApiKey: process.env.TABRIZ_POST_API_KEY || '',
  ocrApiUrl: process.env.OCR_API_URL || '',
  ocrApiKey: process.env.OCR_API_KEY || '',
  aiApiKey: process.env.AI_API_KEY || '',
};

import fs from 'node:fs';
import path from 'node:path';
import compression from 'compression';
import express from 'express';
import { env, ROOT_DIR } from './config/env.js';
import { ensureSeedData } from './db/seed.js';
import accountRouter from './routes/account.js';
import adminRouter from './routes/admin.js';
import assistantRouter from './routes/assistant.js';
import authRouter from './routes/auth.js';
import catalogRouter from './routes/catalog.js';
import checkoutRouter from './routes/checkout.js';
import invoicesRouter from './routes/invoices.js';
import pricesRouter from './routes/prices.js';
import shippingRouter from './routes/shipping.js';
import { getLiveMarketPrices } from './services/arzdigital.js';
import { attachUserMiddleware } from './services/auth.js';

ensureSeedData();

const app = express();
app.use(compression());
app.use(express.json({ limit: '12mb' }));
app.use(express.urlencoded({ extended: true, limit: '12mb' }));
app.use(attachUserMiddleware);

// API Routes
app.use('/api/auth', authRouter);
app.use('/api/prices', pricesRouter);
app.use('/api', catalogRouter);
app.use('/api/account', accountRouter);
app.use('/api', checkoutRouter);
app.use('/api', shippingRouter);
app.use('/api', invoicesRouter);
app.use('/api', assistantRouter);
app.use('/api/admin', adminRouter);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'shadigold-api', timestamp: new Date().toISOString() });
});

// Mount customized admin panel at /admin/ (redirect bare /admin so relative asset paths resolve properly)
const adminDir = path.join(ROOT_DIR, 'admin');
app.use((req, res, next) => {
  if (req.path === '/admin' && !req.originalUrl.startsWith('/admin/')) {
    return res.redirect(301, '/admin/');
  }
  next();
});
app.use('/admin', express.static(adminDir, { extensions: ['html'] }));
app.get('/admin/', (_req, res) => {
  res.sendFile(path.join(adminDir, 'index.html'));
});

// Also expose brand assets and Three.js vendor files cleanly for admin and fallback requests
app.use('/brand-assets', express.static(path.join(ROOT_DIR, 'public')));
app.use('/vendor/three', express.static(path.join(ROOT_DIR, 'node_modules', 'three')));

// Serve built Vite Storefront (dist/) with clean multi-page HTML URLs for Barba.js
const distDir = path.join(ROOT_DIR, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { extensions: ['html'] }));
} else {
  app.use(express.static(path.join(ROOT_DIR, 'public')));
}

const cleanRoutes = [
  'collections',
  'product',
  'atelier',
  'auth',
  'account',
  'checkout',
  'track',
  'about',
];

// Redirects for moved / retired routes
app.get('/gallery', (_req, res) => res.redirect(301, '/about'));
app.get('/live-prices', (_req, res) => res.redirect(301, '/admin/pages/prices/'));
app.get('/repairs', (_req, res) => res.redirect(301, '/'));

for (const page of cleanRoutes) {
  app.get(`/${page}`, (req, res, next) => {
    const file = path.join(distDir, `${page}.html`);
    if (fs.existsSync(file)) return res.sendFile(file);
    next();
  });
}

// Dynamic Official Guild Invoice & Public QR Authenticity Verification routes
app.get('/invoices/:code', (_req, res, next) => {
  const file = path.join(distDir, 'invoice.html');
  if (fs.existsSync(file)) return res.sendFile(file);
  next();
});

app.get('/verify/:serial', (_req, res, next) => {
  const file = path.join(distDir, 'verify.html');
  if (fs.existsSync(file)) return res.sendFile(file);
  next();
});

app.get('/', (_req, res) => {
  const indexHtml = path.join(distDir, 'index.html');
  if (fs.existsSync(indexHtml)) return res.sendFile(indexHtml);
  res.status(200).send('SHADIGOLD API running. Run `npm run build` to compile storefront assets.');
});

// JSON 404 for unknown API endpoints
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'مسیر API مورد نظر یافت نشد.' });
});

// Central Express error handler
app.use((err, _req, res, _next) => {
  console.error('[Server Error]', err);
  const statusCode = typeof err?.status === 'number' ? err.status : 500;
  res.status(statusCode).json({ error: err?.message || 'خطای داخلی سرور' });
});

// Warm ArzDigital cache on boot
getLiveMarketPrices().catch((e) => console.warn('[Boot] Price warmup skipped:', e.message));

app.listen(env.port, (err) => {
  if (err) {
    if ('code' in err && err.code === 'EADDRINUSE') {
      console.error(`Port ${env.port} is already in use. Stop the existing server (shadigold stop) or set PORT=<port>.`);
      process.exit(1);
    }
    throw err;
  }
  console.log(`SHADIGOLD storefront listening on http://localhost:${env.port}`);
  console.log(`SHADIGOLD admin panel available at http://localhost:${env.port}/admin/`);
});

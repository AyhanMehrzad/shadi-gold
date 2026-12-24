import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: path.resolve(__dirname, 'client'),
  publicDir: path.resolve(__dirname, 'public'),
  build: {
    outDir: path.resolve(__dirname, 'dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: path.resolve(__dirname, 'client/index.html'),
        collections: path.resolve(__dirname, 'client/collections.html'),
        product: path.resolve(__dirname, 'client/product.html'),
        atelier: path.resolve(__dirname, 'client/atelier.html'),
        invoice: path.resolve(__dirname, 'client/invoice.html'),
        verify: path.resolve(__dirname, 'client/verify.html'),
        auth: path.resolve(__dirname, 'client/auth.html'),
        account: path.resolve(__dirname, 'client/account.html'),
        checkout: path.resolve(__dirname, 'client/checkout.html'),
        track: path.resolve(__dirname, 'client/track.html'),
        about: path.resolve(__dirname, 'client/about.html'),
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
      '/admin': 'http://localhost:3000',
    },
  },
});

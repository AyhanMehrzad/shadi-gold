# SHADIGOLD (شادی گلد) — Brand Identity & 3D Component Kit

Everything in this archive matches the official SHADIGOLD business card identity:
- **Primary Palette**: Emerald Velvet (`#18472E`), Deep Forest (`#0E2C1C`), Champagne Gold (`#CFA654`), Foil Highlight (`#F2DE9B`), Pearl Ivory (`#F8F6F1`).
- **Fonts**: `Cinzel` (logo/display), `Cormorant Garamond` (editorial headings), `Plus Jakarta Sans` (English body/UI), `Vazirmatn` (Persian RTL copy), `JetBrains Mono` (karat weights & specs).

## Folder Contents

- `svg/logos/` — 6 logos × 4 colorways (`gold-foil`, `emerald`, `ivory`, `obsidian`) = 24 standalone SVGs.
- `svg/icons/` — 28 unified `24×24` jewelry, store, contact, and social icons.
- `components/ShadiGoldLogos.tsx` — Typed React components for all 6 brand logos.
- `components/ShadiGoldIcons.tsx` — Typed React icon library + `SHADI_ICON_MAP`.
- `components/ShadiGoldDiamond3D.tsx` — Drop-in procedural 57-facet Tolkowsky wedding-ring diamond in Three.js.
- `components/ShadiGold3DLogo.tsx` — Drop-in Three.js GLB viewer for exported `shadigold-logo.glb`, `shadigold-gem.glb`, and `shadigold-ring.glb`.
- `components/ShadiGoldBusinessCard.tsx` — Bilingual front/back digital business card component.
- `styles/tokens.css` — CSS variables and gold foil text utility.
- `styles/brand-tokens.json` — Full color, font, and 3D finish definitions.
- `fonts.html` — Google Fonts `<link>` tags ready for `index.html`.

## Quick Start (React / Vite / Next.js)

1. Copy `fonts.html` tags into your `<head>`.
2. Import `styles/tokens.css` in your global CSS entry point.
3. For 3D components, install Three.js:
   ```bash
   npm install three @types/three
   ```
4. Drop any component into your pages:
   ```tsx
   import { ShadiGoldPrimaryEmblem } from './components/ShadiGoldLogos';
   import { SolitaireRingIcon } from './components/ShadiGoldIcons';
   import { ShadiGoldDiamond3D } from './components/ShadiGoldDiamond3D';
   ```

## Official Contact Info

- Instagram: `@shadi__goldgallery`
- Phone: `۰۹۱۴ ۹۱۴ ۵۹۴۲` (+98 914 914 5942)
- Address: تبریز، نصف راه، کوی اشکان، مجتمع کوه نور، طبقه منفی یک، پلاک ۴۰

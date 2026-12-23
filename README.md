# Shadi Gold

Website for the Shadi Gold jewelry and gold shop.

## Status

Project foundation ready: Antigravity skills, icon libraries, and ArzDigital API integration template are set up.

## What's Included

- **`.agents/skills/`** — Antigravity workspace skills:
  - `apple-design` — fluid motion, gestures, springs, materials, typography, and accessibility
  - `ui-design` — UI precision, design systems, and accessibility patterns/references
  - `arzdigital-api` — backend integration guide & verified gold/coin/silver/FX slugs (`references/slugs.md`)
- **Icon Libraries (free & open-source):**
  - `icons/lucide/` — Lucide Icons v1.94.0 (2,199 SVGs, ISC license)
  - `Fonts/`, `SVGs/`, `SVGs Flat/`, `PNGs/` — Phosphor Icons (1,512 icons × 6 weights, MIT license)
- **`.env.example`** — environment variable template for the ArzDigital API

## Setup on a New Machine

1. Clone or pull the repo:
   ```bash
   git clone https://github.com/AyhanMehrzad/shadi-gold.git
   cd shadi-gold
   ```
2. Create your local `.env` from the template (never commit `.env`):
   ```bash
   cp .env.example .env
   ```
   Then set `ARZDIGITAL_API_KEY` to your real key (and ensure your server/outbound IP is on the key's allowlist in `https://console.arzdigital.com/keys/`).
3. Open the folder in Antigravity — the skills in `.agents/skills/` are discovered automatically.

# SHADIGOLD (شادی گلد)

3D Luxury Jewelry Storefront, Live ArzDigital Gram Pricing Engine, Tabriz VIP Courier Tracking & Customized Emerald-Gold Admin Panel.

## Quick Run (From Any Terminal)

`SHADIGOLD_DIR` is exported in your shell (`~/.zshrc` / `~/.bashrc`) and the `shadigold` command is linked in `~/.local/bin/shadigold`:

```bash
shadigold           # Start storefront + API + admin on http://localhost:3000
shadigold bg        # Start server in background
shadigold status    # Check running status & URLs
shadigold stop      # Stop background server
shadigold restart   # Rebuild if needed & restart
shadigold build     # Compile Vite production bundle (dist/)
shadigold dev       # Run backend + Vite dev server
shadigold dir       # Print project directory ($SHADIGOLD_DIR)
```

- **Storefront:** `http://localhost:3000`
- **Admin Panel:** `http://localhost:3000/admin` (Demo Admin OTP phone: `09149145942`, Demo Customer: `09141112233`)

## Folder Structure

```text
shadi-gold/
├── admin/                  # Customized RTL Emerald-Gold Admin Panel (/admin)
├── assets/
│   ├── brand-kit/          # Official SHADIGOLD brand tokens, logos, icons, 3D models & TSX
│   └── icon-libraries/     # Lucide & Phosphor open-source icon sets
├── client/                 # Vite multi-page storefront (Three.js, Barba.js, GSAP, Lenis, Lottie)
├── data/                   # Local SQLite database (shadigold.sqlite) & logs (gitignored)
├── dist/                   # Compiled production frontend bundle (gitignored)
├── docs/
│   └── reference-website/  # Visual reference mockups
├── public/                 # Static runtime assets (models/, svg/, lottie/, fonts/)
├── scripts/
│   └── shadigold.sh        # Global CLI launcher (~/.local/bin/shadigold)
├── server/                 # Node.js Express 5 + SQLite API (ArzDigital, Auth, Shipping, Admin)
└── .agents/                # Antigravity workspace skills
```

## Environment Setup

Copy `.env.example` to `.env` (never commit `.env`) and fill in your real keys:

- `ARZDIGITAL_API_KEY` — live gold, coin, silver & FX prices (remember to allowlist your IP in ArzDigital Console)
- `SMS_PROVIDER` / `KAVENEGAR_API_KEY` — production OTP SMS (defaults to `mock` in local dev)
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — Google OAuth 2.0 Sign-In
- `POSTAL_LOOKUP_API_URL` / `TABRIZ_POST_API_URL` — optional external Iranian post/postal-code APIs

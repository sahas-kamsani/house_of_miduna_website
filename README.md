# House of Midhuna — Full-Stack E-Commerce Platform

> **"Dress Your Confidence."** — Full-stack Python **Flask** backend + **Next.js (App Router, TypeScript, Tailwind CSS)** frontend for **House of Midhuna** (*By Varshitha*).

---

## Live Production Launch Steps (`houseofmidhuna.com`)

**Recommended Zero-Ops Stack (₹0/mo to launch → $7/mo when taking daily live orders):**
Keep **Hostinger** for your domain (`houseofmidhuna.com`) and email (`varshitha@houseofmidhuna.com`), and deploy on:
- **Database:** **Neon** (free PostgreSQL, never expires)
- **Backend API:** **Render** (free Web Service via [`render.yaml`](render.yaml) — upgrade to Starter `$7/mo` for always-on checkout/webhooks)
- **Media Storage:** **Cloudflare R2** (free 10 GB, zero egress fees)
- **Frontend:** **Vercel** (free Hobby tier, global CDN, auto SSL)

### Quick 6-Step Launch Summary
1. **Neon PostgreSQL:** Create a project at [neon.tech](https://neon.tech) (Singapore region, Postgres 16) → copy `DATABASE_URL` (`?sslmode=require`).
2. **Render Backend:** [render.com](https://render.com) → **New → Blueprint** → import this repo → paste `DATABASE_URL` and strong `ADMIN_PASSWORD` → auto-runs `flask db upgrade` across all 23 tables → run the one-time seed command in Render Shell.
3. **Cloudflare R2:** Create public bucket `house-of-midhuna-media` + API token → add `S3_*` env vars in Render.
4. **Vercel Frontend:** [vercel.com](https://vercel.com) → import this repo with **Root Directory = `frontend`** → set `NEXT_PUBLIC_API_URL=/api`, `NEXT_PUBLIC_API_ORIGIN`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID` → add domain `houseofmidhuna.com` & `www.houseofmidhuna.com`.
5. **Hostinger DNS** *(keep MX/SPF/DKIM email records untouched!)*:
   - `A` `@` → `76.76.21.21` (confirm in Vercel)
   - `CNAME` `www` → `cname.vercel-dns.com`
   - `CNAME` `api` → `<your-render-service>.onrender.com`
6. **Live Razorpay & Google OAuth:** Add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` in Render; point Razorpay webhook (`payment.captured`, `order.paid`) to `https://api.houseofmidhuna.com/api/webhooks/razorpay`; add `https://houseofmidhuna.com` & `https://www.houseofmidhuna.com` to Google Cloud Console Authorized JS origins.

> **Full click-by-click walkthrough:** **[docs/FREE_PRODUCTION_LAUNCH.md](docs/FREE_PRODUCTION_LAUNCH.md)**
> *(Prefer self-hosting on a Hostinger Ubuntu VPS instead? See **[docs/HOSTINGER_VPS_DEPLOY.md](docs/HOSTINGER_VPS_DEPLOY.md)**.)*

---

## Architecture & Documentation

- **[Live Deployment Handoff Guide](docs/DEPLOYMENT_HANDOFF.md)** — **Teammate handoff:** live URLs, Vercel/Render/Neon resource IDs, verified DNS records, env var reference, issues fixed & exact deploy commands
- **[Free Production Launch Guide](docs/FREE_PRODUCTION_LAUNCH.md)** — **Recommended:** exact step-by-step launch on Neon + Render + Cloudflare R2 + Vercel + Hostinger DNS (`houseofmidhuna.com`)
- **[Hostinger VPS Deployment Guide](docs/HOSTINGER_VPS_DEPLOY.md)** — Alternative self-hosting stack via Docker Compose, PostgreSQL 16 & Caddy SSL
- **[Production Master Guide](docs/PRODUCTION_MASTER_GUIDE.md)** — **Start here for go-live:** complete built vs. missing inventory, PostgreSQL DB selection & connection guide, production RBAC roles & permissions matrix, and exact 7-step launch playbook
- **[System Architecture & Tech Design](docs/ARCHITECTURE.md)** — Mermaid diagrams, ERD, Order/Inventory sequence, state machine, security controls & admin customisation matrix
- **[REST API Reference](docs/API.md)** — All public, customer, checkout & admin endpoints
- **[Testing, Linting & CI Guide](docs/TESTING_AND_CI.md)** — Local test/lint commands, CI gates on `main`, and pre-launch checklist
- **[Deployment Guide](DEPLOYMENT.md)** — Render, Vercel & custom domain setup

### Stack Summary
- **`backend/` — Python 3.13 + Flask 3.1 REST API + SQLAlchemy**
  - Database: SQLite for zero-config local dev (`backend/instance/hom.db`) — set `DATABASE_URL` in `backend/.env` for PostgreSQL in production.
  - Inventory & Orders: Atomic sequential Order IDs (`HOM-YYYY-XXXXXX`), SKU-level **Inventory Management** with immutable **`StockMovement` audit ledger**, auto-restock on cancellation/refund, idempotent payment verification, server-authoritative pricing, and PII masking on public order tracking.
  - Multi-channel Updates: Automatic email logging/SMTP notifications + one-click pre-filled WhatsApp status update links for every order stage.
  - Auth: Werkzeug password hashing + JWT (`PyJWT`) + Google Sign-In + Email Magic-Link + brute-force lockout + RBAC Admin access.
  - Integrations: **Razorpay** (UPI/Cards/NetBanking/pre-order advance/refunds), **Shiprocket** (PIN serviceability, 10–15 day ETA, AWB tracking), **Instagram Graph API** (`@wardrobewins_3107`), first-party analytics, uploads, CSV exports & DB backups.

- **`frontend/` — Next.js 15 App Router + TypeScript + Tailwind CSS v4 + Recharts**
  - Pages: `/` (Editorial Homepage), `/shop`, `/pre-orders`, `/product/[slug]`, `/cart`, `/checkout`, `/track-order`, `/account`, `/support`, `/policies/[slug]`, `/admin` (with Inventory, Unified Orders, Notify Customer, Printable Packing Slips, Banners & Store Settings CMS, Assets Library, Security).
  - Proxies `/api/*` directly to Flask (`http://127.0.0.1:5001`) via `next.config.ts`.

- **CI/CD — GitHub Actions (`.github/workflows/ci.yml`)**
  - Every push & PR to `main` runs `ruff` + `pytest` (backend) and `eslint` + `tsc --noEmit` + `vitest` + `next build` (frontend).

---

## Quick Start

### Option 1: One Command
```bash
chmod +x start.sh
./start.sh
```

### Option 2: Run Separately
**1. Start Flask Backend (Port 5001):**
```bash
cd backend
.venv/bin/python run.py
```

**2. Start Next.js Frontend (Port 3000):**
```bash
cd frontend
npm run dev
```

Open:
- **Storefront:** http://localhost:3000
- **Admin Dashboard:** http://localhost:3000/admin
- **Flask Health API:** http://127.0.0.1:5001/api/health

---

## Demo Accounts (Seeded Automatically)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Super Admin** | `admin@houseofmidhuna.com` | `MidhunaAdmin@2026` |
| **Customer** | `ananya@example.com` | `Midhuna@123` |

> **Sample Orders for Tracking:** `HOM-2026-1001` (Delivered), `HOM-2026-1002` (WhatsApp Dispatched), `HOM-2026-1003` (Pre-Order 50% Advance).
> **Demo Coupons:** `MIDHUNA10` (10% off min ₹2,500) · `FESTIVE500` (₹500 off min ₹4,500).

---

## Going Live Checklist
Copy `backend/.env.example` to `backend/.env` and configure:
1. Strong `SECRET_KEY` and `JWT_SECRET`
2. PostgreSQL `DATABASE_URL` (e.g., Supabase Pro)
3. Live `RAZORPAY_KEY_ID` & `RAZORPAY_KEY_SECRET`
4. Live `SHIPROCKET_EMAIL` & `SHIPROCKET_PASSWORD`
5. `RESEND_API_KEY` and `RESEND_FROM` for live transactional & password-reset emails over HTTPS (recommended on Render free tier, which blocks outbound SMTP ports `465`/`587`), or `SMTP_HOST` / `SMTP_USER` / `SMTP_PASSWORD` as fallback
6. `NEXT_PUBLIC_GA_MEASUREMENT_ID` in `frontend/.env.local` for Google Analytics 4
7. Review & finalize the 5 draft policy pages from **Admin → Legal Policies CMS**

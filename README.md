# House of Midhuna · Hostinger edition

Use the **[Hostinger VPS guide](HOSTINGER.md)** for this branch. It covers the Google-only owner account, PostgreSQL, inventory, checkout, backups, staging and the future domain switch. The GitHub Pages site on main remains independent.

The previous documentation below describes the earlier application. Its demo accounts, preview hosting steps and password-based admin instructions do not apply to the VPS.

<details>
<summary>Earlier project reference</summary>

# House of Midhuna — Full-Stack E-Commerce Platform

> **"Dress Your Confidence."** — Full-stack Python **Flask** backend + **Next.js (App Router, TypeScript, Tailwind CSS)** frontend for **House of Midhuna** (*By Varshitha*).

---

## Architecture & Documentation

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
5. `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD` for real order & magic-link emails
6. `NEXT_PUBLIC_GA_MEASUREMENT_ID` in `frontend/.env.local` for Google Analytics 4
7. Review & finalize the 5 draft policy pages from **Admin → Legal Policies CMS**

</details>

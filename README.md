# House of Midhuna — Full-Stack E-Commerce Platform

> **"Dress Your Confidence."** — Full-stack Python **Flask** backend + **Next.js (App Router, TypeScript, Tailwind CSS)** frontend for **House of Midhuna** (*By Varshitha*).

---

## Architecture Overview

- **`backend/` — Python 3.13 + Flask REST API + SQLAlchemy**
  - Database: SQLite for zero-config local dev (`backend/instance/hom.db`) — set `DATABASE_URL` in `backend/.env` for PostgreSQL in production.
  - Auth: Werkzeug password hashing + JWT (`PyJWT`) + Email Magic-Link authentication + Role-based Admin access.
  - Payments: **Razorpay** adapter (UPI, debit/credit cards, net banking, advance/full pre-order payments, balance payment links, full/partial refunds) with built-in test simulation mode when keys are unset.
  - Shipping: **Shiprocket** API adapter (India PIN-code serviceability, 10–15 day ETA display, shipping charge calculation, COD availability, AWB tracking) with realistic zone-based fallback.
  - WhatsApp & Instagram: Free pre-filled click-to-chat (`wa.me/919398062893`), lead logging, **Unified Website + WhatsApp Order Management**, and Instagram profile/feed bridge (`@wardrobewins_3107`).
  - Analytics: Lightweight first-party event tracking powering daily/unique visitors, most-viewed products, popular categories, add-to-cart, abandoned carts, traffic sources, daily/weekly/monthly sales, and conversion rates.
  - Uploads & Backups: Secure admin image/video uploads (`/api/uploads`), orders CSV export, and SQLite DB backup download.

- **`frontend/` — Next.js 15 App Router + TypeScript + Tailwind CSS + Recharts**
  - Pages: `/` (Editorial Homepage), `/shop` (Search & Multi-facet Filters), `/pre-orders`, `/product/[slug]`, `/cart`, `/checkout`, `/track-order`, `/account`, `/support`, `/policies/[slug]`, `/admin`.
  - Proxies `/api/*` directly to Flask (`http://127.0.0.1:5001`) via `next.config.ts`.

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

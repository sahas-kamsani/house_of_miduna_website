# House of Midhuna — Production Master Guide

> Complete single-source reference covering **what is built**, **what is still missing / roadmap**, **which database to use & how to connect**, **production-grade RBAC roles & permissions**, and the **exact step-by-step live launch playbook**.

---

## 1. Feature Inventory — What’s Built vs Missing

### ✅ Already Built & Verified (Ready in `main`)

| Domain | Status | Implemented Capabilities |
| :--- | :--- | :--- |
| **Brand Storefront & UI** | Complete | Exact `Cormorant Garamond` + `Jost` palette, marquee strip, hero gold frame & sweep, white-space silk aura + swirling dust particle canvas + subtle sparkle trail (**no cursor circles**), card hover spotlights, `@Varshithagoud3107` YouTube embeds/Shorts, `@wardrobewins_3107` Instagram Graph API + manual Reels embeds |
| **Catalog & Categories** | Complete | Sarees, Dresses, Frocks + unlimited subcategories (create/edit/delete-guard), search, multi-facet filters (category, size, color, price, stock, sort), multi-image & video galleries, size charts, care instructions, related products |
| **Product Pages, Cart & Checkout** | Complete | Variant selector (XS–3XL/Free Size/custom sizes, colors, stock), PIN-code serviceability (10–15 day ETA), Wishlist, Reviews & ratings, Coupons (`MIDHUNA10`, `FESTIVE500`), pre-filled WhatsApp ordering, slide-out Cart Drawer, **full online payment enforced on pre-orders & regular items** |
| **Payments (Razorpay)** | Complete | Live **`https://checkout.razorpay.com/v1/checkout.js`** popup when keys are set, built-in test simulation fallback when unset, HMAC-SHA256 verification, **server-to-server webhook** (`POST /api/webhooks/razorpay` for `payment.captured` & `order.paid`), idempotent settlement, server-authoritative totals, full/partial refunds |
| **Orders & Inventory OMS** | Complete | Unified Website + WhatsApp + Pre-Order OMS, atomic sequential Order IDs (`HOM-YYYY-XXXXXX`) with PostgreSQL **`SELECT ... FOR UPDATE`** row locking, SKU-level **Inventory** tab, immutable **`StockMovement` audit ledger**, low/out-of-stock alerts, safe variant upserts (preserves FK history), auto-restock on cancel/refund, printable packing slip |
| **Customer Accounts & Updates** | Complete | Email/password login & register, **Google Sign-In**, Email Magic-Link, Guest checkout, saved addresses, order history, PII-masked `/track-order`, contact-verified cancellation, SMTP/logged email updates + one-click WhatsApp deep-link status updates, custom **Notify Customer** modal & per-order notification history |
| **Admin Customisation** | Complete | Full Banners / Hero / Marquee / SEO / Store Settings CMS (`order_prefix`, `free_shipping_threshold`, `cod_fee`, `low_stock_threshold`, `gst_percent`, `dispatch_city`, `business_hours`, `store_address`), Assets & Media Library, hidden Admin pill for public users |
| **Media Storage** | Complete | **Cloudflare R2 / AWS S3** adapter (`boto3` in `backend/app/services/storage.py`) with automatic local-disk fallback in dev |
| **Database Migrations** | Complete | **Flask-Migrate / Alembic** initialized (`backend/migrations/versions/868d820f8cb6_initial_production_schema.py`) covering all 23 tables; auto-runs `flask db upgrade` in `render.yaml` |
| **Security Hardening** | Complete | Salted password hashing, JWT HS256, fail-fast production secret validation (`SECRET_KEY`, `JWT_SECRET`, `ADMIN_PASSWORD`), **DB-backed brute-force lockout** (`LoginAttempt`, 5 fails → 15 min `429`), upload extension allowlist & path traversal protection, security headers |
| **Analytics, Legal & Ops** | Complete | First-party event tracking, Recharts admin dashboard (sales, unique visitors, popular categories, top products, abandoned carts, traffic sources, conversion rate), GA4 hook, 5 editable Legal Policy pages, FAQs, WA leads, Orders & Inventory CSV exports, SQLite DB backup download |
| **Testing, Linting & CI/CD** | Complete | `ruff` + `pytest` (**22 passing backend tests**), `eslint` + `tsc --noEmit` + `vitest` (**5 passing unit tests**) + `next build`, GitHub Actions CI on every push/PR to `main` (`.github/workflows/ci.yml`), GitHub Pages preview (`.github/workflows/pages.yml`) |

---

### ⏳ Still Missing / Recommended Roadmap (Not Yet Built)

#### P1 — Recommended Soon After Launch
| Gap | Why It Matters | Suggested Implementation |
| :--- | :--- | :--- |
| **SEO Files & Rich Snippets** *(intentionally skipped for now)* | Google indexing & shopping previews | `frontend/src/app/sitemap.ts`, `robots.ts`, dynamic product OpenGraph metadata, `schema.org/Product` JSON-LD |
| **Error & Loading Boundaries** | Graceful UX during API timeouts | `frontend/src/app/error.tsx`, `not-found.tsx`, `loading.tsx` |
| **Self-Service Forgot / Reset Password** | Users currently rely on Magic Link or Google Sign-In if they forget a password | `POST /api/auth/forgot-password` + `POST /api/auth/reset-password` with signed expiring token |
| **SMS / WhatsApp OTP Login** | Alternative to email/Google for mobile-first Indian shoppers | MSG91 / Twilio / Meta Auth template (paid per OTP) |
| **One-Click Shiprocket Shipment & Webhook** | Currently admin enters Courier + AWB manually | `POST /api/admin/orders/<id>/ship` + `POST /api/webhooks/shiprocket` |
| **Customer Returns & Exchanges Workflow** | Self-service return/exchange requests with unboxing video upload | New `ReturnRequest` table + `/account` form + Admin Returns approval queue |
| **Global Rate Limiting & Error Monitoring** | Abuse protection & real-time crash alerts | `Flask-Limiter` (backed by Redis/DB) + **Sentry** for Flask & Next.js + BetterStack/UptimeRobot |
| **Replace Browser Dialogs (`prompt`/`confirm`)** | Smoother production UI in `/admin` and `/track-order` | Custom styled confirmation & dispatch AWB modal components |
| **E2E Browser Tests** | Full user journey regression safety | **Playwright** test suite (browse → cart → checkout → admin fulfill) in CI |
| **Minor Warning Cleanup** | Zero-warning builds | Fix 2 ESLint warnings (`account/page.tsx`, `layout.tsx`) & replace deprecated SQLAlchemy `Query.get()` with `db.session.get()` |

#### P2 — Scale & Business Growth
- **GST Tax Invoice PDF Generator** (HSN code, store GSTIN, CGST/SGST/IGST breakdown, downloadable by customer & admin)
- **Automated Abandoned-Cart Recovery** (scheduled email/WhatsApp reminders 2h & 24h after abandonment)
- **Back-in-Stock Alerts** (notify shoppers when sold-out sizes are restocked)
- **Multi-Role Staff RBAC** (upgrade from 2 roles to 5 granular staff roles — see Section 3 below)
- **Admin Search, Pagination & Bulk Actions** (for catalogs/orders exceeding 500+ rows)
- **Modularize `admin/page.tsx`** (split into focused tab components for faster dev builds)
- **Official WhatsApp Business API** (optional paid upgrade for zero-click automated template messages)
- **Final Legal Review** (Consumer Protection E-Commerce Rules 2020: Grievance Officer name/email & registered business address)

---

## 2. Database Recommendation & Connection Guide

### Which Database Should You Use?

| Environment | Database | Why |
| :--- | :--- | :--- |
| **Local Development** | **SQLite** (`backend/instance/hom.db`) | Zero setup, instant reset, works offline out of the box |
| **Production (Recommended #1)** | **Render Managed PostgreSQL** (`basic-256mb` / `basic-1gb`) | Auto-provisioned directly by `render.yaml`, private internal network next to Flask API (lowest latency), SSL enabled, automated daily snapshots |
| **Production (Alternative #2)** | **Supabase PostgreSQL** | Free/low-cost starter, great built-in Table Editor & SQL console, daily backups on Pro |
| **Production (Alternative #3)** | **Neon Serverless PostgreSQL** | Autoscaling, database branching for staging previews, pooled connections |

> **Do NOT use SQLite in production** — multi-worker Gunicorn causes write lock errors and container redeploys wipe local disk files.

### How to Connect to PostgreSQL

The Flask app reads `DATABASE_URL` in [backend/app/config.py](file:///Users/sahas/Downloads/hom_website/backend/app/config.py) and automatically normalizes `postgres://` → `postgresql://` for SQLAlchemy 2.x.

#### Option A: Render PostgreSQL (Automatic via `render.yaml`)
1. Deploy via **Render → New → Blueprint** — Render automatically injects `DATABASE_URL` using the **Internal Database URL** (fast, private, no egress charge).
2. Add **`SKIP_AUTO_CREATE=1`** and **`FLASK_ENV=production`** (already set in `render.yaml`).
3. On every start, Render runs:
   ```bash
   FLASK_APP=run.py flask db upgrade && gunicorn "app:create_app()" --bind 0.0.0.0:$PORT --workers 2 --threads 4 --timeout 120
   ```

#### Option B: Supabase or Neon (External PostgreSQL)
1. Copy the **Connection String** (use **Session Pooler / Direct URI** for migrations; append `?sslmode=require`).
   ```env
   DATABASE_URL=postgresql://<USER>:<PASSWORD>@<HOST>:5432/<DB_NAME>?sslmode=require
   SKIP_AUTO_CREATE=1
   FLASK_ENV=production
   ```
2. Run migrations from `backend/`:
   ```bash
   FLASK_APP=run.py flask db upgrade
   ```

#### Option C: Connecting Locally to Inspect or Run a Migration
```bash
# Test connection & check current Alembic revision
cd backend
DATABASE_URL="postgresql://<USER>:<PASSWORD>@<HOST>:5432/<DB>?sslmode=require" FLASK_APP=run.py .venv/bin/flask db current

# Apply new schema migrations
DATABASE_URL="postgresql://<USER>:<PASSWORD>@<HOST>:5432/<DB>?sslmode=require" FLASK_APP=run.py .venv/bin/flask db upgrade

# Generate a new migration after editing backend/app/models.py
SKIP_AUTO_CREATE=1 DATABASE_URL="sqlite:////tmp/mig.db" FLASK_APP=run.py .venv/bin/flask db migrate -m "Describe change"
```

#### One-Time Production Seed (Empty DB Only)
Run once inside **Render → Shell** (never overwrites existing categories/products):
```bash
python -c "from app import create_app; from app.seed import seed_database; app = create_app(); app.app_context().push(); seed_database()"
```

#### Backups & Restore
```bash
# Manual PostgreSQL backup
pg_dump "$DATABASE_URL" --format=custom --file="hom-backup-$(date +%F).dump"

# Restore into a fresh PostgreSQL database
pg_restore --clean --if-exists --dbname="$NEW_DATABASE_URL" "hom-backup-YYYY-MM-DD.dump"
```
*(Render Pro & Supabase Pro also take automated daily snapshots — test restoring a snapshot once before launch.)*

### Core Database Tables (23 Tables Managed by Alembic)
`users`, `addresses`, `login_attempts`, `categories`, `products`, `product_variants`, `wishlist_items`, `carts`, `cart_items`, `coupons`, `order_sequences`, `orders`, `order_items`, `stock_movements`, `reviews`, `analytics_events`, `support_enquiries`, `newsletter_subscribers`, `faqs`, `policy_pages`, `notification_logs`, `instagram_posts`, `site_settings`.

---

## 3. Production-Grade RBAC (Roles & Permissions)

### A. Currently Implemented Roles (in `main`)

| Role | Who | Access Scope | Enforcement Mechanism |
| :--- | :--- | :--- | :--- |
| **`guest`** | Unauthenticated shopper | Browse catalog, search, PIN check, cart, guest checkout, contact form, WA click-to-chat, track order (**PII masked unless matching email/phone supplied**) | No token required; sensitive routes block unverified requests (`401`/`403`) |
| **`customer`** | Signed-in shopper (Email / Google / Magic Link) | Everything `guest` has + `/auth/me`, saved addresses, wishlist, full order history, unmasked tracking & cancel for **own** orders, verified-purchase review badge | `@auth_required` / `@optional_auth` verifying signed HS256 JWT + `user.is_active` |
| **`admin`** | Store owner / Super Admin | Full `/api/admin/*`, `/api/uploads` write/delete, inventory adjustments, order status/refunds, WhatsApp order entry, CMS & policies, CSV exports, DB backups | `@admin_required` verifying JWT + `user.role == "admin"` + **DB-backed 5-fail/15m lockout** + **10+ char strong password policy** |

#### Endpoint Protection Summary
- **Public:** `/api/health`, `/api/categories`, `/api/products`, `/api/content`, `/api/instagram/feed`, `/api/faqs`, `/api/policies`, `/api/shipping/pincode/*`, `/api/orders/quote`, `/api/orders` (guest checkout), `/api/orders/track` (masked PII unless verified), `/api/webhooks/razorpay` (HMAC-SHA256 verified)
- **Customer (`@auth_required`):** `/api/auth/me`, `/api/auth/addresses`, `/api/auth/change-password`, `/api/wishlist`
- **Admin (`@admin_required`):** All `/api/admin/*`, `POST /api/uploads`, `GET /api/uploads/list`, `DELETE /api/uploads/*`

### B. Recommended Production-Grade Multi-Role Expansion (P2 Blueprint)

When you hire staff, move from a single `admin` role to **least-privilege RBAC** so an order packer cannot delete products or download customer CSVs:

| Permission | `super_admin` | `order_manager` | `inventory_manager` | `marketing_editor` | `support_agent` | `customer` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `orders:read` | ✅ | ✅ | 👁️ read-only | ❌ | ✅ | Own only |
| `orders:update_status` / AWB | ✅ | ✅ | ❌ | ❌ | ❌ | Cancel own* |
| `orders:create_whatsapp` | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ |
| `orders:refund` | ✅ | ❌ *(approve only)* | ❌ | ❌ | ❌ | ❌ |
| `inventory:read` | ✅ | ✅ | ✅ | ❌ | 👁️ | Public stock |
| `inventory:adjust` / restock | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ |
| `catalog:write` (products/categories) | ✅ | ❌ | ✅ | ✅ *(drafts)* | ❌ | ❌ |
| `cms:write` (banners/assets/Reels) | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ |
| `coupons:write` | ✅ | ❌ | ❌ | ✅ | ❌ | Apply only |
| `enquiries:manage` & `reviews:moderate` | ✅ | ❌ | ❌ | ✅ | ✅ | Create own |
| `customers:read` / `export:csv` | ✅ | ❌ | ❌ | ❌ | Masked only | Own only |
| `policies:write` / `security:manage` / `backup:db` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |

#### Suggested Schema & Decorator Pattern
```python
# Recommended tables when expanding beyond 1 owner:
# roles (id, name, description)
# permissions (id, code)               e.g. "orders:refund", "inventory:adjust"
# role_permissions (role_id, permission_id)
# admin_audit_logs (id, user_id, action, target_type, target_id, metadata_json, ip, created_at)

def require_permission(perm_code: str):
    def decorator(fn):
        @wraps(fn)
        @auth_required
        def wrapper(*args, **kwargs):
            if g.current_user.role == "super_admin":
                return fn(*args, **kwargs)
            if perm_code not in get_user_permissions(g.current_user):
                return jsonify({"error": "Insufficient permissions"}), 403
            return fn(*args, **kwargs)
        return wrapper
    return decorator
```

### C. Production Security Checklist (Mandatory)
- [ ] `FLASK_ENV=production` enabled (triggers fail-fast validation on weak/default secrets)
- [ ] `SECRET_KEY` & `JWT_SECRET` each randomly generated (`>= 32` chars via `openssl rand -hex 32`)
- [ ] Default `ADMIN_PASSWORD` rotated immediately before launch
- [ ] `CORS_ORIGINS` restricted strictly to `https://houseofmidhuna.com,https://www.houseofmidhuna.com`
- [ ] HTTPS enforced on Vercel, Render, and custom domain (automatic SSL)
- [ ] DB-backed brute-force lockout active (`login_attempts` table)
- [ ] Razorpay Webhook secret (`RAZORPAY_WEBHOOK_SECRET`) verified via HMAC-SHA256
- [ ] Never commit `.env`, `.env.local`, API secrets, or database dumps to Git
- [ ] Rotate Google OAuth, Razorpay, R2, and SMTP credentials immediately if ever exposed

---

## 4. Exact Step-by-Step Live Launch Playbook

*(Replace `houseofmidhuna.com` with your exact purchased domain if different.)*

### Step 1: Deploy Backend + PostgreSQL on Render
1. Open [render.com](https://render.com) → **New → Blueprint** → select `sahas-kamsani/house_of_miduna_website`.
2. Render auto-provisions `house-of-midhuna-api` + `house-of-midhuna-db` from [render.yaml](../render.yaml).
3. Set required secrets (`ADMIN_PASSWORD`, `GOOGLE_CLIENT_ID`, etc.).
4. Verify live health: `https://<your-render-service>.onrender.com/api/health` → `"status": "ok"`, `"env": "production"`.
5. Run one-time DB seed in **Render → Shell** (command in Section 2).
6. Under **Render → Settings → Custom Domains**, add `api.houseofmidhuna.com`.

### Step 2: Set Up Cloudflare R2 for Persistent Media
1. **Cloudflare → R2 → Create Bucket** (e.g. `house-of-midhuna-media`).
2. Enable **Public Access** (or bind `media.houseofmidhuna.com`).
3. Create an **R2 API Token** (`Object Read & Write`).
4. Add `S3_BUCKET`, `S3_ENDPOINT_URL`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION=auto`, `S3_PUBLIC_BASE_URL` in Render.
5. Confirm `/api/health` reports `"storage_mode": "s3_r2"`.

### Step 3: Deploy Next.js Frontend on Vercel
1. Open [vercel.com](https://vercel.com) → **Add New Project** → import `house_of_miduna_website`.
2. Set **Root Directory** = `frontend`.
3. Add env vars:
   - `NEXT_PUBLIC_API_URL=/api`
   - `NEXT_PUBLIC_API_ORIGIN=https://api.houseofmidhuna.com`
   - `NEXT_PUBLIC_GOOGLE_CLIENT_ID=<YOUR_GOOGLE_CLIENT_ID>`
   - `NEXT_PUBLIC_GA_MEASUREMENT_ID=<G-XXXXXXXXXX>` *(optional)*
4. Click **Deploy**.

### Step 4: Configure DNS on Your Purchased Domain
Add these records at your domain registrar (Cloudflare / GoDaddy / Hostinger / Namecheap):

| Type | Name | Value | Purpose |
| :--- | :--- | :--- | :--- |
| `A` | `@` | `76.76.21.21` *(verify in Vercel UI)* | Apex `houseofmidhuna.com` |
| `CNAME` | `www` | `cname.vercel-dns.com` | `www.houseofmidhuna.com` |
| `CNAME` | `api` | `<your-render-service>.onrender.com` | `api.houseofmidhuna.com` |

Wait 5–30 min for DNS propagation and automatic HTTPS/SSL issuance.

### Step 5: Enable Live Razorpay Checkout & Webhook
1. Complete Razorpay KYC → switch to **Live Mode** → generate `rzp_live_...` Key ID & Secret.
2. Add Webhook: `https://api.houseofmidhuna.com/api/webhooks/razorpay`
   - Events: **`payment.captured`**, **`order.paid`**
   - Secret: strong random string → save as `RAZORPAY_WEBHOOK_SECRET`
3. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` in Render.
4. Confirm `/api/health` reports `"payments_mode": "live"`.

### Step 6: Wire Google OAuth, SMTP Email & Shiprocket
1. **Google Cloud Console → Credentials → Authorized JavaScript origins:** add `https://houseofmidhuna.com` and `https://www.houseofmidhuna.com`.
2. **SMTP (`Resend` / `Brevo` / Gmail App Password):** set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` in Render.
3. **Shiprocket:** set `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `PICKUP_PINCODE` in Render.
4. *(Optional)* **Instagram Graph API:** set `INSTAGRAM_ACCESS_TOKEN` for live `@wardrobewins_3107` Reel sync.

### Step 7: Final Smoke Test & Go Live
- [ ] Verify GitHub Actions **CI — Lint, Test & Build** is green on `main`
- [ ] Confirm `https://houseofmidhuna.com` loads over HTTPS with no console errors
- [ ] Confirm `https://api.houseofmidhuna.com/api/health` shows `env: production`, `payments_mode: live`, `storage_mode: s3_r2`, `shipping_mode: shiprocket_live`
- [ ] Upload a test image in **Admin → Assets & Media** and verify it serves from R2
- [ ] Place a ₹1–₹10 live UPI test order → confirm Razorpay popup, sequential Order ID (`HOM-2026-XXXXXX`), single inventory deduction, `StockMovement` audit row, email delivery, and **Admin → Orders** entry
- [ ] Test **Track Order** unverified (PII masked) and verified (full address shown)
- [ ] Test **Continue with Google** on `/account`
- [ ] Finalize all 5 policy pages in **Admin → Legal Policies CMS**
- [ ] Set up uptime alert (UptimeRobot / BetterStack) pinging `/api/health` every 5 min

---

## Related Docs
- [docs/ARCHITECTURE.md](ARCHITECTURE.md) — Mermaid diagrams, ERD, sequence flows & order state machine
- [docs/API.md](API.md) — Full REST API endpoint reference
- [docs/TESTING_AND_CI.md](TESTING_AND_CI.md) — Running `ruff`, `pytest`, `eslint`, `tsc`, `vitest`, and CI gates
- [DEPLOYMENT.md](../DEPLOYMENT.md) — Condensed quick-start deployment checklist

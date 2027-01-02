# House of Midhuna — Live Deployment Handoff Guide

> **For teammates & maintainers:** Complete record of the live production infrastructure, exact configuration, issues resolved during launch, ongoing deploy commands, and remaining post-launch tasks.
>
> **Security rule:** This document intentionally contains **no passwords, secrets, or connection strings**. Store all secrets only inside **Render Environment**, **Vercel Environment**, or password managers.

---

## 1. Live Production URLs & Resource Map

| Layer | Provider | Live URL / Identifier | Notes |
| :--- | :--- | :--- | :--- |
| **Storefront** | Vercel | `https://houseofmidhuna.com` | Apex custom domain, HTTPS auto-issued |
| **`www` Redirect** | Vercel | `https://www.houseofmidhuna.com` | `308` permanent redirect → apex |
| **Admin Console** | Vercel | `https://houseofmidhuna.com/admin` | Hidden from public nav; RBAC protected |
| **Proxied API** | Vercel → Render | `https://houseofmidhuna.com/api/*` | Rewritten via `frontend/next.config.ts` |
| **Backend API (Direct)** | Render | `https://house-of-miduna-website.onrender.com` | Service ID: `srv-dcqu8avb9u1s73b95ra0` |
| **Health Check** | Render | `https://house-of-miduna-website.onrender.com/api/health` | Returns `env`, `status`, `payments_mode`, `storage_mode` |
| **Database** | Neon PostgreSQL 16 | Project: `polished-term-07251033` | Org: `org-spring-river-87967486` · Region: `ap-southeast-1` (Singapore) |
| **Media Storage** | Cloudflare R2 | Account: `5cdb50306908f4c2eea9e6e13a0d858f` | *Pending dashboard enablement (currently local disk fallback)* |
| **Domain & Email** | Hostinger | `houseofmidhuna.com` / `varshitha@houseofmidhuna.com` | DNS managed in Hostinger hPanel |
| **GitHub Repo** | GitHub | `https://github.com/sahas-kamsani/house_of_miduna_website` | Branch: `main` (SHA-256 object format) |
| **Vercel Project** | Vercel | Team: `House of Miduna` (`team_4YUaAqDLolFUsge2lp8HTthY`) | Project: `house-of-midhuna` (`prj_tiP07klXREOdswj8pWKhYYFxEy0Z`) |
| **Static Preview** | GitHub Pages | `https://sahas-kamsani.github.io/house_of_miduna_website/` | Separate demo build (`pages-site/`, `?admin=1`) |

---

## 2. Production DNS Records (Hostinger hPanel)

Nameservers: `atlas.dns-parking.com`, `hyperion.dns-parking.com`

| Type | Name | Target / Value | TTL | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `A` | `@` | `76.76.21.21` | `300` | Points `houseofmidhuna.com` to Vercel |
| `CNAME` | `www` | `cname.vercel-dns.com` | `300` | Points `www.houseofmidhuna.com` to Vercel (`308` → apex) |
| `MX` / `TXT` | *(existing)* | *(Hostinger Email)* | *(keep)* | **Do NOT delete** — keeps `varshitha@houseofmidhuna.com` working |

Verified live on `atlas.dns-parking.com`, `hyperion.dns-parking.com`, `8.8.8.8`, and `1.1.1.1`.
Vercel `get_domain_config` returned `misconfigured: false`, `conflicts: []`.

---

## 3. Environment Variables Reference

### Render (`https://dashboard.render.com/web/srv-dcqu8avb9u1s73b95ra0/env`)

| Key | Value / Source | Required |
| :--- | :--- | :--- |
| `FLASK_ENV` | `production` | Yes |
| `SKIP_AUTO_CREATE` | `1` *(Alembic manages schema strictly)* | Yes |
| `DATABASE_URL` | Neon pooled URI (`?sslmode=require&channel_binding=require`) | Yes |
| `SECRET_KEY` | Random 32+ char secret (fail-fast validated) | Yes |
| `JWT_SECRET` | Random 32+ char secret (fail-fast validated) | Yes |
| `ADMIN_EMAIL` | `varshitha@houseofmidhuna.com` | Yes |
| `ADMIN_PASSWORD` | Strong 10+ char password (upper/lower/number/symbol) | Yes |
| `CORS_ORIGINS` | `https://houseofmidhuna.com,https://www.houseofmidhuna.com` | Yes |
| `FRONTEND_URL` | `https://houseofmidhuna.com` | Yes |
| `WHATSAPP_NUMBER` | `919398062893` | Yes |
| `SUPPORT_EMAIL` | `varshitha@houseofmidhuna.com` | Yes |
| `GOOGLE_CLIENT_ID` | OAuth 2.0 Web Client ID (ends with `.apps.googleusercontent.com`) | For Google Sign-In |
| `RESEND_API_KEY` | `re_...` *(recommended — Render free tier blocks outbound SMTP ports 465/587)* | For live emails |
| `RESEND_FROM` | `House of Midhuna <varshitha@houseofmidhuna.com>` *(domain must be verified in Resend)* | For live emails |
| `SMTP_HOST` / `SMTP_PORT` | `smtp.hostinger.com` / `587` or `465` *(SMTP fallback when `RESEND_API_KEY` is unset)* | Optional fallback |
| `SMTP_USER` / `SMTP_FROM` | `varshitha@houseofmidhuna.com` | Optional fallback |
| `SMTP_PASSWORD` | Mailbox password | Optional fallback |
| `RAZORPAY_KEY_ID` | `rzp_live_...` | For live payments |
| `RAZORPAY_KEY_SECRET` | Live Razorpay secret | For live payments |
| `RAZORPAY_WEBHOOK_SECRET` | Strong random secret matching Razorpay Webhook | For live payments |
| `S3_BUCKET`, `S3_ENDPOINT_URL`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION=auto`, `S3_PUBLIC_BASE_URL` | Cloudflare R2 bucket credentials | For persistent media |
| `DELHIVERY_API_TOKEN` | Live Delhivery API token *(preferred for tracking & PIN serviceability)* | Live & verified |
| `DELHIVERY_ENV` | `production` *(or `staging` for sandbox)* | Live & verified |
| `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `PICKUP_PINCODE` | Shiprocket credentials *(optional fallback)* | Optional |
| `INSTAGRAM_ACCESS_TOKEN` | Long-lived Instagram Graph API token | Optional |

### Vercel (`house-of-midhuna` Project Settings → Environment Variables)

| Key | Value |
| :--- | :--- |
| `NEXT_PUBLIC_API_URL` | `/api` |
| `NEXT_PUBLIC_API_ORIGIN` | `https://house-of-miduna-website.onrender.com` |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | OAuth 2.0 Web Client ID |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | *(optional)* GA4 Measurement ID |

---

## 4. What We Built & Verified During Launch

1. **Neon PostgreSQL Migrated & Seeded:**
   - Applied Alembic revisions `868d820f8cb6` (Initial production schema — all 23 tables) and `747552805055` (Editable product badge fields).
   - Ran one-time `seed_database()` (categories, products, variants, coupons, FAQs, legal policies, sample orders).
2. **Render Flask Backend Live:**
   - Verified `200 OK` on `/api/health`, `/api/products`, `/api/categories`, `/api/content`, `/api/faqs`.
   - `env: "production"`, running Gunicorn + Alembic auto-upgrade on startup.
3. **Vercel Next.js Frontend Live:**
   - Deployed via `npx vercel --prod` from `frontend/`.
   - Aliased to `https://houseofmidhuna.com` & `https://www.houseofmidhuna.com` (`308` redirect).
   - Verified `200 OK` on `https://houseofmidhuna.com/`, `/api/health`, and `/api/products`.

---

## 5. Issues Encountered & Exact Fixes Applied

| Issue | Root Cause | Fix Applied |
| :--- | :--- | :--- |
| `ModuleNotFoundError: No module named 'psycopg'` | SQLAlchemy 2.1 defaults plain `postgresql://` URLs to `psycopg` v3 instead of `psycopg2-binary` | Updated `backend/app/config.py` to normalize `postgres://` and `postgresql://` → `postgresql+psycopg2://` (`2b7f2c1`) |
| Render `open Dockerfile: no such file or directory` | Render built with Docker from repo root instead of `backend/` | Added dynamic `${PORT:-5001}` in `backend/Dockerfile` (`fc7437b`) and added root `Dockerfile` building `backend/` (`a95abeb`) |
| Vercel GitHub App showed `No repositories found` | Repo is owned by `sahas-kamsani`, while GitHub App installer was logged into `evarshithagoud...` | Deployed directly via `npx vercel login && npx vercel --prod` from `frontend/` *(later: install Vercel GitHub App under `sahas-kamsani` for push auto-deploys)* |
| Vercel `~/Downloads/hom_website/frontend/frontend does not exist` | Project `rootDirectory` was set to `frontend`, causing doubled path during CLI deploy from inside `frontend/` | Cleared `rootDirectory` to `null` via Vercel API *(set back to `frontend` if switching to GitHub root auto-deploys)* |
| Hostinger `CNAME www` conflict error | Old `CNAME www → sahas-kamsani.github.io` record still existed | Deleted old GitHub Pages `CNAME` and `A` records (`185.199.108–111.153`), then added Vercel `A` & `CNAME` |
| Temporary `DNS_PROBE_FINISHED_NXDOMAIN` | Local/ISP negative DNS cache from the brief gap after deleting old `A` records | Confirmed `76.76.21.21` on authoritative NS, `8.8.8.8`, and `1.1.1.1`; clears automatically within 10–30 min |
| `SMTP send failed: [Errno 101] Network is unreachable` | Render's free tier blocks outbound SMTP ports (`25`, `465`, `587`) to prevent spam | Added **Resend HTTP API** (`https://api.resend.com/emails` over HTTPS port `443`) in `backend/app/services/notifications.py` (`f8a251d`); configure `RESEND_API_KEY` + `RESEND_FROM` and verify `houseofmidhuna.com` in Resend |

---

## 6. How to Deploy Future Changes

### Backend Changes (`backend/`)
Push to `main` — Render auto-builds from the root `Dockerfile`, runs `flask db upgrade`, and restarts Gunicorn:
```bash
git push origin main
```

### Frontend Changes (`frontend/`)
Currently deployed via Vercel CLI:
```bash
cd frontend
npx vercel --prod
```
*(To enable automatic push-to-deploy: log into GitHub as `sahas-kamsani`, install the Vercel GitHub App on `house_of_miduna_website`, link it in Vercel Project Settings → Git, and set **Root Directory = `frontend`**.)*

### Running Database Migrations Manually
```bash
cd backend
# Generate new migration after editing app/models.py
SKIP_AUTO_CREATE=1 DATABASE_URL="sqlite:////tmp/mig.db" FLASK_APP=run.py .venv/bin/flask db migrate -m "Describe change"

# Apply to production Neon DB
SKIP_AUTO_CREATE=1 DATABASE_URL="<NEON_URI>" FLASK_APP=run.py .venv/bin/flask db upgrade
```

### Database Backup
```bash
pg_dump "<NEON_URI>" --format=custom --file="hom-backup-$(date +%F).dump"
```

---

## 7. Remaining Post-Launch Action Items

- [ ] **Rotate Neon DB password** in Neon Console and update `DATABASE_URL` in Render *(since the initial URI was pasted during setup)*
- [ ] **Enable Cloudflare R2** (`dash.cloudflare.com → R2 Object Storage → Enable`), create bucket `house-of-midhuna-media`, add `S3_*` env vars in Render, and verify `/api/health` shows `"storage_mode": "s3_r2"`
- [ ] **Google Sign-In:** Add `https://houseofmidhuna.com` and `https://www.houseofmidhuna.com` to **Google Cloud Console → Credentials → Authorized JavaScript origins**
- [ ] **Razorpay Live Payments:** Add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in Render; configure webhook (`payment.captured`, `order.paid`) → `https://house-of-miduna-website.onrender.com/api/webhooks/razorpay`
- [ ] **Resend Domain Verification:** Confirm `houseofmidhuna.com` DNS records show **Verified** at `https://resend.com/domains` so `varshitha@houseofmidhuna.com` sends live emails (verify `/api/health` shows `"email_mode": "resend"`)
- [x] **Delhivery Live Tracking & Serviceability:** `DELHIVERY_API_TOKEN` + `DELHIVERY_ENV=production` configured in Render; `/api/health` verified `"shipping_mode": "delhivery_live"` (tested `500001`, `110001`, `560001`)
- [ ] **Upgrade Render to Starter ($7/mo)** or move Render service to **Singapore (`ap-southeast-1`)** next to Neon DB (eliminates 30–50s cold-start sleep and reduces cross-ocean API latency)
- [ ] **Finalize 5 Legal Policy pages** in `https://houseofmidhuna.com/admin` → **Legal Policies CMS**

---

## Related Documentation
- [README.md](../README.md) — Project overview & quick start
- [docs/ARCHITECTURE.md](ARCHITECTURE.md) — Mermaid system architecture, ERD, sequence flows & state machine
- [docs/API.md](API.md) — REST API reference
- [docs/PRODUCTION_MASTER_GUIDE.md](PRODUCTION_MASTER_GUIDE.md) — Feature inventory, roadmap, DB comparison & RBAC matrix
- [docs/TESTING_AND_CI.md](TESTING_AND_CI.md) — Running `ruff`, `pytest`, `eslint`, `tsc`, `vitest` & CI gates
- [docs/HOSTINGER_VPS_DEPLOY.md](HOSTINGER_VPS_DEPLOY.md) — Optional self-hosted VPS Docker Compose alternative

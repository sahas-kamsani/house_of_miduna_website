# House of Midhuna — Go-Live Production Deployment Guide

Since your domain is **already purchased**, follow these 7 steps in order to launch **House of Midhuna** live on your custom domain with HTTPS, PostgreSQL + Alembic migrations, live Razorpay Checkout + webhooks, Cloudflare R2 media storage, and Google Sign-In.

> **Current deployment target: Hostinger VPS.** Use [the Hostinger VPS runbook](docs/HOSTINGER_VPS_DEPLOYMENT.md) for this workspace's chosen Ubuntu VPS setup. The Vercel + Render instructions below describe an alternative hosting architecture; do not combine its DNS records or environment settings with the Hostinger runbook.
>
> **Razorpay is deferred for the initial Hostinger launch.** Keep both Razorpay feature flags off; the storefront is COD-only for ready-to-ship products, and pre-orders remain unavailable until online payments are enabled in a later release.

---

## Architecture in Production

- **Frontend (Next.js 15):** **Vercel** → `https://houseofmidhuna.com` & `www.houseofmidhuna.com`
- **Backend API (Flask 3.1 + Gunicorn + Alembic):** **Render** (via [render.yaml](render.yaml)) → `https://api.houseofmidhuna.com` *(or `*.onrender.com`)*
- **Database:** **Render Managed PostgreSQL** (daily automated snapshots)
- **Media Uploads:** **Cloudflare R2** (S3-compatible, zero egress fees, persistent across redeploys)
- **Payments:** **Razorpay** (live JS Checkout + HMAC-verified webhook `/api/webhooks/razorpay`)

*(Replace `houseofmidhuna.com` with `houseofmiduna.com` below if your purchased domain omits the `h`.)*

---

## Step 1: Deploy Backend API + PostgreSQL on Render

1. Go to [render.com](https://render.com) → **New → Blueprint** → connect `https://github.com/sahas-kamsani/house_of_miduna_website`.
2. Render reads [render.yaml](render.yaml) and provisions:
   - `house-of-midhuna-api` (Python 3.13 + `flask db upgrade` + Gunicorn)
   - `house-of-midhuna-db` (Managed PostgreSQL)
3. When prompted for `sync: false` secrets, enter:
   - `ADMIN_PASSWORD`: strong password (10+ chars, upper/lower/number/symbol — **fail-fast validation blocks startup if left default**)
   - `GOOGLE_CLIENT_ID`: your OAuth Web Client ID
   - *(Can add Razorpay, R2, Shiprocket, SMTP now or right after Step 4)*
4. After first deploy, verify: `https://<your-render-url>.onrender.com/api/health`
   - Should return `"status": "ok"` and `"env": "production"`.
5. Run the initial seed once via **Render → Shell** (only if DB is empty):
   ```bash
   python -c "from app import create_app; from app.seed import seed_database; app = create_app(); app.app_context().push(); seed_database()"
   ```
6. *(Recommended)* Under **Render → Settings → Custom Domains**, add **`api.houseofmidhuna.com`**.

---

## Step 2: Set Up Cloudflare R2 (Persistent Product Photos & Videos)

1. In **Cloudflare Dashboard → R2 Object Storage → Create Bucket** (e.g. `house-of-midhuna-media`).
2. Under **Settings → Public Access**, enable **Public Development URL** (or bind custom domain `media.houseofmidhuna.com`).
3. Create an **R2 API Token** with **Object Read & Write** scoped to that bucket.
4. Add these env vars in **Render → Environment**:
   ```env
   S3_BUCKET=house-of-midhuna-media
   S3_ENDPOINT_URL=https://<ACCOUNT_ID>.r2.cloudflarestorage.com
   S3_ACCESS_KEY_ID=<R2_ACCESS_KEY_ID>
   S3_SECRET_ACCESS_KEY=<R2_SECRET_ACCESS_KEY>
   S3_REGION=auto
   S3_PUBLIC_BASE_URL=https://media.houseofmidhuna.com
   ```
5. Verify `/api/health` shows `"storage_mode": "s3_r2"`.

---

## Step 3: Deploy Next.js Frontend on Vercel

1. Go to [vercel.com](https://vercel.com) → **Add New Project** → import `house_of_miduna_website`.
2. Set **Root Directory** to `frontend`.
3. Add Environment Variables:
   ```env
   NEXT_PUBLIC_API_URL=/api
   NEXT_PUBLIC_API_ORIGIN=https://api.houseofmidhuna.com
   NEXT_PUBLIC_GOOGLE_CLIENT_ID=<YOUR_GOOGLE_CLIENT_ID>
   NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX
   ```
   *(If you haven't set up `api.houseofmidhuna.com` yet, use your `https://house-of-midhuna-api.onrender.com` URL for `NEXT_PUBLIC_API_ORIGIN`.)*
4. Click **Deploy**.

---

## Step 4: Point Your Purchased Domain DNS

In **Vercel → Project Settings → Domains**, add `houseofmidhuna.com` and `www.houseofmidhuna.com`.

Then log in to your domain registrar (Cloudflare / GoDaddy / Hostinger / Namecheap) and add these DNS records:

| Type | Name / Host | Value / Target | Proxy / TTL |
| :--- | :--- | :--- | :--- |
| `A` | `@` | `76.76.21.21` *(confirm exact IP shown in Vercel)* | DNS Only / Auto |
| `CNAME` | `www` | `cname.vercel-dns.com` | DNS Only / Auto |
| `CNAME` | `api` | `<your-render-service>.onrender.com` | DNS Only / Auto |

Wait 5–30 minutes for DNS propagation — **both Vercel and Render issue free HTTPS/SSL automatically**.

---

## Step 5: Go Live with Razorpay Checkout + Webhook

1. Complete **Razorpay KYC** and switch to **Live Mode** in the Razorpay Dashboard.
2. Under **Settings → API Keys**, generate live `Key ID` (`rzp_live_...`) and `Key Secret`.
3. Under **Settings → Webhooks → Add New Webhook**:
   - **Webhook URL:** `https://api.houseofmidhuna.com/api/webhooks/razorpay`
   - **Secret:** generate a strong random string (save as `RAZORPAY_WEBHOOK_SECRET`)
   - **Active Events:** check **`payment.captured`** and **`order.paid`**
4. Add in **Render → Environment**:
   ```env
   RAZORPAY_KEY_ID=rzp_live_...
   RAZORPAY_KEY_SECRET=...
   RAZORPAY_WEBHOOK_SECRET=...
   ```
5. Verify `/api/health` shows `"payments_mode": "live"`.

---

## Step 6: Configure Google OAuth, Email (SMTP) & Shiprocket

1. **Google Cloud Console → Credentials → OAuth 2.0 Web Client ID → Authorized JavaScript origins:**
   - Add `https://houseofmidhuna.com` and `https://www.houseofmidhuna.com` *(no trailing slash)*.
2. **SMTP (Order & Magic-Link Emails):** Use **Resend**, **Brevo**, or **Gmail App Password** and set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` in Render.
3. **Shiprocket:** Add `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, and `PICKUP_PINCODE` in Render for live PIN-code serviceability & rates.
4. *(Optional)* Add `INSTAGRAM_ACCESS_TOKEN` for live `@wardrobewins_3107` Reel syncing.

---

## Step 7: Final Production Smoke Test

Run this quick checklist before announcing launch:
- [ ] `https://houseofmidhuna.com` loads over HTTPS with zero console errors
- [ ] `https://api.houseofmidhuna.com/api/health` returns `env: production`, `payments_mode: live`, `storage_mode: s3_r2`
- [ ] Upload a test image in **Admin → Assets & Media** and verify it loads from R2 public URL
- [ ] Place a ₹1–₹10 live UPI test order → verify Razorpay popup opens, Order ID generates (`HOM-2026-XXXXXX`), stock deducts once, email arrives, and **Admin → Orders** shows it
- [ ] Test **Track Order** with and without email/phone (confirms PII masking)
- [ ] Test **Continue with Google** on `/account`
- [ ] Review all 5 policies in **Admin → Legal Policies CMS**

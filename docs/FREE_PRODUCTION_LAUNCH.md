# Launch Guide — Free, Secure & Reliable Stack (`houseofmidhuna.com`)

Zero VPS management required. Keep **Hostinger** for your domain (**`houseofmidhuna.com`**) and email (**`varshitha@houseofmidhuna.com`**), and deploy the app on:

| Layer | Platform | Tier | Cost |
| :--- | :--- | :--- | :--- |
| **Database** | **Neon** (or Supabase) PostgreSQL | Free (never expires) | ₹0/mo |
| **Backend API** | **Render** Web Service (Flask + Alembic) | Free *(upgrade to Starter when taking daily live orders)* | ₹0/mo *(or $7/mo)* |
| **Media Storage** | **Cloudflare R2** (S3-compatible) | Free (10 GB, ₹0 egress) | ₹0/mo |
| **Frontend** | **Vercel** (Next.js 15) | Free Hobby | ₹0/mo |
| **Domain & Email** | **Hostinger** (`houseofmidhuna.com` + `varshitha@houseofmidhuna.com`) | Already purchased | Existing |

---

## Step 1: Create Free PostgreSQL Database (Neon)

1. Sign up at **[neon.tech](https://neon.tech)** (free — no credit card required).
2. Click **Create Project**:
   - **Name:** `house-of-midhuna`
   - **Region:** `Asia Pacific (Singapore)` *(closest low-latency region to India)*
   - **Postgres version:** `16`
3. Click **Connect** → copy the **Connection String** (make sure it ends with `?sslmode=require`):
   ```text
   postgresql://neondb_owner:PASSWORD@ep-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   ```
   *(Save this — you'll paste it into Render as `DATABASE_URL` in Step 2.)*

---

## Step 2: Deploy Flask Backend on Render

1. Sign up at **[render.com](https://render.com)** using **Continue with GitHub**.
2. Click **New → Blueprint** → select **`sahas-kamsani/house_of_miduna_website`**.
3. Render automatically reads [`render.yaml`](../render.yaml) and prompts you for the `sync: false` values:
   - **`DATABASE_URL`**: paste your Neon connection string from Step 1.
   - **`ADMIN_PASSWORD`**: create a **strong password** (10+ characters with uppercase, lowercase, number, and symbol — fail-fast security refuses weak/default passwords).
   - **`RESEND_API_KEY` / `RESEND_FROM`**: Resend HTTP API credentials (recommended — Render free tier blocks outbound SMTP ports `465`/`587`). Set `RESEND_FROM=House of Midhuna <varshitha@houseofmidhuna.com>` after verifying `houseofmidhuna.com` in Resend.
   - **`SMTP_PASSWORD`**: optional fallback for local dev or paid hosts that allow outbound SMTP.
   - Leave Razorpay / R2 / Shiprocket blank for now and add them in Steps 3 & 6.
4. Click **Apply** and wait ~3 minutes for build + automatic **`flask db upgrade`** (creates all 23 PostgreSQL tables!).
5. Copy your live Render API URL (e.g. `https://house-of-midhuna-api.onrender.com`).
6. Open **`https://house-of-midhuna-api.onrender.com/api/health`** — verify:
   ```json
   { "brand": "House of Midhuna", "env": "production", "status": "ok" }
   ```
7. **One-time seed (empty DB only):** Open **Render → `house-of-midhuna-api` → Shell** (or run from your laptop with `DATABASE_URL=<neon-uri>`):
   ```bash
   python -c "from app import create_app; from app.seed import seed_database; app = create_app(); app.app_context().push(); seed_database()"
   ```
8. *(Recommended)* In **Render → Settings → Custom Domains**, add **`api.houseofmidhuna.com`**.

---

## Step 3: Set Up Cloudflare R2 (Free Persistent Photos & Videos)

1. Go to **[dash.cloudflare.com](https://dash.cloudflare.com)** → **R2 Object Storage → Create Bucket**.
   - **Bucket name:** `house-of-midhuna-media`
   - **Location:** Automatic / APAC
2. Open the bucket → **Settings → Public Access**:
   - Enable **R2.dev Public Development URL** (or attach custom domain `media.houseofmidhuna.com`). Copy that public URL.
3. Back on **R2 Overview → Manage R2 API Tokens → Create API Token**:
   - **Permissions:** `Object Read & Write`
   - **Apply to bucket:** `house-of-midhuna-media`
   - Copy **Access Key ID**, **Secret Access Key**, and your **S3 Endpoint URL** (`https://<ACCOUNT_ID>.r2.cloudflarestorage.com`).
4. Add these in **Render → Environment** (then click Save & Redeploy):
   ```env
   S3_BUCKET=house-of-midhuna-media
   S3_ENDPOINT_URL=https://<ACCOUNT_ID>.r2.cloudflarestorage.com
   S3_ACCESS_KEY_ID=<ACCESS_KEY_ID>
   S3_SECRET_ACCESS_KEY=<SECRET_ACCESS_KEY>
   S3_REGION=auto
   S3_PUBLIC_BASE_URL=<YOUR_PUBLIC_R2_URL>
   ```
5. Confirm `https://<api-url>/api/health` now returns `"storage_mode": "s3_r2"`.

---

## Step 4: Deploy Next.js Frontend on Vercel

1. Go to **[vercel.com](https://vercel.com)** → **Continue with GitHub** → **Add New → Project**.
2. Import **`sahas-kamsani/house_of_miduna_website`**.
3. Set **Root Directory** to **`frontend`**.
4. Add **Environment Variables**:
   ```env
   NEXT_PUBLIC_API_URL=/api
   NEXT_PUBLIC_API_ORIGIN=https://api.houseofmidhuna.com
   NEXT_PUBLIC_GOOGLE_CLIENT_ID=285800880014-m21que5j6gtqmcjb4lgje8l4ck7p434g.apps.googleusercontent.com
   NEXT_PUBLIC_GA_MEASUREMENT_ID=
   ```
   *(If you skipped Step 2.8 custom API domain, set `NEXT_PUBLIC_API_ORIGIN` to your `https://house-of-midhuna-api.onrender.com` URL.)*
5. Click **Deploy**.
6. Under **Vercel → Project Settings → Domains**, add:
   - **`houseofmidhuna.com`**
   - **`www.houseofmidhuna.com`** *(redirect to apex)*

---

## Step 5: Connect DNS in Hostinger (`houseofmidhuna.com`)

1. Open **[hpanel.hostinger.com](https://hpanel.hostinger.com)** → **Domains → `houseofmidhuna.com` → DNS / Nameservers**.
2. Keep your **Hostinger Email MX / SPF / DKIM records untouched** (so `varshitha@houseofmidhuna.com` keeps working!).
3. Add/update only these **3 web DNS records**:

| Type | Name | Points To | TTL | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `A` | `@` | `76.76.21.21` *(confirm exact IP shown in Vercel)* | `300` | `https://houseofmidhuna.com` |
| `CNAME` | `www` | `cname.vercel-dns.com` | `300` | `https://www.houseofmidhuna.com` |
| `CNAME` | `api` | `<your-render-service>.onrender.com` | `300` | `https://api.houseofmidhuna.com` |

Wait 5–30 minutes — **Vercel and Render both issue free HTTPS/SSL certificates automatically**.

---

## Step 6: Enable Live Razorpay Payments, Google Sign-In & Shiprocket

1. **Google Sign-In:**
   - **Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Web Client ID**
   - Add to **Authorized JavaScript origins** (no trailing slash):
     - `https://houseofmidhuna.com`
     - `https://www.houseofmidhuna.com`
2. **Razorpay Live Checkout + Webhook:**
   - Complete KYC → switch to **Live Mode** → generate `Key ID` (`rzp_live_...`) & `Key Secret`.
   - Under **Settings → Webhooks → Add New Webhook**:
     - **URL:** `https://api.houseofmidhuna.com/api/webhooks/razorpay`
     - **Secret:** generate a strong random string
     - **Active Events:** check **`payment.captured`** and **`order.paid`**
   - Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in **Render → Environment**.
3. **Shiprocket (optional):**
   - Set `SHIPROCKET_EMAIL` and `SHIPROCKET_PASSWORD` in Render for live PIN-code rates.

---

## Step 7: Final Live Smoke Test

- [ ] Open `https://houseofmidhuna.com` (HTTPS padlock, zero console errors)
- [ ] Open `https://api.houseofmidhuna.com/api/health` → `env: "production"`, `payments_mode: "live"`, `storage_mode: "s3_r2"`
- [ ] Sign in at `https://houseofmidhuna.com/admin` with `varshitha@houseofmidhuna.com` + your strong `ADMIN_PASSWORD`
- [ ] Upload a test image in **Admin → Assets & Media** and verify it loads from R2
- [ ] Test **Continue with Google** on `/account`
- [ ] Place a ₹1–₹10 live UPI order → confirm Razorpay popup, sequential Order ID (`HOM-2026-XXXXXX`), single stock deduction in **Admin → Inventory**, and email received
- [ ] When daily orders start coming in, switch **Render Web Service → Plan → Starter ($7/mo)** for zero cold-start sleep and instant webhook response.

# House of Midhuna — Production Hosting & Domain Guide

## 1. Domain Availability (Checked Live via Verisign & NIXI RDAP)

| Domain | Registry Status | Recommendation |
| :--- | :--- | :--- |
| **`houseofmidhuna.com`** *(matches brand spelling)* | **Available** (`404` on Verisign RDAP) | **Primary domain — register first** |
| **`houseofmidhuna.in`** | **Available** (`404` on NIXI RDAP) | Great India secondary / redirect |
| **`houseofmiduna.com`** *(without "h")* | **Available** (`404` on Verisign RDAP) | Optional defensive typo redirect to `houseofmidhuna.com` |
| **`houseofmiduna.in`** *(without "h")* | **Available** (`404` on NIXI RDAP) | Optional |

> **Important:** Final availability and pricing are confirmed at checkout. Register on **Cloudflare Registrar** (at-cost ~₹950–₹1,300/yr for `.com`) or **Hostinger India** (~₹1,499/yr `.com`, ~₹899/yr `.in` + 18% GST).

---

## 2. Recommended Production Hosting Architecture

- **Frontend (Next.js):** **Vercel** (Global Edge CDN, free automatic HTTPS/SSL, zero-downtime deploys)
- **Backend API (Python Flask) + Database (PostgreSQL):** **Render** (via the included `render.yaml` Blueprint) — or Railway / DigitalOcean App Platform
- **Media Storage (optional at scale):** **Cloudflare R2** (zero egress fees for product photos & videos)

*(Note: Flask uploads stored on local disk inside `backend/instance/uploads` are ephemeral on free/basic PaaS dynos — attach a Render Persistent Disk or swap to Cloudflare R2/S3 before heavy catalog uploads.)*

---

## 3. Step-by-Step Deployment

### Step 1: Register the Domain
1. Create an account on **Cloudflare** or **Hostinger India**.
2. Purchase **`houseofmidhuna.com`** (and optionally **`houseofmiduna.com`** / **`houseofmidhuna.in`** to 301-redirect to `houseofmidhuna.com`).

### Step 2: Push Project to GitHub
```bash
cd /Users/sahas/Downloads/hom_website
git init
echo "node_modules/\n.next/\n.venv/\nbackend/instance/*.db\n.env\n.env.local\n__pycache__/" > .gitignore
git add .
git commit -m "Initial House of Midhuna full-stack launch"
# Create a private repo on GitHub, then:
git remote add origin https://github.com/<your-org>/house-of-midhuna.git
git branch -M main
git push -u origin main
```

### Step 3: Deploy Flask Backend + PostgreSQL on Render
1. Go to [render.com](https://render.com) → **New → Blueprint** → connect your GitHub repo.
2. Render auto-detects `render.yaml` and provisions:
   - **`house-of-midhuna-api`** (Python 3.13 + Gunicorn)
   - **`house-of-midhuna-db`** (Managed PostgreSQL)
3. Once deployed, copy the backend URL (e.g. `https://house-of-midhuna-api.onrender.com`).
4. Verify live health: `https://<your-api-url>/api/health`.
5. *(Optional custom API domain)* In Render → **Settings → Custom Domains**, add **`api.houseofmidhuna.com`**.

### Step 4: Deploy Next.js Frontend on Vercel
1. Go to [vercel.com](https://vercel.com) → **Add New Project** → select your GitHub repo.
2. Set **Root Directory** to `frontend`.
3. Add Environment Variables:
   - `NEXT_PUBLIC_API_URL` = `/api`
   - `NEXT_PUBLIC_API_ORIGIN` = `https://house-of-midhuna-api.onrender.com` *(or `https://api.houseofmidhuna.com`)*
   - `NEXT_PUBLIC_GA_MEASUREMENT_ID` = `G-XXXXXXXXXX` *(optional)*
4. Click **Deploy**.

### Step 5: Connect `houseofmidhuna.com` DNS (Vercel + Render)
In Vercel → **Project Settings → Domains**, add:
- `houseofmidhuna.com`
- `www.houseofmidhuna.com` (redirect to apex)

Add these DNS records at your registrar (Cloudflare / Hostinger):

| Type | Name / Host | Value / Target | Purpose |
| :--- | :--- | :--- | :--- |
| `A` | `@` | `76.76.21.21` *(verify exact value shown in Vercel)* | Apex `houseofmidhuna.com` |
| `CNAME` | `www` | `cname.vercel-dns.com` | `www.houseofmidhuna.com` |
| `CNAME` | `api` | `<your-render-service>.onrender.com` *(optional)* | `api.houseofmidhuna.com` |

SSL certificates issue automatically within a few minutes once DNS propagates.

### Step 6: Production Secrets & Live Integrations (Render Env Vars)
Before accepting real orders, update these environment variables in Render:
- `ADMIN_EMAIL` & strong `ADMIN_PASSWORD` *(change immediately from demo password!)*
- `RAZORPAY_KEY_ID` & `RAZORPAY_KEY_SECRET` *(live keys after KYC)*
- `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `PICKUP_PINCODE`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`
- `INSTAGRAM_ACCESS_TOKEN` *(optional live `@wardrobewins_3107` Reel sync)*
- Update `CORS_ORIGINS` if you also bind `houseofmiduna.com` / `.in`.

# Hostinger VPS Deployment Guide — `houseofmidhuna.com`

Complete self-hosted production setup running **PostgreSQL 16 + Flask (Alembic + Gunicorn) + Next.js 15 + Caddy (Automatic Let's Encrypt SSL)** on your **Hostinger Ubuntu VPS**.

- **Domain:** `https://houseofmidhuna.com` (`www` auto-redirects to apex)
- **Official Brand Email:** `varshitha@houseofmidhuna.com`
- **Admin Dashboard:** `https://houseofmidhuna.com/admin`
- **Health Check:** `https://houseofmidhuna.com/api/health`

---

## Step 1: Point Hostinger DNS to Your VPS IP

1. In **Hostinger hPanel → VPS → Overview**, copy your **VPS IPv4 address** (e.g. `195.xxx.xxx.xxx`).
2. In **Hostinger hPanel → Domains → `houseofmidhuna.com` → DNS / Nameservers**:
   - Delete any conflicting `A` / `CNAME` records for `@` and `www`.
   - Add:

| Type | Name | Points To | TTL |
| :--- | :--- | :--- | :--- |
| `A` | `@` | `<YOUR_VPS_IPv4>` | `300` |
| `CNAME` | `www` | `houseofmidhuna.com` | `300` |

*(Wait 5–15 minutes for DNS propagation so Caddy can auto-issue your HTTPS SSL certificate immediately.)*

---

## Step 2: SSH Into Your Hostinger VPS & Clone Repo

```bash
ssh root@<YOUR_VPS_IPv4>
mkdir -p /opt && cd /opt
git clone https://github.com/sahas-kamsani/house_of_miduna_website.git
cd house_of_miduna_website
```

---

## Step 3: Run First-Time Setup (Generates Strong Secrets)

```bash
chmod +x deploy/hostinger-setup.sh deploy/backup-db.sh
bash deploy/hostinger-setup.sh
```

The first run installs Docker (if needed), configures UFW (`22/80/443`), and creates **`.env.production`** with cryptographically random `SECRET_KEY`, `JWT_SECRET`, and `POSTGRES_PASSWORD`.

Now edit `.env.production` to set your strong **`ADMIN_PASSWORD`** (and any live Razorpay / SMTP / Shiprocket keys you already have):

```bash
nano .env.production
```

*(Note: Hostinger Email `varshitha@houseofmidhuna.com` SMTP works with `SMTP_HOST=smtp.hostinger.com`, `SMTP_PORT=587` with STARTTLS — leave `SMTP_PASSWORD` set to your mailbox password.)*

---

## Step 4: Build & Launch All 4 Production Containers

```bash
bash deploy/hostinger-setup.sh
```

This builds & starts:
- **`db`** — PostgreSQL 16 (private Docker network, persistent `pgdata` volume)
- **`backend`** — Flask 3.1 + auto-runs **`flask db upgrade`** (Alembic) + Gunicorn (persistent `uploads_data` volume)
- **`frontend`** — Next.js 15 standalone production server
- **`caddy`** — Reverse proxy with **automatic Let's Encrypt HTTPS**, HTTP→HTTPS redirect, HSTS, gzip/zstd, and 25 MB upload limit

---

## Step 5: Verify Live Site

```bash
docker compose --env-file .env.production ps
curl -s https://houseofmidhuna.com/api/health
```

Expected health output:
```json
{
  "brand": "House of Midhuna",
  "env": "production",
  "status": "ok"
}
```

---

## Step 6: External Console Updates

1. **Google Cloud Console → Credentials → your OAuth 2.0 Web Client ID → Authorized JavaScript origins:**
   - Add `https://houseofmidhuna.com`
   - Add `https://www.houseofmidhuna.com`
2. **Razorpay Live Dashboard → Webhooks:**
   - URL: `https://houseofmidhuna.com/api/webhooks/razorpay`
   - Events: `payment.captured`, `order.paid`
   - Paste secret into `RAZORPAY_WEBHOOK_SECRET` in `.env.production`, then run:
     ```bash
     docker compose --env-file .env.production up -d --build backend
     ```

---

## Step 7: Automated Daily PostgreSQL Backups (Cron)

```bash
(crontab -l 2>/dev/null; echo "0 3 * * * /opt/house_of_miduna_website/deploy/backup-db.sh >> /var/log/hom-backup.log 2>&1") | crontab -
```

Backups rotate every 14 days inside `/opt/house_of_miduna_website/backups/`.

---

## Updating Your Live Site After Future Git Pushes

```bash
cd /opt/house_of_miduna_website
git pull origin main
docker compose --env-file .env.production up -d --build
```

*(Alembic migrations run automatically on backend startup; database and uploaded media volumes are preserved untouched.)*

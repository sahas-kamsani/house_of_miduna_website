# Hostinger VPS deployment — House of Midhuna

This runbook deploys both the Next.js storefront and Flask API to one Hostinger VPS. It assumes Ubuntu 24.04 LTS, PostgreSQL already provisioned, the canonical domain `houseofmidhuna.com`, and a fresh production database. It does not configure Hostinger through an API; run the server commands over SSH. Never send secrets in chat or commit production environment files.

## Launch gates

- **Razorpay is intentionally deferred.** The backend and frontend feature flags default to disabled. The storefront offers COD for ready-to-ship items only; pre-orders stay unavailable because they require online payment. Do not configure Razorpay keys or webhook secrets for this launch.
- **Production uploads require a storage decision.** Configure Cloudflare R2/S3 before accepting admin uploads. Local-disk fallback is not covered by this setup and would require persistent storage plus backups.
- **Do not run the demo seed.** It creates demonstration customer accounts and catalog data. Use the `create-admin` command below, then enter reviewed catalog and policy content through the admin UI.
- Confirm DNS management and that `www.houseofmidhuna.com` should redirect to the apex domain. This runbook configures that redirect.

## 1. Prepare the VPS and DNS

1. In Hostinger, provision/confirm Ubuntu 24.04 LTS and SSH-key access. Keep root login restricted where possible.
2. At the DNS provider, point `houseofmidhuna.com` to the VPS IPv4 address with an `A` record. Point `www` to the apex using a `CNAME` (or an `A` record to the same IP if the provider requires it). Remove stale records; add an `AAAA` record only if the VPS has working IPv6.
3. SSH in and install Nginx, Git, Certbot, and build tools. Install a supported Python 3.13 without replacing Ubuntu's system `python3`, and install Node.js 22 so `node`, `npm`, and `/usr/bin/npm` are available to systemd. Verify `python3.13 --version`, `node --version`, and `npm --version`.
4. Configure the VPS firewall to allow SSH, HTTP, and HTTPS only. If UFW is used, allow `OpenSSH` and `Nginx Full` before enabling it. Restrict PostgreSQL to the application host/network; do not expose its port publicly.
5. Create a non-login service account and directories:

   ```sh
   sudo adduser --system --group --home /var/lib/homapp homapp
   sudo install -d -o homapp -g homapp /var/www/houseofmidhuna
   sudo install -d -o root -g homapp -m 0750 /etc/houseofmidhuna
   sudo install -d -o www-data -g www-data /var/www/certbot
   ```

## 2. Install the application

Clone your production repository using a read-only deploy key or another private Git method. Do not put an access token in the clone URL or shell history.

```sh
sudo -u homapp git clone <repository-url> /var/www/houseofmidhuna
cd /var/www/houseofmidhuna
```

Install backend and frontend dependencies:

```sh
cd /var/www/houseofmidhuna/backend
python3.13 -m venv .venv
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements.txt

cd /var/www/houseofmidhuna/frontend
npm ci
```

Create `/etc/houseofmidhuna/backend.env` as root with mode `0640` and group `homapp`. Include at least the following values. Replace placeholders locally on the VPS; do not commit this file. Generate both application secrets directly on the VPS with a secure random generator (for example, `openssl rand -hex 32`). Use a strong, unique `ADMIN_PASSWORD` even though the demo seed is disabled.

```ini
FLASK_ENV=production
SKIP_AUTO_CREATE=1
FLASK_APP=run.py
SECRET_KEY=<random-secret-at-least-32-characters>
JWT_SECRET=<different-random-secret-at-least-32-characters>
ADMIN_EMAIL=<your-admin-email>
ADMIN_PASSWORD=<strong-unique-password>
DATABASE_URL=postgresql://<db-user>:<url-encoded-password>@<db-host>:5432/<db-name>
FRONTEND_URL=https://houseofmidhuna.com
CORS_ORIGINS=https://houseofmidhuna.com,https://www.houseofmidhuna.com
RAZORPAY_ENABLED=false
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
S3_BUCKET=
S3_ENDPOINT_URL=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
S3_REGION=auto
S3_PUBLIC_BASE_URL=
```

Set file ownership and permissions: `sudo chown root:homapp /etc/houseofmidhuna/backend.env && sudo chmod 0640 /etc/houseofmidhuna/backend.env`. Keep database credentials URL-encoded if they contain reserved URL characters. Add optional SMTP, Google OAuth, Shiprocket, and Instagram variables only when those integrations are configured.

Set the public frontend build configuration in `/var/www/houseofmidhuna/frontend/.env.production` (this file contains public/non-secret values only):

```ini
NEXT_PUBLIC_API_URL=/api
NEXT_PUBLIC_API_ORIGIN=http://127.0.0.1:5001
NEXT_PUBLIC_RAZORPAY_ENABLED=false
```

Add `NEXT_PUBLIC_GOOGLE_CLIENT_ID` or analytics identifiers only if configured. The API rewrite target is read at Next.js build time; rebuild after changing it. Then build as the service user:

```sh
sudo chown -R homapp:homapp /var/www/houseofmidhuna
sudo -u homapp sh -c 'cd /var/www/houseofmidhuna/frontend && npm run build'
```

## 3. Run database migration and create the first admin

The PostgreSQL database must be fresh/dedicated and reachable from the VPS. Confirm its backup policy before changing schema. Install the supplied service files and run migrations explicitly; `SKIP_AUTO_CREATE=1` prevents startup table creation and demo seeding.

```sh
sudo cp /var/www/houseofmidhuna/deploy/hostinger/hom-backend.service /etc/systemd/system/
sudo cp /var/www/houseofmidhuna/deploy/hostinger/hom-frontend.service /etc/systemd/system/
sudo cp /var/www/houseofmidhuna/deploy/hostinger/hom-migrate.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl start hom-migrate.service
sudo systemctl status hom-migrate.service --no-pager
```

Create the admin account interactively after migrations succeed. This command prompts for the password without placing it in shell history and refuses to overwrite an existing account. The password must be at least 14 characters.

```sh
sudo -u homapp /bin/bash -c 'set -a; . /etc/houseofmidhuna/backend.env; set +a; /var/www/houseofmidhuna/backend/.venv/bin/flask create-admin'
```

Then enable the application services:

```sh
sudo systemctl enable --now hom-backend.service hom-frontend.service
sudo systemctl status hom-backend.service hom-frontend.service --no-pager
curl -fsS http://127.0.0.1:5001/api/health
curl -fsS http://127.0.0.1:3000/api/health
```

If systemd reports that `/usr/bin/npm` is missing, find the Node 22 npm path with `command -v npm` and update `ExecStart` in `hom-frontend.service` before reloading systemd.

## 4. Configure HTTPS and reverse proxy

First install the temporary HTTP Nginx config, which serves the ACME challenge path and proxies to the already-running frontend:

```sh
sudo cp /var/www/houseofmidhuna/deploy/hostinger/houseofmidhuna-http-bootstrap.conf /etc/nginx/sites-available/houseofmidhuna
sudo ln -sfn /etc/nginx/sites-available/houseofmidhuna /etc/nginx/sites-enabled/houseofmidhuna
sudo nginx -t && sudo systemctl reload nginx
```

Issue one certificate for both hostnames, then switch to the provided final HTTPS config:

```sh
sudo certbot certonly --webroot -w /var/www/certbot \
  -d houseofmidhuna.com -d www.houseofmidhuna.com
sudo cp /var/www/houseofmidhuna/deploy/hostinger/houseofmidhuna-nginx.conf /etc/nginx/sites-available/houseofmidhuna
sudo nginx -t && sudo systemctl reload nginx
sudo certbot renew --dry-run
```

The Nginx template redirects `www` to the apex and forwards requests through Next.js. The Next.js `/api` rewrite sends API traffic to Flask on loopback. App ports 3000/5001 must not be opened in the public firewall. The proxy allows 26 MB requests to cover the backend's 25 MB upload limit.

## 5. Production readiness and go-live checks

Before announcing launch:

- Check `https://houseofmidhuna.com/api/health`; expect `env: production` and `payments_mode: unavailable` while Razorpay remains deferred. Verify checkout displays COD only for ready-to-ship products and blocks pre-orders. `storage_mode` should be `s3_r2` before enabling production media uploads.
- Add R2/S3 credentials to the protected backend environment file, restart the backend, upload an image using the admin UI, and verify its public URL loads. Never use the local-disk fallback as the only copy of production media.
- Test a COD order with a ready-to-ship product and confirm it is recorded as cash due on delivery. Do not attempt prepaid or pre-order checkout while Razorpay is disabled.
- Review catalog, prices, inventory, policies, shipping charges, notification sender, admin access, and all checkout copy. Test admin/customer account flows and `/api/health` through both loopback and the public hostname.
- Configure automated PostgreSQL backups and perform a restore test, plus monitoring/uptime alerts, OS security updates, and log review. `journalctl -u hom-backend -u hom-frontend` shows service logs.

Run automated checks before each release:

```sh
cd /var/www/houseofmidhuna/backend
.venv/bin/ruff check app tests run.py
.venv/bin/pytest -v
cd /var/www/houseofmidhuna/frontend
npm run lint && npm run typecheck && npm run test
```

For an update, preserve the current working commit, fetch/checkout the intended revision, install changed dependencies, apply migrations with `sudo systemctl start hom-migrate.service`, rebuild the frontend, then restart services. Do not downgrade application code across a non-backward-compatible migration; take a database backup before schema changes and keep a rollback commit ready.

## Later: enable Razorpay in a separate release

When ready to resume payment integration, complete Razorpay KYC and controlled tests first. Then set `RAZORPAY_ENABLED=true` in the protected backend environment and `NEXT_PUBLIC_RAZORPAY_ENABLED=true` in the frontend production environment, provide the live key ID, key secret, and webhook secret, rebuild the frontend, restart the backend, and verify the live order/signature/webhook flow before accepting prepaid orders. Never set only one feature flag: the backend flag remains the security boundary, while the frontend flag controls what shoppers see.

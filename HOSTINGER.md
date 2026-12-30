# House of Midhuna · Hostinger VPS

The live storefront stays on GitHub Pages until you switch DNS. This release is on the separate `hostinger-commerce` branch. Use these instructions for the VPS. The older demo setup, Pages draft editor and Render instructions do not configure this release.

## 1. Prepare the VPS

Use an Ubuntu VPS with Docker Engine, BuildKit, the Docker Compose v2 plugin, Git and OpenSSL. Allow inbound TCP 80 and 443, restrict SSH to trusted administrators and keep PostgreSQL private. Allow enough disk and RAM for the Next.js build. Keep the deployment folder private.

Download the deployment archive and unpack it on the server, or use a Git version that supports SHA-256 repositories.

```sh
git clone --single-branch --branch hostinger-commerce https://github.com/sahas-kamsani/house_of_miduna_website.git midhuna
cd midhuna
sh deploy/setup.sh
```

If using the archive, enter its extracted directory and run `sh deploy/setup.sh`. The script creates a mode-600 `.env` once. Keep it private, including the database password and owner enrollment code. Never commit it, paste it into chat or run the production store with example secrets. Back it up separately in a password manager.

## 2. Test without moving the live site

Use a staging hostname you control. For example, create A records for `staging` and `www.staging` pointing to the VPS. Leave the apex, www and all email records alone. Set these lines in `.env` before starting. Caddy automatically requests TLS for the two names. A staging site is publicly reachable, so use test data, restrict access where possible and use separate staging credentials.

```ini
SITE_ADDRESS=https://staging.houseofmidhuna.com
WWW_ADDRESS=https://www.staging.houseofmidhuna.com
```

Confirm the Google OAuth Web client ID in `.env`. The initial public client ID came from the existing storefront. In Google Cloud add the exact staging and production HTTPS origins under **Authorized JavaScript origins**. Enable external customers on the Google consent screen when ready. The owner must have a Google Account registered with **varshitha@houseofmidhuna.com**. A Hostinger mailbox alone does not enable Google sign-in. Enable two-step verification on the Google account.

```sh
docker compose config --quiet
docker compose build api web
docker compose up -d --no-build
docker compose ps -a
docker compose logs --tail=60 migrate api proxy
curl -fsS https://staging.houseofmidhuna.com/api/health
```

The migration service should exit with code 0. The API, website, database, reservation worker and proxy should remain running. Only the proxy publishes ports. The production database starts without demo accounts or orders. The initial six products come from the published catalogue. Future restarts preserve edits and inventory.

## 3. Enroll the owner and prepare stock

Visit `/admin`, select sign in and choose the verified owner Google account. On the first attempt the server prompts for the private code. Read `OWNER_ENROLLMENT_CODE` in the server's `.env`, enter it on the HTTPS account page and choose Google again. Only that email and its bound Google identity can administer the store. A password, email link or other Google address cannot grant admin rights.

After confirming the dashboard opens, clear the value of `OWNER_ENROLLMENT_CODE` in `.env` and run `docker compose up -d --no-build` again. Keep the database. Every fresh database needs its own initial enrollment. Admin sessions last one hour.

- In **Products** check prices, photos, sizes, colors, pre-order dates and active status. In **Inventory** enter physical counts for each size. Opening stock is zero to avoid overselling. Pre-orders accept orders independently of stock.
- In **Banners & Site CMS** review the shipping threshold, COD fee, order prefix and support information. Defaults are ₹3,999 free shipping and ₹49 COD fee. Review PIN zone charges in `backend/app/services/shipping.py`. Zone rates are estimates. Confirm serviceability manually before dispatch.
- Replace the short starting policy texts in **Legal Policies CMS** with approved shipping, privacy, terms and return policies. Review taxes and invoice information before accepting real orders.
- In **Customers** inspect history, edit private notes and suspend or reactivate accounts. Suspension revokes sessions. Use **Orders** to update status, payment and courier details. Record tracking numbers and links after booking shipments. Courier booking and scanning are manual.

## 4. Connect providers and verify

Set server credentials only in `.env`. After changing them run `docker compose up -d --no-build`. Rebuild the web image with `docker compose build web` before restarting if the Google client ID changes.

| Feature | Configuration |
| --- | --- |
| Customer email and sign-in links | Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD and SMTP_FROM. Use authenticated STARTTLS on port 587. Confirm delivery and inspect failures. Without SMTP the store logs notifications and disables email sign-in links. |
| Razorpay | Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET together. Configure automatic capture in INR. Subscribe to payment.captured and order.paid at the active hostname under `/api/webhooks/razorpay`. Test in Razorpay test mode before switching all credentials and webhook settings to live. |
| Shiprocket | Set SHIPROCKET_EMAIL, SHIPROCKET_PASSWORD and PICKUP_PINCODE for rate checks. Without a live quote the store uses zone rates. Verify the pickup PIN before enabling. |

Without Razorpay only eligible ready stock can use cash on delivery. Online pre-orders require full payment. Customers can also enquire via WhatsApp. Unpaid online reservations expire after 30 minutes, checked every two minutes. Check late payments against Razorpay before fulfilling or refunding. Cancelling an order and refunding a payment are separate actions.

Test registration, sign-in, add to bag, checkout, stock deduction, customer tracking, dispatch, cancellation and restocking. Test with a second customer who cannot access another customer's order or the CRM. Check mobile and desktop. Verify real provider callbacks, emails and refunds in a test environment.

## 5. Switch only when ready

Use a clean production database to avoid importing staging customers or test sales. For separate environments give each its own deployment directory, private `.env` and Compose project name. Run one public proxy on the VPS at a time. For example, stop staging with `docker compose down` and set `COMPOSE_PROJECT_NAME=midhuna_live` in the production `.env`. Never use `down -v` on a store with data.

Set SITE_ADDRESS to https://houseofmidhuna.com and WWW_ADDRESS to https://www.houseofmidhuna.com. Run setup and build as above using production credentials. If staging and production share a machine, build the matching web image before starting each. Back up the current DNS zone. Schedule cutover only when prepared to enroll the production owner and enter stock.

1. Start the production stack. Change only the apex web A records to the VPS IPv4 address and point www to the apex. Remove obsolete web AAAA records if the VPS has no matching IPv6. Preserve MX, SPF, DKIM, DMARC and other email records.
2. Check Caddy logs for certificates. Verify both HTTPS addresses, the www redirect, `/api/health`, `/account`, `/admin` and `/track-order`. Complete production enrollment, stock and policy checks. Confirm the live webhook endpoint.
3. Keep GitHub Pages configured during transition. For rollback restore the previous apex A records and www CNAME from the DNS export. Preserve the VPS database and reconcile any orders received during the switch.

## 6. Backups and updates

Run `sh deploy/backup.sh` daily and before releases. It saves a PostgreSQL custom dump, uploaded media and checksums under `backups/`. Copy encrypted backups off the VPS, restrict access and test restores. Keep a separate copy of `.env`. Never publish backups or customer data.

To rehearse a restore, start only `db` under an isolated Compose project with a fresh volume and matching database credentials. Verify the checksums in the backup directory, then from the deployment folder run the following against that empty project.

```sh
docker compose up -d --wait db
docker compose exec -T db pg_restore --exit-on-error --no-owner -U midhuna -d midhuna < /private/backup/store.dump
docker compose run --rm --no-deps -T api tar -xzf - -C /store/backend/instance < /private/backup/uploads.tar.gz
```

Validate restored order counts and photos before switching traffic. For updates, back up, fetch the reviewed revision, build api and web, run `docker compose up -d --no-build` and check the migration logs and health endpoint again.

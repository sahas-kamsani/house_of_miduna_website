#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if [ -e .env ]; then echo 'Existing .env preserved.'; exit 0; fi
umask 077
set -C
cat > .env <<CONFIG
SITE_ADDRESS=https://houseofmidhuna.com
WWW_ADDRESS=https://www.houseofmidhuna.com
SECRET_KEY=$(openssl rand -hex 32)
JWT_SECRET=$(openssl rand -hex 32)
JWT_EXP_HOURS=24
POSTGRES_PASSWORD=$(openssl rand -hex 24)
OWNER_ENROLLMENT_CODE=$(openssl rand -hex 24)
GOOGLE_CLIENT_ID=577380191299-oldms5vmkh3s2jdqj62u67cfl3uumh37.apps.googleusercontent.com
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=varshitha@houseofmidhuna.com
SMTP_PASSWORD=
SMTP_FROM=House of Midhuna <varshitha@houseofmidhuna.com>
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
SHIPROCKET_EMAIL=
SHIPROCKET_PASSWORD=
CONFIG
echo 'Created private .env. Confirm your Google Web client ID and provider settings before launch.'

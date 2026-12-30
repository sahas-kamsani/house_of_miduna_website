# Testing, Linting & CI Quality Gates

Every push and pull request targeting `main` automatically runs [`.github/workflows/ci.yml`](../.github/workflows/ci.yml).

---

## CI Pipeline Jobs

1. **`Backend (ruff + pytest)`**
   - `ruff check app tests run.py` — static analysis, unused imports, bugbear checks, formatting hygiene
   - `pytest -v` — end-to-end Flask API & service tests against an isolated temporary SQLite database:
     - `test_auth.py`: health check, registration, duplicate guard, RBAC (`401`/`403`/`200`), 5-attempt brute-force lockout (`429`), Google Sign-In unconfigured guard, strong admin password policy
     - `test_inventory.py`: SKU snapshot, low-stock alerts, stock adjustments & negative-stock protection, immutable `StockMovement` ledger, variant-ID-preserving product updates, inventory CSV export
     - `test_orders_notifications.py`: sequential Order ID generation, Razorpay simulation + **payment idempotency**, client `paid_amount` tampering protection, PII masking on public order tracking, cancel auth check + **automatic stock restoration**, variant-aware WhatsApp order stock deduction, custom customer notifications, refund with restock, pre-order 50% advance + balance link
     - `test_admin_cms.py`: category CRUD & delete guard, CMS settings affecting live shipping/COD/low-stock threshold, upload path traversal protection, security status & orders CSV export

2. **`Frontend (ESLint + tsc + Vitest + Next build)`**
   - `npm run lint` — ESLint (`next/core-web-vitals` + `@typescript-eslint`)
   - `npm run typecheck` — strict TypeScript check (`tsc --noEmit`)
   - `npm run test` — Vitest unit tests (`src/lib/__tests__/format.test.ts`)
   - `npm run build` — full Next.js production build verification

---

## Running Locally

### Backend
```bash
cd backend
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/ruff check app tests run.py
.venv/bin/pytest -v
```

### Frontend
```bash
export PATH="/opt/homebrew/bin:$PATH"
cd frontend
npm run lint
npm run typecheck
npm run test
npm run build
```

---

## Pre-Launch Production Checklist
- [ ] Configure strong `SECRET_KEY` and `JWT_SECRET` in production env vars
- [ ] Rotate default admin password from **Admin → Security**
- [ ] Connect managed PostgreSQL (`DATABASE_URL`) with daily automated backups
- [ ] Add live `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` & verify webhook settlement
- [ ] Add live `SHIPROCKET_EMAIL` / `SHIPROCKET_PASSWORD`
- [ ] Add `SMTP_HOST` / `SMTP_USER` / `SMTP_PASSWORD` for live customer email delivery
- [ ] Review all 5 legal policies inside **Admin → Legal Policies CMS**
- [ ] Verify GitHub Actions CI passes green on `main`

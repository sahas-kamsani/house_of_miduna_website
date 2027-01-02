# House of Midhuna — Production Release Notes (Jan 2027)

## Summary of Fixes & New Features

1. **Single Editorial Hero Banner (CMS-Driven)**
   - Replaced the hardcoded 3-image homepage carousel in `frontend/src/app/page.tsx` with a **single hero banner image** driven by `site_content.hero_image`.
   - Fixed PostgreSQL JSON persistence in `backend/app/services/content.py` using `flag_modified(row, "value_json")` so banner updates saved in `/admin → Banners & Site CMS` always persist and render immediately.

2. **Estimated Delivery Updated to 7–10 Days**
   - Updated defaults across backend (`models.py`, `content.py`, `catalog.py`, `orders.py`, `admin.py`, `shipping.py`, `seed.py`) and frontend (`product/[slug]/page.tsx`, `shop/page.tsx`, `cart/page.tsx`, `support/page.tsx`, `Footer.tsx`, `CartDrawer.tsx`).

3. **Real-Time Out-of-Stock Size Reflection**
   - Size selector buttons on `/product/[slug]` now check live variant stock for the selected `(color, size)`.
   - Sizes with `stock_qty === 0` (for non-preorder items) render as crossed-out / dashed with an **Out** indicator and show `"Not available"` when selected; *Add to Cart* and *Buy Now* are disabled automatically.

4. **Size Chart Removed**
   - Removed the Size Chart button and modal from the product detail page (`frontend/src/app/product/[slug]/page.tsx`).

5. **Per-Product Color-Specific Images & Color Isolation**
   - Added `color` tagging support on `product.media` entries and exposed `color_images` in `Product.to_dict()`.
   - Selecting a color on `/product/[slug]` automatically switches the gallery image and cart thumbnail to that color's assigned photo.
   - Deep-cloned product `variants` and `media` on Admin **Edit** and reset the variant color picker to the edited product's own first color, fixing cross-product color bleeding.
   - Added inline editable **Colour Name**, **Colour Hex**, and per-image **Colour dropdown** inside the Admin Product Modal.

6. **Instagram Reels URL Support Fixed**
   - Extended `parse_instagram_url()` in `backend/app/services/instagram.py` to support mobile share links (`/share/reel/...`, `/share/p/...`), `instagr.am`, `m.instagram.com`, profile-prefixed URLs, and query parameters (`?igsh=...`).
   - Added `PUT /api/admin/instagram/<id>` for editing saved reels.

7. **Admin User Creation, RBAC Roles & Visitor Tracking**
   - Added `VisitorSession` model (`visitor_sessions` table, Alembic migration `a1b2c3d4e5f6_add_visitor_sessions_table.py`).
   - `POST /api/analytics/event` now upserts rich visitor session data (device, browser, OS, IP, referrer, source, landing/last path, page views, linked authenticated user).
   - Added Admin endpoints:
     - `GET /api/admin/users` — list all users (`customer`, `staff`, `admin`, `super_admin`) with order count and total spend
     - `POST /api/admin/users` — create a new user and assign role
     - `PUT /api/admin/users/<id>` — edit user details, role, active status, or password
     - `DELETE /api/admin/users/<id>` — safely delete user (detaching orders/analytics/visitor history, preventing self-deletion)
     - `GET /api/admin/visitors` — view tracked anonymous & logged-in website visitors with summary KPIs
     - `DELETE /api/admin/orders/<order_number>` — delete test/cancelled orders
   - Upgraded `/admin → Users, Roles & Visitors` with **+ Create User** modal, **Edit / Delete** actions, and the **Website Visitors** view.

8. **Dummy Data Cleanup**
   - Removed seeded demo orders (`HOM-2026-1001..1006`), demo customer accounts (`ananya@example.com`, `priya.sharma@example.com`), demo analytics events, carts, reviews, enquiries, and notifications while preserving real accounts, products, categories, and orders.
   - Live Neon DB cleanup can be executed using the exact same script with `DATABASE_URL` pointing to Neon PostgreSQL (never commit credentials).

## Database Migration
- Run `flask --app run:app db upgrade` to apply idempotent migration `a1b2c3d4e5f6` (creates `visitor_sessions` if not already present).

## 7. Transactional Email (Resend HTTP API) & Diagnostics (`2027-01-02`)
- **Password Reset Flow:** Added `POST /api/auth/forgot-password` & `POST /api/auth/reset-password` with 20-minute expiring tokens, `/reset-password` page, and inline **Forgot password?** form on `/account`.
- **Resend HTTP API (`f8a251d`):** Because Render's free tier blocks outbound SMTP ports (`465`/`587` — `OSError: [Errno 101] Network is unreachable`), `backend/app/services/notifications.py` now sends via Resend (`https://api.resend.com/emails` over HTTPS `443`) whenever `RESEND_API_KEY` is configured, keeping SMTP (`465` SSL / `587` STARTTLS) as fallback.
- **Email Logging & Health (`e41e154`):** Emits `WARNING`/`ERROR`-level logs for sent, missing-config, no-active-account, and delivery failure states so they are always visible under Gunicorn on Render. Added `email_mode` (`"resend"` | `"smtp_configured"` | `"logged_only"`) and `smtp_port` to `GET /api/health` (no secrets exposed).

## 8. Instagram Reels, Caching, Performance & Delhivery Tracking (`2027-01-02`)
- **Homepage Instagram Reels (`f321299`):** Added `InstagramReelsSection.tsx` on `/` (`/#reels`) powered by `GET /api/instagram/feed` with loading spinners (`PageLoader`). Removed hardcoded dummy preview fallback so only real Graph API / admin-saved Reels render.
- **Admin Reel & Handle Editing (`ab62976`, `7047e59`):**
  - `PUT /api/admin/instagram/<id>` now validates & updates Reel/Post URLs (`shortcode`, `media_type`, `permalink`, `embed_url`) with duplicate protection, plus `caption`.
  - Added inline **Edit** (pencil) button for each saved Reel and an inline **Instagram Handle** editor in `/admin → Instagram Reels` (saves to Site CMS `instagram_handle`).
  - Synced the CMS Instagram handle across `/api/instagram/feed`, `/api/storefront/config`, homepage Reels & Our Story, `/support`, and `/admin`.
- **API Caching Fix (`f321299`):** Enforced `Cache-Control: no-store, no-cache, must-revalidate, max-age=0` on all `/api/*` JSON responses (except `/api/uploads/`) in Flask `after_request`, Next.js `headers()`, and `apiFetch`.
- **Storefront UX (`c8edde2`, `edd1f2c`):**
  - Sorted **Sarees** first on `/shop` (`All` + `Newest` view), matching the homepage collection order.
  - Redirected users to `/` immediately after Sign In, Register, Google Sign-In, or Magic Link sign-in.
  - Fixed **BUY NOW** on `/product/[slug]` to use standalone direct checkout (`/checkout?mode=buy_now` via `sessionStorage` `hom_buy_now`) without adding/duplicating items in the shopping bag.
- **N+1 Query Performance Fix (`76a006f`):** Added SQLAlchemy `joinedload`/`selectinload` eager loading on catalog endpoints and reused loaded products for unfiltered facets — reducing live `GET /api/products` from **6.87s → 1.45s (4.7× faster)** and `GET /api/categories` from **1.33s → 1.11s**.
- **Delhivery Live Tracking & Serviceability (`b283ffb`):**
  - Added `DELHIVERY_API_TOKEN` & `DELHIVERY_ENV` (`production` | `staging`) in `backend/app/config.py`.
  - Integrated Delhivery tracking (`/api/v1/packages/json/`) and PIN-code serviceability (`/c/api/pin-codes/json/`) in `backend/app/services/shipping.py`.
  - Attached live courier scan history on `GET /api/orders/track` and rendered a **Live Delhivery Tracking** card on `/track-order`.
  - Auto-filled `tracking_url` when admins save an AWB, added `POST /api/admin/orders/<id>/sync-tracking`, and exposed `shipping_mode: "delhivery_live"` on `GET /api/health` (verified live on Hyderabad `500001`, Delhi `110001`, and Bangalore `560001`).

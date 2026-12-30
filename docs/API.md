# House of Midhuna — REST API Reference

Base URL (local): `http://127.0.0.1:5001/api` (proxied from `http://localhost:3000/api` by Next.js).

Auth header for protected routes: `Authorization: Bearer <JWT>`.

---

## Health & Public Storefront

| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Health check, active payment/shipping mode |
| `GET` | `/categories` | Public | Active category tree with subcategories |
| `GET` | `/products` | Public | Search, filter (`category`, `search`, `preorder`, `bestseller`, `new_arrival`, `sort`) |
| `GET` | `/products/<slug>` | Public | Full product details, variants, reviews, related items & WhatsApp order URL |
| `GET` | `/content` | Public | Live CMS banners, marquee, contact & store settings |
| `GET` | `/instagram/feed` | Public | Combined Instagram Graph API + admin-saved Reels |
| `GET` | `/faqs` | Public | Active FAQs |
| `GET` | `/policies` / `/policies/<slug>` | Public | Legal & shipping policy pages |
| `POST` | `/support/enquiries` | Public | Contact / styling consultation form |
| `POST` | `/whatsapp/lead` | Public | Log WhatsApp enquiry click for OMS |
| `POST` | `/analytics/event` | Public | First-party event tracking (`page_view`, `product_view`, `add_to_cart`, etc.) |

## Authentication & Customer Account

| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Public | Create customer account |
| `POST` | `/auth/login` | Public | Email/phone + password login (5-fail/15m lockout) |
| `POST` | `/auth/google` | Public | Verify Google Identity Services ID token |
| `POST` | `/auth/magic-link/request` | Public | Send passwordless login link |
| `POST` | `/auth/magic-link/verify` | Public | Exchange magic token for JWT |
| `POST` | `/auth/change-password` | User | Change password (strong policy enforced for admin) |
| `GET` / `PUT` | `/auth/me` | User | Profile, saved addresses, orders & wishlist IDs |
| `GET` / `POST` / `DELETE` | `/auth/addresses` | User | Manage saved delivery addresses |

## Cart, Shipping, Orders & Tracking

| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/shipping/pincode/<pincode>` | Public | Serviceability, zone, ETA, shipping charge & COD fee |
| `POST` | `/orders/quote` | Public | Server-side totals, coupon discount, shipping & pre-order split |
| `POST` | `/orders` | Optional | Create Website order, generate sequential Order ID, deduct stock on COD |
| `POST` | `/orders/<order_number>/verify-payment` | Public | HMAC verification, idempotent settlement, stock deduction & Email/WA notification |
| `GET` | `/orders/track?order_number=...&contact=...` | Optional | Order status & timeline (PII masked unless verified) |
| `POST` | `/orders/<order_number>/cancel` | Optional* | Requires matching `contact` or owner/admin JWT; auto-restocks deducted items |

## Admin Operations (`role = "admin"` required)

| Method | Path | Purpose |
| :--- | :--- | :--- |
| `GET` | `/admin/overview` | Revenue KPIs, conversion rate, traffic sources, abandoned carts, low-stock alerts |
| `GET` / `POST` / `PUT` / `DELETE` | `/admin/products` | Product CRUD with safe variant upserts & stock audit logging |
| `GET` / `POST` / `PUT` / `DELETE` | `/admin/categories` | Category & subcategory CRUD with product-delete protection |
| `GET` | `/admin/inventory` | SKU-level inventory matrix (`?status=low_stock\|out_of_stock\|in_stock\|preorder&q=`) |
| `POST` | `/admin/inventory/adjust` | Adjust `delta` or `set_qty` with reason & note → `StockMovement` |
| `GET` | `/admin/inventory/movements` | Immutable inventory audit ledger |
| `GET` | `/admin/orders` | Unified Website + WhatsApp + Pre-Order list with `whatsapp_update_url` |
| `POST` | `/admin/orders/whatsapp` | Variant-aware WA order entry (checks & deducts stock + Order ID + Email/WA link) |
| `PUT` | `/admin/orders/<id>` | Update status/AWB/courier/restock-on-cancel + auto-notify customer |
| `POST` | `/admin/orders/<id>/notify` | Send Email update & generate WhatsApp deep-link with custom message |
| `GET` | `/admin/orders/<id>/notifications` | Per-order notification history |
| `POST` | `/admin/orders/<id>/balance-link` | Generate Razorpay balance payment link for pre-orders |
| `POST` | `/admin/orders/<id>/refund` | Full/partial refund with optional `restock: true` |
| `GET` / `POST` / `PUT` / `DELETE` | `/admin/coupons` | Discount coupon management |
| `GET` / `PUT` | `/admin/content` (+ `POST /reset`) | Full Banners, Store Settings & CMS editor |
| `GET` / `POST` / `DELETE` | `/uploads` (+ `GET /uploads/list`) | Media asset upload, browse & delete |
| `GET` | `/admin/export/orders.csv` | Orders CSV export |
| `GET` | `/admin/export/inventory.csv` | Inventory CSV export |
| `GET` | `/admin/backup/db` | Download SQLite snapshot backup |
| `GET` | `/admin/security/status` | Live integration & security posture report |

# House of Midhuna — System Architecture & Technical Design

> **Tagline:** *"Dress Your Confidence."*
> **Scope:** Full-stack Indian women's fashion e-commerce platform supporting Website + WhatsApp unified order management, pre-orders with advance payments, SKU-level inventory with immutable audit ledger, multi-channel customer updates, full Admin CMS customization, automated CI linting/testing, and production deployment readiness.

---

## 1. High-Level System Architecture

```mermaid
flowchart LR
  subgraph Clients["Customers & Store Team"]
    WEB["Browser / Mobile\n(Next.js 15 Storefront)"]
    ADMIN["Super Admin\n(/admin Console)"]
    WA["WhatsApp Chat\n(wa.me / api.whatsapp.com)"]
  end

  subgraph Frontend["Frontend Tier (Vercel / Node 22)"]
    NEXT["Next.js 15 App Router\nTypeScript · Tailwind v4 · Recharts"]
    PROXY["/api/* Rewrite Proxy"]
  end

  subgraph Backend["Backend Tier (Render / Gunicorn / Flask 3.1)"]
    API["REST API Blueprints\nauth · catalog · cart · orders\nsupport · analytics · uploads · admin"]
    SVC["Domain Services\ninventory · order_utils · payments\nshipping · notifications · content · instagram"]
  end

  subgraph Data["Persistence Layer"]
    DB["PostgreSQL (Prod)\nSQLite (Local Dev)"]
    MEDIA["Uploads Storage\n(Disk / S3-compatible)"]
  end

  subgraph External["External Integrations (with safe dev fallbacks)"]
    RZP["Razorpay\n(UPI / Cards / NetBanking / Refunds)"]
    SR["Shiprocket\n(PIN Serviceability / Courier / AWB)"]
    SMTP["SMTP Mailer\n(Order Updates / Magic Links)"]
    GOOGLE["Google OAuth\n(Identity Services)"]
    IG["Instagram Graph API\n(@wardrobewins_3107)"]
  end

  WEB --> NEXT
  ADMIN --> NEXT
  WEB -. "Pre-filled deep link" .-> WA
  NEXT --> PROXY --> API
  API --> SVC
  SVC --> DB
  SVC --> MEDIA
  SVC --> RZP
  SVC --> SR
  SVC --> SMTP
  SVC --> GOOGLE
  SVC --> IG
```

---

## 2. Repository Layout

```text
hom_website/
├── backend/                   # Python 3.13 + Flask 3.1 + SQLAlchemy REST API
│   ├── app/
│   │   ├── __init__.py        # App factory, CORS, security headers, additive SQLite migrations
│   │   ├── config.py          # Environment-driven configuration
│   │   ├── auth_utils.py      # Werkzeug hashing, JWT issuing, RBAC decorators
│   │   ├── models.py          # 19 relational SQLAlchemy models + PII masking
│   │   ├── seed.py            # Zero-config demo catalog, orders, FAQs, policies, analytics
│   │   ├── routes/            # HTTP blueprints (auth, catalog, cart_wishlist, orders, support, analytics, uploads, admin)
│   │   └── services/          # Domain logic (inventory, order_utils, payments, shipping, notifications, content, instagram, whatsapp)
│   ├── tests/                 # Automated pytest suite (auth, inventory, orders/notifications, admin/CMS)
│   ├── pyproject.toml         # pytest & ruff lint configuration
│   ├── requirements.txt       # Runtime dependencies
│   └── requirements-dev.txt   # Runtime + pytest & ruff
├── frontend/                  # Next.js 15 App Router + TypeScript + Tailwind CSS v4
│   ├── src/app/               # Storefront, checkout, track-order, account, policies, /admin
│   ├── src/components/        # Header, Footer, CartDrawer, ProductCard, FloatingWhatsApp, PageTracker
│   ├── src/lib/               # API client, React context, types, formatters + Vitest unit tests
│   ├── eslint.config.mjs      # ESLint flat config (next/core-web-vitals + TypeScript)
│   └── vitest.config.ts       # Vitest unit test configuration
├── pages-site/                # Static interactive storefront preview deployed to GitHub Pages
├── docs/                      # Architecture, API reference, Testing & CI documentation
├── .github/workflows/
│   ├── ci.yml                 # Lint + typecheck + test + build gate on every push/PR to main
│   └── pages.yml              # GitHub Pages deployment for pages-site preview
├── render.yaml                # One-click Render Blueprint for Flask + PostgreSQL
├── DEPLOYMENT.md              # Hosting, domain & go-live checklist
└── start.sh                   # Starts Flask (:5001) + Next.js (:3000) locally
```

---

## 3. Core Data Model (ERD)

```mermaid
erDiagram
  USER ||--o{ ADDRESS : has
  USER ||--o{ ORDER : places
  USER ||--o{ WISHLIST_ITEM : saves
  CATEGORY ||--o{ CATEGORY : subcategories
  CATEGORY ||--o{ PRODUCT : contains
  PRODUCT ||--o{ PRODUCT_VARIANT : "sizes & colours"
  PRODUCT ||--o{ REVIEW : receives
  PRODUCT_VARIANT ||--o{ STOCK_MOVEMENT : "audit trail"
  ORDER ||--|{ ORDER_ITEM : includes
  ORDER ||--o{ STOCK_MOVEMENT : triggers
  ORDER ||--o{ NOTIFICATION_LOG : sends
  ORDER_SEQUENCE ||--|| ORDER : "generates sequential ID"
  SITE_SETTING ||--o{ PRODUCT : "global thresholds & CMS"
```

### Key Architectural Guarantees
- **Atomic Sequential Order IDs (`OrderSequence`):** Every order receives a collision-free, human-readable identifier (`{PREFIX}-{YEAR}-{6_DIGIT_SEQ}`, e.g., `HOM-2026-001007`). The prefix is customizable from **Admin → Banners & Site CMS**.
- **Immutable Inventory Ledger (`StockMovement`):** Every stock change—whether from Website checkout, COD order, WhatsApp order, manual admin adjustment, restock, cancellation, or refund—writes a `StockMovement` row recording `qty_before`, `qty_after`, `delta`, `reason`, `order_number`, and `actor_email`.
- **Safe Variant Upserts:** Editing a product (`PUT /api/admin/products/<id>`) updates variants in place by `id` or `(size, color)` and marks removed variants `is_active = False` instead of deleting rows, preserving historical `OrderItem` and `StockMovement` foreign keys.
- **Idempotent Payments & Stock Deduction:** `Order.inventory_deducted` and `Order.inventory_restored` flags prevent double-deduction on retried webhooks/verifications and prevent double-restocking on repeated cancellations/refunds.
- **Server-Authoritative Pricing & Amounts:** Payment verification computes the expected installment server-side rather than trusting client-submitted `paid_amount`.

---

## 4. End-to-End Order, Inventory & Notification Flow

```mermaid
sequenceDiagram
  autonumber
  participant C as Customer
  participant FE as Next.js Checkout
  participant API as Flask Orders API
  participant INV as Inventory Service
  participant PAY as Razorpay Adapter
  participant NOTIF as Email + WhatsApp Builder

  C->>FE: Submit address, items & payment method
  FE->>API: POST /api/orders
  API->>API: Validate PIN, stock, coupon & totals
  API->>API: Generate sequential Order ID (OrderSequence)
  alt Cash on Delivery (COD)
    API->>INV: deduct_order_inventory() + StockMovement
    API->>NOTIF: Send Email + build WhatsApp update link
    API-->>FE: 201 Confirmed Order + WhatsApp URL
  else Online Payment (UPI / Card / NetBanking / Pre-Order Advance)
    API->>PAY: Create Razorpay Order
    API-->>FE: 201 pending_payment + payment payload
    FE->>PAY: Customer completes payment
    FE->>API: POST /api/orders/{order_number}/verify-payment
    API->>PAY: Verify HMAC-SHA256 signature
    API->>API: Server-authoritative credit (idempotent)
    API->>INV: deduct_order_inventory() + StockMovement
    API->>NOTIF: Send Email + build WhatsApp update link
    API-->>FE: 200 Confirmed Order + WhatsApp URL
  end
```

---

## 5. Order Lifecycle State Machine

```mermaid
stateDiagram-v2
  [*] --> pending_payment : Online Checkout
  [*] --> confirmed : COD / WhatsApp Ready-to-Ship
  [*] --> preorder_waiting : Pre-Order (50% Advance / Full)
  pending_payment --> confirmed : Payment Verified
  pending_payment --> preorder_waiting : Pre-Order Payment Verified
  pending_payment --> cancelled : Customer / Admin Cancel
  preorder_waiting --> processing : Production Complete
  confirmed --> processing : Quality Check & Packing
  processing --> dispatched : Courier Assigned + AWB Added
  dispatched --> delivered : Courier Delivered
  confirmed --> cancelled : Cancel (+ Auto Restock)
  preorder_waiting --> cancelled : Cancel (+ Optional Restock)
  processing --> cancelled : Cancel (+ Optional Restock)
  confirmed --> refunded : Admin Refund (+ Optional Restock)
  delivered --> refunded : Return Refund (+ Optional Restock)
```

Every transition automatically appends to `Order.status_history_json`, sends an Email notification (when SMTP is configured, otherwise safely recorded in `NotificationLog`), and generates a pre-filled WhatsApp update link for one-click dispatch from the Admin Console.

---

## 6. Security Controls

| Control | Implementation |
| :--- | :--- |
| **Password Storage** | Salted `Werkzeug` PBKDF2/scrypt hashing (`generate_password_hash`) |
| **Admin Password Policy** | 10+ characters with upper, lower, digit & special symbol |
| **Brute-Force Protection** | 5 consecutive failed logins → 15-minute `429` lockout per IP + account |
| **Authentication & RBAC** | Signed HS256 JWT tokens + `@auth_required` & `@admin_required` decorators |
| **PII Masking** | `GET /api/orders/track` masks email, phone & street address unless verified via contact or owner/admin auth |
| **Cancellation Auth** | `POST /api/orders/<id>/cancel` requires owner/admin JWT or matching email/phone |
| **Upload Hardening** | Strict extension allowlist (`png/jpg/webp/gif/svg/mp4/webm/mov`), `secure_filename`, UUID prefix, path traversal prevention (`_safe_join_upload`) |
| **Security Headers** | `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin` |
| **Payment Integrity** | HMAC-SHA256 Razorpay signature verification + idempotent settlement + server-authoritative amount calculation |
| **Secrets Hygiene** | `.env` / `.env.local` gitignored; all credentials injected via environment variables |

---

## 7. Admin Customisation Matrix

Super Admins can customize **every business-critical aspect** directly from `/admin` without code deployments:
- **Banners & Site CMS:** Top announcement bar, scrolling marquee items, hero headline/sub/CTA/metrics, bottom CTA, contact info, WhatsApp number, SEO title & meta description.
- **Store & Operations Settings:** Sequential Order ID prefix (`HOM`), free shipping threshold (`₹3,999`), COD handling fee (`₹49`), default low-stock alert qty (`3`), GST %, dispatch city, support hours, packing slip address.
- **Assets & Media Library:** Upload images/videos and swap logo, hero visual, category cards, lookbook panels, and YouTube thumbnails.
- **Catalog & Categories:** Unlimited top-level categories & subcategories (create/edit/delete-guard), products with `XS`–`3XL`/`Free Size`/custom sizes, colours, price overrides, size charts, pre-order dispatch dates & advance %.
- **Inventory Console:** Real-time SKU matrix, low/out-of-stock filters, inline `-1` / `+5` / `Set` adjustments with audit reasons, immutable Stock Movement Ledger, CSV export.
- **Unified Orders OMS:** Website + WhatsApp + Pre-Order filters, variant-aware WhatsApp order entry, status workflow with AWB tracking, one-click Email & WhatsApp customer updates, notification history, balance payment links, refunds with restock toggle, printable packing slips / invoices, CSV export.
- **Marketing & Legal:** Coupons (`MIDHUNA10`, `FESTIVE500`), Instagram Reels (`@wardrobewins_3107`), customer review moderation, WA lead tracking, 5 editable Legal Policy pages, DB backup download.

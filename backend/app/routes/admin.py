import csv
import io
import os
import re
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from flask import Blueprint, Response, current_app, g, jsonify, request, send_file
from sqlalchemy.orm.attributes import flag_modified
from app.auth_utils import admin_required, hash_password
from app.extensions import db
from app.models import (
    Address,
    AnalyticsEvent,
    Cart,
    CartItem,
    Category,
    Coupon,
    InstagramPost,
    NewsletterSubscriber,
    NotificationLog,
    Order,
    OrderItem,
    PolicyPage,
    Product,
    ProductVariant,
    Review,
    StockMovement,
    SupportEnquiry,
    User,
    VisitorSession,
    WishlistItem,
)
from app.services.inventory import (
    adjust_variant_stock,
    build_inventory_snapshot,
    deduct_order_inventory,
    get_low_stock_threshold,
    restore_order_inventory,
    set_variant_stock,
)
from app.services.notifications import send_notification
from app.services.order_utils import (
    append_order_history,
    build_customer_status_update,
    generate_order_number,
)
from app.services.payments import PaymentServiceError, create_balance_payment_link, initiate_refund

admin_bp = Blueprint("admin", __name__)


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", (value or "").lower()).strip("-")
    return slug or "item"


@admin_bp.get("/overview")
@admin_required
def overview():
    days = request.args.get("days", default=30, type=int)
    days = max(7, min(days, 365))
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(days=days)

    orders_all = Order.query.all()
    valid_orders = [o for o in orders_all if o.status not in ("cancelled", "refunded", "pending_payment")]

    def _to_utc(dt):
        if dt is None:
            return now
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)

    # Sales buckets
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = now - timedelta(days=7)
    month_start = now - timedelta(days=30)

    daily_sales = sum(o.total_amount for o in valid_orders if _to_utc(o.created_at) >= today_start)
    weekly_sales = sum(o.total_amount for o in valid_orders if _to_utc(o.created_at) >= week_start)
    monthly_sales = sum(o.total_amount for o in valid_orders if _to_utc(o.created_at) >= month_start)
    total_revenue = sum(o.total_amount for o in valid_orders)
    website_sales = sum(o.total_amount for o in valid_orders if o.source == "WEBSITE")
    whatsapp_sales = sum(o.total_amount for o in valid_orders if o.source == "WHATSAPP")
    preorder_count = sum(1 for o in valid_orders if o.is_preorder)

    # Analytics events within window
    events = [
        e for e in AnalyticsEvent.query.all() if _to_utc(e.created_at) >= cutoff
    ]
    page_views = [e for e in events if e.event_type == "page_view"]
    today_views = [e for e in page_views if _to_utc(e.created_at) >= today_start]
    daily_visitors = len(today_views)
    unique_visitors_today = len({e.session_id for e in today_views})
    total_unique_visitors = len({e.session_id for e in page_views}) or 1

    add_to_cart_count = sum(1 for e in events if e.event_type == "add_to_cart")
    whatsapp_clicks = sum(1 for e in events if e.event_type == "whatsapp_click")
    purchases_window = sum(1 for e in valid_orders if _to_utc(e.created_at) >= cutoff)
    conversion_rate = round((purchases_window / total_unique_visitors) * 100, 2)

    # Abandoned carts
    abandoned_carts = Cart.query.filter(Cart.status.in_(["active", "abandoned"])).all()
    abandoned_list = []
    for c in abandoned_carts:
        if not c.items:
            continue
        est_value = 0.0
        item_names = []
        for ci in c.items:
            if ci.product:
                est_value += ci.product.base_price * ci.quantity
                item_names.append(f"{ci.product.name} ×{ci.quantity}")
        abandoned_list.append(
            {
                "id": c.id,
                "session_id": c.session_id,
                "email": c.email,
                "phone": c.phone,
                "items": item_names,
                "estimated_value": round(est_value, 2),
                "updated_at": c.updated_at.isoformat() if c.updated_at else None,
            }
        )

    # Most viewed products
    pv_counter = Counter(e.product_id for e in events if e.event_type == "product_view" and e.product_id)
    prod_map = {p.id: p for p in Product.query.all()}
    most_viewed = [
        {
            "product_id": pid,
            "name": prod_map[pid].name,
            "slug": prod_map[pid].slug,
            "category": prod_map[pid].category.name if prod_map[pid].category else "",
            "views": count,
        }
        for pid, count in pv_counter.most_common(6)
        if pid in prod_map
    ]

    # Most popular categories (combine views + order items)
    cat_map = {c.id: c.name for c in Category.query.all()}
    cat_views = Counter(e.category_id for e in events if e.event_type == "category_view" and e.category_id)
    cat_orders = Counter()
    for o in valid_orders:
        for oi in o.items:
            if oi.product_id and oi.product_id in prod_map:
                cat_orders[prod_map[oi.product_id].category_id] += oi.quantity
    popular_categories = []
    for cid in set(list(cat_views.keys()) + list(cat_orders.keys())):
        if cid in cat_map:
            popular_categories.append(
                {
                    "category_id": cid,
                    "name": cat_map[cid],
                    "views": cat_views.get(cid, 0),
                    "units_sold": cat_orders.get(cid, 0),
                }
            )
    popular_categories.sort(key=lambda x: (x["units_sold"] * 3 + x["views"]), reverse=True)

    # Traffic sources
    source_counter = Counter(e.source or "Direct" for e in page_views)
    traffic_sources = [
        {"source": src, "visitors": cnt}
        for src, cnt in source_counter.most_common(6)
    ]

    # 14-day daily sales & visitors trend
    trend_map = defaultdict(lambda: {"date": "", "sales": 0.0, "orders": 0, "visitors": set()})
    for i in range(13, -1, -1):
        d = (now - timedelta(days=i)).strftime("%Y-%m-%d")
        trend_map[d]["date"] = d
    for o in valid_orders:
        d = _to_utc(o.created_at).strftime("%Y-%m-%d")
        if d in trend_map:
            trend_map[d]["sales"] += o.total_amount
            trend_map[d]["orders"] += 1
    for e in page_views:
        d = _to_utc(e.created_at).strftime("%Y-%m-%d")
        if d in trend_map:
            trend_map[d]["visitors"].add(e.session_id)

    sales_trend = [
        {
            "date": trend_map[d]["date"],
            "label": datetime.strptime(d, "%Y-%m-%d").strftime("%d %b"),
            "sales": round(trend_map[d]["sales"], 2),
            "orders": trend_map[d]["orders"],
            "visitors": len(trend_map[d]["visitors"]),
        }
        for d in sorted(trend_map.keys())
    ]

    return jsonify(
        {
            "kpis": {
                "daily_sales": round(daily_sales, 2),
                "weekly_sales": round(weekly_sales, 2),
                "monthly_sales": round(monthly_sales, 2),
                "total_revenue": round(total_revenue, 2),
                "total_orders": len(valid_orders),
                "website_sales": round(website_sales, 2),
                "whatsapp_sales": round(whatsapp_sales, 2),
                "website_orders": sum(1 for o in valid_orders if o.source == "WEBSITE"),
                "whatsapp_orders": sum(1 for o in valid_orders if o.source == "WHATSAPP"),
                "preorder_orders": preorder_count,
                "daily_visitors": daily_visitors,
                "unique_visitors_today": unique_visitors_today,
                "unique_visitors_period": total_unique_visitors,
                "add_to_cart_count": add_to_cart_count,
                "abandoned_cart_count": len(abandoned_list),
                "whatsapp_clicks": whatsapp_clicks,
                "conversion_rate": conversion_rate,
                "total_customers": User.query.filter_by(role="customer").count(),
                "total_products": Product.query.count(),
                "low_stock_variants": ProductVariant.query.filter(
                    ProductVariant.stock_qty <= get_low_stock_threshold()
                ).count(),
                "out_of_stock_variants": ProductVariant.query.filter(
                    ProductVariant.stock_qty <= 0
                ).count(),
                "low_stock_threshold": get_low_stock_threshold(),
            },
            "most_viewed_products": most_viewed,
            "popular_categories": popular_categories,
            "traffic_sources": traffic_sources,
            "abandoned_carts": abandoned_list[:20],
            "sales_trend": sales_trend,
        }
    )


# ---------- PRODUCTS CRUD ----------
@admin_bp.get("/products")
@admin_required
def admin_list_products():
    products = Product.query.order_by(Product.created_at.desc()).all()
    return jsonify({"products": [p.to_dict(include_details=True) for p in products]})


@admin_bp.post("/products")
@admin_required
def admin_create_product():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    if not name:
        return jsonify({"error": "Product name is required."}), 400

    base_slug = _slugify(data.get("slug") or name)
    slug = base_slug
    idx = 2
    while Product.query.filter_by(slug=slug).first():
        slug = f"{base_slug}-{idx}"
        idx += 1

    sku = (data.get("sku") or f"HOM-{slug.upper()[:10]}").strip().upper()
    if Product.query.filter_by(sku=sku).first():
        sku = f"{sku}-{Product.query.count() + 1}"

    cat_id = data.get("category_id")
    if not cat_id or not Category.query.get(cat_id):
        first_cat = Category.query.first()
        cat_id = first_cat.id if first_cat else None
    if not cat_id:
        return jsonify({"error": "Create at least one category first."}), 400

    media = data.get("media") or []
    if not media and data.get("primary_image"):
        media = [{"url": data["primary_image"], "type": "image", "alt": name}]

    product = Product(
        name=name,
        slug=slug,
        sku=sku,
        category_id=cat_id,
        collection_tag=(data.get("collection_tag") or "").strip() or None,
        description=(data.get("description") or "").strip(),
        fabric_details=(data.get("fabric_details") or "").strip() or None,
        care_instructions=(data.get("care_instructions") or "Dry clean recommended.").strip(),
        size_chart_json=data.get("size_chart"),
        base_price=float(data.get("base_price") or 0),
        compare_at_price=float(data["compare_at_price"]) if data.get("compare_at_price") else None,
        delivery_days_min=int(data.get("delivery_days_min") or 7),
        delivery_days_max=int(data.get("delivery_days_max") or 10),
        is_active=bool(data.get("is_active", True)),
        is_new_arrival=bool(data.get("is_new_arrival", False)),
        is_bestseller=bool(data.get("is_bestseller", False)),
        is_featured=bool(data.get("is_featured", False)),
        is_preorder=bool(data.get("is_preorder", False)),
        preorder_dispatch_date=(data.get("preorder_dispatch_date") or "").strip() or None,
        preorder_advance_percent=100,
        show_discount_badge=bool(data.get("show_discount_badge", True)),
        discount_badge_text=(data.get("discount_badge_text") or "").strip()[:60] or None,
        custom_badges_json=[
            str(tag).strip()[:40]
            for tag in (data.get("custom_badges") or [])
            if str(tag).strip()
        ][:6],
        media_json=media,
    )
    db.session.add(product)
    db.session.flush()

    variants = data.get("variants") or []
    if not variants:
        variants = [{"size": "Free Size", "color": "Wine", "color_hex": "#79152a", "stock_qty": 10}]
    for i, v in enumerate(variants):
        db.session.add(
            ProductVariant(
                product_id=product.id,
                size=(v.get("size") or "M").strip(),
                color=(v.get("color") or "Default").strip(),
                color_hex=(v.get("color_hex") or "#79152a").strip(),
                sku=(v.get("sku") or f"{product.sku}-V{i+1}").strip().upper(),
                price_override=float(v["price_override"]) if v.get("price_override") else None,
                stock_qty=int(v.get("stock_qty") if v.get("stock_qty") is not None else 10),
                is_active=bool(v.get("is_active", True)),
            )
        )
    db.session.commit()
    return jsonify({"product": product.to_dict(include_details=True)}), 201


@admin_bp.put("/products/<int:product_id>")
@admin_required
def admin_update_product(product_id: int):
    product = Product.query.get(product_id)
    if not product:
        return jsonify({"error": "Product not found."}), 404
    data = request.get_json(silent=True) or {}

    for field in [
        "name",
        "collection_tag",
        "description",
        "fabric_details",
        "care_instructions",
        "preorder_dispatch_date",
    ]:
        if field in data:
            setattr(product, field, data[field])

    for field in ["category_id", "delivery_days_min", "delivery_days_max", "preorder_advance_percent"]:
        if field in data and data[field] is not None:
            setattr(product, field, int(data[field]))

    if "base_price" in data:
        product.base_price = float(data["base_price"])
    if "compare_at_price" in data:
        product.compare_at_price = float(data["compare_at_price"]) if data["compare_at_price"] else None
    if "media" in data:
        product.media_json = list(data["media"] or [])
        flag_modified(product, "media_json")
    if "size_chart" in data:
        product.size_chart_json = data["size_chart"]

    for bfield in [
        "is_active",
        "is_new_arrival",
        "is_bestseller",
        "is_featured",
        "is_preorder",
        "show_discount_badge",
    ]:
        if bfield in data:
            setattr(product, bfield, bool(data[bfield]))

    if "discount_badge_text" in data:
        product.discount_badge_text = (data.get("discount_badge_text") or "").strip()[:60] or None
    if "custom_badges" in data and isinstance(data["custom_badges"], list):
        product.custom_badges_json = [
            str(tag).strip()[:40]
            for tag in data["custom_badges"]
            if str(tag).strip()
        ][:6]

    if "variants" in data and isinstance(data["variants"], list):
        existing_by_id = {v.id: v for v in product.variants}
        existing_by_key = {(v.size.lower(), v.color.lower()): v for v in product.variants}
        seen_ids: set[int] = set()
        actor = g.current_user.email if getattr(g, "current_user", None) else "admin"

        for i, v in enumerate(data["variants"]):
            size_val = (v.get("size") or "M").strip()
            color_val = (v.get("color") or "Default").strip()
            color_hex = (v.get("color_hex") or "#79152a").strip()
            sku_val = (v.get("sku") or f"{product.sku}-{size_val.replace(' ', '')[:3].upper()}-{i+1}").strip().upper()
            price_override = float(v["price_override"]) if v.get("price_override") not in (None, "") else None
            stock_qty = max(0, int(v.get("stock_qty") if v.get("stock_qty") is not None else 0))
            low_threshold = max(0, int(v.get("low_stock_threshold") if v.get("low_stock_threshold") is not None else 3))
            is_active = bool(v.get("is_active", True))

            existing = None
            if v.get("id") and int(v["id"]) in existing_by_id:
                existing = existing_by_id[int(v["id"])]
            elif (size_val.lower(), color_val.lower()) in existing_by_key:
                existing = existing_by_key[(size_val.lower(), color_val.lower())]

            if existing:
                old_qty = existing.stock_qty
                existing.size = size_val
                existing.color = color_val
                existing.color_hex = color_hex
                existing.sku = sku_val
                existing.price_override = price_override
                existing.low_stock_threshold = low_threshold
                existing.is_active = is_active
                if stock_qty != old_qty:
                    set_variant_stock(
                        existing,
                        stock_qty,
                        reason="manual_adjust",
                        note=f"Updated via product editor ({product.name})",
                        actor_email=actor,
                    )
                seen_ids.add(existing.id)
            else:
                new_var = ProductVariant(
                    product_id=product.id,
                    size=size_val,
                    color=color_val,
                    color_hex=color_hex,
                    sku=sku_val,
                    price_override=price_override,
                    stock_qty=0,
                    low_stock_threshold=low_threshold,
                    is_active=is_active,
                )
                db.session.add(new_var)
                db.session.flush()
                if stock_qty > 0:
                    adjust_variant_stock(
                        new_var,
                        stock_qty,
                        reason="restock",
                        note=f"Initial stock for new variant ({product.name})",
                        actor_email=actor,
                    )
                seen_ids.add(new_var.id)

        # Deactivate removed variants safely instead of deleting (preserves order FK history)
        for v in product.variants:
            if v.id not in seen_ids:
                v.is_active = False

    db.session.commit()
    return jsonify({"product": product.to_dict(include_details=True)})


@admin_bp.delete("/products/<int:product_id>")
@admin_required
def admin_delete_product(product_id: int):
    product = db.session.get(Product, product_id)
    if not product:
        return jsonify({"error": "Product not found."}), 404

    variant_ids = [v.id for v in product.variants]

    try:
        # Remove ephemeral references (wishlists & active/abandoned carts)
        WishlistItem.query.filter_by(product_id=product_id).delete(synchronize_session=False)
        CartItem.query.filter_by(product_id=product_id).delete(synchronize_session=False)
        if variant_ids:
            CartItem.query.filter(CartItem.variant_id.in_(variant_ids)).update(
                {"variant_id": None}, synchronize_session=False
            )

        # Preserve historical records (orders, stock ledger, analytics, enquiries)
        # by detaching foreign keys before deleting the product and its variants.
        OrderItem.query.filter_by(product_id=product_id).update(
            {"product_id": None}, synchronize_session=False
        )
        StockMovement.query.filter_by(product_id=product_id).update(
            {"product_id": None}, synchronize_session=False
        )
        if variant_ids:
            OrderItem.query.filter(OrderItem.variant_id.in_(variant_ids)).update(
                {"variant_id": None}, synchronize_session=False
            )
            StockMovement.query.filter(StockMovement.variant_id.in_(variant_ids)).update(
                {"variant_id": None}, synchronize_session=False
            )

        AnalyticsEvent.query.filter_by(product_id=product_id).update(
            {"product_id": None}, synchronize_session=False
        )
        SupportEnquiry.query.filter_by(product_id=product_id).update(
            {"product_id": None}, synchronize_session=False
        )

        db.session.delete(product)
        db.session.commit()
    except Exception:
        db.session.rollback()
        current_app.logger.exception("Failed to delete product %s", product_id)
        return jsonify({"error": "Could not delete product due to a database error."}), 500

    return jsonify({"deleted": True})


# ---------- CATEGORIES CRUD ----------
@admin_bp.get("/categories")
@admin_required
def admin_list_categories():
    cats = Category.query.order_by(Category.display_order.asc(), Category.id.asc()).all()
    return jsonify({"categories": [c.to_dict(include_children=True) for c in cats]})


@admin_bp.post("/categories")
@admin_required
def admin_create_category():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    if not name:
        return jsonify({"error": "Category name is required."}), 400
    slug = _slugify(data.get("slug") or name)
    if Category.query.filter_by(slug=slug).first():
        slug = f"{slug}-{Category.query.count() + 1}"
    cat = Category(
        name=name,
        slug=slug,
        description=(data.get("description") or "").strip() or None,
        image_url=(data.get("image_url") or "").strip() or None,
        accent_color=(data.get("accent_color") or "#8b3038").strip(),
        parent_id=int(data["parent_id"]) if data.get("parent_id") else None,
        display_order=int(data.get("display_order") or 0),
        is_active=bool(data.get("is_active", True)),
    )
    db.session.add(cat)
    db.session.commit()
    return jsonify({"category": cat.to_dict(include_children=True)}), 201


@admin_bp.put("/categories/<int:category_id>")
@admin_required
def admin_update_category(category_id: int):
    cat = db.session.get(Category, category_id)
    if not cat:
        return jsonify({"error": "Category not found."}), 404
    data = request.get_json(silent=True) or {}
    if data.get("name"):
        cat.name = data["name"].strip()
    if "description" in data:
        cat.description = (data.get("description") or "").strip() or None
    if "image_url" in data:
        cat.image_url = (data.get("image_url") or "").strip() or None
    if data.get("accent_color"):
        cat.accent_color = data["accent_color"].strip()
    if "parent_id" in data:
        pid = int(data["parent_id"]) if data.get("parent_id") else None
        if pid == cat.id:
            return jsonify({"error": "A category cannot be its own parent."}), 400
        cat.parent_id = pid
    if "display_order" in data and data["display_order"] is not None:
        cat.display_order = int(data["display_order"])
    if "is_active" in data:
        cat.is_active = bool(data["is_active"])
    db.session.commit()
    return jsonify({"category": cat.to_dict(include_children=True)})


@admin_bp.delete("/categories/<int:category_id>")
@admin_required
def admin_delete_category(category_id: int):
    cat = db.session.get(Category, category_id)
    if not cat:
        return jsonify({"error": "Category not found."}), 404
    if cat.products:
        return jsonify({"error": "Cannot delete a category that still has products."}), 400
    db.session.delete(cat)
    db.session.commit()
    return jsonify({"deleted": True})


# ---------- INVENTORY MANAGEMENT & AUDIT LEDGER ----------
@admin_bp.get("/inventory")
@admin_required
def admin_inventory_list():
    status_filter = request.args.get("status", "all")
    search = request.args.get("q", "")
    return jsonify(build_inventory_snapshot(status_filter=status_filter, search=search))


@admin_bp.post("/inventory/adjust")
@admin_required
def admin_inventory_adjust():
    data = request.get_json(silent=True) or {}
    variant_id = data.get("variant_id")
    if not variant_id:
        return jsonify({"error": "variant_id is required."}), 400
    variant = db.session.get(ProductVariant, int(variant_id))
    if not variant:
        return jsonify({"error": "Variant SKU not found."}), 404

    reason = (data.get("reason") or "manual_adjust").strip()
    note = (data.get("note") or "").strip() or None
    actor = g.current_user.email if getattr(g, "current_user", None) else "admin"

    try:
        if "low_stock_threshold" in data and data["low_stock_threshold"] is not None:
            variant.low_stock_threshold = max(0, int(data["low_stock_threshold"]))
        if "set_qty" in data and data["set_qty"] is not None:
            mv = set_variant_stock(variant, int(data["set_qty"]), reason=reason, note=note, actor_email=actor)
        elif "delta" in data and data["delta"] is not None:
            mv = adjust_variant_stock(variant, int(data["delta"]), reason=reason, note=note, actor_email=actor)
        else:
            db.session.commit()
            return jsonify({"variant": variant.to_dict(variant.product.base_price if variant.product else None)})
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    db.session.commit()
    return jsonify(
        {
            "variant": variant.to_dict(variant.product.base_price if variant.product else None),
            "movement": mv.to_dict(),
        }
    )


@admin_bp.get("/inventory/movements")
@admin_required
def admin_inventory_movements():
    limit = min(200, max(1, request.args.get("limit", default=60, type=int)))
    variant_id = request.args.get("variant_id", type=int)
    q = StockMovement.query
    if variant_id:
        q = q.filter_by(variant_id=variant_id)
    rows = q.order_by(StockMovement.created_at.desc()).limit(limit).all()
    return jsonify({"movements": [r.to_dict() for r in rows]})


@admin_bp.get("/export/inventory.csv")
@admin_required
def export_inventory_csv():
    snapshot = build_inventory_snapshot()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "SKU",
            "Product",
            "Category",
            "Size",
            "Color",
            "Stock Qty",
            "Low Stock Threshold",
            "Status",
            "Unit Price",
            "Stock Value",
            "Pre-Order",
        ]
    )
    for row in snapshot["items"]:
        writer.writerow(
            [
                row["sku"],
                row["product_name"],
                row["category_name"],
                row["size"],
                row["color"],
                row["stock_qty"],
                row["low_stock_threshold"],
                row["status"],
                row["unit_price"],
                row["stock_value"],
                "Yes" if row["is_preorder"] else "No",
            ]
        )
    return Response(
        buf.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=house-of-midhuna-inventory.csv"},
    )


# ---------- UNIFIED WEBSITE + WHATSAPP ORDERS ----------
def _serialize_admin_order(order: Order) -> dict:
    payload = order.to_dict()
    payload["whatsapp_update_url"] = build_customer_status_update(order)["whatsapp_update_url"]
    return payload


@admin_bp.get("/orders")
@admin_required
def admin_list_orders():
    q = Order.query
    source = request.args.get("source")
    status = request.args.get("status")
    preorder = request.args.get("preorder")
    if source in ("WEBSITE", "WHATSAPP"):
        q = q.filter_by(source=source)
    if status:
        q = q.filter_by(status=status)
    if preorder == "true":
        q = q.filter_by(is_preorder=True)
    orders = q.order_by(Order.created_at.desc()).all()
    return jsonify({"orders": [_serialize_admin_order(o) for o in orders]})


@admin_bp.post("/orders/whatsapp")
@admin_required
def admin_create_whatsapp_order():
    """Creates a variant-aware WhatsApp order inside the unified Order Management System."""
    data = request.get_json(silent=True) or {}
    customer_name = (data.get("customer_name") or "").strip()
    phone = (data.get("phone") or "").strip()
    product_id = data.get("product_id")
    variant_id = data.get("variant_id")
    quantity = max(1, int(data.get("quantity") or 1))
    amount_paid = float(data.get("amount_paid") or 0)
    actor = g.current_user.email if getattr(g, "current_user", None) else "admin"

    if not customer_name or not phone:
        return jsonify({"error": "Customer name and phone are required."}), 400

    product = db.session.get(Product, int(product_id)) if product_id else None
    variant = db.session.get(ProductVariant, int(variant_id)) if variant_id else None
    if variant and product and variant.product_id != product.id:
        return jsonify({"error": "Selected variant does not belong to this product."}), 400
    if not product and variant:
        product = variant.product

    is_preorder = bool(data.get("is_preorder") or (product.is_preorder if product else False))
    if variant and not is_preorder and variant.stock_qty < quantity:
        return jsonify({"error": f"Insufficient stock for SKU {variant.sku} (available: {variant.stock_qty})."}), 400

    default_price = (
        variant.price_override
        if (variant and variant.price_override is not None)
        else (product.base_price if product else 0)
    )
    unit_price = float(data.get("unit_price") or default_price)
    if unit_price <= 0:
        return jsonify({"error": "Valid item price is required."}), 400

    subtotal = unit_price * quantity
    shipping = float(data.get("shipping_charge") or 0)
    discount = float(data.get("discount_amount") or 0)
    total = max(0.0, subtotal - discount + shipping)
    balance_due = max(0.0, round(total - amount_paid, 2))
    payment_status = "paid" if balance_due <= 0.5 else ("partial" if amount_paid > 0 else "pending")

    addr = {
        "full_name": customer_name,
        "phone": phone,
        "line1": (data.get("address_line1") or "Confirmed via WhatsApp").strip(),
        "city": (data.get("city") or "Hyderabad").strip(),
        "state": (data.get("state") or "Telangana").strip(),
        "pincode": (data.get("pincode") or "500033").strip(),
    }

    order = Order(
        order_number=generate_order_number(),
        source="WHATSAPP",
        guest_email=(data.get("email") or "").strip().lower() or None,
        guest_phone=phone,
        customer_name=customer_name,
        shipping_address_json=addr,
        status="preorder_waiting" if is_preorder else "confirmed",
        payment_method="whatsapp_manual",
        payment_status=payment_status,
        is_preorder=is_preorder,
        preorder_dispatch_date=data.get("preorder_dispatch_date") or (product.preorder_dispatch_date if product else None),
        subtotal=subtotal,
        discount_amount=discount,
        shipping_charge=shipping,
        total_amount=total,
        amount_paid=amount_paid,
        balance_due=balance_due,
        estimated_delivery_text="7–10 business days",
        notes=(data.get("notes") or "Logged from WhatsApp chat.").strip(),
    )
    db.session.add(order)
    db.session.flush()

    media = (product.media_json or []) if product else []
    img = next((m.get("url") for m in media if m.get("type", "image") == "image"), "/images/logo.png")
    db.session.add(
        OrderItem(
            order_id=order.id,
            product_id=product.id if product else None,
            variant_id=variant.id if variant else None,
            product_name=(data.get("item_name") or (product.name if product else "WhatsApp Custom Piece")).strip(),
            sku=variant.sku if variant else (product.sku if product else "HOM-WA"),
            size=variant.size if variant else (data.get("size") or "M").strip(),
            color=variant.color if variant else (data.get("color") or "Default").strip(),
            image_url=img,
            unit_price=unit_price,
            quantity=quantity,
            line_total=subtotal,
            is_preorder=is_preorder,
            payment_mode="full",
        )
    )
    db.session.flush()

    if variant and not is_preorder:
        deduct_order_inventory(order, reason="whatsapp_order", actor_email=actor)

    append_order_history(order, order.status, "Order logged from WhatsApp enquiry.", actor=actor)
    db.session.commit()

    update_msg = build_customer_status_update(
        order,
        status=order.status,
        custom_note="Your WhatsApp order has been recorded in our system.",
    )
    if order.guest_email:
        send_notification(
            "email",
            order.guest_email,
            update_msg["subject"],
            update_msg["email_body"],
            related_order_number=order.order_number,
        )

    payload = _serialize_admin_order(order)
    payload["whatsapp_update_url"] = update_msg["whatsapp_update_url"]
    return jsonify({"order": payload}), 201


@admin_bp.put("/orders/<int:order_id>")
@admin_required
def admin_update_order(order_id: int):
    order = db.session.get(Order, order_id)
    if not order:
        return jsonify({"error": "Order not found."}), 404
    data = request.get_json(silent=True) or {}
    actor = g.current_user.email if getattr(g, "current_user", None) else "admin"

    prev_status = order.status
    if data.get("status"):
        order.status = data["status"]
    if data.get("payment_status"):
        order.payment_status = data["payment_status"]
    if "courier_name" in data:
        order.courier_name = data["courier_name"]
    if "awb_number" in data:
        order.awb_number = (data["awb_number"] or "").strip() or None
    if "tracking_url" in data:
        order.tracking_url = (data["tracking_url"] or "").strip() or None
    if order.awb_number and not order.tracking_url:
        courier_low = (order.courier_name or "").strip().lower()
        if not courier_low or "delhivery" in courier_low:
            from app.services.shipping import delhivery_tracking_url

            order.tracking_url = delhivery_tracking_url(order.awb_number)
            if not order.courier_name:
                order.courier_name = "Delhivery"
    if "preorder_dispatch_date" in data:
        order.preorder_dispatch_date = data["preorder_dispatch_date"]
    if "notes" in data:
        order.notes = data["notes"]
    if "amount_paid" in data and data["amount_paid"] is not None:
        order.amount_paid = float(data["amount_paid"])
        order.balance_due = round(max(0.0, order.total_amount - order.amount_paid), 2)

    if data.get("status") == "cancelled" and prev_status != "cancelled" and data.get("restock", True):
        restore_order_inventory(order, reason="order_cancelled", actor_email=actor)

    update_msg = None
    if data.get("status") and data["status"] != prev_status:
        note = data.get("status_note") or f"Status updated from {prev_status} to {order.status}."
        if order.awb_number and order.status == "dispatched":
            note += f" Courier: {order.courier_name or 'Shiprocket'}, AWB: {order.awb_number}."
        append_order_history(order, order.status, note, actor=actor)
        update_msg = build_customer_status_update(order, status=order.status, custom_note=note)
        if order.guest_email and data.get("notify_customer", True):
            send_notification(
                "email",
                order.guest_email,
                update_msg["subject"],
                update_msg["email_body"],
                related_order_number=order.order_number,
            )

    db.session.commit()
    payload = _serialize_admin_order(order)
    if update_msg:
        payload["whatsapp_update_url"] = update_msg["whatsapp_update_url"]
    return jsonify({"order": payload})


@admin_bp.post("/orders/<int:order_id>/notify")
@admin_required
def admin_notify_order_customer(order_id: int):
    """Sends a customer status update via Email and returns a pre-filled WhatsApp update link."""
    order = db.session.get(Order, order_id)
    if not order:
        return jsonify({"error": "Order not found."}), 404
    data = request.get_json(silent=True) or {}
    custom_note = (data.get("message") or data.get("note") or "").strip() or None
    channel = (data.get("channel") or "both").lower()
    actor = g.current_user.email if getattr(g, "current_user", None) else "admin"

    update_msg = build_customer_status_update(order, status=order.status, custom_note=custom_note)
    email_log = None
    wa_log = None

    if channel in ("email", "both") and order.guest_email:
        email_log = send_notification(
            "email",
            order.guest_email,
            data.get("subject") or update_msg["subject"],
            update_msg["email_body"],
            related_order_number=order.order_number,
        )
    if channel in ("whatsapp", "both") and order.guest_phone:
        wa_log = NotificationLog(
            channel="whatsapp",
            recipient=order.guest_phone,
            subject=f"WhatsApp Update — {order.order_number}",
            body=update_msg["whatsapp_message"],
            related_order_number=order.order_number,
            status="ready_link",
        )
        db.session.add(wa_log)

    append_order_history(
        order,
        order.status,
        f"Customer update sent ({channel}){f': {custom_note}' if custom_note else '.'}",
        actor=actor,
    )
    db.session.commit()

    return jsonify(
        {
            "sent": True,
            "email_status": email_log.status if email_log else "skipped",
            "whatsapp_update_url": update_msg["whatsapp_update_url"],
            "whatsapp_message": update_msg["whatsapp_message"],
            "order": _serialize_admin_order(order),
        }
    )


@admin_bp.post("/orders/<int:order_id>/sync-tracking")
@admin_required
def admin_sync_order_tracking(order_id: int):
    """Fetches live Delhivery tracking for an order and updates status/AWB/URL if available."""
    from app.services.shipping import track_delhivery_shipment

    order = db.session.get(Order, order_id)
    if not order:
        return jsonify({"error": "Order not found."}), 404
    live = track_delhivery_shipment(awb=order.awb_number, ref_id=order.order_number)
    if not live:
        return jsonify({"error": "No live Delhivery tracking found yet for this order/AWB."}), 404

    if live.get("awb") and not order.awb_number:
        order.awb_number = live["awb"]
    if live.get("tracking_url"):
        order.tracking_url = live["tracking_url"]
    if not order.courier_name:
        order.courier_name = "Delhivery"

    mapped = live.get("mapped_order_status")
    status_changed = False
    if mapped and mapped != order.status and order.status not in ("cancelled", "delivered"):
        prev = order.status
        order.status = mapped
        status_changed = True
        note = f"Synced from Delhivery ({live.get('current_status') or mapped})"
        if live.get("location"):
            note += f" at {live['location']}"
        actor = g.current_user.email if getattr(g, "current_user", None) else "delhivery_sync"
        append_order_history(order, mapped, f"{note} (was {prev}).", actor=actor)
        if order.guest_email:
            update_msg = build_customer_status_update(order, status=mapped, custom_note=note)
            send_notification(
                "email",
                order.guest_email,
                update_msg["subject"],
                update_msg["email_body"],
                related_order_number=order.order_number,
            )

    db.session.commit()
    return jsonify({"order": order.to_dict(), "live_tracking": live, "status_changed": status_changed})


@admin_bp.get("/orders/<int:order_id>/notifications")
@admin_required
def admin_order_notifications(order_id: int):
    order = db.session.get(Order, order_id)
    if not order:
        return jsonify({"error": "Order not found."}), 404
    logs = (
        NotificationLog.query.filter_by(related_order_number=order.order_number)
        .order_by(NotificationLog.created_at.desc())
        .all()
    )
    return jsonify({"notifications": [entry.to_dict() for entry in logs]})


@admin_bp.post("/orders/<int:order_id>/balance-link")
@admin_required
def admin_generate_balance_link(order_id: int):
    order = db.session.get(Order, order_id)
    if not order:
        return jsonify({"error": "Order not found."}), 404
    if order.balance_due <= 0:
        return jsonify({"error": "No balance due on this order."}), 400
    actor = g.current_user.email if getattr(g, "current_user", None) else "admin"
    try:
        link = create_balance_payment_link(
            order.order_number,
            order.balance_due,
            order.customer_name,
            order.guest_email or "",
            order.guest_phone or "",
        )
    except PaymentServiceError:
        return jsonify({"error": "Razorpay could not create the payment link. Please try again later."}), 503
    order.balance_payment_link = link
    append_order_history(
        order,
        order.status,
        f"Balance payment link generated for ₹{int(round(order.balance_due)):,}.",
        actor=actor,
    )
    db.session.commit()
    return jsonify({"order": _serialize_admin_order(order), "balance_payment_link": link})


@admin_bp.post("/orders/<int:order_id>/refund")
@admin_required
def admin_refund_order(order_id: int):
    order = db.session.get(Order, order_id)
    if not order:
        return jsonify({"error": "Order not found."}), 404
    data = request.get_json(silent=True) or {}
    amount = float(data.get("amount") or order.amount_paid or 0)
    reason = (data.get("reason") or "Refund processed by admin").strip()
    restock = bool(data.get("restock", False))
    actor = g.current_user.email if getattr(g, "current_user", None) else "admin"
    if amount <= 0:
        return jsonify({"error": "Refund amount must be greater than 0."}), 400

    try:
        res = initiate_refund(order.razorpay_payment_id or "", amount, reason)
    except PaymentServiceError:
        return jsonify({"error": "Razorpay could not process the refund. Please try again later."}), 503
    if not res.get("success"):
        return jsonify({"error": res.get("error", "Refund failed")}), 400

    order.refund_amount = round((order.refund_amount or 0) + amount, 2)
    order.refund_id = res.get("refund_id")
    order.refund_reason = reason
    if order.refund_amount >= order.amount_paid:
        order.payment_status = "refunded"
        order.status = "refunded"
    else:
        order.payment_status = "partially_refunded"

    note = f"Refund of ₹{int(round(amount)):,} initiated ({order.refund_id}): {reason}"
    if restock:
        restored = restore_order_inventory(order, reason="order_refunded", actor_email=actor)
        if restored:
            note += f" Restocked {sum(m.delta for m in restored)} unit(s)."
    append_order_history(order, order.status, note, actor=actor)
    db.session.commit()

    if order.guest_email:
        update_msg = build_customer_status_update(order, status=order.status, custom_note=note)
        send_notification(
            "email",
            order.guest_email,
            update_msg["subject"],
            update_msg["email_body"],
            related_order_number=order.order_number,
        )

    return jsonify({"order": _serialize_admin_order(order), "refund": res})


# ---------- CUSTOMERS & USERS (RBAC) ----------
ALLOWED_ROLES = {"customer", "staff", "admin", "super_admin"}


@admin_bp.get("/customers")
@admin_required
def admin_list_customers():
    users = User.query.order_by(User.created_at.desc()).all()
    results = []
    for u in users:
        u_orders = Order.query.filter((Order.user_id == u.id) | (Order.guest_email == u.email)).all()
        spend = sum(o.total_amount for o in u_orders if o.status not in ("cancelled", "refunded"))
        row = u.to_dict()
        row["order_count"] = len(u_orders)
        row["total_spend"] = round(spend, 2)
        results.append(row)
    return jsonify({"customers": results})


@admin_bp.get("/users")
@admin_required
def admin_list_users():
    return admin_list_customers()


@admin_bp.post("/users")
@admin_required
def admin_create_user():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    full_name = (data.get("full_name") or "").strip()
    phone = (data.get("phone") or "").strip() or None
    password = data.get("password") or ""
    role = (data.get("role") or "customer").strip().lower()

    if not email or "@" not in email:
        return jsonify({"error": "A valid email address is required."}), 400
    if not full_name:
        return jsonify({"error": "Full name is required."}), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters."}), 400
    if role not in ALLOWED_ROLES:
        return jsonify({"error": f"Role must be one of: {', '.join(sorted(ALLOWED_ROLES))}."}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "A user with this email already exists."}), 409

    user = User(
        email=email,
        full_name=full_name,
        phone=phone,
        password_hash=hash_password(password),
        role=role,
        is_active=bool(data.get("is_active", True)),
    )
    db.session.add(user)
    db.session.commit()
    row = user.to_dict()
    row["order_count"] = 0
    row["total_spend"] = 0.0
    return jsonify({"user": row}), 201


@admin_bp.put("/users/<int:user_id>")
@admin_required
def admin_update_user(user_id: int):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404
    data = request.get_json(silent=True) or {}
    if "full_name" in data and (data.get("full_name") or "").strip():
        user.full_name = data["full_name"].strip()
    if "phone" in data:
        user.phone = (data.get("phone") or "").strip() or None
    if "role" in data:
        role = (data.get("role") or "").strip().lower()
        if role not in ALLOWED_ROLES:
            return jsonify({"error": f"Role must be one of: {', '.join(sorted(ALLOWED_ROLES))}."}), 400
        if user.id == g.current_user.id and role not in ("admin", "super_admin"):
            return jsonify({"error": "You cannot remove admin access from your own account."}), 400
        user.role = role
    if "is_active" in data:
        if user.id == g.current_user.id and not data["is_active"]:
            return jsonify({"error": "You cannot deactivate your own account."}), 400
        user.is_active = bool(data["is_active"])
    if data.get("password"):
        if len(data["password"]) < 6:
            return jsonify({"error": "New password must be at least 6 characters."}), 400
        user.password_hash = hash_password(data["password"])
    db.session.commit()
    return jsonify({"user": user.to_dict()})


@admin_bp.delete("/users/<int:user_id>")
@admin_required
def admin_delete_user(user_id: int):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404
    if user.id == g.current_user.id:
        return jsonify({"error": "You cannot delete your own account."}), 400
    try:
        Order.query.filter_by(user_id=user_id).update({"user_id": None}, synchronize_session=False)
        AnalyticsEvent.query.filter_by(user_id=user_id).update({"user_id": None}, synchronize_session=False)
        VisitorSession.query.filter_by(user_id=user_id).update({"user_id": None}, synchronize_session=False)
        Review.query.filter_by(user_id=user_id).update({"user_id": None}, synchronize_session=False)
        Cart.query.filter_by(user_id=user_id).update({"user_id": None}, synchronize_session=False)
        Address.query.filter_by(user_id=user_id).delete(synchronize_session=False)
        WishlistItem.query.filter_by(user_id=user_id).delete(synchronize_session=False)
        db.session.delete(user)
        db.session.commit()
    except Exception:
        db.session.rollback()
        current_app.logger.exception("Failed to delete user %s", user_id)
        return jsonify({"error": "Could not delete user."}), 500
    return jsonify({"deleted": True})


@admin_bp.get("/visitors")
@admin_required
def admin_list_visitors():
    limit = min(int(request.args.get("limit") or 200), 500)
    rows = VisitorSession.query.order_by(VisitorSession.last_seen_at.desc()).limit(limit).all()
    total_visitors = VisitorSession.query.count()
    logged_in_visitors = VisitorSession.query.filter(VisitorSession.user_id.isnot(None)).count()
    total_page_views = db.session.query(db.func.coalesce(db.func.sum(VisitorSession.page_views), 0)).scalar() or 0
    return jsonify(
        {
            "visitors": [r.to_dict() for r in rows],
            "summary": {
                "total_visitors": total_visitors,
                "logged_in_visitors": logged_in_visitors,
                "guest_visitors": max(0, total_visitors - logged_in_visitors),
                "total_page_views": int(total_page_views),
            },
        }
    )


@admin_bp.delete("/orders/<order_number>")
@admin_required
def admin_delete_order(order_number: str):
    order = Order.query.filter_by(order_number=order_number).first()
    if not order:
        return jsonify({"error": "Order not found."}), 404
    try:
        StockMovement.query.filter_by(order_id=order.id).update(
            {"order_id": None}, synchronize_session=False
        )
        db.session.delete(order)
        db.session.commit()
    except Exception:
        db.session.rollback()
        return jsonify({"error": "Could not delete order."}), 500
    return jsonify({"deleted": True})


# ---------- COUPONS ----------
@admin_bp.get("/coupons")
@admin_required
def admin_list_coupons():
    return jsonify({"coupons": [c.to_dict() for c in Coupon.query.order_by(Coupon.id.desc()).all()]})


@admin_bp.post("/coupons")
@admin_required
def admin_create_coupon():
    data = request.get_json(silent=True) or {}
    code = (data.get("code") or "").strip().upper()
    if not code:
        return jsonify({"error": "Coupon code is required."}), 400
    if Coupon.query.filter_by(code=code).first():
        return jsonify({"error": "Coupon code already exists."}), 409
    coupon = Coupon(
        code=code,
        description=(data.get("description") or "").strip() or None,
        discount_type=data.get("discount_type") or "percent",
        value=float(data.get("value") or 10),
        min_order_amount=float(data.get("min_order_amount") or 0),
        max_discount=float(data["max_discount"]) if data.get("max_discount") else None,
        usage_limit=int(data["usage_limit"]) if data.get("usage_limit") else None,
        applies_to_preorder=bool(data.get("applies_to_preorder", True)),
        is_active=bool(data.get("is_active", True)),
        expires_at=(data.get("expires_at") or "").strip() or None,
    )
    db.session.add(coupon)
    db.session.commit()
    return jsonify({"coupon": coupon.to_dict()}), 201


@admin_bp.put("/coupons/<int:coupon_id>")
@admin_required
def admin_toggle_coupon(coupon_id: int):
    coupon = Coupon.query.get(coupon_id)
    if not coupon:
        return jsonify({"error": "Coupon not found."}), 404
    data = request.get_json(silent=True) or {}
    if "is_active" in data:
        coupon.is_active = bool(data["is_active"])
    db.session.commit()
    return jsonify({"coupon": coupon.to_dict()})


@admin_bp.delete("/coupons/<int:coupon_id>")
@admin_required
def admin_delete_coupon(coupon_id: int):
    coupon = Coupon.query.get(coupon_id)
    if not coupon:
        return jsonify({"error": "Coupon not found."}), 404
    db.session.delete(coupon)
    db.session.commit()
    return jsonify({"deleted": True})


# ---------- REVIEWS, ENQUIRIES, POLICIES, NOTIFICATIONS ----------
@admin_bp.get("/reviews")
@admin_required
def admin_list_reviews():
    reviews = Review.query.order_by(Review.created_at.desc()).all()
    return jsonify({"reviews": [r.to_dict() for r in reviews]})


@admin_bp.put("/reviews/<int:review_id>")
@admin_required
def admin_update_review(review_id: int):
    review = Review.query.get(review_id)
    if not review:
        return jsonify({"error": "Review not found."}), 404
    data = request.get_json(silent=True) or {}
    if "is_approved" in data:
        review.is_approved = bool(data["is_approved"])
    db.session.commit()
    return jsonify({"review": review.to_dict()})


@admin_bp.get("/enquiries")
@admin_required
def admin_list_enquiries():
    enquiries = SupportEnquiry.query.order_by(SupportEnquiry.created_at.desc()).all()
    subs = NewsletterSubscriber.query.order_by(NewsletterSubscriber.created_at.desc()).all()
    return jsonify(
        {
            "enquiries": [e.to_dict() for e in enquiries],
            "newsletter_count": len(subs),
        }
    )


@admin_bp.put("/enquiries/<int:enquiry_id>")
@admin_required
def admin_update_enquiry(enquiry_id: int):
    enquiry = SupportEnquiry.query.get(enquiry_id)
    if not enquiry:
        return jsonify({"error": "Enquiry not found."}), 404
    data = request.get_json(silent=True) or {}
    if data.get("status"):
        enquiry.status = data["status"]
    db.session.commit()
    return jsonify({"enquiry": enquiry.to_dict()})


@admin_bp.get("/policies")
@admin_required
def admin_list_policies():
    return jsonify({"policies": [p.to_dict() for p in PolicyPage.query.order_by(PolicyPage.id.asc()).all()]})


@admin_bp.put("/policies/<slug>")
@admin_required
def admin_update_policy(slug: str):
    page = PolicyPage.query.filter_by(slug=slug).first()
    if not page:
        return jsonify({"error": "Policy not found."}), 404
    data = request.get_json(silent=True) or {}
    if data.get("title"):
        page.title = data["title"]
    if "content_markdown" in data:
        page.content_markdown = data["content_markdown"]
    db.session.commit()
    return jsonify({"policy": page.to_dict()})


@admin_bp.get("/notifications")
@admin_required
def admin_notifications():
    logs = NotificationLog.query.order_by(NotificationLog.created_at.desc()).limit(50).all()
    return jsonify({"notifications": [entry.to_dict() for entry in logs]})


# ---------- INSTAGRAM REELS & FEED INTEGRATION ----------
@admin_bp.get("/instagram")
@admin_required
def admin_instagram_status():
    from app.services.instagram import get_combined_instagram_feed
    feed = get_combined_instagram_feed()
    saved = InstagramPost.query.order_by(InstagramPost.display_order.asc(), InstagramPost.created_at.desc()).all()
    return jsonify(
        {
            "handle": feed["handle"],
            "profile_url": feed["profile_url"],
            "mode": feed["mode"],
            "token_configured": feed["token_configured"],
            "api_error": feed["api_error"],
            "live_video_count": len(feed["videos"]),
            "saved_posts": [r.to_dict() for r in saved],
        }
    )


@admin_bp.post("/instagram")
@admin_required
def admin_add_instagram_post():
    from app.services.instagram import parse_instagram_url
    data = request.get_json(silent=True) or {}
    parsed = parse_instagram_url(data.get("url") or "")
    if not parsed:
        return jsonify({"error": "Please paste a valid Instagram Reel or Post URL (e.g. https://www.instagram.com/reel/CODE/)."}), 400

    existing = InstagramPost.query.filter_by(shortcode=parsed["shortcode"]).first()
    if existing:
        existing.caption = (data.get("caption") or existing.caption or "").strip()
        existing.thumbnail_url = (data.get("thumbnail_url") or existing.thumbnail_url or "").strip() or None
        existing.is_active = True
        db.session.commit()
        return jsonify({"post": existing.to_dict(), "updated": True})

    post = InstagramPost(
        shortcode=parsed["shortcode"],
        permalink=parsed["permalink"],
        embed_url=parsed["embed_url"],
        media_type=parsed["media_type"],
        caption=(data.get("caption") or "").strip() or None,
        thumbnail_url=(data.get("thumbnail_url") or "").strip() or None,
        display_order=int(data.get("display_order") or 0),
        is_active=True,
    )
    db.session.add(post)
    db.session.commit()
    return jsonify({"post": post.to_dict()}), 201


@admin_bp.put("/instagram/<int:post_id>")
@admin_required
def admin_update_instagram_post(post_id: int):
    from app.services.instagram import parse_instagram_url

    post = db.session.get(InstagramPost, post_id)
    if not post:
        return jsonify({"error": "Instagram post not found."}), 404
    data = request.get_json(silent=True) or {}
    if "url" in data and (data.get("url") or "").strip():
        parsed = parse_instagram_url(data.get("url") or "")
        if not parsed:
            return jsonify({"error": "Please paste a valid Instagram Reel or Post URL (e.g. https://www.instagram.com/reel/CODE/)."}), 400
        existing = InstagramPost.query.filter(
            InstagramPost.shortcode == parsed["shortcode"],
            InstagramPost.id != post.id,
        ).first()
        if existing:
            return jsonify({"error": "Another saved Reel already uses this URL."}), 409
        post.shortcode = parsed["shortcode"]
        post.media_type = parsed["media_type"]
        post.permalink = parsed["permalink"]
        post.embed_url = parsed["embed_url"]
    if "caption" in data:
        post.caption = (data.get("caption") or "").strip() or None
    if "thumbnail_url" in data:
        post.thumbnail_url = (data.get("thumbnail_url") or "").strip() or None
    if "display_order" in data:
        post.display_order = int(data.get("display_order") or 0)
    if "is_active" in data:
        post.is_active = bool(data["is_active"])
    db.session.commit()
    return jsonify({"post": post.to_dict()})


@admin_bp.delete("/instagram/<int:post_id>")
@admin_required
def admin_delete_instagram_post(post_id: int):
    post = db.session.get(InstagramPost, post_id)
    if not post:
        return jsonify({"error": "Instagram post not found."}), 404
    db.session.delete(post)
    db.session.commit()
    return jsonify({"deleted": True})


@admin_bp.post("/instagram/sync")
@admin_required
def admin_sync_instagram():
    from app.services.instagram import fetch_instagram_graph_media
    items, err = fetch_instagram_graph_media(force=True, limit=12)
    if err:
        return jsonify({"synced": False, "error": err}), 400
    videos = [i for i in items if i.get("is_video")]
    return jsonify({"synced": True, "total_items": len(items), "video_count": len(videos), "items": items})


# ---------- SITE BANNERS & CONTENT CMS ----------
@admin_bp.get("/content")
@admin_required
def admin_get_content():
    from app.services.content import DEFAULT_SITE_CONTENT, get_site_content
    return jsonify({"content": get_site_content(), "defaults": DEFAULT_SITE_CONTENT})


@admin_bp.put("/content")
@admin_required
def admin_update_content():
    from app.services.content import save_site_content
    data = request.get_json(silent=True) or {}
    payload = data.get("content") if isinstance(data.get("content"), dict) else data
    saved = save_site_content(payload)
    return jsonify({"content": saved})


@admin_bp.post("/content/reset")
@admin_required
def admin_reset_content():
    from app.services.content import reset_site_content
    return jsonify({"content": reset_site_content()})


@admin_bp.get("/security/status")
@admin_required
def admin_security_status():
    from app.services.storage import is_cloud_storage_enabled

    cfg = current_app.config
    return jsonify(
        {
            "admin_email": cfg.get("ADMIN_EMAIL"),
            "password_policy": "10+ characters with uppercase, lowercase, number & symbol",
            "brute_force_lockout": "5 failed attempts → 15 min DB-backed lockout",
            "integrations": {
                "database": "postgresql" if "postgres" in cfg["SQLALCHEMY_DATABASE_URI"] else "sqlite_local",
                "razorpay_live": bool(cfg.get("RAZORPAY_KEY_ID")),
                "razorpay_webhook": bool(cfg.get("RAZORPAY_WEBHOOK_SECRET")),
                "shiprocket_live": bool(cfg.get("SHIPROCKET_EMAIL")),
                "smtp_live": bool(cfg.get("SMTP_HOST")),
                "instagram_api_live": bool(cfg.get("INSTAGRAM_ACCESS_TOKEN")),
                "media_storage": "s3_r2" if is_cloud_storage_enabled() else "local_disk",
            },
        }
    )


# ---------- EXPORTS & BACKUP ----------
@admin_bp.get("/export/orders.csv")
@admin_required
def export_orders_csv():
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Order Number",
            "Source",
            "Customer",
            "Email",
            "Phone",
            "Status",
            "Payment Status",
            "Pre-Order",
            "Subtotal",
            "Discount",
            "Shipping",
            "Total",
            "Paid",
            "Balance Due",
            "Courier",
            "AWB",
            "Created At",
        ]
    )
    for o in Order.query.order_by(Order.created_at.desc()).all():
        writer.writerow(
            [
                o.order_number,
                o.source,
                o.customer_name,
                o.guest_email or "",
                o.guest_phone or "",
                o.status,
                o.payment_status,
                "Yes" if o.is_preorder else "No",
                o.subtotal,
                o.discount_amount,
                o.shipping_charge,
                o.total_amount,
                o.amount_paid,
                o.balance_due,
                o.courier_name or "",
                o.awb_number or "",
                o.created_at.isoformat() if o.created_at else "",
            ]
        )
    return Response(
        buf.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=house-of-midhuna-orders.csv"},
    )


@admin_bp.get("/backup/db")
@admin_required
def backup_db():
    db_uri = current_app.config["SQLALCHEMY_DATABASE_URI"]
    if db_uri.startswith("sqlite:///"):
        path = db_uri.replace("sqlite:///", "", 1)
        if os.path.exists(path):
            return send_file(path, as_attachment=True, download_name="house-of-midhuna-backup.db")
    return jsonify({"message": "Use managed PostgreSQL snapshot backups in production."}), 200


@admin_bp.post("/maintenance/purge-demo-data")
@admin_required
def admin_purge_demo_data():
    """Safely removes seeded demo orders, users, analytics counters, and updates FAQs to 7–10 days.
    Preserves all manually uploaded products, variants, categories, R2 images, real orders, and real users.
    """
    from app.models import Faq, PolicyPage

    demo_order_numbers = {f"HOM-2026-100{i}" for i in range(1, 7)}
    demo_names = {"Ananya Reddy", "Priya Sharma", "Kavya Menon", "Meera Rao", "Neha Varma"}
    counts = {
        "orders_deleted": 0,
        "users_deleted": 0,
        "analytics_deleted": 0,
        "carts_deleted": 0,
        "enquiries_deleted": 0,
        "reviews_deleted": 0,
        "notifications_deleted": 0,
        "faqs_updated": 0,
    }
    try:
        # 1. Clear seeded/demo orders (never touch real orders)
        demo_orders = Order.query.filter(
            (Order.order_number.in_(demo_order_numbers))
            | (Order.guest_email.ilike("%@example.com"))
        ).all()
        for o in demo_orders:
            StockMovement.query.filter_by(order_id=o.id).update({"order_id": None}, synchronize_session=False)
            OrderItem.query.filter_by(order_id=o.id).delete(synchronize_session=False)
            db.session.delete(o)
            counts["orders_deleted"] += 1

        # 2. Clear demo customer accounts (@example.com only — never touch admin/real users)
        demo_users = User.query.filter(
            User.email.ilike("%@example.com"),
            User.id != g.current_user.id,
        ).all()
        for u in demo_users:
            Order.query.filter_by(user_id=u.id).update({"user_id": None}, synchronize_session=False)
            AnalyticsEvent.query.filter_by(user_id=u.id).update({"user_id": None}, synchronize_session=False)
            VisitorSession.query.filter_by(user_id=u.id).update({"user_id": None}, synchronize_session=False)
            Review.query.filter_by(user_id=u.id).update({"user_id": None}, synchronize_session=False)
            Cart.query.filter_by(user_id=u.id).update({"user_id": None}, synchronize_session=False)
            Address.query.filter_by(user_id=u.id).delete(synchronize_session=False)
            WishlistItem.query.filter_by(user_id=u.id).delete(synchronize_session=False)
            db.session.delete(u)
            counts["users_deleted"] += 1

        # 3. Reset analytics counters & demo carts/notifications
        counts["analytics_deleted"] = AnalyticsEvent.query.delete(synchronize_session=False)
        CartItem.query.delete(synchronize_session=False)
        counts["carts_deleted"] = Cart.query.delete(synchronize_session=False)
        counts["notifications_deleted"] = NotificationLog.query.delete(synchronize_session=False)

        # 4. Remove demo enquiries & reviews
        for enq in SupportEnquiry.query.all():
            if (enq.email and enq.email.lower().endswith("@example.com")) or (enq.name in demo_names):
                db.session.delete(enq)
                counts["enquiries_deleted"] += 1

        for rev in Review.query.all():
            if rev.author_name in demo_names or "example.com" in (rev.comment or "").lower():
                db.session.delete(rev)
                counts["reviews_deleted"] += 1

        # 5. Ensure all FAQs & Policies say 7–10 days
        for f in Faq.query.all():
            new_q = (f.question or "").replace("10–15", "7–10").replace("10-15", "7–10")
            new_a = (f.answer or "").replace("10–15", "7–10").replace("10-15", "7–10")
            if new_q != f.question or new_a != f.answer:
                f.question = new_q
                f.answer = new_a
                counts["faqs_updated"] += 1
        for pp in PolicyPage.query.all():
            pp.content_markdown = (pp.content_markdown or "").replace("10–15", "7–10").replace("10-15", "7–10")

        db.session.commit()
    except Exception:
        db.session.rollback()
        current_app.logger.exception("Failed to purge demo data")
        return jsonify({"error": "Could not purge demo data."}), 500

    return jsonify({"purged": True, "counts": counts})

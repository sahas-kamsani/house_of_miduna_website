from app.extensions import db
from app.models import Order, Product, ProductVariant, StockMovement
from app.services.content import get_site_content


def get_low_stock_threshold() -> int:
    try:
        content = get_site_content()
        val = int(content.get("low_stock_threshold", 3))
        return max(0, val)
    except Exception:
        return 3


def adjust_variant_stock(
    variant: ProductVariant,
    delta: int,
    reason: str = "manual_adjust",
    note: str | None = None,
    actor_email: str | None = None,
    order: Order | None = None,
    allow_negative: bool = False,
) -> StockMovement:
    """Atomically adjusts variant stock and writes an immutable StockMovement entry.

    Note: Caller is responsible for calling db.session.commit().
    """
    qty_before = int(variant.stock_qty or 0)
    qty_after = qty_before + int(delta)
    if not allow_negative and qty_after < 0:
        raise ValueError(
            f"Insufficient stock for SKU {variant.sku} (available: {qty_before}, requested: {abs(delta)})."
        )
    variant.stock_qty = qty_after
    movement = StockMovement(
        product_id=variant.product_id,
        variant_id=variant.id,
        order_id=order.id if order else None,
        order_number=order.order_number if order else None,
        sku=variant.sku,
        delta=qty_after - qty_before,
        qty_before=qty_before,
        qty_after=qty_after,
        reason=reason,
        note=(note or "").strip()[:255] or None,
        actor_email=actor_email,
    )
    db.session.add(movement)
    return movement


def set_variant_stock(
    variant: ProductVariant,
    new_qty: int,
    reason: str = "restock",
    note: str | None = None,
    actor_email: str | None = None,
) -> StockMovement:
    target = max(0, int(new_qty))
    delta = target - int(variant.stock_qty or 0)
    return adjust_variant_stock(
        variant=variant,
        delta=delta,
        reason=reason,
        note=note or f"Stock set to {target}",
        actor_email=actor_email,
    )


def deduct_order_inventory(order: Order, reason: str = "order_placed", actor_email: str | None = None) -> list[StockMovement]:
    """Idempotently deducts stock for all non-preorder items on an order."""
    if order.inventory_deducted:
        return []
    movements: list[StockMovement] = []
    for oi in sorted(order.items, key=lambda item: item.variant_id or 0):
        if oi.variant_id and not oi.is_preorder:
            variant = ProductVariant.query.filter_by(id=oi.variant_id).with_for_update().populate_existing().first()
            if variant:
                delta = -oi.quantity
                mv = adjust_variant_stock(
                    variant=variant,
                    delta=delta,
                    reason=reason,
                    note=f"Deducted for order {order.order_number} ({oi.quantity} unit(s))",
                    actor_email=actor_email or order.guest_email,
                    order=order,
                    allow_negative=False,
                )
                movements.append(mv)
    order.inventory_deducted = True
    order.inventory_restored = False
    return movements


def restore_order_inventory(order: Order, reason: str = "order_cancelled", actor_email: str | None = None) -> list[StockMovement]:
    """Idempotently restores stock for previously deducted non-preorder items on an order."""
    if not order.inventory_deducted or order.inventory_restored:
        return []
    movements: list[StockMovement] = []
    for oi in sorted(order.items, key=lambda item: item.variant_id or 0):
        if oi.variant_id and not oi.is_preorder:
            variant = ProductVariant.query.filter_by(id=oi.variant_id).with_for_update().populate_existing().first()
            if variant:
                mv = adjust_variant_stock(
                    variant=variant,
                    delta=oi.quantity,
                    reason=reason,
                    note=f"Restored from order {order.order_number} ({reason.replace('_', ' ')})",
                    actor_email=actor_email,
                    order=order,
                )
                movements.append(mv)
    order.inventory_restored = True
    return movements


def build_inventory_snapshot(status_filter: str | None = None, search: str | None = None) -> dict:
    default_threshold = get_low_stock_threshold()
    variants = (
        ProductVariant.query.join(Product, ProductVariant.product_id == Product.id)
        .order_by(Product.name.asc(), ProductVariant.color.asc(), ProductVariant.size.asc())
        .all()
    )
    items = []
    total_units = 0
    total_value = 0.0
    low_stock_count = 0
    out_of_stock_count = 0
    preorder_sku_count = 0
    q = (search or "").strip().lower()

    for v in variants:
        p = v.product
        if not p:
            continue
        threshold = v.low_stock_threshold if v.low_stock_threshold is not None else default_threshold
        unit_price = v.price_override if v.price_override is not None else p.base_price
        if p.is_preorder:
            stock_status = "preorder"
            preorder_sku_count += 1
        elif v.stock_qty <= 0:
            stock_status = "out_of_stock"
            out_of_stock_count += 1
        elif v.stock_qty <= threshold:
            stock_status = "low_stock"
            low_stock_count += 1
        else:
            stock_status = "in_stock"

        total_units += max(0, v.stock_qty)
        total_value += max(0, v.stock_qty) * float(unit_price or 0)

        if status_filter and status_filter != "all" and stock_status != status_filter:
            continue
        if q:
            hay = f"{p.name} {p.sku} {v.sku} {v.size} {v.color} {p.category.name if p.category else ''}".lower()
            if q not in hay:
                continue

        items.append(
            {
                "variant_id": v.id,
                "product_id": p.id,
                "product_name": p.name,
                "product_slug": p.slug,
                "category_name": p.category.name if p.category else "",
                "primary_image": next(
                    (m.get("url") for m in (p.media_json or []) if m.get("type", "image") == "image"),
                    "/images/logo.png",
                ),
                "sku": v.sku,
                "size": v.size,
                "color": v.color,
                "color_hex": v.color_hex or "#79152a",
                "stock_qty": v.stock_qty,
                "low_stock_threshold": threshold,
                "unit_price": round(float(unit_price or 0), 2),
                "stock_value": round(max(0, v.stock_qty) * float(unit_price or 0), 2),
                "is_preorder": p.is_preorder,
                "is_active": v.is_active and p.is_active,
                "status": stock_status,
            }
        )

    return {
        "items": items,
        "summary": {
            "total_skus": len(variants),
            "total_units": total_units,
            "inventory_value": round(total_value, 2),
            "low_stock_skus": low_stock_count,
            "out_of_stock_skus": out_of_stock_count,
            "preorder_skus": preorder_sku_count,
            "default_threshold": default_threshold,
        },
    }

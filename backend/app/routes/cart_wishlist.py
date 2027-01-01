from datetime import datetime, timezone
from flask import Blueprint, current_app, g, jsonify, request
from app.auth_utils import auth_required, optional_auth
from app.extensions import db
from app.models import Cart, CartItem, Coupon, Product, ProductVariant, WishlistItem

cart_bp = Blueprint("cart_wishlist", __name__)


def evaluate_coupon(code: str, subtotal: float, has_preorder: bool = False):
    clean = (code or "").strip().upper()
    if not clean:
        return None, 0.0, "Coupon code is required."
    coupon = Coupon.query.filter_by(code=clean, is_active=True).first()
    if not coupon:
        return None, 0.0, "Invalid or inactive coupon code."
    if coupon.expires_at:
        try:
            exp = datetime.fromisoformat(coupon.expires_at.replace("Z", "+00:00"))
            if exp.tzinfo is None:
                exp = exp.replace(tzinfo=timezone.utc)
            if exp < datetime.now(timezone.utc):
                return None, 0.0, "This coupon has expired."
        except Exception as exc:
            current_app.logger.warning("Invalid coupon expires_at for %s: %s", coupon.code, exc)
    if coupon.usage_limit and coupon.used_count >= coupon.usage_limit:
        return None, 0.0, "This coupon has reached its usage limit."
    if subtotal < (coupon.min_order_amount or 0):
        return (
            None,
            0.0,
            f"Minimum order of ₹{int(coupon.min_order_amount):,} required for {coupon.code}.",
        )
    if has_preorder and not coupon.applies_to_preorder:
        return None, 0.0, f"{coupon.code} does not apply to pre-order items."

    if coupon.discount_type == "percent":
        discount = subtotal * (coupon.value / 100.0)
        if coupon.max_discount:
            discount = min(discount, coupon.max_discount)
    else:
        discount = min(coupon.value, subtotal)
    return coupon, round(discount, 2), None


@cart_bp.post("/coupons/validate")
def validate_coupon():
    data = request.get_json(silent=True) or {}
    code = data.get("code") or ""
    subtotal = float(data.get("subtotal") or 0)
    has_preorder = bool(data.get("has_preorder"))
    coupon, discount, error = evaluate_coupon(code, subtotal, has_preorder)
    if error:
        return jsonify({"valid": False, "error": error}), 400
    return jsonify(
        {
            "valid": True,
            "coupon": coupon.to_dict(),
            "discount_amount": discount,
        }
    )


@cart_bp.post("/cart/sync")
@optional_auth
def sync_cart():
    """Persists active cart sessions to track abandoned carts in Admin Analytics."""
    data = request.get_json(silent=True) or {}
    session_id = (data.get("session_id") or "").strip()
    items = data.get("items") or []
    if not session_id:
        return jsonify({"error": "session_id required"}), 400

    cart = Cart.query.filter_by(session_id=session_id).first()
    if not cart:
        cart = Cart(session_id=session_id)
        db.session.add(cart)
        db.session.flush()

    if g.current_user:
        cart.user_id = g.current_user.id
        cart.email = cart.email or g.current_user.email
        cart.phone = cart.phone or g.current_user.phone
    if data.get("email"):
        cart.email = data["email"].strip().lower()
    if data.get("phone"):
        cart.phone = data["phone"].strip()
    if "coupon_code" in data:
        cart.coupon_code = data.get("coupon_code") or None

    # Replace items snapshot
    CartItem.query.filter_by(cart_id=cart.id).delete()
    for item in items:
        pid = item.get("product_id")
        if not pid or not Product.query.get(pid):
            continue
        vid = item.get("variant_id")
        if vid and not ProductVariant.query.get(vid):
            vid = None
        db.session.add(
            CartItem(
                cart_id=cart.id,
                product_id=pid,
                variant_id=vid,
                quantity=max(1, int(item.get("quantity") or 1)),
                payment_mode=item.get("payment_mode") or "full",
            )
        )

    cart.status = "active" if items else "converted"
    cart.updated_at = datetime.now(timezone.utc)
    db.session.commit()
    return jsonify({"synced": True, "cart_id": cart.id})


@cart_bp.get("/wishlist")
@auth_required
def get_wishlist():
    rows = WishlistItem.query.filter_by(user_id=g.current_user.id).order_by(WishlistItem.created_at.desc()).all()
    products = [r.product.to_dict(include_details=False) for r in rows if r.product and r.product.is_active]
    return jsonify({"products": products, "product_ids": [p["id"] for p in products]})


@cart_bp.post("/wishlist/<int:product_id>")
@auth_required
def toggle_wishlist(product_id: int):
    product = Product.query.get(product_id)
    if not product:
        return jsonify({"error": "Product not found"}), 404
    existing = WishlistItem.query.filter_by(
        user_id=g.current_user.id, product_id=product_id
    ).first()
    if existing:
        db.session.delete(existing)
        db.session.commit()
        return jsonify({"in_wishlist": False, "product_id": product_id})
    db.session.add(WishlistItem(user_id=g.current_user.id, product_id=product_id))
    db.session.commit()
    return jsonify({"in_wishlist": True, "product_id": product_id}), 201

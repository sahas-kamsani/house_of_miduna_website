from flask import current_app, Blueprint, g, jsonify, request
from app.auth_utils import optional_auth
from app.extensions import db
from app.models import (
    AnalyticsEvent,
    Cart,
    Order,
    OrderItem,
    Product,
    ProductVariant,
    SupportEnquiry,
)
from app.routes.cart_wishlist import evaluate_coupon
from app.services.inventory import deduct_order_inventory, restore_order_inventory
from app.services.notifications import send_notification
from app.services.order_utils import (
    append_order_history,
    build_customer_status_update,
    generate_order_number,
)
from app.services.payments import create_payment_order, verify_payment_signature
from app.services.shipping import check_pincode_serviceability

orders_bp = Blueprint("orders", __name__)

# Backwards-compatible aliases imported by older callers
_generate_order_number = generate_order_number
_append_history = append_order_history


def _contact_matches_order(order: Order, contact: str) -> bool:
    clean = (contact or "").strip().lower()
    if not clean:
        return False
    email_match = bool(order.guest_email and order.guest_email.lower() == clean)
    phone_digits = "".join(c for c in (order.guest_phone or "") if c.isdigit())
    contact_digits = "".join(c for c in clean if c.isdigit())
    phone_match = bool(contact_digits and len(contact_digits) >= 7 and phone_digits.endswith(contact_digits[-10:]))
    return email_match or phone_match


def _is_order_owner_or_admin(order: Order) -> bool:
    user = getattr(g, "current_user", None)
    if not user:
        return False
    if user.role == "admin":
        return True
    if order.user_id and order.user_id == user.id:
        return True
    return False


@orders_bp.get("/shipping/pincode/<pincode>")
def check_pincode(pincode: str):
    subtotal = request.args.get("subtotal", default=0, type=float)
    cod = request.args.get("cod", "false").lower() == "true"
    result = check_pincode_serviceability(pincode, subtotal=subtotal, cod=cod)
    return jsonify(result), (200 if result.get("serviceable") else 400)


@orders_bp.post("/orders/quote")
def order_quote():
    data = request.get_json(silent=True) or {}
    items = data.get("items") or []
    pincode = data.get("pincode") or "500033"
    coupon_code = data.get("coupon_code") or ""
    is_cod = (data.get("payment_method") or "") == "cod"

    subtotal = 0.0
    payable_now_subtotal = 0.0
    has_preorder = False
    preorder_dates = []

    if not isinstance(items, list) or len(items) > 100 or any(
        not isinstance(i, dict) or type(i.get("variant_id")) is not int or type(i.get("product_id")) is not int
        or type(i.get("quantity", 1)) is not int or not 1 <= i.get("quantity", 1) <= 100 for i in items
    ):
        return jsonify(error="Choose a valid size and quantity."), 400
    if len({i["variant_id"] for i in items}) != len(items):
        return jsonify(error="Combine duplicate sizes in your bag."), 400
    for item in sorted(items, key=lambda row: row["variant_id"]):
        product = db.session.get(Product, item.get("product_id")) if item.get("product_id") else None
        if not product or not product.is_active:
            return jsonify(error="Product unavailable."), 400
        variant = db.session.get(ProductVariant, item.get("variant_id")) if item.get("variant_id") else None
        if not variant or not variant.is_active or variant.product_id != product.id:
            return jsonify(error="Select an available product size."), 400
        qty = item.get("quantity", 1)
        unit_price = variant.price_override if (variant and variant.price_override is not None) else product.base_price
        line_total = unit_price * qty
        subtotal += line_total
        if product.is_preorder:
            has_preorder = True
            if product.preorder_dispatch_date:
                preorder_dates.append(product.preorder_dispatch_date)
        payable_now_subtotal += line_total

    discount = 0.0
    coupon_error = None
    if coupon_code:
        _, discount, coupon_error = evaluate_coupon(coupon_code, subtotal, has_preorder)

    ship = check_pincode_serviceability(pincode, subtotal=subtotal - discount, cod=is_cod)
    shipping_charge = ship.get("shipping_charge", 0) if ship.get("serviceable") else 0
    cod_fee = ship.get("cod_fee", 0) if ship.get("serviceable") else 0

    total = max(0.0, subtotal - discount + shipping_charge + cod_fee)
    discount_ratio = (discount / subtotal) if subtotal > 0 else 0
    payable_now = max(0.0, payable_now_subtotal * (1 - discount_ratio) + shipping_charge + cod_fee)
    balance_due = max(0.0, round(total - payable_now, 2))

    return jsonify(
        {
            "subtotal": round(subtotal, 2),
            "discount_amount": round(discount, 2),
            "coupon_error": coupon_error,
            "shipping_charge": round(shipping_charge, 2),
            "cod_fee": round(cod_fee, 2),
            "total_amount": round(total, 2),
            "payable_now": round(payable_now, 2),
            "balance_due": round(balance_due, 2),
            "has_preorder": has_preorder,
            "preorder_dispatch_date": max(preorder_dates) if preorder_dates else None,
            "shipping_info": ship,
        }
    )


@orders_bp.post("/orders")
@optional_auth
def create_order():
    data = request.get_json(silent=True) or {}
    items = data.get("items") or []
    addr = data.get("shipping_address") or {}
    payment_method = data.get("payment_method") or "razorpay_upi"
    coupon_code = (data.get("coupon_code") or "").strip().upper()
    session_id = (data.get("session_id") or "").strip()

    if current_app.config["COOKIE_AUTH"] and not g.current_user:
        return jsonify(error="Sign in before placing an order."), 401
    if payment_method not in {"cod", "razorpay_upi", "razorpay_card", "razorpay_netbanking"}:
        return jsonify(error="Invalid payment method."), 400
    if payment_method != "cod" and not current_app.testing and not all(
        current_app.config.get(k) for k in ("RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET")
    ):
        return jsonify(error="Online payments are unavailable."), 503
    checkout_key = None
    if g.current_user:
        from uuid import UUID
        from app.models import User

        try:
            checkout_key = f"{g.current_user.id}:{UUID(str(data.get('checkout_key')))}"
        except ValueError:
            return jsonify(error="Invalid checkout reference."), 400
        # Serialize duplicate submissions per customer, including retries after a network failure.
        User.query.filter_by(id=g.current_user.id).with_for_update().one()
        existing = Order.query.filter_by(checkout_key=checkout_key).first()
        if existing:
            if existing.payment_method == payment_method == "cod":
                return jsonify(order=existing.to_dict(), payment=None, payable_now=existing.total_amount)
            return jsonify(error=f"Order {existing.order_number} already exists. Check your account before retrying."), 409
    if not items:
        return jsonify({"error": "Your cart is empty."}), 400
    for field in ["full_name", "phone", "line1", "city", "state", "pincode"]:
        if not (addr.get(field) or "").strip():
            return jsonify({"error": f"Shipping {field.replace('_', ' ')} is required."}), 400

    email = (
        g.current_user.email
        if g.current_user
        else (data.get("email") or addr.get("email") or "").strip().lower()
    )
    if not email:
        return jsonify({"error": "Email address is required for order confirmation."}), 400

    ship = check_pincode_serviceability(addr["pincode"], cod=(payment_method == "cod"))
    if not ship.get("serviceable"):
        return jsonify({"error": ship.get("message", "PIN code is not serviceable.")}), 400

    subtotal = 0.0
    payable_now_subtotal = 0.0
    has_preorder = False
    preorder_dates = []
    order_items_models = []

    if not isinstance(items, list) or len(items) > 100 or any(
        not isinstance(i, dict) or type(i.get("variant_id")) is not int or type(i.get("product_id")) is not int
        or type(i.get("quantity", 1)) is not int or not 1 <= i.get("quantity", 1) <= 100 for i in items
    ):
        return jsonify(error="Choose a valid size and quantity."), 400
    if len({i["variant_id"] for i in items}) != len(items):
        return jsonify(error="Combine duplicate sizes in your bag."), 400
    for item in sorted(items, key=lambda row: row["variant_id"]):
        product = db.session.get(Product, item.get("product_id")) if item.get("product_id") else None
        if not product or not product.is_active:
            return jsonify({"error": "One of the selected products is no longer available."}), 400
        variant = ProductVariant.query.filter_by(id=item["variant_id"]).with_for_update().first()

        if not variant or not variant.is_active or variant.product_id != product.id:
            return jsonify(error="Select an available product size."), 400
        qty = item.get("quantity", 1)
        if variant and not product.is_preorder and variant.stock_qty < qty:
            return jsonify({"error": f"Insufficient stock for {product.name} ({variant.size} / {variant.color})."}), 400

        unit_price = variant.price_override if (variant and variant.price_override is not None) else product.base_price
        line_total = unit_price * qty
        subtotal += line_total
        if product.is_preorder:
            has_preorder = True
            if product.preorder_dispatch_date:
                preorder_dates.append(product.preorder_dispatch_date)
        payable_now_subtotal += line_total

        media = product.media_json or []
        img = next((m.get("url") for m in media if m.get("type", "image") == "image"), "/images/logo.png")
        order_items_models.append(
            OrderItem(
                product_id=product.id,
                variant_id=variant.id if variant else None,
                product_name=product.name,
                sku=variant.sku if variant else product.sku,
                size=variant.size if variant else item.get("size"),
                color=variant.color if variant else item.get("color"),
                image_url=img,
                unit_price=unit_price,
                quantity=qty,
                line_total=line_total,
                is_preorder=product.is_preorder,
                payment_mode="full",
            )
        )

    coupon_obj = None
    discount = 0.0
    if coupon_code:
        coupon_obj, discount, err = evaluate_coupon(coupon_code, subtotal, has_preorder, lock=True)
        if err:
            return jsonify({"error": err}), 400

    ship = check_pincode_serviceability(
        addr["pincode"], subtotal=subtotal - discount, cod=(payment_method == "cod")
    )
    shipping_charge = ship.get("shipping_charge", 0)
    cod_fee = ship.get("cod_fee", 0)
    total = round(max(0.0, subtotal - discount + shipping_charge + cod_fee), 2)

    discount_ratio = (discount / subtotal) if subtotal > 0 else 0
    payable_now = round(
        max(0.0, payable_now_subtotal * (1 - discount_ratio) + shipping_charge + cod_fee), 2
    )
    balance_due = round(max(0.0, total - payable_now), 2)

    is_cod = payment_method == "cod"
    if not ship.get("serviceable") or (is_cod and not ship.get("cod_available")):
        return jsonify(error="Payment method unavailable for this PIN code."), 400
    if data.get("expected_total") is not None and data["expected_total"] != total:
        return jsonify(error="Prices changed. Refresh checkout to review your total."), 409
    if is_cod and has_preorder:
        return jsonify({"error": "Pre-orders require online full payment."}), 400

    order_number = generate_order_number()
    eta_text = (
        f"Pre-order dispatch ~{max(preorder_dates)} (+10–15 days delivery)"
        if (has_preorder and preorder_dates)
        else "10–15 business days"
    )

    order = Order(
        order_number=order_number,
        checkout_key=checkout_key,
        source="WEBSITE",
        user_id=g.current_user.id if g.current_user else None,
        guest_email=email,
        guest_phone=addr["phone"].strip(),
        customer_name=addr["full_name"].strip(),
        shipping_address_json=addr,
        status=("preorder_waiting" if has_preorder else "confirmed") if is_cod else "pending_payment",
        payment_method=payment_method,
        payment_status="pending",
        is_preorder=has_preorder,
        preorder_dispatch_date=max(preorder_dates) if preorder_dates else None,
        subtotal=subtotal,
        discount_amount=discount,
        coupon_code=coupon_obj.code if coupon_obj else None,
        shipping_charge=shipping_charge + cod_fee,
        total_amount=total,
        amount_paid=0.0,
        balance_due=total if is_cod else balance_due,
        estimated_delivery_text=eta_text,
        courier_name=ship.get("courier_name"),
        notes=(data.get("notes") or "").strip() or None,
    )
    db.session.add(order)
    db.session.flush()

    for oi in order_items_models:
        oi.order_id = order.id
        db.session.add(oi)
    db.session.flush()

    if is_cod or not current_app.testing:
        deduct_order_inventory(order, reason="order_placed", actor_email=email)

    if coupon_obj:
        coupon_obj.used_count = (coupon_obj.used_count or 0) + 1

    if session_id:
        cart = Cart.query.filter_by(session_id=session_id).first()
        if cart and cart.user_id == order.user_id:
            cart.status = "converted"

    payment_payload = None
    if is_cod:
        append_order_history(order, order.status, "COD order placed successfully.", actor=email)
        db.session.add(
            AnalyticsEvent(
                event_type="purchase",
                session_id=session_id or f"order-{order.id}",
                user_id=order.user_id,
                source=data.get("traffic_source") or "Direct",
                metadata_json={"order_number": order.order_number, "total": total, "method": "cod"},
            )
        )
    else:
        payment_payload = create_payment_order(
            payable_now,
            receipt=order.order_number,
            notes={"order_number": order.order_number, "email": email},
        )
        if not payment_payload:
            db.session.rollback()
            return jsonify(error="Could not start payment. Your order was not placed."), 502
        order.razorpay_order_id = payment_payload["razorpay_order_id"]
        append_order_history(
            order,
            "pending_payment",
            f"Order ID generated. Awaiting payment of ₹{int(round(payable_now)):,}.",
            actor=email,
        )

    db.session.commit()

    payload = order.to_dict()
    if is_cod:
        update_msg = build_customer_status_update(
            order,
            status=order.status,
            custom_note="Cash on Delivery order confirmed. Please keep the exact amount ready on delivery.",
        )
        send_notification(
            "email",
            email,
            update_msg["subject"],
            update_msg["email_body"],
            related_order_number=order.order_number,
        )
        payload["whatsapp_update_url"] = update_msg["whatsapp_update_url"]

    return jsonify(
        {
            "order": payload,
            "payable_now": payable_now,
            "payment": payment_payload,
        }
    ), 201


@orders_bp.post("/orders/<order_number>/verify-payment")
@optional_auth
def verify_order_payment(order_number: str):
    order = Order.query.filter_by(order_number=order_number).with_for_update().first()
    if not order or (current_app.config["COOKIE_AUTH"] and not _is_order_owner_or_admin(order)):
        return jsonify({"error": "Order not found."}), 404

    if order.status in ("cancelled", "refunded") or not order.razorpay_order_id:
        return jsonify(error="Order is not awaiting an online payment."), 409
    # Idempotency guard: prevent double payment credit & double inventory deduction
    if order.payment_status == "paid" and order.status != "pending_payment":
        payload = order.to_dict()
        payload["whatsapp_update_url"] = build_customer_status_update(order)["whatsapp_update_url"]
        return jsonify({"order": payload, "verified": True, "already_verified": True})

    data = request.get_json(silent=True) or {}
    rzp_order_id = data.get("razorpay_order_id") or order.razorpay_order_id or ""
    rzp_payment_id = data.get("razorpay_payment_id") or ""
    signature = data.get("razorpay_signature") or ""

    if rzp_order_id != order.razorpay_order_id or not verify_payment_signature(rzp_order_id, rzp_payment_id, signature):
        return jsonify({"error": "Payment signature verification failed."}), 400

    # Server-authoritative installment amount (never trust arbitrary client tampering)
    expected_now = round(max(0.0, order.total_amount - order.balance_due - order.amount_paid), 2)
    if expected_now <= 0:
        expected_now = round(max(0.0, order.balance_due), 2)

    if not current_app.testing:
        from app.services.payments import captured
        if not captured(rzp_order_id, rzp_payment_id, expected_now):
            return jsonify(error="Payment capture pending. Check your orders before retrying."), 409
    paid_amount = expected_now
    order.razorpay_payment_id = rzp_payment_id
    order.amount_paid = round(min(order.total_amount, order.amount_paid + paid_amount), 2)
    order.balance_due = round(max(0.0, order.total_amount - order.amount_paid), 2)
    order.payment_status = "paid" if order.balance_due <= 0.5 else "partial"
    order.status = "preorder_waiting" if order.is_preorder else "confirmed"

    # Idempotently deduct inventory with StockMovement ledger entries
    deduct_order_inventory(order, reason="order_placed", actor_email=order.guest_email)

    append_order_history(
        order,
        order.status,
        f"Payment of ₹{int(round(paid_amount)):,} received ({rzp_payment_id})."
        + (f" Balance due: ₹{int(round(order.balance_due)):,}." if order.balance_due > 0 else ""),
        actor="payment_gateway",
    )

    db.session.add(
        AnalyticsEvent(
            event_type="purchase",
            session_id=data.get("session_id") or f"order-{order.id}",
            user_id=order.user_id,
            source=data.get("traffic_source") or "Direct",
            metadata_json={"order_number": order.order_number, "total": order.total_amount, "paid": order.amount_paid},
        )
    )
    db.session.commit()

    update_msg = build_customer_status_update(
        order,
        status=order.status,
        custom_note=f"Payment of ₹{int(round(paid_amount)):,} confirmed ({rzp_payment_id}).",
    )
    send_notification(
        "email",
        order.guest_email or "",
        update_msg["subject"],
        update_msg["email_body"],
        related_order_number=order.order_number,
    )

    payload = order.to_dict()
    payload["whatsapp_update_url"] = update_msg["whatsapp_update_url"]
    return jsonify({"order": payload, "verified": True})


@orders_bp.get("/orders/track")
@optional_auth
def track_order():
    order_number = (request.args.get("order_number") or "").strip().upper()
    contact = (request.args.get("contact") or "").strip()
    if not order_number:
        return jsonify({"error": "Please enter your order number."}), 400

    order = Order.query.filter_by(order_number=order_number).with_for_update().first()
    if not order or (current_app.config["COOKIE_AUTH"] and not _is_order_owner_or_admin(order)):
        return jsonify({"error": "No order found with that order number."}), 404

    verified = _is_order_owner_or_admin(order)
    if contact:
        if not _contact_matches_order(order, contact) and not verified:
            return jsonify({"error": "Email or phone does not match this order."}), 403
        verified = True

    # Protect PII: mask email, phone, and street address unless verified via contact/auth
    return jsonify({"order": order.to_dict(masked=not verified)})


@orders_bp.post("/orders/<order_number>/cancel")
@optional_auth
def cancel_order(order_number: str):
    order = Order.query.filter_by(order_number=order_number).with_for_update().first()
    if not order or (current_app.config["COOKIE_AUTH"] and not _is_order_owner_or_admin(order)):
        return jsonify({"error": "Order not found."}), 404
    if order.status in ("dispatched", "delivered", "cancelled", "refunded"):
        return jsonify({"error": f"Order cannot be cancelled in '{order.status}' status."}), 400

    data = request.get_json(silent=True) or {}
    contact = (data.get("contact") or "").strip()
    if not _is_order_owner_or_admin(order) and not _contact_matches_order(order, contact):
        return jsonify({"error": "Please sign in or provide the matching email/phone to cancel this order."}), 403

    reason = (data.get("reason") or "Cancelled by customer").strip()
    order.status = "cancelled"
    order.refund_reason = reason
    actor = g.current_user.email if g.current_user else (contact or "customer")

    restored = restore_order_inventory(order, reason="order_cancelled", actor_email=actor)
    note = f"Order cancelled: {reason}"
    if restored:
        note += f" ({sum(m.delta for m in restored)} unit(s) returned to inventory)."
    append_order_history(order, "cancelled", note, actor=actor)
    db.session.commit()

    if order.guest_email:
        update_msg = build_customer_status_update(order, status="cancelled", custom_note=note)
        send_notification(
            "email",
            order.guest_email,
            update_msg["subject"],
            update_msg["email_body"],
            related_order_number=order.order_number,
        )

    return jsonify({"order": order.to_dict()})


@orders_bp.post("/whatsapp/lead")
def log_whatsapp_lead():
    """Logs a WhatsApp ordering click so the admin team can view & convert it in one OMS."""
    data = request.get_json(silent=True) or {}
    product_id = data.get("product_id")
    product = db.session.get(Product, product_id) if product_id else None
    msg = (data.get("message") or "").strip() or (
        f"WhatsApp enquiry for {product.name}" if product else "General WhatsApp enquiry"
    )
    lead = SupportEnquiry(
        name=(data.get("name") or "WhatsApp Shopper").strip(),
        contact=(data.get("contact") or "WhatsApp Click").strip(),
        phone=(data.get("phone") or "").strip() or None,
        subject=f"WhatsApp Order Enquiry{f' — {product.name}' if product else ''}",
        message=msg,
        enquiry_type="whatsapp_lead",
        product_id=product.id if product else None,
        status="new",
    )
    db.session.add(lead)
    db.session.commit()
    return jsonify({"logged": True, "lead_id": lead.id}), 201

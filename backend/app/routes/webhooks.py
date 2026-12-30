import json
from flask import Blueprint, current_app, jsonify, request
from app.extensions import db
from app.models import AnalyticsEvent, Order
from app.services.inventory import deduct_order_inventory
from app.services.notifications import send_notification
from app.services.order_utils import append_order_history, build_customer_status_update
from app.services.payments import payment_mode, verify_webhook_signature

webhooks_bp = Blueprint("webhooks", __name__)


@webhooks_bp.post("/razorpay")
def razorpay_webhook():
    """Handles Razorpay server-to-server webhooks idempotently.

    Ensures paid orders are confirmed and inventory is deducted even if the
    customer closes their browser tab before the client calls /verify-payment.
    """
    if current_app.config.get("FLASK_ENV") == "production" and payment_mode() != "live":
        return jsonify({"error": "Live Razorpay credentials are not configured."}), 503

    if not (current_app.config.get("RAZORPAY_WEBHOOK_SECRET") or "").strip():
        return jsonify({"error": "Razorpay webhook secret is not configured."}), 503

    raw_body = request.get_data(cache=True)
    signature = request.headers.get("X-Razorpay-Signature", "")
    if not verify_webhook_signature(raw_body, signature):
        return jsonify({"error": "Invalid webhook signature."}), 400

    try:
        payload = json.loads(raw_body.decode("utf-8"))
    except Exception:
        return jsonify({"error": "Invalid JSON payload."}), 400

    event = payload.get("event") or ""
    if event not in ("payment.captured", "order.paid"):
        return jsonify({"received": True, "ignored_event": event}), 200

    payment_entity = (payload.get("payload") or {}).get("payment", {}).get("entity") or {}
    order_entity = (payload.get("payload") or {}).get("order", {}).get("entity") or {}
    rzp_order_id = payment_entity.get("order_id") or order_entity.get("id") or ""
    rzp_payment_id = payment_entity.get("id") or ""

    if current_app.config.get("FLASK_ENV") == "production" and (
        rzp_order_id.startswith("order_sim_") or rzp_payment_id.startswith("pay_sim_")
    ):
        return jsonify({"error": "Simulated payment identifiers are not accepted in production."}), 400

    if not rzp_order_id:
        return jsonify({"received": True, "status": "no_order_id"}), 200

    order = Order.query.filter_by(razorpay_order_id=rzp_order_id).first()
    if not order:
        return jsonify({"received": True, "status": "order_not_found"}), 200

    # Idempotency guard: if already settled by client verify-payment or earlier webhook
    if order.payment_status == "paid" and order.status != "pending_payment":
        return jsonify({"received": True, "already_processed": True, "order_number": order.order_number}), 200

    paid_paise = payment_entity.get("amount") or order_entity.get("amount_paid")
    if paid_paise:
        paid_inr = round(float(paid_paise) / 100.0, 2)
    else:
        paid_inr = round(max(0.0, order.total_amount - order.amount_paid), 2)

    if rzp_payment_id:
        order.razorpay_payment_id = rzp_payment_id
    order.amount_paid = round(min(order.total_amount, max(order.amount_paid, paid_inr)), 2)
    order.balance_due = round(max(0.0, order.total_amount - order.amount_paid), 2)
    order.payment_status = "paid" if order.balance_due <= 0.5 else "partial"
    order.status = "preorder_waiting" if order.is_preorder else "confirmed"

    deduct_order_inventory(order, reason="order_placed", actor_email="razorpay_webhook")
    append_order_history(
        order,
        order.status,
        f"Payment confirmed via Razorpay webhook ({event}, {rzp_payment_id or rzp_order_id}).",
        actor="razorpay_webhook",
    )
    db.session.add(
        AnalyticsEvent(
            event_type="purchase",
            session_id=f"wh-{order.id}",
            user_id=order.user_id,
            source="Razorpay Webhook",
            metadata_json={"order_number": order.order_number, "event": event, "total": order.total_amount},
        )
    )
    db.session.commit()

    if order.guest_email:
        update_msg = build_customer_status_update(
            order,
            status=order.status,
            custom_note=f"Payment of ₹{int(round(order.amount_paid)):,} verified automatically.",
        )
        send_notification(
            "email",
            order.guest_email,
            update_msg["subject"],
            update_msg["email_body"],
            related_order_number=order.order_number,
        )

    return jsonify({"received": True, "processed": True, "order_number": order.order_number}), 200

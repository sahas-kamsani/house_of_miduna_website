import hashlib
import hmac
import uuid
import requests
from flask import current_app


class PaymentServiceError(RuntimeError):
    """Raised when a required payment-provider operation cannot be completed."""


def _simulation_allowed() -> bool:
    return current_app.config.get("FLASK_ENV") != "production"


def payment_mode() -> str:
    if not current_app.config.get("RAZORPAY_ENABLED", False):
        return "unavailable" if not _simulation_allowed() else "test_simulation"
    auth = _razorpay_auth()
    if auth and auth[0].startswith("rzp_live_"):
        return "live"
    if auth:
        return "test"
    return "unavailable" if not _simulation_allowed() else "test_simulation"


def _razorpay_auth():
    key_id = current_app.config.get("RAZORPAY_KEY_ID")
    key_secret = current_app.config.get("RAZORPAY_KEY_SECRET")
    if key_id and key_secret:
        return (key_id, key_secret)
    return None


def create_payment_order(amount_inr: float, receipt: str, notes: dict | None = None):
    paise = int(round(amount_inr * 100))
    razorpay_enabled = bool(current_app.config.get("RAZORPAY_ENABLED", False))
    if not razorpay_enabled and not _simulation_allowed():
        raise PaymentServiceError("Razorpay payments are disabled in production.")
    auth = _razorpay_auth() if razorpay_enabled else None
    if not _simulation_allowed() and (not auth or not auth[0].startswith("rzp_live_")):
        raise PaymentServiceError("Live Razorpay credentials are required for production payments.")
    if auth:
        try:
            res = requests.post(
                "https://api.razorpay.com/v1/orders",
                auth=auth,
                json={
                    "amount": paise,
                    "currency": "INR",
                    "receipt": receipt[:40],
                    "notes": notes or {},
                },
                timeout=8,
            )
            if res.ok:
                data = res.json()
                order_id = data.get("id")
                if not order_id:
                    raise ValueError("Razorpay order response did not contain an order ID.")
                return {
                    "provider": "razorpay",
                    "mode": "live",
                    "key_id": auth[0],
                    "razorpay_order_id": order_id,
                    "amount_paise": paise,
                    "currency": "INR",
                }
            raise PaymentServiceError("Razorpay could not create the payment order.")
        except Exception as exc:
            if not _simulation_allowed():
                raise PaymentServiceError("Razorpay could not create the payment order.") from exc

    if not _simulation_allowed():
        raise PaymentServiceError("Razorpay credentials are required for production payments.")

    # Built-in simulation mode when Razorpay keys are not yet configured
    return {
        "provider": "razorpay",
        "mode": "test_simulation",
        "key_id": "rzp_test_hom_demo",
        "razorpay_order_id": f"order_sim_{uuid.uuid4().hex[:14]}",
        "amount_paise": paise,
        "currency": "INR",
    }


def verify_payment_signature(order_id: str, payment_id: str, signature: str) -> bool:
    is_simulated = order_id.startswith("order_sim_") or payment_id.startswith("pay_sim_")
    if is_simulated:
        return _simulation_allowed() and bool(order_id and payment_id)
    if not current_app.config.get("RAZORPAY_ENABLED", False):
        return False
    auth = _razorpay_auth()
    if not auth:
        if not _simulation_allowed():
            return False
        return bool(order_id and payment_id)
    if not _simulation_allowed() and not auth[0].startswith("rzp_live_"):
        return False
    secret = auth[1].encode("utf-8")
    body = f"{order_id}|{payment_id}".encode("utf-8")
    expected = hmac.new(secret, body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature or "")


def verify_webhook_signature(raw_body: bytes, signature: str) -> bool:
    """Verifies Razorpay webhook HMAC-SHA256 signature against the raw request payload."""
    webhook_secret = (current_app.config.get("RAZORPAY_WEBHOOK_SECRET") or "").strip()
    if not webhook_secret or not signature:
        return False
    expected = hmac.new(
        webhook_secret.encode("utf-8"), raw_body or b"", hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(expected, signature.strip())


def initiate_refund(payment_id: str, amount_inr: float, reason: str = "Customer cancellation"):
    razorpay_enabled = bool(current_app.config.get("RAZORPAY_ENABLED", False))
    auth = _razorpay_auth() if razorpay_enabled else None
    paise = int(round(amount_inr * 100))
    if not _simulation_allowed() and (
        not razorpay_enabled
        or not auth
        or not auth[0].startswith("rzp_live_")
        or not payment_id
        or payment_id.startswith("pay_sim_")
    ):
        raise PaymentServiceError("A valid Razorpay payment and production credentials are required for refunds.")
    if auth and payment_id and not payment_id.startswith("pay_sim_"):
        try:
            res = requests.post(
                f"https://api.razorpay.com/v1/payments/{payment_id}/refund",
                auth=auth,
                json={"amount": paise, "notes": {"reason": reason[:200]}},
                timeout=8,
            )
            if res.ok:
                data = res.json()
                return {"success": True, "refund_id": data.get("id"), "mode": "live"}
            return {"success": False, "error": res.text}
        except Exception as exc:
            return {"success": False, "error": str(exc)}
    return {
        "success": True,
        "refund_id": f"rfnd_sim_{uuid.uuid4().hex[:12]}",
        "mode": "test_simulation",
    }


def create_balance_payment_link(order_number: str, amount_inr: float, customer_name: str, email: str, phone: str):
    razorpay_enabled = bool(current_app.config.get("RAZORPAY_ENABLED", False))
    auth = _razorpay_auth() if razorpay_enabled else None
    paise = int(round(amount_inr * 100))
    if not _simulation_allowed() and (
        not razorpay_enabled or not auth or not auth[0].startswith("rzp_live_")
    ):
        raise PaymentServiceError("Razorpay credentials are required to create a production payment link.")
    if auth:
        try:
            res = requests.post(
                "https://api.razorpay.com/v1/payment_links",
                auth=auth,
                json={
                    "amount": paise,
                    "currency": "INR",
                    "description": f"Pre-order balance for {order_number} — House of Midhuna",
                    "customer": {
                        "name": customer_name,
                        "email": email or "customer@houseofmidhuna.com",
                        "contact": phone or "",
                    },
                    "notify": {"email": bool(email), "sms": False},
                    "reminder_enable": True,
                },
                timeout=8,
            )
            if res.ok:
                data = res.json()
                short_url = data.get("short_url")
                if short_url:
                    return short_url
            if not _simulation_allowed():
                raise PaymentServiceError("Razorpay could not create the balance payment link.")
        except Exception as exc:
            if not _simulation_allowed():
                raise PaymentServiceError("Razorpay could not create the balance payment link.") from exc
    if not _simulation_allowed():
        raise PaymentServiceError("Razorpay could not create the balance payment link.")
    frontend_url = current_app.config.get("FRONTEND_URL", "http://localhost:3000")
    return f"{frontend_url}/track-order?order={order_number}&pay_balance={int(round(amount_inr))}"

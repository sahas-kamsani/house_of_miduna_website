import hashlib
import hmac
import uuid
import requests
from flask import current_app


def _razorpay_auth():
    key_id = current_app.config.get("RAZORPAY_KEY_ID")
    key_secret = current_app.config.get("RAZORPAY_KEY_SECRET")
    if key_id and key_secret:
        return (key_id, key_secret)
    return None


def create_payment_order(amount_inr: float, receipt: str, notes: dict | None = None):
    paise = int(round(amount_inr * 100))
    auth = _razorpay_auth()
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
                return {
                    "provider": "razorpay",
                    "mode": "live",
                    "key_id": auth[0],
                    "razorpay_order_id": data["id"],
                    "amount_paise": paise,
                    "currency": "INR",
                }
        except Exception:
            pass

    if not current_app.testing:
        return None
    return {
        "provider": "razorpay",
        "mode": "test_simulation",
        "key_id": "rzp_test_hom_demo",
        "razorpay_order_id": f"order_sim_{uuid.uuid4().hex[:14]}",
        "amount_paise": paise,
        "currency": "INR",
    }


def verify_payment_signature(order_id: str, payment_id: str, signature: str) -> bool:
    auth = _razorpay_auth()
    if not auth or order_id.startswith("order_sim_"):
        return current_app.testing and bool(order_id and payment_id)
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
    auth = _razorpay_auth()
    paise = int(round(amount_inr * 100))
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
    if not current_app.testing:
        return {"success": False, "error": "Refund requires a live Razorpay transaction."}
    return {
        "success": True,
        "refund_id": f"rfnd_sim_{uuid.uuid4().hex[:12]}",
        "mode": "test_simulation",
    }


def create_balance_payment_link(order_number: str, amount_inr: float, customer_name: str, email: str, phone: str):
    auth = _razorpay_auth()
    paise = int(round(amount_inr * 100))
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
                return data.get("short_url")
        except Exception:
            pass
    if not current_app.testing:
        return None
    frontend_url = current_app.config.get("FRONTEND_URL", "http://localhost:3000")
    return f"{frontend_url}/track-order?order={order_number}&pay_balance={int(round(amount_inr))}"


def captured(order_id, payment_id, amount):
    import re
    if not _razorpay_auth() or not re.fullmatch(r"pay_[a-zA-Z0-9]+", payment_id):
        return False
    try:
        result = requests.get(f"https://api.razorpay.com/v1/payments/{payment_id}", auth=_razorpay_auth(), timeout=8)
        result.raise_for_status()
        data = result.json()
        return (data.get("status") == "captured" and data.get("currency") == "INR"
                and data.get("order_id") == order_id and data.get("amount") == round(amount * 100))
    except (requests.RequestException, ValueError):
        return False

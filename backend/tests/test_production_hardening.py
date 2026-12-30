import hashlib
import hmac
import json
import pytest
from app.config import validate_production_config
from app.models import NotificationLog, Order, Product, ProductVariant
from app.services.storage import is_cloud_storage_enabled


def test_production_config_fails_fast_on_defaults():
    with pytest.raises(RuntimeError) as exc:
        validate_production_config(
            {
                "FLASK_ENV": "production",
                "TESTING": False,
                "SECRET_KEY": "hom-dev-secret-change-in-production",
                "JWT_SECRET": "short",
                "ADMIN_PASSWORD": "MidhunaAdmin@2026",
            }
        )
    msg = str(exc.value)
    assert "SECRET_KEY" in msg
    assert "JWT_SECRET" in msg
    assert "ADMIN_PASSWORD" in msg


def test_production_config_accepts_strong_secrets():
    validate_production_config(
        {
            "FLASK_ENV": "production",
            "TESTING": False,
            "SECRET_KEY": "a" * 40,
            "JWT_SECRET": "b" * 40,
            "ADMIN_PASSWORD": "SuperStrong!Password2027",
        }
    )


def test_razorpay_webhook_verifies_signature_and_is_idempotent(app, client):
    secret = "whsec_test_secret_123456"
    app.config["RAZORPAY_WEBHOOK_SECRET"] = secret

    with app.app_context():
        p = Product.query.filter_by(sku="HOM-FRK-101").first()
        v = ProductVariant.query.filter_by(sku="HOM-FRK-101-M").first()
        pid, vid = p.id, v.id

    res = client.post(
        "/api/orders",
        json={
            "email": "wh@test.com",
            "payment_method": "razorpay_upi",
            "shipping_address": {
                "full_name": "Webhook Buyer",
                "phone": "+919848012345",
                "line1": "10 Banjara Hills",
                "city": "Hyderabad",
                "state": "Telangana",
                "pincode": "500034",
            },
            "items": [{"product_id": pid, "variant_id": vid, "quantity": 1}],
        },
    )
    assert res.status_code == 201
    order_no = res.get_json()["order"]["order_number"]
    rzp_order_id = res.get_json()["payment"]["razorpay_order_id"]

    payload = json.dumps(
        {
            "event": "payment.captured",
            "payload": {
                "payment": {
                    "entity": {
                        "id": "pay_live_wh_999",
                        "order_id": rzp_order_id,
                        "amount": int(round(res.get_json()["payable_now"] * 100)),
                    }
                }
            },
        }
    ).encode("utf-8")

    # Bad signature rejected
    bad = client.post(
        "/api/webhooks/razorpay",
        data=payload,
        content_type="application/json",
        headers={"X-Razorpay-Signature": "bad_sig"},
    )
    assert bad.status_code == 400

    # Valid signature confirms order & deducts stock
    good_sig = hmac.new(secret.encode("utf-8"), payload, hashlib.sha256).hexdigest()
    ok = client.post(
        "/api/webhooks/razorpay",
        data=payload,
        content_type="application/json",
        headers={"X-Razorpay-Signature": good_sig},
    )
    assert ok.status_code == 200
    assert ok.get_json()["processed"] is True

    with app.app_context():
        ord_row = Order.query.filter_by(order_number=order_no).first()
        assert ord_row.status == "confirmed"
        assert ord_row.payment_status == "paid"
        assert ProductVariant.query.filter_by(id=vid).first().stock_qty == 4
        assert NotificationLog.query.filter_by(related_order_number=order_no).count() == 1

    # Duplicate webhook delivery is idempotent (no double deduction)
    dup = client.post(
        "/api/webhooks/razorpay",
        data=payload,
        content_type="application/json",
        headers={"X-Razorpay-Signature": good_sig},
    )
    assert dup.status_code == 200
    assert dup.get_json()["already_processed"] is True
    with app.app_context():
        assert ProductVariant.query.filter_by(id=vid).first().stock_qty == 4


def test_storage_defaults_to_local_and_detects_s3(app):
    with app.app_context():
        assert is_cloud_storage_enabled() is False
        app.config["S3_BUCKET"] = "hom-media"
        app.config["S3_ACCESS_KEY_ID"] = "key"
        app.config["S3_SECRET_ACCESS_KEY"] = "secret"
        assert is_cloud_storage_enabled() is True

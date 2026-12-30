import hashlib
import hmac
import json
import pytest
from app.config import validate_production_config
from app.models import NotificationLog, Order, Product, ProductVariant, User
from app.services import payments
from app.services.payments import PaymentServiceError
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


def test_production_payment_order_requires_live_razorpay_credentials(app):
    app.config["FLASK_ENV"] = "production"
    app.config["RAZORPAY_ENABLED"] = True
    app.config["RAZORPAY_KEY_ID"] = ""
    app.config["RAZORPAY_KEY_SECRET"] = ""

    with app.app_context(), pytest.raises(PaymentServiceError):
        payments.create_payment_order(100, "HOM-TEST-ORDER")


def test_production_rejects_razorpay_test_credentials(app):
    app.config["FLASK_ENV"] = "production"
    app.config["RAZORPAY_ENABLED"] = True
    app.config["RAZORPAY_KEY_ID"] = "rzp_test_not_for_production"
    app.config["RAZORPAY_KEY_SECRET"] = "test-secret"

    with app.app_context(), pytest.raises(PaymentServiceError):
        payments.create_payment_order(100, "HOM-TEST-ORDER")


def test_production_payment_status_does_not_expose_demo_key(app, client):
    app.config["FLASK_ENV"] = "production"
    app.config["RAZORPAY_ENABLED"] = False
    app.config["RAZORPAY_KEY_ID"] = "rzp_live_not_enabled"
    app.config["RAZORPAY_KEY_SECRET"] = "live-secret"

    health = client.get("/api/health").get_json()
    storefront = client.get("/api/storefront/config").get_json()
    assert health["payments_mode"] == "unavailable"
    assert storefront["payments_mode"] == "unavailable"
    assert storefront["razorpay_key_id"] is None


def test_production_order_creation_rejects_disabled_razorpay_even_with_live_keys(app):
    app.config["FLASK_ENV"] = "production"
    app.config["RAZORPAY_ENABLED"] = False
    app.config["RAZORPAY_KEY_ID"] = "rzp_live_not_enabled"
    app.config["RAZORPAY_KEY_SECRET"] = "live-secret"

    with app.app_context(), pytest.raises(PaymentServiceError):
        payments.create_payment_order(100, "HOM-TEST-ORDER")


def test_production_razorpay_failure_does_not_create_simulated_order(app, monkeypatch):
    app.config["FLASK_ENV"] = "production"
    app.config["RAZORPAY_ENABLED"] = True
    app.config["RAZORPAY_KEY_ID"] = "rzp_live_test"
    app.config["RAZORPAY_KEY_SECRET"] = "live-secret"

    class FailedResponse:
        ok = False

    monkeypatch.setattr(payments.requests, "post", lambda *args, **kwargs: FailedResponse())
    with app.app_context(), pytest.raises(PaymentServiceError):
        payments.create_payment_order(100, "HOM-TEST-ORDER")


def test_simulated_payment_allowed_only_outside_production(app):
    app.config["FLASK_ENV"] = "development"
    app.config["RAZORPAY_KEY_ID"] = ""
    app.config["RAZORPAY_KEY_SECRET"] = ""
    with app.app_context():
        simulated = payments.create_payment_order(100, "HOM-TEST-ORDER")
        assert simulated["mode"] == "test_simulation"
        assert payments.verify_payment_signature(
            simulated["razorpay_order_id"], "pay_sim_test", ""
        )

    app.config["FLASK_ENV"] = "production"
    with app.app_context():
        assert not payments.verify_payment_signature("order_sim_test", "pay_sim_test", "")


def test_production_verification_requires_real_hmac_signature(app):
    secret = "live-secret"
    app.config["FLASK_ENV"] = "production"
    app.config["RAZORPAY_ENABLED"] = True
    app.config["RAZORPAY_KEY_ID"] = "rzp_live_test"
    app.config["RAZORPAY_KEY_SECRET"] = secret
    order_id = "order_live_test"
    payment_id = "pay_live_test"
    signature = hmac.new(
        secret.encode(), f"{order_id}|{payment_id}".encode(), hashlib.sha256
    ).hexdigest()

    with app.app_context():
        assert payments.verify_payment_signature(order_id, payment_id, signature)
        assert not payments.verify_payment_signature(order_id, payment_id, "invalid")
        assert not payments.verify_payment_signature("order_sim_test", "pay_sim_test", "")


def test_production_order_creation_rolls_back_if_razorpay_unavailable(app, client):
    app.config["FLASK_ENV"] = "production"
    with app.app_context():
        product = Product.query.filter_by(sku="HOM-FRK-101").first()
        variant = ProductVariant.query.filter_by(sku="HOM-FRK-101-M").first()
        product_id, variant_id = product.id, variant.id

    response = client.post(
        "/api/orders",
        json={
            "email": "launch@test.com",
            "payment_method": "razorpay_upi",
            "shipping_address": {
                "full_name": "Launch Buyer",
                "phone": "+919848012345",
                "line1": "10 Banjara Hills",
                "city": "Hyderabad",
                "state": "Telangana",
                "pincode": "500034",
            },
            "items": [{"product_id": product_id, "variant_id": variant_id, "quantity": 1}],
        },
    )

    assert response.status_code == 503
    with app.app_context():
        assert Order.query.count() == 0


def test_create_admin_cli_bootstraps_without_seed_and_rejects_existing_email(app):
    runner = app.test_cli_runner()
    result = runner.invoke(
        args=["create-admin"],
        input="launch-admin@test.com\nLaunch Admin\nProdOnly!Passphrase2027\nProdOnly!Passphrase2027\n",
    )
    assert result.exit_code == 0, result.output

    with app.app_context():
        admin = User.query.filter_by(email="launch-admin@test.com").one()
        assert admin.role == "admin"
        assert admin.password_hash != "ProdOnly!Passphrase2027"

    duplicate = runner.invoke(
        args=["create-admin"],
        input="launch-admin@test.com\nSecond Admin\nAnother!Password2027\nAnother!Password2027\n",
    )
    assert duplicate.exit_code != 0
    assert "already exists" in duplicate.output


def test_razorpay_webhook_verifies_signature_and_is_idempotent(app, client):
    secret = "whsec_test_secret_123456"
    app.config["FLASK_ENV"] = "development"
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

    mismatched = client.post(
        f"/api/orders/{order_no}/verify-payment",
        json={
            "razorpay_order_id": "order_sim_unlinked",
            "razorpay_payment_id": "pay_sim_12345",
            "razorpay_signature": "sim",
        },
    )
    assert mismatched.status_code == 400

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

    # A signed event must still not settle simulated identifiers in production.
    app.config["FLASK_ENV"] = "production"
    app.config["RAZORPAY_ENABLED"] = True
    app.config["RAZORPAY_KEY_ID"] = "rzp_live_test"
    app.config["RAZORPAY_KEY_SECRET"] = "live-secret"
    simulated_payload = json.dumps(
        {
            "event": "payment.captured",
            "payload": {
                "payment": {
                    "entity": {"id": "pay_sim_123", "order_id": "order_sim_123", "amount": 100}
                }
            },
        }
    ).encode("utf-8")
    simulated_sig = hmac.new(secret.encode("utf-8"), simulated_payload, hashlib.sha256).hexdigest()
    simulated = client.post(
        "/api/webhooks/razorpay",
        data=simulated_payload,
        content_type="application/json",
        headers={"X-Razorpay-Signature": simulated_sig},
    )
    assert simulated.status_code == 400
    app.config["FLASK_ENV"] = "development"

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

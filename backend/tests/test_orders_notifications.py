from app.models import NotificationLog, Product, ProductVariant, StockMovement


def _sample_address():
    return {
        "full_name": "Ananya Test",
        "phone": "+919848012345",
        "line1": "12 Jubilee Hills",
        "city": "Hyderabad",
        "state": "Telangana",
        "pincode": "500033",
    }


def test_sequential_order_id_payment_idempotency_and_tamper_guard(app, client, admin_headers):
    with app.app_context():
        p = Product.query.filter_by(sku="HOM-FRK-101").first()
        v = ProductVariant.query.filter_by(sku="HOM-FRK-101-M").first()
        pid, vid = p.id, v.id

    # Create prepaid website order with coupon SAVE10 (3000 - 300 + 79 shipping = 2779)
    create_res = client.post(
        "/api/orders",
        json={
            "email": "ananya@test.com",
            "payment_method": "razorpay_upi",
            "coupon_code": "SAVE10",
            "shipping_address": _sample_address(),
            "items": [{"product_id": pid, "variant_id": vid, "quantity": 2}],
        },
    )
    assert create_res.status_code == 201, create_res.get_json()
    order_no = create_res.get_json()["order"]["order_number"]
    assert order_no.startswith("HOM-")
    rzp_oid = create_res.get_json()["payment"]["razorpay_order_id"]

    # Stock is not deducted until payment succeeds
    with app.app_context():
        assert ProductVariant.query.filter_by(id=vid).first().stock_qty == 5

    # Attempt client-tampered paid_amount=1 -> server enforces authoritative amount
    verify = client.post(
        f"/api/orders/{order_no}/verify-payment",
        json={
            "razorpay_order_id": rzp_oid,
            "razorpay_payment_id": "pay_sim_12345",
            "razorpay_signature": "sim",
            "paid_amount": 1,
        },
    )
    assert verify.status_code == 200
    verified_order = verify.get_json()["order"]
    assert verified_order["payment_status"] == "paid"
    assert verified_order["amount_paid"] == verified_order["total_amount"]
    assert verified_order["balance_due"] == 0

    with app.app_context():
        assert ProductVariant.query.filter_by(id=vid).first().stock_qty == 3
        assert NotificationLog.query.filter_by(related_order_number=order_no).count() == 1
        assert StockMovement.query.filter_by(order_number=order_no).count() == 1

    # Idempotency: calling verify-payment again must NOT double-deduct stock
    verify2 = client.post(
        f"/api/orders/{order_no}/verify-payment",
        json={
            "razorpay_order_id": rzp_oid,
            "razorpay_payment_id": "pay_sim_12345",
            "razorpay_signature": "sim",
        },
    )
    assert verify2.status_code == 200
    assert verify2.get_json()["already_verified"] is True
    with app.app_context():
        assert ProductVariant.query.filter_by(id=vid).first().stock_qty == 3


def test_track_order_pii_masking_and_cancel_restocks(app, client):
    with app.app_context():
        p = Product.query.filter_by(sku="HOM-FRK-101").first()
        v = ProductVariant.query.filter_by(sku="HOM-FRK-101-M").first()
        pid, vid = p.id, v.id

    # COD is disabled and must be rejected with 400
    cod_blocked = client.post(
        "/api/orders",
        json={
            "email": "cod@test.com",
            "payment_method": "cod",
            "shipping_address": _sample_address(),
            "items": [{"product_id": pid, "variant_id": vid, "quantity": 2}],
        },
    )
    assert cod_blocked.status_code == 400

    res = client.post(
        "/api/orders",
        json={
            "email": "track@test.com",
            "payment_method": "razorpay_upi",
            "shipping_address": _sample_address(),
            "items": [{"product_id": pid, "variant_id": vid, "quantity": 2}],
        },
    )
    assert res.status_code == 201
    order_no = res.get_json()["order"]["order_number"]
    rzp_oid = res.get_json()["payment"]["razorpay_order_id"]

    # Confirm payment so inventory is deducted
    ver = client.post(
        f"/api/orders/{order_no}/verify-payment",
        json={"razorpay_order_id": rzp_oid, "razorpay_payment_id": "pay_sim_trk", "razorpay_signature": "sim"},
    )
    assert ver.status_code == 200
    assert ver.get_json()["order"]["whatsapp_update_url"].startswith("https://api.whatsapp.com/send")

    with app.app_context():
        assert ProductVariant.query.filter_by(id=vid).first().stock_qty == 3

    # Unverified track masks email/phone/address
    masked = client.get(f"/api/orders/track?order_number={order_no}").get_json()["order"]
    assert masked["masked"] is True
    assert "***" in masked["guest_email"]
    assert "line1" not in masked["shipping_address"]

    # Verified track reveals full details
    full = client.get(f"/api/orders/track?order_number={order_no}&contact=track@test.com").get_json()["order"]
    assert full["masked"] is False
    assert full["shipping_address"]["line1"] == "12 Jubilee Hills"

    # Unauthenticated cancel without matching contact is blocked
    blocked = client.post(f"/api/orders/{order_no}/cancel", json={"reason": "Test"})
    assert blocked.status_code == 403

    # Cancel with matching contact succeeds & restores stock
    ok = client.post(f"/api/orders/{order_no}/cancel", json={"contact": "track@test.com", "reason": "Changed mind"})
    assert ok.status_code == 200
    assert ok.get_json()["order"]["status"] == "cancelled"
    with app.app_context():
        assert ProductVariant.query.filter_by(id=vid).first().stock_qty == 5


def test_whatsapp_order_deducts_stock_and_notifies(app, client, admin_headers):
    with app.app_context():
        p = Product.query.filter_by(sku="HOM-FRK-101").first()
        v = ProductVariant.query.filter_by(sku="HOM-FRK-101-M").first()
        pid, vid = p.id, v.id

    res = client.post(
        "/api/admin/orders/whatsapp",
        headers=admin_headers,
        json={
            "customer_name": "Kavya WA",
            "phone": "+919866554433",
            "email": "kavya@test.com",
            "product_id": pid,
            "variant_id": vid,
            "quantity": 1,
            "amount_paid": 3000,
        },
    )
    assert res.status_code == 201
    order = res.get_json()["order"]
    assert order["source"] == "WHATSAPP"
    assert order["whatsapp_update_url"].startswith("https://api.whatsapp.com/send")

    with app.app_context():
        assert ProductVariant.query.filter_by(id=vid).first().stock_qty == 4

    # Admin sends custom update notification
    notify = client.post(
        f"/api/admin/orders/{order['id']}/notify",
        headers=admin_headers,
        json={"channel": "both", "message": "Ironed and packed carefully!"},
    )
    assert notify.status_code == 200
    assert "Ironed and packed carefully!" in notify.get_json()["whatsapp_message"]

    logs = client.get(f"/api/admin/orders/{order['id']}/notifications", headers=admin_headers).get_json()
    assert len(logs["notifications"]) >= 2

    # Refund with restock returns stock back to 5
    refund = client.post(
        f"/api/admin/orders/{order['id']}/refund",
        headers=admin_headers,
        json={"amount": 3000, "reason": "Returned", "restock": True},
    )
    assert refund.status_code == 200
    assert refund.get_json()["order"]["status"] == "refunded"
    with app.app_context():
        assert ProductVariant.query.filter_by(id=vid).first().stock_qty == 5


def test_preorder_advance_balance_link_and_insufficient_stock(app, client, admin_headers):
    with app.app_context():
        pre = Product.query.filter_by(sku="HOM-SAR-201").first()
        v_pre = ProductVariant.query.filter_by(sku="HOM-SAR-201-FS").first()
        ready = Product.query.filter_by(sku="HOM-FRK-101").first()
        v_low = ProductVariant.query.filter_by(sku="HOM-FRK-101-L").first()
        pre_id, v_pre_id = pre.id, v_pre.id
        ready_id, v_low_id = ready.id, v_low.id

    # Insufficient stock rejected (qty 5 > stock 2)
    fail = client.post(
        "/api/orders",
        json={
            "email": "shop@test.com",
            "payment_method": "razorpay_upi",
            "shipping_address": _sample_address(),
            "items": [{"product_id": ready_id, "variant_id": v_low_id, "quantity": 5}],
        },
    )
    assert fail.status_code == 400

    # Pre-orders always require full online payment (even if client sends payment_mode="advance")
    po = client.post(
        "/api/orders",
        json={
            "email": "pre@test.com",
            "payment_method": "razorpay_card",
            "shipping_address": _sample_address(),
            "items": [{"product_id": pre_id, "variant_id": v_pre_id, "quantity": 1, "payment_mode": "advance"}],
        },
    )
    assert po.status_code == 201
    po_data = po.get_json()
    assert po_data["payable_now"] == 6000.0  # full amount enforced (free shipping >= 3999)
    assert po_data["order"]["balance_due"] == 0.0

    # COD for pre-order must be rejected
    po_cod = client.post(
        "/api/orders",
        json={
            "email": "pre@test.com",
            "payment_method": "cod",
            "shipping_address": _sample_address(),
            "items": [{"product_id": pre_id, "variant_id": v_pre_id, "quantity": 1}],
        },
    )
    assert po_cod.status_code == 400

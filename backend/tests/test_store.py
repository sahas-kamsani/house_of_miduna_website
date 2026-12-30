from uuid import uuid4
import pytest
from app.models import ProductVariant, Order

HEADERS = {"X-Store-Request": "1"}


@pytest.fixture
def store(app):
    app.config.update(COOKIE_AUTH=True, GOOGLE_ONLY_ADMIN=True, GOOGLE_CLIENT_ID="test-client",
                      OWNER_ENROLLMENT_CODE="a" * 48)
    return app


def test_google_enrollment_and_revocation(store, client, monkeypatch):
    identity = dict(email=store.config["ADMIN_EMAIL"], sub="owner-1", aud="test-client", email_verified=True)

    def verify(token, request, audience):
        assert audience == "test-client"
        return identity

    monkeypatch.setattr("google.oauth2.id_token.verify_oauth2_token", verify)
    assert client.post("/api/auth/register", headers=HEADERS, json=identity).status_code == 403
    assert client.post("/api/auth/login", headers=HEADERS, json={
        "email": "admin@test.com", "password": "AdminPass@123"}).status_code == 403

    def google(code=""):
        return client.post("/api/auth/google", headers=HEADERS,
                           json={"credential": "test", "enrollment_code": code})

    assert google().status_code == 403
    identity["email_verified"] = False
    assert google("a"*48).status_code == 401
    identity["email_verified"] = True
    res = google("a"*48)
    assert res.status_code == 200 and "token" not in res.json
    assert "HttpOnly" in res.headers["Set-Cookie"]
    assert client.get("/api/admin/customers").status_code == 200
    cookie = client.get_cookie("hom_token", path="/api")
    assert client.post("/api/auth/logout", headers=HEADERS).status_code == 200
    client.set_cookie("hom_token", cookie.value, path="/api")
    assert client.get("/api/admin/customers").status_code == 401
    identity["sub"] = "owner-2"
    assert google("a"*48).status_code == 403
    identity["sub"] = "owner-1"
    assert google().status_code == 200
    identity.update(email="other@example.org", sub="other")
    assert google("a"*48).json["user"]["role"] == "customer"
    assert client.get("/api/admin/customers").status_code == 403


def test_checkout_and_privacy(store, client):
    address = dict(full_name="Buyer", phone="9000000000", line1="Sample road", city="Hyderabad",
                   state="Telangana", pincode="500001")
    variant = ProductVariant.query.filter_by(size="M").one()
    item = dict(product_id=variant.product_id, variant_id=variant.id, quantity=1, unit_price=1)
    payload = dict(checkout_key=str(uuid4()), payment_method="cod", items=[item], shipping_address=address)

    def submit():
        return client.post("/api/orders", headers=HEADERS, json=payload)

    assert submit().status_code == 401
    login = dict(email="customer@test.com", password="CustPass@123")
    assert client.post("/api/auth/login", json=login).status_code == 403
    assert client.post("/api/auth/login", headers={**HEADERS, "Origin": "https://other.test"}, json=login).status_code == 403
    assert client.post("/api/auth/login", headers=HEADERS, json=login).status_code == 200
    item["quantity"] = -1
    assert submit().status_code == 400
    item["quantity"] = 1
    created = submit()
    assert created.status_code == 201, created.json
    number = created.json["order"]["order_number"]
    assert number.startswith("HOM-") and created.json["order"]["total_amount"] >= 3000
    assert submit().json["order"]["order_number"] == number
    assert Order.query.count() == 1 and variant.stock_qty == 4
    tracking = f"/api/orders/track?order_number={number}&contact=customer@test.com"
    assert client.get(tracking).status_code == 200
    other = store.test_client()
    assert other.get(tracking).status_code == 404
    user = other.post("/api/auth/register", headers=HEADERS, json={
        "email": "other@test.com", "password": "another-password", "full_name": "Other", "role": "admin"})
    assert user.json["user"]["role"] == "customer"
    assert other.get(tracking).status_code == 404
    assert other.post(f"/api/orders/{number}/cancel", headers=HEADERS,
                      json={"contact": "customer@test.com"}).status_code in (401, 403, 404)
    assert client.post(f"/api/orders/{number}/cancel", headers=HEADERS, json={}).status_code == 200
    assert variant.stock_qty == 5


def test_unpaid_reservation_releases_once(store, client, monkeypatch):
    from datetime import datetime, timedelta, timezone
    from app.store import expire_reservations
    from app.extensions import db
    from app.models import Coupon

    store.config["TESTING"] = False
    login = dict(email="customer@test.com", password="CustPass@123")
    assert client.post("/api/auth/login", headers=HEADERS, json=login).status_code == 200
    variant = ProductVariant.query.filter_by(size="M").one()
    payload = dict(
        items=[dict(product_id=variant.product_id, variant_id=variant.id, quantity=2)],
        payment_method="razorpay_upi", checkout_key=str(uuid4()), coupon_code="SAVE10",
        shipping_address=dict(full_name="Buyer", phone="9000000000", line1="Sample road",
                              city="Hyderabad", state="Telangana", pincode="500001"),
    )
    assert client.post("/api/orders", headers=HEADERS, json=payload).status_code == 503
    store.config.update(RAZORPAY_KEY_ID="test", RAZORPAY_KEY_SECRET="test", RAZORPAY_WEBHOOK_SECRET="test")
    monkeypatch.setattr("app.routes.orders.create_payment_order",
                        lambda *a, **kw: {"razorpay_order_id": "provider-id"})
    assert client.post("/api/orders", headers=HEADERS, json=payload).status_code == 201
    assert variant.stock_qty == 3
    assert expire_reservations() == 0
    order = Order.query.one()
    order.created_at = datetime.now(timezone.utc) - timedelta(minutes=31)
    db.session.commit()
    assert expire_reservations() == 1
    assert expire_reservations() == 0
    assert variant.stock_qty == 5 and order.status == "cancelled"
    assert Coupon.query.one().used_count == 0

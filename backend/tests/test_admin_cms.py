def test_category_crud_and_delete_guard(client, admin_headers):
    created = client.post(
        "/api/admin/categories",
        headers=admin_headers,
        json={"name": "Kurta Sets", "description": "Festive kurtas"},
    )
    assert created.status_code == 201
    cid = created.get_json()["category"]["id"]

    updated = client.put(
        f"/api/admin/categories/{cid}",
        headers=admin_headers,
        json={"name": "Designer Kurta Sets", "is_active": True},
    )
    assert updated.status_code == 200
    assert updated.get_json()["category"]["name"] == "Designer Kurta Sets"

    deleted = client.delete(f"/api/admin/categories/{cid}", headers=admin_headers)
    assert deleted.status_code == 200

    # Category with products cannot be deleted
    cats = client.get("/api/admin/categories", headers=admin_headers).get_json()["categories"]
    sarees_id = next(c["id"] for c in cats if c["slug"] == "sarees")
    blocked = client.delete(f"/api/admin/categories/{sarees_id}", headers=admin_headers)
    assert blocked.status_code == 400


def test_cms_settings_affect_shipping_and_order_prefix(client, admin_headers):
    upd = client.put(
        "/api/admin/content",
        headers=admin_headers,
        json={
            "content": {
                "order_prefix": "MDH",
                "free_shipping_threshold": 1000,
                "cod_fee": 75,
                "low_stock_threshold": 6,
            }
        },
    )
    assert upd.status_code == 200
    assert upd.get_json()["content"]["order_prefix"] == "MDH"

    ship = client.get("/api/shipping/pincode/500033?subtotal=1500&cod=true").get_json()
    assert ship["serviceable"] is True
    assert ship["shipping_charge"] == 0
    assert ship["cod_fee"] == 75

    ov = client.get("/api/admin/overview", headers=admin_headers).get_json()
    assert ov["kpis"]["low_stock_threshold"] == 6


def test_editable_product_tags_and_global_badge_defaults(client, admin_headers):
    # Global badge defaults via CMS
    cms = client.put(
        "/api/admin/content",
        headers=admin_headers,
        json={
            "content": {
                "badge_new_label": "Fresh Drop",
                "badge_discount_format": "{pct}% OFF",
                "badge_show_discount": True,
            }
        },
    )
    assert cms.status_code == 200
    assert cms.get_json()["content"]["badge_new_label"] == "Fresh Drop"
    assert cms.get_json()["content"]["badge_discount_format"] == "{pct}% OFF"

    # Per-product discount badge text, toggle & custom tags
    prods = client.get("/api/admin/products", headers=admin_headers).get_json()["products"]
    pid = prods[0]["id"]
    upd = client.put(
        f"/api/admin/products/{pid}",
        headers=admin_headers,
        json={
            "show_discount_badge": False,
            "discount_badge_text": "FESTIVE DEAL",
            "custom_badges": ["Pure Silk", "Limited Run"],
        },
    )
    assert upd.status_code == 200
    p = upd.get_json()["product"]
    assert p["show_discount_badge"] is False
    assert p["discount_badge_text"] == "FESTIVE DEAL"
    assert p["custom_badges"] == ["Pure Silk", "Limited Run"]


def test_upload_path_traversal_blocked(client, admin_headers):
    res = client.get("/api/uploads/../../config.py")
    assert res.status_code == 404
    res_del = client.delete("/api/uploads/../../config.py", headers=admin_headers)
    assert res_del.status_code == 404


def test_security_status_and_orders_csv(client, admin_headers):
    sec = client.get("/api/admin/security/status", headers=admin_headers)
    assert sec.status_code == 200
    assert "brute_force_lockout" in sec.get_json()

    csv_res = client.get("/api/admin/export/orders.csv", headers=admin_headers)
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.content_type


def test_delete_product_with_references_preserves_history(app, client, admin_headers):
    from app.extensions import db
    from app.models import (
        AnalyticsEvent,
        Cart,
        CartItem,
        Order,
        OrderItem,
        Product,
        StockMovement,
        SupportEnquiry,
        User,
        WishlistItem,
    )

    with app.app_context():
        product = Product.query.first()
        assert product is not None
        variant = product.variants[0]
        user = User.query.first()
        product_id = product.id
        variant_id = variant.id

        cart = Cart(session_id="del-test-session", user_id=user.id)
        db.session.add(cart)
        db.session.flush()
        db.session.add(CartItem(cart_id=cart.id, product_id=product_id, variant_id=variant_id, quantity=1))
        db.session.add(WishlistItem(user_id=user.id, product_id=product_id))
        db.session.add(
            AnalyticsEvent(event_type="product_view", session_id="del-test-session", product_id=product_id)
        )
        db.session.add(
            SupportEnquiry(name="Test", message="Sizing question", product_id=product_id)
        )
        order = Order(
            order_number="HOM-DEL-TEST-001",
            source="WEBSITE",
            customer_name="Test Buyer",
            shipping_address_json={"city": "Hyderabad"},
            subtotal=product.base_price,
            total_amount=product.base_price,
        )
        db.session.add(order)
        db.session.flush()
        db.session.add(
            OrderItem(
                order_id=order.id,
                product_id=product_id,
                variant_id=variant_id,
                product_name=product.name,
                unit_price=product.base_price,
                quantity=1,
                line_total=product.base_price,
            )
        )
        db.session.add(
            StockMovement(
                product_id=product_id,
                variant_id=variant_id,
                delta=-1,
                qty_before=10,
                qty_after=9,
                reason="order_placed",
            )
        )
        db.session.commit()

    res = client.delete(f"/api/admin/products/{product_id}", headers=admin_headers)
    assert res.status_code == 200
    assert res.get_json() == {"deleted": True}

    with app.app_context():
        assert db.session.get(Product, product_id) is None
        assert WishlistItem.query.filter_by(product_id=product_id).count() == 0
        assert CartItem.query.filter_by(product_id=product_id).count() == 0
        oi = OrderItem.query.join(Order).filter(Order.order_number == "HOM-DEL-TEST-001").first()
        assert oi is not None
        assert oi.product_id is None
        assert oi.variant_id is None

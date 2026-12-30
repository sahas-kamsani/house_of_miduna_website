from app.models import ProductVariant


def test_inventory_snapshot_and_alerts(client, admin_headers):
    res = client.get("/api/admin/inventory", headers=admin_headers)
    assert res.status_code == 200
    data = res.get_json()
    assert data["summary"]["total_skus"] == 3
    assert data["summary"]["low_stock_skus"] == 1  # HOM-FRK-101-L has qty=2 <= threshold=3
    assert data["summary"]["preorder_skus"] == 1

    low = client.get("/api/admin/inventory?status=low_stock", headers=admin_headers).get_json()
    assert len(low["items"]) == 1
    assert low["items"][0]["sku"] == "HOM-FRK-101-L"


def test_inventory_adjust_and_audit_ledger(app, client, admin_headers):
    with app.app_context():
        var = ProductVariant.query.filter_by(sku="HOM-FRK-101-M").first()
        vid = var.id

    res = client.post(
        "/api/admin/inventory/adjust",
        headers=admin_headers,
        json={"variant_id": vid, "delta": 4, "reason": "restock", "note": "New loom batch"},
    )
    assert res.status_code == 200
    assert res.get_json()["variant"]["stock_qty"] == 9
    assert res.get_json()["movement"]["delta"] == 4

    # Negative stock must be rejected
    bad = client.post(
        "/api/admin/inventory/adjust",
        headers=admin_headers,
        json={"variant_id": vid, "delta": -999, "reason": "damage"},
    )
    assert bad.status_code == 400

    # Movement ledger records the restock
    mvs = client.get(f"/api/admin/inventory/movements?variant_id={vid}", headers=admin_headers).get_json()
    assert len(mvs["movements"]) == 1
    assert mvs["movements"][0]["qty_before"] == 5
    assert mvs["movements"][0]["qty_after"] == 9


def test_product_update_preserves_variant_ids(app, client, admin_headers):
    with app.app_context():
        var = ProductVariant.query.filter_by(sku="HOM-FRK-101-M").first()
        pid, vid = var.product_id, var.id

    res = client.put(
        f"/api/admin/products/{pid}",
        headers=admin_headers,
        json={
            "base_price": 3200,
            "variants": [
                {"id": vid, "size": "M", "color": "Red", "sku": "HOM-FRK-101-M", "stock_qty": 12},
            ],
        },
    )
    assert res.status_code == 200
    with app.app_context():
        kept = ProductVariant.query.filter_by(id=vid).first()
        deactivated = ProductVariant.query.filter_by(sku="HOM-FRK-101-L").first()
        assert kept is not None and kept.stock_qty == 12 and kept.is_active is True
        assert deactivated is not None and deactivated.is_active is False


def test_inventory_csv_export(client, admin_headers):
    res = client.get("/api/admin/export/inventory.csv", headers=admin_headers)
    assert res.status_code == 200
    assert "text/csv" in res.content_type
    text = res.data.decode("utf-8")
    assert "HOM-FRK-101-M" in text
    assert "Low Stock Threshold" in text

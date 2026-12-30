"""One-time import of the published collection, independent of demonstration fixtures."""
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from app.extensions import db
from app.models import Category, Product, ProductVariant, PolicyPage, Order, Coupon, SiteSetting, Faq
from app.services.order_utils import append_order_history
from app.services.inventory import restore_order_inventory


def initialize():
    if SiteSetting.query.filter_by(key="catalog_initialized").first():
        return
    if Product.query.first() or Category.query.first():
        raise RuntimeError("Database already contains products or categories. Review before importing.")
    catalog = Path(__file__).resolve().parents[2] / "pages-site" / "catalog.json"
    categories = {}
    for row in json.loads(catalog.read_text()):
        name = row["category"]
        if name not in categories:
            categories[name] = Category(name=name, slug=name.lower(), display_order=len(categories))
        images = row["images"][:1] if name == "Sarees" else row["images"]
        item = Product(
            name=row["name"], sku=row["sku"], slug=row["sku"].lower(), category=categories[name],
            description=row["fabric"], fabric_details=row["fabric"], base_price=row["price"],
            is_preorder=row["status"] == "Pre-order", is_featured=True,
            media_json=[{"url": img.replace("assets/", "/images/"), "type": "image"} for img in images],
        )
        db.session.add(item)
        for size in row["sizes"]:
            sku = row["sku"] + "-" + size.upper().replace(" ", "")
            db.session.add(ProductVariant(product=item, sku=sku, size=size, color=row["color"], stock_qty=0))
    for slug, title, body in [
        ("privacy-policy", "Privacy", "We use account, contact and shipping details to process purchases and provide order support."),
        ("terms-and-conditions", "Terms and conditions", "Please review your sizes, delivery address and order total before placing your order."),
        ("shipping-policy", "Shipping", "Delivery across India typically takes 10–15 days for ready stock. Confirm pre-order dates with us."),
        ("return-exchange-refund-policy", "Returns and exchanges", "Contact us with your order number for return or exchange assistance."),
    ]:
        db.session.add(PolicyPage(slug=slug, title=title, content_markdown=body+"\n\nContact varshitha@houseofmidhuna.com."))
    db.session.add(Faq(question="How do I track an order?", answer="Sign in, then open My Account and select your order number for tracking updates."))
    db.session.add(SiteSetting(key="catalog_initialized", value_json={"version": 1}))
    db.session.commit()


def expire_reservations():
    deadline = datetime.now(timezone.utc) - timedelta(minutes=30)
    pending = Order.query.filter_by(status="pending_payment", payment_status="pending", source="WEBSITE").filter(
        Order.created_at < deadline).with_for_update(skip_locked=True).all()
    for order in pending:
        restore_order_inventory(order, actor_email="reservation_timer")
        if order.coupon_code:
            coupon = Coupon.query.filter_by(code=order.coupon_code).with_for_update().first()
            if coupon:
                coupon.used_count = max(0, coupon.used_count-1)
        order.status = "cancelled"
        append_order_history(order, "cancelled", "Unpaid reservation expired after 30 minutes.")
    db.session.commit()
    return len(pending)

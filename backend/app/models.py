from datetime import datetime, timezone
from app.extensions import db


def utcnow():
    return datetime.now(timezone.utc)


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    phone = db.Column(db.String(32), nullable=True, index=True)
    alternate_phone = db.Column(db.String(32), nullable=True)
    full_name = db.Column(db.String(160), nullable=False)
    gender = db.Column(db.String(24), nullable=True)
    date_of_birth = db.Column(db.String(16), nullable=True)
    location = db.Column(db.String(120), nullable=True)
    preferred_size = db.Column(db.String(24), nullable=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(24), nullable=False, default="customer")  # customer | admin
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    magic_token = db.Column(db.String(128), nullable=True, index=True)
    magic_token_expires_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    addresses = db.relationship("Address", backref="user", lazy=True, cascade="all, delete-orphan")
    orders = db.relationship("Order", backref="user", lazy=True)
    wishlist_items = db.relationship("WishlistItem", backref="user", lazy=True, cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "email": self.email,
            "phone": self.phone,
            "alternate_phone": self.alternate_phone,
            "full_name": self.full_name,
            "gender": self.gender,
            "date_of_birth": self.date_of_birth,
            "location": self.location,
            "preferred_size": self.preferred_size,
            "role": self.role,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Address(db.Model):
    __tablename__ = "addresses"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    label = db.Column(db.String(40), default="Home")
    full_name = db.Column(db.String(160), nullable=False)
    phone = db.Column(db.String(32), nullable=False)
    line1 = db.Column(db.String(255), nullable=False)
    line2 = db.Column(db.String(255), nullable=True)
    city = db.Column(db.String(120), nullable=False)
    state = db.Column(db.String(120), nullable=False)
    pincode = db.Column(db.String(12), nullable=False)
    is_default = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "label": self.label,
            "full_name": self.full_name,
            "phone": self.phone,
            "line1": self.line1,
            "line2": self.line2,
            "city": self.city,
            "state": self.state,
            "pincode": self.pincode,
            "is_default": self.is_default,
        }


class Category(db.Model):
    __tablename__ = "categories"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    slug = db.Column(db.String(140), unique=True, nullable=False, index=True)
    description = db.Column(db.Text, nullable=True)
    image_url = db.Column(db.String(500), nullable=True)
    accent_color = db.Column(db.String(32), default="#8b3038")
    parent_id = db.Column(db.Integer, db.ForeignKey("categories.id"), nullable=True)
    display_order = db.Column(db.Integer, default=0)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow)

    subcategories = db.relationship(
        "Category",
        backref=db.backref("parent", remote_side=[id]),
        lazy=True,
    )

    def to_dict(self, include_children=False):
        data = {
            "id": self.id,
            "name": self.name,
            "slug": self.slug,
            "description": self.description,
            "image_url": self.image_url,
            "accent_color": self.accent_color,
            "parent_id": self.parent_id,
            "display_order": self.display_order,
            "is_active": self.is_active,
        }
        if include_children:
            data["subcategories"] = [
                c.to_dict(include_children=False)
                for c in sorted(self.subcategories, key=lambda x: x.display_order)
                if c.is_active
            ]
        return data


class Product(db.Model):
    __tablename__ = "products"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    slug = db.Column(db.String(220), unique=True, nullable=False, index=True)
    sku = db.Column(db.String(80), unique=True, nullable=False)
    category_id = db.Column(db.Integer, db.ForeignKey("categories.id"), nullable=False, index=True)
    collection_tag = db.Column(db.String(100), nullable=True)  # e.g., Heritage Bloom, Festive Edit
    description = db.Column(db.Text, nullable=False, default="")
    fabric_details = db.Column(db.Text, nullable=True)
    care_instructions = db.Column(db.Text, nullable=True)
    size_chart_json = db.Column(db.JSON, nullable=True)
    base_price = db.Column(db.Float, nullable=False)
    compare_at_price = db.Column(db.Float, nullable=True)
    delivery_days_min = db.Column(db.Integer, default=7)
    delivery_days_max = db.Column(db.Integer, default=10)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    is_new_arrival = db.Column(db.Boolean, default=False)
    is_bestseller = db.Column(db.Boolean, default=False)
    is_featured = db.Column(db.Boolean, default=False)
    is_preorder = db.Column(db.Boolean, default=False, index=True)
    preorder_dispatch_date = db.Column(db.String(40), nullable=True)
    preorder_advance_percent = db.Column(db.Integer, default=100)
    show_discount_badge = db.Column(db.Boolean, default=True, nullable=False)
    discount_badge_text = db.Column(db.String(60), nullable=True)
    custom_badges_json = db.Column(db.JSON, nullable=False, default=list)
    media_json = db.Column(db.JSON, nullable=False, default=list)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    category = db.relationship("Category", backref="products", lazy=True)
    variants = db.relationship("ProductVariant", backref="product", lazy=True, cascade="all, delete-orphan")
    reviews = db.relationship("Review", backref="product", lazy=True, cascade="all, delete-orphan")

    def to_dict(self, include_details=True):
        active_variants = [v for v in self.variants if v.is_active]
        total_stock = sum(v.stock_qty for v in active_variants)
        sizes = list(dict.fromkeys(v.size for v in active_variants))
        colors = []
        seen_colors = set()
        for v in active_variants:
            if v.color not in seen_colors:
                seen_colors.add(v.color)
                colors.append({"name": v.color, "hex": v.color_hex or "#79152a"})
        approved_reviews = [r for r in self.reviews if r.is_approved]
        avg_rating = (
            round(sum(r.rating for r in approved_reviews) / len(approved_reviews), 1)
            if approved_reviews
            else 0
        )

        media = self.media_json or []
        color_images = {}
        for m in media:
            c = (m.get("color") or "").strip()
            u = (m.get("url") or "").strip()
            if c and u and c not in color_images:
                color_images[c] = u
        primary_image = next(
            (m.get("url") for m in media if m.get("type", "image") == "image"),
            "/images/logo.png",
        )

        data = {
            "id": self.id,
            "name": self.name,
            "slug": self.slug,
            "sku": self.sku,
            "category_id": self.category_id,
            "category_name": self.category.name if self.category else None,
            "category_slug": self.category.slug if self.category else None,
            "collection_tag": self.collection_tag,
            "base_price": self.base_price,
            "compare_at_price": self.compare_at_price,
            "delivery_days_min": self.delivery_days_min,
            "delivery_days_max": self.delivery_days_max,
            "is_active": self.is_active,
            "is_new_arrival": self.is_new_arrival,
            "is_bestseller": self.is_bestseller,
            "is_featured": self.is_featured,
            "is_preorder": self.is_preorder,
            "preorder_dispatch_date": self.preorder_dispatch_date,
            "preorder_advance_percent": self.preorder_advance_percent,
            "show_discount_badge": True if self.show_discount_badge is None else bool(self.show_discount_badge),
            "discount_badge_text": self.discount_badge_text,
            "custom_badges": list(self.custom_badges_json or []),
            "primary_image": primary_image,
            "media": media,
            "total_stock": total_stock,
            "in_stock": total_stock > 0 or self.is_preorder,
            "sizes": sizes,
            "colors": colors,
            "color_images": color_images,
            "avg_rating": avg_rating,
            "review_count": len(approved_reviews),
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
        if include_details:
            data.update(
                {
                    "description": self.description,
                    "fabric_details": self.fabric_details,
                    "care_instructions": self.care_instructions,
                    "size_chart": self.size_chart_json,
                    "variants": [v.to_dict(self.base_price) for v in self.variants],
                }
            )
        return data


class ProductVariant(db.Model):
    __tablename__ = "product_variants"

    id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=False, index=True)
    size = db.Column(db.String(40), nullable=False)
    color = db.Column(db.String(60), nullable=False)
    color_hex = db.Column(db.String(20), nullable=True)
    sku = db.Column(db.String(100), nullable=False)
    price_override = db.Column(db.Float, nullable=True)
    stock_qty = db.Column(db.Integer, default=10, nullable=False)
    low_stock_threshold = db.Column(db.Integer, default=3, nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)

    def to_dict(self, base_price=None):
        return {
            "id": self.id,
            "product_id": self.product_id,
            "size": self.size,
            "color": self.color,
            "color_hex": self.color_hex,
            "sku": self.sku,
            "price_override": self.price_override,
            "effective_price": self.price_override if self.price_override is not None else base_price,
            "stock_qty": self.stock_qty,
            "low_stock_threshold": self.low_stock_threshold,
            "is_active": self.is_active,
        }


class WishlistItem(db.Model):
    __tablename__ = "wishlist_items"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=False, index=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow)

    product = db.relationship("Product", lazy=True)

    __table_args__ = (db.UniqueConstraint("user_id", "product_id", name="uq_user_product_wishlist"),)


class Cart(db.Model):
    __tablename__ = "carts"

    id = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(db.String(120), unique=True, nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True, index=True)
    email = db.Column(db.String(255), nullable=True)
    phone = db.Column(db.String(32), nullable=True)
    coupon_code = db.Column(db.String(50), nullable=True)
    status = db.Column(db.String(24), default="active", index=True)  # active | converted | abandoned
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    items = db.relationship("CartItem", backref="cart", lazy=True, cascade="all, delete-orphan")


class CartItem(db.Model):
    __tablename__ = "cart_items"

    id = db.Column(db.Integer, primary_key=True)
    cart_id = db.Column(db.Integer, db.ForeignKey("carts.id"), nullable=False, index=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=False)
    variant_id = db.Column(db.Integer, db.ForeignKey("product_variants.id"), nullable=True)
    quantity = db.Column(db.Integer, default=1, nullable=False)
    payment_mode = db.Column(db.String(20), default="full")  # full | advance
    added_at = db.Column(db.DateTime(timezone=True), default=utcnow)

    product = db.relationship("Product", lazy=True)
    variant = db.relationship("ProductVariant", lazy=True)


class Coupon(db.Model):
    __tablename__ = "coupons"

    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(50), unique=True, nullable=False, index=True)
    description = db.Column(db.String(255), nullable=True)
    discount_type = db.Column(db.String(20), nullable=False, default="percent")  # percent | flat
    value = db.Column(db.Float, nullable=False)
    min_order_amount = db.Column(db.Float, default=0)
    max_discount = db.Column(db.Float, nullable=True)
    usage_limit = db.Column(db.Integer, nullable=True)
    used_count = db.Column(db.Integer, default=0)
    applies_to_preorder = db.Column(db.Boolean, default=True)
    is_active = db.Column(db.Boolean, default=True)
    expires_at = db.Column(db.String(40), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "code": self.code,
            "description": self.description,
            "discount_type": self.discount_type,
            "value": self.value,
            "min_order_amount": self.min_order_amount,
            "max_discount": self.max_discount,
            "usage_limit": self.usage_limit,
            "used_count": self.used_count,
            "applies_to_preorder": self.applies_to_preorder,
            "is_active": self.is_active,
            "expires_at": self.expires_at,
        }


class Order(db.Model):
    __tablename__ = "orders"

    id = db.Column(db.Integer, primary_key=True)
    order_number = db.Column(db.String(40), unique=True, nullable=False, index=True)
    source = db.Column(db.String(20), nullable=False, default="WEBSITE", index=True)  # WEBSITE | WHATSAPP
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True, index=True)
    guest_email = db.Column(db.String(255), nullable=True, index=True)
    guest_phone = db.Column(db.String(32), nullable=True, index=True)
    customer_name = db.Column(db.String(160), nullable=False)
    shipping_address_json = db.Column(db.JSON, nullable=False)

    status = db.Column(db.String(40), nullable=False, default="pending_payment", index=True)
    payment_method = db.Column(db.String(40), nullable=False, default="razorpay_upi")
    payment_status = db.Column(db.String(30), nullable=False, default="pending")

    is_preorder = db.Column(db.Boolean, default=False, index=True)
    preorder_dispatch_date = db.Column(db.String(40), nullable=True)

    subtotal = db.Column(db.Float, nullable=False, default=0)
    discount_amount = db.Column(db.Float, nullable=False, default=0)
    coupon_code = db.Column(db.String(50), nullable=True)
    shipping_charge = db.Column(db.Float, nullable=False, default=0)
    total_amount = db.Column(db.Float, nullable=False, default=0)
    amount_paid = db.Column(db.Float, nullable=False, default=0)
    balance_due = db.Column(db.Float, nullable=False, default=0)

    razorpay_order_id = db.Column(db.String(120), nullable=True)
    razorpay_payment_id = db.Column(db.String(120), nullable=True)
    balance_payment_link = db.Column(db.String(500), nullable=True)

    refund_amount = db.Column(db.Float, default=0)
    refund_id = db.Column(db.String(120), nullable=True)
    refund_reason = db.Column(db.String(255), nullable=True)

    courier_name = db.Column(db.String(120), nullable=True)
    awb_number = db.Column(db.String(120), nullable=True)
    tracking_url = db.Column(db.String(500), nullable=True)
    estimated_delivery_text = db.Column(db.String(120), default="7–10 business days")

    notes = db.Column(db.Text, nullable=True)
    status_history_json = db.Column(db.JSON, default=list)
    inventory_deducted = db.Column(db.Boolean, default=False, nullable=False)
    inventory_restored = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, index=True)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    items = db.relationship("OrderItem", backref="order", lazy=True, cascade="all, delete-orphan")

    def to_dict(self, masked: bool = False):
        def _mask_email(val: str | None) -> str | None:
            if not val or "@" not in val:
                return val
            local, domain = val.split("@", 1)
            return f"{local[:2]}***@{domain}"

        def _mask_phone(val: str | None) -> str | None:
            if not val:
                return val
            digits = "".join(c for c in val if c.isdigit())
            return f"******{digits[-4:]}" if len(digits) >= 4 else "****"

        addr = self.shipping_address_json or {}
        if masked:
            safe_addr = {
                "city": addr.get("city", ""),
                "state": addr.get("state", ""),
                "pincode": addr.get("pincode", ""),
            }
        else:
            safe_addr = addr

        return {
            "id": self.id,
            "order_number": self.order_number,
            "source": self.source,
            "user_id": self.user_id,
            "guest_email": _mask_email(self.guest_email) if masked else self.guest_email,
            "guest_phone": _mask_phone(self.guest_phone) if masked else self.guest_phone,
            "customer_name": self.customer_name,
            "shipping_address": safe_addr,
            "status": self.status,
            "payment_method": self.payment_method,
            "payment_status": self.payment_status,
            "is_preorder": self.is_preorder,
            "preorder_dispatch_date": self.preorder_dispatch_date,
            "subtotal": round(self.subtotal, 2),
            "discount_amount": round(self.discount_amount, 2),
            "coupon_code": self.coupon_code,
            "shipping_charge": round(self.shipping_charge, 2),
            "total_amount": round(self.total_amount, 2),
            "amount_paid": round(self.amount_paid, 2),
            "balance_due": round(self.balance_due, 2),
            "razorpay_order_id": None if masked else self.razorpay_order_id,
            "razorpay_payment_id": None if masked else self.razorpay_payment_id,
            "balance_payment_link": self.balance_payment_link,
            "refund_amount": round(self.refund_amount or 0, 2),
            "refund_id": None if masked else self.refund_id,
            "refund_reason": self.refund_reason,
            "courier_name": self.courier_name,
            "awb_number": self.awb_number,
            "tracking_url": self.tracking_url,
            "estimated_delivery_text": self.estimated_delivery_text,
            "notes": None if masked else self.notes,
            "inventory_deducted": self.inventory_deducted,
            "inventory_restored": self.inventory_restored,
            "masked": masked,
            "status_history": self.status_history_json or [],
            "items": [i.to_dict() for i in self.items],
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class OrderItem(db.Model):
    __tablename__ = "order_items"

    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey("orders.id"), nullable=False, index=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=True)
    variant_id = db.Column(db.Integer, db.ForeignKey("product_variants.id"), nullable=True)
    product_name = db.Column(db.String(200), nullable=False)
    sku = db.Column(db.String(100), nullable=True)
    size = db.Column(db.String(40), nullable=True)
    color = db.Column(db.String(60), nullable=True)
    image_url = db.Column(db.String(500), nullable=True)
    unit_price = db.Column(db.Float, nullable=False)
    quantity = db.Column(db.Integer, nullable=False, default=1)
    line_total = db.Column(db.Float, nullable=False)
    is_preorder = db.Column(db.Boolean, default=False)
    payment_mode = db.Column(db.String(20), default="full")

    def to_dict(self):
        return {
            "id": self.id,
            "product_id": self.product_id,
            "variant_id": self.variant_id,
            "product_name": self.product_name,
            "sku": self.sku,
            "size": self.size,
            "color": self.color,
            "image_url": self.image_url,
            "unit_price": round(self.unit_price, 2),
            "quantity": self.quantity,
            "line_total": round(self.line_total, 2),
            "is_preorder": self.is_preorder,
            "payment_mode": self.payment_mode,
        }


class Review(db.Model):
    __tablename__ = "reviews"

    id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    author_name = db.Column(db.String(120), nullable=False)
    rating = db.Column(db.Integer, nullable=False)
    title = db.Column(db.String(160), nullable=True)
    comment = db.Column(db.Text, nullable=False)
    is_verified_purchase = db.Column(db.Boolean, default=False)
    is_approved = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "product_id": self.product_id,
            "product_name": self.product.name if self.product else None,
            "author_name": self.author_name,
            "rating": self.rating,
            "title": self.title,
            "comment": self.comment,
            "is_verified_purchase": self.is_verified_purchase,
            "is_approved": self.is_approved,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class AnalyticsEvent(db.Model):
    __tablename__ = "analytics_events"

    id = db.Column(db.Integer, primary_key=True)
    event_type = db.Column(db.String(40), nullable=False, index=True)
    session_id = db.Column(db.String(120), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    path = db.Column(db.String(255), nullable=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=True, index=True)
    category_id = db.Column(db.Integer, db.ForeignKey("categories.id"), nullable=True, index=True)
    source = db.Column(db.String(80), default="Direct")
    utm_source = db.Column(db.String(80), nullable=True)
    metadata_json = db.Column(db.JSON, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, index=True)


class SupportEnquiry(db.Model):
    __tablename__ = "support_enquiries"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(160), nullable=False)
    contact = db.Column(db.String(200), nullable=True)
    email = db.Column(db.String(255), nullable=True)
    phone = db.Column(db.String(32), nullable=True)
    subject = db.Column(db.String(200), nullable=True)
    message = db.Column(db.Text, nullable=False)
    enquiry_type = db.Column(db.String(32), default="contact")  # contact | whatsapp_lead | styling
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=True)
    status = db.Column(db.String(24), default="new")  # new | in_progress | resolved
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow)

    product = db.relationship("Product", lazy=True)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "contact": self.contact,
            "email": self.email,
            "phone": self.phone,
            "subject": self.subject,
            "message": self.message,
            "enquiry_type": self.enquiry_type,
            "product_id": self.product_id,
            "product_name": self.product.name if self.product else None,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class NewsletterSubscriber(db.Model):
    __tablename__ = "newsletter_subscribers"

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow)


class Faq(db.Model):
    __tablename__ = "faqs"

    id = db.Column(db.Integer, primary_key=True)
    question = db.Column(db.String(300), nullable=False)
    answer = db.Column(db.Text, nullable=False)
    category = db.Column(db.String(80), default="Orders & Shipping")
    display_order = db.Column(db.Integer, default=0)
    is_active = db.Column(db.Boolean, default=True)

    def to_dict(self):
        return {
            "id": self.id,
            "question": self.question,
            "answer": self.answer,
            "category": self.category,
            "display_order": self.display_order,
            "is_active": self.is_active,
        }


class PolicyPage(db.Model):
    __tablename__ = "policy_pages"

    id = db.Column(db.Integer, primary_key=True)
    slug = db.Column(db.String(100), unique=True, nullable=False, index=True)
    title = db.Column(db.String(160), nullable=False)
    content_markdown = db.Column(db.Text, nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "slug": self.slug,
            "title": self.title,
            "content_markdown": self.content_markdown,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class NotificationLog(db.Model):
    __tablename__ = "notification_logs"

    id = db.Column(db.Integer, primary_key=True)
    channel = db.Column(db.String(24), nullable=False)  # email | whatsapp
    recipient = db.Column(db.String(255), nullable=False)
    subject = db.Column(db.String(255), nullable=True)
    body = db.Column(db.Text, nullable=False)
    related_order_number = db.Column(db.String(40), nullable=True)
    status = db.Column(db.String(24), default="logged")
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "channel": self.channel,
            "recipient": self.recipient,
            "subject": self.subject,
            "body": self.body,
            "related_order_number": self.related_order_number,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class InstagramPost(db.Model):
    """Stores admin-added Instagram Reel/Video/Post URLs (official embeds) for @wardrobewins_3107."""
    __tablename__ = "instagram_posts"

    id = db.Column(db.Integer, primary_key=True)
    shortcode = db.Column(db.String(64), nullable=False, unique=True, index=True)
    permalink = db.Column(db.String(500), nullable=False)
    embed_url = db.Column(db.String(500), nullable=False)
    media_type = db.Column(db.String(24), nullable=False, default="reel")  # reel | video | image
    caption = db.Column(db.Text, nullable=True)
    thumbnail_url = db.Column(db.String(500), nullable=True)
    video_url = db.Column(db.String(500), nullable=True)
    display_order = db.Column(db.Integer, default=0)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "shortcode": self.shortcode,
            "permalink": self.permalink,
            "embed_url": self.embed_url,
            "media_type": self.media_type,
            "caption": self.caption or "",
            "thumbnail_url": self.thumbnail_url,
            "image_url": self.thumbnail_url or "/images/saree-kanjeevaram.jpg",
            "video_url": self.video_url,
            "display_order": self.display_order,
            "is_active": self.is_active,
            "is_video": self.media_type in ("reel", "video"),
            "source": "embed",
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class SiteSetting(db.Model):
    """Stores customizable banner, copy, contact & homepage CMS content edited by Admin."""
    __tablename__ = "site_settings"

    id = db.Column(db.Integer, primary_key=True)
    key = db.Column(db.String(100), unique=True, nullable=False, index=True)
    value_json = db.Column(db.JSON, nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class OrderSequence(db.Model):
    """Atomic per-year sequential order ID counter (e.g. HOM-2026-001007)."""
    __tablename__ = "order_sequences"

    id = db.Column(db.Integer, primary_key=True)
    year = db.Column(db.Integer, unique=True, nullable=False, index=True)
    last_number = db.Column(db.Integer, nullable=False, default=1000)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class LoginAttempt(db.Model):
    """DB-backed brute-force login lockout table (safe across multiple Gunicorn workers & restarts)."""
    __tablename__ = "login_attempts"

    id = db.Column(db.Integer, primary_key=True)
    key = db.Column(db.String(320), unique=True, nullable=False, index=True)
    fail_count = db.Column(db.Integer, nullable=False, default=0)
    locked_until = db.Column(db.DateTime(timezone=True), nullable=True)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class VisitorSession(db.Model):
    """Stores rich analytics metadata for every website visitor (anonymous & logged-in)."""
    __tablename__ = "visitor_sessions"

    id = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(db.String(120), unique=True, nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True, index=True)
    ip_address = db.Column(db.String(64), nullable=True)
    user_agent = db.Column(db.String(500), nullable=True)
    device_type = db.Column(db.String(32), nullable=True)  # desktop | mobile | tablet
    browser = db.Column(db.String(64), nullable=True)
    os_name = db.Column(db.String(64), nullable=True)
    referrer = db.Column(db.String(500), nullable=True)
    source = db.Column(db.String(80), default="Direct")
    utm_source = db.Column(db.String(80), nullable=True)
    landing_path = db.Column(db.String(255), nullable=True)
    last_path = db.Column(db.String(255), nullable=True)
    page_views = db.Column(db.Integer, default=1, nullable=False)
    first_seen_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    last_seen_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False, index=True)

    user = db.relationship("User", lazy=True)

    def to_dict(self):
        return {
            "id": self.id,
            "session_id": self.session_id,
            "user_id": self.user_id,
            "user_name": self.user.full_name if self.user else None,
            "user_email": self.user.email if self.user else None,
            "user_role": self.user.role if self.user else None,
            "ip_address": self.ip_address,
            "device_type": self.device_type or "desktop",
            "browser": self.browser or "Unknown",
            "os_name": self.os_name or "Unknown",
            "referrer": self.referrer,
            "source": self.source or "Direct",
            "utm_source": self.utm_source,
            "landing_path": self.landing_path or "/",
            "last_path": self.last_path or "/",
            "page_views": self.page_views,
            "first_seen_at": self.first_seen_at.isoformat() if self.first_seen_at else None,
            "last_seen_at": self.last_seen_at.isoformat() if self.last_seen_at else None,
        }


class StockMovement(db.Model):
    """Immutable inventory audit ledger tracking every stock change across orders & admin actions."""
    __tablename__ = "stock_movements"

    id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=True, index=True)
    variant_id = db.Column(db.Integer, db.ForeignKey("product_variants.id"), nullable=True, index=True)
    order_id = db.Column(db.Integer, db.ForeignKey("orders.id"), nullable=True, index=True)
    order_number = db.Column(db.String(40), nullable=True, index=True)
    sku = db.Column(db.String(100), nullable=True)
    delta = db.Column(db.Integer, nullable=False)
    qty_before = db.Column(db.Integer, nullable=False)
    qty_after = db.Column(db.Integer, nullable=False)
    reason = db.Column(db.String(40), nullable=False, index=True)
    note = db.Column(db.String(255), nullable=True)
    actor_email = db.Column(db.String(255), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, index=True)

    product = db.relationship("Product", lazy=True)
    variant = db.relationship("ProductVariant", lazy=True)

    def to_dict(self):
        return {
            "id": self.id,
            "product_id": self.product_id,
            "product_name": self.product.name if self.product else None,
            "variant_id": self.variant_id,
            "size": self.variant.size if self.variant else None,
            "color": self.variant.color if self.variant else None,
            "order_id": self.order_id,
            "order_number": self.order_number,
            "sku": self.sku or (self.variant.sku if self.variant else None),
            "delta": self.delta,
            "qty_before": self.qty_before,
            "qty_after": self.qty_after,
            "reason": self.reason,
            "note": self.note,
            "actor_email": self.actor_email,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

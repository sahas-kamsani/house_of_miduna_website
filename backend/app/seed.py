from datetime import datetime, timedelta, timezone
import random
from flask import current_app
from app.auth_utils import hash_password
from app.extensions import db
from app.models import (
    Address,
    AnalyticsEvent,
    Cart,
    CartItem,
    Category,
    Coupon,
    Faq,
    Order,
    OrderItem,
    PolicyPage,
    Product,
    ProductVariant,
    Review,
    SupportEnquiry,
    User,
)


def seed_database():
    if Category.query.first() is not None:
        return

    now = datetime.now(timezone.utc)

    # 1. Admin & Demo Customer Accounts
    admin = User(
        email=current_app.config["ADMIN_EMAIL"],
        phone="+919398062893",
        full_name="Varshitha (House of Midhuna)",
        password_hash=hash_password(current_app.config["ADMIN_PASSWORD"]),
        role="admin",
    )
    customer = User(
        email="ananya@example.com",
        phone="+919848012345",
        full_name="Ananya Reddy",
        password_hash=hash_password("Midhuna@123"),
        role="customer",
    )
    customer2 = User(
        email="priya.sharma@example.com",
        phone="+919900112233",
        full_name="Priya Sharma",
        password_hash=hash_password("Midhuna@123"),
        role="customer",
    )
    db.session.add_all([admin, customer, customer2])
    db.session.flush()

    db.session.add(
        Address(
            user_id=customer.id,
            label="Home",
            full_name="Ananya Reddy",
            phone="+919848012345",
            line1="Plot 42, Road No. 12, Banjara Hills",
            city="Hyderabad",
            state="Telangana",
            pincode="500034",
            is_default=True,
        )
    )

    # 2. Initial Categories (Sarees, Dresses, Frocks) + ready for unlimited subcategories
    sarees = Category(
        name="Sarees",
        slug="sarees",
        description="Handpicked Kanjeevaram, Banarasi organza & silk drapes woven for grace.",
        image_url="/images/saree-kanjeevaram.jpg",
        accent_color="#79152a",
        display_order=1,
    )
    dresses = Category(
        name="Dresses",
        slug="dresses",
        description="Airy cotton-linen pleated dresses with floral hand-embroidered yokes.",
        image_url="/images/hom-lime-gather-front.jpg",
        accent_color="#5a1d28",
        display_order=2,
    )
    frocks = Category(
        name="Frocks",
        slug="frocks",
        description="Festive lotus-motif pleated frocks finished with woven Paithani borders.",
        image_url="/images/hom-red-lotus-front.jpg",
        accent_color="#bc8247",
        display_order=3,
    )
    db.session.add_all([sarees, dresses, frocks])
    db.session.flush()

    # Subcategories demonstrating hierarchy
    db.session.add_all(
        [
            Category(name="Silk Sarees", slug="silk-sarees", parent_id=sarees.id, display_order=1, accent_color="#79152a"),
            Category(name="Organza Sarees", slug="organza-sarees", parent_id=sarees.id, display_order=2, accent_color="#a85a63"),
            Category(name="Festive Anarkalis", slug="festive-anarkalis", parent_id=frocks.id, display_order=1, accent_color="#bc8247"),
        ]
    )
    db.session.flush()

    default_size_chart = {
        "unit": "inches",
        "rows": [
            {"size": "XS", "bust": "32", "waist": "26", "hip": "35", "length": "46"},
            {"size": "S", "bust": "34", "waist": "28", "hip": "37", "length": "47"},
            {"size": "M", "bust": "36", "waist": "30", "hip": "39", "length": "48"},
            {"size": "L", "bust": "38", "waist": "32", "hip": "41", "length": "48"},
            {"size": "XL", "bust": "40", "waist": "34", "hip": "43", "length": "49"},
        ],
    }
    saree_size_chart = {
        "unit": "meters",
        "rows": [
            {"size": "Free Size", "bust": "Saree: 5.5 m", "waist": "Blouse piece: 0.85 m", "hip": "Width: 44 in", "length": "Unstitched blouse"},
        ],
    }

    # 3. Signature Product Catalog
    catalog_data = [
        {
            "name": "Heritage Wine Kanjeevaram Saree",
            "slug": "heritage-wine-kanjeevaram-saree",
            "sku": "HOM-SAR-001",
            "category_id": sarees.id,
            "collection_tag": "Heritage Bloom",
            "description": "A luminous deep burgundy Kanjeevaram silk saree finished with an antique gold zari border and woven pallu. Designed for weddings, receptions, and timeless heirloom styling.",
            "fabric_details": "100% Pure Kanjeevaram Mulberry Silk with tested antique gold zari. Weight: ~620g.",
            "care_instructions": "Dry clean only. Store folded in a breathable muslin bag away from direct sunlight and perfume.",
            "size_chart_json": saree_size_chart,
            "base_price": 8950,
            "compare_at_price": 10500,
            "is_new_arrival": True,
            "is_bestseller": True,
            "is_featured": True,
            "is_preorder": False,
            "media_json": [
                {"url": "/images/saree-kanjeevaram.jpg", "type": "image", "alt": "Heritage Wine Kanjeevaram Saree front drape"},
                {"url": "/images/saree-rose-banarasi.jpg", "type": "image", "alt": "Zari weave close-up detail"},
            ],
            "variants": [
                {"size": "Free Size", "color": "Deep Wine", "color_hex": "#79152a", "stock_qty": 9},
                {"size": "Free Size", "color": "Royal Plum", "color_hex": "#45151d", "stock_qty": 5},
            ],
        },
        {
            "name": "Rose-Wine Banarasi Organza Saree",
            "slug": "rose-wine-banarasi-organza-saree",
            "sku": "HOM-SAR-002",
            "category_id": sarees.id,
            "collection_tag": "Silk Drape",
            "description": "Feather-light Banarasi organza saree in dusty rose-wine with delicate floral zari butis. Available on limited loom pre-order with 50% advance booking.",
            "fabric_details": "Handloom Silk Organza with fine gold zari motifs. Includes matching tailored-ready blouse fabric.",
            "care_instructions": "Dry clean only. Steam lightly from reverse side; never wring.",
            "size_chart_json": saree_size_chart,
            "base_price": 6900,
            "compare_at_price": 7900,
            "is_new_arrival": True,
            "is_bestseller": False,
            "is_featured": True,
            "is_preorder": True,
            "preorder_dispatch_date": (now + timedelta(days=18)).strftime("%d %b %Y"),
            "preorder_advance_percent": 50,
            "media_json": [
                {"url": "/images/saree-rose-banarasi.jpg", "type": "image", "alt": "Rose-Wine Banarasi Organza Saree"},
                {"url": "/images/saree-kanjeevaram.jpg", "type": "image", "alt": "Styling drape inspiration"},
            ],
            "variants": [
                {"size": "Free Size", "color": "Rose Wine", "color_hex": "#a85a63", "stock_qty": 15},
            ],
        },
        {
            "name": "Lime Yellow Embroidered Gather Dress",
            "slug": "lime-yellow-embroidered-gather-dress",
            "sku": "HOM-DRS-001",
            "category_id": dresses.id,
            "collection_tag": "Daily Luxe",
            "description": "Sunlit lime yellow pleated dress featuring scalloped neckline trim and delicate floral yoke embroidery. Soft, breathable, and crafted for effortless all-day confidence.",
            "fabric_details": "Pure breathable cotton-linen slub with soft mul lining and artisanal floral embroidery.",
            "care_instructions": "Gentle cold hand wash separately inside-out. Dry in shade and light steam iron.",
            "size_chart_json": default_size_chart,
            "base_price": 2499,
            "compare_at_price": 2999,
            "is_new_arrival": True,
            "is_bestseller": True,
            "is_featured": True,
            "is_preorder": False,
            "media_json": [
                {"url": "/images/hom-lime-gather-front.jpg", "type": "image", "alt": "Lime Yellow Embroidered Gather Dress front view"},
                {"url": "/images/hom-lime-gather-flare.jpg", "type": "image", "alt": "Lime Yellow Embroidered Gather Dress flare view"},
                {"url": "/images/hom-lime-gather-detail.jpg", "type": "image", "alt": "Embroidered neckline and twirl detail"},
            ],
            "variants": [
                {"size": "XS", "color": "Lime Yellow", "color_hex": "#c9df35", "stock_qty": 4},
                {"size": "S", "color": "Lime Yellow", "color_hex": "#c9df35", "stock_qty": 8},
                {"size": "M", "color": "Lime Yellow", "color_hex": "#c9df35", "stock_qty": 11},
                {"size": "L", "color": "Lime Yellow", "color_hex": "#c9df35", "stock_qty": 7},
                {"size": "XL", "color": "Lime Yellow", "color_hex": "#c9df35", "stock_qty": 3},
            ],
        },
        {
            "name": "Leaf Green Embroidered Gather Dress",
            "slug": "leaf-green-embroidered-gather-dress",
            "sku": "HOM-DRS-002",
            "category_id": dresses.id,
            "collection_tag": "Daily Luxe",
            "description": "Vibrant leaf green gathered dress detailed with dainty floral beadwork across the yoke and airy three-quarter sleeves. Comfort-first elegance that feels special every day.",
            "fabric_details": "Soft handloom cotton-linen blend with delicate hand-embroidered yoke and cotton lining.",
            "care_instructions": "Gentle cold wash separately or dry clean. Iron lightly on reverse.",
            "size_chart_json": default_size_chart,
            "base_price": 2499,
            "compare_at_price": 2999,
            "is_new_arrival": True,
            "is_bestseller": True,
            "is_featured": True,
            "is_preorder": False,
            "media_json": [
                {"url": "/images/hom-leaf-gather-front.jpg", "type": "image", "alt": "Leaf Green Embroidered Gather Dress front view"},
                {"url": "/images/hom-leaf-gather-flare.jpg", "type": "image", "alt": "Leaf Green Embroidered Gather Dress flare view"},
            ],
            "variants": [
                {"size": "S", "color": "Leaf Green", "color_hex": "#5fa126", "stock_qty": 6},
                {"size": "M", "color": "Leaf Green", "color_hex": "#5fa126", "stock_qty": 9},
                {"size": "L", "color": "Leaf Green", "color_hex": "#5fa126", "stock_qty": 5},
                {"size": "XL", "color": "Leaf Green", "color_hex": "#5fa126", "stock_qty": 4},
            ],
        },
        {
            "name": "Vermilion Red Lotus Paithani Frock",
            "slug": "vermilion-red-lotus-paithani-frock",
            "sku": "HOM-FRK-001",
            "category_id": frocks.id,
            "collection_tag": "Heritage Bloom",
            "description": "Statement vermilion red silk pleated frock dotted with woven lotus motifs and finished with a luminous peacock-and-floral Paithani border and tailored back tie-up.",
            "fabric_details": "Rich tissue-cotton silk blend with authentic woven Paithani border and soft cotton lining.",
            "care_instructions": "Dry clean only. Store folded in a breathable muslin bag.",
            "size_chart_json": default_size_chart,
            "base_price": 3499,
            "compare_at_price": 4199,
            "is_new_arrival": True,
            "is_bestseller": True,
            "is_featured": True,
            "is_preorder": False,
            "media_json": [
                {"url": "/images/hom-red-lotus-front.jpg", "type": "image", "alt": "Vermilion Red Lotus Paithani Frock front view"},
                {"url": "/images/hom-red-lotus-back.jpg", "type": "image", "alt": "Back tie-up and lotus motif view"},
                {"url": "/images/hom-red-lotus-collage.jpg", "type": "image", "alt": "Full angle collage look"},
            ],
            "variants": [
                {"size": "S", "color": "Vermilion Red", "color_hex": "#d92b1d", "stock_qty": 6},
                {"size": "M", "color": "Vermilion Red", "color_hex": "#d92b1d", "stock_qty": 8},
                {"size": "L", "color": "Vermilion Red", "color_hex": "#d92b1d", "stock_qty": 5},
                {"size": "XL", "color": "Vermilion Red", "color_hex": "#d92b1d", "stock_qty": 3},
            ],
        },
        {
            "name": "Forest Green Lotus Paithani Frock",
            "slug": "forest-green-lotus-paithani-frock",
            "sku": "HOM-FRK-002",
            "category_id": frocks.id,
            "collection_tag": "Heritage Bloom",
            "description": "Deep forest green festive frock adorned with scattered colourful lotus weaves and a wide antique-gold peacock Paithani border. Available on pre-order with 50% advance booking.",
            "fabric_details": "Handloom tissue-cotton silk with woven lotus butis and full inner lining.",
            "care_instructions": "Dry clean only. Steam lightly on reverse side.",
            "size_chart_json": default_size_chart,
            "base_price": 3699,
            "compare_at_price": 4399,
            "is_new_arrival": True,
            "is_bestseller": True,
            "is_featured": True,
            "is_preorder": True,
            "preorder_dispatch_date": (now + timedelta(days=18)).strftime("%d %b %Y"),
            "preorder_advance_percent": 50,
            "media_json": [
                {"url": "/images/hom-forest-lotus-front.jpg", "type": "image", "alt": "Forest Green Lotus Paithani Frock front view"},
                {"url": "/images/hom-forest-lotus-flare.jpg", "type": "image", "alt": "Forest Green Lotus Paithani Frock flare detail"},
            ],
            "variants": [
                {"size": "XS", "color": "Forest Green", "color_hex": "#2f573d", "stock_qty": 8},
                {"size": "S", "color": "Forest Green", "color_hex": "#2f573d", "stock_qty": 10},
                {"size": "M", "color": "Forest Green", "color_hex": "#2f573d", "stock_qty": 10},
                {"size": "L", "color": "Forest Green", "color_hex": "#2f573d", "stock_qty": 8},
            ],
        },
    ]

    products = []
    for pdata in catalog_data:
        variants = pdata.pop("variants")
        p = Product(**pdata)
        db.session.add(p)
        db.session.flush()
        for i, v in enumerate(variants):
            db.session.add(
                ProductVariant(
                    product_id=p.id,
                    size=v["size"],
                    color=v["color"],
                    color_hex=v["color_hex"],
                    sku=f"{p.sku}-{v['size'].replace(' ', '')[:3].upper()}-{i+1}",
                    stock_qty=v["stock_qty"],
                )
            )
        products.append(p)

    # 4. Coupons
    db.session.add_all(
        [
            Coupon(
                code="MIDHUNA10",
                description="10% off your first order",
                discount_type="percent",
                value=10,
                min_order_amount=2500,
                max_discount=1500,
                usage_limit=200,
                used_count=14,
                applies_to_preorder=True,
                is_active=True,
            ),
            Coupon(
                code="FESTIVE500",
                description="Flat ₹500 off orders above ₹4,500",
                discount_type="flat",
                value=500,
                min_order_amount=4500,
                usage_limit=100,
                used_count=9,
                applies_to_preorder=True,
                is_active=True,
            ),
        ]
    )

    # 5. Customer Reviews
    db.session.add_all(
        [
            Review(
                product_id=products[0].id,
                user_id=customer.id,
                author_name="Ananya Reddy",
                rating=5,
                title="Heirloom quality drape!",
                comment="The wine shade and antique gold zari looked even richer in person. Received well within 12 days neatly packed in muslin.",
                is_verified_purchase=True,
            ),
            Review(
                product_id=products[2].id,
                user_id=customer2.id,
                author_name="Priya Sharma",
                rating=5,
                title="Effortless elegance",
                comment="Soft cotton-silk fabric, zero transparency, and the pleats fall beautifully. Already ordering the terracotta maxi next!",
                is_verified_purchase=True,
            ),
            Review(
                product_id=products[4].id,
                author_name="Divya Nair",
                rating=4,
                title="Gorgeous festive glow",
                comment="Wore this marigold frock to my sister's haldi — received so many compliments on the gota-patti flare.",
                is_verified_purchase=True,
            ),
            Review(
                product_id=products[1].id,
                author_name="Sravanthi K.",
                rating=5,
                title="Worth the pre-order wait",
                comment="Paid 50% advance seamlessly and received updates until dispatch. The organza sheen is breathtaking.",
                is_verified_purchase=True,
            ),
        ]
    )

    # 6. Sample Orders (Website + WhatsApp + Pre-Order) so Admin OMS is immediately rich
    sample_orders = [
        {
            "order_number": "HOM-2026-1001",
            "source": "WEBSITE",
            "user_id": customer.id,
            "guest_email": customer.email,
            "guest_phone": customer.phone,
            "customer_name": customer.full_name,
            "product": products[0],
            "size": "Free Size",
            "color": "Deep Wine",
            "status": "delivered",
            "payment_method": "razorpay_upi",
            "payment_status": "paid",
            "paid": 8950,
            "days_ago": 11,
            "courier": "Delhivery Air",
            "awb": "DEL984512340",
        },
        {
            "order_number": "HOM-2026-1002",
            "source": "WHATSAPP",
            "user_id": None,
            "guest_email": "kavya.m@example.com",
            "guest_phone": "+919866554433",
            "customer_name": "Kavya Menon",
            "product": products[4],
            "size": "M",
            "color": "Marigold Amber",
            "status": "dispatched",
            "payment_method": "whatsapp_manual",
            "payment_status": "paid",
            "paid": 5450,
            "days_ago": 6,
            "courier": "Blue Dart",
            "awb": "BD776621098",
        },
        {
            "order_number": "HOM-2026-1003",
            "source": "WEBSITE",
            "user_id": customer2.id,
            "guest_email": customer2.email,
            "guest_phone": customer2.phone,
            "customer_name": customer2.full_name,
            "product": products[1],
            "size": "Free Size",
            "color": "Rose Wine",
            "status": "preorder_waiting",
            "payment_method": "razorpay_card",
            "payment_status": "partial",
            "paid": 3450,
            "days_ago": 4,
            "courier": None,
            "awb": None,
        },
        {
            "order_number": "HOM-2026-1004",
            "source": "WEBSITE",
            "user_id": customer.id,
            "guest_email": customer.email,
            "guest_phone": customer.phone,
            "customer_name": customer.full_name,
            "product": products[2],
            "size": "M",
            "color": "Warm Ivory",
            "status": "processing",
            "payment_method": "razorpay_upi",
            "payment_status": "paid",
            "paid": 3750,
            "days_ago": 2,
            "courier": "Shiprocket",
            "awb": None,
        },
        {
            "order_number": "HOM-2026-1005",
            "source": "WHATSAPP",
            "user_id": None,
            "guest_email": "meera.r@example.com",
            "guest_phone": "+919000778899",
            "customer_name": "Meera Rao",
            "product": products[5],
            "size": "S",
            "color": "Champagne Gold",
            "status": "preorder_waiting",
            "payment_method": "whatsapp_manual",
            "payment_status": "partial",
            "paid": 3625,
            "days_ago": 1,
            "courier": None,
            "awb": None,
        },
        {
            "order_number": "HOM-2026-1006",
            "source": "WEBSITE",
            "user_id": None,
            "guest_email": "neha.v@example.com",
            "guest_phone": "+919849098765",
            "customer_name": "Neha Varma",
            "product": products[3],
            "size": "L",
            "color": "Terracotta Wine",
            "status": "confirmed",
            "payment_method": "cod",
            "payment_status": "pending",
            "paid": 0,
            "days_ago": 0,
            "courier": "Shiprocket",
            "awb": None,
        },
    ]

    for so in sample_orders:
        p = so["product"]
        created_at = now - timedelta(days=so["days_ago"], hours=random.randint(1, 8))
        total = p.base_price
        balance = max(0, total - so["paid"])
        order = Order(
            order_number=so["order_number"],
            source=so["source"],
            user_id=so["user_id"],
            guest_email=so["guest_email"],
            guest_phone=so["guest_phone"],
            customer_name=so["customer_name"],
            shipping_address_json={
                "full_name": so["customer_name"],
                "phone": so["guest_phone"],
                "line1": "24 Jubilee Enclave",
                "city": "Hyderabad",
                "state": "Telangana",
                "pincode": "500033",
            },
            status=so["status"],
            payment_method=so["payment_method"],
            payment_status=so["payment_status"],
            is_preorder=p.is_preorder,
            preorder_dispatch_date=p.preorder_dispatch_date,
            subtotal=total,
            discount_amount=0,
            shipping_charge=0,
            total_amount=total,
            amount_paid=so["paid"],
            balance_due=balance,
            courier_name=so["courier"],
            awb_number=so["awb"],
            tracking_url=f"https://shiprocket.co/tracking/{so['awb']}" if so["awb"] else None,
            estimated_delivery_text="10–15 business days",
            status_history_json=[
                {"status": "confirmed", "note": f"Order created via {so['source']}", "timestamp": created_at.isoformat()},
                {"status": so["status"], "note": "Latest status update.", "timestamp": (created_at + timedelta(hours=6)).isoformat()},
            ],
            created_at=created_at,
        )
        db.session.add(order)
        db.session.flush()
        db.session.add(
            OrderItem(
                order_id=order.id,
                product_id=p.id,
                product_name=p.name,
                sku=p.sku,
                size=so["size"],
                color=so["color"],
                image_url=p.media_json[0]["url"],
                unit_price=total,
                quantity=1,
                line_total=total,
                is_preorder=p.is_preorder,
                payment_mode="advance" if (p.is_preorder and balance > 0) else "full",
            )
        )

    # 7. Abandoned Cart sample
    ab_cart = Cart(
        session_id="sess-abandoned-demo-1",
        email="shreya.k@example.com",
        phone="+919700112244",
        status="abandoned",
        updated_at=now - timedelta(hours=5),
    )
    db.session.add(ab_cart)
    db.session.flush()
    db.session.add(CartItem(cart_id=ab_cart.id, product_id=products[0].id, quantity=1, payment_mode="full"))

    # 8. Sample WhatsApp Lead & Contact Enquiry
    db.session.add_all(
        [
            SupportEnquiry(
                name="Roshini G.",
                contact="+919123456789",
                phone="+919123456789",
                subject="WhatsApp Order Enquiry — Heritage Wine Kanjeevaram Saree",
                message="Interested in blouse stitching options with the Heritage Wine Kanjeevaram.",
                enquiry_type="whatsapp_lead",
                product_id=products[0].id,
                status="new",
            ),
            SupportEnquiry(
                name="Tejaswini Rao",
                contact="tejaswini@example.com",
                email="tejaswini@example.com",
                subject="Bridal Styling Consultation",
                message="Looking for 3 matching organza frocks for a sangeet evening.",
                enquiry_type="styling",
                status="in_progress",
            ),
        ]
    )

    # 9. FAQs
    db.session.add_all(
        [
            Faq(question="What is your delivery timeline across India?", answer="Standard orders are carefully quality-checked, packed, and delivered within 10–15 business days across serviceable Indian PIN codes. Pre-order pieces ship on the estimated dispatch date shown on the product page.", category="Orders & Shipping", display_order=1),
            Faq(question="How do pre-orders and advance payments work?", answer="You can reserve limited-run pre-order pieces by paying either 50% advance or the full amount online. We share status updates via email and send a balance payment link before dispatch.", category="Pre-Orders", display_order=2),
            Faq(question="Can I place my order directly on WhatsApp?", answer="Yes! Every product page features a WhatsApp ordering button pre-filled with the product name, SKU, size, colour, and price. Orders placed via WhatsApp are tracked inside our unified order system just like website orders.", category="WhatsApp Orders", display_order=3),
            Faq(question="Do you offer Cash on Delivery (COD)?", answer="Yes, COD is available on most ready-to-ship domestic orders across serviceable PIN codes (a small ₹49 handling fee applies). Pre-orders require online advance or full payment.", category="Payments", display_order=4),
            Faq(question="What is your return and exchange policy?", answer="Unworn pieces with original tags intact are eligible for size exchange or store credit/return within 7 days of delivery. An unboxing video is recommended for damaged-item claims.", category="Returns & Exchanges", display_order=5),
            Faq(question="How do I care for silk and organza garments?", answer="All pure silk, Kanjeevaram, Banarasi organza, and tissue pieces should be dry cleaned only and stored folded inside breathable muslin bags away from direct sunlight.", category="Care", display_order=6),
        ]
    )

    # 10. Legal Policy Pages (Editable from Admin CMS)
    policies = [
        (
            "privacy-policy",
            "Privacy Policy",
            "## Privacy Policy — House of Midhuna\n\n*Draft starter template — please review with your legal advisor prior to commercial launch.*\n\nHouse of Midhuna respects your privacy. We collect only the information needed to fulfill orders, provide styling support, and improve your shopping experience (name, email, phone number, shipping address, and order history).\n\n### Data Security\n- All checkout traffic is encrypted over HTTPS/SSL.\n- Card, UPI, and net banking credentials are processed securely via **Razorpay** and never stored on our servers.\n- We perform regular automated database backups and never sell customer personal data to third parties.\n\n### Contact\nFor privacy or data deletion requests, email **houseofmidhuna@gmail.com**.",
        ),
        (
            "terms-and-conditions",
            "Terms & Conditions",
            "## Terms & Conditions\n\n*Draft starter template — please review with your legal advisor prior to commercial launch.*\n\nBy accessing or purchasing from **House of Midhuna**, you agree to these terms:\n\n1. **Pricing & Availability:** All prices are listed in INR (₹). Product colours may vary slightly due to studio lighting and screen calibration.\n2. **Artisanal Variation:** Handloom sarees and embroidered pieces may show minor artisanal variations that reflect authentic craftsmanship.\n3. **Intellectual Property:** All logos, photography, designs, and brand copy belong exclusively to House of Midhuna.",
        ),
        (
            "shipping-policy",
            "Shipping Policy",
            "## Shipping & Delivery Policy\n\n- **Standard Delivery Timeline:** **10–15 business days** across India.\n- **Free Shipping:** Complimentary shipping on orders of **₹3,999 and above**. Standard zone-based shipping (₹79–₹149) applies below ₹3,999.\n- **PIN-Code Serviceability:** Verify serviceability and COD availability directly on any product page or checkout screen.\n- **Tracking:** Once dispatched via our courier partners (Delhivery, Blue Dart, Xpressbees), your AWB tracking link is emailed and updated in **Track Order** and **My Account**.\n- **Pre-Orders:** Estimated dispatch dates are displayed per product; delivery takes 10–15 days post dispatch.",
        ),
        (
            "return-exchange-refund-policy",
            "Return, Exchange & Refund Policy",
            "## Return, Exchange & Refund Policy\n\n- **Eligibility:** Unused, unwashed garments with intact tags may be requested for size exchange or return within **7 days of delivery**.\n- **Non-Returnable Items:** Custom-tailored pieces, stitched blouses, and final-sale clearance styles are exchange-only for sizing defects.\n- **Unboxing Video:** For damaged or incorrect item claims, please share a continuous unboxing video on WhatsApp (**+91 9398062893**) within 48 hours of delivery.\n- **Refund Timeline:** Approved prepaid refunds are issued back to the original Razorpay payment method within **5–7 business days** after quality inspection.",
        ),
        (
            "cancellation-policy",
            "Cancellation Policy",
            "## Cancellation Policy\n\n- **Ready-to-Ship Orders:** May be cancelled before dispatch from **My Account** or by contacting WhatsApp support (**+91 9398062893**).\n- **Pre-Orders:** Can be cancelled within **24 hours** of placing the booking for a full refund. After production begins, cancellations may incur loom/embroidery deductions or convert to store credit.\n- Once an order has been dispatched with a courier AWB, it cannot be cancelled and follows our Return & Exchange Policy.",
        ),
    ]
    for slug, title, content in policies:
        db.session.add(PolicyPage(slug=slug, title=title, content_markdown=content))

    # 11. 14 Days of Realistic Analytics Events
    sources = ["Instagram", "Instagram", "Instagram", "Google Search", "Direct", "WhatsApp", "YouTube"]
    for day_offset in range(13, -1, -1):
        day_base = now - timedelta(days=day_offset)
        visits = random.randint(18, 42)
        for v in range(visits):
            sid = f"seed-{day_offset}-{v}"
            src = random.choice(sources)
            ts = day_base - timedelta(minutes=random.randint(0, 720))
            db.session.add(
                AnalyticsEvent(event_type="page_view", session_id=sid, path="/", source=src, created_at=ts)
            )
            if random.random() < 0.72:
                prod = random.choice(products)
                db.session.add(
                    AnalyticsEvent(
                        event_type="product_view",
                        session_id=sid,
                        path=f"/product/{prod.slug}",
                        product_id=prod.id,
                        category_id=prod.category_id,
                        source=src,
                        created_at=ts + timedelta(minutes=1),
                    )
                )
                db.session.add(
                    AnalyticsEvent(
                        event_type="category_view",
                        session_id=sid,
                        path=f"/shop?category={prod.category.slug}",
                        category_id=prod.category_id,
                        source=src,
                        created_at=ts + timedelta(minutes=1),
                    )
                )
                if random.random() < 0.25:
                    db.session.add(
                        AnalyticsEvent(
                            event_type="add_to_cart",
                            session_id=sid,
                            product_id=prod.id,
                            category_id=prod.category_id,
                            source=src,
                            created_at=ts + timedelta(minutes=2),
                        )
                    )
                if random.random() < 0.14:
                    db.session.add(
                        AnalyticsEvent(
                            event_type="whatsapp_click",
                            session_id=sid,
                            product_id=prod.id,
                            source=src,
                            created_at=ts + timedelta(minutes=2),
                        )
                    )

    db.session.commit()

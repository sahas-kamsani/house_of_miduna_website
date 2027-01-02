from flask import Blueprint, current_app, g, jsonify, request
from sqlalchemy import or_
from sqlalchemy.orm import joinedload, selectinload
from app.auth_utils import optional_auth
from app.extensions import db
from app.models import Category, Order, OrderItem, Product, Review
from app.services.payments import payment_mode
from app.services.whatsapp import build_product_order_message, build_whatsapp_url

catalog_bp = Blueprint("catalog", __name__)


@catalog_bp.get("/storefront/config")
def storefront_config():
    is_production = current_app.config.get("FLASK_ENV") == "production"
    configured_key_id = current_app.config.get("RAZORPAY_KEY_ID") or ""
    client_key_id = (
        configured_key_id
        if not is_production or payment_mode() == "live"
        else None
    )
    from app.services.instagram import get_configured_instagram_handle

    ig_handle = get_configured_instagram_handle()
    return jsonify(
        {
            "brand_name": "House of Midhuna",
            "tagline": "Dress Your Confidence",
            "whatsapp_number": current_app.config["WHATSAPP_NUMBER"],
            "support_email": current_app.config["SUPPORT_EMAIL"],
            "instagram_handle": ig_handle,
            "instagram_url": f"https://www.instagram.com/{ig_handle}/",
            "youtube_url": current_app.config["YOUTUBE_URL"],
            "delivery_window": "7–10 days",
            "free_shipping_threshold": 3999,
            "payments_mode": payment_mode(),
            "razorpay_key_id": client_key_id or (None if is_production else "rzp_test_hom_demo"),
        }
    )


@catalog_bp.get("/categories")
def list_categories():
    include_sub = request.args.get("tree", "true").lower() == "true"
    if include_sub:
        roots = (
            Category.query.options(selectinload(Category.subcategories))
            .filter_by(parent_id=None, is_active=True)
            .order_by(Category.display_order.asc(), Category.id.asc())
            .all()
        )
        return jsonify({"categories": [c.to_dict(include_children=True) for c in roots]})
    cats = (
        Category.query.filter_by(is_active=True)
        .order_by(Category.display_order.asc(), Category.id.asc())
        .all()
    )
    return jsonify({"categories": [c.to_dict(include_children=False) for c in cats]})


@catalog_bp.get("/products")
def list_products():
    q = Product.query.options(
        joinedload(Product.category),
        selectinload(Product.variants),
        selectinload(Product.reviews),
    ).filter_by(is_active=True)

    category_slug = (request.args.get("category") or "").strip()
    if category_slug and category_slug != "all":
        cat = Category.query.filter_by(slug=category_slug).first()
        if cat:
            cat_ids = [cat.id] + [c.id for c in cat.subcategories]
            q = q.filter(Product.category_id.in_(cat_ids))

    collection = (request.args.get("collection") or "").strip()
    if collection:
        q = q.filter(Product.collection_tag.ilike(f"%{collection}%"))

    if request.args.get("new_arrival") == "true":
        q = q.filter(Product.is_new_arrival.is_(True))
    if request.args.get("bestseller") == "true":
        q = q.filter(Product.is_bestseller.is_(True))
    if request.args.get("featured") == "true":
        q = q.filter(Product.is_featured.is_(True))
    if request.args.get("preorder") == "true":
        q = q.filter(Product.is_preorder.is_(True))

    search = (request.args.get("q") or "").strip()
    if search:
        like = f"%{search}%"
        q = q.filter(
            or_(
                Product.name.ilike(like),
                Product.description.ilike(like),
                Product.fabric_details.ilike(like),
                Product.collection_tag.ilike(like),
                Product.sku.ilike(like),
            )
        )

    min_price = request.args.get("min_price", type=float)
    max_price = request.args.get("max_price", type=float)
    if min_price is not None:
        q = q.filter(Product.base_price >= min_price)
    if max_price is not None:
        q = q.filter(Product.base_price <= max_price)

    sort = request.args.get("sort", "newest")
    if sort == "price_asc":
        q = q.order_by(Product.base_price.asc())
    elif sort == "price_desc":
        q = q.order_by(Product.base_price.desc())
    elif sort == "bestseller":
        q = q.order_by(Product.is_bestseller.desc(), Product.created_at.desc())
    else:
        q = q.order_by(Product.created_at.desc())

    products = q.all()

    # Post-filter by variant size/color/in_stock
    size = (request.args.get("size") or "").strip()
    color = (request.args.get("color") or "").strip().lower()
    in_stock_only = request.args.get("in_stock") == "true"

    results = []
    for p in products:
        serialized = p.to_dict(include_details=False)
        if size and size not in serialized["sizes"]:
            continue
        if color and not any(c["name"].lower() == color for c in serialized["colors"]):
            continue
        if in_stock_only and not serialized["in_stock"]:
            continue
        results.append(serialized)

    # Facet values for filter sidebar (reuse loaded products when unfiltered to avoid extra DB round-trips)
    is_filtered = any(
        [
            category_slug and category_slug != "all",
            collection,
            request.args.get("new_arrival") == "true",
            request.args.get("bestseller") == "true",
            request.args.get("featured") == "true",
            request.args.get("preorder") == "true",
            search,
            min_price is not None,
            max_price is not None,
        ]
    )
    facet_products = (
        Product.query.options(selectinload(Product.variants))
        .filter_by(is_active=True)
        .all()
        if is_filtered
        else products
    )
    all_sizes = sorted({v.size for prod in facet_products for v in prod.variants if v.is_active})
    all_colors = sorted({v.color for prod in facet_products for v in prod.variants if v.is_active})

    return jsonify(
        {
            "products": results,
            "total": len(results),
            "facets": {"sizes": all_sizes, "colors": all_colors},
        }
    )


@catalog_bp.get("/products/<slug>")
def get_product(slug: str):
    product = (
        Product.query.options(
            joinedload(Product.category),
            selectinload(Product.variants),
            selectinload(Product.reviews),
        )
        .filter_by(slug=slug, is_active=True)
        .first()
    )
    if not product:
        return jsonify({"error": "Product not found"}), 404

    data = product.to_dict(include_details=True)
    reviews = (
        Review.query.filter_by(product_id=product.id, is_approved=True)
        .order_by(Review.created_at.desc())
        .all()
    )
    data["reviews"] = [r.to_dict() for r in reviews]

    related = (
        Product.query.options(
            joinedload(Product.category),
            selectinload(Product.variants),
            selectinload(Product.reviews),
        )
        .filter(
            Product.is_active.is_(True),
            Product.id != product.id,
        )
        .order_by(
            (Product.category_id == product.category_id).desc(),
            Product.is_bestseller.desc(),
        )
        .limit(4)
        .all()
    )
    data["related_products"] = [r.to_dict(include_details=False) for r in related]

    frontend_url = current_app.config["FRONTEND_URL"]
    msg = build_product_order_message(
        product_name=product.name,
        sku=product.sku,
        price=product.base_price,
        is_preorder=product.is_preorder,
        dispatch_date=product.preorder_dispatch_date,
        product_url=f"{frontend_url}/product/{product.slug}",
    )
    data["whatsapp_url"] = build_whatsapp_url(msg)
    return jsonify({"product": data})


@catalog_bp.post("/products/<slug>/reviews")
@optional_auth
def create_review(slug: str):
    product = Product.query.filter_by(slug=slug, is_active=True).first()
    if not product:
        return jsonify({"error": "Product not found"}), 404

    data = request.get_json(silent=True) or {}
    rating = data.get("rating")
    comment = (data.get("comment") or "").strip()
    title = (data.get("title") or "").strip()
    author_name = (
        g.current_user.full_name
        if g.current_user
        else (data.get("author_name") or "").strip()
    )

    if not isinstance(rating, int) or rating < 1 or rating > 5:
        return jsonify({"error": "Rating must be between 1 and 5."}), 400
    if not author_name:
        return jsonify({"error": "Your name is required."}), 400
    if len(comment) < 5:
        return jsonify({"error": "Please share a short review comment."}), 400

    verified = False
    if g.current_user:
        verified = (
            db.session.query(OrderItem.id)
            .join(Order, Order.id == OrderItem.order_id)
            .filter(
                Order.user_id == g.current_user.id,
                OrderItem.product_id == product.id,
                Order.status.in_(["confirmed", "processing", "dispatched", "delivered"]),
            )
            .first()
            is not None
        )

    review = Review(
        product_id=product.id,
        user_id=g.current_user.id if g.current_user else None,
        author_name=author_name,
        rating=rating,
        title=title or None,
        comment=comment,
        is_verified_purchase=verified,
        is_approved=True,
    )
    db.session.add(review)
    db.session.commit()
    return jsonify({"review": review.to_dict()}), 201


@catalog_bp.get("/instagram/feed")
def instagram_feed():
    from app.services.instagram import get_combined_instagram_feed
    return jsonify(get_combined_instagram_feed())


@catalog_bp.get("/content")
def public_site_content():
    from app.services.content import get_site_content
    return jsonify({"content": get_site_content()})

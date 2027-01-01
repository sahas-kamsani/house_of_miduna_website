from sqlalchemy.orm.attributes import flag_modified
from app.extensions import db
from app.models import SiteSetting

DEFAULT_SITE_CONTENT = {
    "announcement_text": "Delivery across India · 7–10 days · Sarees · Dresses · Frocks",
    "marquee_items": [
        "New Arrivals",
        "Sarees",
        "Dresses",
        "Frocks",
        "Pre-Orders",
        "Ethnic Wear",
        "Western Wear",
        "Fusion",
        "Daily Wear",
        "Fashion · Beauty · Travel",
        "@Varshithagoud3107",
        "Dress Your Confidence",
    ],
    "hero_eyebrow": "House of Midhuna",
    "hero_line1": "Dress Your",
    "hero_highlight": "Confidence",
    "hero_sub": "Wear who you are — beautifully.",
    "hero_lead": "Ethnic wear, western styles, fusion looks, and daily essentials — designed for women who want elegance that travels with them, wherever they are.",
    "hero_cta1": "Explore Collections",
    "hero_cta2": "Chat on WhatsApp",
    "logo_url": "/images/logo.png",
    "hero_image": "/images/saree-kanjeevaram.jpg",
    "cat1_image": "/images/hom-red-lotus-front.jpg",
    "cat2_image": "/images/hom-lime-gather-front.jpg",
    "cat3_image": "/images/hom-forest-lotus-front.jpg",
    "cat4_image": "/images/hom-leaf-gather-front.jpg",
    "lookbook1_image": "/images/hom-red-lotus-front.jpg",
    "lookbook2_image": "/images/hom-forest-lotus-flare.jpg",
    "lookbook3_image": "/images/hom-lime-gather-flare.jpg",
    "lookbook4_image": "/images/hom-leaf-gather-flare.jpg",
    "yt_avatar_image": "/images/logo.png",
    "yt_thumb_image": "https://i.ytimg.com/vi/Jkh462sY4P0/hqdefault.jpg",
    "hero_stat1_value": "4",
    "hero_stat1_label": "Style worlds",
    "hero_stat2_value": "7–10d",
    "hero_stat2_label": "India delivery",
    "hero_stat3_value": "1:1",
    "hero_stat3_label": "Personal styling",
    "categories_eyebrow": "Discover",
    "categories_title": "What we offer",
    "categories_lead": "Four worlds of style — one house of confidence.",
    "collections_eyebrow": "Shop",
    "collections_title": "Featured collections",
    "collections_lead": "Order online directly or enquire on WhatsApp for sizes, colours & shipping.",
    "about_eyebrow": "Our story",
    "about_title": "By Varshitha",
    "about_body": "At House of Midhuna, we love seeing a familiar detail in a new setting. A woven Paithani border swings at the hem of a frock. Lotus motifs catch the light as you turn.",
    "about_body2": "From a silk saree for a wedding to a gathered dress for Sunday lunch, our collection brings those details into the moments you dress for.",
    "about_quote": "Dress Your Confidence.",
    "about_cite": "Wear who you are — beautifully.",
    "cta_eyebrow": "Ready when you are",
    "cta_title": "Dress Your Confidence",
    "cta_lead": "Message us for the latest drops, sizes, pre-orders, and fast India delivery.",
    "contact_title": "Contact House of Midhuna",
    "contact_lead": "Orders, styling queries, and collaborations — we'd love to hear from you.",
    "whatsapp_number": "919398062893",
    "support_email": "houseofmidhuna@gmail.com",
    "delivery_text": "India (7–10 days)",
    "free_shipping_threshold": 3999,
    "cod_fee": 49,
    "low_stock_threshold": 3,
    "order_prefix": "HOM",
    "gst_percent": 0,
    "dispatch_city": "Hyderabad, Telangana",
    "business_hours": "Mon–Sat · 10:00 AM – 7:00 PM IST",
    "store_address": "Jubilee Hills, Hyderabad, Telangana 500033",
    "instagram_handle": "wardrobewins_3107",
    "youtube_url": "https://www.youtube.com/@Varshithagoud3107",
    "seo_title": "House of Midhuna | Dress Your Confidence",
    "seo_description": "Premium Indian women's ethnic wear — Kanjeevaram sarees, embroidered dresses, festive Paithani frocks, and limited pre-orders delivered across India.",
    "badge_new_label": "New",
    "badge_bestseller_label": "Bestseller",
    "badge_preorder_label": "Pre-Order",
    "badge_show_discount": True,
    "badge_discount_format": "-{pct}%",
}


def get_site_content() -> dict:
    row = SiteSetting.query.filter_by(key="site_content").first()
    if not row or not isinstance(row.value_json, dict):
        return dict(DEFAULT_SITE_CONTENT)
    merged = dict(DEFAULT_SITE_CONTENT)
    merged.update(row.value_json)
    return merged


def save_site_content(updates: dict) -> dict:
    current = get_site_content()
    for key, val in updates.items():
        if key in DEFAULT_SITE_CONTENT:
            current[key] = val
    row = SiteSetting.query.filter_by(key="site_content").first()
    if row:
        row.value_json = dict(current)
        flag_modified(row, "value_json")
    else:
        row = SiteSetting(key="site_content", value_json=dict(current))
        db.session.add(row)
    db.session.commit()
    return current


def reset_site_content() -> dict:
    row = SiteSetting.query.filter_by(key="site_content").first()
    if row:
        row.value_json = dict(DEFAULT_SITE_CONTENT)
        flag_modified(row, "value_json")
    else:
        db.session.add(SiteSetting(key="site_content", value_json=dict(DEFAULT_SITE_CONTENT)))
    db.session.commit()
    return dict(DEFAULT_SITE_CONTENT)

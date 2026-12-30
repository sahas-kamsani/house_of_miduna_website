from flask import Blueprint, g, jsonify, request
from app.auth_utils import optional_auth
from app.extensions import db
from app.models import AnalyticsEvent

analytics_bp = Blueprint("analytics", __name__)

ALLOWED_EVENTS = {
    "page_view",
    "product_view",
    "category_view",
    "add_to_cart",
    "remove_from_cart",
    "checkout_start",
    "purchase",
    "whatsapp_click",
    "search",
}


@analytics_bp.post("/event")
@optional_auth
def track_event():
    data = request.get_json(silent=True) or {}
    event_type = (data.get("event_type") or "").strip()
    if event_type not in ALLOWED_EVENTS:
        return jsonify({"error": "Unsupported event_type"}), 400

    session_id = (data.get("session_id") or "anon").strip()[:120]
    event = AnalyticsEvent(
        event_type=event_type,
        session_id=session_id,
        user_id=g.current_user.id if g.current_user else None,
        path=(data.get("path") or "")[:255],
        product_id=data.get("product_id"),
        category_id=data.get("category_id"),
        source=(data.get("source") or "Direct")[:80],
        utm_source=(data.get("utm_source") or None),
        metadata_json=data.get("metadata") or None,
    )
    db.session.add(event)
    db.session.commit()
    return jsonify({"tracked": True}), 201

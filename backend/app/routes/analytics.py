from datetime import datetime, timezone
from flask import Blueprint, current_app, g, jsonify, request
from app.auth_utils import optional_auth
from app.extensions import db
from app.models import AnalyticsEvent, VisitorSession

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


def _parse_user_agent(ua: str) -> tuple[str, str, str]:
    low = (ua or "").lower()
    if "ipad" in low or "tablet" in low:
        device = "tablet"
    elif "mobi" in low or "android" in low or "iphone" in low:
        device = "mobile"
    else:
        device = "desktop"

    if "edg/" in low:
        browser = "Edge"
    elif "chrome/" in low and "safari/" in low:
        browser = "Chrome"
    elif "firefox/" in low:
        browser = "Firefox"
    elif "safari/" in low:
        browser = "Safari"
    elif "instagram" in low:
        browser = "Instagram In-App"
    else:
        browser = "Other"

    if "windows" in low:
        os_name = "Windows"
    elif "iphone" in low or "ipad" in low or "ios" in low:
        os_name = "iOS"
    elif "mac os" in low or "macintosh" in low:
        os_name = "macOS"
    elif "android" in low:
        os_name = "Android"
    elif "linux" in low:
        os_name = "Linux"
    else:
        os_name = "Other"

    return device, browser, os_name


def _upsert_visitor(session_id: str, event_type: str, path: str, source: str, utm_source: str | None):
    if not session_id or session_id in ("ssr", "anon"):
        return
    try:
        ua = request.headers.get("User-Agent", "")[:500]
        ip = (request.headers.get("X-Forwarded-For", "").split(",")[0].strip() or request.remote_addr or "")[:64]
        referrer = (request.headers.get("Referer") or "")[:500] or None
        device, browser, os_name = _parse_user_agent(ua)
        now = datetime.now(timezone.utc)

        visitor = VisitorSession.query.filter_by(session_id=session_id).first()
        if not visitor:
            visitor = VisitorSession(
                session_id=session_id,
                user_id=g.current_user.id if g.current_user else None,
                ip_address=ip or None,
                user_agent=ua or None,
                device_type=device,
                browser=browser,
                os_name=os_name,
                referrer=referrer,
                source=source,
                utm_source=utm_source,
                landing_path=path or "/",
                last_path=path or "/",
                page_views=1,
                first_seen_at=now,
                last_seen_at=now,
            )
            db.session.add(visitor)
        else:
            if g.current_user and not visitor.user_id:
                visitor.user_id = g.current_user.id
            if path:
                visitor.last_path = path
            if event_type == "page_view":
                visitor.page_views = (visitor.page_views or 0) + 1
            if ip and not visitor.ip_address:
                visitor.ip_address = ip
            visitor.last_seen_at = now
    except Exception as exc:
        current_app.logger.warning("Visitor upsert failed for session %s: %s", session_id, exc)


@analytics_bp.post("/event")
@optional_auth
def track_event():
    data = request.get_json(silent=True) or {}
    event_type = (data.get("event_type") or "").strip()
    if event_type not in ALLOWED_EVENTS:
        return jsonify({"error": "Unsupported event_type"}), 400

    session_id = (data.get("session_id") or "anon").strip()[:120]
    path = (data.get("path") or "")[:255]
    source = (data.get("source") or "Direct")[:80]
    utm_source = data.get("utm_source") or None

    event = AnalyticsEvent(
        event_type=event_type,
        session_id=session_id,
        user_id=g.current_user.id if g.current_user else None,
        path=path,
        product_id=data.get("product_id"),
        category_id=data.get("category_id"),
        source=source,
        utm_source=utm_source,
        metadata_json=data.get("metadata") or None,
    )
    db.session.add(event)
    _upsert_visitor(session_id, event_type, path, source, utm_source)
    db.session.commit()
    return jsonify({"tracked": True}), 201

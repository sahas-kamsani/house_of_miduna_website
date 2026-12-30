from datetime import datetime, timezone
import re
from flask import current_app
from sqlalchemy.exc import IntegrityError
from app.extensions import db
from app.models import Order, OrderSequence
from app.services.content import get_site_content
from app.services.whatsapp import build_whatsapp_url


def get_order_prefix() -> str:
    try:
        raw = str(get_site_content().get("order_prefix") or "HOM")
        clean = re.sub(r"[^A-Z0-9]", "", raw.upper())[:6]
        return clean or "HOM"
    except Exception:
        return "HOM"


def generate_order_number() -> str:
    """Generates a sequential, human-readable Order ID like HOM-2026-001007.

    Uses OrderSequence with row-level locking (`FOR UPDATE` on PostgreSQL)
    so concurrent checkouts cannot collide across workers.
    """
    year = datetime.now(timezone.utc).year
    prefix = get_order_prefix()

    for _attempt in range(5):
        query = OrderSequence.query.filter_by(year=year)
        # SQLite ignores FOR UPDATE; PostgreSQL locks the row atomically until commit/rollback.
        dialect_name = db.session.get_bind().dialect.name if db.session.get_bind() else "sqlite"
        if dialect_name != "sqlite":
            query = query.with_for_update()

        seq = query.first()
        if not seq:
            max_num = 1000
            pattern = re.compile(rf"-{year}-(\d+)$")
            for (existing_num,) in db.session.query(Order.order_number).all():
                m = pattern.search(existing_num or "")
                if m:
                    max_num = max(max_num, int(m.group(1)))
            seq = OrderSequence(year=year, last_number=max_num)
            try:
                with db.session.begin_nested():
                    db.session.add(seq)
                    db.session.flush()
            except IntegrityError:
                continue

        seq.last_number += 1
        candidate = f"{prefix}-{year}-{seq.last_number:06d}"
        while Order.query.filter_by(order_number=candidate).first():
            seq.last_number += 1
            candidate = f"{prefix}-{year}-{seq.last_number:06d}"
        db.session.flush()
        return candidate

    raise RuntimeError("Could not allocate a unique sequential order ID after retries.")


def append_order_history(order: Order, status: str, note: str, actor: str | None = None):
    history = list(order.status_history_json or [])
    entry = {
        "status": status,
        "note": note,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    if actor:
        entry["actor"] = actor
    history.append(entry)
    order.status_history_json = history


def _clean_customer_phone(phone: str | None) -> str:
    digits = re.sub(r"\D", "", str(phone or ""))
    if len(digits) == 10:
        return f"91{digits}"
    return digits


def build_customer_status_update(
    order: Order,
    status: str | None = None,
    custom_note: str | None = None,
) -> dict:
    """Builds standardized customer-facing Email subject/body + WhatsApp deep-link."""
    st = status or order.status
    friendly_status = st.replace("_", " ").title()
    frontend_url = current_app.config.get("FRONTEND_URL", "http://localhost:3000").rstrip("/")
    track_link = f"{frontend_url}/track-order?order={order.order_number}"

    lines = [
        f"Namaste {order.customer_name},",
        "",
        f"Here is an update on your House of Midhuna order *{order.order_number}*:",
        f"• Status: {friendly_status}",
    ]
    if order.is_preorder and order.preorder_dispatch_date and st == "preorder_waiting":
        lines.append(f"• Estimated Dispatch: {order.preorder_dispatch_date}")
    if order.courier_name and st == "dispatched":
        lines.append(f"• Courier: {order.courier_name}")
    if order.awb_number and st == "dispatched":
        lines.append(f"• Tracking AWB: {order.awb_number}")
    if order.tracking_url and st in ("dispatched", "delivered"):
        lines.append(f"• Courier Link: {order.tracking_url}")
    if order.balance_due and order.balance_due > 0 and st in ("preorder_waiting", "processing", "confirmed"):
        lines.append(f"• Balance Due: ₹{int(round(order.balance_due)):,}")
        if order.balance_payment_link:
            lines.append(f"• Pay Balance: {order.balance_payment_link}")
    if custom_note:
        lines.append(f"• Note: {custom_note}")
    lines.extend(
        [
            f"• Order Summary: ₹{int(round(order.total_amount)):,} ({order.payment_status.replace('_', ' ').title()})",
            f"• Track Live: {track_link}",
            "",
            "Thank you for dressing your confidence with House of Midhuna!",
        ]
    )

    body_wa = "\n".join(lines)
    body_email = body_wa.replace("*", "")
    subject = f"Order Update ({friendly_status}) — {order.order_number} | House of Midhuna"
    customer_phone = _clean_customer_phone(order.guest_phone)
    wa_url = build_whatsapp_url(body_wa, phone=customer_phone) if customer_phone else build_whatsapp_url(body_wa)

    return {
        "subject": subject,
        "email_body": body_email,
        "whatsapp_message": body_wa,
        "whatsapp_update_url": wa_url,
        "track_url": track_link,
    }

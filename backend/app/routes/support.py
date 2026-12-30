from flask import Blueprint, jsonify, request
from app.extensions import db
from app.models import Faq, NewsletterSubscriber, PolicyPage, SupportEnquiry
from app.services.whatsapp import build_whatsapp_url

support_bp = Blueprint("support", __name__)


@support_bp.get("/faqs")
def list_faqs():
    faqs = (
        Faq.query.filter_by(is_active=True)
        .order_by(Faq.display_order.asc(), Faq.id.asc())
        .all()
    )
    return jsonify({"faqs": [f.to_dict() for f in faqs]})


@support_bp.get("/policies")
def list_policies():
    pages = PolicyPage.query.order_by(PolicyPage.id.asc()).all()
    return jsonify({"policies": [{"slug": p.slug, "title": p.title, "updated_at": p.updated_at.isoformat() if p.updated_at else None} for p in pages]})


@support_bp.get("/policies/<slug>")
def get_policy(slug: str):
    page = PolicyPage.query.filter_by(slug=slug).first()
    if not page:
        return jsonify({"error": "Policy page not found."}), 404
    return jsonify({"policy": page.to_dict()})


@support_bp.post("/contact")
def submit_contact():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    contact = (data.get("contact") or "").strip()
    message = (data.get("message") or "").strip()
    subject = (data.get("subject") or "General Enquiry").strip()

    if not name or not contact or not message:
        return jsonify({"error": "Name, contact info, and message are required."}), 400

    enquiry = SupportEnquiry(
        name=name,
        contact=contact,
        email=contact if "@" in contact else None,
        phone=contact if "@" not in contact else None,
        subject=subject,
        message=message,
        enquiry_type=data.get("enquiry_type") or "contact",
        status="new",
    )
    db.session.add(enquiry)
    db.session.commit()

    wa_text = f"Hi House of Midhuna,\nName: {name}\nContact: {contact}\nMessage: {message}"
    return jsonify(
        {
            "submitted": True,
            "enquiry_id": enquiry.id,
            "whatsapp_url": build_whatsapp_url(wa_text),
        }
    ), 201


@support_bp.post("/newsletter")
def subscribe_newsletter():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    if not email or "@" not in email:
        return jsonify({"error": "Please enter a valid email address."}), 400

    if not NewsletterSubscriber.query.filter_by(email=email).first():
        db.session.add(NewsletterSubscriber(email=email))
        db.session.commit()
    return jsonify({"subscribed": True, "message": "Thank you for joining House of Midhuna."})

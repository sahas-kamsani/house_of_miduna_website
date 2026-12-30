from datetime import datetime, timezone
from flask import Blueprint, current_app, g, jsonify, request
from app.auth_utils import (
    auth_required,
    create_access_token,
    generate_magic_token,
    hash_password,
    verify_password,
)
from app.extensions import db
from app.models import Address, Order, User, WishlistItem
from app.services.notifications import send_notification

auth_bp = Blueprint("auth", __name__)


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    full_name = (data.get("full_name") or "").strip()
    phone = (data.get("phone") or "").strip()

    if not email or "@" not in email:
        return jsonify({"error": "Please enter a valid email address."}), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters."}), 400
    if not full_name:
        return jsonify({"error": "Full name is required."}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "An account with this email already exists."}), 409

    user = User(
        email=email,
        phone=phone or None,
        full_name=full_name,
        password_hash=hash_password(password),
        role="customer",
    )
    db.session.add(user)
    db.session.commit()

    send_notification(
        "email",
        user.email,
        "Welcome to House of Midhuna",
        f"Namaste {user.full_name},\n\nWelcome to House of Midhuna — Dress Your Confidence. Your account is now active.",
    )

    token = create_access_token(user)
    return jsonify({"token": token, "user": user.to_dict()}), 201


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    identifier = (data.get("email") or data.get("identifier") or "").strip().lower()
    password = data.get("password") or ""

    user = User.query.filter_by(email=identifier).first()
    if not user and identifier:
        user = User.query.filter_by(phone=identifier).first()

    if not user or not verify_password(user.password_hash, password):
        return jsonify({"error": "Invalid email/phone or password."}), 401
    if not user.is_active:
        return jsonify({"error": "This account is deactivated."}), 403

    token = create_access_token(user)
    return jsonify({"token": token, "user": user.to_dict()})


@auth_bp.post("/magic-link/request")
def request_magic_link():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    full_name = (data.get("full_name") or "").strip()

    if not email or "@" not in email:
        return jsonify({"error": "Please enter a valid email address."}), 400

    user = User.query.filter_by(email=email).first()
    if not user:
        user = User(
            email=email,
            full_name=full_name or email.split("@")[0].title(),
            password_hash=hash_password(generate_magic_token()[0]),
            role="customer",
        )
        db.session.add(user)

    token, expires = generate_magic_token()
    user.magic_token = token
    user.magic_token_expires_at = expires
    db.session.commit()

    link = f"{current_app.config['FRONTEND_URL']}/account?magic_token={token}"
    send_notification(
        "email",
        user.email,
        "Your House of Midhuna Sign-In Link",
        f"Click to sign in (valid for 20 minutes):\n{link}",
    )

    resp = {
        "message": "Sign-in magic link sent to your email address.",
        "email": user.email,
    }
    # In dev/demo mode (no SMTP configured), return preview link so user can test immediately
    if not current_app.config.get("SMTP_HOST"):
        resp["demo_magic_token"] = token
        resp["demo_magic_link"] = link
    return jsonify(resp)


@auth_bp.post("/magic-link/verify")
def verify_magic_link():
    data = request.get_json(silent=True) or {}
    token = (data.get("token") or "").strip()
    if not token:
        return jsonify({"error": "Magic token is required."}), 400

    user = User.query.filter_by(magic_token=token).first()
    if not user or not user.magic_token_expires_at:
        return jsonify({"error": "Invalid or expired sign-in link."}), 401

    exp = user.magic_token_expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < datetime.now(timezone.utc):
        return jsonify({"error": "This sign-in link has expired. Request a new one."}), 401

    user.magic_token = None
    user.magic_token_expires_at = None
    db.session.commit()

    jwt_token = create_access_token(user)
    return jsonify({"token": jwt_token, "user": user.to_dict()})


@auth_bp.get("/me")
@auth_required
def me():
    user = g.current_user
    orders = (
        Order.query.filter(
            (Order.user_id == user.id) | (Order.guest_email == user.email)
        )
        .order_by(Order.created_at.desc())
        .all()
    )
    wishlist = WishlistItem.query.filter_by(user_id=user.id).all()
    return jsonify(
        {
            "user": user.to_dict(),
            "addresses": [a.to_dict() for a in user.addresses],
            "orders": [o.to_dict() for o in orders],
            "wishlist_product_ids": [w.product_id for w in wishlist],
        }
    )


@auth_bp.put("/me")
@auth_required
def update_profile():
    user = g.current_user
    data = request.get_json(silent=True) or {}
    if data.get("full_name"):
        user.full_name = data["full_name"].strip()
    if "phone" in data:
        user.phone = (data.get("phone") or "").strip() or None
    db.session.commit()
    return jsonify({"user": user.to_dict()})


@auth_bp.get("/addresses")
@auth_required
def list_addresses():
    return jsonify({"addresses": [a.to_dict() for a in g.current_user.addresses]})


@auth_bp.post("/addresses")
@auth_required
def create_address():
    data = request.get_json(silent=True) or {}
    required = ["full_name", "phone", "line1", "city", "state", "pincode"]
    for field in required:
        if not (data.get(field) or "").strip():
            return jsonify({"error": f"{field.replace('_', ' ').title()} is required."}), 400

    if data.get("is_default"):
        Address.query.filter_by(user_id=g.current_user.id).update({"is_default": False})

    address = Address(
        user_id=g.current_user.id,
        label=(data.get("label") or "Home").strip(),
        full_name=data["full_name"].strip(),
        phone=data["phone"].strip(),
        line1=data["line1"].strip(),
        line2=(data.get("line2") or "").strip() or None,
        city=data["city"].strip(),
        state=data["state"].strip(),
        pincode=data["pincode"].strip(),
        is_default=bool(data.get("is_default")) or len(g.current_user.addresses) == 0,
    )
    db.session.add(address)
    db.session.commit()
    return jsonify({"address": address.to_dict()}), 201


@auth_bp.delete("/addresses/<int:address_id>")
@auth_required
def delete_address(address_id: int):
    address = Address.query.filter_by(id=address_id, user_id=g.current_user.id).first()
    if not address:
        return jsonify({"error": "Address not found."}), 404
    db.session.delete(address)
    db.session.commit()
    return jsonify({"deleted": True})

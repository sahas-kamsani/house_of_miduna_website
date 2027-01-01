from datetime import datetime, timedelta, timezone
import re
from flask import Blueprint, current_app, g, jsonify, request
from app.auth_utils import (
    auth_required,
    create_access_token,
    generate_magic_token,
    hash_password,
    verify_password,
)
from app.extensions import db
from app.models import Address, LoginAttempt, Order, User, VisitorSession, WishlistItem
from app.services.notifications import send_notification

auth_bp = Blueprint("auth", __name__)

# DB-backed brute-force login protection: 5 failures -> 15 min lockout
_MAX_FAILS = 5
_LOCK_SECONDS = 15 * 60


def _login_key(identifier: str) -> str:
    ip = request.headers.get("X-Forwarded-For", request.remote_addr or "local").split(",")[0].strip()
    return f"{ip}:{identifier.lower()}"[:320]


def _to_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _is_locked(key: str) -> int:
    rec = LoginAttempt.query.filter_by(key=key).first()
    if not rec or not rec.locked_until:
        return 0
    now = datetime.now(timezone.utc)
    locked_until = _to_utc(rec.locked_until)
    if locked_until and locked_until > now:
        return int((locked_until - now).total_seconds()) + 1
    rec.fail_count = 0
    rec.locked_until = None
    db.session.commit()
    return 0


def _record_fail(key: str) -> int:
    rec = LoginAttempt.query.filter_by(key=key).first()
    if not rec:
        rec = LoginAttempt(key=key, fail_count=0)
        db.session.add(rec)
    rec.fail_count = (rec.fail_count or 0) + 1
    if rec.fail_count >= _MAX_FAILS:
        rec.locked_until = datetime.now(timezone.utc) + timedelta(seconds=_LOCK_SECONDS)
    db.session.commit()
    return max(0, _MAX_FAILS - rec.fail_count)


def _clear_fail(key: str) -> None:
    rec = LoginAttempt.query.filter_by(key=key).first()
    if rec:
        db.session.delete(rec)
        db.session.commit()


def _is_strong_password(pw: str) -> bool:
    return (
        len(pw) >= 10
        and bool(re.search(r"[A-Z]", pw))
        and bool(re.search(r"[a-z]", pw))
        and bool(re.search(r"\d", pw))
        and bool(re.search(r"[^A-Za-z0-9]", pw))
    )


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    full_name = (data.get("full_name") or "").strip()
    phone = (data.get("phone") or "").strip()
    alternate_phone = (data.get("alternate_phone") or "").strip() or None
    gender = (data.get("gender") or "").strip() or None
    date_of_birth = (data.get("date_of_birth") or "").strip()[:16] or None
    location = (data.get("location") or "").strip()[:120] or None
    preferred_size = (data.get("preferred_size") or "").strip()[:24] or None
    session_id = (data.get("session_id") or "").strip()[:120]

    if not email or "@" not in email:
        return jsonify({"error": "Please enter a valid email address."}), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters."}), 400
    if not full_name:
        return jsonify({"error": "Full name is required."}), 400
    if phone and not re.fullmatch(r"\d{10,12}", re.sub(r"[\s+\-()]", "", phone)):
        return jsonify({"error": "Please enter a valid 10-digit mobile number."}), 400
    if alternate_phone and not re.fullmatch(r"\d{10,12}", re.sub(r"[\s+\-()]", "", alternate_phone)):
        return jsonify({"error": "Please enter a valid alternate mobile number."}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "An account with this email already exists."}), 409

    user = User(
        email=email,
        phone=phone or None,
        alternate_phone=alternate_phone,
        full_name=full_name,
        gender=gender,
        date_of_birth=date_of_birth,
        location=location,
        preferred_size=preferred_size,
        password_hash=hash_password(password),
        role="customer",
    )
    db.session.add(user)
    db.session.flush()

    if session_id and session_id not in ("ssr", "anon"):
        vs = VisitorSession.query.filter_by(session_id=session_id).first()
        if vs and not vs.user_id:
            vs.user_id = user.id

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

    key = _login_key(identifier)
    wait = _is_locked(key)
    if wait > 0:
        mins = max(1, (wait + 59) // 60)
        return jsonify({"error": f"Too many failed attempts. Try again in {mins} minute(s)."}), 429

    user = User.query.filter_by(email=identifier).first()
    if not user and identifier:
        user = User.query.filter_by(phone=identifier).first()

    if not user or not verify_password(user.password_hash, password):
        remaining = _record_fail(key)
        msg = "Invalid email/phone or password."
        if remaining == 0:
            msg = "Account temporarily locked for 15 minutes after 5 failed attempts."
        return jsonify({"error": msg}), 401
    if not user.is_active:
        return jsonify({"error": "This account is deactivated."}), 403

    _clear_fail(key)
    token = create_access_token(user)
    return jsonify({"token": token, "user": user.to_dict()})


@auth_bp.post("/change-password")
@auth_required
def change_password():
    data = request.get_json(silent=True) or {}
    current_pw = data.get("current_password") or ""
    new_pw = data.get("new_password") or ""
    user = g.current_user
    if not verify_password(user.password_hash, current_pw):
        return jsonify({"error": "Current password is incorrect."}), 400
    if user.role == "admin" and not _is_strong_password(new_pw):
        return jsonify({"error": "Admin password must be 10+ chars with uppercase, lowercase, number, and symbol."}), 400
    if len(new_pw) < 6:
        return jsonify({"error": "New password must be at least 6 characters."}), 400

    user.password_hash = hash_password(new_pw)
    db.session.commit()
    return jsonify({"updated": True, "message": "Password updated successfully."})


@auth_bp.post("/google")
def google_sign_in():
    """Verifies a Google Identity Services ID token and signs in / registers the customer."""
    import requests as http_requests

    client_id = current_app.config.get("GOOGLE_CLIENT_ID", "").strip()
    if not client_id:
        return jsonify({"error": "Google Sign-In is not configured yet (set GOOGLE_CLIENT_ID in backend/.env)."}), 503

    data = request.get_json(silent=True) or {}
    id_token = (data.get("credential") or data.get("id_token") or "").strip()
    if not id_token:
        return jsonify({"error": "Missing Google credential token."}), 400

    try:
        res = http_requests.get(
            "https://oauth2.googleapis.com/tokeninfo",
            params={"id_token": id_token},
            timeout=8,
        )
        info = res.json()
    except Exception:
        return jsonify({"error": "Could not verify Google token."}), 502

    if not res.ok or info.get("aud") != client_id:
        return jsonify({"error": "Invalid Google sign-in token."}), 401
    if str(info.get("email_verified")).lower() != "true":
        return jsonify({"error": "Google email address is not verified."}), 401

    email = (info.get("email") or "").strip().lower()
    full_name = (info.get("name") or email.split("@")[0].title()).strip()
    if not email:
        return jsonify({"error": "Google account did not return an email."}), 400

    user = User.query.filter_by(email=email).first()
    created = False
    if not user:
        user = User(
            email=email,
            full_name=full_name,
            password_hash=hash_password(generate_magic_token()[0]),
            role="customer",
        )
        db.session.add(user)
        db.session.commit()
        created = True
        send_notification(
            "email",
            user.email,
            "Welcome to House of Midhuna",
            f"Namaste {user.full_name},\n\nYour account was created via Google Sign-In. Welcome to House of Midhuna!",
        )

    if not user.is_active:
        return jsonify({"error": "This account is deactivated."}), 403

    token = create_access_token(user)
    return jsonify({"token": token, "user": user.to_dict(), "created": created})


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


@auth_bp.post("/forgot-password")
def forgot_password():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    if not email or "@" not in email:
        return jsonify({"error": "Please enter a valid email address."}), 400

    user = User.query.filter_by(email=email).first()
    # Always return generic message to avoid leaking which emails exist
    generic_msg = "If an account exists with this email, a password reset link has been sent."
    if not user or not user.is_active:
        current_app.logger.warning(
            "Forgot-password requested for %s, but no active account was found.",
            email,
        )
        return jsonify({"message": generic_msg}), 200

    token, expires = generate_magic_token()
    user.magic_token = token
    user.magic_token_expires_at = expires
    db.session.commit()

    base_url = (current_app.config.get("FRONTEND_URL") or "https://houseofmidhuna.com").rstrip("/")
    reset_url = f"{base_url}/reset-password?token={token}"
    send_notification(
        "email",
        user.email,
        "Reset Your House of Midhuna Password",
        f"Hi {user.full_name},\n\nClick the link below to reset your password (valid for 20 minutes):\n\n{reset_url}\n\nIf you did not request this, you can safely ignore this email.\n\n— House of Midhuna",
    )
    return jsonify({"message": generic_msg}), 200


@auth_bp.post("/reset-password")
def reset_password():
    data = request.get_json(silent=True) or {}
    token = (data.get("token") or "").strip()
    new_password = data.get("new_password") or ""

    if not token:
        return jsonify({"error": "Reset token is required."}), 400
    if len(new_password) < 6:
        return jsonify({"error": "Password must be at least 6 characters."}), 400

    user = User.query.filter_by(magic_token=token).first()
    if not user or not user.magic_token_expires_at:
        return jsonify({"error": "Invalid or expired reset link. Please request a new one."}), 400

    expires = _to_utc(user.magic_token_expires_at)
    if not expires or expires < datetime.now(timezone.utc):
        user.magic_token = None
        user.magic_token_expires_at = None
        db.session.commit()
        return jsonify({"error": "This reset link has expired. Please request a new one."}), 400

    user.password_hash = hash_password(new_password)
    user.magic_token = None
    user.magic_token_expires_at = None
    db.session.commit()
    return jsonify({"reset": True, "message": "Password updated successfully. You can now sign in."}), 200

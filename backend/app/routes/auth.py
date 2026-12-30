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
from app.models import Address, LoginAttempt, Order, User, WishlistItem
from app.services.notifications import send_notification

auth_bp = Blueprint("auth", __name__)

# DB-backed brute-force login protection: 5 failures -> 15 min lockout
_MAX_FAILS = 5
_LOCK_SECONDS = 15 * 60


def _login_key(identifier: str) -> str:
    ip = request.remote_addr or "local"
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

    if not email or "@" not in email:
        return jsonify({"error": "Please enter a valid email address."}), 400
    if email == current_app.config["ADMIN_EMAIL"]:
        return jsonify(error="Use Google sign-in for this account."), 403
    if len(password) < 10:
        return jsonify({"error": "Password must be at least 10 characters."}), 400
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

    return _signed_in(user), 201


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

    if user and current_app.config["GOOGLE_ONLY_ADMIN"] and (user.role == "admin" or user.email == current_app.config["ADMIN_EMAIL"]):
        return jsonify(error="Use Google sign-in for this account."), 403
    if not user or not verify_password(user.password_hash, password):
        remaining = _record_fail(key)
        msg = "Invalid email/phone or password."
        if remaining == 0:
            msg = "Account temporarily locked for 15 minutes after 5 failed attempts."
        return jsonify({"error": msg}), 401
    if not user.is_active:
        return jsonify({"error": "This account is deactivated."}), 403

    _clear_fail(key)
    return _signed_in(user)


@auth_bp.post("/change-password")
@auth_required
def change_password():
    data = request.get_json(silent=True) or {}
    current_pw = data.get("current_password") or ""
    new_pw = data.get("new_password") or ""
    user = g.current_user
    if user.google_subject:
        return jsonify(error="Manage sign-in through Google."), 403
    if not verify_password(user.password_hash, current_pw):
        return jsonify({"error": "Current password is incorrect."}), 400
    if user.role == "admin" and not _is_strong_password(new_pw):
        return jsonify({"error": "Admin password must be 10+ chars with uppercase, lowercase, number, and symbol."}), 400
    if len(new_pw) < 10:
        return jsonify({"error": "New password must be at least 10 characters."}), 400

    user.session_version += 1
    user.password_hash = hash_password(new_pw)
    db.session.commit()
    return jsonify({"updated": True, "message": "Password updated successfully."})


def _signed_in(user, method="password", **extra):
    token = create_access_token(user, method)
    payload = {"user": user.to_dict(), **extra}
    if not current_app.config["COOKIE_AUTH"]:
        return jsonify(**payload, token=token)
    response = jsonify(payload)
    response.set_cookie(
        "hom_token", token, httponly=True, secure=current_app.config["FLASK_ENV"] == "production",
        samesite="Lax", path="/api", max_age=3600 if user.role == "admin" else current_app.config["JWT_EXP_HOURS"] * 3600,
    )
    return response


@auth_bp.post("/logout")
@auth_required
def logout():
    g.current_user.session_version += 1
    db.session.commit()
    response = jsonify(signed_out=True)
    response.delete_cookie("hom_token", path="/api")
    return response


@auth_bp.post("/google")
def google_sign_in():
    from google.auth.transport.requests import Request
    from google.oauth2.id_token import verify_oauth2_token
    from secrets import compare_digest

    client_id = current_app.config["GOOGLE_CLIENT_ID"]
    if not client_id:
        return jsonify(error="Google Sign-In is not configured."), 503
    data = request.get_json(silent=True) or {}
    credential = data.get("credential")
    if not isinstance(credential, str) or not credential:
        return jsonify(error="Missing Google credential."), 400
    try:
        info = verify_oauth2_token(credential, Request(), audience=client_id)
    except ValueError:
        return jsonify(error="Invalid Google sign-in."), 401
    except Exception:
        return jsonify(error="Google verification unavailable. Please try again."), 503

    email = (info.get("email") or "").strip().lower()
    subject = info.get("sub")
    if not email or info.get("email_verified") is not True or not subject or info.get("aud") != client_id:
        return jsonify(error="A verified Google identity is required."), 401

    owner = email == current_app.config["ADMIN_EMAIL"]
    user = User.query.filter_by(email=email).with_for_update().first()
    linked = User.query.filter_by(google_subject=subject).first()
    if (linked and linked != user) or (user and user.google_subject and user.google_subject != subject):
        return jsonify(error="This account is linked to a different identity."), 403
    if user and (not user.is_active or (user.role == "admin" and not owner)):
        return jsonify(error="Access denied."), 403
    if owner and (not user or not user.google_subject):
        # Hostinger mail may use a non-Workspace Google account. Confirm server ownership once.
        expected = current_app.config["OWNER_ENROLLMENT_CODE"]
        supplied = str(data.get("enrollment_code", ""))
        if len(expected) < 32 or not compare_digest(supplied.encode(), expected.encode()):
            return jsonify(error="First owner sign-in requires the server enrollment code.", enrollment_required=True), 403
    if user and not user.google_subject and not owner:
        return jsonify(error="This address already has a password account. Sign in with your password."), 409

    created = not user
    if created:
        user = User(email=email, full_name=(info.get("name") or email.split("@")[0])[:160],
                    password_hash=hash_password(generate_magic_token()[0]), role="customer")
        db.session.add(user)
    user.google_subject = subject
    if owner:
        user.role = "admin"
        user.magic_token = None
        user.session_version = (user.session_version or 0) + 1
    db.session.commit()
    return _signed_in(user, "google", created=created)


@auth_bp.post("/magic-link/request")
def request_magic_link():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    full_name = (data.get("full_name") or "").strip()

    if not email or "@" not in email:
        return jsonify({"error": "Please enter a valid email address."}), 400

    if not current_app.config.get("SMTP_HOST"):
        return jsonify(error="Email links are unavailable. Use password or Google sign-in."), 503
    user = User.query.filter_by(email=email).first()
    if email == current_app.config["ADMIN_EMAIL"] or (user and (user.google_subject or user.role == "admin" or not user.is_active)):
        return jsonify(error="Use Google sign-in for this account."), 403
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
    delivery = send_notification(
        "email",
        user.email,
        "Your House of Midhuna Sign-In Link",
        f"Click to sign in (valid for 20 minutes):\n{link}",
    )

    if delivery.status != "sent":
        return jsonify(error="Could not deliver the sign-in link. Please try again later."), 503
    resp = {
        "message": "Sign-in magic link sent to your email address.",
        "email": user.email,
    }
    return jsonify(resp)


@auth_bp.post("/magic-link/verify")
def verify_magic_link():
    data = request.get_json(silent=True) or {}
    token = (data.get("token") or "").strip()
    if not token:
        return jsonify({"error": "Magic token is required."}), 400

    user = User.query.filter_by(magic_token=token).with_for_update().first()
    if not user or not user.is_active or user.role != "customer" or user.google_subject or user.email == current_app.config["ADMIN_EMAIL"] or not user.magic_token_expires_at:
        return jsonify({"error": "Invalid or expired sign-in link."}), 401

    exp = user.magic_token_expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < datetime.now(timezone.utc):
        return jsonify({"error": "This sign-in link has expired. Request a new one."}), 401

    user.magic_token = None
    user.magic_token_expires_at = None
    db.session.commit()

    return _signed_in(user, "email")


@auth_bp.get("/me")
@auth_required
def me():
    user = g.current_user
    orders = (
        Order.query.filter(
            Order.user_id == user.id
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

from datetime import datetime, timedelta, timezone
from functools import wraps
import secrets
import jwt
from flask import current_app, g, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash
from app.models import User


def hash_password(password: str) -> str:
    return generate_password_hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    return check_password_hash(password_hash, password)


def create_access_token(user: User, method="password") -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "email": user.email,
        "role": user.role,
        "method": method,
        "version": user.session_version,
        "google_sub": user.google_subject if method == "google" else None,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=1 if user.role == "admin" else current_app.config["JWT_EXP_HOURS"])).timestamp()),
    }
    return jwt.encode(payload, current_app.config["JWT_SECRET"], algorithm="HS256")


def generate_magic_token() -> tuple[str, datetime]:
    token = secrets.token_urlsafe(32)
    expires = datetime.now(timezone.utc) + timedelta(minutes=20)
    return token, expires


def _extract_user_from_header():
    auth_header = request.headers.get("Authorization", "")
    token = None
    if not current_app.config["COOKIE_AUTH"] and auth_header.startswith("Bearer "):
        token = auth_header.split(" ", 1)[1].strip()
    elif request.cookies.get("hom_token"):
        token = request.cookies.get("hom_token")
    if not token:
        return None
    try:
        payload = jwt.decode(token, current_app.config["JWT_SECRET"], algorithms=["HS256"])
        user_id = int(payload.get("sub"))
        user = User.query.get(user_id)
        if not user or not user.is_active or payload.get("version") != user.session_version:
            return None
        if user.role == "admin" and current_app.config["GOOGLE_ONLY_ADMIN"]:
            if (user.email != current_app.config["ADMIN_EMAIL"] or not user.google_subject
                    or payload.get("method") != "google" or payload.get("google_sub") != user.google_subject):
                return None
        return user
    except Exception:
        return None
    return None


def optional_auth(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        g.current_user = _extract_user_from_header()
        return fn(*args, **kwargs)
    return wrapper


def auth_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = _extract_user_from_header()
        if not user:
            return jsonify({"error": "Authentication required"}), 401
        g.current_user = user
        return fn(*args, **kwargs)
    return wrapper


def admin_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = _extract_user_from_header()
        if not user:
            return jsonify({"error": "Authentication required"}), 401
        if user.role != "admin":
            return jsonify({"error": "Admin access required"}), 403
        g.current_user = user
        return fn(*args, **kwargs)
    return wrapper

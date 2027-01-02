import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

INSTANCE_DIR = BASE_DIR / "instance"
UPLOAD_DIR = INSTANCE_DIR / "uploads"
INSTANCE_DIR.mkdir(parents=True, exist_ok=True)
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


DEFAULT_SECRET_KEYS = {
    "hom-dev-secret-change-in-production",
    "change-this-to-a-strong-random-secret",
    "",
}
DEFAULT_JWT_SECRETS = {
    "hom-jwt-secret-change-in-production",
    "change-this-to-a-strong-jwt-secret",
    "",
}


class Config:
    FLASK_ENV = os.getenv("FLASK_ENV", "development").strip().lower()
    SKIP_AUTO_CREATE = os.getenv("SKIP_AUTO_CREATE", "").lower() in ("1", "true", "yes")
    SECRET_KEY = os.getenv("SECRET_KEY", "hom-dev-secret-change-in-production")
    JWT_SECRET = os.getenv("JWT_SECRET", "hom-jwt-secret-change-in-production")
    JWT_EXP_HOURS = int(os.getenv("JWT_EXP_HOURS", "168"))  # 7 days

    raw_db_url = os.getenv("DATABASE_URL", "").strip()
    if raw_db_url.startswith("postgres://"):
        raw_db_url = raw_db_url.replace("postgres://", "postgresql+psycopg2://", 1)
    elif raw_db_url.startswith("postgresql://"):
        raw_db_url = raw_db_url.replace("postgresql://", "postgresql+psycopg2://", 1)
    SQLALCHEMY_DATABASE_URI = raw_db_url or f"sqlite:///{INSTANCE_DIR / 'hom.db'}"
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
        ).split(",")
        if origin.strip()
    ]
    FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")

    WHATSAPP_NUMBER = os.getenv("WHATSAPP_NUMBER", "919398062893")
    SUPPORT_EMAIL = os.getenv("SUPPORT_EMAIL", "houseofmidhuna@gmail.com")
    INSTAGRAM_HANDLE = os.getenv("INSTAGRAM_HANDLE", "wardrobewins_3107")
    INSTAGRAM_URL = os.getenv(
        "INSTAGRAM_URL", "https://www.instagram.com/wardrobewins_3107/"
    )
    INSTAGRAM_ACCESS_TOKEN = os.getenv("INSTAGRAM_ACCESS_TOKEN", "").strip()
    INSTAGRAM_USER_ID = os.getenv("INSTAGRAM_USER_ID", "me").strip() or "me"
    INSTAGRAM_API_VERSION = os.getenv("INSTAGRAM_API_VERSION", "v21.0").strip() or "v21.0"
    YOUTUBE_URL = os.getenv(
        "YOUTUBE_URL", "https://www.youtube.com/@Varshithagoud3107"
    )

    RAZORPAY_KEY_ID = os.getenv("RAZORPAY_KEY_ID", "").strip()
    RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET", "").strip()
    RAZORPAY_WEBHOOK_SECRET = os.getenv("RAZORPAY_WEBHOOK_SECRET", "").strip()
    RAZORPAY_ENABLED = os.getenv("RAZORPAY_ENABLED", "false").strip().lower() in ("1", "true", "yes")

    # Cloudflare R2 / AWS S3-compatible media storage (falls back to local disk when unset)
    S3_BUCKET = os.getenv("S3_BUCKET", "").strip()
    S3_ENDPOINT_URL = os.getenv("S3_ENDPOINT_URL", "").strip()
    S3_ACCESS_KEY_ID = os.getenv("S3_ACCESS_KEY_ID", "").strip()
    S3_SECRET_ACCESS_KEY = os.getenv("S3_SECRET_ACCESS_KEY", "").strip()
    S3_REGION = os.getenv("S3_REGION", "auto").strip() or "auto"
    S3_PUBLIC_BASE_URL = os.getenv("S3_PUBLIC_BASE_URL", "").strip().rstrip("/")

    SHIPROCKET_EMAIL = os.getenv("SHIPROCKET_EMAIL", "").strip()
    SHIPROCKET_PASSWORD = os.getenv("SHIPROCKET_PASSWORD", "").strip()
    DELHIVERY_API_TOKEN = os.getenv("DELHIVERY_API_TOKEN", "").strip()
    DELHIVERY_ENV = os.getenv("DELHIVERY_ENV", "production").strip().lower()
    PICKUP_PINCODE = os.getenv("PICKUP_PINCODE", "500033")

    SMTP_HOST = os.getenv("SMTP_HOST", "").strip()
    SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USER = os.getenv("SMTP_USER", "").strip()
    SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "").strip()
    SMTP_FROM = os.getenv("SMTP_FROM", "House of Midhuna <houseofmidhuna@gmail.com>")

    # Resend HTTP API (recommended on Render free tier where outbound SMTP ports are blocked)
    RESEND_API_KEY = os.getenv("RESEND_API_KEY", "").strip()
    RESEND_FROM = os.getenv("RESEND_FROM", "").strip()

    # Google Sign-In (OAuth 2.0 Web Client ID)
    GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "").strip()

    UPLOAD_DIR = str(UPLOAD_DIR)
    MAX_CONTENT_LENGTH = 25 * 1024 * 1024  # 25 MB max upload (supports short videos)

    ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "admin@houseofmidhuna.com")
    ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "MidhunaAdmin@2026")


def validate_production_config(app_config) -> None:
    """Fail fast in production if insecure default or short secrets are configured."""
    if app_config.get("FLASK_ENV") != "production" or app_config.get("TESTING"):
        return

    errors = []
    secret = str(app_config.get("SECRET_KEY") or "")
    jwt_secret = str(app_config.get("JWT_SECRET") or "")
    admin_pw = str(app_config.get("ADMIN_PASSWORD") or "")

    if secret in DEFAULT_SECRET_KEYS or len(secret) < 32:
        errors.append("SECRET_KEY must be set to a random string of at least 32 characters.")
    if jwt_secret in DEFAULT_JWT_SECRETS or len(jwt_secret) < 32:
        errors.append("JWT_SECRET must be set to a random string of at least 32 characters.")
    if admin_pw in ("", "MidhunaAdmin@2026") or len(admin_pw) < 10:
        errors.append("ADMIN_PASSWORD must be changed from the default demo value (10+ characters).")

    if errors:
        raise RuntimeError(
            "Production configuration validation failed:\n- " + "\n- ".join(errors)
        )

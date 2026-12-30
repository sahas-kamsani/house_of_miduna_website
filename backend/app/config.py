import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

INSTANCE_DIR = BASE_DIR / "instance"
UPLOAD_DIR = INSTANCE_DIR / "uploads"
INSTANCE_DIR.mkdir(parents=True, exist_ok=True)
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "hom-dev-secret-change-in-production")
    JWT_SECRET = os.getenv("JWT_SECRET", "hom-jwt-secret-change-in-production")
    JWT_EXP_HOURS = int(os.getenv("JWT_EXP_HOURS", "168"))  # 7 days

    raw_db_url = os.getenv("DATABASE_URL", "").strip()
    if raw_db_url.startswith("postgres://"):
        raw_db_url = raw_db_url.replace("postgres://", "postgresql://", 1)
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

    SHIPROCKET_EMAIL = os.getenv("SHIPROCKET_EMAIL", "").strip()
    SHIPROCKET_PASSWORD = os.getenv("SHIPROCKET_PASSWORD", "").strip()
    PICKUP_PINCODE = os.getenv("PICKUP_PINCODE", "500033")

    SMTP_HOST = os.getenv("SMTP_HOST", "").strip()
    SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USER = os.getenv("SMTP_USER", "").strip()
    SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "").strip()
    SMTP_FROM = os.getenv("SMTP_FROM", "House of Midhuna <houseofmidhuna@gmail.com>")

    # Google Sign-In (OAuth 2.0 Web Client ID)
    GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "").strip()

    UPLOAD_DIR = str(UPLOAD_DIR)
    MAX_CONTENT_LENGTH = 25 * 1024 * 1024  # 25 MB max upload (supports short videos)

    ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "admin@houseofmidhuna.com")
    ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "MidhunaAdmin@2026")

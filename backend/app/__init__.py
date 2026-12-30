from flask import Flask, jsonify, request
from flask_cors import CORS
from sqlalchemy import inspect, text
from app.config import Config, validate_production_config
from app.extensions import db, migrate


def _ensure_sqlite_columns():
    """Lightweight additive migration for existing local SQLite databases."""
    try:
        inspector = inspect(db.engine)
        tables = set(inspector.get_table_names())
        migrations = [
            ("users", "google_subject", "VARCHAR(255)"),
            ("users", "session_version", "INTEGER NOT NULL DEFAULT 0"),
            ("users", "crm_notes", "TEXT"),
            ("orders", "checkout_key", "VARCHAR(100)"),
            ("product_variants", "low_stock_threshold", "INTEGER NOT NULL DEFAULT 3"),
            ("orders", "inventory_deducted", "BOOLEAN NOT NULL DEFAULT 0"),
            ("orders", "inventory_restored", "BOOLEAN NOT NULL DEFAULT 0"),
            ("products", "show_discount_badge", "BOOLEAN NOT NULL DEFAULT 1"),
            ("products", "discount_badge_text", "VARCHAR(60)"),
            ("products", "custom_badges_json", "JSON DEFAULT '[]'"),
        ]
        with db.engine.begin() as conn:
            for table, column, ddl in migrations:
                if table in tables:
                    cols = {c["name"] for c in inspector.get_columns(table)}
                    if column not in cols:
                        conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {ddl}"))
    except Exception:
        # Never block startup if dialect does not support inspection/ALTER
        pass


def create_app(test_config: dict | None = None):
    app = Flask(__name__)
    app.config.from_object(Config)
    if test_config:
        app.config.update(test_config)
    if app.config["FLASK_ENV"] == "production":
        app.config.update(GOOGLE_ONLY_ADMIN=True, COOKIE_AUTH=True, SKIP_SEED=True, SKIP_AUTO_CREATE=True)
    validate_production_config(app.config)

    @app.before_request
    def require_same_origin():
        if request.method not in {"GET", "HEAD", "OPTIONS"} and request.path != "/api/webhooks/razorpay":
            origin = request.headers.get("Origin")
            if origin and origin not in app.config["CORS_ORIGINS"]:
                return jsonify(error="Invalid origin"), 403
            if app.config["COOKIE_AUTH"] and not request.headers.get("X-Store-Request"):
                return jsonify(error="Missing request header"), 403


    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=True,
    )

    if app.config["FLASK_ENV"] == "production":
        from werkzeug.middleware.proxy_fix import ProxyFix
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1)
    db.init_app(app)
    migrate.init_app(app, db)

    # Register blueprints
    from app.routes.auth import auth_bp
    from app.routes.catalog import catalog_bp
    from app.routes.cart_wishlist import cart_bp
    from app.routes.orders import orders_bp
    from app.routes.support import support_bp
    from app.routes.analytics import analytics_bp
    from app.routes.uploads import uploads_bp
    from app.routes.admin import admin_bp
    from app.routes.webhooks import webhooks_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(catalog_bp, url_prefix="/api")
    app.register_blueprint(cart_bp, url_prefix="/api")
    app.register_blueprint(orders_bp, url_prefix="/api")
    app.register_blueprint(support_bp, url_prefix="/api")
    app.register_blueprint(analytics_bp, url_prefix="/api/analytics")
    app.register_blueprint(uploads_bp, url_prefix="/api/uploads")
    app.register_blueprint(admin_bp, url_prefix="/api/admin")
    app.register_blueprint(webhooks_bp, url_prefix="/api/webhooks")

    @app.cli.command("initialize-store")
    def initialize_store():
        from app.store import initialize
        initialize()

    @app.cli.command("expire-reservations")
    def expire_reservations():
        from app.store import expire_reservations as expire
        print(expire())

    @app.get("/api/health")
    def health():
        from app.services.storage import is_cloud_storage_enabled
        db.session.execute(text("SELECT 1"))

        return jsonify({
            "status": "ok",
            "brand": "House of Midhuna",
            "stack": "Python Flask + SQLAlchemy + Alembic + Next.js",
            "email_links": bool(app.config["SMTP_HOST"]),
            "env": app.config.get("FLASK_ENV", "development"),
            "payments_mode": "live" if all(app.config.get(k) for k in ("RAZORPAY_KEY_ID","RAZORPAY_KEY_SECRET","RAZORPAY_WEBHOOK_SECRET")) else "cod_only",
            "shipping_mode": "shiprocket_live" if app.config["SHIPROCKET_EMAIL"] else "zone_rates",
            "storage_mode": "s3_r2" if is_cloud_storage_enabled() else "local_disk",
        })

    @app.after_request
    def add_security_headers(response):
        if request.path.startswith("/api/"):
            response.headers["Cache-Control"] = "private, no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "SAMEORIGIN"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response

    with app.app_context():
        if not app.config.get("SKIP_AUTO_CREATE"):
            db.create_all()
            _ensure_sqlite_columns()
            if not app.config.get("SKIP_SEED"):
                from app.seed import seed_database
                seed_database()

    return app

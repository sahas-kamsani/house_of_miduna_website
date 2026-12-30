from flask import Flask, jsonify
from flask_cors import CORS
from sqlalchemy import inspect, text
from app.config import Config
from app.extensions import db


def _ensure_sqlite_columns():
    """Lightweight additive migration for existing local SQLite databases."""
    try:
        inspector = inspect(db.engine)
        tables = set(inspector.get_table_names())
        migrations = [
            ("product_variants", "low_stock_threshold", "INTEGER NOT NULL DEFAULT 3"),
            ("orders", "inventory_deducted", "BOOLEAN NOT NULL DEFAULT 0"),
            ("orders", "inventory_restored", "BOOLEAN NOT NULL DEFAULT 0"),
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

    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=True,
    )

    db.init_app(app)

    # Register blueprints
    from app.routes.auth import auth_bp
    from app.routes.catalog import catalog_bp
    from app.routes.cart_wishlist import cart_bp
    from app.routes.orders import orders_bp
    from app.routes.support import support_bp
    from app.routes.analytics import analytics_bp
    from app.routes.uploads import uploads_bp
    from app.routes.admin import admin_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(catalog_bp, url_prefix="/api")
    app.register_blueprint(cart_bp, url_prefix="/api")
    app.register_blueprint(orders_bp, url_prefix="/api")
    app.register_blueprint(support_bp, url_prefix="/api")
    app.register_blueprint(analytics_bp, url_prefix="/api/analytics")
    app.register_blueprint(uploads_bp, url_prefix="/api/uploads")
    app.register_blueprint(admin_bp, url_prefix="/api/admin")

    @app.get("/api/health")
    def health():
        return jsonify({
            "status": "ok",
            "brand": "House of Midhuna",
            "stack": "Python Flask + SQLAlchemy + Next.js",
            "payments_mode": "live" if app.config["RAZORPAY_KEY_ID"] else "test_simulation",
            "shipping_mode": "shiprocket_live" if app.config["SHIPROCKET_EMAIL"] else "simulated",
        })

    @app.after_request
    def add_security_headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "SAMEORIGIN"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response

    with app.app_context():
        db.create_all()
        _ensure_sqlite_columns()
        if not app.config.get("SKIP_SEED"):
            from app.seed import seed_database
            seed_database()

    return app

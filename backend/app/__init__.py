import click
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
    validate_production_config(app.config)

    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=True,
    )

    db.init_app(app)
    migrate.init_app(app, db)

    @app.cli.command("create-admin")
    def create_admin_command():
        """Create the initial admin account without loading demo seed data."""
        from app.auth_utils import hash_password
        from app.models import User

        email = click.prompt("Admin email").strip().lower()
        full_name = click.prompt("Admin full name").strip()
        password = click.prompt(
            "Admin password", hide_input=True, confirmation_prompt=True
        )
        if not email or "@" not in email or not full_name:
            raise click.ClickException("A valid email and non-empty full name are required.")
        if len(password) < 14:
            raise click.ClickException("Admin password must contain at least 14 characters.")
        if User.query.filter_by(email=email).first():
            raise click.ClickException("An account with that email already exists.")

        admin = User(
            email=email,
            full_name=full_name,
            password_hash=hash_password(password),
            role="admin",
        )
        db.session.add(admin)
        db.session.commit()
        click.echo(f"Admin account created for {email}.")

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

    @app.get("/api/health")
    def health():
        from app.services.storage import is_cloud_storage_enabled
        from app.services.payments import payment_mode

        return jsonify({
            "status": "ok",
            "brand": "House of Midhuna",
            "stack": "Python Flask + SQLAlchemy + Alembic + Next.js",
            "env": app.config.get("FLASK_ENV", "development"),
            "payments_mode": payment_mode(),
            "shipping_mode": (
                "delhivery_live"
                if app.config.get("DELHIVERY_API_TOKEN")
                else ("shiprocket_live" if app.config.get("SHIPROCKET_EMAIL") else "simulated")
            ),
            "storage_mode": "s3_r2" if is_cloud_storage_enabled() else "local_disk",
            "email_mode": (
                "resend"
                if app.config.get("RESEND_API_KEY")
                else ("smtp_configured" if app.config.get("SMTP_HOST") else "logged_only")
            ),
            "smtp_port": (
                app.config.get("SMTP_PORT")
                if app.config.get("SMTP_HOST") and not app.config.get("RESEND_API_KEY")
                else None
            ),
        })

    @app.errorhandler(404)
    def handle_404(_err):
        return jsonify({"error": "Not found."}), 404

    @app.errorhandler(405)
    def handle_405(_err):
        return jsonify({"error": "Method not allowed."}), 405

    @app.errorhandler(500)
    def handle_500(err):
        db.session.rollback()
        app.logger.exception("Unhandled 500 error: %s", err)
        return jsonify({"error": "Something went wrong on our server. Please try again."}), 500

    @app.errorhandler(Exception)
    def handle_unexpected_exception(err):
        from werkzeug.exceptions import HTTPException

        if isinstance(err, HTTPException):
            return jsonify({"error": err.description or err.name}), err.code or 500
        db.session.rollback()
        app.logger.exception("Unhandled exception: %s", err)
        return jsonify({"error": "Unexpected server error. Please try again."}), 500

    @app.after_request
    def add_security_headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "SAMEORIGIN"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if request.path.startswith("/api/") and not request.path.startswith("/api/uploads/"):
            response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
            response.headers["Pragma"] = "no-cache"
            response.headers["Expires"] = "0"
        return response

    with app.app_context():
        if not app.config.get("SKIP_AUTO_CREATE"):
            db.create_all()
            _ensure_sqlite_columns()
            if not app.config.get("SKIP_SEED"):
                from app.seed import seed_database
                seed_database()

    return app

import pytest
from app import create_app
from app.auth_utils import hash_password
from app.extensions import db
from app.models import Category, Coupon, PolicyPage, Product, ProductVariant, User


@pytest.fixture
def app(tmp_path):
    db_file = tmp_path / "test_hom.db"
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    application = create_app(
        {
            "TESTING": True,
            "COOKIE_AUTH": False,
            "GOOGLE_ONLY_ADMIN": False,
            "SKIP_SEED": True,
            "SQLALCHEMY_DATABASE_URI": f"sqlite:///{db_file}",
            "SECRET_KEY": "test-secret-key",
            "JWT_SECRET": "test-jwt-secret",
            "UPLOAD_DIR": str(upload_dir),
            "SMTP_HOST": "",
            "RAZORPAY_KEY_ID": "",
            "RAZORPAY_KEY_SECRET": "",
            "SHIPROCKET_EMAIL": "",
            "SHIPROCKET_PASSWORD": "",
            "GOOGLE_CLIENT_ID": "",
        }
    )

    with application.app_context():
        admin = User(
            email="admin@test.com",
            phone="+919999900001",
            full_name="Test Admin",
            password_hash=hash_password("AdminPass@123"),
            role="admin",
        )
        customer = User(
            email="customer@test.com",
            phone="+919999900002",
            full_name="Test Customer",
            password_hash=hash_password("CustPass@123"),
            role="customer",
        )
        cat = Category(name="Sarees", slug="sarees", description="Test sarees", display_order=1)
        frocks = Category(name="Frocks", slug="frocks", description="Test frocks", display_order=2)
        db.session.add_all([admin, customer, cat, frocks])
        db.session.flush()

        prod_ready = Product(
            name="Red Lotus Frock",
            slug="red-lotus-frock",
            sku="HOM-FRK-101",
            category_id=frocks.id,
            description="Festive frock",
            base_price=3000.0,
            is_active=True,
            is_preorder=False,
            media_json=[{"url": "/images/hom-red-lotus-front.jpg", "type": "image"}],
        )
        prod_pre = Product(
            name="Organza Preorder Saree",
            slug="organza-preorder-saree",
            sku="HOM-SAR-201",
            category_id=cat.id,
            description="Limited loom saree",
            base_price=6000.0,
            is_active=True,
            is_preorder=True,
            preorder_dispatch_date="25 Jan 2027",
            preorder_advance_percent=50,
            media_json=[{"url": "/images/saree-rose-banarasi.jpg", "type": "image"}],
        )
        db.session.add_all([prod_ready, prod_pre])
        db.session.flush()

        v_m = ProductVariant(
            product_id=prod_ready.id,
            size="M",
            color="Red",
            color_hex="#d92b1d",
            sku="HOM-FRK-101-M",
            stock_qty=5,
            low_stock_threshold=3,
        )
        v_l = ProductVariant(
            product_id=prod_ready.id,
            size="L",
            color="Red",
            color_hex="#d92b1d",
            sku="HOM-FRK-101-L",
            stock_qty=2,
            low_stock_threshold=3,
        )
        v_pre = ProductVariant(
            product_id=prod_pre.id,
            size="Free Size",
            color="Rose Wine",
            color_hex="#a85a63",
            sku="HOM-SAR-201-FS",
            stock_qty=10,
            low_stock_threshold=2,
        )
        db.session.add_all([v_m, v_l, v_pre])

        coupon = Coupon(
            code="SAVE10",
            description="10% off",
            discount_type="percent",
            value=10,
            min_order_amount=2000,
            max_discount=1000,
            usage_limit=50,
            applies_to_preorder=True,
            is_active=True,
        )
        policy = PolicyPage(
            slug="privacy-policy",
            title="Privacy Policy",
            content_markdown="Privacy policy body",
        )
        db.session.add_all([coupon, policy])
        db.session.commit()

        yield application
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


def _login(client, email, password):
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.get_json()
    return res.get_json()["token"]


@pytest.fixture
def admin_headers(client):
    token = _login(client, "admin@test.com", "AdminPass@123")
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def customer_headers(client):
    token = _login(client, "customer@test.com", "CustPass@123")
    return {"Authorization": f"Bearer {token}"}

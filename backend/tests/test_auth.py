from app.extensions import db
from app.models import LoginAttempt


def test_health_endpoint(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "ok"
    assert data["brand"] == "House of Midhuna"


def test_register_login_and_duplicate_blocked(client):
    res = client.post(
        "/api/auth/register",
        json={
            "email": "new@test.com",
            "password": "Password@1",
            "full_name": "New Shopper",
            "phone": "+919876543210",
        },
    )
    assert res.status_code == 201
    assert res.get_json()["user"]["role"] == "customer"

    dup = client.post(
        "/api/auth/register",
        json={"email": "new@test.com", "password": "Password@1", "full_name": "Dup"},
    )
    assert dup.status_code == 409


def test_admin_rbac_enforced(client, customer_headers, admin_headers):
    assert client.get("/api/admin/overview").status_code == 401
    assert client.get("/api/admin/overview", headers=customer_headers).status_code == 403
    assert client.get("/api/admin/overview", headers=admin_headers).status_code == 200


def test_brute_force_lockout(app, client):
    with app.app_context():
        LoginAttempt.query.delete()
        db.session.commit()
    for _ in range(5):
        r = client.post("/api/auth/login", json={"email": "lock@test.com", "password": "wrong"})
        assert r.status_code == 401
    locked = client.post("/api/auth/login", json={"email": "lock@test.com", "password": "wrong"})
    assert locked.status_code == 429
    with app.app_context():
        rec = LoginAttempt.query.filter(LoginAttempt.key.endswith(":lock@test.com")).first()
        assert rec is not None and rec.fail_count == 5 and rec.locked_until is not None


def test_google_signin_unconfigured_returns_503(client):
    res = client.post("/api/auth/google", json={"credential": "dummy"})
    assert res.status_code == 503
    assert "not configured" in res.get_json()["error"].lower()


def test_admin_strong_password_policy(client, admin_headers):
    weak = client.post(
        "/api/auth/change-password",
        headers=admin_headers,
        json={"current_password": "AdminPass@123", "new_password": "weak"},
    )
    assert weak.status_code == 400

    strong = client.post(
        "/api/auth/change-password",
        headers=admin_headers,
        json={"current_password": "AdminPass@123", "new_password": "NewStrong@2027!"},
    )
    assert strong.status_code == 200


def test_register_stores_myntra_profile_fields(client):
    res = client.post(
        "/api/auth/register",
        json={
            "full_name": "Divya Rao",
            "email": "divya.rao@test.com",
            "password": "Password123!",
            "phone": "9876543210",
            "alternate_phone": "9876500000",
            "gender": "Female",
            "date_of_birth": "1996-05-14",
            "location": "Hyderabad",
            "preferred_size": "M",
            "session_id": "sess-reg-001",
        },
    )
    assert res.status_code == 201
    user = res.get_json()["user"]
    assert user["phone"] == "9876543210"
    assert user["alternate_phone"] == "9876500000"
    assert user["gender"] == "Female"
    assert user["date_of_birth"] == "1996-05-14"
    assert user["location"] == "Hyderabad"
    assert user["preferred_size"] == "M"


def test_forgot_and_reset_password_flow(app, client):
    from app.models import User

    fp = client.post("/api/auth/forgot-password", json={"email": "divya.rao@test.com"})
    assert fp.status_code == 200

    with app.app_context():
        u = User.query.filter_by(email="divya.rao@test.com").first()
        # User from previous test is isolated by DB fixture; register inside this test instead
        assert u is None

    client.post(
        "/api/auth/register",
        json={"full_name": "Reset Tester", "email": "reset@test.com", "password": "OldPassword1!"},
    )
    fp2 = client.post("/api/auth/forgot-password", json={"email": "reset@test.com"})
    assert fp2.status_code == 200

    with app.app_context():
        u = User.query.filter_by(email="reset@test.com").first()
        assert u is not None and u.magic_token is not None
        token = u.magic_token

    rp = client.post(
        "/api/auth/reset-password",
        json={"token": token, "new_password": "NewPassword2!"},
    )
    assert rp.status_code == 200

    login = client.post(
        "/api/auth/login",
        json={"email": "reset@test.com", "password": "NewPassword2!"},
    )
    assert login.status_code == 200

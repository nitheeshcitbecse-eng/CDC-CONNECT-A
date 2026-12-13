from tests.conftest import CDC_LOGIN, alumni_payload, auth_header


def test_health(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_register_creates_pending_alumni(client):
    res = client.post("/api/auth/register", json=alumni_payload())
    assert res.status_code == 201, res.text
    user = res.json()["user"]
    assert user["status"] == "pending"
    assert user["role"] == "alumni"
    assert user["email"] == "arjun@example.com"
    assert user["roll_number"] == "2018CSE001"


def test_login_with_email_or_roll_number(client):
    client.post("/api/auth/register", json=alumni_payload())
    by_email = client.post("/api/auth/login", json={"identifier": "ARJUN@example.com", "password": "Secret@123"})
    by_roll = client.post("/api/auth/login", json={"identifier": "2018cse001", "password": "Secret@123"})
    assert by_email.status_code == 200
    assert by_roll.status_code == 200
    me = client.get("/api/auth/me", headers=auth_header(by_roll.json()["access_token"]))
    assert me.json()["name"] == "Arjun R"


def test_wrong_password_and_missing_token(client):
    client.post("/api/auth/register", json=alumni_payload())
    res = client.post("/api/auth/login", json={"identifier": "arjun@example.com", "password": "nope"})
    assert res.status_code == 401
    assert res.json()["error"]["code"] == "invalid_credentials"
    assert client.get("/api/auth/me").status_code == 401


def test_duplicate_email_and_roll(client):
    client.post("/api/auth/register", json=alumni_payload())
    dup_email = client.post("/api/auth/register", json=alumni_payload(roll_number="OTHER1"))
    dup_roll = client.post("/api/auth/register", json=alumni_payload(email="new@example.com"))
    assert dup_email.status_code == 409
    assert dup_roll.status_code == 409


def test_validation_error_shape(client):
    res = client.post("/api/auth/register", json=alumni_payload(password="short", branch="XYZ"))
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "validation_error"
    assert res.json()["error"]["message"]


def test_cdc_login_and_cdc_only_routes(client, make_alumni):
    cdc = client.post("/api/auth/login", json=CDC_LOGIN).json()
    assert cdc["user"]["role"] == "cdc"
    token, _ = make_alumni()
    assert client.get("/api/alumni", headers=auth_header(token)).status_code == 403
    assert client.get("/api/alumni", headers=auth_header(cdc["access_token"])).status_code == 200


def test_rejected_alumni_cannot_login(client, cdc_token):
    res = client.post("/api/auth/register", json=alumni_payload())
    user_id = res.json()["user"]["id"]
    client.patch(f"/api/alumni/{user_id}/status", json={"status": "rejected"}, headers=auth_header(cdc_token))
    login = client.post("/api/auth/login", json={"identifier": "arjun@example.com", "password": "Secret@123"})
    assert login.status_code == 403


def test_profile_update_and_password_change(client, make_alumni):
    token, _ = make_alumni()
    res = client.patch("/api/users/me", json={"company": "  Zoho  ", "designation": "MTS"}, headers=auth_header(token))
    assert res.status_code == 200
    assert res.json()["company"] == "Zoho"

    bad = client.post("/api/users/me/password", json={"current_password": "wrong", "new_password": "NewPass@123"},
                      headers=auth_header(token))
    assert bad.status_code == 400
    ok = client.post("/api/users/me/password", json={"current_password": "Secret@123", "new_password": "NewPass@123"},
                     headers=auth_header(token))
    assert ok.status_code == 204
    login = client.post("/api/auth/login", json={"identifier": "arjun@example.com", "password": "NewPass@123"})
    assert login.status_code == 200


def test_avatar_upload(client, make_alumni):
    token, _ = make_alumni()
    png = b"\x89PNG\r\n\x1a\n" + b"0" * 64
    res = client.post("/api/users/me/avatar", files={"file": ("me.png", png, "image/png")}, headers=auth_header(token))
    assert res.status_code == 200, res.text
    url = res.json()["avatar_url"]
    assert url.startswith("/uploads/avatars/")
    assert client.get(url).status_code == 200

    bad = client.post("/api/users/me/avatar", files={"file": ("x.txt", b"hi", "text/plain")},
                      headers=auth_header(token))
    assert bad.status_code == 400

def test_alumni_cannot_clear_contact_or_batch(client, make_alumni):
    token, _ = make_alumni()
    for field in ("phone", "batch", "branch", "name"):
        res = client.patch("/api/users/me", json={field: None}, headers=auth_header(token))
        assert res.status_code == 400, field


def test_seed_demo_skips_when_demo_alumni_remain(client):
    from app.database import SessionLocal
    from app.models import Referral
    from app.services.seed_service import seed_demo

    with SessionLocal() as db:
        assert seed_demo(db) is True
        # Every referral gets deleted, but the demo alumni are still there.
        for referral in db.query(Referral).all():
            db.delete(referral)
        db.commit()
        assert seed_demo(db) is False  # used to crash on the duplicate email / roll number


def test_password_over_72_bytes_is_refused_not_a_crash(client, make_alumni):
    # 30 Tamil letters: under the 72-character limit but 90 bytes, more than bcrypt accepts.
    long_password = "த" * 30
    res = client.post("/api/auth/register", json=alumni_payload(password=long_password))
    assert res.status_code == 422
    assert res.json()["error"]["message"].startswith("Password: Too long.")

    token, _ = make_alumni()
    res = client.post("/api/users/me/password", json={"current_password": "Secret@123", "new_password": long_password},
                      headers=auth_header(token))
    assert res.status_code == 422

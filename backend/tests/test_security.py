"""Account security: who becomes the CDC, sign-in lookup and limits, signing out other devices,
profile photos that survive a redeploy, and refusing unsafe settings on a hosted database."""

import os

import pytest
from pydantic import ValidationError
from sqlalchemy import func, select

from app.config import DEV_JWT_SECRET, Settings, is_local_database, settings
from app.core.rate_limit import MAX_FAILURES_PER_ACCOUNT
from app.database import SessionLocal
from app.models import Avatar, Role, User
from app.services import seed_service
from tests.conftest import CDC_LOGIN, alumni_payload, auth_header

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 64


def _cdc_ids() -> list[int]:
    with SessionLocal() as db:
        return list(db.scalars(select(User.id).where(User.role == Role.CDC)))


# ---- Who is the CDC ----

def test_alumnus_with_the_admin_email_is_not_made_cdc(client, make_alumni, monkeypatch):
    _, alumnus = make_alumni(email="cdc-new@example.com")
    monkeypatch.setattr(settings, "CDC_ADMIN_EMAIL", "cdc-new@example.com")
    with SessionLocal() as db:
        admin = seed_service.ensure_cdc_admin(db)
        assert admin.email == "cdc@test.example.com"
        assert db.get(User, alumnus["id"]).role == Role.ALUMNI


def test_no_cdc_and_admin_email_taken_refuses_to_start(client, make_alumni, monkeypatch):
    _, alumnus = make_alumni(email="cdc-new@example.com")
    with SessionLocal() as db:
        db.query(User).filter(User.role == Role.CDC).delete()
        db.commit()
    monkeypatch.setattr(settings, "CDC_ADMIN_EMAIL", "CDC-New@example.com")
    with SessionLocal() as db, pytest.raises(RuntimeError, match="CDC_ADMIN_EMAIL"):
        seed_service.ensure_cdc_admin(db)
    with SessionLocal() as db:
        assert db.get(User, alumnus["id"]).role == Role.ALUMNI


def test_cdc_email_change_does_not_create_a_second_cdc(client, cdc_token):
    res = client.patch("/api/users/me", json={"email": "placements@test.example.com"}, headers=auth_header(cdc_token))
    assert res.status_code == 200, res.text
    before = _cdc_ids()
    with SessionLocal() as db:  # what a restart does
        seed_service.ensure_cdc_admin(db)
    assert _cdc_ids() == before and len(before) == 1


def test_hosted_server_will_not_create_cdc_with_the_example_password(client, monkeypatch):
    with SessionLocal() as db:
        db.query(User).filter(User.role == Role.CDC).delete()
        db.commit()
    monkeypatch.setattr(settings, "CDC_ADMIN_PASSWORD", "ChangeMe@123")
    monkeypatch.setattr(settings, "ENV", "production")
    with SessionLocal() as db, pytest.raises(RuntimeError, match="CDC_ADMIN_PASSWORD"):
        seed_service.ensure_cdc_admin(db)
    assert _cdc_ids() == []

    monkeypatch.setattr(settings, "CDC_ADMIN_PASSWORD", "A-Real@Password-123")
    with SessionLocal() as db:
        seed_service.ensure_cdc_admin(db)
    assert len(_cdc_ids()) == 1


def test_example_password_is_fine_on_a_local_database(client, monkeypatch):
    with SessionLocal() as db:
        db.query(User).filter(User.role == Role.CDC).delete()
        db.commit()
    monkeypatch.setattr(settings, "CDC_ADMIN_PASSWORD", "ChangeMe@123")
    with SessionLocal() as db:
        seed_service.ensure_cdc_admin(db)
    assert len(_cdc_ids()) == 1


def test_seeding_twice_adds_nothing(client):
    with SessionLocal() as db:
        assert seed_service.seed_demo(db) is True
    with SessionLocal() as db:
        assert seed_service.seed_demo(db) is False
        assert db.scalar(select(func.count(User.id)).where(User.role == Role.CDC)) == 1


# ---- Settings ----

def test_dev_jwt_secret_refused_on_a_hosted_database():
    hosted = "postgresql+psycopg://u:p@dpg-abc.oregon-postgres.render.com/cdc"
    with pytest.raises(ValidationError, match="JWT_SECRET"):
        Settings(ENV="development", JWT_SECRET=DEV_JWT_SECRET, DATABASE_URL=hosted)
    assert Settings(ENV="development", JWT_SECRET="x" * 40, DATABASE_URL=hosted).JWT_SECRET == "x" * 40
    local = "postgresql+psycopg://postgres:postgres@localhost:5432/cdc"
    assert Settings(ENV="development", JWT_SECRET=DEV_JWT_SECRET, DATABASE_URL=local).JWT_SECRET == DEV_JWT_SECRET


def test_is_local_database():
    assert is_local_database("sqlite:///x.db")
    assert is_local_database("postgresql://postgres@localhost/cdc")
    assert is_local_database("postgresql://postgres@127.0.0.1:5432/cdc")
    assert is_local_database("postgresql://postgres@db/cdc")  # docker-compose
    assert not is_local_database("postgresql://u:p@db.example.com/cdc")


# ---- Sign-in ----

@pytest.mark.parametrize("roll", ["a@b.com", "2020 CSE 1", "2020_CSE", "-2020CSE"])
def test_roll_number_characters(client, roll):
    res = client.post("/api/auth/register", json=alumni_payload(roll_number=roll))
    assert res.status_code == 422
    assert res.json()["error"]["message"] == "Roll number: use letters, digits, / or - only."


def test_roll_number_with_slash_or_dash_is_accepted(client):
    res = client.post("/api/auth/register", json=alumni_payload(roll_number="2020/cse-01"))
    assert res.status_code == 201, res.text
    assert res.json()["user"]["roll_number"] == "2020/CSE-01"


def test_sign_in_by_email_or_roll_number(client, make_alumni):
    make_alumni()
    for identifier in ("arjun@example.com", "ARJUN@example.com", "2018cse001", " 2018CSE001 "):
        res = client.post("/api/auth/login", json={"identifier": identifier, "password": "Secret@123"})
        assert res.status_code == 200, (identifier, res.text)


def test_repeated_wrong_passwords_are_refused_for_a_while(client, make_alumni):
    make_alumni()
    wrong = {"identifier": "arjun@example.com", "password": "Wrong@123"}
    for _ in range(MAX_FAILURES_PER_ACCOUNT):
        assert client.post("/api/auth/login", json=wrong).status_code == 401
    blocked = client.post("/api/auth/login", json={**wrong, "password": "Secret@123"})
    assert blocked.status_code == 429
    assert blocked.json()["error"]["code"] == "too_many_requests"
    assert "15 minutes" in blocked.json()["error"]["message"]
    # Other accounts are not locked out by it.
    assert client.post("/api/auth/login", json=CDC_LOGIN).status_code == 200


def test_successful_sign_in_resets_the_count(client, make_alumni):
    make_alumni()
    wrong = {"identifier": "2018CSE001", "password": "Wrong@123"}
    for _ in range(MAX_FAILURES_PER_ACCOUNT - 1):
        client.post("/api/auth/login", json=wrong)
    assert client.post("/api/auth/login", json={**wrong, "password": "Secret@123"}).status_code == 200
    for _ in range(MAX_FAILURES_PER_ACCOUNT - 1):
        assert client.post("/api/auth/login", json=wrong).status_code == 401


def test_wrong_current_password_is_limited_too(client, make_alumni):
    token, _ = make_alumni()
    body = {"current_password": "Wrong@123", "new_password": "NewPass@123"}
    for _ in range(MAX_FAILURES_PER_ACCOUNT):
        assert client.post("/api/users/me/password", json=body, headers=auth_header(token)).status_code == 400
    res = client.post("/api/users/me/password", json={**body, "current_password": "Secret@123"},
                      headers=auth_header(token))
    assert res.status_code == 429


# ---- Password change signs out other devices ----

def test_password_change_signs_out_other_devices_only(client, make_alumni):
    phone, _ = make_alumni()
    laptop = client.post("/api/auth/login", json={"identifier": "arjun@example.com", "password": "Secret@123"})
    laptop = laptop.json()["access_token"]
    assert phone != laptop

    res = client.post("/api/users/me/password", json={"current_password": "Secret@123", "new_password": "NewPass@123"},
                      headers=auth_header(laptop))
    assert res.status_code == 204

    assert client.get("/api/auth/me", headers=auth_header(laptop)).status_code == 200
    old = client.get("/api/auth/me", headers=auth_header(phone))
    assert old.status_code == 401
    assert old.json()["error"]["code"] == "invalid_token"

    fresh = client.post("/api/auth/login", json={"identifier": "arjun@example.com", "password": "NewPass@123"})
    assert client.get("/api/auth/me", headers=auth_header(fresh.json()["access_token"])).status_code == 200


def test_second_password_change_from_another_device_signs_out_the_first(client, make_alumni):
    phone, _ = make_alumni()
    client.post("/api/users/me/password", json={"current_password": "Secret@123", "new_password": "NewPass@123"},
                headers=auth_header(phone))
    laptop = client.post("/api/auth/login", json={"identifier": "arjun@example.com", "password": "NewPass@123"})
    laptop = laptop.json()["access_token"]
    client.post("/api/users/me/password", json={"current_password": "NewPass@123", "new_password": "Third@1234"},
                headers=auth_header(laptop))
    assert client.get("/api/auth/me", headers=auth_header(laptop)).status_code == 200
    assert client.get("/api/auth/me", headers=auth_header(phone)).status_code == 401


# ---- Profile photos live in the database ----

def test_avatar_is_stored_in_the_database_not_on_disk(client, make_alumni):
    token, user = make_alumni()
    res = client.post("/api/users/me/avatar", files={"file": ("me.png", PNG, "image/png")}, headers=auth_header(token))
    assert res.status_code == 200, res.text
    url = res.json()["avatar_url"]

    folder = os.path.join(settings.UPLOAD_DIR, "avatars")
    assert not os.path.isdir(folder) or os.listdir(folder) == []
    photo = client.get(url)
    assert photo.status_code == 200
    assert photo.content == PNG
    assert photo.headers["content-type"] == "image/png"
    assert "immutable" in photo.headers["cache-control"]

    # A new photo replaces the old one; the old address stops working.
    second = client.post("/api/users/me/avatar", files={"file": ("me.jpg", b"\xff\xd8\xff\xe0" + b"1" * 64, "")},
                         headers=auth_header(token)).json()["avatar_url"]
    assert second != url and second.endswith(".jpg")
    assert client.get(url).status_code == 404
    assert client.get(second).headers["content-type"] == "image/jpeg"
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(Avatar)) == 1
        assert db.get(Avatar, user["id"]).filename == second.rsplit("/", 1)[1]


def test_photo_saved_on_disk_by_the_old_version_is_still_served(client):
    folder = os.path.join(settings.UPLOAD_DIR, "avatars")
    os.makedirs(folder, exist_ok=True)
    with open(os.path.join(folder, "7-legacyabcd.png"), "wb") as out:
        out.write(PNG)
    res = client.get("/uploads/avatars/7-legacyabcd.png")
    assert res.status_code == 200 and res.content == PNG


@pytest.mark.parametrize("path", ["/uploads/avatars/missing.png", "/uploads/avatars/..%2F..%2Fsecret.png",
                                  "/uploads/avatars/notes.txt", "/uploads/test.db"])
def test_unknown_photo_paths_are_404(client, path):
    res = client.get(path)
    assert res.status_code == 404
    assert "error" in res.json()

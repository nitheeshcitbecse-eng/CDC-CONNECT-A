"""Behaviour this backend adds over the earlier one: content-checked uploads, safe file names,
date rules that only apply when a date changes, and refusing a weak secret in production."""

from datetime import date, timedelta

import pytest
from pydantic import ValidationError

from app.config import Settings
from app.database import SessionLocal
from app.models import Referral
from app.utils.csv_export import safe_cell
from app.utils.images import image_extension
from app.utils.text import clean_text, slugify
from tests.conftest import auth_header, opening_payload, referral_payload

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 64
JPEG = b"\xff\xd8\xff\xe0" + b"0" * 64
WEBP = b"RIFF\x00\x00\x00\x00WEBPVP8 " + b"0" * 64


def test_image_extension_reads_the_bytes():
    assert image_extension(PNG) == ".png"
    assert image_extension(JPEG) == ".jpg"
    assert image_extension(WEBP) == ".webp"
    assert image_extension(b"<html><script>alert(1)</script>") is None
    assert image_extension(b"") is None


def test_avatar_type_comes_from_content_not_label(client, make_alumni):
    token, _ = make_alumni()
    disguised = client.post(
        "/api/users/me/avatar",
        files={"file": ("me.png", b"<html>not an image</html>", "image/png")},
        headers=auth_header(token),
    )
    assert disguised.status_code == 400

    unlabelled = client.post(
        "/api/users/me/avatar",
        files={"file": ("photo", JPEG, "application/octet-stream")},
        headers=auth_header(token),
    )
    assert unlabelled.status_code == 200, unlabelled.text
    assert unlabelled.json()["avatar_url"].endswith(".jpg")


def test_avatar_size_limit(client, make_alumni):
    token, _ = make_alumni()
    too_big = PNG + b"0" * (2 * 1024 * 1024)
    res = client.post("/api/users/me/avatar", files={"file": ("big.png", too_big, "image/png")},
                      headers=auth_header(token))
    assert res.status_code == 400
    assert "2 MB" in res.json()["error"]["message"]


def test_csv_filename_is_ascii_for_any_company_name(client, cdc_token):
    opening = client.post("/api/openings", json=opening_payload(company="சென்னை Labs", role="Dev / Ops"),
                          headers=auth_header(cdc_token)).json()
    res = client.get(f"/api/openings/{opening['id']}/applicants/export", headers=auth_header(cdc_token))
    assert res.status_code == 200
    assert 'filename="applicants-labs-dev-ops.csv"' in res.headers["content-disposition"]
    assert res.content.startswith("﻿".encode())  # BOM for Excel


def test_referral_edit_keeps_an_expired_date_but_refuses_a_new_past_one(client, make_alumni):
    token, _ = make_alumni()
    ref = client.post("/api/referrals", json=referral_payload(), headers=auth_header(token)).json()
    expired = date.today() - timedelta(days=3)
    with SessionLocal() as db:
        db.get(Referral, ref["id"]).apply_by = expired
        db.commit()

    # The app sends the whole form back: the unchanged, already-past date is fine.
    same = client.patch(f"/api/referrals/{ref['id']}",
                        json={"apply_by": expired.isoformat(), "status": "closed"}, headers=auth_header(token))
    assert same.status_code == 200, same.text
    assert same.json()["status"] == "closed"

    other_past = (date.today() - timedelta(days=1)).isoformat()
    moved = client.patch(f"/api/referrals/{ref['id']}", json={"apply_by": other_past}, headers=auth_header(token))
    assert moved.status_code == 400


def test_opening_edit_resending_saved_dates_is_allowed(client, cdc_token):
    opening = client.post("/api/openings", json=opening_payload(), headers=auth_header(cdc_token)).json()
    res = client.patch(
        f"/api/openings/{opening['id']}",
        json={"apply_by": opening["apply_by"], "interview_date": opening["interview_date"], "role": "SDE Intern"},
        headers=auth_header(cdc_token),
    )
    assert res.status_code == 200, res.text
    assert res.json()["role"] == "SDE Intern"


def test_referral_list_paging_total(client, make_alumni, cdc_token):
    token, _ = make_alumni()
    for i in range(3):
        client.post("/api/referrals", json=referral_payload(role=f"Role {i}"), headers=auth_header(token))
    page = client.get("/api/referrals", params={"limit": 2, "offset": 2}, headers=auth_header(cdc_token))
    assert page.headers["X-Total-Count"] == "3" and len(page.json()) == 1
    past_end = client.get("/api/referrals", params={"limit": 2, "offset": 10}, headers=auth_header(cdc_token))
    assert past_end.headers["X-Total-Count"] == "3" and past_end.json() == []


def test_production_refuses_weak_jwt_secret():
    with pytest.raises(ValidationError):
        Settings(ENV="production", JWT_SECRET="dev-secret-change-me")
    with pytest.raises(ValidationError):
        Settings(ENV="production", JWT_SECRET="short")
    assert Settings(ENV="production", JWT_SECRET="x" * 40).is_production


def test_text_helpers():
    assert clean_text("  Nimbus   Labs ") == "Nimbus Labs"
    assert clean_text("line one\n  line two  ") == "line one\n  line two"
    assert clean_text("   ") is None
    assert slugify("Corvex Systems--Backend Intern") == "corvex-systems-backend-intern"
    assert slugify("சென்னை", fallback="7") == "7"
    assert safe_cell("=SUM(1)") == "'=SUM(1)"
    assert safe_cell(None) == ""

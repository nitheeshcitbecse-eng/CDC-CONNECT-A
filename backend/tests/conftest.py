import os
import tempfile

# Configure the app for tests BEFORE it is imported.
_tmp = tempfile.mkdtemp(prefix="cdc-connect-tests-")
# Tests drop every table, so they never use DATABASE_URL: a throwaway SQLite file, or a
# database you name in TEST_DATABASE_URL (e.g. a scratch Postgres).
os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL") or f"sqlite:///{os.path.join(_tmp, 'test.db')}"
os.environ["JWT_SECRET"] = "test-secret-key-that-is-at-least-32-bytes-long"
os.environ["CDC_ADMIN_EMAIL"] = "cdc@test.example.com"
os.environ["CDC_ADMIN_PASSWORD"] = "CdcPass@123"
os.environ["SEED_DEMO"] = "false"
# The fixture builds tables from the models; tests/test_migrations.py covers Alembic.
os.environ["AUTO_MIGRATE"] = "false"
os.environ["ENV"] = "test"
os.environ["UPLOAD_DIR"] = os.path.join(_tmp, "uploads")
os.environ["KEEP_AWAKE_URL"] = ""
# Never call a real AI provider, whatever backend/.env holds: tests stub the evaluator.
os.environ["LLM_PROVIDER"] = "groq"
os.environ["GROQ_API_KEY"] = ""
os.environ["OPENAI_API_KEY"] = ""
os.environ["LLM_TEMPERATURE"] = ""

from datetime import date, timedelta  # noqa: E402

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import app.models  # noqa: E402,F401
from app.core.rate_limit import limiter  # noqa: E402
from app.database import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.services.seed_service import ensure_cdc_admin  # noqa: E402

CDC_LOGIN = {"identifier": "cdc@test.example.com", "password": "CdcPass@123"}


@pytest.fixture(autouse=True)
def _reset_rate_limits():
    # Wrong-password counts live in memory for the whole process: start each test clean.
    limiter.reset()
    yield
    limiter.reset()


@pytest.fixture()
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        ensure_cdc_admin(db)
    with TestClient(app) as test_client:
        yield test_client


def auth_header(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def alumni_payload(**overrides) -> dict:
    data = {
        "name": "Arjun R",
        "roll_number": "2018cse001",
        "email": "Arjun@Example.com",
        "phone": "+91 98765 43210",
        "batch": 2023,
        "branch": "CSE",
        "company": "Nimbus Labs",
        "designation": "SDE",
        "password": "Secret@123",
    }
    data.update(overrides)
    return data


@pytest.fixture()
def cdc_token(client) -> str:
    res = client.post("/api/auth/login", json=CDC_LOGIN)
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


@pytest.fixture()
def make_alumni(client, cdc_token):
    """Register an alumnus and (by default) have the CDC verify them. Returns (token, user)."""

    def _make(verified: bool = True, **overrides):
        res = client.post("/api/auth/register", json=alumni_payload(**overrides))
        assert res.status_code == 201, res.text
        body = res.json()
        if verified:
            v = client.patch(
                f"/api/alumni/{body['user']['id']}/status",
                json={"status": "verified"},
                headers=auth_header(cdc_token),
            )
            assert v.status_code == 200, v.text
        return body["access_token"], body["user"]

    return _make


def referral_payload(**overrides) -> dict:
    data = {
        "company": "Nimbus Labs",
        "role": "SDE 1",
        "job_type": "full_time",
        "location": "Bengaluru",
        "referral_count": 3,
        "apply_by": (date.today() + timedelta(days=5)).isoformat(),
        "branches": ["CSE", "IT", "AI & DS"],
        "batches": [2027, 2026],
        "min_cgpa": 7.5,
        "jd_link": "https://careers.example.com/sde-1",
        "notes": "Strong DSA and one backend project.",
    }
    data.update(overrides)
    return data


def opening_payload(**overrides) -> dict:
    data = {
        "type": "hiring_drive",
        "company": "Corvex Systems",
        "role": "Backend Intern",
        "interview_date": (date.today() + timedelta(days=8)).isoformat(),
        "apply_by": (date.today() + timedelta(days=4)).isoformat(),
        "location": "On campus",
        "batch_from": 2022,
        "batch_to": 2025,
        "description": "6-month internship with PPO.",
    }
    data.update(overrides)
    return data
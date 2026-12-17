"""Applying with a resume, background scoring, and the CDC's AI shortlist, through the API.

The LLM is stubbed: each test resume carries a "MARKER <skill> <experience> <comparison>" line that
the fake evaluator turns into scores. TestClient runs background tasks before returning.
"""

import re
from datetime import UTC, date, datetime, timedelta

import pytest

from app.config import settings
from app.database import SessionLocal
from app.models import Application, ApplicationStatus, Opening
from app.schemas import ResumeEvaluation
from app.services import resume_scoring
from app.services.pdf_text import SCANNED_PDF
from tests.conftest import auth_header, opening_payload
from tests.pdf_factory import resume_pdf, scanned_pdf

MARKER = re.compile(r"MARKER (\d+) (\d+) (\w+)")


def fake_evaluate(opening, resume_text, *, profile_company=None, client=None):
    skill, experience, comparison = MARKER.search(resume_text).groups()
    return ResumeEvaluation(
        skill_match_score=int(skill),
        experience_relevance_score=int(experience),
        matched_skills=["Python"],
        missing_skills=["SQL"],
        current_company=None,
        company_comparison=comparison,
        reason="Builds Python APIs in production.",
    )


@pytest.fixture()
def fake_ai(monkeypatch):
    monkeypatch.setattr(resume_scoring, "evaluate_resume", fake_evaluate)


@pytest.fixture()
def opening(client, cdc_token):
    payload = opening_payload(required_skills=["Python", "SQL"], shortlist_size=2)
    res = client.post("/api/openings", json=payload, headers=auth_header(cdc_token))
    assert res.status_code == 201, res.text
    return res.json()


def apply(client, opening_id, token, pdf=None, content_type="application/pdf"):
    files = {"resume": ("resume.pdf", pdf if pdf is not None else resume_pdf("MARKER 80 70 similar"), content_type)}
    return client.post(f"/api/openings/{opening_id}/applications", files=files, headers=auth_header(token))


def make_applicant(make_alumni, n: int, **overrides):
    return make_alumni(email=f"alum{n}@example.com", roll_number=f"2020CSE{n:03d}", name=f"Alum {n}",
                       phone=f"+91 90000 000{n:02d}", batch=2023, **overrides)


def db_application(application_id: int) -> Application:
    with SessionLocal() as db:
        return db.get(Application, application_id)


def test_opening_takes_skills_and_shortlist_size(client, cdc_token):
    res = client.post("/api/openings", json=opening_payload(required_skills=[" Python ", "python", "SQL", ""],
                                                            shortlist_size=4), headers=auth_header(cdc_token))
    assert res.status_code == 201, res.text
    assert res.json()["required_skills"] == ["Python", "SQL"]
    assert res.json()["shortlist_size"] == 4

    patched = client.patch(f"/api/openings/{res.json()['id']}", json={"shortlist_size": 2, "required_skills": ["Go"]},
                           headers=auth_header(cdc_token))
    assert patched.status_code == 200
    assert patched.json()["shortlist_size"] == 2 and patched.json()["required_skills"] == ["Go"]


def test_old_clients_get_defaults_and_bad_sizes_are_refused(client, cdc_token):
    res = client.post("/api/openings", json=opening_payload(), headers=auth_header(cdc_token))
    assert res.json()["required_skills"] == [] and res.json()["shortlist_size"] == 3
    for size in (1, 6):
        bad = client.post("/api/openings", json=opening_payload(shortlist_size=size), headers=auth_header(cdc_token))
        assert bad.status_code == 422
        assert bad.json()["error"]["code"] == "validation_error"


def test_resume_is_scored_and_shortlisted(client, cdc_token, make_alumni, opening, fake_ai):
    resumes = {
        1: "MARKER 90 80 similar",  # final 87 -> rank 1
        2: "MARKER 70 60 lower",  # final 67 -> rank 2
        3: "MARKER 65 50 better",  # final 61 -> outside the top 2
        4: "MARKER 95 95 much_better",  # rejected: current company much stronger
        5: "MARKER 40 90 similar",  # below the skill bar
    }
    for n, marker in resumes.items():
        token, _ = make_applicant(make_alumni, n)
        res = apply(client, opening["id"], token, resume_pdf(marker))
        assert res.status_code == 201, res.text
        assert res.json()["status"] == "pending"
        assert db_application(res.json()["application_id"]).resume_text is None  # dropped once scored

    res = client.get(f"/api/openings/{opening['id']}/shortlist", headers=auth_header(cdc_token))
    assert res.status_code == 200, res.text
    body = res.json()
    assert "resume_text" not in res.text
    assert body["opening"]["shortlist_size"] == 2
    assert body["stats"] == {"total": 5, "scored": 5, "pending": 0, "processing": 0, "failed": 0, "without_resume": 0}
    ranked = [(c["rank"], c["name"], c["final_score"]) for c in body["shortlist"]]
    assert ranked == [(1, "Alum 1", 87), (2, "Alum 2", 67)]
    top = body["shortlist"][0]
    assert top["email"] == "alum1@example.com" and top["phone"] == "+91 90000 00001"
    assert top["current_company"] == "Nimbus Labs"  # from the profile when the resume didn't say
    assert top["matched_skills"] == ["Python"] and top["missing_skills"] == ["SQL"]
    assert [c["name"] for c in body["rejected_overqualified"]] == ["Alum 4"]
    assert "rank" not in body["rejected_overqualified"][0]
    assert body["below_threshold_count"] == 1
    assert body["min_skill_score"] == settings.MIN_SKILL_SCORE


def test_my_application_shows_status_but_no_scores(client, make_alumni, opening, fake_ai):
    token, _ = make_applicant(make_alumni, 1)
    before = client.get(f"/api/openings/{opening['id']}/applications/me", headers=auth_header(token))
    assert before.status_code == 200 and before.json()["applied"] is False

    apply(client, opening["id"], token)
    after = client.get(f"/api/openings/{opening['id']}/applications/me", headers=auth_header(token)).json()
    assert after["applied"] is True and after["status"] == "scored" and after["has_resume"] is True
    assert "score" not in str(after.keys())
    listed = client.get(f"/api/openings/{opening['id']}", headers=auth_header(token)).json()
    assert listed["has_applied"] is True


def test_second_application_is_409(client, make_alumni, opening, fake_ai):
    token, _ = make_applicant(make_alumni, 1)
    assert apply(client, opening["id"], token).status_code == 201
    again = apply(client, opening["id"], token)
    assert again.status_code == 409
    assert again.json()["error"]["message"] == "You've already applied to this opening."


def test_one_tap_application_then_resume_explains_what_to_do(client, make_alumni, opening, fake_ai):
    token, _ = make_applicant(make_alumni, 1)
    assert client.post(f"/api/openings/{opening['id']}/apply", headers=auth_header(token)).status_code == 201
    res = apply(client, opening["id"], token)
    assert res.status_code == 409
    assert "Withdraw" in res.json()["error"]["message"]

    # Withdrawing (existing endpoint) makes room for the resume application.
    assert client.delete(f"/api/openings/{opening['id']}/apply", headers=auth_header(token)).status_code == 200
    assert apply(client, opening["id"], token).status_code == 201


def test_upload_checks(client, make_alumni, opening, monkeypatch):
    token, _ = make_applicant(make_alumni, 1)

    not_pdf = apply(client, opening["id"], token, b"<html>hello</html>", "text/html")
    assert not_pdf.status_code == 400 and not_pdf.json()["error"]["code"] == "not_pdf"

    disguised = apply(client, opening["id"], token, b"PK\x03\x04 docx inside", "application/pdf")
    assert disguised.status_code == 400

    scanned = apply(client, opening["id"], token, scanned_pdf())
    assert scanned.status_code == 422
    assert scanned.json()["error"]["message"] == SCANNED_PDF

    monkeypatch.setattr(settings, "RESUME_MAX_MB", 1)
    too_big = apply(client, opening["id"], token, resume_pdf() + b"%" * (1024 * 1024 + 10))
    assert too_big.status_code == 413
    assert "1 MB" in too_big.json()["error"]["message"]

    no_file = client.post(f"/api/openings/{opening['id']}/applications", data={"other": "x"},
                          files={"note": ("a.txt", b"hi", "text/plain")}, headers=auth_header(token))
    assert no_file.status_code == 400

    json_body = client.post(f"/api/openings/{opening['id']}/applications", json={"resume": "x"},
                            headers=auth_header(token))
    assert json_body.status_code == 400

    # Nothing was saved by the failed attempts.
    me = client.get(f"/api/openings/{opening['id']}/applications/me", headers=auth_header(token)).json()
    assert me["applied"] is False


def test_past_closing_date_is_400(client, make_alumni, opening):
    with SessionLocal() as db:
        db.get(Opening, opening["id"]).apply_by = date.today() - timedelta(days=2)
        db.commit()
    token, _ = make_applicant(make_alumni, 1)
    res = apply(client, opening["id"], token)
    assert res.status_code == 400
    assert res.json()["error"]["message"] == "The last date to apply has passed."


def test_roles(client, cdc_token, make_alumni, opening):
    pending_token, _ = make_applicant(make_alumni, 1, verified=False)
    assert apply(client, opening["id"], pending_token).status_code == 403
    assert apply(client, opening["id"], cdc_token).status_code == 403

    alumni_token, _ = make_applicant(make_alumni, 2)
    assert client.get(f"/api/openings/{opening['id']}/shortlist", headers=auth_header(alumni_token)).status_code == 403
    assert client.post(f"/api/openings/{opening['id']}/shortlist/rescore",
                       headers=auth_header(alumni_token)).status_code == 403
    assert client.get("/api/openings/999/shortlist", headers=auth_header(cdc_token)).status_code == 404


def test_missing_api_key_fails_then_retry_scores(client, cdc_token, make_alumni, opening, monkeypatch):
    token, _ = make_applicant(make_alumni, 1)
    created = apply(client, opening["id"], token, resume_pdf("MARKER 85 85 similar")).json()

    failed = db_application(created["application_id"])
    assert failed.status == ApplicationStatus.FAILED
    assert "GROQ_API_KEY" in failed.error_message
    assert failed.resume_text is not None  # kept, so it can be retried

    shortlist = client.get(f"/api/openings/{opening['id']}/shortlist", headers=auth_header(cdc_token)).json()
    assert shortlist["stats"]["failed"] == 1 and shortlist["shortlist"] == []
    assert "GROQ_API_KEY" in shortlist["last_error"]

    monkeypatch.setattr(resume_scoring, "evaluate_resume", fake_evaluate)
    res = client.post(f"/api/openings/{opening['id']}/shortlist/rescore", headers=auth_header(cdc_token))
    assert res.status_code == 202 and res.json() == {"queued": 1}

    scored = db_application(created["application_id"])
    assert scored.status == ApplicationStatus.SCORED and scored.resume_text is None and scored.error_message is None
    shortlist = client.get(f"/api/openings/{opening['id']}/shortlist", headers=auth_header(cdc_token)).json()
    assert [c["final_score"] for c in shortlist["shortlist"]] == [85]
    assert shortlist["last_error"] is None

    nothing_left = client.post(f"/api/openings/{opening['id']}/shortlist/rescore", headers=auth_header(cdc_token))
    assert nothing_left.json() == {"queued": 0}


def test_unexpected_error_marks_failed(client, make_alumni, opening, monkeypatch):
    def broken(*args, **kwargs):
        raise RuntimeError("boom")

    monkeypatch.setattr(resume_scoring, "evaluate_resume", broken)
    token, _ = make_applicant(make_alumni, 1)
    created = apply(client, opening["id"], token).json()
    application = db_application(created["application_id"])
    assert application.status == ApplicationStatus.FAILED
    assert application.error_message == resume_scoring.UNEXPECTED_FAILURE


def test_scoring_never_runs_twice(client, make_alumni, opening, fake_ai):
    token, _ = make_applicant(make_alumni, 1)
    created = apply(client, opening["id"], token).json()
    # Already scored, so a second task (e.g. a double Retry) does nothing.
    resume_scoring.score_application(created["application_id"])
    assert db_application(created["application_id"]).status == ApplicationStatus.SCORED


def test_startup_recovery_fails_interrupted_scoring(client, make_alumni, opening):
    now = datetime.now(UTC)
    old = now - timedelta(minutes=30)
    ids = {}
    with SessionLocal() as db:
        cases = [
            (ApplicationStatus.PROCESSING, old),  # cut off by a restart
            (ApplicationStatus.PROCESSING, now),  # another worker is scoring it right now
            (ApplicationStatus.PENDING, None),  # queued, never started
        ]
        for n, (status, started) in enumerate(cases, start=1):
            _, user = make_applicant(make_alumni, n)
            application = Application(opening_id=opening["id"], alumni_id=user["id"], status=status,
                                      resume_text="text", processing_started_at=started, created_at=old)
            db.add(application)
            db.commit()
            ids[n] = application.id
        assert resume_scoring.recover_interrupted_scoring(db, now=now) == 2

    assert db_application(ids[1]).status == ApplicationStatus.FAILED
    assert db_application(ids[1]).error_message == resume_scoring.INTERRUPTED
    assert db_application(ids[2]).status == ApplicationStatus.PROCESSING  # still running elsewhere
    assert db_application(ids[3]).status == ApplicationStatus.FAILED


def test_deleting_the_opening_deletes_its_applications(client, cdc_token, make_alumni, opening, fake_ai):
    token, _ = make_applicant(make_alumni, 1)
    created = apply(client, opening["id"], token).json()
    assert client.delete(f"/api/openings/{opening['id']}", headers=auth_header(cdc_token)).status_code == 204
    assert db_application(created["application_id"]) is None


def test_empty_shortlist(client, cdc_token, opening):
    body = client.get(f"/api/openings/{opening['id']}/shortlist", headers=auth_header(cdc_token)).json()
    assert body["stats"]["total"] == 0
    assert body["shortlist"] == [] and body["rejected_overqualified"] == [] and body["below_threshold_count"] == 0

from datetime import date, timedelta

from tests.conftest import auth_header, opening_payload


def test_only_cdc_can_post_openings(client, make_alumni, cdc_token):
    token, _ = make_alumni()
    assert client.post("/api/openings", json=opening_payload(), headers=auth_header(token)).status_code == 403
    res = client.post("/api/openings", json=opening_payload(), headers=auth_header(cdc_token))
    assert res.status_code == 201, res.text
    assert res.json()["applicant_count"] == 0


def test_opening_validation(client, cdc_token):
    bad_range = client.post("/api/openings", json=opening_payload(batch_from=2026, batch_to=2022),
                            headers=auth_header(cdc_token))
    assert bad_range.status_code == 422


def test_apply_flow(client, make_alumni, cdc_token):
    opening = client.post("/api/openings", json=opening_payload(), headers=auth_header(cdc_token)).json()
    token, user = make_alumni(batch=2023)

    listed = client.get("/api/openings", headers=auth_header(token)).json()
    assert listed[0]["has_applied"] is False and listed[0]["is_eligible"] is True
    assert listed[0]["applicant_count"] is None

    applied = client.post(f"/api/openings/{opening['id']}/apply", headers=auth_header(token))
    assert applied.status_code == 201, applied.text
    assert applied.json()["has_applied"] is True

    again = client.post(f"/api/openings/{opening['id']}/apply", headers=auth_header(token))
    assert again.status_code == 409

    applicants = client.get(f"/api/openings/{opening['id']}/applicants", headers=auth_header(cdc_token)).json()
    assert len(applicants) == 1 and applicants[0]["alumni"]["phone"] == user["phone"]

    cdc_list = client.get("/api/openings", headers=auth_header(cdc_token)).json()
    assert cdc_list[0]["applicant_count"] == 1

    csv_res = client.get(f"/api/openings/{opening['id']}/applicants/export", headers=auth_header(cdc_token))
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert "Arjun R" in csv_res.text
    assert "attachment" in csv_res.headers["content-disposition"]

    withdrawn = client.delete(f"/api/openings/{opening['id']}/apply", headers=auth_header(token))
    assert withdrawn.status_code == 200 and withdrawn.json()["has_applied"] is False


def test_ineligible_batch_and_pending_cannot_apply(client, make_alumni, cdc_token):
    opening = client.post("/api/openings", json=opening_payload(), headers=auth_header(cdc_token)).json()
    old_token, _ = make_alumni(batch=2019)
    res = client.post(f"/api/openings/{opening['id']}/apply", headers=auth_header(old_token))
    assert res.status_code == 400

    pending_token, _ = make_alumni(verified=False, email="p@example.com", roll_number="2020CSE9", batch=2023)
    assert client.post(f"/api/openings/{opening['id']}/apply", headers=auth_header(pending_token)).status_code == 403


def test_closed_openings_hidden_and_reject_applications(client, make_alumni, cdc_token):
    opening = client.post("/api/openings", json=opening_payload(), headers=auth_header(cdc_token)).json()
    closed = client.patch(f"/api/openings/{opening['id']}", json={"status": "closed"}, headers=auth_header(cdc_token))
    assert closed.status_code == 200 and closed.json()["status"] == "closed"

    token, _ = make_alumni()
    assert client.get("/api/openings", headers=auth_header(token)).json() == []
    assert client.post(f"/api/openings/{opening['id']}/apply", headers=auth_header(token)).status_code == 400

    assert client.delete(f"/api/openings/{opening['id']}", headers=auth_header(cdc_token)).status_code == 204
    assert client.get(f"/api/openings/{opening['id']}", headers=auth_header(cdc_token)).status_code == 404


def test_alumni_verification_list_and_counts(client, make_alumni, cdc_token):
    make_alumni(verified=False)
    make_alumni(email="b@example.com", roll_number="2020IT002")
    pending = client.get("/api/alumni", params={"status": "pending"}, headers=auth_header(cdc_token)).json()
    assert len(pending) == 1
    counts = client.get("/api/alumni/counts", headers=auth_header(cdc_token)).json()
    assert counts == {"pending": 1, "verified": 1, "rejected": 0}

def test_update_keeps_interview_on_or_after_apply_by(client, cdc_token):
    opening = client.post("/api/openings", json=opening_payload(), headers=auth_header(cdc_token)).json()
    early = (date.today() + timedelta(days=1)).isoformat()  # before the apply-by date (+4 days)
    bad = client.patch(f"/api/openings/{opening['id']}", json={"interview_date": early}, headers=auth_header(cdc_token))
    assert bad.status_code == 400

    past = (date.today() - timedelta(days=1)).isoformat()
    bad = client.patch(f"/api/openings/{opening['id']}", json={"apply_by": past}, headers=auth_header(cdc_token))
    assert bad.status_code == 400

    # Changing only the status never trips the date rules.
    ok = client.patch(f"/api/openings/{opening['id']}", json={"status": "closed"}, headers=auth_header(cdc_token))
    assert ok.status_code == 200 and ok.json()["status"] == "closed"


def test_csv_export_neutralises_formulas(client, make_alumni, cdc_token):
    opening = client.post("/api/openings", json=opening_payload(), headers=auth_header(cdc_token)).json()
    token, _ = make_alumni(name="=HYPERLINK(1)", company="@SUM(1)", batch=2023)
    assert client.post(f"/api/openings/{opening['id']}/apply", headers=auth_header(token)).status_code == 201

    csv_text = client.get(f"/api/openings/{opening['id']}/applicants/export", headers=auth_header(cdc_token)).text
    assert "'=HYPERLINK(1)" in csv_text
    assert "'@SUM(1)" in csv_text
    # A leading "+" is a formula too: "+91-98765-43210" would show as -141884.
    assert "'+91 98765 43210" in csv_text

from datetime import date, timedelta

from tests.conftest import auth_header, referral_payload


def test_pending_alumni_cannot_post(client, make_alumni):
    token, _ = make_alumni(verified=False)
    res = client.post("/api/referrals", json=referral_payload(), headers=auth_header(token))
    assert res.status_code == 403
    assert res.json()["error"]["code"] == "not_verified"


def test_post_and_list_my_referrals(client, make_alumni):
    token, _ = make_alumni()
    res = client.post("/api/referrals", json=referral_payload(), headers=auth_header(token))
    assert res.status_code == 201, res.text
    body = res.json()
    assert body["batches"] == [2026, 2027]
    assert body["status"] == "active"
    assert body["is_expired"] is False

    mine = client.get("/api/referrals/mine", headers=auth_header(token)).json()
    assert len(mine) == 1 and mine[0]["company"] == "Nimbus Labs"


def test_past_apply_by_is_rejected(client, make_alumni):
    token, _ = make_alumni()
    past = (date.today() - timedelta(days=1)).isoformat()
    res = client.post("/api/referrals", json=referral_payload(apply_by=past), headers=auth_header(token))
    assert res.status_code == 422


def test_invalid_jd_link_rejected(client, make_alumni):
    token, _ = make_alumni()
    payload = referral_payload(jd_link="careers.example.com")
    res = client.post("/api/referrals", json=payload, headers=auth_header(token))
    assert res.status_code == 422


def test_cdc_sees_referrals_with_alumni_contact(client, make_alumni, cdc_token):
    token, user = make_alumni()
    client.post("/api/referrals", json=referral_payload(), headers=auth_header(token))
    client.post("/api/referrals", json=referral_payload(company="Tranquil Pay", role="Analyst"),
                headers=auth_header(token))

    res = client.get("/api/referrals", headers=auth_header(cdc_token))
    assert res.status_code == 200
    assert res.headers["X-Total-Count"] == "2"
    items = res.json()
    assert items[0]["alumni"]["phone"] == user["phone"]

    search = client.get("/api/referrals", params={"q": "tranquil"}, headers=auth_header(cdc_token)).json()
    assert [r["company"] for r in search] == ["Tranquil Pay"]

    detail = client.get(f"/api/referrals/{items[0]['id']}", headers=auth_header(cdc_token)).json()
    assert detail["alumni"]["email"] == user["email"]


def test_referrals_are_private_between_alumni(client, make_alumni):
    token_a, _ = make_alumni()
    token_b, _ = make_alumni(email="other@example.com", roll_number="2019IT002")
    ref = client.post("/api/referrals", json=referral_payload(), headers=auth_header(token_a)).json()

    assert client.get("/api/referrals", headers=auth_header(token_b)).status_code == 403
    assert client.get(f"/api/referrals/{ref['id']}", headers=auth_header(token_b)).status_code == 404
    assert client.patch(f"/api/referrals/{ref['id']}", json={"status": "closed"},
                        headers=auth_header(token_b)).status_code == 404


def test_owner_can_close_edit_and_delete(client, make_alumni, cdc_token):
    token, _ = make_alumni()
    ref = client.post("/api/referrals", json=referral_payload(), headers=auth_header(token)).json()

    closed = client.patch(f"/api/referrals/{ref['id']}", json={"status": "closed", "referral_count": 5},
                          headers=auth_header(token))
    assert closed.status_code == 200
    assert closed.json()["status"] == "closed" and closed.json()["referral_count"] == 5

    active = client.get("/api/referrals", params={"status": "active"}, headers=auth_header(cdc_token)).json()
    assert active == []

    empty = client.patch(f"/api/referrals/{ref['id']}", json={}, headers=auth_header(token))
    assert empty.status_code == 422

    assert client.delete(f"/api/referrals/{ref['id']}", headers=auth_header(token)).status_code == 204
    assert client.get("/api/referrals/mine", headers=auth_header(token)).json() == []

def test_update_rejects_null_status_and_dedupes_branches(client, make_alumni):
    token, _ = make_alumni()
    ref = client.post("/api/referrals", json=referral_payload(), headers=auth_header(token)).json()

    # status: null used to reach the database's NOT NULL check and come back as a 500.
    res = client.patch(f"/api/referrals/{ref['id']}", json={"status": None}, headers=auth_header(token))
    assert res.status_code == 400
    assert res.json()["error"]["message"] == "Status can't be empty."

    res = client.patch(f"/api/referrals/{ref['id']}", json={"branches": ["CSE", "IT", "CSE"]},
                       headers=auth_header(token))
    assert res.status_code == 200
    assert res.json()["branches"] == ["CSE", "IT"]


def test_search_matches_percent_and_underscore_literally(client, make_alumni, cdc_token):
    token, _ = make_alumni()
    client.post("/api/referrals", json=referral_payload(company="Acme"), headers=auth_header(token))
    client.post("/api/referrals", json=referral_payload(company="Top_10 Labs", role="100% remote SDE"),
                headers=auth_header(token))

    def companies(q):
        res = client.get("/api/referrals", params={"q": q}, headers=auth_header(cdc_token))
        return [r["company"] for r in res.json()]

    # % and _ used to be wildcards: searching "%" or "_" listed every referral.
    assert companies("%") == ["Top_10 Labs"]
    assert companies("p_1") == ["Top_10 Labs"]
    assert companies("o_1") == []
    alumni = client.get("/api/alumni", params={"q": "%"}, headers=auth_header(cdc_token)).json()
    assert alumni == []

from tests.conftest import alumni_payload, auth_header


def test_register_with_invite_link_is_verified(client, cdc_token):
    link = client.post("/api/invite", headers=auth_header(cdc_token))
    assert link.status_code == 201, link.text
    token = link.json()["token"]

    assert client.get(f"/api/invite/{token}").json() == {"valid": True}
    res = client.post("/api/auth/register", json=alumni_payload(invite_token=token))
    assert res.status_code == 201, res.text
    assert res.json()["user"]["status"] == "verified"
    assert res.json()["access_token"]


def test_register_without_invite_stays_pending(client, cdc_token):
    client.post("/api/invite", headers=auth_header(cdc_token))
    res = client.post("/api/auth/register", json=alumni_payload())
    assert res.json()["user"]["status"] == "pending"


def test_new_link_replaces_old_and_disable_turns_off(client, cdc_token):
    old = client.post("/api/invite", headers=auth_header(cdc_token)).json()["token"]
    new = client.post("/api/invite", headers=auth_header(cdc_token)).json()["token"]
    assert old != new
    assert client.get("/api/invite", headers=auth_header(cdc_token)).json()["token"] == new
    assert client.get(f"/api/invite/{old}").json() == {"valid": False}

    stale = client.post("/api/auth/register", json=alumni_payload(invite_token=old))
    assert stale.status_code == 400
    assert stale.json()["error"]["code"] == "invalid_invite"

    assert client.delete("/api/invite", headers=auth_header(cdc_token)).status_code == 204
    assert client.get("/api/invite", headers=auth_header(cdc_token)).json() is None
    assert client.get(f"/api/invite/{new}").json() == {"valid": False}


def test_only_cdc_manages_invite_links(client, make_alumni):
    token, _ = make_alumni()
    assert client.get("/api/invite", headers=auth_header(token)).status_code == 403
    assert client.post("/api/invite", headers=auth_header(token)).status_code == 403
    assert client.delete("/api/invite", headers=auth_header(token)).status_code == 403
    assert client.post("/api/invite").status_code == 401


def test_blank_invite_token_registers_normally(client):
    # An empty token means "no invite": the alumnus registers and waits for the CDC.
    res = client.post("/api/auth/register", json=alumni_payload(invite_token=""))
    assert res.status_code == 201, res.text
    assert res.json()["user"]["status"] == "pending"

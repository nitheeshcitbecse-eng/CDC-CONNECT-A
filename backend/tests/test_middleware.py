from tests.conftest import auth_header


def test_request_id_is_generated_or_echoed(client):
    generated = client.get("/api/health")
    assert len(generated.headers["X-Request-ID"]) == 32

    echoed = client.get("/api/health", headers={"X-Request-ID": "mobile-1234abcd"})
    assert echoed.headers["X-Request-ID"] == "mobile-1234abcd"

    # Anything odd (too long, spaces, header tricks) is replaced, never echoed.
    odd = client.get("/api/health", headers={"X-Request-ID": "bad id <script>"})
    assert odd.headers["X-Request-ID"] != "bad id <script>"


def test_security_headers(client):
    res = client.get("/api/health")
    assert res.headers["X-Content-Type-Options"] == "nosniff"
    assert res.headers["X-Frame-Options"] == "DENY"


def test_errors_keep_the_error_shape(client, cdc_token):
    missing_route = client.get("/api/nope")
    assert missing_route.status_code == 404
    assert missing_route.json()["error"]["code"] == "http_error"

    missing_row = client.get("/api/openings/999", headers=auth_header(cdc_token))
    assert missing_row.status_code == 404
    assert missing_row.json() == {"error": {"code": "not_found", "message": "Opening not found."}}

    bad_token = client.get("/api/auth/me", headers=auth_header("not-a-jwt"))
    assert bad_token.status_code == 401
    assert bad_token.json()["error"]["code"] == "invalid_token"


def test_cors_exposes_paging_and_download_headers(client):
    res = client.get("/api/health", headers={"Origin": "http://localhost:5173"})
    assert res.headers["access-control-allow-origin"] == "http://localhost:5173"
    exposed = res.headers["access-control-expose-headers"]
    assert "X-Total-Count" in exposed and "Content-Disposition" in exposed

    other = client.get("/api/health", headers={"Origin": "https://evil.example.com"})
    assert "access-control-allow-origin" not in other.headers


def test_unexpected_errors_keep_cors_and_request_id(client, cdc_token, monkeypatch):
    from fastapi.testclient import TestClient

    from app.main import app
    from app.services import alumni_service

    def crash(*_args, **_kwargs):
        raise RuntimeError("boom")

    monkeypatch.setattr(alumni_service, "counts_by_status", crash)
    res = TestClient(app, raise_server_exceptions=False).get(
        "/api/alumni/counts", headers={**auth_header(cdc_token), "Origin": "http://localhost:5173"}
    )
    assert res.status_code == 500
    assert res.json() == {"error": {"code": "server_error", "message": "Something went wrong. Please try again."}}
    # Without CORS headers a browser hides the 500 and the web app says it can't reach the server.
    assert res.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert len(res.headers["X-Request-ID"]) == 32
    assert res.headers["X-Content-Type-Options"] == "nosniff"

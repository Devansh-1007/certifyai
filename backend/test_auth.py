"""JWT auth tests — no DB needed."""
import time
import pytest
import jwt as pyjwt
from auth_jwt import issue_token, decode_token


def test_round_trip():
    t = issue_token("devansh", "Devansh", role="client")
    claims = decode_token(t)
    assert claims["sub"] == "devansh" and claims["role"] == "client"


def test_expired_token_rejected():
    t = issue_token("devansh", ttl_hours=-1)
    with pytest.raises(pyjwt.ExpiredSignatureError):
        decode_token(t)


def test_tampered_token_rejected():
    t = issue_token("devansh")
    with pytest.raises(pyjwt.InvalidTokenError):
        decode_token(t[:-2] + "xx")


def test_middleware_roles():
    from flask import Flask
    from middleware import require_client, require_admin

    app = Flask(__name__)

    @app.route("/c")
    @require_client
    def c(): return "ok"

    @app.route("/a")
    @require_admin
    def a(): return "ok"

    client_tok = issue_token("dev", role="client")
    admin_tok = issue_token("boss", role="admin")
    with app.test_client() as tc:
        assert tc.get("/c").status_code == 401
        assert tc.get("/c", headers={"x-token": client_tok}).status_code == 200
        assert tc.get("/c", headers={"Authorization": "Bearer " + client_tok}).status_code == 200
        assert tc.get("/a", headers={"x-token": client_tok}).status_code == 403
        assert tc.get("/a", headers={"x-token": admin_tok}).status_code == 200
        # admins are not clients: clear 403 instead of a DB foreign-key error
        assert tc.get("/c", headers={"x-token": admin_tok}).status_code == 403


def test_console_is_only_for_platform_admins(monkeypatch):
    import main
    import middleware

    monkeypatch.setattr(middleware, "platform_admins", {"boss@example.com"})
    monkeypatch.setitem(main.app.view_functions, "admin.clients", middleware.require_admin(lambda: "ok"))
    tc = main.app.test_client()

    def status(**claims):
        token = issue_token("u1", org="org-1", **claims)
        return tc.get("/admin/clients", headers={"Authorization": "Bearer " + token}).status_code

    assert status(role="admin", email="someone@example.com", verified_email="someone@example.com") == 403
    assert status(role="owner") == 403
    # a password account claiming the operator's address has not proved it
    assert status(role="admin", email="boss@example.com") == 403
    assert status(role="owner", verified_email="Boss@example.com") == 200


def test_only_google_sign_in_grants_the_console(monkeypatch):
    import main
    import middleware
    import oauth_google
    import tenancy

    user = {"USER_ID": "u1", "ORG_ID": "org-1", "EMAIL": "boss@example.com", "ROLE": "owner"}
    monkeypatch.setattr(middleware, "platform_admins", {"boss@example.com"})
    monkeypatch.setattr(tenancy, "authenticate", lambda *a: user)
    monkeypatch.setattr(tenancy, "sign_in_with_google", lambda *a, **k: (user, "signed_in"))
    monkeypatch.setattr(oauth_google, "verify_id_token", lambda c: {"email": "boss@example.com"})
    tc = main.app.test_client()
    assert tc.post("/auth/google", json={}).get_json()["USER"]["PLATFORM_ADMIN"] is True
    assert tc.post("/auth/login", json={}).get_json()["USER"]["PLATFORM_ADMIN"] is False

"""
Offline tests for certificate signing/verification. No DB or network — exercises
the HMAC signing, UID generation, and the tamper/revoke decision logic in
verification.public_result via a monkeypatched get_record.

Run: pytest test_verification.py -v
"""

from tempfile import TemporaryDirectory
from types import SimpleNamespace

from flask import Flask

import idCard
import verification


def _record(**over):
    r = {
        "CERT_UID": "abc123",
        "CLIENT_ID": "acme.org",
        "RECIPIENT_NAME": "Alice Sharma",
        "EVENT_NAME": "Hackathon 2026",
        "ISSUE_DATE": "15 July 2026",
        "STATUS": "VALID",
        "CREATED_ON": "2026-07-15 10:00:00",
    }
    r.update(over)
    r.setdefault("SIGNATURE", verification.sign(
        r["CERT_UID"], r["CLIENT_ID"], r["RECIPIENT_NAME"], r["EVENT_NAME"], r["ISSUE_DATE"]))
    return r


def test_uid_is_unguessable_and_unique():
    uids = {verification.new_uid() for _ in range(200)}
    assert len(uids) == 200
    assert all(len(u) >= 10 for u in uids)


def test_sign_is_deterministic_and_field_sensitive():
    a = verification.sign("u", "c", "Alice", "Expo", "2026")
    assert a == verification.sign("u", "c", "Alice", "Expo", "2026")
    assert a != verification.sign("u", "c", "Alice", "Expo", "2027")  # date change
    assert a != verification.sign("u", "c", "Bob", "Expo", "2026")    # name change


def test_verify_signature_true_for_intact_record():
    assert verification.verify_signature(_record()) is True


def test_verify_signature_false_when_field_tampered():
    rec = _record()
    rec["RECIPIENT_NAME"] = "Mallory"  # signature no longer matches
    assert verification.verify_signature(rec) is False


def test_public_result_genuine(monkeypatch):
    monkeypatch.setattr(verification, "get_record", lambda uid: _record(CERT_UID=uid))
    res = verification.public_result("abc123")
    assert res["valid"] is True
    assert res["recipient"] == "Alice Sharma"
    assert res["uid"] == "abc123"


def test_public_result_not_found(monkeypatch):
    monkeypatch.setattr(verification, "get_record", lambda uid: None)
    res = verification.public_result("missing")
    assert res == {"valid": False, "reason": "not_found"}


def test_public_result_tampered(monkeypatch):
    bad = _record()
    bad["EVENT_NAME"] = "Forged Award"  # keep old signature -> mismatch
    monkeypatch.setattr(verification, "get_record", lambda uid: bad)
    res = verification.public_result("abc123")
    assert res["valid"] is False
    assert res["reason"] == "tampered"
    assert res["recipient"] == "Alice Sharma"  # details still returned


def test_public_result_revoked(monkeypatch):
    monkeypatch.setattr(verification, "get_record", lambda uid: _record(STATUS="REVOKED"))
    res = verification.public_result("abc123")
    assert res["valid"] is False
    assert res["reason"] == "revoked"


def test_public_result_names_the_issuing_organisation(monkeypatch):
    monkeypatch.setattr(verification, "get_record", lambda uid: _record(ORG_NAME="Acme Inc"))
    res = verification.public_result("abc123")
    assert res["issuer"] == "Acme Inc"
    assert res["kind"] == "certificate"


def test_id_card_qr_opens_a_genuine_record(monkeypatch):
    drawn, stored = {}, {}

    def execute(sql, params):
        columns = ("CERT_UID", "CLIENT_ID", "ORG_ID", "RECIPIENT_NAME",
                   "EVENT_NAME", "ISSUE_DATE", "SIGNATURE")
        stored.update(zip(columns, params, strict=True))

    def render(template, data):
        drawn.update(data)
        return render_template(template, data)

    render_template = idCard.render_template
    db = SimpleNamespace(cursor=lambda: SimpleNamespace(execute=execute), commit=lambda: None)
    monkeypatch.setattr(verification, "configureMySQL", lambda: db)
    monkeypatch.setattr(verification, "get_record",
                        lambda uid: stored if uid == stored["CERT_UID"] else None)
    monkeypatch.setattr(idCard, "render_template", render)
    monkeypatch.setattr(idCard, "upload_file", lambda *a: None)
    monkeypatch.setattr(idCard, "getSignedUrl", lambda *a: "signed")

    with TemporaryDirectory() as folder, Flask(__name__).app_context():
        monkeypatch.setattr(idCard, "allIdImgPath", folder)
        monkeypatch.setattr(idCard, "allIdPdfPath", folder)
        card = idCard.generateID("Asha Rao", "org-1", "Acme Inc").json["ID_DETAILS"]

    assert drawn["QR_DATA"] == card["VERIFY_URL"]
    assert drawn["ISSUER"] == drawn["ORG_NAME"] == "Acme Inc"

    res = verification.public_result(card["VERIFY_URL"].rsplit("/verify/", 1)[1])
    assert res["valid"] is True
    assert res["kind"] == "id_card"
    assert res["recipient"] == "Asha Rao"

    stored["RECIPIENT_NAME"] = "Mallory"
    assert verification.public_result(stored["CERT_UID"])["reason"] == "tampered"

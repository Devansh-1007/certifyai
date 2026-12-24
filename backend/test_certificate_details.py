"""What a certificate prints must match its signed record, even for details left blank."""

import datetime
import inspect
import os
import sys

import pytest
from flask import Flask, g

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import certificates
import idCard
import tenancy
import verification
from bulk import jobs
from routes import certificateRoutes

TODAY = "25 December 2026"


class JustAfterMidnightInIndia(datetime.datetime):
    @classmethod
    def now(cls, tz=None):
        return cls(2026, 12, 24, 18, 31, tzinfo=datetime.timezone.utc).astimezone(tz)


class FakeDB:
    def __init__(self):
        self.records = []

    def cursor(self, **_):
        return self

    def execute(self, sql, params=()):
        if "INSERT INTO CERTIFICATE_VERIFY" in sql:
            columns = ("CERT_UID", "CLIENT_ID", "ORG_ID", "RECIPIENT_NAME",
                       "EVENT_NAME", "ISSUE_DATE", "SIGNATURE")
            self.records.append(dict(zip(columns, params, strict=True)))

    def fetchone(self):
        return None

    def commit(self):
        pass


@pytest.fixture
def issued(monkeypatch, tmp_path):
    db, drawn = FakeDB(), []
    render_template = certificates.render_template

    def render(template, data):
        drawn.append(data)
        return render_template(template, data)

    monkeypatch.setattr(verification, "configureMySQL", lambda: db)
    monkeypatch.setattr(verification.datetime, "datetime", JustAfterMidnightInIndia)
    monkeypatch.setattr(tenancy, "get_organisation", lambda org_id: {"NAME": "Acme Inc"})
    monkeypatch.setattr(certificates, "render_template", render)
    monkeypatch.setattr(certificates, "allCertImgPath", str(tmp_path / "img"))
    monkeypatch.setattr(certificates, "allCertPdfPath", str(tmp_path / "pdf"))
    monkeypatch.setattr(certificates, "upload_file", lambda *a: None)
    monkeypatch.setattr(certificates, "getSignedUrl", lambda *a: "signed")
    monkeypatch.setattr(certificateRoutes, "insertCertificate", lambda *a: True)
    monkeypatch.setattr(jobs, "_insert_certificate_row", lambda *a: None)
    monkeypatch.setattr(jobs, "_bundle", lambda *a: "zip")
    monkeypatch.setattr(jobs, "_update", lambda *a, **k: None)
    return db.records, drawn


def issue_single(details):
    body = {"CERTIFICATE_NAME": "Asha Rao", "DATA": details}
    with Flask(__name__).test_request_context(method="POST", json=body):
        g.client_id = g.org_id = "org-1"
        response = inspect.unwrap(certificateRoutes.generatecert)()
        assert response.json["status"] == "Success"


def download(uid):
    app = Flask(__name__)
    with app.test_request_context(query_string={"CERT_UID": uid, "EXTENSION": "img"}):
        g.client_id = g.org_id = "org-1"
        response = app.make_response(inspect.unwrap(certificateRoutes.getCert)())
        response.direct_passthrough = False
        return response.status_code, response.get_data()


def issue_bulk(details):
    row = {"RECIPIENT_NAME": "Asha Rao", **details}
    jobs._render_job("org-1", 1, [row], certificates.default_template(), "RECIPIENT_NAME")


@pytest.mark.parametrize("issue", [issue_single, issue_bulk])
def test_blank_details_are_filled_in_before_signing(issued, monkeypatch, issue):
    records, drawn = issued
    issue({"EVENT_NAME": "", "ISSUE_DATE": ""})

    assert drawn[0]["SIGNATORY_NAME"] == "Acme Inc"
    assert drawn[0]["ISSUE_DATE"] == records[0]["ISSUE_DATE"] == TODAY
    assert drawn[0]["EVENT_NAME"] == records[0]["EVENT_NAME"] == "Outstanding Achievement"

    monkeypatch.setattr(verification, "get_record", lambda uid: records[0])
    result = verification.public_result(records[0]["CERT_UID"])
    assert result["valid"] is True
    assert result["issue_date"] == TODAY


@pytest.mark.parametrize("issue", [issue_single, issue_bulk])
def test_given_details_are_kept(issued, issue):
    records, drawn = issued
    details = {"EVENT_NAME": "Hackathon", "ISSUE_DATE": "01 May 2026", "SIGNATORY_NAME": "Dr. Sen"}
    issue(details)

    assert details.items() <= drawn[0].items()
    assert records[0]["EVENT_NAME"] == "Hackathon"
    assert records[0]["ISSUE_DATE"] == "01 May 2026"


def test_id_card_is_dated_in_india_time(issued, monkeypatch, tmp_path):
    records, _ = issued
    monkeypatch.setattr(idCard, "allIdImgPath", str(tmp_path))
    monkeypatch.setattr(idCard, "allIdPdfPath", str(tmp_path))
    monkeypatch.setattr(idCard, "upload_file", lambda *a: None)
    monkeypatch.setattr(idCard, "getSignedUrl", lambda *a: "signed")
    with Flask(__name__).app_context():
        idCard.generateID("Asha Rao", "org-1", "Acme Inc")
    assert records[0]["ISSUE_DATE"] == TODAY


def test_same_name_in_a_batch_gets_separate_files_that_download_by_id(issued, monkeypatch, tmp_path):
    records, _ = issued
    bundled = []
    monkeypatch.setattr(jobs, "_bundle", lambda client, job, outputs: bundled.extend(outputs))
    monkeypatch.setattr(certificateRoutes, "allCertImgPath", str(tmp_path / "img"))
    monkeypatch.setattr(certificateRoutes, "allCertPdfPath", str(tmp_path / "pdf"))
    monkeypatch.setattr(certificateRoutes, "downloadFile", lambda *a: False)
    rows = [{"RECIPIENT_NAME": "Asha Rao", "EVENT_NAME": e} for e in ("Hackathon", "Quiz")]
    uids = ["-first_", "_second-"]
    monkeypatch.setattr(verification, "new_uid", lambda prefix="": uids.pop(0))
    jobs._render_job("org-1", 1, rows, certificates.default_template(), "RECIPIENT_NAME")

    images = [open(path, "rb").read() for name, path in bundled if name.endswith(".png")]
    assert len(images) == 2 and images[0] != images[1]
    assert [download(r["CERT_UID"])[1] for r in records] == images


def test_missing_or_outside_file_is_not_found(issued, monkeypatch, tmp_path):
    monkeypatch.setattr(certificateRoutes, "allCertImgPath", str(tmp_path / "img"))
    monkeypatch.setattr(certificateRoutes, "downloadFile", lambda *a: False)
    for org in ("org-1", "org-2"):
        (tmp_path / "img" / org).mkdir(parents=True)
    (tmp_path / "img" / "org-2" / "secret.png").write_bytes(b"other organisation")
    assert download("missing")[0] == 404
    assert download("../org-2/secret")[0] == 404


def test_event_is_not_recorded_when_the_design_does_not_print_one():
    template = {"elements": [{"type": "text", "text": "{RECIPIENT_NAME}"}]}
    assert "EVENT_NAME" not in certificates.complete_details(template, {}, "Acme Inc")


def test_design_without_a_qr_prints_the_signed_link(issued):
    records, drawn = issued
    design = certificates.default_template()
    design["elements"] = [e for e in design["elements"] if e["type"] != "qr"]
    jobs._render_job("org-1", 1, [{"RECIPIENT_NAME": "Asha Rao"}], design, "RECIPIENT_NAME")
    assert drawn[0]["VERIFY_URL"].endswith("/verify/" + records[0]["CERT_UID"])

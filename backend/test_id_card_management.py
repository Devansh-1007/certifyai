"""Revoking, reinstating and deleting ID cards, with the real SQL run on SQLite."""

import inspect
import os
import sqlite3
import sys

import pytest
from flask import Flask, g

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import dataHandling
import idCard
import verification
from routes import idRoutes


class Cursor:
    def __init__(self, db):
        self.cur = db.cursor()

    def execute(self, sql, params=()):
        self.cur.execute(sql.replace("%s", "?"), params)

    def __getattr__(self, name):
        return getattr(self.cur, name)


class DB:
    def __init__(self):
        self.db = sqlite3.connect(":memory:")
        self.db.executescript("""
            CREATE TABLE ID_DETAILS (ID INTEGER PRIMARY KEY, ID_NAME TEXT COLLATE NOCASE,
                CREATED_ON TEXT DEFAULT CURRENT_TIMESTAMP, ORG_ID TEXT);
            CREATE TABLE CERTIFICATE_VERIFY (CERT_UID TEXT, CLIENT_ID TEXT, ORG_ID TEXT,
                RECIPIENT_NAME TEXT COLLATE NOCASE, EVENT_NAME TEXT, ISSUE_DATE TEXT,
                SIGNATURE TEXT, STATUS TEXT);
        """)

    def cursor(self, **_):
        return Cursor(self.db)

    def commit(self):
        self.db.commit()

    def rows(self, sql):
        return self.db.execute(sql).fetchall()


@pytest.fixture
def db(monkeypatch, tmp_path):
    db = DB()
    for module in (dataHandling, idCard, verification):
        monkeypatch.setattr(module, "configureMySQL", lambda: db)
    monkeypatch.setattr(idCard, "bucket", "bucket")
    monkeypatch.setattr(idCard, "allIdImgPath", str(tmp_path / "img"))
    monkeypatch.setattr(idCard, "allIdPdfPath", str(tmp_path / "pdf"))
    monkeypatch.setattr(idCard, "upload_file", lambda *a: None)
    monkeypatch.setattr(idCard, "getSignedUrl", lambda *a: "signed")
    db.removed = []
    monkeypatch.setattr(idCard, "delete_file", lambda path, bucket: db.removed.append(path))
    for org, name in (("org-1", "Asha Rao"), ("org-1", "Ravi"), ("org-2", "Asha Rao")):
        issue(db, org, name)
    verification.create_record("org-1", "Asha Rao", "Hackathon", "25 December 2026")
    db.db.execute("INSERT INTO ID_DETAILS (ID_NAME, ORG_ID) VALUES ('Old Card', 'org-1')")
    return db


def issue(db, org, name):
    with Flask(__name__).app_context():
        assert idCard.generateID(name, org, "Acme").json["status"] == "Success"
    db.db.execute("INSERT INTO ID_DETAILS (ID_NAME, ORG_ID) VALUES (?, ?)", (name, org))


def call(view, name=None, org="org-1"):
    app = Flask(__name__)
    with app.test_request_context(method="POST", json={"ID_NAME": name}):
        g.client_id = g.org_id = org
        response = app.make_response(inspect.unwrap(view)())
        return response.status_code, response.json


def statuses(org="org-1"):
    return {c["ID_NAME"]: c["STATUS"] for c in call(idRoutes.list_id_cards, org=org)[1]["ID_CARDS"]}


def card_uid(db, org, name):
    [(uid,)] = db.rows("SELECT CERT_UID FROM CERTIFICATE_VERIFY WHERE CERT_UID LIKE 'idcard-%' "
                       "AND CLIENT_ID='{}' AND RECIPIENT_NAME='{}'".format(org, name))
    return uid


def other_records(db):
    return db.rows("SELECT * FROM CERTIFICATE_VERIFY WHERE CLIENT_ID='org-2' "
                   "OR EVENT_NAME IS NOT NULL OR RECIPIENT_NAME='Ravi'")


def test_revoke_and_reinstate_change_only_that_card(db):
    before = other_records(db)
    assert statuses() == {"Asha Rao": "VALID", "Ravi": "VALID", "Old Card": None}

    assert call(idRoutes.revoke_id, "Asha Rao")[0] == 200
    assert call(idRoutes.revoke_id, "Asha Rao")[0] == 200
    assert statuses() == {"Asha Rao": "REVOKED", "Ravi": "VALID", "Old Card": None}
    assert statuses("org-2") == {"Asha Rao": "VALID"}
    assert other_records(db) == before

    assert call(idRoutes.reinstate_id, "Asha Rao")[0] == 200
    assert statuses()["Asha Rao"] == "VALID"


def test_revoked_card_fails_verification(db, monkeypatch):
    call(idRoutes.revoke_id, "Asha Rao")
    columns = ("CERT_UID", "CLIENT_ID", "ORG_ID", "RECIPIENT_NAME", "EVENT_NAME",
               "ISSUE_DATE", "SIGNATURE", "STATUS")
    monkeypatch.setattr(verification, "get_record", lambda uid: dict(zip(columns, db.rows(
        "SELECT * FROM CERTIFICATE_VERIFY WHERE CERT_UID='{}'".format(uid))[0])))
    result = verification.public_result(card_uid(db, "org-1", "Asha Rao"))
    assert (result["valid"], result["reason"]) == (False, "revoked")


def test_card_without_a_record_cannot_be_revoked_but_can_be_deleted(db):
    assert call(idRoutes.revoke_id, "Old Card")[0] == 404
    assert call(idRoutes.delete_id, "Old Card")[0] == 200
    assert "Old Card" not in statuses()


def test_delete_removes_the_card_its_record_and_its_files(db, tmp_path):
    before = other_records(db)
    assert call(idRoutes.delete_id, "asha rao")[0] == 200

    assert statuses() == {"Ravi": "VALID", "Old Card": None}
    assert statuses("org-2") == {"Asha Rao": "VALID"}
    assert other_records(db) == before
    paths = [str(tmp_path / kind / "org-1" / ("Asha Rao" + ext))
             for kind, ext in (("img", ".png"), ("pdf", ".pdf"))]
    assert db.removed == paths
    assert not any(os.path.exists(p) for p in paths)
    assert (tmp_path / "img" / "org-2" / "Asha Rao.png").exists()

    issue(db, "org-1", "Asha Rao")
    assert statuses()["Asha Rao"] == "VALID"


def test_failed_file_delete_keeps_the_card(db, monkeypatch):
    def fail(*_):
        raise RuntimeError("storage down")

    monkeypatch.setattr(idCard, "delete_file", fail)
    assert call(idRoutes.delete_id, "Asha Rao")[0] == 500
    assert statuses()["Asha Rao"] == "VALID"


@pytest.mark.parametrize("name", ["Nobody", None, "%"])
def test_unknown_card_is_not_found(db, name):
    assert call(idRoutes.delete_id, name)[0] == 404
    assert call(idRoutes.revoke_id, name)[0] == 404
    assert len(statuses()) == 3 and not db.removed

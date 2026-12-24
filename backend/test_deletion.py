"""Deleting certificates, batches and organisations, with the real SQL run on SQLite."""

import calendar
import json
import sqlite3
import time
from pathlib import Path

import pytest

import awsS3
import certificates
import dataHandling
import deletion
import idCard
import tenancy
import verification
from auth_jwt import issue_token
from bulk import jobs
from main import app

TABLES = ("CERTIFICATE_VERIFY", "CERTIFICATE_DETAILS", "ID_DETAILS", "TEMPLATE_DETAILS", "BATCH_JOBS")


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
        self.db.create_function("NOW", 0, lambda: time.strftime("%Y-%m-%d %H:%M:%S", time.gmtime()))
        self.db.create_function("UNIX_TIMESTAMP", 1, lambda value: calendar.timegm(
            time.strptime(value, "%Y-%m-%d %H:%M:%S")) if value else None)
        self.db.executescript("""
            CREATE TABLE ORGANISATIONS (ORG_ID TEXT, NAME TEXT, SLUG TEXT, PLAN TEXT, BRAND_COLOR TEXT,
                LOGO_URL TEXT, STATUS TEXT, CREATED_ON TEXT);
            CREATE TABLE USERS (USER_ID TEXT, ORG_ID TEXT, ROLE TEXT, STATUS TEXT DEFAULT 'active');
            CREATE TABLE CERTIFICATE_VERIFY (CERT_UID TEXT, CLIENT_ID TEXT, ORG_ID TEXT, RECIPIENT_NAME TEXT,
                EVENT_NAME TEXT, ISSUE_DATE TEXT, SIGNATURE TEXT, STATUS TEXT,
                CREATED_ON TEXT DEFAULT CURRENT_TIMESTAMP);
            CREATE TABLE CERTIFICATE_DETAILS (ID INTEGER PRIMARY KEY, CERTIFICATE_NAME TEXT,
                CERTIFICATE_IMG_PATH TEXT, CERTIFICATE_PDF_PATH TEXT, CREATED_BY TEXT, UPDATED_BY TEXT,
                UPDATED_ON TEXT, CLIENT_ID TEXT, ORG_ID TEXT, BASE64 TEXT,
                CREATED_ON TEXT DEFAULT CURRENT_TIMESTAMP);
            CREATE TABLE ID_DETAILS (ID INTEGER PRIMARY KEY, ID_NAME TEXT, CLIENT_ID TEXT, ORG_ID TEXT);
            CREATE TABLE TEMPLATE_DETAILS (TEMPLATE_NAME TEXT, CLIENT_ID TEXT, ORG_ID TEXT);
            CREATE TABLE BATCH_JOBS (JOB_ID INTEGER PRIMARY KEY, CLIENT_ID TEXT, ORG_ID TEXT, STATUS TEXT,
                ROWS_JSON TEXT, UPDATED_ON TEXT);
        """)

    def cursor(self, **_):
        return Cursor(self.db)

    def commit(self):
        self.db.commit()

    def close(self):
        pass

    def rows(self, sql, *params):
        return self.db.execute(sql, params).fetchall()

    def count(self, table, org):
        return self.rows("SELECT COUNT(*) FROM {} WHERE ORG_ID=?".format(table), org)[0][0]


class Storage:
    def __init__(self):
        self.files, self.down = set(), False

    def delete_object(self, Bucket, Key):
        if self.down:
            raise RuntimeError("storage down")
        self.files.discard(Key)


@pytest.fixture
def storage(monkeypatch):
    storage = Storage()
    monkeypatch.setattr(awsS3, "_client", lambda: storage)
    monkeypatch.setattr(deletion, "bucket", "bucket")
    return storage


@pytest.fixture
def db(monkeypatch, tmp_path, storage):
    db = DB()
    for module in (dataHandling, deletion, idCard, jobs, tenancy, verification):
        if hasattr(module, "configureMySQL"):
            monkeypatch.setattr(module, "configureMySQL", lambda: db)
    for name in ("allCertImgPath", "allCertPdfPath", "allIdImgPath", "allIdPdfPath", "BATCH_DIR"):
        for module in (certificates, deletion):
            if hasattr(module, name):
                monkeypatch.setattr(module, name, str(tmp_path / name))
    monkeypatch.setattr(certificates, "upload_file", lambda path, *_: storage.files.add(path))
    monkeypatch.setattr(certificates, "getSignedUrl",
                        lambda path, _: "https://files.test/{}?X-Amz-Signature=abc".format(path))
    for org in ("org-1", "org-2"):
        db.db.execute("INSERT INTO ORGANISATIONS (ORG_ID, NAME, STATUS) VALUES (?, 'Acme Inc', 'active')", (org,))
        for role in ("owner", "admin", "member"):
            db.db.execute("INSERT INTO USERS (USER_ID, ORG_ID, ROLE) VALUES (?, ?, ?)",
                          (org + role, org, role))
        db.db.execute("INSERT INTO ID_DETAILS (ID_NAME, CLIENT_ID, ORG_ID) VALUES ('A/B', ?, ?)", (org, org))
        verification.create_record(org, "A/B", None, "today", prefix=verification.ID_CARD_PREFIX)
        storage.files |= {str(tmp_path / "allIdImgPath" / org / "A%2FB.png"),
                          str(tmp_path / "allIdPdfPath" / org / "A%2FB.pdf")}
        db.db.execute("INSERT INTO TEMPLATE_DETAILS VALUES ('Mine', ?, ?)", (org, org))
    return db


def issue(org, name, event="Hackathon", linked=True):
    uid, _ = verification.create_record(org, name, event, "today")
    details = certificates.render_certificate(name, org, file_key=uid)["CERTIFICATE_DETAILS"]
    jobs._insert_certificate_row(org, name, details["IMAGE_URL"] if linked else None, None, event)
    return uid


def add_job(db, org, status="DONE", age=0):
    updated = time.strftime("%Y-%m-%d %H:%M:%S", time.gmtime(time.time() - age))
    cur = db.db.execute("INSERT INTO BATCH_JOBS (CLIENT_ID, ORG_ID, STATUS, ROWS_JSON, UPDATED_ON) "
                        "VALUES (?, ?, ?, ?, ?)", (org, org, status, json.dumps([{"Name": "Asha"}]), updated))
    folder = Path(deletion.BATCH_DIR) / org
    folder.mkdir(parents=True, exist_ok=True)
    zip_path = folder / "batch_{}.zip".format(cur.lastrowid)
    zip_path.write_text("zip")
    return cur.lastrowid, zip_path


def call(method, path, org="org-1", role="owner", body=None):
    token = issue_token(org + role, name="A", role=role, org=org)
    return app.test_client().open(path, method=method, json=body, headers={"Authorization": "Bearer " + token})


def files_of(storage, org):
    return {f for f in storage.files if "/{}/".format(org) in f}


@pytest.mark.parametrize("linked", [True, False])
def test_delete_certificate_removes_only_that_one(db, storage, tmp_path, linked):
    uids = {event: issue("org-1", "Asha", event, linked) for event in ("First", "Second", "Third")}
    other = issue("org-2", "Asha", "Second", linked)
    kept = {f for f in storage.files if certificates.safe_key(uids["Second"]) not in f}

    assert call("POST", "/deleteCertificate/" + uids["Second"], role="member").status_code == 200

    assert storage.files == kept
    assert not list(tmp_path.rglob(certificates.safe_key(uids["Second"]) + ".*"))
    assert verification.find_duplicate("org-1", "Asha", "Second", "today") is None
    left = db.rows("SELECT CERT_UID FROM CERTIFICATE_VERIFY WHERE CERT_UID NOT LIKE 'idcard-%'")
    assert {u for u, in left} == {uids["First"], uids["Third"], other}
    assert db.count("CERTIFICATE_DETAILS", "org-2") == 1
    assert db.count("CERTIFICATE_DETAILS", "org-1") == 2
    if linked:
        assert db.rows("SELECT BASE64 FROM CERTIFICATE_DETAILS WHERE ORG_ID='org-1' ORDER BY ID") == [
            ("First",), ("Third",)]


def test_files_are_found_when_the_uid_ends_in_a_dash(db, storage, monkeypatch):
    monkeypatch.setattr(verification, "new_uid", lambda prefix="": "_ab-cd-")
    uid = issue("org-1", "Asha")
    before = len(files_of(storage, "org-1"))
    assert call("POST", "/deleteCertificate/" + uid).status_code == 200
    assert len(files_of(storage, "org-1")) == before - 2
    assert db.count("CERTIFICATE_DETAILS", "org-1") == 0


def test_certificates_of_others_and_id_cards_are_not_found(db, storage):
    other = issue("org-2", "Asha")
    [(card,)] = db.rows("SELECT CERT_UID FROM CERTIFICATE_VERIFY WHERE CERT_UID LIKE 'idcard-%' AND ORG_ID='org-1'")
    before = set(storage.files)
    for uid in (other, card, "nope"):
        assert call("POST", "/deleteCertificate/" + uid).status_code == 404
    assert storage.files == before and db.count("CERTIFICATE_VERIFY", "org-2") == 2


def test_storage_failure_keeps_the_certificate(db, storage):
    uid = issue("org-1", "Asha")
    storage.down = True
    assert call("POST", "/deleteCertificate/" + uid).status_code == 500
    assert db.count("CERTIFICATE_VERIFY", "org-1") == 2 and db.count("CERTIFICATE_DETAILS", "org-1") == 1
    storage.down = False
    assert call("POST", "/deleteCertificate/" + uid).status_code == 200


def test_delete_batch_removes_its_list_and_zip_but_not_certificates(db):
    issue("org-1", "Asha")
    job, zip_path = add_job(db, "org-1")
    kept, kept_zip = add_job(db, "org-1")
    assert call("DELETE", "/bulk/jobs/{}".format(job), org="org-2").status_code == 404
    assert zip_path.exists()
    assert call("DELETE", "/bulk/jobs/{}".format(job), role="member").status_code == 200
    assert db.rows("SELECT JOB_ID FROM BATCH_JOBS") == [(kept,)]
    assert not zip_path.exists() and kept_zip.exists()
    assert db.count("CERTIFICATE_DETAILS", "org-1") == 1


def test_a_running_batch_cannot_be_deleted_but_a_stalled_one_can(db):
    running, _ = add_job(db, "org-1", "RENDERING", age=30)
    stalled, _ = add_job(db, "org-1", "RENDERING", age=deletion.STALLED_AFTER_SECONDS + 5)
    assert call("DELETE", "/bulk/jobs/{}".format(running)).status_code == 409
    assert call("DELETE", "/auth/organisation", body={"NAME": "Acme Inc"}).status_code == 409
    assert call("DELETE", "/bulk/jobs/{}".format(stalled)).status_code == 200
    assert db.count("USERS", "org-1") == 3


def test_delete_organisation_removes_everything_it_owns(db, storage, tmp_path, monkeypatch):
    monkeypatch.setattr(deletion, "CHUNK", 2)
    for org in ("org-1", "org-2"):
        for n in range(5):
            issue(org, "Asha", str(n))
        add_job(db, org)
    kept = files_of(storage, "org-2")

    assert call("DELETE", "/auth/organisation", body={"NAME": " Acme Inc "}).status_code == 200

    for table in (*TABLES, "USERS", "ORGANISATIONS"):
        assert db.count(table, "org-1") == 0, table
        assert db.count(table, "org-2") > 0, table
    assert storage.files == kept and len(kept) == 12
    assert not [p for p in tmp_path.rglob("org-1")]


@pytest.mark.parametrize("role,name,status", [
    ("admin", "Acme Inc", 403), ("member", "Acme Inc", 403),
    ("owner", "acme inc", 400), ("owner", "", 400), ("owner", None, 400), ("owner", 5, 400),
])
def test_only_an_owner_who_types_the_name_can_delete(db, storage, role, name, status):
    before = set(storage.files)
    assert call("DELETE", "/auth/organisation", role=role, body={"NAME": name}).status_code == status
    assert db.count("USERS", "org-1") == 3 and storage.files == before


@pytest.mark.parametrize("change", ["ROLE='member'", "STATUS='suspended'"])
def test_an_old_owner_session_cannot_delete(db, change):
    db.db.execute("UPDATE USERS SET {} WHERE USER_ID='org-1owner'".format(change))
    assert call("DELETE", "/auth/organisation", body={"NAME": "Acme Inc"}).status_code == 400
    assert db.count("ORGANISATIONS", "org-1") == 1


def test_a_failed_organisation_delete_can_be_finished(db, storage):
    issue("org-1", "Asha")
    storage.down = True
    assert call("DELETE", "/auth/organisation", body={"NAME": "Acme Inc"}).status_code == 500
    assert db.count("USERS", "org-1") == 3
    storage.down = False
    assert call("DELETE", "/auth/organisation", body={"NAME": "Acme Inc"}).status_code == 200
    assert not files_of(storage, "org-1")


@pytest.mark.parametrize("path,body", [
    ("/generateCertificate", {"CERTIFICATE_NAME": "Asha"}), ("/generateId", {"ID_NAME": "Asha"}),
    ("/saveTemplate", {"TEMPLATE": {}}), ("/bulk/upload", None),
])
def test_old_sessions_cannot_save_into_a_deleted_organisation(db, path, body):
    assert call("DELETE", "/auth/organisation", body={"NAME": "Acme Inc"}).status_code == 200
    assert call("POST", path, role="member", body=body).status_code == 401
    assert all(db.count(table, "org-1") == 0 for table in TABLES)

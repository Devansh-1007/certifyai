"""Saved rows must carry ORG_ID, because every listing and usage count filters on it."""

import os
import re
import sys

import pytest
from flask import Flask

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import dataHandling
from bulk import jobs
from models import Client, IdCard


class FakeDB:
    lastrowid = 7

    def __init__(self):
        self.row = {}

    def cursor(self, **_):
        return self

    def execute(self, sql, params=()):
        columns, values = re.search(r"\((.*?)\)\s*VALUES\s*\((.*)\)", sql).groups()
        params = iter(params)
        self.row = {
            column.strip(" `"): next(params) if value.strip() == "%s" else value.strip()
            for column, value in zip(columns.split(","), values.split(","), strict=True)
        }
        assert next(params, None) is None

    def commit(self):
        pass


@pytest.fixture
def db(monkeypatch):
    fake = FakeDB()
    monkeypatch.setattr(dataHandling, "configureMySQL", lambda: fake)
    monkeypatch.setattr(jobs, "configureMySQL", lambda: fake)
    return fake


def test_id_card_is_saved_with_its_organisation(db):
    client = Client("org-1", "", "", None, None)
    with Flask(__name__).test_request_context(method="POST"):
        assert dataHandling.insertId(IdCard("Asha", "img", "pdf"), client, "ID_DETAILS")
    assert db.row["ORG_ID"] == db.row["CLIENT_ID"] == "org-1"
    assert db.row["ID_NAME"] == "Asha"


def test_batch_job_is_saved_with_its_organisation(db):
    assert jobs.create_job("org-1", "Classic", "RECIPIENT_NAME", [{"a": 1}], {}) == 7
    assert db.row["ORG_ID"] == db.row["CLIENT_ID"] == "org-1"
    assert db.row["TOTAL"] == 1


def test_bulk_certificate_is_saved_with_its_organisation(db):
    jobs._insert_certificate_row("org-1", "Asha", "img", "pdf", "b64")
    assert db.row["ORG_ID"] == db.row["CLIENT_ID"] == "org-1"
    assert db.row["BASE64"] == "b64"

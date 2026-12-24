"""An organisation can only read and write its own ID card files."""

import inspect
import os
import sys

import pytest
from flask import Flask, g

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import dataHandling
import idCard
import verification
from routes import idRoutes


@pytest.fixture
def folder(monkeypatch, tmp_path):
    for module in (idCard, idRoutes):
        monkeypatch.setattr(module, "allIdImgPath", str(tmp_path / "img"))
        monkeypatch.setattr(module, "allIdPdfPath", str(tmp_path / "pdf"))
    monkeypatch.setattr(idRoutes, "downloadFile", lambda *a: False)
    monkeypatch.setattr(idCard, "upload_file", lambda *a: None)
    monkeypatch.setattr(idCard, "getSignedUrl", lambda *a: "signed")
    monkeypatch.setattr(verification, "create_record", lambda *a, **k: ("idcard-x", "signature"))
    for kind in ("img", "pdf"):
        for org in ("org-1", "org-2"):
            (tmp_path / kind / org).mkdir(parents=True)
    (tmp_path / "img" / "org-2" / "Asha.png").write_bytes(b"card of org-2")
    (tmp_path / "pdf" / "org-2" / "Asha.pdf").write_bytes(b"card of org-2")
    return tmp_path


def download(name, extension):
    app = Flask(__name__)
    with app.test_request_context(query_string={"ID_NAME": name, "EXTENSION": extension}):
        g.client_id = g.org_id = "org-1"
        response = app.make_response(inspect.unwrap(idRoutes.getId)())
        response.direct_passthrough = False
        return response.status_code, response.get_data()


@pytest.mark.parametrize("extension", ["img", "pdf"])
@pytest.mark.parametrize("name", ["../org-2/Asha", "x/../../org-2/Asha", "..\\org-2\\Asha"])
def test_a_name_cannot_download_another_organisations_card(folder, name, extension):
    assert download(name, extension) == (404, b"File Not Found")


def test_a_name_cannot_overwrite_another_organisations_card(folder):
    with Flask(__name__).app_context():
        assert idCard.generateID("../org-2/Asha", "org-1", "Acme").json["status"] == "Success"
    assert (folder / "img" / "org-2" / "Asha.png").read_bytes() == b"card of org-2"
    assert (folder / "pdf" / "org-2" / "Asha.pdf").read_bytes() == b"card of org-2"
    assert download("../org-2/Asha", "img")[1].startswith(b"\x89PNG")


@pytest.mark.parametrize("name", ["Test Card", "D'Souza, Jr.", "आशा"])
def test_cards_saved_earlier_still_download(folder, name):
    (folder / "img" / "org-1" / (name + ".png")).write_bytes(b"saved earlier")
    assert download(name, "img") == (200, b"saved earlier")


def test_names_with_separators_do_not_share_a_file():
    names = ["A/B", "A\\B", "A_B", "A%2FB"]
    assert len({idCard.file_key(n) for n in names}) == len(names)


def test_card_links_are_looked_up_within_the_organisation(monkeypatch):
    queries = []

    class FakeDB:
        def cursor(self):
            return self

        def execute(self, sql, params):
            queries.append((sql, params))

        def fetchone(self):
            return ("link",)

    monkeypatch.setattr(dataHandling, "configureMySQL", FakeDB)
    assert dataHandling.getIDInfo("ID_IMG_PATH", "Asha", "ID_DETAILS", "org-1") == "link"
    assert "`CLIENT_ID` = %s" in queries[0][0]
    assert queries[0][1] == ("Asha", "org-1")

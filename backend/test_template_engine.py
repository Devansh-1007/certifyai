"""
Tests for the template engine and the AI designer agent loop.
Run: pytest test_template_engine.py -v
The agent tests use a fake LLM — no API key or network needed.
"""

import os
import json
import copy
import inspect

import pytest
from flask import Flask, g
from PIL import Image

from routes import templateRoutes
from templateEngine.schema import validate_template
from templateEngine.renderer import render_template, extract_placeholders, layout_report
from templateEngine.finishing import _occupied, finish_template, with_verify_qr
from aiDesigner.agent import design_template, MAX_ATTEMPTS

PRESET = os.path.join(os.path.dirname(__file__), "templateEngine", "presets", "default_certificate.json")


@pytest.fixture
def template():
    with open(PRESET) as f:
        return json.load(f)


@pytest.fixture
def data():
    return {
        "RECIPIENT_NAME": "Devansh Choudhary",
        "EVENT_NAME": "IIT BHU MUN 2023",
        "ISSUE_DATE": "12 July 2026",
        "SIGNATORY_NAME": "Dr. A. Sharma",
        "SIGNATORY_TITLE": "Director",
        "VERIFY_URL": "https://example.com/verify/abc123",
    }


# ---------- schema ----------

def test_default_template_is_valid(template):
    ok, errors = validate_template(template)
    assert ok, errors


def test_rejects_out_of_bounds_text(template):
    bad = copy.deepcopy(template)
    bad["elements"][2]["y"] = 5000
    ok, errors = validate_template(bad)
    assert not ok
    assert any("overflows" in e for e in errors)


def test_rejects_unknown_font(template):
    bad = copy.deepcopy(template)
    bad["elements"][2]["font"] = "comic-sans"
    ok, errors = validate_template(bad)
    assert not ok


def test_rejects_missing_canvas():
    ok, errors = validate_template({"name": "x", "elements": [{"type": "text", "text": "hi", "y": 0, "size": 12}]})
    assert not ok


# ---------- renderer ----------

def test_extract_placeholders(template):
    names = extract_placeholders(template)
    assert "RECIPIENT_NAME" in names and "VERIFY_URL" in names


def test_render_produces_correct_canvas(template, data):
    img = render_template(template, data)
    assert img.size == (1600, 1130)
    assert img.mode == "RGB"


def test_render_missing_placeholder_raises(template):
    with pytest.raises(KeyError):
        render_template(template, {"RECIPIENT_NAME": "X"})


def test_long_name_shrinks_not_overflows(template, data):
    data["RECIPIENT_NAME"] = "Dr. Maximiliana Wolfeschlegelsteinhausenbergerdorff-Rajagopalachari III"
    img = render_template(template, data)  # must not raise; maxWidth handles it
    assert img.size == (1600, 1130)


def test_layout_report_flags_overlap(template):
    bad = copy.deepcopy(template)
    bad["elements"][4]["y"] = bad["elements"][5]["y"]  # collide presented-to with recipient
    assert layout_report(bad)


# ---------- verification QR ----------

def without_qr(template):
    return {**template, "elements": [e for e in template["elements"] if e["type"] != "qr"]}


def test_design_with_a_verify_qr_is_untouched(template):
    assert with_verify_qr(template) is template


def test_qr_is_added_where_the_built_in_design_has_it(template):
    bare = without_qr(template)
    added = with_verify_qr(bare)
    qr = added["elements"][-1]
    assert qr["data"] == "{VERIFY_URL}"
    assert abs(qr["x"] - 120) < 5 and abs(qr["y"] - 870) < 5
    assert validate_template(added)[0]
    assert all(e["type"] != "qr" for e in bare["elements"])


def test_a_qr_with_other_data_does_not_count(template):
    template["elements"][-1]["data"] = "https://example.com"
    assert with_verify_qr(template)["elements"][-1]["data"] == "{VERIFY_URL}"


@pytest.mark.parametrize("size", [(1600, 1130), (1130, 1600), (800, 600), (300, 200)])
def test_qr_stays_on_the_canvas_and_off_the_content(size):
    w, h = size
    text = {"type": "text", "y": h * 3 // 4, "size": max(8, h // 30), "align": "left", "x": w // 20, "maxWidth": w // 3}
    design = {
        "name": "Busy corner",
        "canvas": {"width": w, "height": h},
        "elements": [
            {"type": "rect", "x": 4, "y": 4, "width": w - 8, "height": h - 8, "outline": [0, 0, 0]},
            {**text, "text": "{SIGNATORY_NAME}"},
        ],
    }
    qr = with_verify_qr(design)["elements"][-1]
    assert validate_template(with_verify_qr(design))[0]
    for x1, y1, x2, y2 in _occupied(design):
        assert qr["x"] >= x2 or qr["x"] + qr["size"] <= x1 or qr["y"] >= y2 or qr["y"] + qr["size"] <= y1


def test_preview_shows_the_qr_a_design_lacks(template, monkeypatch):
    drawn = []
    monkeypatch.setattr(templateRoutes, "render_template",
                        lambda t, d: drawn.append((t, d)) or Image.new("RGB", (9, 9)))
    app = Flask(__name__)
    with app.test_request_context(method="POST", json={"TEMPLATE": without_qr(template)}):
        assert inspect.unwrap(templateRoutes.preview)().status_code == 200
    assert drawn[0][0]["elements"][-1]["type"] == "qr" and "VERIFY_URL" in drawn[0][1]


# ---------- signature ----------

def signature(template):
    return next(e for e in template["elements"] if "{SIGNATORY_NAME}" in e.get("text", ""))


def test_signatory_centred_on_the_page_moves_under_its_line(template):
    del signature(template)["x"]
    signature(template)["maxWidth"] = 1300
    finished = finish_template(template)
    assert signature(finished)["x"] == 1225
    assert validate_template(finished)[0]
    assert "x" not in signature(template)


@pytest.mark.parametrize("change", [
    {"x": 1225}, {"x": 1100}, {"x": 200, "align": "left"}, {"x": 300, "y": 700},
])
def test_signatory_already_placed_stays_put(template, change):
    signature(template).update(change)
    assert signature(finish_template(template)) == signature(template)


def test_signatory_takes_the_nearest_of_two_lines(template):
    template["elements"].append({"type": "line", "x1": 100, "y1": 950, "x2": 400, "y2": 950})
    signature(template)["x"] = 450
    assert signature(finish_template(template))["x"] == 250


# ---------- server files ----------

@pytest.fixture(params=["background", "element"])
def design_with_server_file(request, template, tmp_path):
    path = str(tmp_path / "other-organisation.png")
    Image.new("RGB", (400, 400), (1, 2, 3)).save(path)
    if request.param == "background":
        template["canvas"]["backgroundImage"] = path
    else:
        template["elements"].append({"type": "image", "path": path, "x": 0, "y": 0})
    return template


@pytest.mark.parametrize("route", [templateRoutes.preview, templateRoutes.save])
def test_design_naming_a_server_file_is_rejected(design_with_server_file, route):
    app = Flask(__name__)
    with app.test_request_context(method="POST", json={"TEMPLATE": design_with_server_file}):
        g.client_id = g.org_id = "org-1"
        assert app.make_response(inspect.unwrap(route)()).status_code == 400


def test_saved_design_cannot_draw_a_server_file(design_with_server_file, data):
    drawn = render_template(design_with_server_file, data)
    assert (1, 2, 3) not in {color for _, color in drawn.getcolors(maxcolors=1 << 24)}


# ---------- agent loop (fake LLM, no network) ----------

class FakeLLM:
    """Returns queued templates; lets us script bad-then-good sequences."""

    def __init__(self, outputs):
        self.outputs = list(outputs)
        self.calls = 0
        self.last_messages = None

    def chat(self, messages, tool):
        self.calls += 1
        self.last_messages = messages
        return {"tool_input": self.outputs.pop(0), "text": ""}


def test_agent_accepts_valid_first_try(template):
    llm = FakeLLM([template])
    result = design_template("formal gold certificate", llm=llm)
    assert result["ok"] and result["attempts"] == 1


def test_agent_self_corrects(template):
    bad = copy.deepcopy(template)
    bad["elements"][2]["y"] = 5000
    llm = FakeLLM([bad, template])
    result = design_template("formal gold certificate", llm=llm)
    assert result["ok"] and result["attempts"] == 2
    # the retry prompt must contain the actionable error
    assert any("overflows" in m["content"] for m in llm.last_messages if m["role"] == "user")


def test_agent_gives_up_after_max_attempts(template):
    bad = copy.deepcopy(template)
    del bad["canvas"]
    llm = FakeLLM([bad] * MAX_ATTEMPTS)
    result = design_template("formal gold certificate", llm=llm)
    assert not result["ok"] and result["attempts"] == MAX_ATTEMPTS

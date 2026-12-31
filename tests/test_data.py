"""Checks on the database and the plate checks. Run with: pytest"""
import base64
import json
import re
import sqlite3
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "python"), str(ROOT / "tools")]
import check_plate  # noqa: E402
import stamp  # noqa: E402


def load_js(name):
    text = (ROOT / "data" / name).read_text()
    return json.loads(text[text.index(" = ") + 3:].rstrip().rstrip(";"))


@pytest.fixture
def db():
    conn = sqlite3.connect(ROOT / "data" / "predictions.sqlite")
    yield conn
    conn.close()


def test_database_has_every_trial(db):
    assert db.execute("SELECT COUNT(*) FROM predictions").fetchone() == (900,)
    per_person = db.execute(
        "SELECT COUNT(*) FROM trials GROUP BY subject_id, task").fetchall()
    assert per_person == [(45,)] * 20


def test_copies_inside_the_page_match_their_files():
    """The page carries its own copy of the database and the C code, so it works from a folder.

    If the C part fails, run sh wasm/build.sh.
    """
    assert base64.b64decode(load_js("database.js")) == (ROOT / "data" / "predictions.sqlite").read_bytes()

    text = (ROOT / "data" / "signal-wasm.js").read_text()
    copies = {name: json.loads(value) for name, value
              in re.findall(r"^window\.(\w+) = (.+);$", text, re.MULTILINE)}
    assert base64.b64decode(copies["SIGNAL_WASM"]) == (ROOT / "wasm" / "signal.wasm").read_bytes()
    assert copies["SIGNAL_SOURCE"] == (ROOT / "wasm" / "signal.c").read_text()


def test_average_accuracy_is_what_the_page_says(db):
    (accuracy,) = db.execute(
        """SELECT AVG(p.predicted_hand = t.true_hand)
           FROM predictions p JOIN trials t ON t.trial_id = p.trial_id
           WHERE t.task = 'imagined'""").fetchone()
    assert accuracy == pytest.approx(0.62, abs=0.01)


def test_results_chart_matches_the_database(db):
    text = (ROOT / "js" / "results.js").read_text()
    chart = {(who, float(imagined), float(real)) for who, imagined, real
             in re.findall(r"\['(S\d+)', ([\d.]+), ([\d.]+)\]", text)}
    rows = db.execute(
        """SELECT s.code,
                  ROUND(100.0 * AVG(p.predicted_hand = t.true_hand) FILTER (WHERE t.task = 'imagined'), 1),
                  ROUND(100.0 * AVG(p.predicted_hand = t.true_hand) FILTER (WHERE t.task = 'real'), 1)
           FROM predictions p JOIN trials t ON t.trial_id = p.trial_id
           JOIN subjects s ON s.subject_id = t.subject_id GROUP BY s.code""").fetchall()
    assert chart == set(rows) and len(chart) == 10


def test_saved_report_is_what_the_checks_say():
    plate = load_js("plate.js")
    assert json.loads(check_plate.check(json.dumps(plate["wells"]))) == plate["report"]


def test_repaired_plate_has_no_failures():
    wells = load_js("plate.js")["wells"]
    for well in wells:
        if well["well"] == "A2":
            well["ct"] -= 3
        if well["well"] == "B6":
            well["tm"] -= 6
    flags = json.loads(check_plate.check(json.dumps(wells)))
    assert [f for f in flags if f["level"] == "fail"] == []


def test_contaminated_blank_is_caught():
    wells = load_js("plate.js")["wells"]
    wells[-1].update(ct=28.0, tm=80.0)
    flags = json.loads(check_plate.check(json.dumps(wells)))
    assert any(f["check"] == "controls" and f["level"] == "fail" for f in flags)


def test_script_and_style_tags_are_up_to_date():
    """If this fails, run python tools/stamp.py."""
    for page in stamp.pages():
        assert page.read_text() == stamp.stamp(page), page.name

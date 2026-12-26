"""Tests for the `lookbook` command."""

import io
import json
import runpy
import sys
from importlib.metadata import PackageNotFoundError

import pytest
from PIL import Image
from samples import CHINO, TEE

from lookbook import cli, closet, edit, figure, serve
from lookbook.commands.owner import parse_height

SHIRT, JEANS = "shirt-white-oxford", "jeans-mid-blue-straight"  # in the demo closet


def test_init(run, tmp_path):
    assert run("init", str(tmp_path / "new"), "--demo")[0] == 0
    code, _, err = run("init", str(tmp_path / "new"))
    assert code == 1
    assert err.startswith("lookbook: ")
    assert "already has a closet" in err


def test_missing_closet_prints_one_line(run, tmp_path):
    code, out, err = run("--closet", str(tmp_path), "list")
    assert (code, out, err.count("\n")) == (1, "", 1)
    assert "lookbook init" in err


def test_body_units(empty_closet, run, run_json):
    args = ("--height", "173cm", "--waist", "81cm", "--build", "broad", "--skin", "deep", "--hair", "curly")
    p = run_json("body", *args)
    assert (p["height_in"], p["waist_in"], p["skin"], p["hair"]["style"]) == (68.1, 31.9, "#5b3a29", "curly")
    assert run("body", "--height", "20ft")[0] == 1
    assert closet.read("lookbook")["body"]["height_in"] == 68.1


@pytest.mark.parametrize(("option", "value", "waist"), [("--build", "broad", 36), ("--shape", "curved", 29)])
def test_figure_replaces_saved_measurements(empty_closet, run_json, option, value, waist):
    run_json("body", "--chest", "34", "--waist", "26")
    assert run_json("body", option, value)["waist_in"] == waist
    assert run_json("body", "--build", "slim", "--chest", "36")["chest_in"] == 36


@pytest.mark.parametrize(
    ("text", "inches"),
    [("5'8\"", 68), ("5\u20328\u2033", 68), ("5 ft 8.5 in", 68.5), ("5'", 60), ("1.73m", 68.1), ("68in", 68)],
)
def test_parse_height(text, inches):
    assert parse_height(text) == inches


def test_add_input_forms(empty_closet, run, run_json, tmp_path, monkeypatch):
    file = tmp_path / "piece.json"
    file.write_text(json.dumps(CHINO))
    assert run("add", json.dumps(TEE))[0] == 0
    assert run("add", str(file))[0] == 0
    monkeypatch.setattr("sys.stdin", io.StringIO(json.dumps({**TEE, "color": "white"})))
    assert run_json("add", "-") == {"ids": ["demo-tee-white"]}
    assert [g["id"] for g in run_json("list", "navy")] == ["demo-tee-navy"]


def test_add_input_errors(empty_closet, run, tmp_path):
    assert "Fix the JSON input" in run("add", "{")[2]
    assert "No such file" in run("add", str(tmp_path / "none.json"))[2]


def test_list_filters(run, run_json):
    assert {g["category"] for g in run_json("list", "--category", "hats")} == {"hats"}
    assert [g["id"] for g in run_json("list", "--retired")] == ["tee-gray-heather-old"]
    assert "(wishlist)" in run("list", "wish")[1]
    assert run("list", "no-such-word")[1] == "No pieces match. Try a broader search.\n"


def test_show(run):
    assert json.loads(run("show", SHIRT)[1])["category"] == "shirts"
    code, _, err = run("show", "none")
    assert code == 1
    assert "lookbook list" in err


def test_vocabulary_example_can_be_added(empty_closet, run):
    data = json.loads(run("vocabulary")[1])
    assert set(data["categories and kinds"]) == set(closet.DRAWN)
    assert edit.add(data["example"]) == ["demo-oxford-shirt-light-blue"]


def test_set_parses_values(empty_closet, run, run_json):
    edit.add(TEE)
    g = run_json("set", "demo-tee-navy", "warmth=2", "look.cut=boxy", "color=")
    assert (g["warmth"], g["look"]["cut"], "color" in g) == (2, "boxy", False)
    assert "as key=value" in run("set", "demo-tee-navy", "warmth")[2]


def test_got_retire_restore(empty_closet, run, run_json):
    edit.add(TEE, wishlist=True)
    assert run("got", "demo-tee-navy")[1] == "Moved to the closet: demo-tee-navy\n"
    assert run("retire", "demo-tee-navy", "--why", "too small")[1] == "Retired demo-tee-navy\n"
    assert closet.garments()["demo-tee-navy"]["why"] == "too small"
    assert run_json("restore", "demo-tee-navy") == {"id": "demo-tee-navy"}
    assert closet.garments()["demo-tee-navy"]["owned"]


def test_remove_requires_yes(empty_closet, run):
    (gid,) = edit.add(TEE)
    code, _, err = run("remove", gid)
    assert code == 1
    assert "--yes" in err
    assert gid in closet.garments()
    assert run("remove", gid, "--yes")[0] == 0
    assert gid not in closet.garments()


def test_photo_prints_absolute_paths(empty_closet, run, run_json, tmp_path):
    (gid,) = edit.add(TEE)
    file = str(tmp_path / "tee.png")
    Image.new("RGBA", (40, 50), (0, 0, 0, 0)).save(file)
    Image.new("RGBA", (40, 50), (30, 50, 90, 255)).save(tmp_path / "full.png")
    made = run_json("photo", gid, str(tmp_path / "full.png"), "--kind", "mine", "--no-cutout")
    assert made == {"photo": str(empty_closet / "photos" / f"{gid}.jpg"), "cutout": None, "size": None}
    assert "The cutout is empty" in run("photo", gid, file, "--kind", "mine")[2]


@pytest.mark.parametrize("crop", ["0,0,1", "0,0,1,2", ".5,0,.5,1", "a,b,c,d"])
def test_photo_rejects_invalid_crop(run, crop):
    code, _, err = run("photo", SHIRT, "x.png", "--crop", crop)
    assert code == 2
    assert "--crop" in err


def test_draw_writes_a_png(run, run_json, tmp_path):
    file = tmp_path / "a.png"
    assert run_json("draw", SHIRT, JEANS, "-o", str(file), "--tuck", f"{SHIRT}:front") == {"file": str(file.resolve())}
    assert Image.open(file).width > 500
    name = closet.read("outfits")["outfits"][0]["name"]
    assert run("draw", "--outfit", name, "-o", str(file))[0] == 0


def test_draw_errors(run, tmp_path):
    file = str(tmp_path / "a.png")
    assert "Choose pieces by ID" in run("draw", "-o", file)[2]
    assert "Can't find outfit 'X'" in run("draw", "--outfit", "X", "-o", file)[2]
    assert "unknown id" in run("draw", "none", "-o", file)[2]


def test_outfit_actions(empty_closet, run, run_json):
    assert run("outfit", "list")[1] == "No saved outfits yet. Use `lookbook outfit save` to add one.\n"
    ids = edit.add([TEE, CHINO])
    assert run_json("outfit", "save", "Plain", *ids, "--tuck", ids[0])["tucked"] == {ids[0]: "full"}
    assert run("outfit", "list")[1] == f"Plain: {', '.join(ids)}\n"
    assert run("outfit", "delete", "Plain")[0] == 0
    assert closet.read("outfits")["outfits"] == []


def test_day_draws_each_outfit(run, tmp_path):
    folder = edit.create(tmp_path / "closet", demo="drawn")
    outfits = json.dumps({"One": [SHIRT, JEANS], "Two": {"ids": [SHIRT, JEANS], "tucked": {SHIRT: "full"}}})
    pictures = tmp_path / "pictures"
    args = ("--closet", str(folder), "day", "2026-01-02")
    assert run(*args, outfits, "--draw", str(pictures))[0] == 0
    assert sorted(f.name for f in pictures.iterdir()) == ["2026-01-02-1.png", "2026-01-02-2.png"]
    assert (folder / "days" / "2026-01-02.json").exists()


def test_day_with_unknown_id_writes_nothing(empty_closet, run, tmp_path):
    code, _, err = run("day", "2026-01-02", '{"One": ["no-such-id"]}', "--draw", str(tmp_path / "pictures"))
    assert code == 1
    assert "no-such-id" in err
    assert not (empty_closet / "days").exists()
    assert not (tmp_path / "pictures").exists()


def test_check(run, make_closet):
    assert run("check")[:2] == (0, f"ok: {len(closet.garments())} pieces\n")
    folder = make_closet(wardrobe={"shirts": [{"id": "bare"}]}, lookbook={"body": {"build": "huge"}})
    code, out, _ = run("--closet", str(folder), "check", "--json")
    assert code == 1
    assert json.loads(out)["ok"] is False
    assert len(json.loads(out)["problems"]) == 2


def test_log(empty_closet, run):
    edit.add(TEE)
    assert "agent: Added: Demo tee, navy." in run("log", "--last", "1")[1]
    (empty_closet / "activity.jsonl").unlink()
    assert run("log")[1] == "No closet changes yet.\n"


def test_skills(run_json, tmp_path):
    assert len(run_json("skills", str(tmp_path))["skills"]) == 2
    assert (tmp_path / "lookbook" / "SKILL.md").is_file()


def run_doctor(run, *args):
    code, out, _ = run(*args, "doctor", "--json")
    return code, {row["part"]: row for row in json.loads(out)}


def test_doctor_passes_without_optional_parts(run, monkeypatch):
    monkeypatch.delenv("LOOKBOOK_PASSWORD", raising=False)
    monkeypatch.setattr("importlib.util.find_spec", lambda name: None)
    monkeypatch.setattr("shutil.which", lambda name: None)
    code, parts = run_doctor(run)
    assert code == 0
    assert parts["closet"]["info"] == str(closet.home())
    assert parts["drawing"]["ok"]
    assert "[photos]" in parts["cutouts from photos"]["to_do"]
    out = run("doctor")[1]
    assert "ok       drawing\n" in out
    assert "missing  git, for a backup of the closet: install git\n" in out


def test_doctor_fails_without_a_closet(run, tmp_path):
    code, parts = run_doctor(run, "--closet", str(tmp_path))
    assert code == 1
    assert "lookbook init" in parts["closet"]["to_do"]


def test_doctor_fails_without_the_drawing_engine(run, monkeypatch):
    def fail():
        raise OSError("no library")

    monkeypatch.setattr(figure, "engine", fail)
    code, parts = run_doctor(run)
    assert code == 1
    assert parts["drawing"]["to_do"] == "OSError: no library"


@pytest.mark.parametrize(
    ("password", "login", "ok", "text"),
    [
        ("", "", False, "--no-login"),
        ("secret", "", True, "password is set"),
        ("", "off", True, "no login"),
        ("secret", "off", False, "resolve the conflict"),
    ],
)
def test_doctor_reports_access_from_other_devices(run, monkeypatch, password, login, ok, text):
    monkeypatch.setenv("LOOKBOOK_PASSWORD", password)
    monkeypatch.setenv("LOOKBOOK_LOGIN", login)
    code, parts = run_doctor(run)
    part = parts["page on other devices"]
    assert code == 0
    assert part["ok"] is ok
    assert text in part["info"] + part["to_do"]


def test_serve_arguments(run, monkeypatch):
    calls = []
    monkeypatch.setattr(serve, "main", lambda *args: calls.append(args))
    assert run("serve", "--port", "9000", "--no-open")[0] == 0
    assert run("serve", "--host", "0.0.0.0", "--no-login")[0] == 0  # noqa: S104
    assert calls == [("127.0.0.1", 9000, False, False), ("0.0.0.0", 8765, True, True)]  # noqa: S104


def test_keyboard_interrupt_exits_with_130(run, monkeypatch):
    def interrupt(*_):
        raise KeyboardInterrupt

    monkeypatch.setattr(serve, "main", interrupt)
    assert run("serve") == (130, "", "")


def test_python_m_lookbook(monkeypatch, capsys):
    monkeypatch.setattr(sys, "argv", ["lookbook", "--version"])
    with pytest.raises(SystemExit) as e:
        runpy.run_module("lookbook", run_name="__main__")
    assert e.value.code == 0
    assert capsys.readouterr().out.strip() == cli.get_version()


def test_version_without_an_installed_package(monkeypatch):
    def missing(_):
        raise PackageNotFoundError

    monkeypatch.setattr(cli, "version", missing)
    assert cli.get_version() == "0"

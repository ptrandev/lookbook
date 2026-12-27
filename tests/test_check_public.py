"""Tests for scripts/check_public.py. Samples are split so the check doesn't report this file."""

import json
import subprocess

import check_public
import pytest


def find_reasons(text, name="notes.md"):
    return [reason for _, _, reason in check_public.check_files([(name, text.encode())], {})]


@pytest.mark.parametrize(
    ("text", "reason"),
    [
        ("see /Users" + "/jordan/closet", "home folder"),
        ("see /home" + "/jordan/closet", "home folder"),
        ("see C:" + "\\Users\\jordan", "home folder"),
        ("write to jordan" + "@mail.com", "email address"),
        ("sk-" + "ant-api03-" + "a1B2" * 10, "key or token"),
        ("AKIA" + "ABCDEFGH12345678", "key or token"),
        ("ghp_" + "a1B2c3" * 6, "key or token"),
        ("-----BEGIN RSA PRIVATE " + "KEY-----", "private key"),
        ('href="data:image/' + 'png;base64,AAAA"', "embedded image"),
    ],
)
def test_reports_private_text(text, reason):
    assert find_reasons(text) == [reason]
    assert find_reasons(f"{text}  # {check_public.ALLOW}") == []


@pytest.mark.parametrize(
    "text",
    [
        "/Users/you/closet and /home/user/closet",
        "t@example.com, git@github.com:owner/repo, 1+noreply@users.noreply.github.com",
        "npm install react@19.2.0 @types/react@19",
        'password = "smoke-test-password"',
        "skirt-navy-a-line-wool-and-more-words",
    ],
)
def test_allows_placeholders(text):
    assert find_reasons(text) == []


def test_images_belong_in_docs_images():
    assert find_reasons("", "docs/images/page.png") == []
    assert len(find_reasons("", "docs/page.png")) == 1
    assert len(find_reasons("", "src/lookbook/demo/photos/a.JPG")) == 1
    assert len(find_reasons("\0\1", "docs/images/notes.txt")) == 1
    assert find_reasons("\0\1", "video/voice/open0.flac") == []
    assert len(find_reasons("\0\1", "video/voice/photo.jpg")) == 1
    assert len(find_reasons("\0\1", "video/cardigan.jpg")) == 1


def test_reports_terms_from_the_closet(tmp_path, monkeypatch):
    garment = {"id": "acme-tee-red", "brand": "Acme Goods", "name": "The Perfect Tee", "item": "tee"}
    wardrobe = {"_note": "text", "tshirts": [garment, {"id": "x", "brand": None}]}
    (tmp_path / "wardrobe.json").write_text(json.dumps(wardrobe))
    (tmp_path / "wishlist.json").write_text(json.dumps({"items": [{"id": "acme-cap-blue", "brand": "unknown"}]}))
    monkeypatch.setenv("LOOKBOOK_CLOSET", str(tmp_path))
    terms = check_public.private_terms()
    assert set(terms) == {"acme-tee-red", "Acme Goods", "The Perfect Tee", "acme-cap-blue"}
    text = "ok\nmy acme-tee-red\nfrom Acme Goods.\nacme goods, acme-tee-red-2 and an unknown one"
    found = check_public.check_files([("a.md", text.encode()), ("acme-cap-blue.md", b"")], terms)
    assert [(name, line) for name, line, _ in found] == [("a.md", 2), ("a.md", 3), ("acme-cap-blue.md", 0)]


def test_private_terms_ignores_the_demo(tmp_path, monkeypatch):
    monkeypatch.setenv("LOOKBOOK_CLOSET", str(check_public.DEMO))
    assert check_public.private_terms() == {}
    monkeypatch.setenv("LOOKBOOK_CLOSET", str(tmp_path / "none"))
    assert check_public.private_terms() == {}


@pytest.fixture
def repo(tmp_path, monkeypatch):
    monkeypatch.setattr(check_public, "ROOT", tmp_path)
    subprocess.run(["git", "init", "-q", str(tmp_path)], check=True)
    return tmp_path


def test_staged_reads_the_index(repo, capsys):
    file = repo / "notes.md"
    file.write_text("/Users" + "/jordan")
    assert check_public.main(["--staged"]) == 0
    subprocess.run(["git", "-C", str(repo), "add", "."], check=True)
    file.write_text("clean")
    capsys.readouterr()
    assert check_public.main(["--staged"]) == 1
    assert "notes.md:1: home folder" in capsys.readouterr().out
    assert check_public.main([]) == 0


def test_default_includes_untracked_files(repo):
    file = repo / "notes.md"
    file.write_text("/Users" + "/jordan")
    assert check_public.main([]) == 1
    subprocess.run(["git", "-C", str(repo), "add", "."], check=True)
    file.unlink()
    assert check_public.main([]) == 0


def test_unknown_option_prints_help(capsys):
    assert check_public.main(["--help"]) == 2
    assert "--staged" in capsys.readouterr().out

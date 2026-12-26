"""Tests for syncing a closet through Git, with two clones of one remote."""

import subprocess

import pytest
from samples import CHINO, TEE

from lookbook import closet, edit, sync


def git(folder, *args):
    return subprocess.run(["git", "-C", str(folder), *args], check=True, capture_output=True, text=True).stdout


@pytest.fixture(autouse=True)
def git_identity(monkeypatch):
    for role in ("AUTHOR", "COMMITTER"):
        monkeypatch.setenv(f"GIT_{role}_NAME", "t")
        monkeypatch.setenv(f"GIT_{role}_EMAIL", "t@example.com")


@pytest.fixture
def clones(tmp_path):
    """Create two clones that share a closet, and use the first one."""
    git(tmp_path, "init", "-q", "--bare", "-b", "main", "remote.git")
    one, two = tmp_path / "one", tmp_path / "two"
    for folder in (one, two):
        git(tmp_path, "clone", "-q", str(tmp_path / "remote.git"), folder.name)
    edit.create(one / "closet")
    (one / "secret.txt").write_text("outside the closet")
    git(one, "checkout", "-q", "-B", "main")
    git(one, "add", "closet")
    git(one, "commit", "-q", "-m", "start")
    git(one, "push", "-q", "-u", "origin", "main")
    git(two, "pull", "-q", "origin", "main")
    git(two, "checkout", "-q", "-B", "main", "--track", "origin/main")
    return one / "closet", two / "closet"


def test_sync_merges_two_clones(clones):
    one, two = clones
    edit.add(TEE)
    assert sync.run() == "Committed the changes, pushed."
    closet.use(two)
    edit.save_day("2026-12-25", {"A": edit.add(CHINO)})
    assert sync.run() == "Committed the changes, pulled changes, pushed."
    assert set(closet.garments()) == {"demo-tee-navy", "chinos-sand"}
    closet.use(one)
    assert sync.run() == "Pulled changes."
    assert sync.run() == "Everything is up to date."
    assert len(edit.activity()) == 4


def test_sync_commits_the_closet_folder_only(clones):
    edit.add(TEE)
    sync.run()
    files = git(clones[0], "ls-files", "--full-name", ":/")
    assert "secret.txt" not in files
    assert ".lock" not in files


def test_sync_conflict_leaves_files_unchanged(clones):
    one, two = clones
    (gid,) = edit.add(TEE)
    sync.run()
    closet.use(two)
    sync.run()
    edit.change(gid, {"color": "red"})
    closet.use(one)
    edit.change(gid, {"color": "green"})
    sync.run()
    closet.use(two)
    with pytest.raises(closet.ClosetError, match="couldn't merge"):
        sync.run()
    assert closet.garments()[gid]["color"] == "red"
    assert not (two.parent / ".git" / "rebase-merge").exists()


def test_sync_without_a_remote(empty_closet, run):
    git(empty_closet, "init", "-q")
    code, out, _ = run("sync", "-m", "first clothes")
    assert (code, out) == (0, "Committed the changes. This branch has no remote, so nothing was sent.\n")
    assert git(empty_closet, "log", "--format=%s") == "first clothes\n"
    assert sync.run().startswith("Nothing to commit.")


def test_sync_requires_a_repository_and_valid_data(empty_closet, run):
    assert "git init" in run("sync")[2]
    git(empty_closet, "init", "-q")
    closet.write("wardrobe", {"shirts": [{"id": "bare"}]})
    assert "Fix these closet problems before syncing" in run("sync")[2]


def test_sync_reports_a_rejected_push(clones, tmp_path):
    edit.add(TEE)
    hook = tmp_path / "remote.git" / "hooks" / "pre-receive"
    hook.write_text("#!/bin/sh\necho no space left\nexit 1\n")
    hook.chmod(0o755)
    with pytest.raises(closet.ClosetError, match="git push failed"):
        sync.run()

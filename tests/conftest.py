"""Shared fixtures. Tests use a copy of the demo closet unless they create their own."""

import json
import os
import shutil
import tempfile
from pathlib import Path

import pytest

import lookbook
from lookbook import cli, closet, edit

DEMO = Path(lookbook.__file__).resolve().parent / "demo"
COPY = Path(tempfile.mkdtemp(prefix="lookbook-test-")) / "closet"
shutil.copytree(DEMO, COPY)
# Set at import, because some test modules read the closet while pytest collects them.
os.environ["LOOKBOOK_CLOSET"] = str(COPY)
closet.use(COPY)


@pytest.fixture(autouse=True)
def on_the_copy(monkeypatch):
    """Point each test at the demo copy."""
    monkeypatch.setenv("LOOKBOOK_CLOSET", str(COPY))
    closet.use(COPY)
    yield
    closet.use(COPY)


def pytest_sessionfinish():
    shutil.rmtree(COPY.parent, ignore_errors=True)


@pytest.fixture
def empty_closet(tmp_path, monkeypatch):
    """Create an empty closet and use it."""
    folder = edit.create(tmp_path / "closet")
    monkeypatch.setenv("LOOKBOOK_CLOSET", str(folder))
    return folder


@pytest.fixture
def make_closet(tmp_path):
    """Return a function that writes a closet from its parts and uses it."""

    def make(name="made", **parts):
        folder = tmp_path / name
        folder.mkdir(parents=True, exist_ok=True)
        for part, data in {"wardrobe": {}, **parts}.items():
            (folder / f"{part}.json").write_text(json.dumps(data), encoding="utf-8")
        return closet.use(folder)

    return make


@pytest.fixture
def run(capsys):
    """Return a function that runs a command and returns (exit code, stdout, stderr)."""

    def call(*args):
        with pytest.raises(SystemExit) as e:
            cli.main(list(args))
        output = capsys.readouterr()
        return e.value.code, output.out, output.err

    return call


@pytest.fixture
def run_json(run):
    """Return a function that runs a command with --json and returns the data."""

    def call(*args):
        code, out, err = run(*args, "--json")
        assert (code, err) == (0, "")
        return json.loads(out)

    return call

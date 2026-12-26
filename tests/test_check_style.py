"""Tests for scripts/check_style.py."""

import pytest
from check_style import check_text


@pytest.mark.parametrize(
    "line",
    [
        "# " + "-" * 10 + " files " + "-" * 10,
        "/* " + "=" * 8 + " */",
        "a sentence \u2014 and more",
        "def test_" + "a" * 61 + "():",
        "  it('" + "a" * 61 + "', () => {",
    ],
)
def test_reports(line):
    assert [number for number, _ in check_text(f"ok\n{line}\n")] == [2]


@pytest.mark.parametrize(
    "line",
    ["---", "| --- | --- |", "# a - b", "def test_" + "a" * 60 + "():", "it('rejects an unknown id', () => {"],
)
def test_allows(line):
    assert check_text(line) == []

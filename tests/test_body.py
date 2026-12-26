"""Tests for the body settings."""

import pytest

from lookbook import body, closet


def test_profile_defaults(make_closet):
    make_closet()
    assert body.profile() == {**body.DEFAULT, "chest_in": 38, "waist_in": 32, "hips_in": 38.5}


def test_profile_scales_defaults_with_height(make_closet):
    make_closet(lookbook={"body": {"height_in": 74.8, "build": "slim", "waist_in": 30}})
    p = body.profile()
    assert (p["chest_in"], p["waist_in"], p["hips_in"]) == (37.4, 30, 38.5)
    assert body.scale() == pytest.approx(1.1)
    assert body.frame()["chest"] == 34


def test_profile_rejects_invalid_settings(make_closet):
    make_closet(lookbook={"body": {"height_in": 85}})
    with pytest.raises(closet.ClosetError, match=r"^lookbook\.json, body: height_in must be a number from 54 to 84"):
        body.profile()


@pytest.mark.parametrize(
    ("settings", "message"),
    [
        ({"wings": 2}, "unknown key wings"),
        ({"chest_in": True}, "chest_in must be a number"),
        ({"build": "huge"}, "build must be one of"),
        ({"shape": "round"}, "shape must be one of"),
        ({"hair": "short"}, "hair.style must be one of"),
        ({"hair": {"color": "red"}}, "hair.color must be a color"),
        ({"skin": "#FFF"}, "skin must be a color"),
    ],
)
def test_problems(settings, message):
    (problem,) = body.problems(settings)
    assert message in problem


def test_draft_is_temporary():
    saved = body.profile()
    with body.draft({"height_in": 60}):
        assert body.profile()["height_in"] == 60
    with pytest.raises(closet.ClosetError, match=r"^body: "), body.draft({"height_in": 1}):
        body.profile()
    assert body.profile() == saved

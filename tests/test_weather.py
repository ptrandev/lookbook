"""Tests for the weather lookup, without network access."""

import io
import json
import urllib.error

import pytest

from lookbook import closet, weather

LISBON = {"name": "Lisbon", "country": "Portugal", "latitude": 38.71667, "longitude": -9.13333}


@pytest.fixture
def queries(monkeypatch):
    """Fake the Open-Meteo API and return the list of received queries."""
    received = []

    def ask(host, path, **query):
        received.append(query)
        if path == "search":
            return {"results": [LISBON]} if query["name"] == "Lisbon" else {}
        hourly = {k: list(range(24)) for k in query["hourly"].split(",")} | {"weather_code": [61] * 24}
        daily = {k: [1] for k in query["daily"].split(",")} | {"time": ["2026-12-28"], "weather_code": [3]}
        return {"hourly": hourly, "daily": daily | {"sunrise": ["2026-12-28T07:50"], "sunset": ["2026-12-28T17:20"]}}

    monkeypatch.setattr(weather, "ask", ask)
    return received


def test_weather_for_a_named_city_and_date(empty_closet, queries, run_json):
    d = run_json("weather", "Lisbon", "--date", "2026-12-28")
    assert (d["city"], d["sky"], d["sunrise"]) == ("Lisbon, Portugal", "overcast", "07:50")
    assert (d["hours"][0]["at"], d["hours"][0]["feels_c"], d["hours"][0]["sky"]) == ("07:00", 7, "light rain")
    assert queries[1]["start_date"] == queries[1]["end_date"] == "2026-12-28"
    assert (queries[1]["latitude"], queries[1]["longitude"]) == (38.72, -9.13)


def test_weather_uses_the_saved_city(empty_closet, queries, run):
    assert "lookbook city" in run("weather")[2]
    assert run("city")[1].startswith("Run `lookbook city <name>`")
    assert run("city", "Lisbon")[1] == "Lisbon, Portugal\n"
    out = run("weather")[1]
    assert out.startswith("Lisbon, Portugal, 2026-12-28: overcast, 1 to 1 C")
    assert len(out.splitlines()) == 1 + len(weather.HOURS)
    assert queries[-1]["forecast_days"] == 1


def test_unknown_city(empty_closet, queries, run):
    assert "No city matched 'Nowhere'" in run("city", "Nowhere")[2]


def fake_urlopen(monkeypatch, reply):
    def urlopen(request, timeout):
        if isinstance(reply, Exception):
            raise reply
        return io.BytesIO(reply)

    monkeypatch.setattr("urllib.request.urlopen", urlopen)


def test_ask_returns_json(monkeypatch):
    fake_urlopen(monkeypatch, json.dumps({"ok": 1}).encode())
    assert weather.ask("example.com", "forecast", latitude=1) == {"ok": 1}


@pytest.mark.parametrize(
    ("reply", "message"),
    [
        (urllib.error.HTTPError("https://example.com", 400, "Bad Request", None, io.BytesIO()), "two weeks"),
        (urllib.error.HTTPError("https://example.com", 503, "Down", None, io.BytesIO()), "forecast request failed"),
        (urllib.error.URLError("no network"), "forecast request failed"),
        (TimeoutError(), "forecast request failed"),
        (b"<html>", "forecast request failed"),
    ],
)
def test_ask_errors(monkeypatch, reply, message):
    fake_urlopen(monkeypatch, reply)
    with pytest.raises(closet.ClosetError, match=message):
        weather.ask("example.com", "forecast")

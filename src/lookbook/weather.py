"""Daily weather from Open-Meteo, which is free and needs no API key.

Requests contain the city's name and its coordinates, rounded to about a kilometer.
"""

import json
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

from lookbook import closet
from lookbook.types import City, Forecast, Hour

SKY = {
    0: "clear",
    1: "mostly clear",
    2: "partly cloudy",
    3: "overcast",
    45: "fog",
    48: "freezing fog",
    51: "light drizzle",
    53: "drizzle",
    55: "heavy drizzle",
    56: "freezing drizzle",
    57: "freezing drizzle",
    61: "light rain",
    63: "rain",
    65: "heavy rain",
    66: "freezing rain",
    67: "freezing rain",
    71: "light snow",
    73: "snow",
    75: "heavy snow",
    77: "snow grains",
    80: "light showers",
    81: "showers",
    82: "heavy showers",
    85: "snow showers",
    86: "heavy snow showers",
    95: "thunderstorm",
    96: "thunderstorm with hail",
    99: "thunderstorm with hail",
}
HOURS = (7, 10, 13, 16, 19, 22)
# https://open-meteo.com/en/docs
HOURLY = (
    *("temperature_2m", "apparent_temperature", "relative_humidity_2m", "precipitation_probability", "precipitation"),
    *("weather_code", "wind_speed_10m", "wind_gusts_10m"),
)
DAILY = (
    *("temperature_2m_max", "temperature_2m_min", "apparent_temperature_max", "apparent_temperature_min"),
    *("precipitation_probability_max", "precipitation_sum", "snowfall_sum", "uv_index_max"),
    *("sunrise", "sunset", "weather_code"),
)


def ask(host: str, path: str, **query: object) -> Any:
    url = f"https://{host}/v1/{path}?{urllib.parse.urlencode(query)}"
    request = urllib.request.Request(url, headers={"User-Agent": "lookbook"})
    try:
        with urllib.request.urlopen(request, timeout=20) as r:  # noqa: S310
            return json.load(r)
    except urllib.error.HTTPError as e:
        if e.code == 400:
            raise closet.ClosetError("Choose a date within about two weeks to get a forecast") from e
        raise closet.ClosetError(f"The forecast request failed ({e}), so try again in a moment") from e
    except (urllib.error.URLError, TimeoutError, ValueError) as e:
        raise closet.ClosetError(f"The forecast request failed ({e}), so try again in a moment") from e


def city(name: str) -> City:
    """Look up a city by name. Return the `city` entry for lookbook.json."""
    found = ask("geocoding-api.open-meteo.com", "search", name=name, count=1).get("results")
    if not found:
        raise closet.ClosetError(f"No city matched {name!r}, so check the spelling and try again")
    c = found[0]
    full = ", ".join(dict.fromkeys(t for t in (c["name"], c.get("admin1"), c.get("country")) if t))
    return {"name": full, "latitude": round(c["latitude"], 2), "longitude": round(c["longitude"], 2)}


def day(name: str = "", date: str | None = None) -> Forecast:
    """Return the forecast for a city and date. Defaults to the saved city and today."""
    where = city(name) if name else closet.read("lookbook").get("city")
    if not where:
        raise closet.ClosetError("Run `lookbook city <name>` to set a city for forecasts")
    answer = ask(
        "api.open-meteo.com",
        "forecast",
        latitude=where["latitude"],
        longitude=where["longitude"],
        timezone="auto",
        hourly=",".join(HOURLY),
        daily=",".join(DAILY),
        **({"start_date": date, "end_date": date} if date else {"forecast_days": 1}),
    )
    whole = {k: v[0] for k, v in answer["daily"].items()}
    return {
        "city": where["name"],
        "date": whole["time"],
        "sky": SKY.get(whole["weather_code"], "unknown"),
        "low_c": whole["temperature_2m_min"],
        "high_c": whole["temperature_2m_max"],
        "feels_low_c": whole["apparent_temperature_min"],
        "feels_high_c": whole["apparent_temperature_max"],
        "rain_chance_percent": whole["precipitation_probability_max"],
        "rain_mm": whole["precipitation_sum"],
        "snow_cm": whole["snowfall_sum"],
        "uv_max": whole["uv_index_max"],
        "sunrise": whole["sunrise"][11:],
        "sunset": whole["sunset"][11:],
        "hours": [_hour(answer["hourly"], h) for h in HOURS],
    }


def _hour(hourly: dict[str, list[Any]], h: int) -> Hour:
    at = {k: v[h] for k, v in hourly.items()}
    return {
        "at": f"{h:02}:00",
        "temp_c": at["temperature_2m"],
        "feels_c": at["apparent_temperature"],
        "rain_chance_percent": at["precipitation_probability"],
        "rain_mm": at["precipitation"],
        "humidity_percent": at["relative_humidity_2m"],
        "wind_kmh": at["wind_speed_10m"],
        "gusts_kmh": at["wind_gusts_10m"],
        "sky": SKY.get(at["weather_code"], "unknown"),
    }

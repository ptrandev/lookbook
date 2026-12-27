"""Types for the closet files.

Agents can add keys that aren't listed here. `lookbook vocabulary` describes the fields.
"""

from typing import Any, NotRequired, Required, TypeAlias, TypedDict

Json: TypeAlias = "dict[str, Json] | list[Json] | str | int | float | bool | None"
JsonDict: TypeAlias = dict[str, Any]  # unvalidated JSON


class Look(TypedDict, total=False):
    """How a garment is cut. The values are in vocabulary.LOOK."""

    weight: str
    cut: str
    drape: str
    texture: str
    body_length: str
    shoulder: str
    sleeve: str
    neckline_collar: str
    hem: str
    gauge: str
    tuck: str
    shape: str
    length: str
    rise: str
    seat_thigh: str
    leg_shape: str
    leg_opening: str
    length_break: str
    waistband: str
    pleats: str
    bulk: str
    closure: str
    collar_hood: str
    layering_room: str
    profile: str
    toe: str
    sole: str
    shaft: str
    pairs_with_leg: str
    crown: str
    brim: str
    structure: str
    beanie_style: str
    width_mm: float
    end: str
    leather_finish: str


class OnMe(TypedDict, total=False):
    """How a garment fits the owner."""

    fit: str
    length: str


class DrawEntry(TypedDict, total=False):
    """How draw.js draws a garment. The full list of keys is in vocabulary.DRAW."""

    k: str
    col: str
    pat: str
    c: list[str]
    sw: float
    sg: float
    mark: str


class CutOptions(TypedDict, total=False):
    """Arguments of photo.cut, stored for --recut."""

    ink: bool
    model: str
    crop: list[float]
    solid: bool


class Photo(TypedDict, total=False):
    """A photo of a garment. `flatlay` marks the source of the cutout."""

    file: Required[str]
    kind: Required[str]
    source: str
    note: str
    flatlay: bool
    cut: CutOptions
    neck: float  # fraction of the cutout above the neck point, for a hood


class Flatlay(TypedDict, total=False):
    """Options for the photo view. `pair` means one photo shows both shoes."""

    pair: bool


class Garment(TypedDict, total=False):
    """A garment. closet.garments() adds `category`, `owned`, and `retired`."""

    id: Required[str]
    item: Required[str]
    category: str
    owned: bool
    retired: bool
    name: str
    brand: str
    color: str
    fabric: str
    size: str
    size_label: str
    size_confidence: str
    warmth: int
    formality: int
    waterproof: bool
    windproof: bool
    breathable: bool
    easy_off: bool
    always_worn: bool
    look: Look
    on_me: OnMe
    measurements: dict[str, Json] | str
    draw: DrawEntry
    photos: list[Photo]
    flatlay: Flatlay
    research: dict[str, Json]
    notes: str
    added: str
    # wishlist.json
    status: str
    priority: int
    target: dict[str, Json]
    sources: Json
    style_rationale: str
    # retired.json, which also has `from`, the previous file. `from` is a Python keyword, so it can't be declared here.
    retired_on: str
    why: str


# Garments by category in wardrobe.json, and under "items" in wishlist.json and retired.json.
Shelves: TypeAlias = dict[str, list[Garment]]


Tucked: TypeAlias = dict[str, str]  # style by garment id, such as "full" or "out+collar+sleeves"


class Outfit(TypedDict):
    """A saved outfit. Tops are ordered from the skin outward."""

    name: str
    ids: list[str]
    tucked: NotRequired[Tucked]
    added: NotRequired[str]


class Outfits(TypedDict):
    outfits: list[Outfit]


class DayOutfit(TypedDict):
    ids: list[str]
    tucked: NotRequired[Tucked]


Day: TypeAlias = dict[str, DayOutfit | list[str]]  # outfits by title. A list of ids is the short form


class WornPhoto(TypedDict):
    """A photo of the owner. `likely` lists guesses, `other` lists items that aren't in the closet."""

    file: str
    ids: list[str]
    likely: NotRequired[list[str]]
    tucked: NotRequired[list[str]]
    other: NotRequired[list[str]]


class Worn(TypedDict):
    photos: list[WornPhoto]


class Hair(TypedDict):
    style: str
    color: str


class HairSettings(TypedDict, total=False):
    style: str
    color: str


class BodySettings(TypedDict, total=False):
    """The `body` entry in lookbook.json."""

    height_in: float
    build: str
    shape: str
    chest_in: float
    waist_in: float
    hips_in: float
    skin: str
    hair: HairSettings


class Profile(TypedDict):
    """The body settings with defaults filled in."""

    height_in: float
    build: str
    shape: str
    chest_in: float
    waist_in: float
    hips_in: float
    skin: str
    hair: Hair


class Frame(TypedDict):
    """The argument of Draw.body(), in inches at the frame height."""

    chest: float
    waist: float
    hips: float
    shape: str
    skin: str
    hair: str
    hairColor: str


class City(TypedDict):
    name: str
    latitude: float
    longitude: float


class Settings(TypedDict, total=False):
    """lookbook.json."""

    body: BodySettings
    city: City


class Activity(TypedDict):
    """A line of activity.jsonl."""

    at: str
    by: NotRequired[str]
    did: NotRequired[str]
    ids: NotRequired[list[str]]
    text: str


class Hour(TypedDict):
    at: str
    temp_c: float
    feels_c: float
    rain_chance_percent: float
    rain_mm: float
    humidity_percent: float
    wind_kmh: float
    gusts_kmh: float
    sky: str


class Forecast(TypedDict):
    city: str
    date: str
    sky: str
    low_c: float
    high_c: float
    feels_low_c: float
    feels_high_c: float
    rain_chance_percent: float
    rain_mm: float
    snow_cm: float
    uv_max: float
    sunrise: str
    sunset: str
    hours: list[Hour]


class Attached(TypedDict):
    """The result of photo.attach. Paths are relative to the closet, `size` is that of the cutout."""

    photo: str
    cutout: str | None
    size: list[int] | None

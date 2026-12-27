"""Request and response models. The page's TypeScript types are generated from these.

Response fields have no defaults, so a missing one is an error here instead of on the page."""

from typing import Annotated, Any

from pydantic import BaseModel, ConfigDict, Field, StrictFloat, StrictInt, StrictStr

MAX_GARMENTS = 40

Tucked = dict[str, str]  # garment id -> tuck style, such as "full" or "out+collar+sleeves"
Number = StrictInt | StrictFloat  # keeps integers as integers and rejects booleans


class Error(BaseModel):
    """An error message. `wait` is the number of seconds until the next login attempt."""

    error: str
    wait: int | None = None


class Health(BaseModel):
    ok: bool


class Session(BaseModel):
    """The login status. `logged_in` is true if the server has no password."""

    login_needed: bool
    logged_in: bool


class Login(BaseModel):
    password: StrictStr


class Version(BaseModel):
    version: str


class Item(BaseModel):
    """A garment. `part` is the input for the drawing code. `stamp` changes when its image does."""

    id: str
    category: str
    name: str
    item: str
    brand: str
    color: str
    owned: bool
    retired: bool
    always_worn: bool
    warmth: float | None
    formality: float | None
    stamp: str
    cutout: str | None
    kind: str | None
    shop: str | None
    specs: list[tuple[str, list[tuple[str, str]]]]
    part: dict[str, Any]
    rank: float | None
    tuck: str | None
    tuck_rule: str | None
    styles: list[str]
    collar: bool
    sleeves: bool
    buttons: bool


class Outfit(BaseModel):
    name: str
    ids: list[str]
    tucked: Tucked


class DayOutfit(Outfit):
    """An outfit that the agent suggested for a date."""

    date: str


class WornPhoto(BaseModel):
    """A photo of the owner. `likely` holds guessed ids, and `other` describes items outside the closet."""

    file: str
    ids: list[str]
    likely: list[str]
    tucked: list[str]
    other: list[str]


class Activity(BaseModel):
    at: str
    by: str
    did: str
    text: str
    ids: list[str]


class Frame(BaseModel):
    """The input for `Draw.body()`. Sizes are in inches, scaled to the height of the drawn figure."""

    chest: float
    waist: float
    hips: float
    shape: str
    skin: str
    hair: str
    hairColor: str


class HairSettings(BaseModel):
    style: StrictStr | None = None
    color: StrictStr | None = None


class BodySettings(BaseModel):
    """The saved avatar settings. Missing values use the defaults. body.py validates them."""

    # Lets body.py report unknown keys.
    model_config = ConfigDict(extra="allow")

    height_in: Number | None = None
    build: StrictStr | None = None
    shape: StrictStr | None = None
    chest_in: Number | None = None
    waist_in: Number | None = None
    hips_in: Number | None = None
    skin: StrictStr | None = None
    hair: HairSettings | None = None


class Hair(BaseModel):
    style: str
    color: str


class Around(BaseModel):
    """Body circumferences in inches."""

    chest_in: float
    waist_in: float
    hips_in: float


class Profile(Around):
    """The avatar settings with defaults filled in."""

    height_in: float
    build: str
    shape: str
    skin: str
    hair: Hair


class Choices(BaseModel):
    """The options for the avatar.

    `around` has the default sizes by build and shape, for a height of `frame_height_in`. They scale with height.
    `ranges` has the minimum and maximum for each number."""

    builds: list[str]
    shapes: list[str]
    hair: list[str]
    hair_colors: dict[str, str]
    skin: dict[str, str]
    around: dict[str, dict[str, Around]]
    frame_height_in: float
    ranges: dict[str, tuple[float, float]]


class Avatar(BaseModel):
    settings: BodySettings
    profile: Profile
    choices: Choices


class State(BaseModel):
    """Everything the page shows. `wrong` has the ids of garments with invalid data."""

    version: str
    login: bool
    body: Frame
    avatar: Avatar
    marks: dict[str, str]
    styles: dict[str, str]
    items: list[Item]
    wrong: list[str]
    outfits: list[Outfit]
    days: list[DayOutfit]
    worn: list[WornPhoto]
    activity: list[Activity]


class NewOutfit(BaseModel):
    name: StrictStr
    ids: Annotated[list[StrictStr], Field(max_length=MAX_GARMENTS)]
    tucked: dict[StrictStr, StrictStr] = {}


class NewAvatar(BaseModel):
    settings: BodySettings


class Preview(BaseModel):
    """The figure and all garment parts for unsaved avatar settings."""

    frame: Frame
    parts: dict[str, dict[str, Any]]

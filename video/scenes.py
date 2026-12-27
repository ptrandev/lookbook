"""The nine scenes. Each function draws one moment of its scene, `t` seconds after the scene starts.

Most scenes open with a title next to a picture, and then show the page at work. Times are in beats.
"""

from collections.abc import Callable
from functools import lru_cache

import cv2
import numpy as np
from paint import (
    GRAY,
    INK,
    box,
    bubble,
    card,
    clip,
    ease,
    ease_out,
    fade_to_white,
    font,
    mix,
    pop,
    rise,
    title,
    typing,
    write,
    write_words,
)
from takes import page, stage, take, veil
from timeline import BUILD, HEIGHT, SCRIPT, WIDTH, beats

Picture = Callable[[], np.ndarray]
CARDIGAN = str(BUILD / "cardigan.jpg")
PANEL = (738, 70, 440, 600)  # the outfit with its heading, on the page
PAGE_SIZE = (WIDTH, 890)  # leaves room for the caption
SAVED = ["Record shopping", "Snow day", "The presentation", "Park afternoon", "Studio uniform", "Rainy day"]


def heading(scene: str, number: int = 0) -> str:
    return SCRIPT[scene]["titles"][number]


def beside_title(image: np.ndarray, scene: str, picture: np.ndarray, t: float, end: float) -> None:
    """The title on the left and a picture on the right, until `end`."""
    alpha = clip((t - 0.02) / 0.25) * (1 - clip((t - (end - 0.25)) / 0.25))
    card(image, picture, WIDTH - 70 - picture.shape[1], 45 + rise((t - 0.05) / 0.5, 110), alpha=alpha)
    title(image, heading(scene), t, x=90, y=430, size=108, end=end)


def whole_page(image: np.ndarray, picture: np.ndarray, t: float, start: float) -> None:
    """The page over the full width. It comes up from below."""
    if t < start:
        return
    height, down = picture.shape[0], int(rise((t - start) / 0.5, 120))
    shown = image.copy()
    shown[down:height] = picture[: height - down]
    fade = np.linspace(0, 1, 16)[:, None, None]
    shown[height - 16 : height] = (shown[height - 16 : height] * (1 - fade) + 255 * fade).astype(np.uint8)
    shown[height:] = 255
    image[:] = mix(image, shown, clip((t - start) / 0.22))


def dissolve(before: Picture, after: Picture, t: float, start: float, length: float = 0.12) -> np.ndarray:
    if t < start:
        return before()
    if t >= start + length:
        return after()
    return mix(before(), after(), (t - start) / length)


def latest(t: float, states: list[tuple[float, Picture]]) -> np.ndarray:
    """The state with the latest start, after a short dissolve from the one before it."""
    now = max((i for i, (start, _) in enumerate(states) if t >= start), default=0)
    if now == 0:
        return states[0][1]()
    return dissolve(states[now - 1][1], states[now][1], t, states[now][0])


def clicked(
    name: str, starts: list[float], spans: list[tuple[float, float]], t: float, region, lead=0.42
) -> np.ndarray:
    """The pointer comes and clicks, and the result dissolves in. This leaves out the time in which the page loads.

    `starts` holds when each click happens in the scene, and `spans` the click and its result in the take.
    """
    now = max((i for i, start in enumerate(starts) if t >= start - lead), default=0)
    start, (click, result) = starts[now], spans[now]

    def at(moment: float) -> Picture:
        return lambda: page(name, moment, region, PAGE_SIZE)

    return dissolve(at(click + min(t - start, 0.1)), at(result), t, start + 0.1, 0.14)


def opening(image: np.ndarray, t: float) -> None:
    cut, question = beats(8.5), beats(2.2)
    if t < cut:
        grid = take("grid")
        moment = min(grid.marks["scroll"] - 0.1 + t * 0.84, grid.end)
        image[:] = page("grid", moment, (212, 118, 984), (WIDTH, HEIGHT), pointer=False)
        opening_question(image, t, question)
        fade_to_white(image, (t - cut + 0.2) / 0.2)
        return
    each = beats(1.2)
    number = min(len(SAVED) - 1, int((t - cut) / each))
    zoom = 0.02 * np.exp(-(t - cut - number * each) * 9)
    picture = stage("flip", take("flip").marks[f"done {SAVED[number]}"], 830, zoom)
    card(image, picture, 870, 45 + rise((t - cut) / 0.5, 110), alpha=clip((t - cut) / 0.25))
    title(image, heading("open", 1), t, x=90, y=430, size=108, width=740, start=cut + 0.05)


def opening_question(image: np.ndarray, t: float, start: float) -> None:
    """First the statement on a white plate. Then the plate grows and the question comes in under it."""
    statement, question = heading("open").split(". ", 1)
    first, second = question.split(" everything ")
    grown = ease_out((t - start) / 0.4)
    width, height = int(1230 + 30 * grown), int(200 + 268 * grown)
    top = int(HEIGHT / 2 - 55 - height / 2)
    box(image, (WIDTH - width) // 2, top, width, height, 34, 255)
    count = 0

    def place():
        nonlocal count
        k = ease_out((t - start - count * 0.06) / 0.4)
        count += 1
        return (1 - k) * 36, k

    lines = [(f"{statement}.", 27, lambda: (0, 1)), (first, 158, place), (f"everything {second}", 284, place)]
    for line, down, move in lines:
        write_words(image, line, WIDTH / 2 - font(112).getlength(line) / 2, top + down, 112, move)


@lru_cache(1)
def shop_photo() -> np.ndarray:
    """The photo of the cardigan on a card of the same background color."""
    photo = cv2.imread(CARDIGAN)
    height = int(photo.shape[0] * 661 / photo.shape[1])
    photo = cv2.resize(photo, (661, height), interpolation=cv2.INTER_AREA)
    picture = np.full((830, 661, 3), np.median(photo[:12].reshape(-1, 3), 0), np.uint8)
    top = (830 - height) // 2
    picture[top : top + height] = photo
    return picture


def chat(image: np.ndarray, scene: str, t: float, times, sizes, places, photo: str | None = None) -> None:
    """A question and its answer. `times` holds when the question, the dots, and the answer come."""
    asked, writing, answered = times
    (question_size, answer_size, answer_width), (right, top, gap) = sizes, places
    question = bubble(SCRIPT[scene]["you"], True, question_size, 560, photo)
    answer = bubble(SCRIPT[scene]["agent"], False, answer_size, answer_width)
    write(image, "You", right - 4, top, 30, GRAY, ease_out((t - asked) / 0.3), 10, right=True)
    pop(image, question, right, top + 48, t - asked, right=True)
    y = top + 48 + question.shape[0] + gap
    if t > writing:
        write(image, "Your AI agent", 84, y, 30, GRAY, ease_out((t - writing) / 0.3), 10)
    if writing < t < answered:
        typing(image, 80, y + 46, t - writing)
    pop(image, answer, 80, y + 46, t - answered)


def adding(image: np.ndarray, t: float) -> None:
    end = beats(4)
    if t < end + 0.02:
        beside_title(image, "add", shop_photo(), t, end)
    if t < end - 0.1:
        return
    arrives = beats(8.6)
    down, closer = ease((t - arrives + 0.45) / 0.9), ease((t - beats(9.9)) / 1.4)
    region = (218 - closer * 30, 118 + down * (330 + closer * 124), 474 - closer * 180)
    size = 650, 810
    before = lambda: page("add", 0, region, size, pointer=False)  # noqa: E731
    after = lambda: page("add", take("add").end, region, size, pointer=False)  # noqa: E731
    top, alpha = 52 + rise((t - end + 0.1) / 0.5), clip((t - end + 0.1) / 0.25)
    box(image, 867, top - 3, size[0] + 6, size[1] + 6, 28, 222, alpha)
    card(image, dissolve(before, after, t, arrives, 0.2), 870, top, alpha=alpha)
    chat(image, "add", t, (end + 0.1, beats(6.4), beats(7.9)), (40, 46, 560), (776, 62, 24), CARDIGAN)


def building(image: np.ndarray, t: float) -> None:
    end = beats(3.6)
    if t < end + 0.02:
        shelf = page("add", take("add").end, (216, 560, 238), (661, 830), pointer=False)
        beside_title(image, "build", shelf, t, end)
    if t < end - 0.05:
        return
    recording = take("build")
    results = [recording.marks[f"{piece} set"] - 0.04 for piece in ("tee", "shirt", "trousers", "shoes", "cardigan")]
    spans = [(click["t"], result) for click, result in zip(recording.clicks, results, strict=True)]
    toward_outfit = ease(t - beats(12.6))
    region = (140 + toward_outfit * 290, 70, 1060)
    picture = clicked("build", [beats(n) for n in (4.7, 6.4, 8.1, 9.8, 11.9)], spans, t, region)
    veil(picture, region, [PANEL], toward_outfit)
    whole_page(image, picture, t, end - 0.05)


AVATAR_ROWS = {
    "Build": (38, 68, 338, 50),
    "Shape": (392, 68, 200, 50),
    "Skin tone": (20, 308, 680, 146),
    "Hairstyle": (20, 456, 680, 350),
}


def yourself(image: np.ndarray, t: float) -> None:
    """Three clicks in full, then two more people. The clicks between them are left out."""
    end = beats(3.6)
    recording = take("avatar")
    results = [mark for mark in recording.marks if mark.endswith(" set")]
    if t < end + 0.02:
        beside_title(image, "you", stage("avatar", 0.2, 830, part=(745, 122, 423, 665)), t, end)
    if t < end - 0.05:
        return
    region = (-65, 65, 1330)
    clicks = [beats(n) for n in (4.7, 6.2, 7.7)]
    spans = [(recording.clicks[i]["t"], recording.marks[results[i]]) for i in range(3)]

    def person(number: int) -> Picture:
        return lambda: page("avatar", recording.marks[results[number]], region, PAGE_SIZE, pointer=False)

    clear = [(738, 70, 440, 725)]
    if t < beats(9.0):
        now = max((i for i, start in enumerate(clicks) if t >= start - 0.4), default=0)
        clear.append(next(row for name, row in AVATAR_ROWS.items() if results[now].startswith(name)))
        picture = clicked("avatar", clicks, spans, t, region)
    else:
        picture = latest(t, [(0, person(2)), (beats(9.0), person(6)), (beats(10.4), person(9))])
    veil(picture, region, clear, clip((t - beats(4)) / 0.3))
    whole_page(image, picture, t, end - 0.05)


WAYS = [
    ("Untucked", "untucked", 0.0),
    ("Front tuck", "front", 4.7),
    ("Full tuck", "full", 5.9),
    ("Rolled sleeves", "rolled", 7.1),
]
CARDIGAN_FROM = 8.3


def wearing(image: np.ndarray, t: float) -> None:
    """The shirt with a list of the ways to wear it, then the cardigan with some and with all buttons open."""
    end, marks = beats(3.6), take("wear").marks
    if t < end + 0.02:
        beside_title(image, "wear", stage("wear", marks["untucked"], 830), t, end)
    if t < end - 0.05:
        return
    since = t - end + 0.05
    up = ease((t - beats(CARDIGAN_FROM - 0.4)) / 0.5)

    def shown(mark: str) -> Picture:
        return lambda: page("wear", marks[mark], (745, 246 - 116 * up, 423), (1004, 783), pointer=False)

    states = [(beats(start), shown(mark)) for _, mark, start in WAYS]
    states += [(beats(CARDIGAN_FROM), shown("partly open")), (beats(9.8), shown("open"))]
    left = WIDTH - 50 - 1004 - up * 248
    card(image, latest(t, states), left, 62 + rise(since / 0.5), alpha=clip(since / 0.25))
    alpha = 1 - ease((t - beats(CARDIGAN_FROM - 0.5)) / 0.25)
    now = max(i for i, (_, _, start) in enumerate(WAYS) if t >= beats(start))
    for number, (name, _, _) in enumerate(WAYS):
        k = ease_out((since - number * 0.07) / 0.35)
        y = 262 + number * 100 + (1 - k) * 30
        write(image, name, 50, y, 66, INK if number == now else (196, 196, 196), k * alpha)


def surprising(image: np.ndarray, t: float) -> None:
    end = beats(3.6)
    if t < end + 0.02:
        beside_title(image, "surprise", stage("wear", take("wear").marks["open"], 830), t, end)
    if t < end - 0.05:
        return
    if t < beats(11.0):
        whole_page(image, random_outfits(t), t, end - 0.05)
    elif t < beats(13.5):
        whole_page(image, saving(t), t, beats(11.0))
    else:
        saved_look(image, t - beats(13.5))


def random_outfits(t: float) -> np.ndarray:
    """Quick clicks on "Surprise me". Each outfit shows when its photo and its drawing are both there."""
    recording, region = take("surprise"), (140, 66, 1060)
    *rolls, shoes, _, _ = recording.clicks
    clicks = [beats(n) for n in (4.7, 5.5, 6.1, 6.7, 7.3)]

    def at(moment: float) -> Picture:
        return lambda: page("surprise", moment, region, PAGE_SIZE)

    if t < clicks[0] + 0.1:
        picture = at(rolls[0]["t"] + min(t - clicks[0], 0.05))()
    elif t < beats(8.9):
        moments = [recording.marks[f"roll{number}"] - 0.02 for number in (2, 3, 4, 5)] + [
            recording.marks["swap"] - 0.05
        ]
        picture = latest(t, [(click + 0.05, at(moment)) for click, moment in zip(clicks, moments, strict=True)])
    else:
        picture = clicked("surprise", [beats(9.5)], [(shoes["t"], recording.marks["shoes set"])], t, region, 0.5)
    from_clicks = ease((t - beats(8.7)) / 0.35)
    veil(picture, region, [PANEL, (464, 126, 224, 370)], from_clicks)
    veil(picture, region, [PANEL], (1 - from_clicks) * clip((t - beats(4)) / 0.3))
    return picture


def saving(t: float) -> np.ndarray:
    """A click on the name field, the name, and a click on the button."""
    recording = take("surprise")
    *_, name, save = recording.clicks
    if t < beats(12.7) - 0.3:
        moment = min(name["t"] - 0.25 + max(0, t - beats(11.4) + 0.25), recording.marks["typed"] + 0.1)
    else:
        moment = min(save["t"] + t - beats(12.7), recording.end)
    region = (736, name["y"] - 112, 440)
    picture = page("surprise", max(moment, recording.marks["name"]), region, PAGE_SIZE)
    veil(picture, region, [(738, name["y"] - 30, 440, 57 if moment < save["t"] + 0.08 else 79)], 1.25)
    return picture


def saved_look(image: np.ndarray, t: float) -> None:
    tile = next(event for event in take("friday").events if event["type"] == "card")
    picture = page("friday", 0, (tile["x"] - 6, tile["y"] - 10, tile["width"] + 12), (561, 850), pointer=False)
    alpha = clip(t / 0.2)
    box(image, WIDTH / 2 - 283, 42 + rise(t / 0.45, 60), 567, 856, 28, 222, alpha)
    card(image, picture, WIDTH / 2 - 280, 45 + rise(t / 0.45, 60), alpha=alpha)


def raining(image: np.ndarray, t: float) -> None:
    end = beats(3.4)
    before = lambda: stage("rain", 0.3, 830)  # noqa: E731
    after = lambda: stage("rain", take("rain").end, 830)  # noqa: E731
    picture = dissolve(before, after, t, beats(11.9), 0.25)
    if t < end + 0.02:
        title(image, heading("rain"), t, x=90, y=430, size=108, end=end)
    card(image, picture, WIDTH - 70 - picture.shape[1], 45 + rise((t - 0.05) / 0.5, 110), alpha=clip((t - 0.02) / 0.25))
    if t >= end - 0.05:
        chat(image, "rain", t, (end, beats(5.2), beats(6.6)), (46, 42, 600), (784, 70, 44))


@lru_cache(1)
def closet_page() -> np.ndarray:
    image = cv2.imread(str(BUILD / "takes/closet.png"))
    scale = image.shape[1] / 1200
    left, right, top, bottom = (int(n * scale) for n in (212, 1200, 66, 66 + 988 * 0.62))
    return cv2.resize(image[top:bottom, left:right], (960, 595), interpolation=cv2.INTER_AREA)


def private(image: np.ndarray, t: float) -> None:
    """The closet on a laptop."""
    title(image, heading("private"), t, y=112, size=100, width=1320)
    left, top, alpha = (WIDTH - 960) // 2, 214 + rise((t - 0.1) / 0.6, 90), clip((t - 0.1) / 0.3)
    box(image, left - 18, top - 18, 996, 631, 28, 24, alpha)
    card(image, closet_page(), left, top, 8, alpha)
    box(image, left - 115, top + 613, 1190, 28, 13, 206, alpha)


def ending(image: np.ndarray, t: float) -> None:
    picture = stage("rain", take("rain").end, 830)
    card(image, picture, WIDTH - 50 - picture.shape[1], 45 + rise((t - 0.05) / 0.5, 110), alpha=clip((t - 0.02) / 0.25))
    title(image, heading("end").replace(" to ", " to\n"), t, x=60, y=146, size=98)
    message = bubble(SCRIPT["end"]["message"], True, 34, 790)
    pop(image, message, 56, 318, t - beats(0.8))
    write(image, SCRIPT["end"]["note"], 62, 332 + message.shape[0], 28, GRAY, ease_out((t - beats(1.6)) / 0.3), 10)
    for text, y, down, size, color, face, start in (
        ("Lookbook", 628, 30, 112, INK, 1, 3.2),
        ("github.com/ptrandev/lookbook", 762, 24, 46, (80, 80, 80), 10, 3.5),
    ):
        k = ease_out((t - beats(start)) / 0.5)
        write(image, text, 58, y + (1 - k) * down, size, color, k, face)


DRAW = {
    "open": opening,
    "add": adding,
    "build": building,
    "you": yourself,
    "wear": wearing,
    "surprise": surprising,
    "rain": raining,
    "private": private,
    "end": ending,
}

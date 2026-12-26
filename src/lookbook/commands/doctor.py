"""doctor."""

import importlib.util
import os
import shutil
import sys
from typing import NamedTuple

from lookbook import closet
from lookbook.commands.base import Args, Commands, print_result

# The name lookbook on PyPI belongs to another project.
INSTALL_PHOTOS = 'uv tool install --force "lookbook-closet[photos] @ git+https://github.com/ptrandev/lookbook"'


class Part(NamedTuple):
    name: str
    ok: bool
    info: str = ""
    to_do: str = ""
    required: bool = False


def register(commands: Commands) -> None:
    commands.add("doctor", doctor, "check whether Lookbook is ready to use")


def doctor(args: Args) -> bool:
    is_supported = (3, 11) <= sys.version_info < (3, 15)
    parts = [
        Part("Python", is_supported, sys.version.split()[0], "install Python 3.11 to 3.14", True),
        *_check_closet(args.closet),
        _check_drawing(),
        _check_cutouts(),
        Part("git, for a backup of the closet", bool(shutil.which("git")), to_do="install git"),
        _check_access(),
    ]
    data, lines = [], []
    for p in parts:
        info, to_do = (p.info, "") if p.ok else ("", p.to_do)
        data.append({"part": p.name, "ok": p.ok, "info": info, "to_do": to_do})
        lines.append(f"{'ok     ' if p.ok else 'missing'}  {p.name}{f': {info or to_do}' if info or to_do else ''}")
    print_result(args, data, "\n".join(lines))
    return not all(p.ok for p in parts if p.required)


def _check_closet(folder: str | None) -> list[Part]:
    try:
        found = closet.find(folder)
    except closet.ClosetError as e:
        return [Part("closet", False, to_do=str(e), required=True)]
    to_do = f"give this user write access to {found}"
    return [
        Part("closet", True, str(found), required=True),
        Part("closet write access", os.access(found, os.W_OK), to_do=to_do, required=True),
    ]


def _check_drawing() -> Part:
    try:
        from lookbook import figure

        figure.engine()
    except Exception as e:  # a missing system library can raise anything
        return Part("drawing", False, to_do=f"{type(e).__name__}: {e}", required=True)
    return Part("drawing", True, required=True)


def _check_cutouts() -> Part:
    installed = all(importlib.util.find_spec(m) for m in ("rembg", "numpy", "scipy", "onnxruntime"))
    return Part("cutouts from photos", installed, to_do=INSTALL_PHOTOS)


def _check_access() -> Part:
    login_off = os.environ.get("LOOKBOOK_LOGIN", "").strip().lower() == "off"
    has_password = bool(os.environ.get("LOOKBOOK_PASSWORD"))
    name = "page on other devices"
    if login_off and has_password:
        return Part(name, False, to_do="remove LOOKBOOK_PASSWORD or LOOKBOOK_LOGIN=off to resolve the conflict")
    to_do = "set LOOKBOOK_PASSWORD, or use `lookbook serve --no-login`"
    return Part(name, login_off or has_password, "no login" if login_off else "password is set", to_do)

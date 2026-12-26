"""check, log, sync, skills, and serve."""

import shutil
from pathlib import Path

from lookbook import body, closet, edit
from lookbook.commands.base import Args, Commands, print_result

SKILLS = Path(__file__).resolve().parent.parent / "skills"


def register(commands: Commands) -> None:
    commands.add("check", check, "check the closet files for problems")

    c = commands.add("log", show_log, "show closet changes, newest first")
    c.add_argument("--last", type=int, default=30)

    c = commands.add("sync", sync_closet, "commit the closet to its private Git repository, pull, and push")
    c.add_argument("-m", "--message")

    c = commands.add("skills", copy_skills, "copy the Lookbook skills to your agent's skill folder")
    c.add_argument("folder")

    c = commands.add("serve", start_server, "open the closet in your browser", has_json=False)
    c.add_argument("--host", default="127.0.0.1", help="address to listen on, or 0.0.0.0 for all interfaces")
    c.add_argument("--port", type=int, default=8765)
    c.add_argument("--no-open", action="store_true", help="skip opening the browser")
    c.add_argument("--no-login", action="store_true", help="let other devices open the page without a password")


def check(args: Args) -> bool:
    problems = closet.problems()
    problems += [f"lookbook.json, {p}" for p in body.problems(closet.read("lookbook").get("body", {}))]
    text = "\n".join(problems) or f"ok: {len(closet.garments())} pieces"
    print_result(args, {"ok": not problems, "problems": problems}, text)
    return bool(problems)


def show_log(args: Args) -> None:
    entries = edit.activity(args.last)
    text = "\n".join(f"{e['at'][:16].replace('T', ' ')}  {e.get('by', '')}: {e['text']}" for e in entries)
    print_result(args, entries, text or "No closet changes yet.")


def sync_closet(args: Args) -> None:
    from lookbook import sync

    text = sync.run(args.message)
    print_result(args, {"text": text}, text)


def copy_skills(args: Args) -> None:
    copied = []
    for source in sorted(p.parent for p in SKILLS.glob("*/SKILL.md")):
        target = Path(args.folder).expanduser() / source.name
        shutil.copytree(source, target, dirs_exist_ok=True)
        copied.append(str(target.resolve()))
    print_result(args, {"skills": copied}, "\n".join(copied))


def start_server(args: Args) -> None:
    from lookbook import serve

    closet.home()
    serve.main(args.host, args.port, not args.no_open, args.no_login)

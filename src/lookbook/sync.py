"""Sync the closet with its private Git repository.

The closet can be the whole repository or a folder in a larger one. Commits are limited to the closet folder.
"""

import subprocess

from lookbook import closet


def call(*args: str) -> subprocess.CompletedProcess[str]:
    command = ["git", "-C", str(closet.home()), *args]
    return subprocess.run(command, check=False, capture_output=True, text=True, timeout=180)  # noqa: S603


def git(*args: str) -> str:
    done = call(*args)
    if done.returncode:
        raise closet.ClosetError(f"git {args[0]} failed: {(done.stderr or done.stdout).strip()}")
    return done.stdout.strip()


def run(message: str | None = None, push: bool = True) -> str:
    """Commit, pull, and push the closet. Return a sentence that describes the result."""
    if call("rev-parse", "--is-inside-work-tree").stdout.strip() != "true":
        raise closet.ClosetError(f"Run `git init` in {closet.home()} and add a private remote before syncing")
    if problems := closet.problems():
        raise closet.ClosetError("Fix these closet problems before syncing:\n" + "\n".join(problems))
    done = []
    with closet.lock():
        changed = commit(message)
        if changed:
            done.append("committed the changes")
        if call("rev-parse", "--abbrev-ref", "@{upstream}").returncode:
            start = "Committed the changes" if changed else "Nothing to commit"
            return f"{start}. This branch has no remote, so nothing was sent."
        if pull():
            done.append("pulled changes")
        if push and git("rev-list", "--count", "@{upstream}..HEAD") != "0":
            git("push", "-q")
            done.append("pushed")
    return (", ".join(done).capitalize() if done else "Everything is up to date") + "."


def commit(message: str | None) -> bool:
    """Commit the closet folder. Return whether anything changed."""
    git("add", "-A", "--", ".")
    count = len(git("diff", "--cached", "--name-only", "--", ".").splitlines())
    if count:
        usual = f"closet: update {count} file{'s' if count > 1 else ''}"
        git("commit", "-q", "-m", message or usual, "--", ".")
    return count > 0


def pull() -> bool:
    """Rebase on the remote branch. Return whether it had new commits."""
    before = git("rev-parse", "HEAD")
    try:
        git("pull", "--rebase", "--autostash", "-q")
    except closet.ClosetError as e:
        call("rebase", "--abort")
        raise closet.ClosetError(
            f"Git couldn't merge the closet changes ({e}), so resolve the conflict before syncing again"
        ) from e
    return git("rev-parse", "HEAD") != before

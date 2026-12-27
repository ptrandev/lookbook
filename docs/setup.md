# Set up Lookbook for the owner

Use this guide to set up Lookbook for the person whose closet you'll keep.

1. Ask the owner what to set up.
2. Install Lookbook and set the figure and city.
3. Start the page and set up the backup.
4. Add pieces and show an outfit.

You'll need the owner's answers in step 1 and their photos or product links in step 7. They'll set any page password in step 5 and, if they want a backup, create the private repository and sign in during step 6.

If a step fails, see the [maintenance guide](https://raw.githubusercontent.com/ptrandev/lookbook/main/docs/maintain.md).

## 1. Ask the owner

Put these questions in one message so the owner can answer them together. They can skip any question.

- What is your height?
- What is your build and body shape, or what are your chest, waist, and hip measurements?
- What skin tone, hair style, and hair color fit you? Do you wear glasses?
- Which city do you want forecasts for?
- Where do you want to open the page? Choose this computer, [Tailscale](https://tailscale.com/) without a login, or your home network with or without a password.
- Do you want a backup in a private [Git](https://git-scm.com/) repository?

Done when: The owner answers or skips each question.

## 2. Install Lookbook and select the closet

Install Lookbook on the computer or virtual machine where your agent runs, and keep the closet outside the source repository. If you need `uv`, the Python tool installer, follow the [uv install guide](https://docs.astral.sh/uv/getting-started/installation/).

```sh
uv tool install "lookbook-closet[photos] @ git+https://github.com/ptrandev/lookbook"
lookbook --version
```

If your agent can't find `lookbook`, add the folder from `uv tool dir --bin` to its `PATH`, the list of folders it searches for commands. The [PyPI](https://pypi.org/) name `lookbook` belongs to another project.

You can leave off `[photos]` for a smaller install that skips model cutouts, which remove photo backgrounds. The first model cutout downloads about 170 MB, and cutouts need about 2 GB of free memory.

If the owner already has a closet, skip `init`. Set `LOOKBOOK_CLOSET` in your agent's environment if the closet is somewhere other than the default folder.

If you want to try Lookbook with sample clothes, see the [drawn and City Boy demos](https://github.com/ptrandev/lookbook#try-the-demo).

```sh
lookbook init ~/lookbook-closet
lookbook doctor
```

Done when: The command works in a new agent session. `doctor` names the intended closet and reports `ok` for Python, write access, and drawing. If you installed `[photos]`, it also reports `ok` for cutouts.

## 3. Set the figure

Run `lookbook vocabulary` for the names you can use, and see the [body reference](https://raw.githubusercontent.com/ptrandev/lookbook/main/docs/closet.md#body) for defaults. Use the flags that match the owner's answers. The owner can also open Settings on the page and choose Avatar to set the figure later.

```sh
lookbook body --height 173cm --build regular --shape straight \
  --chest 97cm --waist 32 --hips 98cm --skin medium --hair short --hair-color 'dark brown'
lookbook body --json
```

Picking a different build or shape on the Avatar page resets chest, waist, and hips to their defaults. When you use `--build` or `--shape`, include any measurements you want to keep in the same command.

If the owner wears glasses every day, change the shape and color in this example to match theirs. If the pair is already in the closet, use `lookbook set ID always_worn=true`.

```sh
lookbook add - <<'JSON'
{"id":"everyday-glasses","category":"eyewear","item":"round glasses","color":"brown","always_worn":true,"warmth":0,"draw":{"k":"glasses","col":"#523729"}}
JSON
lookbook show everyday-glasses
```

Done when: `lookbook body --json` matches the owner's answers and any everyday glasses have `always_worn: true`.

## 4. Set the city

If the owner gave you a city, use it in place of Copenhagen. If they skipped the question, leave the city unset and tell them they can name one later.

```sh
lookbook city Copenhagen
lookbook weather --json
```

Done when: The forecast names the intended city, or the owner skips the city.

## 5. Copy the skills and start the page

Set `LOOKBOOK_ACTOR` in your agent's environment to the name you want to see in Activity, the page's change history. For [OpenClaw](https://openclaw.ai/), you could use `openclaw`.

| Agent | Command |
| --- | --- |
| OpenClaw, workspace | `lookbook skills ~/.openclaw/workspace/skills` |
| OpenClaw, all workspaces | `lookbook skills ~/.openclaw/skills` |
| [Claude Code](https://code.claude.com/docs/en/overview) | `lookbook skills ~/.claude/skills` |
| [Codex](https://openai.com/codex/) | `lookbook skills ~/.agents/skills` |

If your agent uses a different skills folder, use that path in the command. OpenClaw gives the workspace copy priority, and you can start a session with `/new` if the skills don't load on the next turn.

Use the access option the owner picked in step 1 and follow the [service guide](https://raw.githubusercontent.com/ptrandev/lookbook/main/docs/service.md) to keep the page running. If the page needs a separate host or container, follow the [Docker steps](https://raw.githubusercontent.com/ptrandev/lookbook/main/docs/docker.md).

Done when: The agent can load both skills and the owner can open the closet on each requested device.

## 6. Set up the backup

If the owner wants a backup, ask them to create an empty private Git repository, sign in to the host, and send you the repository address. If Git needs a commit name or email, ask the owner to set those too. Check that the repository is private before you push any closet files.

For a new backup, set `private_remote` to the repository address and run these commands from the closet folder. If the closet already tracks a branch on the private remote, all you need is `lookbook sync`.

```sh
git init -b main
git remote add origin "$private_remote"
lookbook sync
git push -u origin HEAD
lookbook sync
```

Done when: The private remote has the closet files and sync passes, or the owner skips backup.

## 7. Add pieces and show an outfit

Ask the owner for a front photo or product link for each of a few pieces. Follow the installed `lookbook` skill to add them. Use `lookbook list` to find the owner's piece IDs and use them in place of the drawn demo IDs below.

```sh
lookbook check
proof_dir="$(mktemp -d)"
lookbook draw shirt-white-oxford jeans-mid-blue-straight -o "$proof_dir/first-outfit.png"
```

Open the PNG and check the clothes against the owner's photos or links and the figure against their setup answers. Send the owner the picture and the page address.

Done when: `lookbook check` prints `ok`, the page shows the new pieces, and the owner has the picture.

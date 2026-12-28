# Lookbook

Lookbook is a private closet your AI agent keeps up to date, with a page where you can try on outfits.

https://github.com/user-attachments/assets/360cd1b5-877d-4cf5-955a-7aeb25d535ba

I built Lookbook because agents are good at keeping records and have a harder time showing you what an outfit looks like. You can send your agent a photo or product link to add a piece. Then you can see the pieces together on the page.

<img src="docs/images/hero.webp" width="760" alt="Two people with different builds, drawn beside photos of the clothes they're wearing.">

## Set it up

Send this to [OpenClaw](https://openclaw.ai/), [Claude Code](https://code.claude.com/docs/en/overview), [Codex](https://openai.com/codex/), or any other agent that can run commands.

> Set up Lookbook for me. Read https://raw.githubusercontent.com/ptrandev/lookbook/main/docs/setup.md and follow it.

## What it looks like

These pictures show the City Boy demo. On the left of each outfit are shop photos with their backgrounds removed. The figure on the right is a drawing.

<img src="docs/images/closet.webp" width="620" alt="Closet grid next to the outfit panel, with selected pieces and a preview."><br>
In Closet, pick the pieces you want to wear together and save the outfit.

<img src="docs/images/outfits.webp" width="620" alt="Looks page with sections for saved outfits and daily picks."><br>
In Looks, open an outfit you saved or one your agent picked for a date.

<img src="docs/images/activity.webp" width="560" alt="Activity page with dated entries for changes to clothes and outfits."><br>
Open Settings at the top right and choose Activity to see what your agent added or changed and when.

<img src="docs/images/avatar.webp" width="620" alt="Avatar view with a figure preview and controls for height, build, skin tone, and hair."><br>
Open Settings and choose Avatar to set the height, build, skin tone, and hair of the figure.

<img src="docs/images/phone.webp" width="260" alt="Lookbook on a phone with a separate Outfit tab."><br>
On a phone, tap Outfit to see the pieces you've picked.

<img src="docs/images/tucks.webp" width="620" alt="Seven drawn views of a blue oxford shirt with different tucks and rolled sleeves, and two views of a cardigan with some of its buttons open."><br>
In the outfit panel, change the tuck, roll long sleeves, or choose which cardigan buttons stay open.

Settings also holds the theme: System, Light, or Dark. Each browser remembers your choice.

## What you can ask your agent

- “I bought this blue shirt. Add it to my closet.” Attach a photo or link.
- “The shirt is light blue. Fix the drawing.”
- “I gave away the gray sweater.”
- “Put these boots on my wishlist.”
- “Show me this shirt under my brown jacket. Leave the jacket open.”
- “What can I wear in Copenhagen on Friday if it rains?”

## Try the demo

Install Lookbook with [uv](https://docs.astral.sh/uv/), a Python package manager. Both demos open at `http://127.0.0.1:8765`.

The City Boy demo has 35 real pieces and 15 outfits inspired by Japanese City Boy style. With the `[photos]` install, Lookbook can download 34 product photos from shops and remove their backgrounds on your computer. That took under two minutes in our test, plus a one-time 170 MB model download. If a shop has taken a photo down, you'll see a drawing for that piece. The tie always appears as a drawing.

```sh
uv tool install "lookbook-closet[photos] @ git+https://github.com/ptrandev/lookbook"
lookbook init ~/lookbook-city-boy --demo city-boy
lookbook --closet ~/lookbook-city-boy serve
```

For a quick look without photo downloads, try the drawn demo.

```sh
uv tool install "lookbook-closet @ git+https://github.com/ptrandev/lookbook"
lookbook init ~/lookbook-demo --demo
lookbook --closet ~/lookbook-demo serve
```

## Direct or Docker

I'd run Lookbook on the same machine as your agent, unless you need to host the page somewhere else.

| | Direct | [Docker](https://www.docker.com/) |
| --- | --- | --- |
| Best for | A page on the agent's computer or virtual machine. | A page on a home server or in a separate container. |
| What you install | The Lookbook command with `uv`. | Docker on the server and the Lookbook command where the agent runs. Both use the same closet folder. |
| What keeps it running | A [systemd user service](docs/service.md#linux) on Linux or a [launch agent](docs/service.md#macos) on macOS. | Docker restarts the container. |
| How you update | Upgrade the command, copy the skills again, and restart the service. | Replace the container and update the agent's command and skills. |

## Privacy

Your closet is a folder of plain files, usually `~/lookbook-closet`. Keep it outside any fork of Lookbook, and use a private [Git](https://git-scm.com/) repository if you back it up.

Lookbook removes photo backgrounds on your machine. Installing Lookbook uses [GitHub](https://github.com/) and [PyPI](https://pypi.org/), and the first model download comes from the [rembg release page](https://github.com/danielgatis/rembg/releases). The City Boy demo stores only photo URLs and downloads the photos from the shops when you run `lookbook init <folder> --demo city-boy`. Some of those photos appear in this README and still belong to the shops.

`lookbook city` sends the city name to [Open-Meteo](https://open-meteo.com/), the forecast service. `lookbook weather` sends rounded coordinates and can look up a city by name.

The page uses plain HTTP, so keep it off the public internet. You can use [Tailscale](https://tailscale.com/) without a login or open the page on your home network with a password. If you turn login off on your home network, anyone who can reach the page can see the closet and change outfits and the avatar. See the [service guide](docs/service.md#access-from-another-device).

## Docs

- [Set up Lookbook](docs/setup.md)
- [Run the page as a service](docs/service.md)
- [Run the page in Docker](docs/docker.md)
- [Update, move, or troubleshoot Lookbook](docs/maintain.md)
- [Look up closet files and drawing rules](docs/closet.md)
- [Contribute](CONTRIBUTING.md)
- [Report a security issue](SECURITY.md)

## Built with

The page in `web/` uses [React](https://react.dev/) and [TypeScript](https://www.typescriptlang.org/). It's styled with [Tailwind CSS](https://tailwindcss.com/) and uses components from [shadcn/ui](https://ui.shadcn.com/). The command and server are written in [Python](https://www.python.org/), with [FastAPI](https://fastapi.tiangolo.com/) handling web requests.

## Credits

[rembg](https://github.com/danielgatis/rembg) removes photo backgrounds, and [resvg](https://github.com/linebender/resvg) and [Pillow](https://python-pillow.org/) turn the outfit drawings into images. Python runs the drawing code with [mini-racer](https://github.com/bpcreech/PyMiniRacer). Lookbook is independent of OpenClaw and of the brands and shops in the City Boy demo.

## License

[MIT](LICENSE)

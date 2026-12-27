# Demo video

These scripts make the demo video in the main [README](../README.md). They record the real page with the City Boy demo closet, and then draw the titles, captions, and cuts around the recordings.

## Build it

You need a Mac with [Google Chrome](https://www.google.com/chrome/), [uv](https://docs.astral.sh/uv/), [Node.js](https://nodejs.org/) 22 or later, and [FFmpeg](https://ffmpeg.org/). The text uses Helvetica Neue, which comes with macOS.

```sh
video/build.sh
```

The video is `video/build/lookbook-demo.mp4`. The first build downloads the photos from the shops and removes their backgrounds, which takes several minutes. Later builds take about two minutes. Delete `video/build/closets/demo` to download the photos again.

To change only the editing, use the last recording:

```sh
video/build.sh film
```

## Change it

| To change | Edit |
| --- | --- |
| Titles, spoken lines, and chat messages | `script.json` |
| Scene lengths, and when each line starts | `timeline.py` |
| What happens on the page | `record.mjs` |
| What a scene shows | `scenes.py` |
| The agent's picks for the rainy Friday | `friday.json` |
| The music | `music.py` |

After you change a spoken line, make its voice again. A name is the scene and the number of the line, from 0. This step needs a Mac with Apple silicon.

```sh
uv run video/voice.py wear1
```

Look at single moments before you make the whole video. Each one is a beat of a scene. The pictures go to `video/build/stills`.

```sh
uv run video/film.py still wear:7.5 rain:8
uv run video/film.py times
```

## Publish it

1. Watch the video with sound, and once without.
2. Attach it to the GitHub release: `gh release upload v1.2.3 video/build/lookbook-demo.mp4`.
3. Drop the video into the description of the pull request on GitHub. GitHub gives it an address.
4. Replace the old address in the main README. The address opens without a login only after you save the description.

Do not commit the video, the recordings, or the shop photos. Git ignores `build/`.

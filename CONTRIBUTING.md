# Contribute to Lookbook

Use the demo closet when you test a change or report a bug. Keep your own closet outside the repository so its photos and measurements stay private.

## Set up your checkout

You'll need [uv](https://docs.astral.sh/uv/) for Python and [Node.js](https://nodejs.org/) 22 or later for the page. From the repository root, run these three commands.

```sh
uv sync
(cd web && npm ci)
uv run lefthook install
```

[Lefthook](https://lefthook.dev/) installs the Git commit hook. It checks for private data and checks the style and types of the files you're changing.

## Add a kind or a cloth pattern

A kind is the shape you choose with `draw.k`, such as `cardigan`. For a new kind, work through these files in order.

1. Add the kind to `DRAWN` in `src/lookbook/closet/pieces.py` so the command accepts it and lists it in the vocabulary.
2. Add it to `KINDS` in `web/src/draw/types.ts` and to the drawing code for its slot in `web/src/draw/`.
3. Add a sample in `web/src/draw/samples.ts` and cover the kind in `web/src/draw/drawings.test.ts`.

For a new cloth pattern, start with `WEAVES` or `PRINTS` in `web/src/draw/patterns.ts`. List the new `draw.pat` value in `src/lookbook/vocabulary.py`, then add a sample and drawing case.

From `web/`, run the build so the page and Python use the new drawing. Open a demo render for each affected style and compare the flatlay with the figure.

```sh
npm run build
```

## Change the look of the page

The page uses [Tailwind CSS](https://tailwindcss.com/) classes in its components. In `web/src/index.css`, you'll find sizes, fonts, and light and dark values for each color, so the same color class works in both themes.

The buttons, fields, menus, dialog, and radio tiles from [shadcn/ui](https://ui.shadcn.com/) are source files in `web/src/components/ui/`, restyled to match the page. The server's content security policy blocks `style` attributes and `<style>` elements, so the dialog and radio buttons use the browser's own controls.

Check your change in both themes and at phone size, then run `npm run build` from `web/` and include the generated files.

## Open a pull request

Read the [repository rules](AGENTS.md) and run the checks from the repository root. The page tests feed coverage to [Fallow](https://github.com/fallow-rs/fallow), which checks for dead code, duplication, and complexity. Put Fallow on your PATH to include it.

```sh
scripts/check
```

In your pull request, describe what changed and how you checked it. Include a demo picture for a drawing change and the regenerated files for a page change.

If you're reporting a bug, give the command or the steps on the page, what you saw, and what you expected. For a security issue, use the [private report process](SECURITY.md).

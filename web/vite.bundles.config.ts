import { defineConfig } from 'vite';

// Bundles that can't be JavaScript modules. Python can't load one, and the page loads one too late for its theme.
//   draw:   the drawing engine as the global `Draw`, for figure.py.
//   settle: the tuck rules as the global `Settle`, for tests/test_settle.py.
//   theme:  the script that sets the theme before the first paint, for index.html.
const BUNDLES: Record<string, { entry: string; name: string; outDir: string }> = {
  draw: { entry: 'src/draw/index.ts', name: 'Draw', outDir: '../src/lookbook/web' },
  settle: { entry: 'src/lib/settle.ts', name: 'Settle', outDir: '../tests' },
  theme: { entry: 'src/theme.ts', name: 'Theme', outDir: '../src/lookbook/web' },
};

export default defineConfig(({ mode }) => {
  const bundle = BUNDLES[mode];
  if (!bundle) throw new Error(`No bundle has the name "${mode}"`);
  const { entry, name, outDir } = bundle;
  return {
    publicDir: false,
    build: {
      outDir,
      emptyOutDir: false,
      lib: { entry, name, formats: ['iife'], fileName: () => `${name.toLowerCase()}.js` },
    },
  };
});

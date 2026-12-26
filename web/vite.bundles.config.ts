import { defineConfig } from 'vite';

// Bundles for Python, which can't load JavaScript modules.
//   draw:   the drawing engine as the global `Draw`, for figure.py.
//   settle: the tuck rules as the global `Settle`, for tests/test_settle.py.
const BUNDLES = {
  draw: { entry: 'src/draw/index.ts', name: 'Draw', outDir: '../src/lookbook/web' },
  settle: { entry: 'src/lib/settle.ts', name: 'Settle', outDir: '../tests' },
};

export default defineConfig(({ mode }) => {
  const { entry, name, outDir } = mode === 'draw' ? BUNDLES.draw : BUNDLES.settle;
  return {
    publicDir: false,
    build: {
      outDir,
      emptyOutDir: false,
      lib: { entry, name, formats: ['iife'], fileName: () => `${name.toLowerCase()}.js` },
    },
  };
});

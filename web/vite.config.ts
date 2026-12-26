import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// `npm run dev` needs a running `lookbook serve`. Set LOOKBOOK_URL if it isn't on the default port.
const server = process.env.LOOKBOOK_URL ?? 'http://127.0.0.1:8765';
const proxy = Object.fromEntries(
  ['/api', '/photos', '/cutouts', '/theme.js'].map((path) => [path, { target: server, changeOrigin: false }]),
);

// The build is committed as part of the Python package, so installing Lookbook doesn't need Node.js. The file names
// have no hash, to keep the diffs small.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // class-variance-authority imports clsx, and cn has the same function.
  resolve: { alias: { clsx: 'cn' } },
  server: { proxy },
  build: {
    outDir: '../src/lookbook/web',
    emptyOutDir: false,
    modulePreload: false,
    assetsInlineLimit: 0,
    license: { fileName: 'assets/licenses.md' },
    rolldownOptions: {
      output: {
        entryFileNames: 'assets/page.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/page[extname]',
      },
    },
  },
});

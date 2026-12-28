import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// `npm run dev` needs a running `lookbook serve`. Set LOOKBOOK_URL if it isn't on the default port.
const server = process.env.LOOKBOOK_URL ?? 'http://127.0.0.1:8765';
const proxy = Object.fromEntries(
  ['/api', '/photos', '/cutouts', '/theme.js'].map((path) => [path, { target: server, changeOrigin: false }]),
);

// The build is committed as part of the Python package, so installing Lookbook doesn't need Node.js. The file names
// have a hash of the content, so browsers keep the files until they change. React and the other libraries are in a file
// of their own, because they change less often than the page.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // class-variance-authority imports clsx, and cn has the same function.
  resolve: { alias: { clsx: 'cn' } },
  server: { proxy },
  build: {
    outDir: '../src/lookbook/web',
    emptyOutDir: true,
    modulePreload: { polyfill: false },
    assetsInlineLimit: 0,
    license: { fileName: 'assets/licenses.md' },
    rolldownOptions: {
      output: {
        entryFileNames: 'assets/page-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/page-[hash][extname]',
        codeSplitting: { groups: [{ name: 'libraries', test: /node_modules/ }] },
      },
    },
  },
});

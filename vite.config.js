import { defineConfig } from 'vite';

// Vite configuration for the horror FPS game.
// - `base: './'` keeps asset paths relative so the production build works when
//   served from a sub-directory (e.g. GitHub Pages / preview deployments).
// - The `three` dependency is pre-bundled and isolated in its own chunk so the
//   browser can cache the (large) engine separately from game code.
export default defineConfig({
  base: './',
  server: {
    host: true,
    port: 5173,
    // Allow access through tunnels/proxies (e.g. trycloudflare) when sharing a
    // local dev/preview link for playtesting.
    allowedHosts: true,
  },
  preview: {
    host: true,
    port: 4173,
    allowedHosts: true,
  },
  build: {
    target: 'es2020',
    sourcemap: true,
    rollupOptions: {
      output: {
        // Isolate the (large) Three.js engine in its own cacheable chunk.
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
          return undefined;
        },
      },
    },
  },
});

import { defineConfig } from 'vite';

export default defineConfig({
  // No hot reload: a page reload mid-climb would throw the player off the tower. Refresh by hand.
  server: { host: true, port: 4320, hmr: false, proxy: { '/ws': { target: 'ws://localhost:4321', ws: true } } },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
  optimizeDeps: { include: ['three', '@dimforge/rapier3d-compat'] },
});

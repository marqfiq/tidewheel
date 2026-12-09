import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@tidewheel/engine': path.resolve(__dirname, './packages/engine/src/index.ts'),
    },
  },
  server: { port: 5174, strictPort: true },
  build: { chunkSizeWarningLimit: 1500 },
});

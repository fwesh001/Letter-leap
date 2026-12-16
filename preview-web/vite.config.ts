import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const proxy = {
  '/socket.io': { target: 'http://127.0.0.1:3000', ws: true },
  '/preview-socket.io': { target: 'http://127.0.0.1:3001', ws: true },
};

export default defineConfig({
  server: { host: '127.0.0.1', port: 5173, strictPort: true, proxy, fs: { allow: [fileURLToPath(new URL('.', import.meta.url)), fileURLToPath(new URL('../frontend/data/words.txt', import.meta.url))] } },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true, proxy },
});

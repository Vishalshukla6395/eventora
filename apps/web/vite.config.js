import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { readFileSync, existsSync } from 'node:fs';
import { parseEnv } from 'node:util';
const apiEnvPath = new URL('../api/.env', import.meta.url);
// Read the local port without importing development NODE_ENV into production builds.
const apiEnv = existsSync(apiEnvPath) ? parseEnv(readFileSync(apiEnvPath, 'utf8')) : {};
const webUrl = new URL(process.env.WEB_URL || apiEnv.WEB_URL || 'http://127.0.0.1:5173');
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: Number(webUrl.port) || (webUrl.protocol === 'https:' ? 443 : 80),
    strictPort: true,
    proxy: { '/api': process.env.API_PROXY_TARGET || 'http://127.0.0.1:4100' },
  },
  build: { chunkSizeWarningLimit: 700 },
});

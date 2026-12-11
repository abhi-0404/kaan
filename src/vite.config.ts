import { defineConfig } from 'vitest/config';
import { loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { handleExplain } from './server/explain-core';

// Serves /api/explain locally (same code as the Vercel function). The key is read here only,
// from .env.local in this folder or the workspace root, and never reaches the browser bundle.
function explainApi(mode: string): Plugin {
  const env = { ...loadEnv(mode, resolve(__dirname, '..'), ''), ...loadEnv(mode, __dirname, '') };
  const apiEnv = { apiKey: env.FEATHERLESS_API_KEY || undefined, model: env.FEATHERLESS_MODEL || undefined };
  type Req = { method?: string; on(ev: string, cb: (chunk?: unknown) => void): void; destroy(): void };
  type Res = { statusCode: number; setHeader(k: string, v: string): void; end(s: string): void };
  const mw = (req: Req, res: Res, next: () => void) => {
    if (req.method !== 'POST') return next();
    let raw = '';
    req.on('data', (c) => {
      raw += String(c);
      if (raw.length > 8000) req.destroy();
    });
    req.on('end', async () => {
      let body: unknown = null;
      try { body = JSON.parse(raw); } catch { /* handled as bad request */ }
      const { status, json } = await handleExplain(body, apiEnv);
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(json));
    });
  };
  return {
    name: 'kaan-explain-api',
    configureServer(server) { server.middlewares.use('/api/explain', mw as never); },
    configurePreviewServer(server) { server.middlewares.use('/api/explain', mw as never); },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), explainApi(mode)],
  server: { host: true, port: 5173 },
  build: { target: 'es2022' },
  test: { environment: 'node', include: ['src/**/*.test.ts', 'server/**/*.test.ts'] },
}));

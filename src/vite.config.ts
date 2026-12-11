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
  type Req = { method?: string; socket?: { remoteAddress?: string }; on(ev: string, cb: (chunk?: unknown) => void): void };
  type Res = { statusCode: number; setHeader(k: string, v: string): void; end(s: string): void };
  const send = (res: Res, status: number, json: unknown) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(json));
  };
  const mw = (req: Req, res: Res) => {
    if (req.method !== 'POST') return send(res, 405, { error: 'method not allowed' });
    const chunks: Uint8Array[] = [];
    let size = 0;
    let tooBig = false;
    req.on('data', (c) => {
      if (tooBig) return;
      const u = c as Uint8Array;
      size += u.length;
      if (size > 8000) { tooBig = true; send(res, 413, { error: 'too large' }); return; }
      chunks.push(u);
    });
    req.on('end', async () => {
      if (tooBig) return;
      const all = new Uint8Array(size);
      let o = 0;
      for (const c of chunks) { all.set(c, o); o += c.length; }
      let body: unknown = null;
      try { body = JSON.parse(new TextDecoder().decode(all)); } catch { /* handled as bad request */ }
      const { status, json } = await handleExplain(body, apiEnv, req.socket?.remoteAddress ?? 'local');
      send(res, status, json);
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
  // localhost only by default; pass --host to reach it from a phone (needs HTTPS for the mic)
  server: { port: 5173 },
  build: { target: 'es2022' },
  test: { environment: 'node', include: ['src/**/*.test.ts', 'server/**/*.test.ts'] },
}));

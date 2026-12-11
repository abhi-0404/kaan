// Vercel serverless function: POST /api/explain. Key stays server-side (FEATHERLESS_API_KEY).
import { handleExplain } from '../server/explain-core';

declare const process: { env: Record<string, string | undefined> };

const MAX_BODY = 8_000;

export async function POST(request: Request): Promise<Response> {
  const text = await request.text();
  if (text.length > MAX_BODY) return Response.json({ error: 'too large' }, { status: 413 });
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: 'bad json' }, { status: 400 });
  }
  const { status, json } = await handleExplain(body, {
    apiKey: process.env.FEATHERLESS_API_KEY,
    model: process.env.FEATHERLESS_MODEL,
  });
  return Response.json(json, { status });
}

// Vercel serverless function: POST /api/explain. Key stays server-side (FEATHERLESS_API_KEY).
import { handleExplain } from '../server/explain-core.js';

declare const process: { env: Record<string, string | undefined> };

const MAX_BODY = 8_000;

// Vercel: allow time for the LLM (server-side timeout is 20 s)
export const config = { maxDuration: 30 };

export async function POST(request: Request): Promise<Response> {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > MAX_BODY) return Response.json({ error: 'too large' }, { status: 413 });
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
  }, (request.headers.get('x-forwarded-for') ?? 'anon').split(',')[0].trim());
  return Response.json(json, { status });
}

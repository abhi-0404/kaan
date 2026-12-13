// /api/explain logic, shared by the Vercel function (api/explain.ts) and the Vite dev middleware.
// The numbers and the rule-based cause are decided before the LLM is called; the LLM only words them.
import {
  cacheKey, classify, disclaimer, LANG_NAMES, parseRequest, templateExplain,
  type ExplainRequest, type Explanation,
} from '../src/lib/diagnose.js';

export interface ExplainEnv {
  client?: string;
  apiKey?: string;
  model?: string;
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

const DEFAULT_MODEL = 'Qwen/Qwen2.5-7B-Instruct';
const DEFAULT_BASE = 'https://api.featherless.ai/v1';
const cache = new Map<string, Explanation>();
const CACHE_MAX = 500;

function buildPrompt(r: ExplainRequest): { system: string; user: string } {
  const c = classify(r);
  const system =
    'You explain machine sound checks to small workshop owners in India. ' +
    'You are given measured numbers and the most likely cause, which was already decided by signal processing. ' +
    'Do not change the cause and do not invent numbers. Write plainly, for a non-engineer. ' +
    'Reply with JSON only: {"title": string (max 6 words), "detail": string (max 45 words, mention the key number), ' +
    '"nextStep": string (max 30 words, one concrete action)}.';
  const user = JSON.stringify({
    language: LANG_NAMES[r.lang],
    machine: r.machineType,
    verdict: r.verdict,
    scoreVsOwnNoiseFloor: +r.ratio.toFixed(2),
    rhythmicWobble: { hz: +r.modPeakHz.toFixed(1), riseDb: +r.modDb.toFixed(1) },
    changedPitchBands: r.topBands.slice(0, 5),
    likelyCause: c.cause,
    instruction: `Write all text fields in ${LANG_NAMES[r.lang]}.`,
  });
  return { system, user };
}

function parseLlm(text: string): { title: string; detail: string; nextStep: string } | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const o = JSON.parse(m[0]) as Record<string, unknown>;
    const ok = (v: unknown, max: number) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
    if (!ok(o.title, 120) || !ok(o.detail, 600) || !ok(o.nextStep, 400)) return null;
    return { title: (o.title as string).trim(), detail: (o.detail as string).trim(), nextStep: (o.nextStep as string).trim() };
  } catch {
    return null;
  }
}

export async function explain(r: ExplainRequest, env: ExplainEnv): Promise<Explanation> {
  const key = cacheKey(r);
  const hit = cache.get(key);
  if (hit) return hit;
  const fallback = templateExplain(r);
  // Healthy needs no model call; without a key the template is the answer.
  if (r.verdict === 'healthy' || !env.apiKey) return remember(key, fallback);
  // only real model calls count against the limit (cache hits, healthy and template answers are free)
  if (rateLimited(env.client ?? 'local')) return fallback;
  const f = env.fetchImpl ?? fetch;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), env.timeoutMs ?? 20000);
  try {
    const { system, user } = buildPrompt(r);
    const res = await f(`${env.baseUrl ?? DEFAULT_BASE}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.apiKey}` },
      body: JSON.stringify({
        model: env.model || DEFAULT_MODEL,
        temperature: 0.2,
        max_tokens: 900, // Odia and Hindi take several tokens per character; fields are short
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) return fallback; // not cached: a later call may succeed
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const parsed = parseLlm(data.choices?.[0]?.message?.content ?? '');
    if (!parsed) return fallback;
    return remember(key, {
      ...fallback,
      ...parsed,
      disclaimer: disclaimer(r.lang),
      source: 'llm',
    });
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

function remember(key: string, e: Explanation): Explanation {
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(key, e);
  return e;
}

// Simple per-client limit (per server instance) so nobody can burn the LLM credits.
const RATE_MAX = 60;
const RATE_WINDOW_MS = 60_000;
const hits = new Map<string, number[]>();

export function rateLimited(client: string, now = Date.now()): boolean {
  const recent = (hits.get(client) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  hits.set(client, recent);
  if (hits.size > 5000) hits.delete(hits.keys().next().value as string);
  return recent.length > RATE_MAX;
}

/** HTTP wrapper: JSON in, JSON out, never leaks the key or upstream errors. */
export async function handleExplain(body: unknown, env: ExplainEnv, client = 'local'): Promise<{ status: number; json: unknown }> {
  const r = parseRequest(body);
  if (!r) return { status: 400, json: { error: 'bad request' } };
  return { status: 200, json: await explain(r, { ...env, client }) };
}

export function _clearCacheForTests(): void {
  cache.clear();
  hits.clear();
}

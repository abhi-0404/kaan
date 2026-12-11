import { cacheKey, templateExplain, type ExplainRequest, type Explanation } from './diagnose';
import { cacheExplanation, getCachedExplanation } from './store';

/** Server first (LLM or template), then the on-device template if offline. Never throws. */
export async function getExplanation(req: ExplainRequest): Promise<Explanation> {
  const key = cacheKey(req);
  const cached = await getCachedExplanation(key).catch(() => undefined);
  if (cached) return cached;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch('/api/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(String(res.status));
    const e = (await res.json()) as Explanation;
    if (e.source === 'llm') await cacheExplanation(key, e).catch(() => undefined);
    return e;
  } catch {
    return templateExplain(req);
  } finally {
    clearTimeout(timer);
  }
}

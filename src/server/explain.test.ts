import { beforeEach, describe, expect, it, vi } from 'vitest';
import { _clearCacheForTests, explain, handleExplain, rateLimited } from './explain-core';
import { classify, parseRequest, templateExplain, type ExplainRequest } from '../src/lib/diagnose';

const base: ExplainRequest = {
  lang: 'en', machineType: 'desk fan', verdict: 'check', ratio: 3.2, spectral: 1.1,
  modDb: 11.4, modPeakHz: 18.6, topBands: [{ hz: 1800, z: 2.1, deltaDb: 3 }],
};

function okFetch(content: string) {
  return vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 }));
}

beforeEach(() => _clearCacheForTests());

describe('diagnose', () => {
  it('wobble at rotation rate is imbalance', () => {
    expect(classify(base).cause).toBe('imbalance');
  });
  it('new high-pitched bands are friction', () => {
    const r = { ...base, modDb: 1, topBands: [3200, 4500, 6000].map((hz) => ({ hz, z: 3, deltaDb: 4 })) };
    expect(classify(r).cause).toBe('friction');
  });
  it('healthy stays healthy', () => {
    expect(classify({ ...base, verdict: 'healthy' }).cause).toBe('healthy');
  });
  it('templates exist in all three languages and fill numbers', () => {
    for (const lang of ['en', 'hi', 'or'] as const) {
      const t = templateExplain({ ...base, lang });
      expect(t.detail).toContain('18.6');
      expect(t.detail).not.toContain('{');
      expect(t.disclaimer.length).toBeGreaterThan(5);
    }
  });
  it('rejects malformed requests', () => {
    expect(parseRequest(null)).toBeNull();
    expect(parseRequest({ ...base, lang: 'fr' })).toBeNull();
    expect(parseRequest({ ...base, ratio: 'x' })).toBeNull();
    expect(parseRequest({ ...base, topBands: new Array(11).fill(base.topBands[0]) })).toBeNull();
    expect(parseRequest({ ...base, machineType: '<script>alert(1)</script>' })?.machineType).toBe('scriptalert1script');
  });
});

describe('explain', () => {
  it('uses the template without a key', async () => {
    const r = await explain(base, {});
    expect(r.source).toBe('template');
    expect(r.cause).toBe('imbalance');
  });
  it('uses the LLM text but keeps the rule-based cause', async () => {
    const f = okFetch('```json\n{"title":"Blade imbalance","detail":"Wobble at 18.6 Hz rose 11 dB.","nextStep":"Clean the blades."}\n```');
    const r = await explain(base, { apiKey: 'k', fetchImpl: f as unknown as typeof fetch });
    expect(r.source).toBe('llm');
    expect(r.title).toBe('Blade imbalance');
    expect(r.cause).toBe('imbalance');
    const body = JSON.parse((f.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(body.temperature).toBe(0.2);
  });
  it('falls back to the template on junk, errors and timeouts', async () => {
    expect((await explain(base, { apiKey: 'k', fetchImpl: okFetch('sorry') as unknown as typeof fetch })).source).toBe('template');
    const err = vi.fn(async () => new Response('nope', { status: 500 }));
    expect((await explain({ ...base, ratio: 3.3 }, { apiKey: 'k', fetchImpl: err as unknown as typeof fetch })).source).toBe('template');
    const hang = vi.fn((_u: string, init: { signal: AbortSignal }) => new Promise<Response>((_, rej) => {
      init.signal.addEventListener('abort', () => rej(new Error('aborted')));
    }));
    const r = await explain({ ...base, ratio: 3.4 }, { apiKey: 'k', timeoutMs: 20, fetchImpl: hang as unknown as typeof fetch });
    expect(r.source).toBe('template');
  });
  it('caches successful answers', async () => {
    const f = okFetch('{"title":"t","detail":"d","nextStep":"n"}');
    await explain(base, { apiKey: 'k', fetchImpl: f as unknown as typeof fetch });
    await explain(base, { apiKey: 'k', fetchImpl: f as unknown as typeof fetch });
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('never calls the model for a healthy verdict', async () => {
    const f = okFetch('{}');
    await explain({ ...base, verdict: 'healthy' }, { apiKey: 'k', fetchImpl: f as unknown as typeof fetch });
    expect(f).not.toHaveBeenCalled();
  });
  it('rate limits one client after 60 model calls a minute', () => {
    for (let i = 0; i < 60; i++) expect(rateLimited('ip1', 1000 + i)).toBe(false);
    expect(rateLimited('ip1', 2000)).toBe(true);
    expect(rateLimited('ip2', 2000)).toBe(false);
    expect(rateLimited('ip1', 1000 + 61_000 + 1000)).toBe(false);
  });
  it('handleExplain returns 400 on bad input', async () => {
    expect((await handleExplain({ nope: 1 }, {})).status).toBe(400);
  });
});

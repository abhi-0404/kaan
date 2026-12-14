import { describe, expect, it } from 'vitest';
import { STRINGS, tr, isLang } from './i18n';

const LONG_DASHES = new RegExp(`[${String.fromCharCode(0x2013)}${String.fromCharCode(0x2014)}]`);

describe('i18n dictionary', () => {
  const keys = Object.keys(STRINGS.en);

  it('has every key in Hindi and Odia, and nothing extra', () => {
    expect(Object.keys(STRINGS.hi).sort()).toEqual([...keys].sort());
    expect(Object.keys(STRINGS.or).sort()).toEqual([...keys].sort());
  });

  it('keeps the same placeholders in every language', () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
    for (const k of keys) {
      const want = ph(STRINGS.en[k as keyof typeof STRINGS.en]);
      expect(ph(STRINGS.hi[k as keyof typeof STRINGS.hi]), `hi ${k}`).toBe(want);
      expect(ph(STRINGS.or[k as keyof typeof STRINGS.or]), `or ${k}`).toBe(want);
    }
  });

  it('has no empty text and no long dashes', () => {
    for (const lang of ['en', 'hi', 'or'] as const) {
      for (const [k, v] of Object.entries(STRINGS[lang])) {
        expect(v.trim().length, `${lang} ${k}`).toBeGreaterThan(0);
        expect(LONG_DASHES.test(v), `${lang} ${k}`).toBe(false);
      }
    }
  });

  it('fills placeholders and falls back to the key for unknown text', () => {
    expect(tr('en', 'rec.left', { s: 7 })).toBe('7 s left');
    expect(tr('hi', 'summary.check', { n: 2 })).toContain('2');
    expect(tr('en', 'check.btn')).toContain('{s}');
    expect(tr('en', 'nope' as never)).toBe('nope');
  });

  it('knows its languages', () => {
    expect(isLang('or')).toBe(true);
    expect(isLang('fr')).toBe(false);
  });
});

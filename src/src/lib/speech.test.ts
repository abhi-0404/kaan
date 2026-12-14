import { describe, expect, it } from 'vitest';
import { pickVoice, sentences, utteranceLang } from './speech';

const v = (lang: string) => ({ lang, name: lang });

describe('voice choice', () => {
  const voices = [v('en-US'), v('en-IN'), v('hi-IN'), v('de-DE')];

  it('prefers hi-IN for Hindi', () => expect(pickVoice(voices, 'hi')?.lang).toBe('hi-IN'));
  it('prefers en-IN for English, else any English', () => {
    expect(pickVoice(voices, 'en')?.lang).toBe('en-IN');
    expect(pickVoice([v('en-GB')], 'en')?.lang).toBe('en-GB');
  });
  it('uses or-IN for Odia when present, else falls back to hi-IN', () => {
    expect(pickVoice([...voices, v('or-IN')], 'or')?.lang).toBe('or-IN');
    expect(pickVoice(voices, 'or')?.lang).toBe('hi-IN');
  });
  it('returns null when nothing fits, and accepts underscore tags', () => {
    expect(pickVoice([v('de-DE')], 'hi')).toBeNull();
    expect(pickVoice([v('hi_IN')], 'hi')?.lang).toBe('hi_IN');
  });
  it('chooses the utterance language', () => {
    expect(utteranceLang(null, 'or')).toBe('hi-IN');
    expect(utteranceLang(null, 'en')).toBe('en-IN');
    expect(utteranceLang(v('hi-IN'), 'or')).toBe('hi-IN');
  });
  it('splits text into sentences, including the Devanagari danda', () => {
    expect(sentences('Watch. Next step: clean it!  Done')).toEqual(['Watch.', 'Next step: clean it!', 'Done']);
    expect(sentences('\u0920\u0940\u0915 \u0939\u0948\u0964 \u0905\u0917\u0932\u093e')).toHaveLength(2);
    expect(sentences('A beat at 19.9 Hz. Clean it.')).toEqual(['A beat at 19.9 Hz.', 'Clean it.']);
    expect(sentences('   ')).toEqual([]);
  });
});

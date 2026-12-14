// Read the verdict aloud with the browser's own speech engine (no network, no key).
import type { Lang } from './diagnose';

export interface VoiceLike { lang: string; name?: string }

/** Ordered language tags to try for each UI language. Odia falls back to Hindi (shared region, closest voice). */
export const VOICE_PREFS: Record<Lang, string[]> = {
  hi: ['hi-IN', 'hi'],
  or: ['or-IN', 'or', 'hi-IN', 'hi'],
  en: ['en-IN', 'en'],
};

const norm = (s: string) => s.replace('_', '-').toLowerCase();

/** Picks the best installed voice for a language, or null when none matches. */
export function pickVoice<V extends VoiceLike>(voices: readonly V[], lang: Lang): V | null {
  for (const pref of VOICE_PREFS[lang]) {
    const p = norm(pref);
    const exact = voices.find((v) => norm(v.lang) === p);
    if (exact) return exact;
    if (!p.includes('-')) {
      const loose = voices.find((v) => norm(v.lang).startsWith(`${p}-`) || norm(v.lang) === p);
      if (loose) return loose;
    }
  }
  return null;
}

/** The tag to put on the utterance: the picked voice's own tag, else the first preference. */
export function utteranceLang(voice: VoiceLike | null, lang: Lang): string {
  if (voice) return voice.lang;
  return lang === 'or' ? 'hi-IN' : VOICE_PREFS[lang][0];
}

export function speechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function stopSpeaking(): void {
  if (speechAvailable()) window.speechSynthesis.cancel();
}

// Chrome loads its voice list asynchronously: ask for it early so the first tap already has voices.
if (speechAvailable()) {
  try { window.speechSynthesis.getVoices(); } catch { /* ignore */ }
}

// Utterances are kept referenced while queued: Chrome can garbage-collect them and never fire onend.
let queued: SpeechSynthesisUtterance[] = [];

/** Splits text into sentences: Chrome cuts off a single long utterance after about 15 s. */
export function sentences(text: string): string[] {
  // no lookbehind: older iOS Safari cannot parse it, which would stop the whole app loading
  return text.replace(/([.!?\u0964])\s+/g, '$1\n').split('\n').map((s) => s.trim()).filter(Boolean);
}

/** Speaks the text; calls onEnd when it finishes or fails. Returns false if speech is unavailable. */
export function speak(text: string, lang: Lang, onEnd?: () => void): boolean {
  if (!speechAvailable()) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const voice = pickVoice(synth.getVoices(), lang);
  const parts = sentences(text);
  if (parts.length === 0) return false;
  let done = false;
  const mine: SpeechSynthesisUtterance[] = [];
  const finish = () => { if (!done) { done = true; if (queued === mine) queued = []; onEnd?.(); } };
  for (const [i, p] of parts.entries()) {
    const u = new SpeechSynthesisUtterance(p);
    if (voice) u.voice = voice as SpeechSynthesisVoice;
    u.lang = utteranceLang(voice, lang);
    u.rate = 0.95;
    if (i === parts.length - 1) u.onend = finish;
    u.onerror = finish;
    mine.push(u);
  }
  queued = mine;
  for (const u of mine) synth.speak(u);
  return true;
}

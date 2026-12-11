// Deterministic diagnosis from the numbers. Used by the server as the LLM's hint and fallback,
// and by the client when offline. The numbers decide; text only explains them.

export type Lang = 'en' | 'hi' | 'or';
export type Cause = 'healthy' | 'imbalance' | 'friction' | 'looseness' | 'speed_load' | 'unknown';
export type VerdictCode = 'healthy' | 'watch' | 'check';

export interface ExplainRequest {
  lang: Lang;
  machineType: string;
  verdict: VerdictCode;
  ratio: number;
  spectral: number;
  modDb: number;
  modPeakHz: number;
  topBands: { hz: number; z: number; deltaDb: number }[];
}

export interface Explanation {
  cause: Cause;
  title: string;
  detail: string;
  nextStep: string;
  confidence: 'low' | 'medium' | 'high';
  disclaimer: string;
  source: 'llm' | 'template';
  lang: Lang;
}

export const LANGS: Lang[] = ['en', 'hi', 'or'];
export const LANG_NAMES: Record<Lang, string> = { en: 'English', hi: 'हिन्दी', or: 'ଓଡ଼ିଆ' };

export function classify(r: ExplainRequest): { cause: Cause; hz: number; db: number; confidence: Explanation['confidence'] } {
  if (r.verdict === 'healthy') return { cause: 'healthy', hz: 0, db: 0, confidence: 'high' };
  const rising = r.topBands.filter((b) => b.deltaDb > 0);
  const lead = rising[0] ?? r.topBands[0] ?? { hz: 0, z: 0, deltaDb: 0 };
  const conf: Explanation['confidence'] = r.ratio >= 3 ? 'high' : r.ratio >= 2 ? 'medium' : 'low';
  if (r.modDb >= 10 && r.modPeakHz >= 3 && r.modPeakHz <= 40) { // 10 = MOD_NOTE_DB
    return { cause: 'imbalance', hz: +r.modPeakHz.toFixed(1), db: Math.round(r.modDb), confidence: conf };
  }
  const high = rising.filter((b) => b.hz >= 3000).length;
  const low = r.topBands.filter((b) => b.hz < 600).length;
  if (high >= 3) return { cause: 'friction', hz: lead.hz, db: Math.round(lead.deltaDb), confidence: conf };
  if (low >= 3) return { cause: 'looseness', hz: r.topBands[0]?.hz ?? 0, db: 0, confidence: conf };
  if (r.spectral >= 1.5) return { cause: 'speed_load', hz: 0, db: 0, confidence: conf === 'high' ? 'medium' : conf };
  return { cause: 'unknown', hz: lead.hz, db: 0, confidence: 'low' };
}

type T = { title: string; detail: string; next: string };

// Hindi and Odia drafted for the demo; a native speaker should proofread before submission.
const TEXT: Record<Lang, Record<Cause, T> & { disclaimer: string }> = {
  en: {
    disclaimer: 'Not a certified diagnosis. Kaan compares sound only.',
    healthy: { title: 'Sounds healthy', detail: 'The sound matches its healthy recording.', next: 'No action needed. Check again next week.' },
    imbalance: {
      title: 'Likely imbalance',
      detail: 'A rhythmic wobble at {hz} Hz is about {db} dB stronger than when it was healthy. This usually means imbalance: a bent or dirty blade, something stuck to a blade, or a loose mounting.',
      next: 'Switch off. Clean and inspect the blades or rotor, tighten the mounting bolts, then check again.',
    },
    friction: {
      title: 'Likely rubbing or bearing wear',
      detail: 'There is a new high-pitched sound around {hz} Hz. This usually means rubbing, or a dry or worn bearing.',
      next: 'Switch off. Look for anything touching the moving parts, and oil or inspect the bearing.',
    },
    looseness: {
      title: 'Likely looseness',
      detail: 'The low hum around {hz} Hz has changed. This often means a loose part, a worn belt or a mounting problem.',
      next: 'Check belts, mounting bolts and covers for looseness.',
    },
    speed_load: {
      title: 'Running differently',
      detail: 'The overall sound has changed across many pitches. The machine may be on a different speed or load, or air flow may be blocked.',
      next: 'Confirm the usual setting and load, clear any blockage, then check again.',
    },
    unknown: {
      title: 'Sound has changed',
      detail: 'The sound differs from its healthy recording, but the pattern is not a clear match.',
      next: 'Inspect the machine and record again. If the score stays high, call a mechanic.',
    },
  },
  hi: {
    disclaimer: 'यह प्रमाणित निदान नहीं है। Kaan केवल आवाज़ की तुलना करता है।',
    healthy: { title: 'आवाज़ ठीक है', detail: 'आवाज़ स्वस्थ रिकॉर्डिंग जैसी है।', next: 'कुछ करने की ज़रूरत नहीं। अगले हफ़्ते फिर जाँचें।' },
    imbalance: {
      title: 'संभवतः असंतुलन',
      detail: '{hz} Hz पर लयबद्ध कंपन, स्वस्थ समय से लगभग {db} dB ज़्यादा है। आमतौर पर इसका मतलब असंतुलन है: मुड़ी या गंदी पंखुड़ी, पंखुड़ी पर कुछ चिपका होना, या ढीला माउंट।',
      next: 'मशीन बंद करें। पंखुड़ियाँ या रोटर साफ़ करके देखें, माउंट के बोल्ट कसें, फिर दोबारा जाँचें।',
    },
    friction: {
      title: 'संभवतः रगड़ या बेयरिंग घिसाव',
      detail: '{hz} Hz के आसपास नई तीखी आवाज़ है। आमतौर पर इसका मतलब रगड़, या सूखा या घिसा बेयरिंग है।',
      next: 'मशीन बंद करें। देखें कि कोई चीज़ घूमते हिस्सों को छू तो नहीं रही, और बेयरिंग में तेल डालें या जाँचें।',
    },
    looseness: {
      title: 'संभवतः ढीलापन',
      detail: '{hz} Hz के आसपास की धीमी गूँज बदल गई है। अक्सर इसका मतलब कोई ढीला पुर्ज़ा, घिसा बेल्ट या माउंटिंग की समस्या है।',
      next: 'बेल्ट, माउंट के बोल्ट और कवर ढीले तो नहीं, जाँचें।',
    },
    speed_load: {
      title: 'मशीन अलग तरह से चल रही है',
      detail: 'कई सुरों में पूरी आवाज़ बदल गई है। मशीन अलग गति या लोड पर चल रही हो सकती है, या हवा का रास्ता रुका हो सकता है।',
      next: 'देखें कि मशीन सामान्य सेटिंग और लोड पर है, रुकावट हटाएँ, फिर दोबारा जाँचें।',
    },
    unknown: {
      title: 'आवाज़ बदली है',
      detail: 'आवाज़ स्वस्थ रिकॉर्डिंग से अलग है, पर पैटर्न साफ़ नहीं है।',
      next: 'मशीन जाँचें और फिर रिकॉर्ड करें। स्कोर ऊँचा रहे तो मिस्त्री को बुलाएँ।',
    },
  },
  or: {
    disclaimer: 'ଏହା ପ୍ରମାଣିତ ନିଦାନ ନୁହେଁ। Kaan କେବଳ ଶବ୍ଦ ତୁଳନା କରେ।',
    healthy: { title: 'ଶବ୍ଦ ଠିକ୍ ଅଛି', detail: 'ଶବ୍ଦ ସୁସ୍ଥ ରେକର୍ଡିଂ ପରି ଅଛି।', next: 'କିଛି କରିବା ଦରକାର ନାହିଁ। ଆସନ୍ତା ସପ୍ତାହରେ ପୁଣି ଯାଞ୍ଚ କରନ୍ତୁ।' },
    imbalance: {
      title: 'ସମ୍ଭବତଃ ଅସନ୍ତୁଳନ',
      detail: '{hz} Hz ରେ ତାଳବଦ୍ଧ କମ୍ପନ, ସୁସ୍ଥ ସମୟଠାରୁ ପ୍ରାୟ {db} dB ଅଧିକ। ସାଧାରଣତଃ ଏହାର ଅର୍ଥ ଅସନ୍ତୁଳନ: ବଙ୍କା ବା ମଇଳା ପଙ୍ଖା, ପଙ୍ଖାରେ କିଛି ଲାଗିଥିବା, ବା ଢିଲା ମାଉଣ୍ଟ।',
      next: 'ମେସିନ୍ ବନ୍ଦ କରନ୍ତୁ। ପଙ୍ଖା ବା ରୋଟର ସଫା କରି ଦେଖନ୍ତୁ, ମାଉଣ୍ଟ ବୋଲ୍ଟ କଷନ୍ତୁ, ତା\'ପରେ ପୁଣି ଯାଞ୍ଚ କରନ୍ତୁ।',
    },
    friction: {
      title: 'ସମ୍ଭବତଃ ଘଷିହେବା ବା ବେୟାରିଂ କ୍ଷୟ',
      detail: '{hz} Hz ପାଖରେ ନୂଆ ତୀକ୍ଷ୍ଣ ଶବ୍ଦ ଅଛି। ସାଧାରଣତଃ ଏହାର ଅର୍ଥ ଘଷିହେବା, ବା ଶୁଖିଲା ବା କ୍ଷୟ ହୋଇଥିବା ବେୟାରିଂ।',
      next: 'ମେସିନ୍ ବନ୍ଦ କରନ୍ତୁ। କିଛି ଘୂରୁଥିବା ଅଂଶକୁ ଛୁଉଁଛି କି ଦେଖନ୍ତୁ, ଏବଂ ବେୟାରିଂରେ ତେଲ ଦିଅନ୍ତୁ ବା ଯାଞ୍ଚ କରନ୍ତୁ।',
    },
    looseness: {
      title: 'ସମ୍ଭବତଃ ଢିଲା ଅଂଶ',
      detail: '{hz} Hz ପାଖର ମୋଟା ଗୁଞ୍ଜନ ବଦଳିଛି। ଏହା ପ୍ରାୟତଃ ଢିଲା ଅଂଶ, କ୍ଷୟ ହୋଇଥିବା ବେଲ୍ଟ ବା ମାଉଣ୍ଟିଂ ସମସ୍ୟା ସୂଚାଏ।',
      next: 'ବେଲ୍ଟ, ମାଉଣ୍ଟ ବୋଲ୍ଟ ଓ କଭର ଢିଲା ଅଛି କି ଯାଞ୍ଚ କରନ୍ତୁ।',
    },
    speed_load: {
      title: 'ମେସିନ୍ ଅଲଗା ଭାବେ ଚାଲୁଛି',
      detail: 'ଅନେକ ସ୍ୱରରେ ସମୁଦାୟ ଶବ୍ଦ ବଦଳିଛି। ମେସିନ୍ ଅଲଗା ବେଗ ବା ଭାରରେ ଚାଲୁଥାଇପାରେ, ବା ପବନ ବାଟ ଅଟକି ଯାଇଥାଇପାରେ।',
      next: 'ମେସିନ୍ ସାଧାରଣ ସେଟିଂ ଓ ଭାରରେ ଅଛି କି ଦେଖନ୍ତୁ, ଅଟକ ହଟାନ୍ତୁ, ତା\'ପରେ ପୁଣି ଯାଞ୍ଚ କରନ୍ତୁ।',
    },
    unknown: {
      title: 'ଶବ୍ଦ ବଦଳିଛି',
      detail: 'ଶବ୍ଦ ସୁସ୍ଥ ରେକର୍ଡିଂଠାରୁ ଅଲଗା, କିନ୍ତୁ ଢାଞ୍ଚା ସ୍ପଷ୍ଟ ନୁହେଁ।',
      next: 'ମେସିନ୍ ଯାଞ୍ଚ କରି ପୁଣି ରେକର୍ଡ କରନ୍ତୁ। ସ୍କୋର ଉଚ୍ଚ ରହିଲେ ମିସ୍ତ୍ରୀଙ୍କୁ ଡାକନ୍ତୁ।',
    },
  },
};

export function disclaimer(lang: Lang): string {
  return TEXT[lang].disclaimer;
}

export function templateExplain(r: ExplainRequest): Explanation {
  const c = classify(r);
  const t = TEXT[r.lang][c.cause];
  const fill = (s: string) => s.replace('{hz}', String(c.hz)).replace('{db}', String(c.db));
  return {
    cause: c.cause,
    title: t.title,
    detail: fill(t.detail),
    nextStep: t.next,
    confidence: c.confidence,
    disclaimer: TEXT[r.lang].disclaimer,
    source: 'template',
    lang: r.lang,
  };
}

/** Stable cache key: the same numbers in the same language give the same answer. */
export function cacheKey(r: ExplainRequest): string {
  const bands = r.topBands.map((b) => `${b.hz}:${b.z.toFixed(1)}:${b.deltaDb.toFixed(0)}`).join(',');
  return [r.lang, r.machineType.trim().toLowerCase(), r.verdict, r.ratio.toFixed(1), r.modDb.toFixed(0), r.modPeakHz.toFixed(0), bands].join('|');
}

/** Rejects anything that is not a well-formed request, so the server never forwards junk. */
export function parseRequest(body: unknown): ExplainRequest | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const lang = b.lang;
  const verdict = b.verdict;
  if (lang !== 'en' && lang !== 'hi' && lang !== 'or') return null;
  if (verdict !== 'healthy' && verdict !== 'watch' && verdict !== 'check') return null;
  const ratio = num(b.ratio), spectral = num(b.spectral), modDb = num(b.modDb), modPeakHz = num(b.modPeakHz);
  if (ratio === null || spectral === null || modDb === null || modPeakHz === null) return null;
  if (!Array.isArray(b.topBands) || b.topBands.length > 10) return null;
  const topBands = [];
  for (const t of b.topBands) {
    const o = t as Record<string, unknown>;
    const hz = num(o?.hz), z = num(o?.z), d = num(o?.deltaDb);
    if (hz === null || z === null || d === null) return null;
    topBands.push({ hz, z, deltaDb: d });
  }
  const machineType = typeof b.machineType === 'string' ? b.machineType.slice(0, 40).replace(/[^\p{L}\p{N} .,-]/gu, '') : 'machine';
  return { lang, verdict, ratio, spectral, modDb, modPeakHz, topBands, machineType: machineType || 'machine' };
}

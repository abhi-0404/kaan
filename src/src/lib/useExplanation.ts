import { useEffect, useState } from 'react';
import { getExplanation } from './explainClient';
import { templateExplain, type ExplainRequest, type Explanation, type Lang } from './diagnose';
import type { CheckRecord } from './store';

/**
 * The explanation for a result in the chosen language: built-in text at once, replaced by the AI wording
 * when it arrives. useAi=false keeps the built-in text only (used by the offline guided demo).
 */
export function useExplanation(rec: CheckRecord | null, machineType: string, lang: Lang, useAi = true) {
  const [expl, setExpl] = useState<Explanation | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!rec) { setExpl(null); setLoading(false); return; }
    let live = true;
    const req: ExplainRequest = {
      lang, machineType: machineType || 'machine', verdict: rec.verdict, ratio: rec.ratio,
      spectral: rec.spectral, modDb: rec.modDb, modPeakHz: rec.modPeakHz, topBands: rec.topBands,
    };
    setExpl(templateExplain(req));
    setLoading(false);
    // Healthy results are always explained by the built-in text (the server makes no model call either)
    if (!useAi || req.verdict === 'healthy') return () => { live = false; };
    // The server answers at once with the built-in text when it has no AI key, so only a request that
    // is still pending after a moment is a real AI call worth announcing.
    const slow = setTimeout(() => { if (live) setLoading(true); }, 700);
    getExplanation(req).then((e) => { clearTimeout(slow); if (live) { setExpl(e); setLoading(false); } });
    return () => { live = false; clearTimeout(slow); };
  }, [rec, machineType, lang, useAi]);

  return { expl, loading };
}

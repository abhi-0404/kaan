// URL switches: ?autodemo=1 (start the guided demo), ?lang=en|hi|or, ?dev=1 (show developer links).
import { isLang } from './i18n';
import type { Lang } from './diagnose';

export interface Params { autodemo: boolean; dev: boolean; lang: Lang | null }

export function parseParams(search: string): Params {
  const q = new URLSearchParams(search);
  const flag = (k: string) => { const v = q.get(k); return v === '1' || v === 'true'; };
  const lang = q.get('lang');
  return { autodemo: flag('autodemo'), dev: flag('dev'), lang: isLang(lang) ? lang : null };
}

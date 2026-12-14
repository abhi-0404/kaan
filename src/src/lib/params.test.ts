import { describe, expect, it } from 'vitest';
import { parseParams } from './params';

describe('url params', () => {
  it('reads autodemo, dev and lang', () => {
    expect(parseParams('?autodemo=1&lang=or&dev=1')).toEqual({ autodemo: true, dev: true, lang: 'or' });
    expect(parseParams('')).toEqual({ autodemo: false, dev: false, lang: null });
  });
  it('ignores junk', () => {
    expect(parseParams('?autodemo=0&lang=fr&dev=yes')).toEqual({ autodemo: false, dev: false, lang: null });
  });
});

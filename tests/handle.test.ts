import { describe, expect, it } from 'vitest';
import { HANDLE_WORDS, randomHandle } from '../src/home/handle';

const HANDLE = /^[a-z]+-[a-z]+-\d{2}$/;

function seq(values: number[]): () => number {
  let i = 0;
  return () => values[i++] ?? 0;
}

describe('randomHandle', () => {
  it('is word-word-NN from the word list, with two different words', () => {
    const h = randomHandle(seq([0, 0.5, 0.07]));
    const [a, b, nn] = h.split('-');
    expect(h).toMatch(HANDLE);
    expect(HANDLE_WORDS).toContain(a);
    expect(HANDLE_WORDS).toContain(b);
    expect(a).not.toBe(b);
    expect(nn).toBe('07');
  });

  it('bumps the second word when both draws land on the same one', () => {
    expect(randomHandle(seq([0, 0, 0]))).toBe(`${HANDLE_WORDS[0]}-${HANDLE_WORDS[1]}-00`);
  });

  it('stays free of "crew" and other retired sample-gallery words', () => {
    expect(HANDLE_WORDS.join(' ')).not.toMatch(/crew|civilian|\bmade\b|sample/i);
    for (let i = 0; i < 200; i++) {
      const h = randomHandle();
      expect(h).toMatch(HANDLE);
      expect(h).not.toMatch(/crew|civilian|\bmade\b|sample/i);
    }
  });

  it('does not collapse to a single handle across many draws', () => {
    const seen = new Set(Array.from({ length: 40 }, () => randomHandle()));
    expect(seen.size).toBeGreaterThan(20);
  });
});

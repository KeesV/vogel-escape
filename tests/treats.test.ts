import { describe, expect, it } from 'vitest';
import { treatOf, TREATS } from '../src/core/treats';

describe('treatOf', () => {
  const order = (seed: number, houses = 30) =>
    Array.from({ length: houses }, (_, i) => treatOf(i + 1, seed).file);

  it('shows every film once before any of them comes back, and never twice in a row', () => {
    for (let seed = 0; seed < 500; seed++) {
      const files = order(seed);
      for (let i = 0; i < files.length; i += TREATS.length) {
        expect(new Set(files.slice(i, i + TREATS.length)).size).toBe(TREATS.length);
      }
      files.slice(1).forEach((file, i) => expect(file).not.toBe(files[i]));
    }
  });

  it('has another order in another game, but keeps it within one game', () => {
    expect(order(7)).toEqual(order(7));
    const starts = new Set(Array.from({ length: 200 }, (_, seed) => treatOf(1, seed).file));
    expect(starts.size).toBe(TREATS.length);
  });
});

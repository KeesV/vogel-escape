import { Rng } from './rng';

/** What lures the bird into each house. The file names the film in `public/assets/film`. */
export const TREATS = [
  { file: 'cookie', text: 'een koekje' },
  { file: 'apple-pie', text: 'een appeltaart' },
  { file: 'sunflower-seeds', text: 'zonnebloempitten' },
  { file: 'cheese', text: 'een stuk kaas' },
  { file: 'pancake', text: 'een pannenkoek' },
] as const;

export type Treat = (typeof TREATS)[number];

/**
 * The treats come in a random order that belongs to the game, like a shuffled deck of cards: all
 * of them once, then a new shuffle, and never the same one twice in a row.
 */
export function treatOf(level: number, seed: number): Treat {
  const index = level - 1;
  const deck = Math.floor(index / TREATS.length);
  return shuffledDeck(deck, seed)[index % TREATS.length]!;
}

function shuffledDeck(deck: number, seed: number): Treat[] {
  const treats = new Rng(Math.imul(seed ^ Math.imul(deck + 1, 0x9e3779b1), 0x85ebca6b)).shuffle(
    TREATS,
  );
  if (deck > 0 && treats[0] === shuffledDeck(deck - 1, seed).at(-1)) {
    [treats[0], treats[1]] = [treats[1]!, treats[0]!];
  }
  return treats;
}

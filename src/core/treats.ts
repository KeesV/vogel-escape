/** What lures the bird into each house. The file names the film in `public/assets/film`. */
const TREATS = [
  { file: 'cookie', text: 'een koekje' },
  { file: 'apple-pie', text: 'een appeltaart' },
  { file: 'sunflower-seeds', text: 'zonnebloempitten' },
  { file: 'cheese', text: 'een stuk kaas' },
  { file: 'pancake', text: 'een pannenkoek' },
] as const;

export type Treat = (typeof TREATS)[number];

export function treatOf(level: number): Treat {
  return TREATS[(level - 1) % TREATS.length]!;
}

import { START_SEEDS } from './balance';

export const SAVE_KEY = 'vogel-escape-save';
export const SAVE_VERSION = 1;
export const MAX_NAME_LENGTH = 14;

export interface SaveGame {
  version: typeof SAVE_VERSION;
  birdName: string;
  seed: number;
  level: number;
  savings: number;
}

export type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function cleanName(name: string): string {
  return [...name.replace(/\s+/g, ' ').trim()].slice(0, MAX_NAME_LENGTH).join('').trim();
}

export function newGame(birdName: string, seed: number): SaveGame {
  return {
    version: SAVE_VERSION,
    birdName: cleanName(birdName),
    seed,
    level: 1,
    savings: START_SEEDS,
  };
}

/** Saving can fail, for example in private mode; the game stays playable then. */
export function save(store: Store, game: SaveGame): boolean {
  try {
    store.setItem(SAVE_KEY, JSON.stringify(game));
    return true;
  } catch {
    return false;
  }
}

export function load(store: Store): SaveGame | null {
  try {
    const data: unknown = JSON.parse(store.getItem(SAVE_KEY) ?? 'null');
    return isSaveGame(data) ? data : null;
  } catch {
    return null;
  }
}

function isSaveGame(data: unknown): data is SaveGame {
  if (typeof data !== 'object' || data === null) return false;
  const game = data as Record<string, unknown>;
  return (
    game.version === SAVE_VERSION &&
    typeof game.birdName === 'string' &&
    cleanName(game.birdName) !== '' &&
    Number.isInteger(game.seed) &&
    game.level === 1 &&
    Number.isInteger(game.savings) &&
    (game.savings as number) >= 0
  );
}

import { LAST_LEVEL, START_SEEDS } from './balance';

export const SAVE_KEY = 'vogel-escape-save';
export const SAVE_VERSION = 2;
export const MAX_NAME_LENGTH = 14;

export interface SaveGame {
  version: typeof SAVE_VERSION;
  birdName: string;
  /** Decides what all houses of this game look like. */
  seed: number;
  /** Last house the bird escaped from; 0 at the start. */
  completed: number;
  /** Last house whose film was shown. */
  filmSeen: number;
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
    completed: 0,
    filmSeen: 0,
    savings: START_SEEDS,
  };
}

/**
 * The house the bird is in now. After the last house it stays there, and goes on by itself as soon
 * as a new version of the game has more houses.
 */
export function currentLevel(game: SaveGame): number {
  return Math.min(game.completed + 1, LAST_LEVEL);
}

export function hasEscapedAll(game: SaveGame): boolean {
  return game.completed >= LAST_LEVEL;
}

export function escaped(game: SaveGame, savings: number): SaveGame {
  return { ...game, completed: Math.max(game.completed, currentLevel(game)), savings };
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
    const data = migrate(JSON.parse(store.getItem(SAVE_KEY) ?? 'null'));
    return isSaveGame(data) ? data : null;
  } catch {
    return null;
  }
}

/** Version 1 only had one level, so everybody starts the journey at house 1. */
function migrate(data: unknown): unknown {
  if (typeof data !== 'object' || data === null) return data;
  const { version, birdName, seed, savings } = data as Record<string, unknown>;
  if (version !== 1) return data;
  return { version: SAVE_VERSION, birdName, seed, completed: 0, filmSeen: 0, savings };
}

function isSaveGame(data: unknown): data is SaveGame {
  if (typeof data !== 'object' || data === null) return false;
  const { version, birdName, seed, completed, filmSeen, savings } = data as Record<string, unknown>;
  return (
    version === SAVE_VERSION &&
    typeof birdName === 'string' &&
    cleanName(birdName) !== '' &&
    Number.isInteger(seed) &&
    [completed, filmSeen, savings].every((n) => Number.isInteger(n) && (n as number) >= 0)
  );
}

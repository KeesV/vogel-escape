import { LAST_LEVEL, START_SEEDS } from './balance';
import { clothing, isClothingId, type ClothingId, type Outfit, type Slot } from './clothes';

export const SAVE_KEY = 'vogel-escape-save';
export const SAVE_VERSION = 3;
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
  owned: ClothingId[];
  worn: Outfit;
  /** Last house where a present with clothes was opened. */
  presentLevel: number;
  /** Between two houses: the bird has escaped and did not fly on yet. */
  atShop: boolean;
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
    owned: [],
    worn: {},
    presentLevel: 0,
    atShop: false,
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
  return {
    ...game,
    completed: Math.max(game.completed, currentLevel(game)),
    savings,
    atShop: true,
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
    const data = migrate(JSON.parse(store.getItem(SAVE_KEY) ?? 'null'));
    return isSaveGame(data) ? { ...data, ...knownClothes(data) } : null;
  } catch {
    return null;
  }
}

/** Makes saves of older versions of the game complete. */
function migrate(data: unknown): unknown {
  if (typeof data !== 'object' || data === null) return data;
  let game = data as Record<string, unknown>;
  if (game.version === 1) {
    // There was only one level, so everybody starts the journey at house 1.
    const { birdName, seed, savings } = game;
    game = { version: 2, birdName, seed, completed: 0, filmSeen: 0, savings };
  }
  if (game.version === 2) {
    // Whoever escaped before there was a shop can go there right away.
    const atShop = (game.completed as number) > 0;
    game = { ...game, version: 3, owned: [], worn: {}, presentLevel: 0, atShop };
  }
  return game;
}

/** Drops clothes this version does not know, instead of losing the whole game. */
function knownClothes({ owned, worn }: SaveGame): Pick<SaveGame, 'owned' | 'worn'> {
  const known = [...new Set(owned.filter(isClothingId))];
  const outfit = Object.entries(worn).filter(
    ([slot, id]) => known.includes(id) && clothing(id).slot === (slot as Slot),
  );
  return { owned: known, worn: Object.fromEntries(outfit) };
}

function isSaveGame(data: unknown): data is SaveGame {
  if (typeof data !== 'object' || data === null) return false;
  const game = data as Record<string, unknown>;
  const { version, birdName, seed, completed, filmSeen, savings, presentLevel } = game;
  return (
    version === SAVE_VERSION &&
    typeof birdName === 'string' &&
    cleanName(birdName) !== '' &&
    Number.isInteger(seed) &&
    [completed, filmSeen, savings, presentLevel].every(
      (n) => Number.isInteger(n) && (n as number) >= 0,
    ) &&
    Array.isArray(game.owned) &&
    typeof game.worn === 'object' &&
    game.worn !== null &&
    typeof game.atShop === 'boolean'
  );
}

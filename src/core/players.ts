import { cleanName, readGame, type SaveGame } from './saveGame';

export const PLAYERS_KEY = 'vogel-escape-players';
/** Where the one game was saved before there were players. Only read, never written. */
export const OLD_SAVE_KEY = 'vogel-escape-save';

export type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** All games on this device. The name of the bird tells them apart. */
interface Book {
  version: 1;
  /** Name of the bird that played last. */
  active: string | null;
  /** As they were saved, so a game this version cannot read is not thrown away. */
  games: unknown[];
}

const sameName = (a: string, b: string) =>
  cleanName(a).toLocaleLowerCase('nl') === cleanName(b).toLocaleLowerCase('nl');

function belongsTo(saved: unknown, name: string): boolean {
  const birdName = (saved as { birdName?: unknown } | null)?.birdName;
  return typeof birdName === 'string' && sameName(birdName, name);
}

function readJson(store: Store, key: string): unknown {
  try {
    return JSON.parse(store.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function isBook(data: unknown): data is Book {
  return typeof data === 'object' && data !== null && Array.isArray((data as Book).games);
}

function readBook(store: Store): Book {
  const book = readJson(store, PLAYERS_KEY);
  if (isBook(book)) return book;
  const old = readGame(readJson(store, OLD_SAVE_KEY));
  return { version: 1, active: old?.birdName ?? null, games: old ? [old] : [] };
}

/** Saving can fail, for example when the device is full; the game stays playable then. */
function writeBook(store: Store, book: Book): boolean {
  try {
    store.setItem(PLAYERS_KEY, JSON.stringify(book));
    return true;
  } catch {
    return false;
  }
}

/** The games of all players, in the order in which they started. */
export function allGames(store: Store): SaveGame[] {
  return readBook(store)
    .games.map(readGame)
    .filter((game) => game !== null);
}

/** The game of whoever played last; somebody else when that one is gone. */
export function load(store: Store): SaveGame | null {
  const { active } = readBook(store);
  const games = allGames(store);
  return (
    games.find((game) => active !== null && sameName(game.birdName, active)) ?? games[0] ?? null
  );
}

/** Saves the game of one player, who becomes the one that played last. Others stay the same. */
export function save(store: Store, game: SaveGame): boolean {
  const book = readBook(store);
  const games = [...book.games];
  const index = games.findIndex((saved) => belongsTo(saved, game.birdName));
  games[index < 0 ? games.length : index] = game;
  return writeBook(store, { ...book, active: game.birdName, games });
}

export function remove(store: Store, name: string): boolean {
  const book = readBook(store);
  return writeBook(store, {
    ...book,
    games: book.games.filter((saved) => !belongsTo(saved, name)),
  });
}

export function isNameTaken(store: Store, name: string): boolean {
  return readBook(store).games.some((saved) => belongsTo(saved, name));
}

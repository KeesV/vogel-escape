import { describe, expect, it } from 'vitest';
import {
  allGames,
  isNameTaken,
  load,
  OLD_SAVE_KEY,
  PLAYERS_KEY,
  remove,
  save,
  type Store,
} from '../src/core/players';
import { newGame } from '../src/core/saveGame';

function memoryStore(initial: Record<string, unknown> = {}) {
  const data = new Map(Object.entries(initial).map(([key, value]) => [key, JSON.stringify(value)]));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  } satisfies Store & { data: unknown };
}

const names = (store: Store) => allGames(store).map((game) => game.birdName);

describe('players', () => {
  it('keeps every game apart and goes on with whoever played last', () => {
    const store = memoryStore();
    save(store, newGame('Pip', 1));
    save(store, newGame('Tweety', 2));
    save(store, { ...newGame('Pip', 1), savings: 30, completed: 4, owned: ['hat'] });
    expect(load(store)).toMatchObject({ birdName: 'Pip', savings: 30, owned: ['hat'] });
    expect(allGames(store)[1]).toEqual(newGame('Tweety', 2));
    expect(names(store)).toEqual(['Pip', 'Tweety']);
  });

  it('makes the game from before there were players the first player', () => {
    const old = { ...newGame('Pip', 9), completed: 7, savings: 21 };
    const store = memoryStore({ [OLD_SAVE_KEY]: old });
    expect(load(store)).toEqual(old);
    save(store, newGame('Tweety', 2));
    expect(names(store)).toEqual(['Pip', 'Tweety']);
    // A deleted game does not come back from the old place.
    remove(store, 'Pip');
    remove(store, 'Tweety');
    expect(load(store)).toBeNull();
  });

  it('removes one game and then goes on with another', () => {
    const store = memoryStore();
    for (const name of ['Pip', 'Tweety', 'Kwik']) save(store, newGame(name, 1));
    remove(store, 'Kwik');
    expect(names(store)).toEqual(['Pip', 'Tweety']);
    expect(load(store)!.birdName).toBe('Pip');
  });

  it('sees names with other capitals or spaces as the same', () => {
    const store = memoryStore();
    save(store, newGame('Pip de mus', 1));
    expect(isNameTaken(store, '  PIP  de Mus ')).toBe(true);
    expect(isNameTaken(store, 'Pip')).toBe(false);
  });

  it('does not throw away a game that it cannot read', () => {
    const future = { version: 99, birdName: 'Robo' };
    const store = memoryStore({
      [PLAYERS_KEY]: { version: 1, active: 'Robo', games: [future, null, newGame('Pip', 1)] },
    });
    expect(names(store)).toEqual(['Pip']);
    expect(load(store)!.birdName).toBe('Pip');
    save(store, newGame('Tweety', 2));
    expect(JSON.parse(store.data.get(PLAYERS_KEY)!).games[0]).toEqual(future);
  });
});

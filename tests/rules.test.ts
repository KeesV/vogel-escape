import { describe, expect, it } from 'vitest';
import { ENERGY, HIT_PROTECTION_SECONDS, SUPERPOWER_SECONDS } from '../src/core/balance';
import { CAT, Cat } from '../src/core/cat';
import { LEDGE_HEIGHT } from '../src/core/house';
import { cleanName, load, newGame, save, SAVE_KEY, type Store } from '../src/core/saveGame';
import { Vitals } from '../src/core/vitals';

function emptyVitals(): Vitals {
  const vitals = new Vitals();
  vitals.energy = 0;
  return vitals;
}

describe('Vitals', () => {
  it('loses one life every 5 seconds while empty and dies after 15', () => {
    const vitals = emptyVitals();
    const lostAt: number[] = [];
    for (let step = 1; step <= 160 && !vitals.dead; step++) {
      if (vitals.update(0.1, 'fly') > 0) lostAt.push(Math.round(step / 10));
    }
    expect(lostAt).toEqual([5, 10, 15]);
    expect(vitals.dead).toBe(true);
  });

  it('gives the same result for one big step as for many small ones', () => {
    const big = new Vitals();
    big.energy = 6;
    big.update(8, 'fly');
    expect(big.lives).toBe(2);
    expect(big.secondsUntilLifeLost).toBeCloseTo(4);
  });

  it('stops losing lives when the bird sits down', () => {
    const vitals = emptyVitals();
    vitals.update(4.9, 'fly');
    vitals.update(0.1, 'perch');
    vitals.update(1, 'fly');
    expect(vitals.lives).toBe(3);
  });

  it('fills half by sitting and completely in a bed', () => {
    const vitals = emptyVitals();
    vitals.update(60, 'perch');
    expect(vitals.energy).toBe(ENERGY.perchLimit);
    vitals.update(60, 'bed');
    expect(vitals.energy).toBe(ENERGY.max);
    vitals.update(1, 'perch');
    expect(vitals.energy).toBe(ENERGY.max);
  });

  it('takes exactly one life per hazard hit', () => {
    const vitals = new Vitals();
    expect([vitals.hit(), vitals.hit()]).toEqual([true, false]);
    expect(vitals.lives).toBe(2);
    vitals.update(HIT_PROTECTION_SECONDS, 'perch');
    expect(vitals.hit()).toBe(true);
    expect(vitals.lives).toBe(1);
  });

  it('charges energy, never a life, for turbo flaps and flying seeds', () => {
    const vitals = new Vitals();
    expect(vitals.turbo()).toBe(true);
    vitals.hitByFlyingSeed();
    expect(vitals.energy).toBe(ENERGY.max - ENERGY.turboCost - ENERGY.flyingSeedCost);
    vitals.energy = 1;
    expect(vitals.turbo()).toBe(false);
    vitals.hitByFlyingSeed();
    expect(vitals).toMatchObject({ energy: 0, lives: 3 });
  });

  it('does not get tired during the superpower', () => {
    const vitals = new Vitals();
    vitals.startSuperpower();
    vitals.update(SUPERPOWER_SECONDS, 'fly');
    expect(vitals.energy).toBe(ENERGY.max);
    vitals.update(1, 'fly');
    expect(vitals.energy).toBeLessThan(ENERGY.max);
  });

  it('never has more than 3 lives', () => {
    const vitals = new Vitals();
    expect(vitals.addLife()).toBe(false);
    vitals.hit();
    expect(vitals.addLife()).toBe(true);
    expect(vitals.lives).toBe(3);
  });
});

describe('Cat', () => {
  function watch(bird: { x: number; y: number } | null) {
    const cat = new Cat(0, 700);
    const modes = new Set<string>();
    let top = 0;
    for (let i = 0; i < 600; i++) {
      cat.update(1 / 60, bird);
      modes.add(cat.mode);
      top = Math.max(top, cat.height + CAT.height);
      expect(cat.x).toBeGreaterThanOrEqual(0);
      expect(cat.x).toBeLessThanOrEqual(700);
    }
    return { modes: [...modes], top };
  }

  it('warns before it jumps at a low bird', () => {
    expect(watch({ x: 400, y: 50 }).modes).toEqual(['crouch', 'jump', 'rest', 'walk']);
  });

  it('leaves birds alone that are high up or in another room', () => {
    expect(watch({ x: 400, y: LEDGE_HEIGHT }).modes).toEqual(['walk']);
    expect(watch(null).modes).toEqual(['walk']);
  });

  it('cannot reach a door ledge', () => {
    expect(watch({ x: 400, y: 50 }).top).toBeLessThan(LEDGE_HEIGHT);
  });
});

describe('SaveGame', () => {
  function memoryStore(initial?: string): Store {
    const data = new Map(initial === undefined ? [] : [[SAVE_KEY, initial]]);
    return {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => void data.set(key, value),
    };
  }

  it('returns what was saved', () => {
    const store = memoryStore();
    expect(load(store)).toBeNull();
    const game = newGame('  Pip  ', 123);
    save(store, game);
    expect(load(store)).toEqual({ ...game, birdName: 'Pip' });
  });

  it('ignores broken, unknown or impossible saves', () => {
    const game = newGame('Pip', 1);
    const bad = [
      '{',
      '[]',
      { ...game, version: 99 },
      { ...game, savings: -1 },
      { ...game, level: 2 },
    ];
    for (const data of bad) {
      expect(load(memoryStore(typeof data === 'string' ? data : JSON.stringify(data)))).toBeNull();
    }
  });

  it('keeps the game playable when the browser refuses to save', () => {
    const store: Store = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(save(store, newGame('Pip', 1))).toBe(false);
  });

  it('cleans up names without breaking emoji', () => {
    expect(cleanName('  Pip   de  mus ')).toBe('Pip de mus');
    expect(cleanName('🐦'.repeat(20))).toBe('🐦'.repeat(14));
    expect(cleanName('   ')).toBe('');
  });
});

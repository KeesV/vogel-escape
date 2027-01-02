import { describe, expect, it } from 'vitest';
import {
  ENERGY,
  HIT_PROTECTION_SECONDS,
  LAST_LEVEL,
  LIGHT_FEET_FACTOR,
  levelConfig,
  SUPERPOWER_SECONDS,
} from '../src/core/balance';
import { BIRDS } from '../src/core/birds';
import { CAT, Cat } from '../src/core/cat';
import { overlaps, peckArea } from '../src/core/geometry';
import { heatAt } from '../src/core/heat';
import { fingerprint, generateHouse, LEDGE_HEIGHT } from '../src/core/house';
import { HouseRun } from '../src/core/houseRun';
import {
  cleanName,
  currentLevel,
  escaped,
  hasEscapedAll,
  newGame,
  SAVE_VERSION,
} from '../src/core/saveGame';
import { load, OLD_SAVE_KEY, save, type Store } from '../src/core/players';
import type { Visit } from '../src/core/visit';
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

  it('gets tired more slowly with sneakers', () => {
    const [normal, sneakers] = [new Vitals(), new Vitals(LIGHT_FEET_FACTOR)];
    for (const vitals of [normal, sneakers]) vitals.update(20, 'fly');
    const used = (vitals: Vitals) => ENERGY.max - vitals.energy;
    expect(used(sneakers)).toBeCloseTo(used(normal) * LIGHT_FEET_FACTOR);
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
    const cat = new Cat(0, 700, levelConfig(LAST_LEVEL).cat);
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

  it('is dizzy after one peck, beaten after two, and wakes up later', () => {
    const cat = new Cat(0, 700, levelConfig(LAST_LEVEL).cat);
    const start = cat.x;
    expect(cat.peck(start - 60)).toBe(true);
    expect(cat).toMatchObject({ lives: 1, harmless: true });
    expect(cat.peck(start - 60)).toBe(false);

    const close = () => ({ x: cat.x - 60, y: 40 });
    for (let t = 0; t < CAT.hurtSeconds - 0.1; t += 0.05) cat.update(0.05, close());
    expect(cat.x).toBeGreaterThan(start + CAT.knockBack / 2);
    expect(cat.harmless).toBe(true);
    for (let t = 0; t < 0.3; t += 0.05) cat.update(0.05, close());
    expect(cat.harmless).toBe(false);

    expect(cat.peck(cat.x + 60)).toBe(true);
    for (let t = 0; t < levelConfig(LAST_LEVEL).cat.sleepSeconds - 0.5; t += 0.05)
      cat.update(0.05, close());
    expect(cat).toMatchObject({ mode: 'beaten', lives: 0, harmless: true, height: 0 });
    expect(cat.peck(cat.x)).toBe(false);

    for (let t = 0; t < 1; t += 0.05) cat.update(0.05, null);
    expect(cat).toMatchObject({ mode: 'walk', lives: CAT.lives, harmless: false });
  });

  it('runs away from an eagle and never hurts it, but can still be pecked', () => {
    const cat = new Cat(0, 700, levelConfig(LAST_LEVEL).cat, true);
    const start = cat.x;
    for (let t = 0; t < 0.5; t += 0.05) {
      cat.update(0.05, { x: start - 100, y: 40 });
      expect(cat).toMatchObject({ mode: 'flee', harmless: true });
    }
    expect(cat.x).toBeGreaterThan(start + 100);
    cat.update(0.05, null);
    expect(cat.mode).toBe('walk');
    expect([cat.peck(0), cat.peck(0)]).toEqual([true, false]);
  });

  it('wakes up faster in every next house', () => {
    const times = Array.from({ length: LAST_LEVEL }, (_, i) => levelConfig(i + 1).cat.sleepSeconds);
    times.slice(1).forEach((time, i) => expect(time).toBeLessThan(times[i]!));
  });

  it('is beaten in one go by a strong bird', () => {
    const cat = new Cat(0, 800, levelConfig(1).cat, true);
    expect(cat.peck(0, BIRDS.eagle.peckPower)).toBe(true);
    expect([cat.mode, cat.lives]).toEqual(['beaten', 0]);
  });

  it('can be pecked before it touches the bird, but only in front of the beak', () => {
    const bird = { x: 300, y: 400 };
    const catAt = (x: number) => ({ x: x - 26, y: 360, w: 52, h: 76 });
    const birdBox = { x: bird.x - 16, y: bird.y - 5, w: 32, h: 27 };
    expect(overlaps(birdBox, catAt(375))).toBe(false);
    expect(overlaps(peckArea(bird, false), catAt(375))).toBe(true);
    expect(overlaps(peckArea(bird, true), catAt(375))).toBe(false);
    expect(overlaps(peckArea(bird, true), catAt(225))).toBe(true);
  });

  it('cannot reach a door ledge', () => {
    expect(watch({ x: 400, y: 50 }).top).toBeLessThan(LEDGE_HEIGHT);
  });
});

describe('heatAt', () => {
  it('always warns between calm and hot', () => {
    for (let level = 1; level <= LAST_LEVEL; level++) {
      const { heat } = levelConfig(level);
      const phases: string[] = [];
      const cycle = heat.calm + heat.warning + heat.hot;
      for (let t = 0; t < cycle * 2; t += 0.05) {
        const { phase, progress } = heatAt(t, heat);
        if (phases.at(-1) !== phase) phases.push(phase);
        expect(progress).toBeGreaterThanOrEqual(0);
        expect(progress).toBeLessThanOrEqual(1);
      }
      expect(phases).toEqual(['calm', 'warning', 'hot', 'calm', 'warning', 'hot']);
    }
  });
});

describe('SaveGame', () => {
  function memoryStore(initial?: string): Store {
    const data = new Map(initial === undefined ? [] : [[OLD_SAVE_KEY, initial]]);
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
      { ...game, completed: 1.5 },
    ];
    for (const data of bad) {
      expect(load(memoryStore(typeof data === 'string' ? data : JSON.stringify(data)))).toBeNull();
    }
  });

  it('goes to the next house after an escape and stays in the last one', () => {
    let game = newGame('Pip', 1);
    const visited: number[] = [];
    for (let i = 0; i <= LAST_LEVEL; i++) {
      visited.push(currentLevel(game));
      expect(hasEscapedAll(game)).toBe(i >= LAST_LEVEL);
      game = escaped(game, i);
    }
    const all = Array.from({ length: LAST_LEVEL }, (_, i) => i + 1);
    expect(visited).toEqual([...all, LAST_LEVEL]);
    expect(game).toMatchObject({ seed: 1, savings: LAST_LEVEL });
  });

  it('keeps the bird and seeds of a save from version 1', () => {
    const old = { version: 1, birdName: 'Pip', seed: 9, level: 1, savings: 12 };
    const game = load(memoryStore(JSON.stringify(old)))!;
    expect(game).toMatchObject({ birdName: 'Pip', seed: 9, savings: 12, atShop: false });
    expect(currentLevel(game)).toBe(1);
  });

  it('brings players of version 2 who already escaped to the shop', () => {
    const old = { version: 2, birdName: 'Pip', seed: 9, completed: 2, filmSeen: 3, savings: 12 };
    const game = load(memoryStore(JSON.stringify(old)))!;
    expect(game).toMatchObject({ completed: 2, savings: 12, owned: [], worn: {}, atShop: true });
    expect(game).toMatchObject({ birds: ['sparrow'], bird: 'sparrow' });
    expect(load(memoryStore(JSON.stringify({ ...old, completed: 0 })))!.atShop).toBe(false);
  });

  it('keeps everything of a save from version 4, without a loan', () => {
    const old = {
      version: 4,
      birdName: 'Pip',
      seed: 9,
      completed: 12,
      filmSeen: 12,
      savings: 31,
      birds: ['sparrow', 'eagle'],
      bird: 'eagle',
      owned: ['hat'],
      worn: { head: 'hat' },
      presentLevel: 3,
      atShop: true,
    };
    const game = load(memoryStore(JSON.stringify(old)))!;
    expect(game).toEqual({ ...old, version: SAVE_VERSION, loan: 0, visit: null });
  });

  it('remembers how far the bird is in a house until it escapes', () => {
    const run = new HouseRun(generateHouse(3, 9), 5);
    run.collect('seed-0-0');
    run.visit(1);
    const door = run.house.doors[0]!;
    run.deposit(door);
    const visit: Visit = {
      ...run.progress,
      house: fingerprint(run.house),
      x: 10.5,
      y: 20,
      energy: 33.3,
      lives: 2,
      superpower: 0,
      surprised: [4],
      taken: [],
      beatenCats: [2],
      brokenSpeakers: [],
    };
    const store = memoryStore();
    save(store, { ...newGame('Pip', 9), visit });
    const game = load(store)!;
    expect(game.visit).toEqual(visit);

    const later = new HouseRun(generateHouse(3, 9), 5, game.visit!);
    expect(later.wallet).toBe(5);
    expect(later.deposited(door)).toBe(1);
    expect(later.collect('seed-0-0')).toBe(false);
    expect(later.isRoomOpen(1)).toBe(true);
    expect(escaped(game, 3).visit).toBeNull();

    for (const bad of [{ ...visit, lives: 0 }, { ...visit, x: null }, { wallet: 3 }, 'visit']) {
      const broken = load(memoryStore(JSON.stringify({ ...game, visit: bad })));
      expect(broken).toEqual({ ...game, visit: null });
    }
  });

  it('drops unknown birds and clothes but keeps the game', () => {
    const game = newGame('Pip', 1);
    const odd = { ...game, owned: ['hat', 'jetpack'], worn: { feet: 'hat', belly: 'jetpack' } };
    expect(load(memoryStore(JSON.stringify(odd)))).toEqual({ ...game, owned: ['hat'], worn: {} });
    const oddBird = { ...game, birds: ['duck', 'dragon'], bird: 'dragon' };
    expect(load(memoryStore(JSON.stringify(oddBird)))).toEqual({
      ...game,
      birds: ['sparrow', 'duck'],
    });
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

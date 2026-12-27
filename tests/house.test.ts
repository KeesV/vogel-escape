import { describe, expect, it } from 'vitest';
import { LAST_LEVEL, levelConfig, START_SEEDS } from '../src/core/balance';
import { fireOf, furnitureSpec } from '../src/core/furniture';
import { contains, overlaps } from '../src/core/geometry';
import { exitPath, floorY, generateHouse, type House } from '../src/core/house';
import { HouseRun } from '../src/core/houseRun';
import { Rng } from '../src/core/rng';

const SEEDS = Array.from({ length: 300 }, (_, i) => (i * 2654435761) >>> 0);

function collectOpenRooms(run: HouseRun): void {
  for (const room of run.house.rooms) {
    if (run.isRoomOpen(room.id)) room.seeds.forEach((s) => run.collect(s.id));
  }
}

function forEachHouse(check: (house: House) => void): void {
  for (let level = 1; level <= LAST_LEVEL; level++) {
    for (const seed of SEEDS) check(generateHouse(level, seed));
  }
}

describe('generateHouse', { timeout: 20_000 }, () => {
  it('always gives the same house for the same seed and different ones otherwise', () => {
    expect(generateHouse(1, 42)).toEqual(generateHouse(1, 42));
    expect(generateHouse(1, 42)).not.toEqual(generateHouse(1, 43));
    expect(generateHouse(4, 42).rooms).not.toEqual(generateHouse(5, 42).rooms);
  });

  it('has the rooms of its level, and the empty room is really empty', () => {
    forEachHouse((house) => {
      expect(house.rooms.map((r) => r.kind).sort()).toEqual(
        [...levelConfig(house.level).wayOut, ...levelConfig(house.level).extras].sort(),
      );
      const empty = house.rooms.find((r) => r.kind === 'empty')!;
      expect(empty).toMatchObject({ furniture: [], seeds: [] });
      expect(empty.cat).toBeUndefined();
      const bedroom = house.rooms.find((r) => r.kind === 'bedroom');
      if (bedroom) expect(bedroom.furniture.some((f) => f.kind === 'bed')).toBe(true);
    });
  });

  it('puts the promised contents in the surprise room', () => {
    const seen = new Set<string>();
    forEachHouse((house) => {
      for (const room of house.rooms) {
        if (!room.surprise) continue;
        const { kind, bonusSeeds } = room.surprise;
        seen.add(kind);
        expect(bonusSeeds.length > 0).toBe(kind === 'treasure');
        expect(room.furniture.some((f) => f.kind === 'bed')).toBe(kind === 'bed');
        expect(room.cat !== undefined).toBe(kind === 'trap');
      }
    });
    expect(seen.size).toBe(7);
  });

  it('keeps openings, ledges and seeds reachable', () => {
    forEachHouse((house) => {
      for (const room of house.rooms) {
        const pieces = room.furniture.map((f) => {
          const { w, h } = furnitureSpec(f.kind);
          return { x: f.x, y: f.y, w, h };
        });
        pieces.forEach((piece, i) => {
          expect(contains(room.rect, piece)).toBe(true);
          expect(contains(room.rect, { x: piece.x + piece.w, y: piece.y + piece.h })).toBe(true);
          for (const other of pieces.slice(i + 1)) expect(overlaps(piece, other)).toBe(false);
          for (const door of house.doors) expect(overlaps(piece, door.opening)).toBe(false);
        });
        const hatches = house.doors.filter((d) => d.opening.y >= floorY(room));
        for (const seed of [...room.seeds, ...(room.surprise?.bonusSeeds ?? [])]) {
          expect(contains(room.rect, seed)).toBe(true);
          const aboveHatch = hatches.some(
            (d) =>
              d.opening.y < floorY(room) + 30 &&
              seed.x > d.opening.x &&
              seed.x < d.opening.x + d.opening.w &&
              seed.y > floorY(room) - 20,
          );
          expect(aboveHatch).toBe(false);
        }
      }
      const ledges = house.doors.map((d) => ({ ...d.ledge, h: 26 }));
      ledges.forEach((ledge, i) => {
        for (const other of ledges.slice(i + 1)) expect(overlaps(ledge, other)).toBe(false);
      });
    });
  });

  it('has a stove in every kitchen, and never flames where the bird has to be', () => {
    let fireplaces = 0;
    forEachHouse((house) => {
      const ledges = house.doors.map((d) => ({ ...d.ledge, y: d.ledge.y - 45, h: 50 }));
      for (const room of house.rooms) {
        const has = (kind: string) => room.furniture.some((f) => f.kind === kind);
        expect(has('stove')).toBe(room.kind === 'kitchen');
        if (has('fireplace')) fireplaces++;
        for (const item of room.furniture) {
          const fire = fireOf(item);
          if (!fire) continue;
          for (const door of house.doors) expect(overlaps(fire, door.opening)).toBe(false);
          for (const ledge of ledges) expect(overlaps(fire, ledge)).toBe(false);
        }
      }
    });
    expect(fireplaces).toBeGreaterThan(1000);
  });

  it('gives every seed its own name', () => {
    forEachHouse((house) => {
      const ids = house.rooms.flatMap((r) => [...r.seeds, ...(r.surprise?.bonusSeeds ?? [])]);
      expect(new Set(ids.map((s) => s.id)).size).toBe(ids.length);
    });
  });

  it('finds room for all seeds, also in the rare houses with little furniture', () => {
    for (let level = 1; level <= LAST_LEVEL; level++) {
      for (let seed = 0; seed < 800; seed++) {
        expect(() => generateHouse(level, (seed * 2654435761 + 7) >>> 0)).not.toThrow();
      }
    }
  });

  it('can be escaped even without savings', () => {
    forEachHouse((house) => {
      const run = new HouseRun(house, 0);
      for (const door of exitPath(house)) {
        collectOpenRooms(run);
        while (!run.isDoorOpen(door)) {
          expect(run.deposit(door)).toMatch(/deposited|opened/);
        }
      }
    });
  });

  it('has enough seeds for any extra room, but makes the player choose between more', () => {
    forEachHouse((house) => {
      const path = exitPath(house);
      const extras = house.doors.filter((d) => !path.includes(d));
      const total = (doors: { price: number }[]) => doors.reduce((sum, d) => sum + d.price, 0);
      const seedsOnPath = house.rooms
        .filter((r) => path.some((d) => d.from === r.id))
        .reduce((sum, r) => sum + r.seeds.length, START_SEEDS);
      for (const extra of extras) {
        expect(seedsOnPath).toBeGreaterThanOrEqual(total(path) + extra.price);
      }
      if (extras.length < 2) return;
      const everySeed = house.rooms.reduce((sum, r) => sum + r.seeds.length, START_SEEDS);
      expect(everySeed).toBeLessThan(total(house.doors));
    });
  });
});

describe('HouseRun', { timeout: 20_000 }, () => {
  it('never lets the player get stuck, whatever they buy first', () => {
    forEachHouse((house) => {
      const run = new HouseRun(house, START_SEEDS);
      const rng = new Rng(house.seed);
      const reachable = () => run.house.doors.filter((d) => run.isRoomOpen(d.from));
      // One `expect` per house: a million of them makes this test too slow for CI.
      let stuckAt = -1;
      for (let i = 0; i < 600 && stuckAt < 0; i++) {
        if (rng.next() < 0.3) collectOpenRooms(run);
        run.deposit(rng.pick(reachable()));
        if (!run.canStillEscape()) stuckAt = i;
      }
      expect(stuckAt).toBe(-1);
      for (const door of exitPath(run.house)) {
        collectOpenRooms(run);
        while (!run.isDoorOpen(door)) expect(run.deposit(door)).not.toBe('noSeeds');
      }
      expect(run.isDoorOpen(run.house.doors.at(-1)!)).toBe(true);
    });
  });

  it('remembers partial payments and opens at the full price', () => {
    const run = new HouseRun(generateHouse(1, 1), 3);
    const door = exitPath(run.house)[0]!;
    expect([run.deposit(door), run.deposit(door), run.deposit(door)]).toEqual(
      Array(3).fill('deposited'),
    );
    expect(run.deposit(door)).toBe('noSeeds');
    expect(run.deposited(door)).toBe(3);

    collectOpenRooms(run);
    const before = run.wallet;
    let result = run.deposit(door);
    while (result === 'deposited') result = run.deposit(door);
    expect(result).toBe('opened');
    expect(run.wallet).toBe(before - (door.price - 3));
    expect(run.deposit(door)).toBe('alreadyOpen');
    expect(run.isRoomOpen(door.to!)).toBe(true);
  });

  it('counts each seed once', () => {
    const run = new HouseRun(generateHouse(1, 1), 0);
    expect(run.collect('seed-0-0')).toBe(true);
    expect(run.collect('seed-0-0')).toBe(false);
    expect(run.wallet).toBe(1);
  });
});

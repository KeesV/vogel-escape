import { levelConfig, START_SEEDS, TREASURE_SEEDS, type LevelConfig } from './balance';
import { furnitureSpec, perchOf, type Furniture, type FurnitureKind } from './furniture';
import { contains, overlaps, type Point, type Rect } from './geometry';
import { Rng } from './rng';

export const CELL_W = 800;
export const CELL_H = 480;
export const WALL = 28;
export const ROWS = 2;
/** Height of the door ledges above the floor; the cat cannot jump this high. */
export const LEDGE_HEIGHT = 250;
const OPENING_HEIGHT = 120;
const HATCH_WIDTH = 130;
const LEDGE_WIDTH = 130;
const EXIT_SIZE = { w: 110, h: 198 };
const GAP_HEIGHT = 46;

export type RoomKind = 'start' | 'empty' | 'normal' | 'kitchen' | 'bedroom' | 'surprise';
export type SurpriseKind =
  'treasure' | 'life' | 'superpower' | 'present' | 'bed' | 'seedRain' | 'trap';

export interface Seed extends Point {
  id: string;
}

export interface Room {
  id: number;
  kind: RoomKind;
  column: number;
  row: number;
  /** Inside of the room, without the walls. */
  rect: Rect;
  furniture: Furniture[];
  seeds: Seed[];
  /** Openings of small gaps in the walls of this room, right above the floor. */
  gaps: Rect[];
  /** Floor range where a cat walks. */
  cat?: { minX: number; maxX: number };
  /** Seconds the fires in this room are ahead, so they do not all burn at once. */
  fireOffset: number;
  surprise?: { kind: SurpriseKind; item: Point; bonusSeeds: Seed[] };
}

export interface Door {
  id: string;
  from: number;
  /** null for the big door out of the house. */
  to: number | null;
  direction: 'left' | 'right' | 'up' | 'down' | 'out';
  price: number;
  opening: Rect;
  ledge: { x: number; y: number; w: number };
  bowl: Point;
}

/** A hole in the wall between two rooms without a door; free, but only for a small bird. */
export interface Gap {
  between: [left: number, right: number];
  opening: Rect;
}

export interface House {
  level: number;
  seed: number;
  rooms: Room[];
  doors: Door[];
  gaps: Gap[];
  spawn: Point;
}

interface Cell {
  column: number;
  row: number;
}

interface Plan {
  cells: Cell[];
  links: [from: number, to: number][];
}

const START = 0;

/** Columns that have a room downstairs and upstairs, per number of rooms. */
const SHAPES: Record<number, readonly { downstairs: number[]; upstairs: number[] }[]> = {
  4: [
    { downstairs: [0, 1], upstairs: [0, 1] },
    { downstairs: [0, 1, 2], upstairs: [0] },
    { downstairs: [0, 1, 2], upstairs: [2] },
  ],
  5: [
    { downstairs: [0, 1, 2], upstairs: [0, 1] },
    { downstairs: [0, 1, 2], upstairs: [1, 2] },
  ],
  6: [
    { downstairs: [0, 1, 2], upstairs: [0, 1, 2] },
    { downstairs: [0, 1, 2, 3], upstairs: [0, 1] },
    { downstairs: [0, 1, 2, 3], upstairs: [1, 2] },
    { downstairs: [0, 1, 2, 3], upstairs: [2, 3] },
  ],
  7: [
    { downstairs: [0, 1, 2, 3], upstairs: [0, 1, 2] },
    { downstairs: [0, 1, 2, 3], upstairs: [1, 2, 3] },
  ],
  8: [{ downstairs: [0, 1, 2, 3], upstairs: [0, 1, 2, 3] }],
};

const SURPRISES: readonly [SurpriseKind, weight: number][] = [
  ['treasure', 20],
  ['present', 20],
  ['superpower', 15],
  ['life', 10],
  ['bed', 15],
  ['seedRain', 10],
  ['trap', 10],
];

const FLOOR_ITEMS: readonly FurnitureKind[] = [
  'sofa',
  'armchair',
  'bookcase',
  'cabinet',
  'lamp',
  'table',
  'stool',
  'plant',
  'roses',
  'fishtank',
];
const WALL_DECORATION: readonly FurnitureKind[] = ['painting', 'poker', 'portrait', 'window'];

export function floorY(room: Room): number {
  return room.rect.y + room.rect.h;
}

/** Different for every other house, also when a new version of the game changes a detail. */
export function fingerprint(house: House): string {
  let hash = 0x811c9dc5;
  for (const char of JSON.stringify(house)) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

/** Number of rooms next to each other downstairs. */
export function columnCount(house: House): number {
  return Math.max(...house.rooms.map((r) => r.column)) + 1;
}

export function generateHouse(level: number, seed: number): House {
  const config = levelConfig(level);
  const rng = new Rng(Math.imul(seed ^ Math.imul(level, 0x9e3779b1), 0x85ebca6b));
  const pathLength = config.wayOut.length;
  const kinds = [...config.wayOut, ...config.extras];
  const plan = makePlan(pathLength, kinds.length, rng);

  const roomPrice = rng.int(...config.roomPrice);
  const surprisePrice = roomPrice + config.surpriseSurcharge;
  const exitPrice = rng.int(...config.exitPrice);

  const rooms = plan.cells.map((cell, id): Room => ({
    id,
    kind: kinds[id]!,
    ...cell,
    rect: {
      x: cell.column * CELL_W + WALL / 2,
      y: cell.row * CELL_H + WALL / 2,
      w: CELL_W - WALL,
      h: CELL_H - WALL,
    },
    furniture: [],
    seeds: [],
    fireOffset: rng.next() * 5,
    gaps: [],
  }));

  const doors = plan.links.map(([from, to]) =>
    makeDoor(rooms[from]!, rooms[to]!, kinds[to] === 'surprise' ? surprisePrice : roomPrice, rng),
  );
  doors.push(makeExit(rooms[pathLength - 1]!, doors, exitPrice, rng));
  const gaps = makeGaps(rooms, pathLength, doors, config.gaps, rng);

  const normalRooms = rooms.filter((room) => room.kind === 'normal');
  // No dice for houses without speakers, so those stay the same as in earlier versions.
  const loudRooms = config.speakers > 0 ? rng.shuffle(normalRooms).slice(0, config.speakers) : [];

  const spawn = furnishStart(rooms[START]!, doors, config, rng);
  for (const room of rooms) {
    if (room.kind === 'normal') furnishNormal(room, doors, config, loudRooms.includes(room), rng);
    if (room.kind === 'kitchen') furnishKitchen(room, doors, config, rng);
    if (room.kind === 'surprise') fillSurprise(room, doors, rng);
    if (room.kind === 'bedroom') {
      furnishBedroom(room, doors, rng);
      scatterSeeds(room, seedSpots(room, doors, rng), config.bedroomSeeds);
    }
  }

  const extraPrices = rooms
    .slice(pathLength)
    .map((room) => doors.find((d) => d.to === room.id)!.price);
  // Every room after the start costs the same, and the last one has the big door.
  const costs = rooms
    .slice(0, pathLength)
    .map((_, i) => (i < pathLength - 1 ? roomPrice : exitPrice));
  const pathCost = costs.reduce((sum, cost) => sum + cost, 0);
  const seedsOnPath = pathCost + spareSeeds(extraPrices, config.bedroomSeeds, rng);
  spreadSeeds(rooms.slice(0, pathLength), costs, seedsOnPath, doors, rng);

  return { level, seed, rooms, doors, gaps, spawn };
}

/**
 * Seeds on top of what the way out costs. Always enough for the most expensive extra room, but
 * with more extra rooms never enough for all of them, so there is something to choose.
 */
function spareSeeds(extraPrices: number[], bedroomSeeds: number, rng: Rng): number {
  const enoughForOne = Math.max(...extraPrices) - START_SEEDS;
  if (extraPrices.length === 1) return enoughForOne + rng.int(2, 5);
  const enoughForAll = extraPrices.reduce((sum, price) => sum + price, 0) - START_SEEDS;
  const tooFew = enoughForAll - bedroomSeeds - 1;
  return rng.int(enoughForOne, Math.min(tooFew, enoughForOne + 14));
}

/**
 * Divides seeds over the rooms on the way out, as evenly as possible. `costs[i]` is the price of
 * the next door in room i; seeds found up to there always pay for all doors so far.
 */
function spreadSeeds(way: Room[], costs: number[], total: number, doors: Door[], rng: Rng): void {
  const spots = way.map((room) => (room.kind === 'empty' ? [] : seedSpots(room, doors, rng)));
  const amounts = way.map(() => 0);
  let left = total;
  const addToEmptiest = (until: number) => {
    let best = -1;
    for (let i = 0; i <= until; i++) {
      if (amounts[i]! >= spots[i]!.length) continue;
      if (best < 0 || amounts[i]! < amounts[best]!) best = i;
    }
    if (best < 0) throw new Error('The house has no space for all seeds');
    amounts[best]!++;
    left--;
  };

  let needed = 0;
  let found = 0;
  way.forEach((_, i) => {
    needed += costs[i]!;
    for (; found < needed; found++) addToEmptiest(i);
  });
  while (left > 0) addToEmptiest(way.length - 1);
  way.forEach((room, i) => scatterSeeds(room, spots[i]!, amounts[i]!));
}

/** Doors from the start room to the way out, in order. */
export function exitPath(house: House): Door[] {
  const path: Door[] = [];
  let door = house.doors.find((d) => d.to === null);
  while (door) {
    path.unshift(door);
    const from: number = door.from;
    door = house.doors.find((d) => d.to === from);
  }
  return path;
}

/** Puts the rooms in a random place: first the way out as one long path, then the extra rooms. */
function makePlan(pathLength: number, roomCount: number, rng: Rng): Plan {
  const { downstairs, upstairs } = rng.pick(SHAPES[roomCount]!);
  const free: Cell[] = [
    ...upstairs.map((column) => ({ column, row: 0 })),
    ...downstairs.map((column) => ({ column, row: 1 })),
  ];

  const place = (cells: Cell[], links: Plan['links']): Plan | null => {
    const id = cells.length;
    if (id === roomCount) {
      // There is something to choose from the very first room.
      return links.filter(([from]) => from === START).length > 1 ? { cells, links } : null;
    }
    const parents =
      id === 0 ? [null] : id < pathLength ? [id - 1] : cells.slice(0, pathLength).keys();
    const options = [...parents].flatMap((parent) =>
      free
        .filter((cell) => !cells.includes(cell))
        .filter((cell) => parent === null || areNeighbours(cells[parent]!, cell))
        .map((cell) => ({ parent, cell })),
    );
    for (const { parent, cell } of rng.shuffle(options)) {
      const nextLinks = parent === null ? links : [...links, [parent, id] as [number, number]];
      const plan = place([...cells, cell], nextLinks);
      if (plan) return plan;
    }
    return null;
  };

  const plan = place([], []);
  if (!plan) throw new Error(`No house possible with ${roomCount} rooms`);
  return plan;
}

function areNeighbours(a: Cell, b: Cell): boolean {
  return Math.abs(a.column - b.column) + Math.abs(a.row - b.row) === 1;
}

function makeDoor(from: Room, to: Room, price: number, rng: Rng): Door {
  const ledgeY = floorY(from) - LEDGE_HEIGHT;
  const base = { id: `door-${to.id}`, from: from.id, to: to.id, price };

  if (from.row === to.row) {
    const right = to.column > from.column;
    const wallX = (right ? to.column : from.column) * CELL_W - WALL / 2;
    const ledgeX = right ? wallX - LEDGE_WIDTH : wallX + WALL;
    return {
      ...base,
      direction: right ? 'right' : 'left',
      opening: { x: wallX, y: ledgeY - OPENING_HEIGHT, w: WALL, h: OPENING_HEIGHT },
      ledge: { x: ledgeX, y: ledgeY, w: LEDGE_WIDTH },
      bowl: { x: right ? ledgeX + 28 : ledgeX + LEDGE_WIDTH - 28, y: ledgeY },
    };
  }

  const up = to.row < from.row;
  const onLeft = rng.next() < 0.5;
  const cellX = from.column * CELL_W;
  const ledgeX = cellX + (onLeft ? 315 : 355);
  return {
    ...base,
    direction: up ? 'up' : 'down',
    opening: {
      x: cellX + (onLeft ? 250 : 550) - HATCH_WIDTH / 2,
      y: Math.max(from.row, to.row) * CELL_H - WALL / 2,
      w: HATCH_WIDTH,
      h: WALL,
    },
    ledge: { x: ledgeX, y: ledgeY, w: LEDGE_WIDTH },
    bowl: { x: onLeft ? ledgeX + LEDGE_WIDTH - 28 : ledgeX + 28, y: ledgeY },
  };
}

function makeExit(room: Room, doors: Door[], price: number, rng: Rng): Door {
  const blocked = reservedAreas(room, doors);
  const options = [215, 585]
    .map((x) => ({
      x: room.column * CELL_W + x - EXIT_SIZE.w / 2,
      y: floorY(room) - EXIT_SIZE.h,
      ...EXIT_SIZE,
    }))
    .filter((opening) => !blocked.some((area) => overlaps(opening, area)));
  const opening = rng.pick(options);
  const ledge = {
    x: opening.x + (opening.w - LEDGE_WIDTH) / 2,
    y: floorY(room) - LEDGE_HEIGHT,
    w: LEDGE_WIDTH,
  };
  return {
    id: 'exit',
    from: room.id,
    to: null,
    direction: 'out',
    price,
    opening,
    ledge,
    bowl: { x: ledge.x + 28, y: ledge.y },
  };
}

function makeGaps(
  rooms: Room[],
  pathLength: number,
  doors: Door[],
  amount: number,
  rng: Rng,
): Gap[] {
  /** A shortcut may skip a part of the way out, but never everything from start to big door. */
  const isFair = (a: number, b: number) =>
    Math.abs(a - b) <= 3 && !(Math.min(a, b) === START && Math.max(a, b) === pathLength - 1);
  const isExtra = (id: number) => id >= pathLength;
  const candidates = rooms.flatMap((left) =>
    rooms
      .filter((right) => right.row === left.row && right.column === left.column + 1)
      .filter(
        (right) =>
          !doors.some((d) => [d.from, d.to].includes(left.id) && [d.from, d.to].includes(right.id)),
      )
      .filter(({ id }) => isExtra(left.id) || isExtra(id) || isFair(left.id, id))
      .map((right) => ({ left, right })),
  );
  return rng
    .shuffle(candidates)
    .slice(0, amount)
    .map(({ left, right }) => {
      const opening = {
        x: right.column * CELL_W - WALL / 2,
        y: floorY(left) - GAP_HEIGHT,
        w: WALL,
        h: GAP_HEIGHT,
      };
      left.gaps.push(opening);
      right.gaps.push(opening);
      return { between: [left.id, right.id], opening };
    });
}

/** Places that must stay free of furniture so every door can be reached. */
function reservedAreas(room: Room, doors: Door[]): Rect[] {
  const areas: Rect[] = [];
  for (const door of doors) {
    if (door.from === room.id) {
      // Room to land, the ledge itself and the price board below it.
      areas.push({ x: door.ledge.x, y: door.ledge.y - 70, w: door.ledge.w, h: 150 });
    }
    if (door.from !== room.id && door.to !== room.id) continue;
    const { x, y, w, h } = door.opening;
    if (door.direction === 'out') areas.push(door.opening);
    else if (door.direction === 'left' || door.direction === 'right') {
      areas.push({ x: x - 100, y, w: w + 200, h });
    } else areas.push({ x: x - 5, y: y - 210, w: w + 10, h: h + 310 });
  }
  for (const { x, y, w, h } of room.gaps)
    areas.push({ x: x - 70, y: y - 20, w: w + 140, h: h + 20 });
  return areas;
}

/** Hole in the floor of a room, where nothing can lie or walk. */
export function hatchInFloor(room: Room, doors: Door[]): Rect | undefined {
  return doors.find(
    (d) =>
      (d.from === room.id || d.to === room.id) &&
      (d.direction === 'up' || d.direction === 'down') &&
      d.opening.y >= floorY(room),
  )?.opening;
}

function itemRect(item: Furniture): Rect {
  const { w, h } = furnitureSpec(item.kind);
  return { x: item.x, y: item.y, w, h };
}

function placeOnFloor(
  room: Room,
  doors: Door[],
  kinds: readonly FurnitureKind[],
  rng: Rng,
  gap = 24,
): void {
  const blocked = reservedAreas(room, doors);
  for (const kind of kinds) {
    const { w, h } = furnitureSpec(kind);
    const spots: Furniture[] = [];
    for (let x = room.rect.x + 8; x + w <= room.rect.x + room.rect.w - 8; x += 12) {
      const item = { kind, x, y: floorY(room) - h };
      const rect = itemRect(item);
      if (blocked.some((area) => overlaps(rect, area))) continue;
      if (room.furniture.some((other) => overlaps(rect, itemRect(other), gap))) continue;
      spots.push(item);
    }
    if (spots.length > 0) room.furniture.push(rng.pick(spots));
  }
}

function placeOnWall(
  room: Room,
  doors: Door[],
  kind: FurnitureKind,
  heights: [min: number, max: number],
  gap: number,
  rng: Rng,
): Furniture | undefined {
  const blocked = reservedAreas(room, doors);
  const { w } = furnitureSpec(kind);
  const spots: Furniture[] = [];
  for (let height = heights[0]; height <= heights[1]; height += 15) {
    for (let x = room.rect.x + 20; x + w <= room.rect.x + room.rect.w - 20; x += 20) {
      const item = { kind, x, y: floorY(room) - height };
      const rect = itemRect(item);
      if (blocked.some((area) => overlaps(rect, area, 8))) continue;
      if (room.furniture.some((other) => overlaps(rect, itemRect(other), gap))) continue;
      spots.push(item);
    }
  }
  if (spots.length === 0) return undefined;
  const item = rng.pick(spots);
  room.furniture.push(item);
  return item;
}

function decorate(room: Room, doors: Door[], amount: number, rng: Rng): void {
  for (const kind of rng.shuffle(WALL_DECORATION).slice(0, amount)) {
    placeOnWall(room, doors, kind, [260, 370], 16, rng);
  }
}

function furnishStart(room: Room, doors: Door[], { furniture }: LevelConfig, rng: Rng): Point {
  const window = placeOnWall(room, doors, 'window', [320, 370], 16, rng);
  // Water in the first room, so a duck always has a place to rest.
  const items = rng.shuffle(FLOOR_ITEMS).slice(0, furniture.start - 1);
  placeOnFloor(room, doors, [rng.pick(['bathtub', 'fishtank'] as const), ...items], rng);
  placeOnWall(room, doors, 'shelf', [200, 330], 45, rng);
  decorate(room, doors, 1, rng);
  return window
    ? { x: window.x + 55, y: window.y + 68 }
    : { x: room.rect.x + room.rect.w / 2, y: room.rect.y + 110 };
}

function furnishNormal(
  room: Room,
  doors: Door[],
  config: LevelConfig,
  isLoud: boolean,
  rng: Rng,
): void {
  const { furniture, fireplaces } = config;
  // A speaker is enough to watch: no cat and no fire in the same room.
  if (isLoud) placeOnFloor(room, doors, ['speaker'], rng);
  else room.cat = catRange(room, doors);
  if (!isLoud && fireplaces) placeOnFloor(room, doors, ['fireplace'], rng);
  placeOnFloor(room, doors, rng.shuffle(FLOOR_ITEMS).slice(0, furniture.normal), rng);
  for (let i = 0; i < furniture.shelves; i++) {
    placeOnWall(room, doors, 'shelf', [270, 345], 40, rng);
  }
  decorate(room, doors, 1, rng);
}

function furnishKitchen(room: Room, doors: Door[], { kitchenCat }: LevelConfig, rng: Rng): void {
  if (kitchenCat) room.cat = catRange(room, doors);
  const items = rng.shuffle(['counter', 'fridge', 'stool', 'table'] as const);
  placeOnFloor(room, doors, ['stove', ...items], rng);
  placeOnWall(room, doors, 'shelf', [270, 345], 40, rng);
  decorate(room, doors, 1, rng);
}

function furnishBedroom(room: Room, doors: Door[], rng: Rng): void {
  placeOnFloor(room, doors, ['bed', ...rng.shuffle(['lamp', 'cabinet', 'bathtub'] as const)], rng);
  decorate(room, doors, 2, rng);
}

function fillSurprise(room: Room, doors: Door[], rng: Rng): void {
  const kind = pickSurprise(rng);
  const item = { x: room.rect.x + room.rect.w / 2, y: floorY(room) - 150 };
  room.surprise = { kind, item, bonusSeeds: [] };
  if (kind === 'bed') placeOnFloor(room, doors, ['bed'], rng);
  if (kind === 'trap') room.cat = catRange(room, doors);
  if (kind === 'treasure') {
    placeOnFloor(room, doors, ['chest'], rng);
    room.surprise.bonusSeeds = seedSpots(room, doors, rng)
      .slice(0, TREASURE_SEEDS)
      .map((spot, i) => ({ id: `bonus-${room.id}-${i}`, ...spot }));
  }
}

function pickSurprise(rng: Rng): SurpriseKind {
  let roll = rng.next() * SURPRISES.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [kind, weight] of SURPRISES) {
    roll -= weight;
    if (roll < 0) return kind;
  }
  return 'treasure';
}

function catRange(room: Room, doors: Door[]): { minX: number; maxX: number } {
  const margin = 50;
  const left = room.rect.x + margin;
  const right = room.rect.x + room.rect.w - margin;
  const hatch = hatchInFloor(room, doors);
  if (!hatch) return { minX: left, maxX: right };
  return hatch.x - left > right - (hatch.x + hatch.w)
    ? { minX: left, maxX: hatch.x - margin }
    : { minX: hatch.x + hatch.w + margin, maxX: right };
}

function seedSpots(room: Room, doors: Door[], rng: Rng): Point[] {
  const spots: Point[] = [];
  const hatch = hatchInFloor(room, doors);
  for (let x = room.rect.x + 30; x <= room.rect.x + room.rect.w - 30; x += 20) {
    if (hatch && x > hatch.x - 20 && x < hatch.x + hatch.w + 20) continue;
    spots.push({ x, y: floorY(room) - 14 });
  }
  for (const item of room.furniture) {
    const perch = perchOf(item);
    if (!perch) continue;
    for (let x = perch.x + 14; x <= perch.x + perch.w - 14; x += 24) {
      spots.push({ x, y: perch.y - 14 });
    }
  }
  const free = spots.filter((spot) => contains(room.rect, spot));
  return rng.shuffle(free);
}

function scatterSeeds(room: Room, spots: Point[], amount: number): void {
  if (spots.length < amount) throw new Error(`Room ${room.id} has no space for ${amount} seeds`);
  room.seeds = spots.slice(0, amount).map((spot, i) => ({ id: `seed-${room.id}-${i}`, ...spot }));
}

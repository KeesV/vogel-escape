import type { CatSettings } from './cat';
import type { HeatSettings } from './heat';
import type { RoomKind } from './house';

export const MAX_LIVES = 3;
export const START_SEEDS = 5;

export const ENERGY = {
  max: 100,
  flyDrainPerSecond: 3,
  turboCost: 7,
  megaTurboCost: 14,
  flyingSeedCost: 10,
  perchGainPerSecond: 9,
  /** Sitting only helps a little; a full battery needs a bed. */
  perchLimit: 50,
  bedGainPerSecond: 40,
  tiredBelow: 25,
  secondsPerLifeWhenEmpty: 5,
} as const;

export const HIT_PROTECTION_SECONDS = 2;
export const SUPERPOWER_SECONDS = 30;
export const TREASURE_SEEDS = 15;
/** Reward for beating a cat for the first time. */
export const CAT_SEEDS = 2;
export const SEED_RAIN_COUNT = 14;
/** In a present when there are no clothes in it. */
export const PRESENT_SEEDS = 10;
/** Part of the normal energy that flying costs with sneakers on. */
export const LIGHT_FEET_FACTOR = 0.7;

/** Rooms that are not on the way out, so the player may skip them. */
export type ExtraRoom = 'bedroom' | 'surprise';

export interface LevelConfig {
  /** Rooms from the start to the big door, in order. */
  wayOut: readonly RoomKind[];
  extras: readonly ExtraRoom[];
  roomPrice: [min: number, max: number];
  surpriseSurcharge: number;
  exitPrice: [min: number, max: number];
  bedroomSeeds: number;
  /** Pieces of furniture and shelves: fewer means fewer places to rest. */
  furniture: { start: number; normal: number; shelves: number };
  cat: CatSettings;
  heat: HeatSettings;
  /** Whether normal rooms have a fireplace. */
  fireplaces: boolean;
  /** Whether a cat walks around in the kitchen too. */
  kitchenCat: boolean;
  /** Small gaps between rooms, that only the sparrow fits through. */
  gaps: number;
}

const SHORT_WAY: readonly RoomKind[] = ['start', 'empty', 'normal'];
const NO_FIRE = {
  heat: { calm: 1, warning: 1, hot: 1 },
  fireplaces: false,
  kitchenCat: false,
} as const;

const LEVELS: readonly LevelConfig[] = [
  {
    wayOut: SHORT_WAY,
    extras: ['bedroom'],
    roomPrice: [6, 7],
    surpriseSurcharge: 0,
    exitPrice: [14, 16],
    bedroomSeeds: 3,
    furniture: { start: 5, normal: 5, shelves: 2 },
    gaps: 0,
    cat: { walkSpeed: 50, sight: 190, crouchSeconds: 0.8, restSeconds: 2, sleepSeconds: 10 },
    ...NO_FIRE,
  },
  {
    wayOut: SHORT_WAY,
    extras: ['surprise'],
    roomPrice: [7, 8],
    surpriseSurcharge: 4,
    exitPrice: [16, 18],
    bedroomSeeds: 0,
    furniture: { start: 5, normal: 4, shelves: 2 },
    gaps: 0,
    cat: { walkSpeed: 60, sight: 210, crouchSeconds: 0.7, restSeconds: 1.7, sleepSeconds: 9.5 },
    ...NO_FIRE,
  },
  {
    wayOut: SHORT_WAY,
    extras: ['bedroom', 'surprise'],
    roomPrice: [7, 9],
    surpriseSurcharge: 5,
    exitPrice: [18, 21],
    bedroomSeeds: 3,
    furniture: { start: 4, normal: 4, shelves: 2 },
    gaps: 1,
    cat: { walkSpeed: 70, sight: 230, crouchSeconds: 0.6, restSeconds: 1.4, sleepSeconds: 9 },
    ...NO_FIRE,
  },
  {
    wayOut: SHORT_WAY,
    extras: ['bedroom', 'surprise'],
    roomPrice: [8, 10],
    surpriseSurcharge: 5,
    exitPrice: [20, 23],
    bedroomSeeds: 3,
    furniture: { start: 4, normal: 3, shelves: 1 },
    gaps: 1,
    cat: { walkSpeed: 82, sight: 250, crouchSeconds: 0.52, restSeconds: 1.2, sleepSeconds: 8.5 },
    ...NO_FIRE,
  },
  {
    wayOut: SHORT_WAY,
    extras: ['bedroom', 'surprise'],
    roomPrice: [9, 11],
    surpriseSurcharge: 6,
    exitPrice: [22, 25],
    bedroomSeeds: 3,
    furniture: { start: 3, normal: 3, shelves: 1 },
    gaps: 1,
    cat: { walkSpeed: 102, sight: 285, crouchSeconds: 0.42, restSeconds: 0.9, sleepSeconds: 8 },
    ...NO_FIRE,
  },
  // The first kitchen. The cat is a bit easier here, because the fire is new.
  {
    wayOut: ['start', 'empty', 'kitchen', 'normal'],
    extras: ['bedroom', 'surprise'],
    roomPrice: [9, 10],
    surpriseSurcharge: 6,
    exitPrice: [22, 25],
    bedroomSeeds: 3,
    furniture: { start: 4, normal: 3, shelves: 1 },
    gaps: 1,
    cat: { walkSpeed: 82, sight: 250, crouchSeconds: 0.52, restSeconds: 1.2, sleepSeconds: 7.5 },
    heat: { calm: 3.2, warning: 1, hot: 1.2 },
    fireplaces: false,
    kitchenCat: false,
  },
  {
    wayOut: ['start', 'kitchen', 'empty', 'normal'],
    extras: ['bedroom', 'surprise'],
    roomPrice: [9, 11],
    surpriseSurcharge: 6,
    exitPrice: [23, 26],
    bedroomSeeds: 3,
    furniture: { start: 4, normal: 3, shelves: 1 },
    gaps: 1,
    cat: { walkSpeed: 90, sight: 260, crouchSeconds: 0.48, restSeconds: 1.1, sleepSeconds: 7.25 },
    heat: { calm: 3, warning: 0.95, hot: 1.3 },
    fireplaces: true,
    kitchenCat: false,
  },
  {
    wayOut: ['start', 'empty', 'kitchen', 'normal'],
    extras: ['bedroom', 'surprise', 'surprise'],
    roomPrice: [10, 11],
    surpriseSurcharge: 6,
    exitPrice: [24, 27],
    bedroomSeeds: 3,
    furniture: { start: 4, normal: 3, shelves: 1 },
    gaps: 1,
    cat: { walkSpeed: 96, sight: 270, crouchSeconds: 0.45, restSeconds: 1, sleepSeconds: 7 },
    heat: { calm: 2.8, warning: 0.9, hot: 1.4 },
    fireplaces: true,
    kitchenCat: false,
  },
  {
    wayOut: ['start', 'normal', 'empty', 'kitchen', 'normal'],
    extras: ['bedroom', 'surprise'],
    roomPrice: [10, 11],
    surpriseSurcharge: 7,
    exitPrice: [26, 29],
    bedroomSeeds: 3,
    furniture: { start: 4, normal: 3, shelves: 1 },
    gaps: 2,
    cat: { walkSpeed: 100, sight: 280, crouchSeconds: 0.43, restSeconds: 0.95, sleepSeconds: 6.75 },
    heat: { calm: 2.6, warning: 0.85, hot: 1.5 },
    fireplaces: true,
    kitchenCat: false,
  },
  {
    wayOut: ['start', 'kitchen', 'empty', 'normal', 'normal'],
    extras: ['bedroom', 'surprise'],
    roomPrice: [10, 12],
    surpriseSurcharge: 7,
    exitPrice: [27, 30],
    bedroomSeeds: 3,
    furniture: { start: 3, normal: 3, shelves: 1 },
    gaps: 2,
    cat: { walkSpeed: 105, sight: 285, crouchSeconds: 0.42, restSeconds: 0.9, sleepSeconds: 6.5 },
    heat: { calm: 2.5, warning: 0.8, hot: 1.5 },
    fireplaces: true,
    kitchenCat: false,
  },
  {
    wayOut: ['start', 'normal', 'empty', 'kitchen', 'normal'],
    extras: ['bedroom', 'surprise', 'surprise'],
    roomPrice: [11, 12],
    surpriseSurcharge: 7,
    exitPrice: [28, 31],
    bedroomSeeds: 3,
    furniture: { start: 3, normal: 3, shelves: 1 },
    gaps: 2,
    cat: { walkSpeed: 108, sight: 290, crouchSeconds: 0.41, restSeconds: 0.9, sleepSeconds: 6.25 },
    heat: { calm: 2.4, warning: 0.75, hot: 1.6 },
    fireplaces: true,
    kitchenCat: true,
  },
  {
    wayOut: ['start', 'kitchen', 'normal', 'empty', 'normal'],
    extras: ['bedroom', 'surprise', 'surprise'],
    roomPrice: [11, 13],
    surpriseSurcharge: 7,
    exitPrice: [30, 33],
    bedroomSeeds: 3,
    furniture: { start: 3, normal: 3, shelves: 1 },
    gaps: 2,
    cat: { walkSpeed: 112, sight: 295, crouchSeconds: 0.4, restSeconds: 0.85, sleepSeconds: 6 },
    heat: { calm: 2.2, warning: 0.7, hot: 1.7 },
    fireplaces: true,
    kitchenCat: true,
  },
];

export const LAST_LEVEL = LEVELS.length;

export function levelConfig(level: number): LevelConfig {
  const config = LEVELS[level - 1];
  if (!config) throw new Error(`Level ${level} does not exist yet`);
  return config;
}

import type { CatSettings } from './cat';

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
export const SEED_RAIN_COUNT = 14;
/** In a present when there are no clothes in it. */
export const PRESENT_SEEDS = 10;
/** Part of the normal energy that flying costs with sneakers on. */
export const LIGHT_FEET_FACTOR = 0.7;

/** Rooms that are not on the way out, so the player may skip them. */
export type ExtraRoom = 'bedroom' | 'surprise';

export interface LevelConfig {
  extras: ExtraRoom[];
  roomPrice: [min: number, max: number];
  surpriseSurcharge: number;
  exitPrice: [min: number, max: number];
  bedroomSeeds: number;
  /** Pieces of furniture and shelves: fewer means fewer places to rest. */
  furniture: { start: number; normal: number; shelves: number };
  cat: CatSettings;
}

const LEVELS: readonly LevelConfig[] = [
  {
    extras: ['bedroom'],
    roomPrice: [6, 7],
    surpriseSurcharge: 0,
    exitPrice: [14, 16],
    bedroomSeeds: 3,
    furniture: { start: 5, normal: 5, shelves: 2 },
    cat: { walkSpeed: 50, sight: 190, crouchSeconds: 0.8, restSeconds: 2 },
  },
  {
    extras: ['surprise'],
    roomPrice: [7, 8],
    surpriseSurcharge: 4,
    exitPrice: [16, 18],
    bedroomSeeds: 0,
    furniture: { start: 5, normal: 4, shelves: 2 },
    cat: { walkSpeed: 60, sight: 210, crouchSeconds: 0.7, restSeconds: 1.7 },
  },
  {
    extras: ['bedroom', 'surprise'],
    roomPrice: [7, 9],
    surpriseSurcharge: 5,
    exitPrice: [18, 21],
    bedroomSeeds: 3,
    furniture: { start: 4, normal: 4, shelves: 2 },
    cat: { walkSpeed: 70, sight: 230, crouchSeconds: 0.6, restSeconds: 1.4 },
  },
  {
    extras: ['bedroom', 'surprise'],
    roomPrice: [8, 10],
    surpriseSurcharge: 5,
    exitPrice: [20, 23],
    bedroomSeeds: 3,
    furniture: { start: 4, normal: 3, shelves: 1 },
    cat: { walkSpeed: 82, sight: 250, crouchSeconds: 0.52, restSeconds: 1.2 },
  },
  {
    extras: ['bedroom', 'surprise'],
    roomPrice: [9, 11],
    surpriseSurcharge: 6,
    exitPrice: [22, 25],
    bedroomSeeds: 3,
    furniture: { start: 3, normal: 3, shelves: 1 },
    cat: { walkSpeed: 102, sight: 285, crouchSeconds: 0.42, restSeconds: 0.9 },
  },
];

export const LAST_LEVEL = LEVELS.length;

export function levelConfig(level: number): LevelConfig {
  const config = LEVELS[level - 1];
  if (!config) throw new Error(`Level ${level} does not exist yet`);
  return config;
}

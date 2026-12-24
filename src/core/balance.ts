export const MAX_LIVES = 3;
export const START_SEEDS = 5;

export const ENERGY = {
  max: 100,
  flyDrainPerSecond: 3,
  turboCost: 7,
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

export interface LevelConfig {
  roomPrice: [min: number, max: number];
  surpriseSurcharge: number;
  exitPrice: [min: number, max: number];
  bedroomSeeds: number;
}

const LEVELS: Record<number, LevelConfig> = {
  1: { roomPrice: [7, 9], surpriseSurcharge: 5, exitPrice: [18, 22], bedroomSeeds: 3 },
};

export function levelConfig(level: number): LevelConfig {
  const config = LEVELS[level];
  if (!config) throw new Error(`Level ${level} does not exist yet`);
  return config;
}

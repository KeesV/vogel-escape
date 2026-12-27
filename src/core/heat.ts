/** When a fire is calm, glows as a warning, and shoots out flames. */
export type HeatPhase = 'calm' | 'warning' | 'hot';

/** Seconds of every phase; differs per level. */
export type HeatSettings = Record<HeatPhase, number>;

export interface HeatState {
  phase: HeatPhase;
  /** How far this phase is, from 0 to 1. */
  progress: number;
}

/** A fire repeats the same rhythm forever, so a player can learn it. */
export function heatAt(time: number, { calm, warning, hot }: HeatSettings): HeatState {
  const t = time % (calm + warning + hot);
  if (t < calm) return { phase: 'calm', progress: t / calm };
  if (t < calm + warning) return { phase: 'warning', progress: (t - calm) / warning };
  return { phase: 'hot', progress: (t - calm - warning) / hot };
}

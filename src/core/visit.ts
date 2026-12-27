import { MAX_LIVES } from './balance';
import type { RunProgress } from './houseRun';

/** Everything about a house the bird is still in, to go on later in the same spot. */
export interface Visit extends RunProgress {
  /** Fingerprint of the house, because a new version of the game may build another one. */
  house: string;
  x: number;
  y: number;
  energy: number;
  lives: number;
  superpower: number;
  /** Rooms where the surprise was seen. */
  surprised: number[];
  /** Rooms where the heart, bolt or present was taken. */
  taken: number[];
  beatenCats: number[];
  brokenSpeakers: number[];
}

export function isVisit(data: unknown): data is Visit {
  if (typeof data !== 'object' || data === null) return false;
  const visit = data as Record<string, unknown>;
  const { deposits, lives, collected } = visit;
  const isAmount = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  return (
    typeof visit.house === 'string' &&
    [visit.x, visit.y].every(Number.isFinite) &&
    [visit.wallet, visit.energy, visit.superpower].every(isAmount) &&
    Number.isInteger(lives) &&
    (lives as number) > 0 &&
    (lives as number) <= MAX_LIVES &&
    Array.isArray(collected) &&
    collected.every((id) => typeof id === 'string') &&
    [visit.visited, visit.surprised, visit.taken, visit.beatenCats, visit.brokenSpeakers].every(
      (rooms) => Array.isArray(rooms) && rooms.every(Number.isInteger),
    ) &&
    typeof deposits === 'object' &&
    deposits !== null &&
    Object.values(deposits).every(isAmount)
  );
}

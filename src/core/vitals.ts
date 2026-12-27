import { ENERGY, HIT_PROTECTION_SECONDS, MAX_LIVES, SUPERPOWER_SECONDS } from './balance';

export type Activity = 'fly' | 'perch' | 'bed' | 'swim';

/** Energy and lives of the bird. */
export class Vitals {
  energy: number = ENERGY.max;
  lives = MAX_LIVES;
  superpower = 0;
  protection = 0;
  private emptyTime = 0;

  /** `flyingCost` is 1 for a normal bird, and less for one that gets tired more slowly. */
  constructor(private readonly flyingCost = 1) {}

  get dead(): boolean {
    return this.lives <= 0;
  }

  get exhausted(): boolean {
    return this.energy <= 0;
  }

  get tired(): boolean {
    return this.energy < ENERGY.tiredBelow;
  }

  /** Seconds until the next life is lost, or null while there is no danger. */
  get secondsUntilLifeLost(): number | null {
    if (!this.exhausted || this.dead || this.superpower > 0) return null;
    return ENERGY.secondsPerLifeWhenEmpty - this.emptyTime;
  }

  /** Advances time and returns the number of lives lost to exhaustion. */
  update(dt: number, activity: Activity): number {
    if (this.dead) return 0;
    this.protection = Math.max(0, this.protection - dt);

    if (activity === 'bed' || activity === 'swim') {
      this.gain(ENERGY.bedGainPerSecond * dt, ENERGY.max);
    } else if (activity === 'perch') {
      this.gain(ENERGY.perchGainPerSecond * dt, ENERGY.perchLimit);
    }

    const poweredTime = Math.min(dt, this.superpower);
    this.superpower -= poweredTime;
    if (activity !== 'fly') {
      this.emptyTime = 0;
      return 0;
    }

    const flyTime = dt - poweredTime;
    const drain = ENERGY.flyDrainPerSecond * this.flyingCost;
    const timeToEmpty = this.energy / drain;
    if (flyTime < timeToEmpty) {
      this.energy -= flyTime * drain;
      return 0;
    }
    this.energy = 0;
    this.emptyTime += flyTime - timeToEmpty;

    let lost = 0;
    while (this.emptyTime >= ENERGY.secondsPerLifeWhenEmpty && !this.dead) {
      this.emptyTime -= ENERGY.secondsPerLifeWhenEmpty;
      this.lives--;
      lost++;
    }
    return lost;
  }

  /** Pays for a turbo flap; false when the bird is too tired for it. */
  turbo(cost: number = ENERGY.turboCost): boolean {
    if (this.superpower > 0) return true;
    if (this.energy < cost) return false;
    this.energy -= cost;
    return true;
  }

  /** A hazard costs exactly one life, followed by a short protection. */
  hit(): boolean {
    if (this.dead || this.protection > 0) return false;
    this.lives--;
    this.protection = HIT_PROTECTION_SECONDS;
    return true;
  }

  hitByFlyingSeed(): void {
    if (this.superpower > 0) return;
    this.energy = Math.max(0, this.energy - ENERGY.flyingSeedCost);
  }

  addLife(): boolean {
    if (this.dead || this.lives >= MAX_LIVES) return false;
    this.lives++;
    return true;
  }

  startSuperpower(): void {
    this.superpower = SUPERPOWER_SECONDS;
    this.emptyTime = 0;
  }

  private gain(amount: number, limit: number): void {
    if (this.energy < limit) this.energy = Math.min(limit, this.energy + amount);
  }
}

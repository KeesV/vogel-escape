import type { Point } from './geometry';

export const CAT = {
  /** Birds higher than this above the floor are left alone. */
  sightY: 235,
  jumpSeconds: 0.75,
  jumpHeight: 120,
  jumpReach: 200,
  height: 92,
  lives: 2,
  /** Time it is dizzy after a peck; it does nothing then and cannot be pecked again. */
  hurtSeconds: 1.5,
  /** How far a peck throws it back, and how long that takes. */
  knockBack: 90,
  knockBackSeconds: 0.3,
  /** How much faster than walking it runs away, and from how far. */
  fleeFactor: 2.6,
  fleeSight: 330,
} as const;

/** What makes a cat easy or hard; differs per level. */
export interface CatSettings {
  walkSpeed: number;
  /** How far away it notices a bird. */
  sight: number;
  /** How long it warns before it jumps. */
  crouchSeconds: number;
  restSeconds: number;
  /** A beaten cat sleeps this long and then gets up with all its lives. */
  sleepSeconds: number;
}

export type CatMode = 'walk' | 'crouch' | 'jump' | 'rest' | 'hurt' | 'beaten' | 'flee';

/** A cat that patrols the floor, crouches as a warning and then jumps at the bird. */
export class Cat {
  x: number;
  /** Height of the paws above the floor. */
  height = 0;
  facing: 1 | -1 = 1;
  mode: CatMode = 'walk';
  lives: number = CAT.lives;
  private time = 0;
  private jumpFrom = 0;
  private jumpTo = 0;
  private knock = 0;

  constructor(
    private readonly minX: number,
    private readonly maxX: number,
    private readonly settings: CatSettings,
    /** Whether it runs away from this bird instead of jumping at it. */
    private readonly isAfraid = false,
  ) {
    this.x = (minX + maxX) / 2;
  }

  /** Seconds until a beaten cat gets up, or null while it is on its feet. */
  get secondsUntilAwake(): number | null {
    return this.mode === 'beaten' ? this.settings.sleepSeconds - this.time : null;
  }

  /** A dizzy, beaten or frightened cat cannot hurt the bird. */
  get harmless(): boolean {
    return this.isAfraid || this.isDown;
  }

  /** Dizzy or asleep after a peck. */
  get isDown(): boolean {
    return this.mode === 'hurt' || this.mode === 'beaten';
  }

  /** A peck from a bird at `birdX` costs `power` lives; false when it does not count. */
  peck(birdX: number, power = 1): boolean {
    if (this.isDown) return false;
    this.lives = Math.max(0, this.lives - power);
    this.knock = birdX < this.x ? 1 : -1;
    this.facing = birdX < this.x ? -1 : 1;
    const { height } = this;
    this.switchTo(this.lives > 0 ? 'hurt' : 'beaten');
    this.height = height;
    return true;
  }

  /** `bird` is relative to the floor (y = height above it), or null when it is elsewhere. */
  update(dt: number, bird: Point | null): void {
    this.time += dt;
    if (this.isAfraid && !this.isDown) {
      this.beAfraid(dt, bird);
      return;
    }
    switch (this.mode) {
      case 'walk':
        this.walk(dt);
        if (bird && Math.abs(bird.x - this.x) < this.settings.sight && bird.y < CAT.sightY) {
          this.facing = bird.x < this.x ? -1 : 1;
          this.jumpTo = this.clampJump(bird.x);
          this.switchTo('crouch');
        }
        break;
      case 'crouch':
        if (this.time >= this.settings.crouchSeconds) {
          this.jumpFrom = this.x;
          this.switchTo('jump');
        }
        break;
      case 'jump': {
        const t = Math.min(1, this.time / CAT.jumpSeconds);
        this.x = this.jumpFrom + (this.jumpTo - this.jumpFrom) * t;
        this.height = 4 * CAT.jumpHeight * t * (1 - t);
        if (t >= 1) this.switchTo('rest');
        break;
      }
      case 'rest':
        if (this.time >= this.settings.restSeconds) this.switchTo('walk');
        break;
      case 'hurt':
        this.fallBack(dt);
        if (this.time >= CAT.hurtSeconds) this.switchTo('walk');
        break;
      case 'beaten':
        this.fallBack(dt);
        if (this.time >= this.settings.sleepSeconds) {
          this.lives = CAT.lives;
          this.switchTo('walk');
        }
    }
  }

  private fallBack(dt: number): void {
    this.height = Math.max(0, this.height - 400 * dt);
    if (this.time > CAT.knockBackSeconds) return;
    const x = this.x + (this.knock * CAT.knockBack * dt) / CAT.knockBackSeconds;
    this.x = Math.min(this.maxX, Math.max(this.minX, x));
  }

  private beAfraid(dt: number, bird: Point | null): void {
    if (!bird || Math.abs(bird.x - this.x) > CAT.fleeSight) {
      if (this.mode !== 'walk') this.switchTo('walk');
      this.walk(dt);
      return;
    }
    if (this.mode !== 'flee') this.switchTo('flee');
    this.facing = bird.x < this.x ? 1 : -1;
    const x = this.x + this.facing * this.settings.walkSpeed * CAT.fleeFactor * dt;
    this.x = Math.min(this.maxX, Math.max(this.minX, x));
  }

  private walk(dt: number): void {
    this.x += this.facing * this.settings.walkSpeed * dt;
    if (this.x >= this.maxX) this.facing = -1;
    if (this.x <= this.minX) this.facing = 1;
    this.x = Math.min(this.maxX, Math.max(this.minX, this.x));
  }

  private clampJump(x: number): number {
    const reach = Math.min(this.x + CAT.jumpReach, Math.max(this.x - CAT.jumpReach, x));
    return Math.min(this.maxX, Math.max(this.minX, reach));
  }

  private switchTo(mode: CatMode): void {
    this.mode = mode;
    this.time = 0;
    this.height = 0;
  }
}

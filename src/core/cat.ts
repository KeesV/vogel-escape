import type { Point } from './geometry';

export const CAT = {
  /** Birds higher than this above the floor are left alone. */
  sightY: 235,
  jumpSeconds: 0.75,
  jumpHeight: 120,
  jumpReach: 200,
  height: 92,
} as const;

/** What makes a cat easy or hard; differs per level. */
export interface CatSettings {
  walkSpeed: number;
  /** How far away it notices a bird. */
  sight: number;
  /** How long it warns before it jumps. */
  crouchSeconds: number;
  restSeconds: number;
}

export type CatMode = 'walk' | 'crouch' | 'jump' | 'rest';

/** A cat that patrols the floor, crouches as a warning and then jumps at the bird. */
export class Cat {
  x: number;
  /** Height of the paws above the floor. */
  height = 0;
  facing: 1 | -1 = 1;
  mode: CatMode = 'walk';
  private time = 0;
  private jumpFrom = 0;
  private jumpTo = 0;

  constructor(
    private readonly minX: number,
    private readonly maxX: number,
    private readonly settings: CatSettings,
  ) {
    this.x = (minX + maxX) / 2;
  }

  /** `bird` is relative to the floor (y = height above it), or null when it is elsewhere. */
  update(dt: number, bird: Point | null): void {
    this.time += dt;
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
    }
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

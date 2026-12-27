import type { Point } from './geometry';

export const SPEAKER = {
  /** Blows with a hammer before it is broken. */
  strength: 3,
  /** How fast a wave spreads, a bit slower than the slowest bird flies. */
  waveSpeed: 175,
  /** Every wave has loud and silent parts, that take turns. */
  parts: 5,
  firstRadius: 45,
  /** How close to a wave the middle of the bird has to be to be hit. */
  hitDistance: 17,
  /** The edge of a loud part does nothing, so a near miss is a miss. */
  hitMargin: 0.12,
} as const;

/** What makes a speaker easy or hard; differs per level. */
export interface SpeakerSettings {
  /** Seconds without waves. */
  quiet: number;
  /** Seconds it shakes as a warning. */
  warning: number;
  /** Waves in a row, and the seconds between them. */
  waves: number;
  interval: number;
  /** How far a wave gets. */
  reach: number;
}

export interface Wave {
  radius: number;
  /** Which parts are loud: the first, third and fifth, or the ones in between. */
  startsLoud: boolean;
}

/** A speaker that sends out rings of sound with holes in them, as long as the bird is near. */
export class Speaker {
  waves: Wave[] = [];
  strength: number = SPEAKER.strength;
  private time = 0;
  private sent = 0;
  private total = 0;

  constructor(private readonly settings: SpeakerSettings) {}

  get isBroken(): boolean {
    return this.strength <= 0;
  }

  get isWarning(): boolean {
    const { quiet, warning } = this.settings;
    return !this.isBroken && this.time >= quiet && this.time < quiet + warning;
  }

  break(): void {
    this.strength = 0;
    this.waves = [];
  }

  /** One blow; false when it was broken already. */
  smash(): boolean {
    if (this.isBroken) return false;
    this.strength--;
    if (this.isBroken) this.break();
    return true;
  }

  /** Starts quiet every time the bird comes in. Returns whether a new wave starts. */
  update(dt: number, isBirdNear: boolean): boolean {
    if (this.isBroken) return false;
    if (!isBirdNear) {
      this.time = this.sent = 0;
      this.waves = [];
      return false;
    }
    const { quiet, warning, waves, interval, reach } = this.settings;
    this.time += dt;
    for (const wave of this.waves) wave.radius += SPEAKER.waveSpeed * dt;
    this.waves = this.waves.filter((wave) => wave.radius < reach);

    if (this.time < quiet + warning + this.sent * interval) return false;
    this.waves.push({ radius: SPEAKER.firstRadius, startsLoud: this.total % 2 === 0 });
    this.total++;
    this.sent++;
    if (this.sent === waves) this.time = this.sent = 0;
    return true;
  }

  /** `bird` is relative to the middle of the speaker, with y down. */
  hits(bird: Point): boolean {
    const distance = Math.hypot(bird.x, bird.y);
    return this.waves.some(
      (wave) =>
        Math.abs(distance - wave.radius) < SPEAKER.hitDistance &&
        isLoudAt(wave, angleOf(bird) - SPEAKER.hitMargin) &&
        isLoudAt(wave, angleOf(bird) + SPEAKER.hitMargin),
    );
  }
}

/** From 0 on the right to half a circle on the left; everything below the middle counts as level. */
function angleOf({ x, y }: Point): number {
  return y >= 0 ? (x >= 0 ? 0 : Math.PI) : Math.atan2(-y, x);
}

export function isLoudAt(wave: Wave, angle: number): boolean {
  const part = Math.floor((angle / Math.PI) * SPEAKER.parts);
  const known = Math.min(SPEAKER.parts - 1, Math.max(0, part));
  return (known % 2 === 0) === wave.startsLoud;
}

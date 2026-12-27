import type Phaser from 'phaser';
import { SEED_RAIN_COUNT } from '../core/balance';
import type { Point } from '../core/geometry';
import { floorY, type Room } from '../core/house';
import { DEPTH } from './drawHouse';

const GRAVITY = 420;
const SECONDS_BETWEEN = 0.45;
const HIT_DISTANCE = 32;

interface FlyingSeed {
  image: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  hasHit: boolean;
}

type Hole = { x: number; w: number } | undefined;

/** Closest place on the floor that is not above a hole. */
function besideHole(x: number, hole: Hole): number {
  if (!hole || x <= hole.x - 15 || x >= hole.x + hole.w + 15) return x;
  return x < hole.x + hole.w / 2 ? hole.x - 20 : hole.x + hole.w + 20;
}

/** Where seed number `index` lies when the player comes back after the rain. */
export function fallenSeedSpot(room: Room, hole: Hole, index: number): Point {
  const { x, w } = room.rect;
  const spread = x + 40 + (index * (w - 80)) / (SEED_RAIN_COUNT - 1);
  return { x: besideHole(spread, hole), y: floorY(room) - 14 };
}

/** Seeds that are thrown through the surprise room and can be picked up once they lie still. */
export class SeedRain {
  private readonly flying: FlyingSeed[] = [];
  private thrown = 0;
  private wait = 1;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room,
    /** Hole in the floor where seeds must not land. */
    private readonly hole: Hole,
    private readonly onHit: () => void,
    private readonly onLanded: (image: Phaser.GameObjects.Image) => void,
  ) {}

  update(dt: number, bird: { x: number; y: number }): void {
    this.wait -= dt;
    if (this.wait <= 0 && this.thrown < SEED_RAIN_COUNT) {
      this.wait = SECONDS_BETWEEN;
      this.throwSeed(bird.x);
    }
    for (const seed of [...this.flying]) this.move(seed, dt, bird);
  }

  private throwSeed(birdX: number): void {
    const { x, y, w } = this.room.rect;
    const fromLeft = this.thrown % 2 === 0;
    this.thrown++;
    const startX = fromLeft ? x + 20 : x + w - 20;
    const image = this.scene.add.image(startX, y + 60 + Math.random() * 120, 'seed');
    image.setScale(0.6).setDepth(DEPTH.effect);
    const vx = (birdX - startX) * (0.6 + Math.random() * 0.6);
    this.flying.push({ image, vx, vy: -60 - Math.random() * 100, hasHit: false });
  }

  private move(seed: FlyingSeed, dt: number, bird: { x: number; y: number }): void {
    const { image } = seed;
    const { x, w } = this.room.rect;
    seed.vy += GRAVITY * dt;
    image.x += seed.vx * dt;
    image.y += seed.vy * dt;
    image.angle += seed.vx * dt * 2;
    if (image.x < x + 15 || image.x > x + w - 15) {
      image.x = Math.min(x + w - 15, Math.max(x + 15, image.x));
      seed.vx *= -0.5;
    }
    if (!seed.hasHit && Math.hypot(image.x - bird.x, image.y - bird.y) < HIT_DISTANCE) {
      seed.hasHit = true;
      seed.vx *= -0.4;
      this.onHit();
    }
    if (image.y >= floorY(this.room) - 14) this.land(seed);
  }

  private land(seed: FlyingSeed): void {
    const { image } = seed;
    this.flying.splice(this.flying.indexOf(seed), 1);
    image
      .setPosition(besideHole(image.x, this.hole), floorY(this.room) - 14)
      .setAngle(0)
      .setDepth(DEPTH.seed);
    this.onLanded(image);
  }
}

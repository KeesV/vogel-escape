import type Phaser from 'phaser';
import { CAT, Cat, type CatMode, type CatSettings } from '../core/cat';
import type { Rect } from '../core/geometry';
import { floorY, type Room } from '../core/house';
import type { GameAudio } from './audio';
import { DEPTH, label } from './drawHouse';

const SCALE = 0.46;
/** A sleeping cat starts to move this long before it gets up. */
const STIR_SECONDS = 1.2;
/** First it sees stars, then it sleeps. */
const STAR_SECONDS = 1;

const ANIMATION: Record<CatMode, string> = {
  walk: 'cat-walk',
  crouch: 'cat-idle',
  jump: 'cat-jump',
  rest: 'cat-idle',
  hurt: 'cat-hurt',
  beaten: 'cat-dead',
  flee: 'cat-walk',
};

/** Draws the cat of a room and lets it react to the bird. */
export class RoomCat {
  private readonly cat: Cat;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly warning: Phaser.GameObjects.Text;
  private readonly hearts: Phaser.GameObjects.Image[];
  private readonly stars: Phaser.GameObjects.Text;
  private readonly floor: number;
  private lastMode = '';

  constructor(
    scene: Phaser.Scene,
    readonly room: Room,
    range: { minX: number; maxX: number },
    private readonly settings: CatSettings,
    private readonly audio: GameAudio,
    isAfraid: boolean,
  ) {
    this.cat = new Cat(range.minX, range.maxX, settings, isAfraid);
    this.floor = floorY(room);
    this.sprite = scene.add.sprite(0, 0, 'cat-walk').setOrigin(0.5, 0.97).setScale(SCALE);
    this.sprite.setDepth(DEPTH.cat);
    this.warning = label(scene, 0, 0, '!', 44, '#e23d3d').setDepth(DEPTH.effect);
    this.warning.setStroke('#ffffff', 8);
    this.hearts = Array.from({ length: CAT.lives }, () =>
      scene.add.image(0, 0, 'heart').setDisplaySize(20, 18).setDepth(DEPTH.effect),
    );
    this.stars = label(scene, 0, 0, '★  ★  ★', 22, '#ffd23f').setDepth(DEPTH.effect);
    this.stars.setStroke('#3a2417', 5);
  }

  get x(): number {
    return this.cat.x;
  }

  get lives(): number {
    return this.cat.lives;
  }

  get harmless(): boolean {
    return this.cat.harmless;
  }

  get beaten(): boolean {
    return this.cat.mode === 'beaten';
  }

  peck(birdX: number, power: number): boolean {
    return this.cat.peck(birdX, power);
  }

  /** Smaller than the picture, so a near miss is a miss. */
  get hitBox(): Rect {
    return { x: this.cat.x - 26, y: this.floor - this.cat.height - 80, w: 52, h: 76 };
  }

  update(dt: number, bird: { x: number; y: number } | null): void {
    this.cat.update(dt, bird && { x: bird.x, y: this.floor - bird.y });
    const { mode, facing, height, x } = this.cat;
    if (mode !== this.lastMode) {
      this.lastMode = mode;
      if (mode === 'crouch') this.audio.play('meow', 0.7);
      if (mode === 'flee') this.audio.play('meow', 0.5, 1.7);
      this.sprite.play({ key: ANIMATION[mode], timeScale: mode === 'flee' ? 2.5 : 1 });
    }
    const crouching = mode === 'crouch';
    this.sprite.setPosition(x, this.floor - height).setFlipX(facing < 0);
    this.sprite.setScale(crouching ? SCALE * 1.1 : SCALE, crouching ? SCALE * 0.8 : SCALE);
    this.warning.setPosition(x, this.floor - CAT.height - 26).setVisible(crouching);

    this.hearts.forEach((heart, i) => {
      heart.setPosition(x - 12 + i * 24, this.floor - height - CAT.height - 14);
      heart.setVisible(!crouching && !this.beaten).setAlpha(i < this.cat.lives ? 1 : 0.25);
    });
    const spin = Math.sin(this.sprite.scene.time.now / 150);
    const awakeIn = this.cat.secondsUntilAwake;
    const asleep = awakeIn !== null && awakeIn < this.settings.sleepSeconds - STAR_SECONDS;
    this.stars.setText(asleep ? 'z z Z' : '★  ★  ★');
    const stirs = awakeIn !== null && awakeIn < STIR_SECONDS;
    this.sprite.setAngle(stirs ? spin * 5 : 0);
    this.stars.setPosition(x + spin * 8, this.floor - height - (this.beaten ? 62 : CAT.height));
    this.stars.setVisible(this.cat.isDown).setAngle(spin * 6);
    if (mode === 'hurt') this.hearts.forEach((heart) => (heart.y -= 18));
  }
}

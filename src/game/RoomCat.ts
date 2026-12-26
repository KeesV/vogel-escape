import type Phaser from 'phaser';
import { CAT, Cat, type CatSettings } from '../core/cat';
import type { Rect } from '../core/geometry';
import { floorY, type Room } from '../core/house';
import type { GameAudio } from './audio';
import { DEPTH, label } from './drawHouse';

const SCALE = 0.46;

/** Draws the cat of a room and lets it react to the bird. */
export class RoomCat {
  private readonly cat: Cat;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly warning: Phaser.GameObjects.Text;
  private readonly floor: number;
  private lastMode = '';

  constructor(
    scene: Phaser.Scene,
    readonly room: Room,
    range: { minX: number; maxX: number },
    settings: CatSettings,
    private readonly audio: GameAudio,
  ) {
    this.cat = new Cat(range.minX, range.maxX, settings);
    this.floor = floorY(room);
    this.sprite = scene.add.sprite(0, 0, 'cat-walk').setOrigin(0.5, 0.97).setScale(SCALE);
    this.sprite.setDepth(DEPTH.cat);
    this.warning = label(scene, 0, 0, '!', 44, '#e23d3d').setDepth(DEPTH.effect);
    this.warning.setStroke('#ffffff', 8);
  }

  get x(): number {
    return this.cat.x;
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
      this.sprite.play(mode === 'walk' ? 'cat-walk' : mode === 'jump' ? 'cat-jump' : 'cat-idle');
    }
    const crouching = mode === 'crouch';
    this.sprite.setPosition(x, this.floor - height).setFlipX(facing < 0);
    this.sprite.setScale(crouching ? SCALE * 1.1 : SCALE, crouching ? SCALE * 0.8 : SCALE);
    this.warning.setPosition(x, this.floor - CAT.height - 26).setVisible(crouching);
  }
}

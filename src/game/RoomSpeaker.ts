import type Phaser from 'phaser';
import { furnitureSpec, type Furniture } from '../core/furniture';
import type { Point, Rect } from '../core/geometry';
import type { Room } from '../core/house';
import { isLoudAt, Speaker, type SpeakerSettings } from '../core/speaker';
import type { GameAudio } from './audio';
import { DEPTH, label } from './drawHouse';

/** Waves are drawn as short lines, so they can stop at the walls. */
const LINES_PER_WAVE = 90;
const COLORS = [0xe23d3d, 0x7a3fc4];

/** Draws the speaker of a room and the waves that come out of it. */
export class RoomSpeaker {
  private readonly speaker: Speaker;
  private readonly picture: Phaser.GameObjects.Image;
  private readonly warning: Phaser.GameObjects.Text;
  private readonly waves: Phaser.GameObjects.Graphics;
  private readonly center: Point;
  private shake = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    readonly room: Room,
    private readonly item: Furniture,
    private readonly settings: SpeakerSettings,
    private readonly audio: GameAudio,
    /** Broken earlier, before the player went on in this house. */
    isBroken: boolean,
  ) {
    this.speaker = new Speaker(settings);
    const { w, h } = furnitureSpec(item.kind);
    this.center = { x: item.x + w / 2, y: item.y + h * 0.62 };
    this.picture = scene.add.image(item.x + w / 2, item.y + h, 'speaker').setOrigin(0.5, 1);
    this.picture.setDisplaySize(w, h).setDepth(DEPTH.furniture);
    this.warning = label(scene, this.center.x, item.y - 34, '!', 44, '#e23d3d');
    this.warning.setStroke('#ffffff', 8).setDepth(DEPTH.effect).setVisible(false);
    this.waves = scene.add.graphics().setDepth(DEPTH.effect);
    if (isBroken) {
      this.speaker.break();
      this.showBroken();
    }
  }

  get area(): Rect {
    const { w, h } = furnitureSpec(this.item.kind);
    return { x: this.item.x, y: this.item.y, w, h };
  }

  get isBroken(): boolean {
    return this.speaker.isBroken;
  }

  get strength(): number {
    return this.speaker.strength;
  }

  get x(): number {
    return this.center.x;
  }

  hits(bird: Point): boolean {
    return this.speaker.hits({ x: bird.x - this.center.x, y: bird.y - this.center.y });
  }

  /** One blow with the hammer; false when it was broken already. */
  smash(): boolean {
    if (!this.speaker.smash()) return false;
    this.shake = 0.3;
    if (this.isBroken) this.showBroken();
    return true;
  }

  update(dt: number, isBirdNear: boolean): void {
    if (this.isBroken && this.shake <= 0) return;
    const wasWarning = this.speaker.isWarning;
    const isNewWave = this.speaker.update(dt, isBirdNear);
    if (isNewWave) {
      this.audio.play('boom', 0.9);
      this.shake = 0.18;
    }
    if (this.speaker.isWarning && !wasWarning) this.audio.play('hiss', 0.35, 1.8);
    this.warning.setVisible(this.speaker.isWarning);

    this.shake = Math.max(0, this.shake - dt);
    const wobble = Math.sin(this.scene.time.now / 22);
    this.picture.setAngle(this.shake > 0 ? wobble * 5 : this.speaker.isWarning ? wobble * 2 : 0);
    this.drawWaves();
  }

  private showBroken(): void {
    const { displayWidth, displayHeight } = this.picture;
    this.picture.setTexture('speaker-broken').setDisplaySize(displayWidth, displayHeight);
    this.warning.setVisible(false);
    this.waves.clear();
  }

  private drawWaves(): void {
    this.waves.clear();
    const { rect } = this.room;
    const [right, bottom] = [rect.x + rect.w, rect.y + rect.h];
    for (const wave of this.speaker.waves) {
      const alpha = Math.min(1, (this.settings.reach - wave.radius) / 90);
      const at = (angle: number, radius: number) => ({
        x: this.center.x + Math.cos(angle) * radius,
        y: this.center.y - Math.sin(angle) * radius,
      });
      const isInside = ({ x, y }: Point) => x > rect.x && x < right && y > rect.y && y < bottom;
      for (const [behind, width] of [
        [0, 13],
        [16, 6],
      ] as const) {
        this.waves.lineStyle(width, COLORS[wave.startsLoud ? 0 : 1]!, alpha * (behind ? 0.45 : 1));
        // From a bit below the middle on the right to the same height on the left.
        const step = (Math.PI * 1.5) / LINES_PER_WAVE;
        let line: Point[] = [];
        const finish = () => {
          if (line.length > 1) this.waves.strokePoints(line);
          line = [];
        };
        for (let i = 0; i <= LINES_PER_WAVE; i++) {
          const angle = -Math.PI / 4 + i * step;
          const point = at(angle, wave.radius - behind);
          if (isLoudAt(wave, angle) && isInside(point)) line.push(point);
          else finish();
        }
        finish();
      }
    }
  }
}

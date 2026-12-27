import type Phaser from 'phaser';
import { fireOf, type Furniture } from '../core/furniture';
import type { Rect } from '../core/geometry';
import { heatAt, type HeatPhase, type HeatSettings } from '../core/heat';
import type { Room } from '../core/house';
import type { GameAudio } from './audio';
import { DEPTH, label } from './drawHouse';

const FLAME = { w: 64, h: 96 };
const FLAMES = 4;

/** The flames of a stove or fireplace. */
export class Fire {
  private readonly area: Rect;
  private readonly flames: Phaser.GameObjects.Image[];
  private readonly glow: Phaser.GameObjects.Rectangle;
  private readonly warning: Phaser.GameObjects.Text;
  private readonly isFireplace: boolean;
  private phase: HeatPhase = 'calm';

  constructor(
    scene: Phaser.Scene,
    readonly room: Room,
    item: Furniture,
    private readonly settings: HeatSettings,
    private readonly audio: GameAudio,
  ) {
    this.area = fireOf(item)!;
    this.isFireplace = item.kind === 'fireplace';
    const { x, y, w, h } = this.area;
    const glow = this.isFireplace
      ? { x: x + 16, y: y + 8, w: w - 32, h: h - 24 }
      : { x: x + 4, y: y + h - 4, w: w - 8, h: 9 };
    this.glow = scene.add.rectangle(glow.x, glow.y, glow.w, glow.h, 0xff4a1c).setOrigin(0);
    this.glow.setDepth(DEPTH.furniture);
    this.flames = Array.from({ length: FLAMES }, (_, i) =>
      scene.add
        .image(x + (w * (i + 0.5)) / FLAMES, y + h - (this.isFireplace ? 12 : 4), 'flame')
        .setOrigin(0.5, 0.97)
        .setDepth(DEPTH.flame),
    );
    this.warning = label(scene, x + w / 2, y + (this.isFireplace ? -62 : 60), '!', 44, '#e23d3d');
    this.warning.setStroke('#ffffff', 8).setDepth(DEPTH.effect);
  }

  /** Smaller than the flames, so a near miss is a miss; null while it is safe. */
  get hotArea(): Rect | null {
    if (this.phase !== 'hot') return null;
    const { x, y, w, h } = this.area;
    return { x: x + 10, y: y + 14, w: w - 20, h: h - 14 };
  }

  update(time: number, isNear: boolean): void {
    const { phase, progress } = heatAt(time + this.room.fireOffset, this.settings);
    if (phase !== this.phase) {
      this.phase = phase;
      if (isNear && phase === 'warning') this.audio.play('hiss', 0.5);
      if (isNear && phase === 'hot') this.audio.play('fire', 0.6);
    }
    this.warning.setVisible(phase === 'warning');
    const heat =
      phase === 'hot' ? 1 : phase === 'warning' ? progress : Math.max(0, 1 - progress * 4);
    this.glow.setAlpha(heat * (this.isFireplace ? 0.55 : 0.95));

    // Grows out quickly and dies down at the end.
    const grown = phase === 'hot' ? Math.min(1, progress * 6, (1 - progress) * 6) : 0;
    // A fireplace always has a little fire, inside, where it is harmless.
    const resting = this.isFireplace ? 0.42 + (phase === 'warning' ? progress * 0.12 : 0) : 0;
    const full = this.area.h / FLAME.h;
    this.flames.forEach((flame, i) => {
      const flicker = 1 + Math.sin(time * 13 + i * 2.1) * 0.09;
      const size = (resting + (full - resting) * grown) * (i % 2 ? 1 : 0.86) * flicker;
      flame.setVisible(size > 0.05).setScale(size * 0.9, size);
    });
  }
}

import type Phaser from 'phaser';
import { FURNITURE } from '../core/furniture';

export const FONT = 'Fredoka, "Arial Rounded MT Bold", sans-serif';

const BIRD_POSES = [
  'up',
  'mid',
  'down',
  'sit',
  'sleep',
  'ouch',
  'tired-up',
  'tired-mid',
  'tired-down',
  'tired-sit',
];
const SOUNDS = [
  'flap',
  'plop',
  'pickup',
  'door',
  'slam',
  'win',
  'hurt',
  'tired',
  'refuse',
  'bonus',
  'meow',
  'snore',
  'music-happy',
  'music-tense',
] as const;

export type SoundKey = (typeof SOUNDS)[number];

export function loadAssets(load: Phaser.Loader.LoaderPlugin): void {
  load.setPath('assets');
  for (const kind of [...Object.keys(FURNITURE), 'exit']) {
    load.image(kind, `furniture/${kind}.webp`);
  }
  for (const pose of BIRD_POSES) load.svg(`bird-${pose}`, `bird/${pose}.svg`);
  for (const item of ['seed', 'heart', 'bolt', 'bowl']) load.svg(item, `items/${item}.svg`);
  for (const action of ['walk', 'idle', 'jump']) {
    load.spritesheet(`cat-${action}`, `cat/${action}.webp`, { frameWidth: 256, frameHeight: 224 });
  }
  for (const sound of SOUNDS) load.audio(sound, `audio/${sound}.mp3`);
}

export function createAnimations(anims: Phaser.Animations.AnimationManager): void {
  for (const prefix of ['', 'tired-']) {
    anims.create({
      key: `${prefix}fly`,
      frames: ['up', 'mid', 'down', 'mid'].map((pose) => ({ key: `bird-${prefix}${pose}` })),
      frameRate: prefix ? 9 : 14,
      repeat: -1,
    });
  }
  const cat = (action: string, frameRate: number, repeat: number) =>
    anims.create({
      key: `cat-${action}`,
      frames: anims.generateFrameNumbers(`cat-${action}`),
      frameRate,
      repeat,
    });
  cat('walk', 12, -1);
  cat('idle', 10, -1);
  cat('jump', 11, 0);
}

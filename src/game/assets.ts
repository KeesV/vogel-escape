import type Phaser from 'phaser';
import { BIRD_IDS } from '../core/birds';
import { FURNITURE } from '../core/furniture';
import { BIRD_POSES } from './birdArt';

export const FONT = 'Fredoka, "Arial Rounded MT Bold", sans-serif';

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
  'hiss',
  'fire',
  'boom',
  'crash',
  'music-happy',
  'music-tense',
] as const;

export type SoundKey = (typeof SOUNDS)[number];

/** Furniture made for this game. */
const DRAWN = ['stove', 'bathtub', 'speaker'];

export function loadAssets(load: Phaser.Loader.LoaderPlugin): void {
  load.setPath('assets');
  for (const kind of [...Object.keys(FURNITURE), 'exit']) {
    if (DRAWN.includes(kind)) load.svg(kind, `furniture/${kind}.svg`);
    else load.image(kind, `furniture/${kind}.webp`);
  }
  // As text, because clothes are added to the drawings.
  for (const bird of BIRD_IDS) {
    const folder = bird === 'sparrow' ? 'bird' : `bird/${bird}`;
    for (const pose of BIRD_POSES) load.text(`${bird}-${pose}`, `${folder}/${pose}.svg`);
  }
  for (const item of ['seed', 'heart', 'bolt', 'bowl', 'present', 'flame', 'speaker-broken'])
    load.svg(item, `items/${item}.svg`);
  for (const action of ['walk', 'idle', 'jump', 'hurt', 'dead']) {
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
  cat('hurt', 10, 0);
  cat('dead', 12, 0);
}

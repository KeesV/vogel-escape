import type Phaser from 'phaser';
import { BIRD_IDS } from '../core/birds';
import { BIRD_FRAME, BIRD_POSES, birdPicture, setBirdDrawing, type BirdLook } from './birdArt';

const textureKey = (pose: string) => `bird-${pose}`;
let latest = 0;

/** Makes the empty textures that `dressBird` draws on. */
export function createBirdTextures(scene: Phaser.Scene): void {
  for (const pose of BIRD_POSES) {
    for (const bird of BIRD_IDS) {
      setBirdDrawing(bird, pose, scene.cache.text.get(`${bird}-${pose}`) as string);
    }
    scene.textures.createCanvas(textureKey(pose), BIRD_FRAME.w, BIRD_FRAME.h);
  }
}

/**
 * Draws this bird with its clothes. The textures stay the same, so animations and sprites that
 * use them change along.
 */
export async function dressBird(
  textures: Phaser.Textures.TextureManager,
  look: BirdLook,
): Promise<void> {
  const turn = ++latest;
  const pictures = await Promise.all(
    BIRD_POSES.map(async (pose) => ({ pose, image: await loadImage(birdPicture(pose, look)) })),
  );
  if (turn !== latest) return;
  for (const { pose, image } of pictures) {
    const texture = textures.get(textureKey(pose)) as Phaser.Textures.CanvasTexture;
    texture.clear();
    texture.context.drawImage(image, 0, 0, BIRD_FRAME.w, BIRD_FRAME.h);
    texture.refresh();
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not draw the bird'));
    image.src = src;
  });
}

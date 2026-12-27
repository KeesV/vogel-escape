import type Phaser from 'phaser';
import { furnitureSpec } from '../core/furniture';
import type { Rect } from '../core/geometry';
import {
  CELL_H,
  CELL_W,
  columnCount,
  ROWS,
  WALL,
  type Door,
  type House,
  type Room,
  type RoomKind,
} from '../core/house';
import { wallSegments } from '../core/walls';
import { FONT } from './assets';

export const DEPTH = {
  outside: 0,
  wallpaper: 1,
  skirting: 1.5,
  furniture: 2,
  door: 3,
  seed: 5,
  flame: 5.5,
  cat: 6,
  bird: 7,
  /** In front of a swimming bird. */
  water: 7.5,
  effect: 8,
  dark: 9,
  wall: 10,
  text: 11,
} as const;

const GROUND_Y = ROWS * CELL_H + WALL / 2;
const OUTLINE = 0x3a2417;
const INK = '#3a2417';

type Pattern = 'stripes' | 'dots' | 'tiles';
const WALLPAPER: Record<RoomKind, { base: number; accent: number; pattern: Pattern }> = {
  kitchen: { base: 0xe6f2ef, accent: 0xcbe3dd, pattern: 'tiles' },
  start: { base: 0xf6dfa4, accent: 0xefcf83, pattern: 'stripes' },
  empty: { base: 0xe3e0d8, accent: 0xe3e0d8, pattern: 'stripes' },
  normal: { base: 0xb9ddb0, accent: 0xa6d09c, pattern: 'dots' },
  bedroom: { base: 0xb7cdec, accent: 0xa3bde2, pattern: 'dots' },
  surprise: { base: 0xe6bfe2, accent: 0xd9a8d5, pattern: 'stripes' },
};

export function drawOutside(scene: Phaser.Scene, house: House): void {
  const g = scene.add.graphics().setDepth(DEPTH.outside);
  const columns = columnCount(house);
  const width = columns * CELL_W;
  const clouds = [
    [-420, -260, 60],
    [340, -330, 75],
    [1250, -290, 55],
    [2150, -340, 80],
    [2800, -200, 60],
  ] as const;
  g.fillStyle(0xffffff);
  for (const [x, y, size] of clouds) {
    g.fillEllipse(x, y, size * 4, size);
    g.fillCircle(x - size * 0.6, y - size * 0.4, size * 0.65);
    g.fillCircle(x + size * 0.5, y - size * 0.6, size * 0.8);
  }
  const trees = [
    [-330, 120],
    [-620, 90],
    [width + 330, 130],
    [width + 640, 95],
  ] as const;
  for (const [x, size] of trees) {
    g.fillStyle(0x7a5233).fillRect(x - 14, GROUND_Y - size * 1.7, 28, size * 1.7);
    g.fillStyle(0x5fa653).fillCircle(x, GROUND_Y - size * 2.1, size);
    g.fillStyle(0x72b864).fillCircle(x - size * 0.3, GROUND_Y - size * 2.4, size * 0.6);
  }
  g.fillStyle(0x7cc46b).fillRect(-3000, GROUND_Y, width + 6000, 2000);
  g.fillStyle(0x68b058).fillRect(-3000, GROUND_Y, width + 6000, 12);

  const upstairs = house.rooms.filter((r) => r.row === 0).map((r) => r.column);
  const left = Math.min(...upstairs);
  const right = Math.max(...upstairs) + 1;
  drawRoof(g, left * CELL_W - WALL / 2, (right - left) * CELL_W + WALL);
  for (let column = 0; column < columns; column++) {
    if (!upstairs.includes(column)) drawTerrace(g, column * CELL_W);
  }
}

function drawRoof(g: Phaser.GameObjects.Graphics, x: number, w: number): void {
  const y = -WALL / 2;
  const peak = 230;
  g.lineStyle(6, OUTLINE);
  g.fillStyle(0x9c4a3a).fillRect(x + w * 0.72, y - 240, 64, 180);
  g.strokeRect(x + w * 0.72, y - 240, 64, 180);
  g.fillStyle(0xd0644c).fillTriangle(x - 50, y, x + w + 50, y, x + w / 2, y - peak);
  g.strokeTriangle(x - 50, y, x + w + 50, y, x + w / 2, y - peak);
}

/** The missing room upstairs is a roof terrace with a railing. */
function drawTerrace(g: Phaser.GameObjects.Graphics, x: number): void {
  const y = CELL_H - WALL / 2;
  g.lineStyle(5, OUTLINE).fillStyle(0xf4efe2);
  for (let post = x + 30; post < x + CELL_W - 20; post += 48) {
    g.fillRect(post, y - 64, 10, 64).strokeRect(post, y - 64, 10, 64);
  }
  g.fillRect(x + 14, y - 76, CELL_W - 28, 14).strokeRect(x + 14, y - 76, CELL_W - 28, 14);
}

export function drawRooms(scene: Phaser.Scene, house: House): void {
  const paper = scene.add.graphics().setDepth(DEPTH.skirting);
  for (const room of house.rooms) {
    drawWallpaper(scene, paper, room);
    for (const item of room.furniture) {
      // A speaker moves and can break, so it draws itself.
      if (item.kind === 'speaker') continue;
      const { w, h } = furnitureSpec(item.kind);
      scene.add
        .image(item.x, item.y, item.kind)
        .setOrigin(0)
        .setDisplaySize(w, h)
        .setDepth(DEPTH.furniture);
    }
  }
  paper.fillStyle(0x8f6242);
  for (const { to, opening } of house.doors) {
    if (to !== null) paper.fillRect(opening.x, opening.y, opening.w, opening.h);
  }
  for (const { opening } of house.gaps) drawGap(scene, opening);
  const walls = scene.add.graphics().setDepth(DEPTH.wall);
  const segments = wallSegments(house);
  walls.lineStyle(6, OUTLINE);
  for (const s of segments) walls.strokeRect(s.x, s.y, s.w, s.h);
  walls.fillStyle(0xc98f5e);
  for (const s of segments) walls.fillRect(s.x, s.y, s.w, s.h);
}

/** A mouse hole through the wall, with a frame that is visible from both rooms. */
function drawGap(scene: Phaser.Scene, { x, y, w, h }: Rect): void {
  const g = scene.add.graphics().setDepth(DEPTH.wall + 0.5);
  g.fillStyle(0x4b2f1d).fillRect(x, y, w, h);
  g.fillStyle(0xf4d58a).fillRect(x - 7, y - 9, w + 14, 9);
  g.fillRect(x - 7, y - 9, 8, h + 9).fillRect(x + w - 1, y - 9, 8, h + 9);
  g.lineStyle(3, OUTLINE)
    .strokeRect(x - 7, y - 9, 8, h + 9)
    .strokeRect(x + w - 1, y - 9, 8, h + 9);
  g.strokeRect(x - 7, y - 9, w + 14, 9);
}

function drawWallpaper(scene: Phaser.Scene, g: Phaser.GameObjects.Graphics, room: Room): void {
  const { x, y, w, h } = room.rect;
  scene.add
    .tileSprite(x, y, w, h, wallpaperTile(scene, room.kind))
    .setOrigin(0)
    .setDepth(DEPTH.wallpaper);
  g.fillStyle(0xa86f48).fillRect(x, y + h - 18, w, 18);
  g.fillStyle(OUTLINE, 0.3).fillRect(x, y + h - 20, w, 2);
}

/** A small repeating picture; drawing all dots again every frame is slow. */
function wallpaperTile(scene: Phaser.Scene, kind: RoomKind): string {
  const key = `wallpaper-${kind}`;
  if (scene.textures.exists(key)) return key;
  const { base, accent, pattern } = WALLPAPER[kind];
  const size = 64;
  const g = scene.make.graphics({}, false);
  g.fillStyle(base).fillRect(0, 0, size, size).fillStyle(accent);
  if (pattern === 'dots') g.fillCircle(16, 16, 8).fillCircle(48, 48, 8);
  else if (pattern === 'tiles') g.fillRect(0, 0, 32, 32).fillRect(32, 32, 32, 32);
  else g.fillRect(18, 0, 28, size);
  g.generateTexture(key, size, size);
  g.destroy();
  return key;
}

/** Covers a room that is still closed, with a hint for the special ones. */
export function drawDarkness(scene: Phaser.Scene, room: Room): Phaser.GameObjects.Container {
  const { x, y, w, h } = room.rect;
  const parts: Phaser.GameObjects.GameObject[] = [
    scene.add.rectangle(x, y, w, h, 0x1d1a33, 0.97).setOrigin(0),
  ];
  if (room.kind === 'bedroom') {
    const bed = scene.add.image(x + w / 2, y + h / 2, 'bed').setDisplaySize(190, 70);
    parts.push(bed.setAlpha(0.45));
  } else if (room.kind === 'kitchen') {
    const flame = scene.add.image(x + w / 2, y + h / 2, 'flame');
    parts.push(flame.setScale(1.3).setAlpha(0.4));
  } else if (room.kind === 'surprise') {
    parts.push(label(scene, x + w / 2, y + h / 2, '?', 150, '#7f6fc0'));
  }
  return scene.add.container(0, 0, parts).setDepth(DEPTH.dark);
}

/** Closed shutter in a wall or floor. */
export function drawShutter(scene: Phaser.Scene, { x, y, w, h }: Rect) {
  const g = scene.add.graphics({ x, y }).setDepth(DEPTH.wall);
  g.fillStyle(0x4f9a94).fillRect(0, 0, w, h);
  g.lineStyle(4, OUTLINE).strokeRect(0, 0, w, h);
  g.lineStyle(3, 0x35706c);
  for (let i = 1; i < 5; i++) {
    if (h > w) g.lineBetween(5, (h / 5) * i, w - 5, (h / 5) * i);
    else g.lineBetween((w / 5) * i, 5, (w / 5) * i, h - 5);
  }
  return g;
}

/** Ledge, bowl and price board of a door. Returns the counter on the board. */
export function drawSlot(scene: Phaser.Scene, house: House, door: Door): Phaser.GameObjects.Text {
  const { ledge, bowl } = door;
  scene.add
    .image(ledge.x, ledge.y - 10, 'shelf')
    .setOrigin(0)
    .setDisplaySize(ledge.w, 30)
    .setDepth(DEPTH.furniture);
  scene.add
    .image(bowl.x, bowl.y, 'bowl')
    .setOrigin(0.5, 1)
    .setDisplaySize(46, 23)
    .setDepth(DEPTH.door);

  const cx = ledge.x + ledge.w / 2;
  const cy = ledge.y + 38;
  const board = scene.add.graphics().setDepth(DEPTH.door);
  board.fillStyle(0xfff6de).fillRoundedRect(cx - 62, cy - 18, 124, 36, 12);
  board.lineStyle(3, OUTLINE).strokeRoundedRect(cx - 62, cy - 18, 124, 36, 12);
  drawIcon(scene, house, door, cx - 42, cy);
  return label(scene, cx + 14, cy, `0 / ${door.price}`, 22, INK).setDepth(DEPTH.door);
}

function drawIcon(scene: Phaser.Scene, house: House, door: Door, x: number, y: number): void {
  const target = door.to === null ? 'exit' : house.rooms[door.to]!.kind;
  if (target === 'bedroom') {
    scene.add
      .image(x + 2, y, 'bed')
      .setDisplaySize(36, 13)
      .setDepth(DEPTH.door);
  } else if (target === 'exit') {
    scene.add.image(x, y, 'exit').setDisplaySize(15, 27).setDepth(DEPTH.door);
  } else if (target === 'surprise') {
    label(scene, x, y, '?', 26, '#8a4fb0').setDepth(DEPTH.door);
  } else {
    const angle = { right: 0, down: 90, left: 180, up: 270, out: 0 }[door.direction];
    scene.add.triangle(x, y, 0, 0, 16, 9, 0, 18, 0x4f9a94).setAngle(angle).setDepth(DEPTH.door);
  }
}

export function label(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size: number,
  color: string,
): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, text, { fontFamily: FONT, fontSize: size, color, fontStyle: '600' })
    .setOrigin(0.5)
    .setResolution(2);
}

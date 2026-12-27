import type { Point, Rect } from './geometry';

interface FurnitureSpec {
  w: number;
  h: number;
  /** Where the bird can sit, relative to the top left of the picture. */
  perch?: { x: number; y: number; w: number };
  /** Where flames come, relative to the top left of the picture. */
  fire?: Rect;
  /** Height of the bottom a swimming bird stands on, below which it is hidden by the water. */
  water?: { x: number; y: number; w: number };
}

export const FURNITURE = {
  sofa: { w: 240, h: 86, perch: { x: 28, y: 10, w: 184 } },
  armchair: { w: 140, h: 88, perch: { x: 14, y: 4, w: 72 } },
  bookcase: { w: 140, h: 184, perch: { x: 2, y: 3, w: 136 } },
  cabinet: { w: 138, h: 184, perch: { x: 24, y: 14, w: 92 } },
  lamp: { w: 70, h: 192, perch: { x: 16, y: 24, w: 38 } },
  table: { w: 210, h: 62, perch: { x: 16, y: 8, w: 178 } },
  stool: { w: 84, h: 86, perch: { x: 10, y: 7, w: 58 } },
  plant: { w: 70, h: 132 },
  roses: { w: 50, h: 110 },
  stove: {
    w: 150,
    h: 100,
    perch: { x: 8, y: 2, w: 134 },
    fire: { x: 14, y: -100, w: 122, h: 106 },
  },
  fireplace: {
    w: 214,
    h: 131,
    perch: { x: 14, y: 6, w: 186 },
    fire: { x: 14, y: 34, w: 186, h: 97 },
  },
  counter: { w: 190, h: 62, perch: { x: 12, y: 5, w: 160 } },
  fridge: { w: 130, h: 172, perch: { x: 4, y: 4, w: 122 } },
  bathtub: {
    w: 230,
    h: 100,
    perch: { x: 10, y: 20, w: 210 },
    water: { x: 22, y: 38, w: 186 },
  },
  fishtank: {
    w: 190,
    h: 130,
    perch: { x: 6, y: 4, w: 178 },
    water: { x: 16, y: 46, w: 158 },
  },
  bed: { w: 270, h: 100, perch: { x: 24, y: 58, w: 222 } },
  speaker: { w: 104, h: 150, perch: { x: 8, y: 4, w: 88 } },
  chest: { w: 200, h: 62, perch: { x: 24, y: 8, w: 152 } },
  shelf: { w: 180, h: 42, perch: { x: 4, y: 14, w: 172 } },
  painting: { w: 80, h: 104 },
  poker: { w: 130, h: 127 },
  portrait: { w: 80, h: 118 },
  window: { w: 110, h: 135 },
} satisfies Record<string, FurnitureSpec>;

export type FurnitureKind = keyof typeof FURNITURE;

export interface Furniture extends Point {
  kind: FurnitureKind;
}

export function furnitureSpec(kind: FurnitureKind): FurnitureSpec {
  return FURNITURE[kind];
}

export function perchOf(item: Furniture): { x: number; y: number; w: number } | null {
  const perch = furnitureSpec(item.kind).perch;
  return perch ? { x: item.x + perch.x, y: item.y + perch.y, w: perch.w } : null;
}

/** Place in the house where this piece of furniture burns, if it does. */
export function fireOf(item: Furniture): Rect | null {
  const fire = furnitureSpec(item.kind).fire;
  return fire ? { ...fire, x: item.x + fire.x, y: item.y + fire.y } : null;
}

/** Where a bird that can swim floats, if this piece of furniture has water in it. */
export function waterOf(item: Furniture): { x: number; y: number; w: number } | null {
  const water = furnitureSpec(item.kind).water;
  return water ? { ...water, x: item.x + water.x, y: item.y + water.y } : null;
}

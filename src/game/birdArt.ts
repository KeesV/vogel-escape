import type { BirdId } from '../core/birds';
import type { ClothingId, Outfit } from '../core/clothes';

export const BIRD_POSES = [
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
] as const;

export type BirdPose = (typeof BIRD_POSES)[number];

/** The drawings are 128 wide; there is space for hats above and shoes below. */
export const BIRD_FRAME = { x: 0, y: -28, w: 128, h: 146 };
export type View = typeof BIRD_FRAME;

/** Outline of every bird; clothes on the belly are cut off along it. */
const BODIES: Record<BirdId, string> = {
  sparrow:
    'M34 74 C34 54 56 48 68 38 C70 20 84 12 96 16 C110 20 114 34 110 46 C110 74 96 94 68 94 C48 94 34 88 34 74 Z',
  duck: 'M24 70 C32 58 54 60 69 47 C65 24 82 12 96 15 C111 18 115 34 109 48 C113 76 96 95 66 95 C42 95 22 88 24 70 Z',
  eagle:
    'M32 74 C32 54 54 50 67 42 C66 22 82 11 96 14 C111 17 115 34 110 48 C112 78 96 96 68 96 C46 96 32 90 32 74 Z',
};
/** From the neck down, a little larger than the body, which cuts it off. */
const TORSO = 'M50 46 Q74 74 114 52 L116 100 H42 Q34 70 50 46 Z';

interface Layers {
  /** Behind the bird. */
  back?: string;
  /** Over the belly, under the wing. Is cut off along the body. */
  belly?: string;
  /** Around one ankle at 0,0; drawn on both feet. */
  foot?: string;
  head?: string;
}

const DRAWINGS: Record<ClothingId, Layers> = {
  hat: {
    head: `<g transform="translate(88 19) rotate(-9)"><path d="M-15 0 V-17 Q0 -24 15 -17 V0 Z" fill="#5a4b9c"/><path d="M-15 -7 Q0 -3 15 -7 V0 Q0 4 -15 0 Z" fill="#ffd23f" stroke-width="2.5"/><path d="M-25 -1 Q0 7 25 -1 Q24 6 0 7 Q-24 6 -25 -1 Z" fill="#5a4b9c"/></g>`,
  },
  'party-hat': {
    head: `<g transform="translate(88 18) rotate(-8)"><path d="M-15 1 L1 -34 L16 1 Q0 7 -15 1 Z" fill="#ef4b5f"/><path d="M-10 -9 Q1 -5 12 -9 M-5 -20 Q1 -17 7 -20" fill="none" stroke="#ffd23f" stroke-width="4"/><circle cx="1" cy="-35" r="5.500" fill="#ffd23f" stroke-width="2.5"/></g>`,
  },
  sunglasses: {
    head: `<path d="M84 34 L69 31" fill="none" stroke-width="4"/><path d="M83 31 H109 Q111 48 97 48 Q83 48 83 31 Z" fill="#22222e"/><path d="M89 36 L95 42 M95 35 L99 39" fill="none" stroke="#fff" stroke-width="2.5"/>`,
  },
  headphones: {
    head: `<path d="M77 38 C72 4 108 2 110 26" fill="none" stroke-width="10"/><path d="M77 38 C72 4 108 2 110 26" fill="none" stroke="#e8394a" stroke-width="5"/><ellipse cx="77" cy="42" rx="9" ry="12" fill="#e8394a"/><ellipse cx="77" cy="42" rx="4" ry="6.500" fill="#fff" stroke="none"/>`,
  },
  hammer: {
    head: `<g transform="translate(113 46) rotate(4)"><path d="M0 12 V-22" fill="none" stroke-width="9"/><path d="M0 12 V-22" fill="none" stroke="#c98f5e" stroke-width="4"/><path d="M-9 -35 H9 V-21 H-9 Z" fill="#8f98a8" stroke-width="3"/><path d="M-13 -37 H-7 V-19 H-13 Z M7 -37 H13 V-19 H7 Z" fill="#c9cfd9" stroke-width="3"/></g>`,
  },
  'striped-shirt': {
    belly: `<path d="${TORSO}" fill="#fff"/><path d="M44 58 Q76 86 116 62 M38 73 Q74 98 116 76 M40 89 Q76 108 112 90" fill="none" stroke="#3f7fd1" stroke-width="7"/><path d="M50 46 Q74 74 114 52" fill="none" stroke="#3f7fd1" stroke-width="6"/>`,
  },
  'hero-suit': {
    back: `<path d="M70 46 C46 38 24 44 1 30 C6 44 1 54 7 64 C4 72 6 80 4 90 C26 82 48 86 64 72 Z" fill="#e8394a"/><path d="M12 48 Q32 54 50 52 M12 70 Q30 70 46 66" fill="none" stroke-width="2.5"/>`,
    belly: `<path d="${TORSO}" fill="#2f6fdb"/><path d="M36 84 Q70 104 108 82 L108 92 Q70 112 36 94 Z" fill="#ffd23f" stroke-width="2.5"/><path d="M50 46 Q74 74 114 52" fill="none" stroke="#e8394a" stroke-width="7"/><path d="M95 62 L98 69 L105 70 L99 75 L101 82 L95 78 L88 82 L90 75 L84 70 L92 69 Z" fill="#ffd23f" stroke-width="2"/>`,
  },
  'oven-mitts': {
    foot: `<path d="M-6 -8 H4 V-1 L9 -6 Q13 -8 13 -4 Q12 3 5 7 H-6 Q-8 0 -6 -8 Z" fill="#e2604f" stroke-width="3"/><path d="M-7 -7 H5" fill="none" stroke="#fff" stroke-width="4"/><circle cx="-1" cy="2" r="1.6" fill="#fff" stroke="none"/>`,
  },
  'rain-boots': {
    foot: `<path d="M-6 -9 H5 V-2 Q12 -2 12 5 V7 H-6 Z" fill="#ffd23f" stroke-width="3"/><path d="M-6 -5 H5" fill="none" stroke-width="2"/>`,
  },
  sneakers: {
    foot: `<path d="M-6 -4 H3 Q6 1 13 2 V5 H-6 Z" fill="#ef4b5f" stroke-width="3"/><path d="M-6 6 H13" fill="none" stroke="#fff" stroke-width="3.500"/><path d="M1 0 L5 -2" fill="none" stroke="#fff" stroke-width="2"/>`,
  },
};

const STANDING: readonly BirdPose[] = ['sit', 'sleep', 'tired-sit'];
const STANDING_FEET = ['translate(61 103)', 'translate(75 103)'];
const FLYING_FEET = ['translate(45 97) rotate(38)', 'translate(55 99) rotate(38)'];

const drawings = new Map<string, string>();
const drawingKey = (bird: BirdId, pose: BirdPose) => `${bird}-${pose}`;

export function setBirdDrawing(bird: BirdId, pose: BirdPose, svg: string): void {
  drawings.set(drawingKey(bird, pose), svg);
}

export interface BirdLook {
  bird: BirdId;
  worn: Outfit;
}

/** Address of a picture of a bird with its clothes on. */
export function birdPicture(
  pose: BirdPose,
  { bird, worn }: BirdLook,
  view: View = BIRD_FRAME,
): string {
  const layers = Object.values(worn).map((id) => DRAWINGS[id]);
  const all = (layer: keyof Layers) => layers.map((l) => l[layer] ?? '').join('');
  const belly = all('belly');
  const clothedBelly = `<clipPath id="body"><path d="${BODIES[bird]}"/></clipPath><g clip-path="url(#body)">${belly}</g>`;
  const foot = all('foot');
  const feet = (STANDING.includes(pose) ? STANDING_FEET : FLYING_FEET)
    .map((place) => `<g transform="${place}">${foot}</g>`)
    .join('');

  const size = `viewBox="${view.x} ${view.y} ${view.w} ${view.h}" width="${view.w}" height="${view.h}"`;
  const svg = (drawings.get(drawingKey(bird, pose)) ?? '')
    .replace(/viewBox="[^"]*" width="[^"]*" height="[^"]*"/, size)
    .replace('<!--back-->', all('back'))
    .replace('<!--feet-->', foot && feet)
    .replace('<!--belly-->', belly && clothedBelly)
    .replace('<!--head-->', all('head'));
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

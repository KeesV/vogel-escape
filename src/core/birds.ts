export type BirdId = 'sparrow' | 'duck' | 'eagle';

interface Bird {
  name: string;
  price: number;
  strong: string;
  weak: string;
  /** Compared with the sparrow. */
  speed: number;
  /** Energy that flying costs, compared with the sparrow. */
  flyingCost: number;
  size: number;
  /** Rests completely in water, where cats leave it alone. */
  swims: boolean;
  /** Fits through the small gaps between rooms. */
  fitsGaps: boolean;
  /** Cats run away from it and never hurt it. */
  scaresCats: boolean;
  /** Lives a cat loses per peck. */
  peckPower: number;
}

/** No bird is simply better: each has something the others cannot do. */
export const BIRDS: Record<BirdId, Bird> = {
  sparrow: {
    name: 'Mus',
    price: 0,
    strong: 'Past door kleine gaatjes: een gratis sluipweg!',
    weak: 'Niks bijzonders.',
    speed: 1,
    flyingCost: 1,
    size: 1,
    swims: false,
    fitsGaps: true,
    scaresCats: false,
    peckPower: 1,
  },
  duck: {
    name: 'Eend',
    price: 40,
    strong: 'Zwemt in bad en aquarium. Daar rust hij helemaal uit en durft geen kat te komen.',
    weak: 'Vliegt langzaam.',
    speed: 0.88,
    flyingCost: 0.8,
    size: 1.18,
    swims: true,
    fitsGaps: false,
    scaresCats: false,
    peckPower: 1,
  },
  eagle: {
    name: 'Adelaar',
    price: 60,
    strong: 'Supersnel. Katten zijn bang voor hem, en hij verslaat ze in één keer.',
    weak: 'Wordt sneller moe.',
    speed: 1.35,
    flyingCost: 1.7,
    size: 1.4,
    swims: false,
    fitsGaps: false,
    scaresCats: true,
    peckPower: 2,
  },
};

export const BIRD_IDS = Object.keys(BIRDS) as BirdId[];

export function isBirdId(id: unknown): id is BirdId {
  return typeof id === 'string' && Object.hasOwn(BIRDS, id);
}

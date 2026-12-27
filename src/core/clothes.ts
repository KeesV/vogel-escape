export type Slot = 'head' | 'belly' | 'feet' | 'beak';
/**
 * `lightFeet`: gets tired more slowly. `megaTurbo`: a turbo from a standstill crosses the room.
 * `fireproof`: fire does nothing. `soundproof`: speakers do nothing. `smash`: pecks break speakers.
 */
export type Power = 'lightFeet' | 'megaTurbo' | 'fireproof' | 'soundproof' | 'smash';

interface Clothing {
  slot: Slot;
  name: string;
  /** For in a sentence, like "Je hebt een hoedje gevonden". */
  inSentence: string;
  price: number;
  text: string;
  power?: Power;
}

export const CLOTHES = {
  hat: {
    slot: 'head',
    name: 'Hoedje',
    inSentence: 'een hoedje',
    price: 5,
    text: 'Heel deftig!',
  },
  'party-hat': {
    slot: 'head',
    name: 'Feestmuts',
    inSentence: 'een feestmuts',
    price: 6,
    text: 'Hiep hiep hoera!',
  },
  sunglasses: {
    slot: 'head',
    name: 'Zonnebril',
    inSentence: 'een zonnebril',
    price: 8,
    text: 'De coolste vogel van de straat.',
  },
  headphones: {
    slot: 'head',
    name: 'Koptelefoon',
    inSentence: 'een koptelefoon',
    price: 25,
    text: 'Speakers doen je niks meer, hoe hard ze ook staan.',
    power: 'soundproof',
  },
  'striped-shirt': {
    slot: 'belly',
    name: 'Gestreept truitje',
    inSentence: 'een gestreept truitje',
    price: 8,
    text: 'Lekker warm om je buik.',
  },
  'hero-suit': {
    slot: 'belly',
    name: 'Superheldenpak',
    inSentence: 'een superheldenpak',
    price: 27,
    text: 'MEGATURBO! Zit je op de grond of op een kast? Dan schiet je met turbo de hele kamer door.',
    power: 'megaTurbo',
  },
  'rain-boots': {
    slot: 'feet',
    name: 'Regenlaarsjes',
    inSentence: 'regenlaarsjes',
    price: 6,
    text: 'Voor als het zaadjes regent.',
  },
  sneakers: {
    slot: 'feet',
    name: 'Sportschoentjes',
    inSentence: 'sportschoentjes',
    price: 20,
    text: 'Je wordt minder snel moe van vliegen.',
    power: 'lightFeet',
  },
  'oven-mitts': {
    slot: 'feet',
    name: 'Ovenwantjes',
    inSentence: 'ovenwantjes',
    price: 22,
    text: 'Kookplaten en open haarden doen je niks meer.',
    power: 'fireproof',
  },
  hammer: {
    slot: 'beak',
    name: 'Hamertje',
    inSentence: 'een hamertje',
    price: 20,
    text: 'Sla een speaker kapot! Vlieg ernaartoe en gebruik drie keer Pikken.',
    power: 'smash',
  },
} satisfies Record<string, Clothing>;

export type ClothingId = keyof typeof CLOTHES;
export type Outfit = Partial<Record<Slot, ClothingId>>;

export const CLOTHING_IDS = Object.keys(CLOTHES) as ClothingId[];

export function clothing(id: ClothingId): Clothing {
  return CLOTHES[id];
}

export function isClothingId(id: unknown): id is ClothingId {
  return typeof id === 'string' && Object.hasOwn(CLOTHES, id);
}

export function hasPower(outfit: Outfit, power: Power): boolean {
  return Object.values(outfit).some((id) => clothing(id).power === power);
}

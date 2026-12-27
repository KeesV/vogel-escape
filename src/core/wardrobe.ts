import { BIRDS, type BirdId } from './birds';
import { clothing, CLOTHING_IDS, type ClothingId } from './clothes';
import { Rng } from './rng';
import { currentLevel, type SaveGame } from './saveGame';

/** Pays for something in the shop and puts it on; null when that is not possible. */
export function buy(game: SaveGame, id: ClothingId): SaveGame | null {
  const { price } = clothing(id);
  if (game.owned.includes(id) || game.savings < price) return null;
  return putOn({ ...game, savings: game.savings - price, owned: [...game.owned, id] }, id);
}

/** Pays for a bird and takes it along; null when that is not possible. */
export function buyBird(game: SaveGame, id: BirdId): SaveGame | null {
  const { price } = BIRDS[id];
  if (game.birds.includes(id) || game.savings < price) return null;
  return { ...game, savings: game.savings - price, birds: [...game.birds, id], bird: id };
}

export function chooseBird(game: SaveGame, id: BirdId): SaveGame {
  return game.birds.includes(id) ? { ...game, bird: id } : game;
}

/** Puts something on in place of what was there; the rest of the outfit stays. */
export function putOn(game: SaveGame, id: ClothingId): SaveGame {
  if (!game.owned.includes(id)) return game;
  return { ...game, worn: { ...game.worn, [clothing(id).slot]: id } };
}

export function takeOff(game: SaveGame, id: ClothingId): SaveGame {
  const { slot } = clothing(id);
  if (game.worn[slot] !== id) return game;
  const rest = Object.entries(game.worn).filter(([place]) => place !== slot);
  return { ...game, worn: Object.fromEntries(rest) };
}

export function isWorn(game: SaveGame, id: ClothingId): boolean {
  return game.worn[clothing(id).slot] === id;
}

/**
 * Opens a present in a surprise room. It holds clothes without a power, once per house: otherwise
 * starting the same house again would fill the wardrobe for free. Null when there is nothing in it.
 */
export function openPresent(game: SaveGame): { game: SaveGame; id: ClothingId } | null {
  const level = currentLevel(game);
  const choices = CLOTHING_IDS.filter((id) => !clothing(id).power && !game.owned.includes(id));
  if (game.presentLevel >= level || choices.length === 0) return null;

  const id = new Rng(Math.imul(game.seed ^ level, 0x9e3779b1)).pick(choices);
  const next = { ...game, owned: [...game.owned, id], presentLevel: level };
  // Never replaces what the player chose to wear.
  return { id, game: next.worn[clothing(id).slot] ? next : putOn(next, id) };
}

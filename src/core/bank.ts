import { generateHouse } from './house';
import { currentLevel, type SaveGame } from './saveGame';

/** The most the bank lends: what one normal room costs in the house the bird goes to now. */
export function maxLoan(game: SaveGame): number {
  const { doors } = generateHouse(currentLevel(game), game.seed);
  return Math.min(...doors.filter((door) => door.to !== null).map((door) => door.price));
}

/** One loan at a time; null when the bank does not agree. */
export function borrow(game: SaveGame, amount: number): SaveGame | null {
  if (game.loan > 0 || !Number.isInteger(amount) || amount < 1 || amount > maxLoan(game))
    return null;
  return { ...game, loan: amount, savings: game.savings + amount };
}

/** Pays back as much as possible, without interest; null when there is nothing to pay. */
export function payBack(game: SaveGame): SaveGame | null {
  const amount = Math.min(game.loan, game.savings);
  if (amount <= 0) return null;
  return { ...game, loan: game.loan - amount, savings: game.savings - amount };
}

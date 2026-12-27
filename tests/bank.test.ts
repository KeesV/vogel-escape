import { describe, expect, it } from 'vitest';
import { levelConfig } from '../src/core/balance';
import { borrow, maxLoan, payBack } from '../src/core/bank';
import { newGame, type SaveGame } from '../src/core/saveGame';

const game = (more: Partial<SaveGame> = {}): SaveGame => ({ ...newGame('Pip', 7), ...more });

describe('bank', () => {
  it('lends at most the price of one normal room in the next house', () => {
    for (const level of [1, 3, 13, 20]) {
      const [min, max] = levelConfig(level).roomPrice;
      const limit = maxLoan(game({ completed: level - 1 }));
      expect(limit).toBeGreaterThanOrEqual(min);
      expect(limit).toBeLessThanOrEqual(max);
    }
    const limit = maxLoan(game());
    expect(borrow(game(), limit)).toMatchObject({ loan: limit, savings: 5 + limit });
    for (const amount of [limit + 1, 0, -3, 1.5]) expect(borrow(game(), amount)).toBeNull();
  });

  it('gives one loan at a time and asks back exactly what was lent, also in parts', () => {
    const lent = borrow(game({ savings: 0 }), 6)!;
    expect(borrow(lent, 1)).toBeNull();
    const half = payBack({ ...lent, savings: 4 })!;
    expect(half).toMatchObject({ loan: 2, savings: 0 });
    expect(payBack(half)).toBeNull();
    const free = payBack({ ...half, savings: 10 })!;
    expect(free).toMatchObject({ loan: 0, savings: 8 });
    expect(payBack(free)).toBeNull();
    expect(borrow(free, 1)).not.toBeNull();
  });
});

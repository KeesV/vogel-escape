import { describe, expect, it } from 'vitest';
import { BIRDS } from '../src/core/birds';
import { clothing, CLOTHING_IDS, hasPower } from '../src/core/clothes';
import { escaped, newGame, type SaveGame } from '../src/core/saveGame';
import {
  buy,
  buyBird,
  chooseBird,
  isWorn,
  openPresent,
  putOn,
  takeOff,
} from '../src/core/wardrobe';

const rich = (): SaveGame => ({ ...newGame('Pip', 7), savings: 100 });

describe('wardrobe', () => {
  it('buys something once, for its price, and puts it on', () => {
    const game = buy({ ...rich(), savings: clothing('hat').price }, 'hat')!;
    expect(game).toMatchObject({ savings: 0, owned: ['hat'], worn: { head: 'hat' } });
    expect(buy({ ...game, savings: 100 }, 'hat')).toBeNull();
    expect(buy({ ...rich(), savings: clothing('hat').price - 1 }, 'hat')).toBeNull();
  });

  it('wears one thing per place and keeps the rest', () => {
    let game = rich();
    for (const id of ['hat', 'hero-suit', 'sneakers', 'sunglasses'] as const) game = buy(game, id)!;
    expect(game.worn).toEqual({ head: 'sunglasses', belly: 'hero-suit', feet: 'sneakers' });
    expect(game.owned).toContain('hat');
    game = takeOff(putOn(game, 'hat'), 'sneakers');
    expect(game.worn).toEqual({ head: 'hat', belly: 'hero-suit' });
    expect(putOn(game, 'party-hat')).toBe(game);
  });

  it('buys a bird, takes it along and keeps the clothes on', () => {
    const dressed = buy(rich(), 'hat')!;
    const game = buyBird(dressed, 'duck')!;
    expect(game).toMatchObject({ birds: ['sparrow', 'duck'], bird: 'duck', worn: { head: 'hat' } });
    expect(game.savings).toBe(dressed.savings - BIRDS.duck.price);
    expect(buyBird(game, 'duck')).toBeNull();
    expect(buyBird({ ...game, savings: BIRDS.eagle.price - 1 }, 'eagle')).toBeNull();
    expect(chooseBird(game, 'sparrow').bird).toBe('sparrow');
    expect(chooseBird(game, 'eagle')).toBe(game);
  });

  it('only gives a power while the clothes are worn', () => {
    const game = buy(rich(), 'hero-suit')!;
    expect(hasPower(game.worn, 'megaTurbo')).toBe(true);
    expect(hasPower(game.worn, 'lightFeet')).toBe(false);
    expect(hasPower(takeOff(game, 'hero-suit').worn, 'megaTurbo')).toBe(false);
  });

  it('has one present per house, never with a power', () => {
    let game = newGame('Pip', 7);
    const found: string[] = [];
    for (let i = 0; i < 8; i++) {
      const present = openPresent(game);
      if (present) {
        found.push(present.id);
        game = present.game;
        expect(isWorn(game, present.id)).toBe(true);
        game = takeOff(game, present.id);
        expect(openPresent(game)).toBeNull();
      }
      game = escaped(game, 0);
    }
    const plain = CLOTHING_IDS.filter((id) => !clothing(id).power);
    expect(found.sort()).toEqual([...plain].sort());
  });

  it('does not let a present replace the chosen outfit', () => {
    const outfit = { head: 'hat', belly: 'hero-suit', feet: 'sneakers' } as const;
    const game: SaveGame = { ...rich(), owned: Object.values(outfit), worn: outfit };
    expect(openPresent(game)!.game.worn).toEqual(outfit);
  });
});

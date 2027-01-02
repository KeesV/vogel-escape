import { BIRD_IDS, BIRDS } from '../core/birds';
import { clothing, CLOTHING_IDS, type ClothingId, type Slot } from '../core/clothes';
import type { SaveGame } from '../core/saveGame';
import { buy, buyBird, chooseBird, isWorn, putOn, takeOff } from '../core/wardrobe';
import type { SoundKey } from '../game/assets';
import { birdPicture, type View } from '../game/birdArt';
import { Bank } from './bank';
import { find } from './hud';

/** Something on a shelf. What it does depends on the game at that moment. */
interface Ware {
  name: string;
  text: string;
  price: number;
  isSpecial: boolean;
  picture(game: SaveGame): string;
  isOwned(game: SaveGame): boolean;
  isInUse(game: SaveGame): boolean;
  /** The game as if this was used, to see how it looks. */
  tryOn(game: SaveGame): SaveGame;
  buy(game: SaveGame): SaveGame | null;
  use(game: SaveGame): SaveGame;
  /** Missing when there always has to be one, like a bird. */
  stopUsing?(game: SaveGame): SaveGame;
  words: { inUse: string; use: string; stop?: string };
}

const CLOTHES_SHELVES: { slot: Slot; title: string; view: View }[] = [
  { slot: 'head', title: 'Op je hoofd', view: { x: 50, y: -26, w: 78, h: 78 } },
  { slot: 'belly', title: 'Om je buik', view: { x: 0, y: 6, w: 124, h: 104 } },
  { slot: 'feet', title: 'Aan je poten', view: { x: 42, y: 78, w: 52, h: 34 } },
  { slot: 'beak', title: 'In je snavel', view: { x: 58, y: -4, w: 70, h: 70 } },
];

const SHELVES: { title: string; wares: Ware[] }[] = [
  { title: 'Wie gaat er mee?', wares: BIRD_IDS.map(birdWare) },
  ...CLOTHES_SHELVES.map(({ slot, title, view }) => ({
    title,
    wares: CLOTHING_IDS.filter((id) => clothing(id).slot === slot).map((id) =>
      clothingWare(id, view),
    ),
  })),
];

function birdWare(id: keyof typeof BIRDS): Ware {
  const { name, strong, weak, price } = BIRDS[id];
  return {
    name,
    text: `${strong} ${weak}`,
    price,
    isSpecial: false,
    picture: () => birdPicture('sit', { bird: id, worn: {} }, { x: 0, y: 6, w: 128, h: 104 }),
    isOwned: (game) => game.birds.includes(id),
    isInUse: (game) => game.bird === id,
    tryOn: (game) => ({ ...game, bird: id }),
    buy: (game) => buyBird(game, id),
    use: (game) => chooseBird(game, id),
    words: { inUse: 'Gaat mee', use: 'Neem mee' },
  };
}

function clothingWare(id: ClothingId, view: View): Ware {
  const { name, text, price, power, slot } = clothing(id);
  return {
    name,
    text,
    price,
    isSpecial: power !== undefined,
    picture: ({ bird }) => birdPicture('sit', { bird, worn: { [slot]: id } }, view),
    isOwned: (game) => game.owned.includes(id),
    isInUse: (game) => isWorn(game, id),
    tryOn: (game) => ({ ...game, worn: { ...game.worn, [slot]: id } }),
    buy: (game) => buy(game, id),
    use: (game) => putOn(game, id),
    stopUsing: (game) => takeOff(game, id),
    words: { inUse: 'Aan', use: 'Aandoen', stop: 'Uitdoen' },
  };
}

interface ShopOptions {
  game: SaveGame;
  /** Only shows what the player already has, and sells nothing. */
  isWardrobe: boolean;
  nextHouse: number;
  play(sound: SoundKey, volume?: number): void;
  onChange(game: SaveGame): void;
  onLeave(game: SaveGame): void;
  onPlayers(game: SaveGame): void;
}

/** The shop between two houses. Tapping something only tries it on; buying is a second step. */
export class Shop {
  private readonly root = find('#shop');
  private readonly title = find('#shop-title');
  private readonly bird = find<HTMLImageElement>('#shop-bird');
  private readonly name = find('#shop-name');
  private readonly text = find('#shop-text');
  private readonly action = find<HTMLButtonElement>('#shop-action');
  private readonly leave = find<HTMLButtonElement>('#shop-leave');
  private readonly players = find<HTMLButtonElement>('#shop-players');
  private readonly purse = find('#shop-purse b');
  private readonly shelves = find('#shop-shelves');
  private readonly bank = new Bank();
  private readonly tiles = new Map<Ware, HTMLButtonElement>();
  private selected: Ware | null = null;
  private game!: SaveGame;
  private options!: ShopOptions;

  show(options: ShopOptions): void {
    this.options = options;
    this.game = options.game;
    this.selected = null;
    this.title.textContent = options.isWardrobe ? 'De kast' : 'De shop';
    this.leave.textContent = options.isWardrobe
      ? `Terug naar huis ${options.nextHouse}`
      : `Vlieg naar huis ${options.nextHouse}`;
    this.leave.onclick = () => {
      this.root.hidden = true;
      this.leave.blur();
      options.onLeave(this.game);
    };
    this.players.onclick = () => {
      this.root.hidden = true;
      options.onPlayers(this.game);
    };
    this.action.onclick = () => this.act();
    this.tiles.clear();
    const isShown = (ware: Ware) => !options.isWardrobe || ware.isOwned(this.game);
    this.shelves.replaceChildren(
      ...SHELVES.map(({ title, wares }) => ({ title, wares: wares.filter(isShown) }))
        .filter(({ wares }) => wares.length > 0)
        .map(({ title, wares }) => this.createShelf(title, wares)),
    );
    this.root.hidden = false;
    this.root.scrollTop = 0;
    this.update();
    if (options.isWardrobe) this.bank.hide();
    else this.bank.show(this.game, (game) => this.change(game, 'pickup'));
  }

  private createShelf(title: string, wares: Ware[]): HTMLElement {
    const section = document.createElement('section');
    const heading = document.createElement('h2');
    heading.textContent = title;
    const row = document.createElement('div');
    row.className = 'shelf';
    row.append(...wares.map((ware) => this.createTile(ware)));
    section.append(heading, row);
    return section;
  }

  private createTile(ware: Ware): HTMLButtonElement {
    const tile = document.createElement('button');
    tile.type = 'button';
    const image = document.createElement('img');
    image.alt = '';
    const name = document.createElement('span');
    name.textContent = ware.name;
    tile.append(image, name, document.createElement('b'));
    tile.classList.toggle('special', ware.isSpecial);
    tile.addEventListener('click', () => {
      this.selected = ware;
      this.options.play('pickup', 0.4);
      this.update();
    });
    this.tiles.set(ware, tile);
    return tile;
  }

  private act(): void {
    const ware = this.selected;
    if (!ware) return;
    const { game } = this;
    const isPurchase = !ware.isOwned(game);
    const next = isPurchase
      ? ware.buy(game)
      : ware.isInUse(game)
        ? ware.stopUsing?.(game)
        : ware.use(game);
    if (!next) return;

    // After taking something off, show the bird without it.
    if (!ware.isInUse(next)) this.selected = null;
    this.change(next, isPurchase ? 'bonus' : 'plop');
    if (isPurchase) this.bank.update(next);
  }

  private change(game: SaveGame, sound: SoundKey): void {
    this.options.play(sound);
    this.game = game;
    this.options.onChange(game);
    this.update();
  }

  private update(): void {
    const { game, selected } = this;
    this.purse.textContent = String(game.savings);
    for (const [ware, tile] of this.tiles) {
      const isOwned = ware.isOwned(game);
      tile.querySelector('img')!.src = ware.picture(game);
      tile.classList.toggle('worn', ware.isInUse(game));
      tile.setAttribute('aria-pressed', String(ware === selected));
      const status = tile.querySelector('b')!;
      status.classList.toggle('price', !isOwned);
      status.textContent = ware.isInUse(game)
        ? ware.words.inUse
        : isOwned
          ? 'Van jou'
          : String(ware.price);
    }

    this.bird.src = birdPicture('sit', selected ? selected.tryOn(game) : game);
    this.name.textContent = selected?.name ?? game.birdName;
    this.text.textContent = selected?.text ?? 'Tik op iets om het te passen!';
    this.updateAction();
  }

  private updateAction(): void {
    const { game, selected, action } = this;
    const isStuck = selected?.isInUse(game) && !selected.stopUsing;
    action.hidden = !selected || !!isStuck;
    if (!selected || isStuck) return;
    const missing = selected.isOwned(game) ? 0 : selected.price - game.savings;
    action.disabled = missing > 0;
    if (missing > 0) {
      action.textContent = `Nog ${missing} ${missing === 1 ? 'zaadje' : 'zaadjes'} sparen`;
    } else if (!selected.isOwned(game)) {
      action.textContent = `Koop voor ${selected.price} zaadjes`;
    } else {
      action.textContent = selected.isInUse(game) ? selected.words.stop! : selected.words.use;
    }
  }
}

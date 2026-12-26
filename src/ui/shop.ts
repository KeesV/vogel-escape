import { clothing, CLOTHING_IDS, type ClothingId, type Slot } from '../core/clothes';
import type { SaveGame } from '../core/saveGame';
import { buy, isWorn, putOn, takeOff } from '../core/wardrobe';
import type { SoundKey } from '../game/assets';
import { birdPicture, type View } from '../game/birdArt';
import { find } from './hud';

const SHELVES: { slot: Slot; title: string; view: View }[] = [
  { slot: 'head', title: 'Op je hoofd', view: { x: 50, y: -26, w: 78, h: 78 } },
  { slot: 'belly', title: 'Om je buik', view: { x: 0, y: 6, w: 124, h: 104 } },
  { slot: 'feet', title: 'Aan je poten', view: { x: 42, y: 78, w: 52, h: 34 } },
];

interface ShopOptions {
  game: SaveGame;
  nextHouse: number;
  play(sound: SoundKey, volume?: number): void;
  onChange(game: SaveGame): void;
  onLeave(game: SaveGame): void;
}

/** The shop between two houses. Tapping clothes only tries them on; buying is a second step. */
export class Shop {
  private readonly root = find('#shop');
  private readonly bird = find<HTMLImageElement>('#shop-bird');
  private readonly name = find('#shop-name');
  private readonly text = find('#shop-text');
  private readonly action = find<HTMLButtonElement>('#shop-action');
  private readonly leave = find<HTMLButtonElement>('#shop-leave');
  private readonly purse = find('#shop-purse b');
  private readonly shelves = find('#shop-shelves');
  private tiles = new Map<ClothingId, HTMLButtonElement>();
  private selected: ClothingId | null = null;
  private game!: SaveGame;
  private options!: ShopOptions;

  show(options: ShopOptions): void {
    this.options = options;
    this.game = options.game;
    this.selected = null;
    this.leave.textContent = `Vlieg naar huis ${options.nextHouse}`;
    this.leave.onclick = () => {
      this.root.hidden = true;
      this.leave.blur();
      options.onLeave(this.game);
    };
    this.action.onclick = () => this.act();
    this.tiles.clear();
    this.shelves.replaceChildren(...SHELVES.map((shelf) => this.createShelf(shelf)));
    this.root.hidden = false;
    this.root.scrollTop = 0;
    this.update();
  }

  private createShelf({ slot, title, view }: (typeof SHELVES)[number]): HTMLElement {
    const section = document.createElement('section');
    const heading = document.createElement('h2');
    heading.textContent = title;
    const row = document.createElement('div');
    row.className = 'shelf';
    for (const id of CLOTHING_IDS.filter((c) => clothing(c).slot === slot)) {
      const tile = document.createElement('button');
      tile.type = 'button';
      const image = document.createElement('img');
      image.src = birdPicture('sit', { [slot]: id }, view);
      image.alt = '';
      const name = document.createElement('span');
      name.textContent = clothing(id).name;
      const status = document.createElement('b');
      tile.append(image, name, status);
      tile.classList.toggle('special', clothing(id).power !== undefined);
      tile.addEventListener('click', () => {
        this.selected = id;
        this.options.play('pickup', 0.4);
        this.update();
      });
      this.tiles.set(id, tile);
      row.append(tile);
    }
    section.append(heading, row);
    return section;
  }

  private act(): void {
    const id = this.selected;
    if (!id) return;
    const { game } = this;
    let next: SaveGame | null;
    if (!game.owned.includes(id)) next = buy(game, id);
    else next = isWorn(game, id) ? takeOff(game, id) : putOn(game, id);
    if (!next) return;

    this.options.play(next.owned.length > game.owned.length ? 'bonus' : 'plop');
    this.game = next;
    // After taking something off, show the bird without it.
    if (!isWorn(next, id)) this.selected = null;
    this.options.onChange(next);
    this.update();
  }

  private update(): void {
    const { game, selected } = this;
    this.purse.textContent = String(game.savings);
    for (const [id, tile] of this.tiles) {
      const owned = game.owned.includes(id);
      tile.classList.toggle('worn', isWorn(game, id));
      tile.setAttribute('aria-pressed', String(id === selected));
      const status = tile.querySelector('b')!;
      status.classList.toggle('price', !owned);
      status.textContent = isWorn(game, id)
        ? 'Aan'
        : owned
          ? 'Van jou'
          : String(clothing(id).price);
    }

    const outfit = selected ? { ...game.worn, [clothing(selected).slot]: selected } : game.worn;
    this.bird.src = birdPicture('sit', outfit);
    this.action.hidden = !selected;
    if (!selected) {
      this.name.textContent = game.birdName;
      this.text.textContent = 'Tik op iets om het te passen!';
      return;
    }
    const { name, text, price } = clothing(selected);
    this.name.textContent = name;
    this.text.textContent = text;
    const missing = game.owned.includes(selected) ? 0 : price - game.savings;
    this.action.disabled = missing > 0;
    if (missing > 0)
      this.action.textContent = `Nog ${missing} ${missing === 1 ? 'zaadje' : 'zaadjes'} sparen`;
    else if (!game.owned.includes(selected)) this.action.textContent = `Koop voor ${price} zaadjes`;
    else this.action.textContent = isWorn(game, selected) ? 'Uitdoen' : 'Aandoen';
  }
}

import { LAST_LEVEL } from '../core/balance';
import type { SaveGame } from '../core/saveGame';
import { find } from './hud';

interface PlayersOptions {
  games: SaveGame[];
  /** Name of the bird that plays now. */
  active: string | null;
  picture(game: SaveGame): string;
  onPlay(game: SaveGame): void;
  onRemove(game: SaveGame): void;
  onNew(): void;
  onBack(): void;
}

/** The screen where players choose, start and delete their games. */
export class Players {
  private readonly root = find('#players');
  private readonly list = find('#players-list');
  private readonly fresh = find<HTMLButtonElement>('#players-new');
  private readonly back = find<HTMLButtonElement>('#players-back');

  show(options: PlayersOptions): void {
    this.list.replaceChildren(...options.games.map((game) => createRow(game, options)));
    this.fresh.onclick = options.onNew;
    this.back.onclick = options.onBack;
    this.root.hidden = false;
    this.root.scrollTop = 0;
    this.list.querySelector('button')?.focus();
  }

  hide(): void {
    this.root.hidden = true;
  }
}

function createRow(game: SaveGame, options: PlayersOptions): HTMLLIElement {
  const { birdName, visit, savings } = game;
  const completed = Math.min(game.completed, LAST_LEVEL);

  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'player';
  const isActive = birdName === options.active;
  if (isActive) play.setAttribute('aria-current', 'true');
  const picture = document.createElement('img');
  picture.src = options.picture(game);
  picture.alt = '';
  const name = document.createElement('b');
  name.textContent = birdName;
  const progress = document.createElement('span');
  progress.textContent = `${completed}/${LAST_LEVEL} huizen voltooid`;
  const bar = document.createElement('i');
  bar.style.setProperty('--done', String(completed / LAST_LEVEL));
  const seeds = document.createElement('small');
  seeds.textContent = `${visit?.wallet ?? savings} zaadjes`;
  play.append(picture, name, seeds, progress, bar);
  play.addEventListener('click', () => options.onPlay(game));

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'quiet';
  remove.textContent = 'Verwijderen';
  remove.setAttribute('aria-label', `${birdName} verwijderen`);
  remove.addEventListener('click', () => options.onRemove(game));

  const row = document.createElement('li');
  row.append(play, remove);
  return row;
}

import { borrow, maxLoan, payBack } from '../core/bank';
import type { SaveGame } from '../core/saveGame';
import { find } from './hud';

const seeds = (amount: number) => `${amount} ${amount === 1 ? 'zaadje' : 'zaadjes'}`;

/** The counter in the shop where the player borrows seeds, or pays them back. */
export class Bank {
  private readonly root = find('#bank');
  private readonly text = find('#bank-text');
  private readonly picker = find('#bank-amount');
  private readonly less = find<HTMLButtonElement>('#bank-less');
  private readonly more = find<HTMLButtonElement>('#bank-more');
  private readonly action = find<HTMLButtonElement>('#bank-action');
  private game!: SaveGame;
  private limit = 0;
  private amount = 0;

  hide(): void {
    this.root.hidden = true;
  }

  show(game: SaveGame, onChange: (game: SaveGame) => void): void {
    this.root.hidden = false;
    this.limit = this.amount = maxLoan(game);
    this.less.onclick = () => this.choose(this.amount - 1);
    this.more.onclick = () => this.choose(this.amount + 1);
    this.action.onclick = () => {
      const next = this.game.loan > 0 ? payBack(this.game) : borrow(this.game, this.amount);
      if (!next) return;
      this.update(next);
      onChange(next);
    };
    this.update(game);
  }

  update(game: SaveGame): void {
    this.game = game;
    const { loan, savings } = game;
    this.picker.hidden = loan > 0;
    if (loan > 0) {
      this.text.textContent = `Je moet nog ${seeds(loan)} terugbetalen. Dat mag in stukjes.`;
      this.action.textContent = `${seeds(Math.min(loan, Math.max(1, savings)))} afbetalen`;
      this.action.disabled = savings === 0;
      return;
    }
    this.text.textContent = `Hier mag je tot ${seeds(this.limit)} lenen. Je betaalt precies evenveel terug.`;
    this.action.textContent = 'Lenen';
    this.action.disabled = false;
    this.choose(this.amount);
  }

  private choose(amount: number): void {
    this.amount = Math.min(this.limit, Math.max(1, amount));
    this.picker.querySelector('b')!.textContent = String(this.amount);
    this.less.disabled = this.amount <= 1;
    this.more.disabled = this.amount >= this.limit;
  }
}

import { MAX_LIVES } from '../core/balance';
import type { HudState } from '../game/HouseScene';

const MESSAGE_SECONDS = 3.2;

export class Hud {
  private readonly root = find('#hud');
  private readonly level = find('#level');
  private readonly lives = find('#lives');
  private readonly energy = find('#energy');
  private readonly fill = find('#energy .fill');
  private readonly energyText = find('#energy span');
  private readonly seeds = find('#seeds b');
  private readonly message = find('#message');
  private readonly hint = find('#hint');
  private readonly deposit = find('#deposit');
  private messageTimer = 0;
  private last = '';

  constructor() {
    for (let i = 0; i < MAX_LIVES; i++) {
      const heart = document.createElement('img');
      heart.src = './assets/items/heart.svg';
      heart.alt = '';
      this.lives.append(heart);
    }
  }

  show(level: number): void {
    this.level.textContent = `Huis ${level}`;
    this.root.hidden = false;
    this.message.classList.remove('show');
  }

  hide(): void {
    this.root.hidden = true;
    this.message.classList.remove('show');
  }

  update(state: HudState): void {
    const energy = Math.round(state.energy);
    const status = energyStatus(state);
    const summary = [
      energy,
      status,
      state.lives,
      state.seeds,
      state.tired,
      state.canDeposit,
    ].join();
    if (summary === this.last) return;
    this.last = summary;

    [...this.lives.children].forEach((heart, i) => {
      heart.classList.toggle('lost', i >= state.lives);
    });
    this.lives.setAttribute('aria-label', `${state.lives} levens`);
    this.fill.style.transform = `scaleX(${energy / 100})`;
    this.energy.setAttribute('aria-valuenow', String(energy));
    this.energy.classList.toggle('tired', state.tired);
    this.energy.classList.toggle('super', state.superpower > 0);
    this.energy.classList.toggle('empty', state.secondsUntilLifeLost !== null);
    this.energyText.textContent = status;
    this.seeds.textContent = String(state.seeds);
    this.hint.classList.toggle('show', state.canDeposit);
    this.deposit.hidden = !state.canDeposit;
  }

  say(text: string): void {
    this.message.textContent = text;
    this.message.classList.add('show');
    clearTimeout(this.messageTimer);
    this.messageTimer = window.setTimeout(
      () => this.message.classList.remove('show'),
      MESSAGE_SECONDS * 1000,
    );
  }
}

function energyStatus({ superpower, secondsUntilLifeLost }: HudState): string {
  if (superpower > 0) return `Superkracht ${Math.ceil(superpower)}`;
  if (secondsUntilLifeLost !== null) return `Ga zitten! ${Math.ceil(secondsUntilLifeLost)}`;
  return 'Energie';
}

export function find<T extends HTMLElement = HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element ${selector}`);
  return element;
}

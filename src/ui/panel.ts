import { find } from './hud';

interface PanelButton {
  text: string;
  quiet?: boolean;
  onClick(): void;
}

interface PanelOptions {
  /** Address of a picture. */
  bird: string;
  title: string;
  text: string;
  buttons?: PanelButton[];
  help?: boolean;
  /** Asks for a name; returns what is wrong with it, or null when it is fine. */
  onName?(name: string): string | null;
}

/** The one card used for the title, pause, game over and escape screens. */
export class Panel {
  private readonly root = find('#panel');
  private readonly bird = find<HTMLImageElement>('#panel-bird');
  private readonly title = find('#panel-title');
  private readonly text = find('#panel-text');
  private readonly form = find<HTMLFormElement>('#name-form');
  private readonly input = find<HTMLInputElement>('#name');
  private readonly buttons = find('#panel-buttons');
  private readonly help = find('#help');

  show(options: PanelOptions): void {
    this.root.hidden = false;
    this.bird.src = options.bird;
    this.title.textContent = options.title;
    this.text.textContent = options.text;
    this.help.hidden = !options.help;
    this.buttons.replaceChildren(...(options.buttons ?? []).map(createButton));

    const { onName } = options;
    this.form.hidden = !onName;
    this.input.setCustomValidity('');
    this.input.oninput = () => this.input.setCustomValidity('');
    this.form.onsubmit = (event) => {
      event.preventDefault();
      const problem = onName?.(this.input.value);
      if (!problem) return;
      this.input.setCustomValidity(problem);
      this.input.reportValidity();
    };
    this.input.value = '';
    if (onName) this.input.focus();
    else this.buttons.querySelector('button')?.focus();
  }

  hide(): void {
    this.root.hidden = true;
    (document.activeElement as HTMLElement | null)?.blur();
  }
}

function createButton({ text, quiet, onClick }: PanelButton): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.classList.toggle('quiet', quiet ?? false);
  button.addEventListener('click', onClick);
  return button;
}

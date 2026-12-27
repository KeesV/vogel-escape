/** Things that happen once per press. */
type Tap = 'turbo' | 'peck';
type Action = 'left' | 'right' | 'up' | 'down' | 'deposit' | Tap;

const KEYS: Record<string, Action> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  Space: 'turbo',
  KeyF: 'peck',
  KeyE: 'deposit',
  Enter: 'deposit',
};

/** Merges keyboard and touch into one simple state. */
export class Controls {
  private active = false;
  private readonly held = new Set<string>();
  private readonly stick = { x: 0, y: 0 };
  private touchDeposit = false;
  private readonly taps = new Set<Tap>();

  constructor(private readonly root: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      const action = KEYS[e.code];
      if (!this.active || !action || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if ((action === 'turbo' || action === 'peck') && !e.repeat) this.taps.add(action);
      this.held.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => this.reset());
    window.addEventListener('touchstart', () => root.classList.add('touch'), { passive: true });
    if (matchMedia('(pointer: coarse)').matches) root.classList.add('touch');
    this.bindTouch(root);
  }

  set enabled(enabled: boolean) {
    this.active = enabled;
    this.reset();
  }

  get touch(): boolean {
    return this.root.classList.contains('touch');
  }

  get direction(): { x: number; y: number } {
    const x = this.stick.x + Number(this.isHeld('right')) - Number(this.isHeld('left'));
    const y = this.stick.y + Number(this.isHeld('down')) - Number(this.isHeld('up'));
    const length = Math.hypot(x, y);
    return length > 1 ? { x: x / length, y: y / length } : { x, y };
  }

  get deposit(): boolean {
    return this.touchDeposit || this.isHeld('deposit');
  }

  /** Whether this was pressed since the last time you asked. */
  take(tap: Tap): boolean {
    return this.taps.delete(tap);
  }

  private reset(): void {
    this.held.clear();
    this.stick.x = this.stick.y = 0;
    this.touchDeposit = false;
    this.taps.clear();
  }

  private isHeld(action: Action): boolean {
    return [...this.held].some((code) => KEYS[code] === action);
  }

  private bindTouch(root: HTMLElement): void {
    const pad = root.querySelector<HTMLElement>('#stick')!;
    const knob = pad.querySelector<HTMLElement>('i')!;
    const move = (e: PointerEvent) => {
      const box = pad.getBoundingClientRect();
      const radius = box.width / 2;
      const x = (e.clientX - box.left - radius) / radius;
      const y = (e.clientY - box.top - radius) / radius;
      const length = Math.hypot(x, y);
      const scale = 1 / Math.max(1, length);
      this.stick.x = length > 0.2 ? x * scale : 0;
      this.stick.y = length > 0.2 ? y * scale : 0;
      const reach = scale * radius * 0.6;
      knob.style.transform = `translate(${x * reach}px, ${y * reach}px)`;
    };
    pad.addEventListener('pointerdown', (e) => {
      pad.setPointerCapture(e.pointerId);
      move(e);
    });
    pad.addEventListener('pointermove', (e) => {
      if (pad.hasPointerCapture(e.pointerId)) move(e);
    });
    pad.addEventListener('lostpointercapture', () => {
      this.stick.x = this.stick.y = 0;
      knob.style.transform = '';
    });

    for (const tap of ['turbo', 'peck'] as const) {
      root.querySelector(`#${tap}`)!.addEventListener('pointerdown', () => this.taps.add(tap));
    }
    const deposit = root.querySelector<HTMLElement>('#deposit')!;
    deposit.addEventListener('pointerdown', (e) => {
      deposit.setPointerCapture(e.pointerId);
      this.touchDeposit = true;
    });
    deposit.addEventListener('lostpointercapture', () => (this.touchDeposit = false));
  }
}

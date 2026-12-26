import { find } from './hud';

/** Give up on a film that does not load or gets stuck: the game itself matters more. */
const LOAD_SECONDS = 8;
const STUCK_SECONDS = 4;

export interface FilmCue {
  /** Seconds from the start of the film. */
  at: number;
  play(): void;
}

/** Shows a short silent film over the game. Sounds are played by the game at the given cues. */
export class Film {
  private readonly root = find('#film');
  private readonly video = find<HTMLVideoElement>('#film video');
  private readonly skip = find<HTMLButtonElement>('#film-skip');
  private readonly start = find<HTMLButtonElement>('#film-start');
  private prepared?: { file: string; url: Promise<string | null> };

  /**
   * Fetches the whole film beforehand. Playing it from memory avoids hiccups, and the
   * separate requests for parts of a video that Safari makes otherwise.
   */
  prepare(file: string): Promise<string | null> {
    if (this.prepared?.file === file) return this.prepared.url;
    this.release();
    const url = fetchFilm(`./assets/film/${file}.mp4`);
    this.prepared = { file, url };
    return url;
  }

  /** Resolves when the film has ended, was skipped or cannot be played. */
  async show(file: string, cues: FilmCue[]): Promise<void> {
    this.video.poster = `./assets/film/${file}.webp`;
    this.root.hidden = false;
    this.start.hidden = true;
    this.skip.focus();
    await new Promise<void>((resolve) => {
      let stopped = false;
      const stop = () => {
        if (stopped) return;
        stopped = true;
        clearInterval(timer);
        resolve();
      };
      this.skip.onclick = stop;
      this.video.onended = stop;
      this.video.onerror = stop;
      const timer = this.watch(cues, stop);
      void this.prepare(file).then((url) => {
        if (stopped) return;
        if (!url) return stop();
        this.video.src = url;
        this.play();
      });
    });
    this.close();
  }

  private play(): void {
    this.video.play().catch(() => {
      // Low power mode on an iPad only plays videos after a tap.
      if (this.root.hidden) return;
      this.start.hidden = false;
      this.start.onclick = () => {
        this.start.hidden = true;
        this.play();
      };
    });
  }

  /** Plays the cues and stops the film when nothing moves for too long. */
  private watch(cues: FilmCue[], stop: () => void): number {
    const waiting = [...cues].sort((a, b) => a.at - b.at);
    let lastTime = 0;
    let lastMove = performance.now();
    return window.setInterval(() => {
      const { currentTime, paused, src } = this.video;
      const now = performance.now();
      while (waiting[0] && src && currentTime >= waiting[0].at) waiting.shift()!.play();

      const isWaitingForPlayer = document.hidden || !this.start.hidden;
      if (currentTime !== lastTime || isWaitingForPlayer) {
        lastTime = currentTime;
        lastMove = now;
      }
      if (document.hidden) return;
      // Safari pauses the film when the player switches to another app.
      if (src && paused && this.start.hidden && !this.video.ended) this.play();
      if (now - lastMove > (src ? STUCK_SECONDS : LOAD_SECONDS) * 1000) stop();
    }, 40);
  }

  private close(): void {
    this.root.hidden = true;
    this.skip.blur();
    this.video.onended = this.video.onerror = null;
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.removeAttribute('poster');
    // Without this Safari keeps the decoded video in memory.
    this.video.load();
    this.release();
  }

  private release(): void {
    void this.prepared?.url.then((url) => url && URL.revokeObjectURL(url));
    this.prepared = undefined;
  }
}

async function fetchFilm(path: string): Promise<string | null> {
  try {
    const response = await fetch(path);
    if (!response.ok) return null;
    // Safari refuses a video without the right type.
    const film = new Blob([await response.arrayBuffer()], { type: 'video/mp4' });
    return URL.createObjectURL(film);
  } catch {
    return null;
  }
}

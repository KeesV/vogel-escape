import type Phaser from 'phaser';
import type { SoundKey } from './assets';

const MUTE_KEY = 'vogel-escape-muted';
const MUSIC_VOLUME = 0.32;
const DEAF_VOLUME = 0.07;
type VolumeSound = Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound;

export class GameAudio {
  private happy?: VolumeSound;
  private tense?: VolumeSound;
  private snore?: VolumeSound;
  private tension = 0;
  private deafTime = 0;

  constructor(private readonly sound: Phaser.Sound.BaseSoundManager) {
    try {
      sound.mute = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      sound.mute = false;
    }
  }

  get muted(): boolean {
    return this.sound.mute;
  }

  toggleMute(): void {
    this.sound.mute = !this.sound.mute;
    try {
      localStorage.setItem(MUTE_KEY, this.sound.mute ? '1' : '0');
    } catch {
      // The choice is just not remembered.
    }
  }

  play(key: SoundKey, volume = 0.6, rate = 1): void {
    this.sound.play(key, { volume, rate });
  }

  startMusic(): void {
    if (this.happy) return;
    this.happy = this.loop('music-happy', MUSIC_VOLUME);
    this.tense = this.loop('music-tense', 0);
    this.snore = this.loop('snore', 0);
  }

  /** The bird hears almost nothing for a while. */
  deafen(seconds: number): void {
    this.deafTime = seconds;
  }

  /** Back to the cheerful music, for moments when no house is running. */
  calm(): void {
    this.tension = this.deafTime = 0;
    this.update(0, false, false);
  }

  update(dt: number, danger: boolean, sleeping: boolean): void {
    this.deafTime = Math.max(0, this.deafTime - dt);
    // Everything comes back slowly in the last second.
    this.sound.volume = Math.max(DEAF_VOLUME, 1 - this.deafTime);
    const step = dt / 0.8;
    this.tension += Math.max(-step, Math.min(step, Number(danger) - this.tension));
    this.happy?.setVolume(MUSIC_VOLUME * (1 - this.tension));
    this.tense?.setVolume(MUSIC_VOLUME * 1.3 * this.tension);
    this.snore?.setVolume(sleeping ? 0.5 : 0);
  }

  private loop(key: SoundKey, volume: number): VolumeSound {
    const sound = this.sound.add(key, { loop: true, volume }) as VolumeSound;
    sound.play();
    return sound;
  }
}

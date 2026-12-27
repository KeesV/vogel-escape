import { describe, expect, it } from 'vitest';
import { LAST_LEVEL, levelConfig } from '../src/core/balance';
import { SPEAKER, Speaker } from '../src/core/speaker';

const DT = 1 / 60;
const loudLevels = Array.from({ length: LAST_LEVEL }, (_, i) => levelConfig(i + 1)).filter(
  ({ speakers }) => speakers > 0,
);
const { speaker: settings } = loudLevels[1]!;

function run(speaker: Speaker, seconds: number, each?: () => void): void {
  for (let t = 0; t < seconds; t += DT) {
    speaker.update(DT, true);
    each?.();
  }
}

describe('Speaker', () => {
  it('is quiet first, then warns, and only then sends a wave', () => {
    const speaker = new Speaker(settings);
    run(speaker, settings.quiet - 0.1);
    expect([speaker.isWarning, speaker.waves.length]).toEqual([false, 0]);
    run(speaker, settings.warning);
    expect([speaker.isWarning, speaker.waves.length]).toEqual([true, 0]);
    run(speaker, 0.2);
    expect([speaker.isWarning, speaker.waves.length]).toEqual([false, 1]);
  });

  it('hits in the loud parts and not in the openings, which change places every wave', () => {
    /** Waves that hit a bird that stays at this angle, in fifths of half a circle. */
    const hits = (part: number) => {
      const angle = ((part + 0.5) * Math.PI) / SPEAKER.parts;
      const bird = { x: Math.cos(angle) * 200, y: -Math.sin(angle) * 200 };
      const seen = new Set<unknown>();
      const speaker = new Speaker({ ...settings, waves: 2 });
      run(speaker, settings.quiet + settings.warning + settings.interval + 1.2, () => {
        if (speaker.hits(bird)) seen.add(speaker.waves.find((w) => Math.abs(w.radius - 200) < 25));
      });
      return [...seen].map((wave) => (wave as { startsLoud: boolean }).startsLoud);
    };
    expect([0, 1, 2, 3, 4].map(hits)).toEqual([[true], [false], [true], [false], [true]]);
  });

  it('starts quiet again when the bird leaves and comes back', () => {
    const speaker = new Speaker(settings);
    run(speaker, settings.quiet + settings.warning + 0.1);
    speaker.update(DT, false);
    expect(speaker.waves).toEqual([]);
    run(speaker, settings.quiet - 0.1);
    expect(speaker.isWarning).toBe(false);
  });

  it('breaks after enough blows and stays silent', () => {
    const speaker = new Speaker(settings);
    run(speaker, settings.quiet + settings.warning + 0.1);
    for (let i = 0; i < SPEAKER.strength; i++) expect(speaker.smash()).toBe(true);
    expect(speaker.smash()).toBe(false);
    run(speaker, 20, () => expect(speaker.waves.length).toBe(0));
  });

  it('leaves time to fly to an opening before the next wave comes', () => {
    const slowestBird = 280 * 0.88;
    for (const { speaker } of loudLevels) {
      // Where most of the room is, one opening is this far from the other.
      const distance = 250 * 2 * Math.sin(Math.PI / SPEAKER.parts / 2);
      expect(distance / slowestBird).toBeLessThan(speaker.interval / 2);
    }
  });
});

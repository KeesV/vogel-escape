import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import './ui/style.css';
import Phaser from 'phaser';
import { cleanName, load, newGame, save, type SaveGame, type Store } from './core/saveGame';
import { createAnimations, loadAssets } from './game/assets';
import { GameAudio } from './game/audio';
import { Controls } from './game/controls';
import { HouseScene, type HouseSceneData } from './game/HouseScene';
import { find, Hud } from './ui/hud';
import { Panel } from './ui/panel';

const debug = new URLSearchParams(location.search);
const hud = new Hud();
const panel = new Panel();
const controls = new Controls(find('#app'));
const muteButton = find<HTMLButtonElement>('#mute');
const pauseButton = find<HTMLButtonElement>('#pause');
const store = browserStore();
let paused = false;

/** Reading `localStorage` itself can already throw when cookies are blocked. */
function browserStore(): Store {
  try {
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => undefined };
  }
}

class BootScene extends Phaser.Scene {
  preload(): void {
    loadAssets(this.load);
  }

  create(): void {
    createAnimations(this.anims);
    ready(new GameAudio(this.sound));
  }
}

/** Sharp on small screens, but limited on big ones: Safari reloads a page that uses much memory. */
const MAX_PIXELS = 2_500_000;
function pixelRatio(): number {
  const limit = Math.sqrt(MAX_PIXELS / (window.innerWidth * window.innerHeight));
  return Math.max(1, Math.min(window.devicePixelRatio || 1, 2, limit));
}

function canvasSize() {
  const ratio = pixelRatio();
  return {
    width: Math.round(window.innerWidth * ratio),
    height: Math.round(window.innerHeight * ratio),
    zoom: 1 / ratio,
  };
}

const game = new Phaser.Game({
  parent: 'game',
  backgroundColor: '#a9dcf5',
  banner: false,
  input: { keyboard: false, mouse: false, touch: false },
  physics: { default: 'arcade' },
  // Phaser reserves up to 2 GB of screen buffers for these effects, even when they are not used.
  disablePreFX: true,
  disablePostFX: true,
  render: {
    // Phaser assumes pixel art, with jagged edges, as soon as the canvas is zoomed.
    pixelArt: false,
    // Multisampling costs a lot of memory and is hardly visible on a sharp screen.
    antialiasGL: pixelRatio() === 1,
  },
  scale: { mode: Phaser.Scale.NONE, ...canvasSize() },
  scene: [BootScene, HouseScene],
});

window.addEventListener('resize', () => {
  const { width, height, zoom } = canvasSize();
  game.scale.setZoom(zoom);
  game.scale.resize(width, height);
});

async function ready(audio: GameAudio): Promise<void> {
  // Text on the canvas does not update by itself when a font arrives late.
  await document.fonts.load('600 20px Fredoka').catch(() => undefined);

  const showMute = () => (muteButton.textContent = audio.muted ? 'Geluid aan' : 'Geluid uit');
  muteButton.addEventListener('click', () => {
    audio.toggleMute();
    showMute();
    muteButton.blur();
  });
  showMute();
  pauseButton.addEventListener('click', () => pause(audio));
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Escape' && e.code !== 'KeyP') return;
    if (paused) resume();
    else if (game.scene.isActive('house') && find('#panel').hidden) pause(audio);
  });
  showTitle(audio);
}

function randomSeed(): number {
  const fixed = Number(debug.get('seed'));
  return debug.has('debug') && fixed ? fixed : crypto.getRandomValues(new Uint32Array(1))[0]!;
}

function showTitle(audio: GameAudio): void {
  paused = false;
  game.scene.stop('house');
  hud.show(false);
  controls.enabled = false;
  const saved = load(store);
  if (!saved) {
    askName(audio);
    return;
  }
  panel.show({
    bird: 'up',
    title: 'Vogel Escape',
    text: `${saved.birdName} zit nog vast en heeft ${saved.savings} zaadjes in de spaarpot.`,
    help: true,
    buttons: [
      { text: `Speel verder als ${saved.birdName}`, onClick: () => play(saved, audio) },
      { text: 'Nieuw spel', quiet: true, onClick: () => askName(audio) },
    ],
  });
}

function askName(audio: GameAudio): void {
  panel.show({
    bird: 'up',
    title: 'Vogel Escape',
    text: 'Je vogel rook iets lekkers, vloog naar binnen en BAM! Het raam viel dicht. Help hem ontsnappen!',
    help: true,
    onName: (name) => {
      if (!cleanName(name)) return false;
      const fresh = newGame(name, randomSeed());
      save(store, fresh);
      play(fresh, audio);
      return true;
    },
  });
}

function play(current: SaveGame, audio: GameAudio): void {
  paused = false;
  panel.hide();
  hud.show(true);
  controls.enabled = true;
  audio.startMusic();
  const data: HouseSceneData = {
    save: current,
    audio,
    controls,
    onHud: (state) => hud.update(state),
    onMessage: (text) => hud.say(text),
    onDead: () => showDead(current, audio),
    onEscaped: (seeds) => showEscaped(current, seeds, audio),
  };
  game.scene.stop('house');
  game.scene.start('house', data);
  hud.say('Verzamel zaadjes en leg ze in een bakje bij een deur!');
}

function pause(audio: GameAudio): void {
  paused = true;
  controls.enabled = false;
  game.scene.pause('house');
  game.sound.pauseAll();
  panel.show({
    bird: 'sit',
    title: 'Pauze',
    text: 'Even uitrusten. Als je stopt, begin je dit huis later opnieuw.',
    help: true,
    buttons: [
      { text: 'Verder spelen', onClick: resume },
      {
        text: 'Stoppen',
        quiet: true,
        onClick: () => {
          game.sound.resumeAll();
          showTitle(audio);
        },
      },
    ],
  });
}

function resume(): void {
  paused = false;
  panel.hide();
  controls.enabled = true;
  game.sound.resumeAll();
  game.scene.resume('house');
}

function showDead(current: SaveGame, audio: GameAudio): void {
  controls.enabled = false;
  panel.show({
    bird: 'ouch',
    title: 'O nee!',
    text: `${current.birdName} heeft geen levens meer. De zaadjes uit dit huis ben je kwijt, maar je spaarpot is veilig.`,
    buttons: [{ text: 'Probeer dit huis opnieuw', onClick: () => play(current, audio) }],
  });
}

function showEscaped(current: SaveGame, seeds: number, audio: GameAudio): void {
  controls.enabled = false;
  const next: SaveGame = { ...current, seed: randomSeed(), savings: seeds };
  save(store, next);
  panel.show({
    bird: 'up',
    title: `${current.birdName} is ontsnapt!`,
    text: `Goed gedaan! Je hebt nog ${seeds} zaadjes in je spaarpot. Maar wat ruikt daar zo lekker, in dat andere huis?`,
    buttons: [
      { text: 'Vlieg naar een nieuw huis', onClick: () => play(next, audio) },
      { text: 'Stoppen', quiet: true, onClick: () => showTitle(audio) },
    ],
  });
}

if (debug.has('debug')) Object.assign(window, { vogelEscape: game });

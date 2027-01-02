import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import './ui/style.css';
import Phaser from 'phaser';
import { clothing } from './core/clothes';
import {
  cleanName,
  currentLevel,
  escaped,
  hasEscapedAll,
  newGame,
  type SaveGame,
} from './core/saveGame';
import { allGames, isNameTaken, load, remove, save, type Store } from './core/players';
import { treatOf } from './core/treats';
import { openPresent } from './core/wardrobe';
import { createAnimations, loadAssets } from './game/assets';
import { GameAudio } from './game/audio';
import { birdPicture, type BirdPose } from './game/birdArt';
import { createBirdTextures, dressBird } from './game/birdTextures';
import { Controls } from './game/controls';
import { HouseScene, type HouseSceneData } from './game/HouseScene';
import { Film } from './ui/film';
import { find, Hud } from './ui/hud';
import { Panel } from './ui/panel';
import { Players } from './ui/players';
import { Shop } from './ui/shop';
import { keepPageUnzoomed } from './ui/zoom';

const debug = new URLSearchParams(location.search);
const hud = new Hud();
const panel = new Panel();
const film = new Film();
const shop = new Shop();
const players = new Players();
const controls = new Controls(find('#app'));
const muteButton = find<HTMLButtonElement>('#mute');
const pauseButton = find<HTMLButtonElement>('#pause');
const store = browserStore();
let paused = false;
keepPageUnzoomed();

/** Seconds at which things happen in every film; see film/build_film.py. */
const FILM = { spot: 2.25, dart: 3.5, slam: 4.04, stuck: 5.12 };

/** Reading `localStorage` itself can already throw when cookies are blocked. */
function browserStore(): Store {
  try {
    return window.localStorage;
  } catch {
    const memory = new Map<string, string>();
    return {
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => void memory.set(key, value),
    };
  }
}

class BootScene extends Phaser.Scene {
  preload(): void {
    loadAssets(this.load);
  }

  create(): void {
    createBirdTextures(this);
    createAnimations(this.anims);
    ready(new GameAudio(this.sound));
  }
}

/** Unlike `innerWidth`, this stays the same when the page is zoomed. */
function pageSize() {
  const { clientWidth, clientHeight } = document.documentElement;
  return { width: clientWidth, height: clientHeight };
}

/** Sharp on small screens, but limited on big ones: Safari reloads a page that uses much memory. */
const MAX_PIXELS = 2_500_000;
function pixelRatio(): number {
  const { width, height } = pageSize();
  const limit = Math.sqrt(MAX_PIXELS / (width * height));
  return Math.max(1, Math.min(window.devicePixelRatio || 1, 2, limit));
}

function canvasSize() {
  const ratio = pixelRatio();
  const { width, height } = pageSize();
  return {
    width: Math.round(width * ratio),
    height: Math.round(height * ratio),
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

/** Picture of the bird for in a menu, in its own clothes. */
function portrait(pose: BirdPose, look: SaveGame): string {
  // Without a hat there is no need for space above the head.
  return birdPicture(pose, look, look.worn.head ? undefined : { x: 0, y: 0, w: 128, h: 118 });
}

function showTitle(audio: GameAudio): void {
  paused = false;
  game.scene.stop('house');
  hud.hide();
  controls.enabled = false;
  audio.calm();
  const saved = load(store);
  if (!saved) {
    askName(audio);
    return;
  }
  prepareFilm(saved);
  const { visit } = saved;
  const house = `huis ${currentLevel(saved)}`;
  const text = visit
    ? `${saved.birdName} is midden in ${house}, met ${visit.wallet} zaadjes.`
    : `${saved.birdName} is ${saved.atShop ? 'in de shop' : `bij ${house}`} en heeft ${saved.savings} zaadjes in de spaarpot.`;
  panel.show({
    bird: portrait('up', saved),
    title: 'Vogel Escape',
    text,
    help: true,
    buttons: [
      { text: `Speel verder als ${saved.birdName}`, onClick: () => goOn(saved, audio) },
      playersButton(audio, () => showTitle(audio)),
    ],
  });
}

/** Goes on where this player was, whatever was on the screen before. */
function goOn(saved: SaveGame, audio: GameAudio): void {
  game.sound.resumeAll();
  leaveHouse(audio);
  prepareFilm(saved);
  if (saved.atShop) openShop(saved, audio);
  else void enterHouse(saved, audio);
}

function playersButton(audio: GameAudio, back: () => void) {
  return { text: 'Andere speler', quiet: true, onClick: () => showPlayers(audio, back) };
}

/** Lets somebody else play. `back` shows the screen from before again. */
function showPlayers(audio: GameAudio, back: () => void): void {
  // The house keeps waiting, but the pause keys belong to the card that is hidden now.
  paused = false;
  controls.enabled = false;
  panel.hide();
  const active = load(store)?.birdName ?? null;
  const close = (next: () => void) => () => {
    players.hide();
    next();
  };
  const again = () => showPlayers(audio, back);
  players.show({
    games: allGames(store),
    active,
    picture: (saved) => portrait('sit', saved),
    onPlay: (saved) => close(() => goOn(saved, audio))(),
    onNew: close(() => askName(audio, again)),
    onBack: close(back),
    onRemove: (saved) =>
      close(() =>
        confirmRemove(saved, again, () => {
          remove(store, saved.birdName);
          if (allGames(store).length === 0) {
            game.sound.resumeAll();
            showTitle(audio);
          } else if (saved.birdName === active) {
            // There is nothing left to go back to, and nothing may save this game again.
            game.sound.resumeAll();
            leaveHouse(audio);
            showPlayers(audio, () => showTitle(audio));
          } else again();
        }),
      )(),
  });
}

function confirmRemove(saved: SaveGame, onKeep: () => void, onRemove: () => void): void {
  panel.show({
    bird: portrait('ouch', saved),
    title: `${saved.birdName} verwijderen?`,
    text: `Alle huizen, zaadjes, kleren en vogels van ${saved.birdName} zijn dan voor altijd weg.`,
    buttons: [
      { text: 'Nee, bewaren', onClick: onKeep },
      { text: 'Ja, verwijderen', quiet: true, onClick: onRemove },
    ],
  });
}

function askName(audio: GameAudio, back?: () => void): void {
  const fresh = newGame('', randomSeed());
  if (debug.has('debug')) {
    fresh.completed = Math.max(0, Number(debug.get('level') ?? 1) - 1);
    fresh.savings = Number(debug.get('savings') ?? fresh.savings);
    fresh.atShop = debug.has('shop');
  }
  prepareFilm(fresh);
  panel.show({
    bird: portrait('up', fresh),
    title: back ? 'Nieuw spel' : 'Vogel Escape',
    text: 'Help een nieuwsgierige vogel ontsnappen uit huizen vol zaadjes, verrassingen en katten!',
    help: true,
    onName: (name) => {
      const birdName = cleanName(name);
      if (!birdName) return 'Typ eerst een naam voor je vogel.';
      if (isNameTaken(store, birdName)) return `${birdName} bestaat al. Kies een andere naam.`;
      const named = { ...fresh, birdName };
      save(store, named);
      goOn(named, audio);
      return null;
    },
    buttons: back && [{ text: 'Terug', quiet: true, onClick: back }],
  });
}

function prepareFilm(current: SaveGame): void {
  const level = currentLevel(current);
  if (current.filmSeen < level) void film.prepare(treatOf(level, current.seed).file);
}

/** Shows how the bird got into this house, but only the first time. */
async function enterHouse(current: SaveGame, audio: GameAudio): Promise<void> {
  const level = currentLevel(current);
  const inside = { ...current, filmSeen: Math.max(current.filmSeen, level), atShop: false };
  save(store, inside);
  if (current.filmSeen >= level) {
    void play(inside, audio);
    return;
  }
  leaveHouse(audio);
  await film.show(treatOf(level, current.seed).file, [
    { at: FILM.spot, play: () => audio.play('bonus', 0.4) },
    { at: FILM.dart, play: () => audio.play('flap', 0.9, 0.7) },
    { at: FILM.slam, play: () => audio.play('slam', 1) },
    { at: FILM.stuck, play: () => audio.play('refuse', 0.5) },
  ]);
  void play(inside, audio);
}

/** The shop, or only the player's own things when the bird has not escaped. */
function openShop(current: SaveGame, audio: GameAudio, isWardrobe = false): void {
  leaveHouse(audio);
  shop.show({
    game: current,
    isWardrobe,
    nextHouse: currentLevel(current),
    play: (sound, volume) => audio.play(sound, volume),
    onChange: (changed) => save(store, changed),
    onLeave: (changed) => void enterHouse(changed, audio),
    onPlayers: (changed) => showPlayers(audio, () => openShop(changed, audio, isWardrobe)),
  });
}

function leaveHouse(audio: GameAudio): void {
  game.scene.stop('house');
  panel.hide();
  hud.hide();
  audio.startMusic();
  audio.calm();
}

async function play(start: SaveGame, audio: GameAudio): Promise<void> {
  let current = start;
  const openHere = () => {
    const present = openPresent(current);
    if (!present) return null;
    current = present.game;
    save(store, current);
    const { inSentence, slot } = clothing(present.id);
    const isOn = current.worn[slot] === present.id;
    if (isOn) void dressBird(game.textures, current);
    return `In het cadeau: ${inSentence}!${isOn ? '' : ' Dat ligt klaar in de shop.'}`;
  };

  paused = false;
  await dressBird(game.textures, current).catch(() => undefined);
  panel.hide();
  hud.show(currentLevel(current));
  controls.enabled = true;
  audio.startMusic();
  const data: HouseSceneData = {
    save: current,
    audio,
    controls,
    onHud: (state) => hud.update(state),
    onMessage: (text) => hud.say(text),
    onPresent: openHere,
    onProgress: (visit) => {
      current = { ...current, visit };
      save(store, current);
    },
    onDead: () => showDead(current, audio),
    onEscaped: (seeds) => finishHouse(current, seeds, audio),
  };
  game.scene.stop('house');
  game.scene.start('house', data);
  hud.say(
    start.visit
      ? 'Welkom terug! Je gaat verder waar je was.'
      : 'Verzamel zaadjes en leg ze in een bakje bij een deur!',
  );
}

function pause(audio: GameAudio): void {
  game.scene.pause('house');
  game.sound.pauseAll();
  showPause(audio);
}

function showPause(audio: GameAudio): void {
  paused = true;
  controls.enabled = false;
  panel.show({
    bird: birdPicture('sit', load(store) ?? newGame('', 0)),
    title: 'Pauze',
    text: 'Even uitrusten. Als je stopt, ga je later hier weer verder.',
    help: true,
    buttons: [
      { text: 'Verder spelen', onClick: resume },
      playersButton(audio, () => showPause(audio)),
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
  const hasChoice = current.birds.length > 1 || current.owned.length > 0;
  controls.enabled = false;
  panel.show({
    bird: portrait('ouch', current),
    title: 'O nee!',
    text: `${current.birdName} heeft geen levens meer. De zaadjes uit dit huis ben je kwijt, maar je spaarpot is veilig.`,
    buttons: [
      { text: 'Probeer dit huis opnieuw', onClick: () => void play(current, audio) },
      ...(hasChoice
        ? [{ text: 'Eerst omkleden', quiet: true, onClick: () => openShop(current, audio, true) }]
        : []),
      playersButton(audio, () => showDead(current, audio)),
    ],
  });
}

function finishHouse(current: SaveGame, seeds: number, audio: GameAudio): void {
  const next = escaped(current, seeds);
  save(store, next);
  prepareFilm(next);
  showEscaped(next, audio);
}

function showEscaped(next: SaveGame, audio: GameAudio): void {
  controls.enabled = false;
  const seeds = next.savings;
  const level = currentLevel(next);
  const saved = `Je hebt nog ${seeds} zaadjes in je spaarpot.`;
  const toShop = { text: 'Naar de shop', onClick: () => openShop(next, audio) };
  const other = playersButton(audio, () => showEscaped(next, audio));
  const stop = { text: 'Stoppen', quiet: true, onClick: () => showTitle(audio) };
  if (hasEscapedAll(next)) {
    panel.show({
      bird: portrait('up', next),
      title: 'Alle huizen gehaald!',
      text: `Wat knap! ${saved} Er komen nog meer huizen. Tot die tijd kun je in huis ${level} zaadjes sparen.`,
      buttons: [toShop, other, stop],
    });
    return;
  }
  panel.show({
    bird: portrait('up', next),
    title: `${next.birdName} is ontsnapt!`,
    text: `Goed gedaan! ${saved} Maar mmm, wat ruikt daar zo lekker? Het lijkt wel ${treatOf(level, next.seed).text}!`,
    buttons: [toShop, other, stop],
  });
}

if (debug.has('debug')) Object.assign(window, { vogelEscape: game });

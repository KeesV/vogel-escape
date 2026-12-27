import Phaser from 'phaser';
import {
  CAT_SEEDS,
  DEAF_SECONDS,
  ENERGY,
  levelConfig,
  LIGHT_FEET_FACTOR,
  PRESENT_SEEDS,
  SEED_RAIN_COUNT,
  SUPERPOWER_SECONDS,
} from '../core/balance';
import { BIRDS } from '../core/birds';
import { hasPower } from '../core/clothes';
import { fireOf, furnitureSpec, perchOf, waterOf, type Furniture } from '../core/furniture';
import { contains, overlaps, peckArea, type Point, type Rect } from '../core/geometry';
import {
  CELL_H,
  CELL_W,
  columnCount,
  fingerprint,
  floorY,
  generateHouse,
  hatchInFloor,
  ROWS,
  WALL,
  type Door,
  type House,
  type Room,
  type Seed,
  type SurpriseKind,
} from '../core/house';
import { HouseRun } from '../core/houseRun';
import { currentLevel, type SaveGame } from '../core/saveGame';
import type { Visit } from '../core/visit';
import { Vitals, type Activity } from '../core/vitals';
import { wallSegments } from '../core/walls';
import { FONT } from './assets';
import type { GameAudio } from './audio';
import { BIRD_FRAME } from './birdArt';
import type { Controls } from './controls';
import { DEPTH, drawDarkness, drawOutside, drawRooms, drawShutter, drawSlot } from './drawHouse';
import { Fire } from './Fire';
import { RoomCat } from './RoomCat';
import { RoomSpeaker } from './RoomSpeaker';
import { fallenSeedSpot, SeedRain } from './SeedRain';

const BIRD_SCALE = 0.45;
const FLY_SPEED = 280;
const TIRED_SPEED = 170;
const SINK_SPEED = 45;
const TURBO_SPEED = 680;
const TURBO_SECONDS = 0.22;
const TURBO_COOLDOWN = 0.45;
const MEGA_SPEED = 1500;
const MEGA_SECONDS = (CELL_W - WALL) / MEGA_SPEED;
const MEGA_COOLDOWN = 0.9;
const PECK_SECONDS = 0.22;
const PECK_COOLDOWN = 0.4;
const DROP_SECONDS = 0.25;
const PERCH = 'perch';
const DEPOSIT_INTERVAL = 0.11;
const PICKUP_DISTANCE = 36;
const SECONDS_BETWEEN_SAVES = 1;
/** Shorter than after a hit, because the bird is not hurt. */
const PROTECTION_AFTER_BREAK = 1.4;

export interface HudState {
  energy: number;
  lives: number;
  seeds: number;
  tired: boolean;
  superpower: number;
  secondsUntilLifeLost: number | null;
  canDeposit: boolean;
}

export interface HouseSceneData {
  save: SaveGame;
  audio: GameAudio;
  controls: Controls;
  onHud(state: HudState): void;
  onMessage(text: string): void;
  /** Opens a present; returns what the bird says, or null when it holds seeds. */
  onPresent(): string | null;
  /** Tells how far the bird is, or null when it has to start this house again. */
  onProgress(visit: Visit | null): void;
  onDead(): void;
  onEscaped(seeds: number): void;
}

interface Pickup {
  image: Phaser.GameObjects.Image;
  roomId: number;
  take(): boolean;
}

const rainSeedId = (room: Room, index: number) => `rain-${room.id}-${index}`;

export class HouseScene extends Phaser.Scene {
  run!: HouseRun;
  vitals!: Vitals;
  bird!: Phaser.Physics.Arcade.Sprite;
  private ctx!: HouseSceneData;
  private house!: House;
  private houseKey = '';
  private currentRoom!: Room;
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  cats: RoomCat[] = [];
  fires: Fire[] = [];
  speakers: RoomSpeaker[] = [];
  pickups: Pickup[] = [];
  private beds: Rect[] = [];
  private pools: Rect[] = [];
  /** Rooms of cats that were beaten once. */
  private readonly beatenCats = new Set<number>();
  private counters = new Map<string, Phaser.GameObjects.Text>();
  private shutters = new Map<string, Phaser.GameObjects.Graphics>();
  private shutterBodies = new Map<string, Phaser.GameObjects.GameObject>();
  private darkness = new Map<number, Phaser.GameObjects.Container>();
  private rains: SeedRain[] = [];
  private sleepText!: Phaser.GameObjects.Text;
  private state: 'playing' | 'ended' = 'playing';
  private lastFlap = 0;
  private groundedTime = 0;
  private turboTime = 0;
  private turboCooldown = 0;
  private isMega = false;
  private peckTime = 0;
  private peckCooldown = 0;
  private hasPeckedSpeaker = false;
  private catSeen = false;
  private gapSeen = false;
  private fireSeen = false;
  private mittsSeen = false;
  private speakerSeen = false;
  private headphonesSeen = false;
  private playTime = 0;
  private depositWait = 0;
  private dropTime = 0;
  private wasPressingDown = false;
  private messageWait = 0;
  private wasTired = false;
  private readonly surprisesSeen = new Set<number>();
  private readonly surprisesTaken = new Set<number>();
  private saveWait = 0;

  constructor() {
    super('house');
  }

  init(data: HouseSceneData): void {
    this.ctx = data;
    this.cats = [];
    this.fires = [];
    this.speakers = [];
    this.surprisesSeen.clear();
    this.surprisesTaken.clear();
    this.pickups = [];
    this.beds = [];
    this.pools = [];
    this.beatenCats.clear();
    this.counters.clear();
    this.shutters.clear();
    this.shutterBodies.clear();
    this.darkness.clear();
    this.rains = [];
    this.state = 'playing';
    this.groundedTime = this.turboTime = this.turboCooldown = 0;
    this.depositWait = this.messageWait = this.dropTime = 0;
    this.wasPressingDown = this.isMega = false;
    this.wasTired = this.catSeen = this.fireSeen = this.mittsSeen = this.gapSeen = false;
    this.speakerSeen = this.headphonesSeen = this.hasPeckedSpeaker = false;
    this.playTime = 0;
    this.peckTime = this.peckCooldown = 0;
    this.saveWait = SECONDS_BETWEEN_SAVES;
  }

  create(): void {
    const { save, audio } = this.ctx;
    this.house = generateHouse(currentLevel(save), save.seed);
    this.houseKey = fingerprint(this.house);
    const visit = this.savedVisit();
    this.run = new HouseRun(this.house, save.savings, visit ?? undefined);
    const shoes = hasPower(save.worn, 'lightFeet') ? LIGHT_FEET_FACTOR : 1;
    this.vitals = new Vitals(BIRDS[save.bird].flyingCost * shoes);
    const { cat, heat, speaker } = levelConfig(this.house.level);
    const start = this.startSpot(visit);
    this.currentRoom =
      this.house.rooms.find((r) => contains(r.rect, start)) ?? this.house.rooms[0]!;
    if (visit) this.restore(visit);

    drawOutside(this, this.house);
    drawRooms(this, this.house);
    this.buildSolids();
    this.buildDoors();
    for (const room of this.house.rooms) {
      if (room.cat)
        this.cats.push(new RoomCat(this, room, room.cat, cat, audio, this.kind.scaresCats));
      for (const item of room.furniture) {
        if (fireOf(item)) this.fires.push(new Fire(this, room, item, heat, audio));
        if (item.kind !== 'speaker') continue;
        const isBroken = visit?.brokenSpeakers.includes(room.id) ?? false;
        this.speakers.push(new RoomSpeaker(this, room, item, speaker, audio, isBroken));
      }
      for (const seed of room.seeds) this.placeSeed(room, seed);
      this.placeSurprise(room);
      if (!this.run.isRoomOpen(room.id)) this.darkness.set(room.id, drawDarkness(this, room));
    }
    this.createBird(start);
    this.setUpCamera();
    this.events.on('pause', this.saveProgress, this);
    this.events.once('shutdown', () => this.events.off('pause', this.saveProgress, this));
  }

  /** How far the bird was, if that was in exactly this house. */
  private savedVisit(): Visit | null {
    const { visit } = this.ctx.save;
    return visit?.house === this.houseKey ? visit : null;
  }

  /** Where the bird was, or else the place where every house starts. */
  private startSpot(visit: Visit | null): Point {
    const { rooms, doors, gaps, spawn } = this.house;
    const places = [...rooms.map((r) => r.rect), ...[...doors, ...gaps].map((d) => d.opening)];
    return visit && places.some((place) => contains(place, visit)) ? visit : spawn;
  }

  private restore(visit: Visit): void {
    const { energy, lives, superpower } = visit;
    Object.assign(this.vitals, { energy, lives, superpower });
    // Time to look around before a cat can jump.
    this.vitals.protection = PROTECTION_AFTER_BREAK;
    visit.surprised.forEach((id) => this.surprisesSeen.add(id));
    visit.taken.forEach((id) => this.surprisesTaken.add(id));
    visit.beatenCats.forEach((id) => this.beatenCats.add(id));
  }

  private saveProgress(): void {
    if (this.state === 'ended' || this.vitals.dead) return;
    this.saveWait = SECONDS_BETWEEN_SAVES;
    const { energy, lives, superpower } = this.vitals;
    this.ctx.onProgress({
      ...this.run.progress,
      house: this.houseKey,
      x: this.bird.x,
      y: this.bird.y,
      energy,
      lives,
      superpower,
      surprised: [...this.surprisesSeen],
      taken: [...this.surprisesTaken],
      beatenCats: [...this.beatenCats],
      brokenSpeakers: this.speakers.filter((s) => s.isBroken).map((s) => s.room.id),
    });
  }

  override update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    const { audio } = this.ctx;
    if (this.state === 'ended') {
      audio.update(dt, false, false);
      return;
    }
    this.messageWait -= dt;
    const activity = this.moveBird(dt);
    this.trackRoom();
    this.checkGaps();
    this.updateVitals(dt, activity);
    this.updatePeck(dt);
    this.updateCats(dt, activity === 'swim');
    this.updateFires(dt);
    this.updateSpeakers(dt);
    for (const rain of this.rains) rain.update(dt, this.bird);
    this.collectPickups();
    const door = activity === 'fly' ? undefined : this.doorAtBird();
    this.updateDeposit(dt, door);
    this.updateLooks(activity);
    this.sendHud(door !== undefined);
    audio.update(dt, this.inDanger(), activity === 'bed');

    this.saveWait -= dt;
    if (this.saveWait <= 0) this.saveProgress();
    if (this.vitals.dead) this.die();
    else this.checkEscape();
  }

  // --- Building the house ---

  private addSolid(rect: Rect, oneWay = false): Phaser.GameObjects.Zone {
    const zone = this.add.zone(rect.x + rect.w / 2, rect.y + rect.h / 2, rect.w, rect.h);
    this.solids.add(zone);
    if (oneWay) {
      const { checkCollision } = zone.body as unknown as Phaser.Physics.Arcade.StaticBody;
      checkCollision.down = checkCollision.left = checkCollision.right = false;
      zone.setName(PERCH);
    }
    return zone;
  }

  private buildSolids(): void {
    this.solids = this.physics.add.staticGroup();
    for (const wall of wallSegments(this.house)) this.addSolid(wall);
    for (const room of this.house.rooms) {
      for (const item of room.furniture) {
        const water = this.kind.swims && waterOf(item);
        const perch = water || perchOf(item);
        if (!perch) continue;
        if (water) this.fillPool(item, water);
        this.addSolid({ ...perch, h: 8 }, true);
        if (item.kind === 'bed') this.beds.push({ ...perch, y: perch.y - 12, h: 24 });
      }
    }
  }

  /** A swimming bird stands on the bottom, behind the front of the bath or aquarium. */
  private fillPool(item: Furniture, water: { x: number; y: number; w: number }): void {
    this.pools.push({ ...water, y: water.y - 12, h: 24 });
    const { w, h } = furnitureSpec(item.kind);
    const front = this.add.image(item.x, item.y, item.kind).setOrigin(0).setDisplaySize(w, h);
    const surface = (water.y - item.y - 9) / front.scaleY;
    front.setCrop(0, surface, front.width, front.height - surface).setDepth(DEPTH.water);
  }

  private buildDoors(): void {
    if (!this.kind.fitsGaps) for (const { opening } of this.house.gaps) this.addSolid(opening);
    for (const door of this.house.doors) {
      this.addSolid({ ...door.ledge, h: 8 }, true);
      this.counters.set(door.id, drawSlot(this, this.house, door));
      this.updateCounter(door);
      const isOpen = this.run.isDoorOpen(door);
      if (door.to === null) {
        const { x, y, w, h } = door.opening;
        this.add.image(x, y, 'exit').setOrigin(0).setDisplaySize(w, h).setDepth(DEPTH.furniture);
        if (isOpen) this.shineLight(door.opening);
      } else if (!isOpen) {
        this.shutters.set(door.id, drawShutter(this, door.opening));
        this.shutterBodies.set(door.id, this.addSolid(door.opening));
      }
    }
  }

  private placeSurprise(room: Room): void {
    if (!room.surprise) return;
    const { kind, item, bonusSeeds } = room.surprise;
    for (const seed of bonusSeeds) this.placeSeed(room, seed);
    if (kind === 'seedRain' && this.surprisesSeen.has(room.id)) this.placeFallenSeeds(room);
    const pickup = {
      life: { picture: 'heart', take: () => this.takeLife() },
      superpower: { picture: 'bolt', take: () => this.takeSuperpower() },
      present: { picture: 'present', take: () => this.takePresent() },
    }[kind as string];
    if (!pickup || this.surprisesTaken.has(room.id)) return;

    const image = this.add.image(item.x, item.y, pickup.picture);
    image.setDepth(DEPTH.seed);
    this.tweens.add({ targets: image, y: item.y - 14, yoyo: true, repeat: -1, duration: 700 });
    const take = () => {
      if (!pickup.take()) return false;
      this.surprisesTaken.add(room.id);
      this.saveWait = 0;
      return true;
    };
    this.pickups.push({ image, roomId: room.id, take });
  }

  /** Puts down a seed, unless the bird took it already. */
  private placeSeed(room: Room, { id, x, y }: Seed): void {
    if (!this.run.hasCollected(id)) this.addSeed(this.add.image(x, y, 'seed'), room.id, id);
  }

  private placeFallenSeeds(room: Room): void {
    const hole = hatchInFloor(room, this.house.doors);
    for (let i = 0; i < SEED_RAIN_COUNT; i++) {
      this.placeSeed(room, { id: rainSeedId(room, i), ...fallenSeedSpot(room, hole, i) });
    }
  }

  private takeLife(): boolean {
    if (!this.vitals.addLife()) {
      this.say('Je hebt al 3 levens. Dit hartje blijft hier op je wachten!');
      return false;
    }
    this.ctx.audio.play('bonus');
    return true;
  }

  private takeSuperpower(): boolean {
    this.vitals.startSuperpower();
    this.ctx.audio.play('bonus');
    this.say(`Superkracht! ${SUPERPOWER_SECONDS} seconden niet moe!`, true);
    return true;
  }

  private takePresent(): boolean {
    this.ctx.audio.play('bonus');
    const text = this.ctx.onPresent();
    if (!text) this.run.wallet += PRESENT_SEEDS;
    this.say(text ?? `In het cadeau zitten ${PRESENT_SEEDS} zaadjes!`, true);
    return true;
  }

  private addSeed(image: Phaser.GameObjects.Image, roomId: number, id: string): void {
    image.setDisplaySize(22, 26).setDepth(DEPTH.seed);
    this.pickups.push({
      image,
      roomId,
      take: () => {
        this.ctx.audio.play('pickup', 0.4, 0.95 + Math.random() * 0.2);
        return this.run.collect(id);
      },
    });
  }

  private createBird({ x, y }: Point): void {
    this.bird = this.physics.add
      .sprite(x, y, 'bird-mid')
      .setScale(this.birdScale)
      .setDepth(DEPTH.bird);
    // The middle of the bird itself, without the space for hats above it.
    this.bird.setOrigin(0.5, (56 - BIRD_FRAME.y) / BIRD_FRAME.h);
    // A duck is as hard to hit as a sparrow. The feet stay where they are in the drawing.
    const narrow = this.kind.swims ? 1 / this.kind.size : 1;
    const [w, h] = [70 * narrow, 60 * narrow];
    this.bird.setBodySize(w, h, false).setOffset(64 - w / 2, 106 - h - BIRD_FRAME.y);
    this.physics.add.collider(this.bird, this.solids, undefined, (_bird, solid) => {
      const isPerch = (solid as Phaser.GameObjects.Zone).name === PERCH;
      return !isPerch || this.dropTime <= 0;
    });
    this.sleepText = this.add
      .text(0, 0, 'z z Z', { fontFamily: FONT, fontSize: 26, color: '#4a4f9c' })
      .setResolution(2)
      .setDepth(DEPTH.text)
      .setVisible(false);
  }

  private setUpCamera(): void {
    const camera = this.cameras.main;
    camera.setBackgroundColor('#a9dcf5');
    // Touch buttons cover the bottom of the screen, so leave room below the house there.
    const ground = this.ctx.controls.touch ? 230 : 90;
    camera.setBounds(
      -700,
      -420,
      columnCount(this.house) * CELL_W + 1400,
      ROWS * CELL_H + 420 + ground,
    );
    camera.startFollow(this.bird, false, 0.09, 0.09);
    const fit = () => {
      const { width, height } = this.scale;
      camera.setZoom(Math.min(height / 620, width / 760));
    };
    fit();
    camera.centerOn(this.bird.x, this.bird.y);
    this.scale.on('resize', fit);
    this.events.once('shutdown', () => this.scale.off('resize', fit));
    camera.fadeIn(350, 20, 18, 40);
  }

  private get kind() {
    return BIRDS[this.ctx.save.bird];
  }

  private get birdScale(): number {
    return BIRD_SCALE * this.kind.size;
  }

  // --- Every frame ---

  private moveBird(dt: number): Activity {
    const { controls, audio } = this.ctx;
    const body = this.bird.body as Phaser.Physics.Arcade.Body;
    const { x, y } = controls.direction;

    this.turboCooldown -= dt;
    this.turboTime -= dt;
    if (this.isMega) this.checkMegaEnd(body);
    if (controls.take('turbo') && this.turboCooldown <= 0) this.startTurbo(x, y);

    const onGround = body.blocked.down || body.touching.down;
    // Pressing down again while sitting drops the bird through a shelf.
    this.dropTime -= dt;
    if (onGround && y > 0.5 && !this.wasPressingDown) this.dropTime = DROP_SECONDS;
    this.wasPressingDown = y > 0.5;
    this.groundedTime = onGround ? 0.12 : this.groundedTime - dt;
    if (this.turboTime <= 0) {
      const isSlow = this.vitals.exhausted && this.vitals.superpower <= 0;
      const speed = (isSlow ? TIRED_SPEED : FLY_SPEED) * this.kind.speed;
      const blend = 1 - Math.exp(-9 * dt);
      const targetY = y === 0 ? SINK_SPEED : y * speed;
      body.velocity.x += (x * speed - body.velocity.x) * blend;
      body.velocity.y += (targetY - body.velocity.y) * blend;
      // Keep pressing gently on the perch, otherwise contact is lost now and then.
      if (onGround && y >= 0) body.velocity.y = Math.max(body.velocity.y, SINK_SPEED);
    }
    if (x !== 0) this.bird.setFlipX(x < 0);

    const sitting = this.groundedTime > 0 && this.turboTime <= 0 && x === 0 && y >= 0;
    if (!sitting) {
      this.flapSound(audio, body);
      return 'fly';
    }
    const feet = { x: this.bird.x, y: body.bottom };
    if (this.pools.some((pool) => contains(pool, feet))) return 'swim';
    return this.beds.some((bed) => contains(bed, feet)) ? 'bed' : 'perch';
  }

  private flapSound(audio: GameAudio, body: Phaser.Physics.Arcade.Body): void {
    if (body.velocity.length() < 90 || this.time.now - this.lastFlap < 330) return;
    this.lastFlap = this.time.now;
    audio.play('flap', 0.3, 0.9 + Math.random() * 0.2);
  }

  /** With the hero suit a turbo from a standstill crosses the whole room. */
  private startMega(x: number, y: number): boolean {
    const { save, audio } = this.ctx;
    if (!hasPower(save.worn, 'megaTurbo') || this.groundedTime <= 0) return false;
    if (!this.vitals.turbo(ENERGY.megaTurboCost)) return false;

    const { rect } = this.currentRoom;
    let left = x < 0 || (x === 0 && this.bird.flipX);
    // Turn around instead of flying into the wall next to the bird.
    const space = left ? this.bird.x - rect.x : rect.x + rect.w - this.bird.x;
    if (x === 0 && y >= 0 && space < rect.w / 4) left = !left;

    const up = Math.min(0, y);
    const sideways =
      x === 0 && up < 0 ? 0 : left ? -Math.max(Math.abs(x), 0.01) : Math.max(x, 0.01);
    const length = Math.hypot(sideways, up);
    this.isMega = true;
    this.turboTime = MEGA_SECONDS;
    this.turboCooldown = MEGA_COOLDOWN;
    this.bird.setFlipX(left);
    this.bird.setVelocity((sideways / length) * MEGA_SPEED, (up / length) * MEGA_SPEED);
    audio.play('flap', 1, 0.5);
    audio.play('bonus', 0.35, 1.5);
    for (let i = 0; i < 12; i++) this.leaveTrail(i * 40, 0xffd23f);
    return true;
  }

  private checkMegaEnd(body: Phaser.Physics.Arcade.Body): void {
    const { blocked, touching, velocity } = body;
    const hitWall = [blocked, touching].some((side) => side.left || side.right || side.up);
    if (!hitWall && this.turboTime > 0) return;
    this.isMega = false;
    this.turboTime = 0;
    velocity.setLength(Math.min(velocity.length(), FLY_SPEED));
    if (hitWall) {
      this.ctx.audio.play('slam', 0.25, 1.4);
      this.cameras.main.shake(120, 0.004);
    }
  }

  private startTurbo(x: number, y: number): void {
    if (this.startMega(x, y)) return;
    if (!this.vitals.turbo()) {
      this.ctx.audio.play('refuse', 0.4);
      this.say(`${this.name} is te moe voor een turbo-flap!`);
      return;
    }
    this.turboTime = TURBO_SECONDS;
    this.turboCooldown = TURBO_COOLDOWN;
    const still = x === 0 && y === 0;
    const angle = still ? (this.bird.flipX ? Math.PI : 0) : Math.atan2(y, x);
    const speed = TURBO_SPEED * this.kind.speed;
    this.bird.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    this.ctx.audio.play('flap', 0.9, 0.7);
    for (let i = 0; i < 4; i++) this.leaveTrail(i * 50);
  }

  private leaveTrail(delay: number, tint = 0xffffff): void {
    this.time.delayedCall(delay, () => {
      const ghost = this.add.image(this.bird.x, this.bird.y, 'bird-mid').setScale(this.birdScale);
      ghost.setOrigin(this.bird.originX, this.bird.originY).setTint(tint);
      ghost.setFlipX(this.bird.flipX).setAlpha(0.35).setDepth(DEPTH.cat);
      this.tweens.add({
        targets: ghost,
        alpha: 0,
        duration: 260,
        onComplete: () => ghost.destroy(),
      });
    });
  }

  private trackRoom(): void {
    const room = this.house.rooms.find((r) => contains(r.rect, this.bird));
    if (!room || room === this.currentRoom) return;
    this.currentRoom = room;
    this.run.visit(room.id);
    this.lightUp(room.id);
    if (room.surprise && !this.surprisesSeen.has(room.id)) {
      this.surprisesSeen.add(room.id);
      this.revealSurprise(room, room.surprise.kind);
    }
    if (!this.speakerSeen && this.speakers.some((s) => s.room === room && !s.isBroken)) {
      this.speakerSeen = true;
      this.say(this.speakerAdvice(), true);
    } else if (room.cat && !room.surprise && !this.catSeen) {
      this.catSeen = true;
      const how = this.ctx.controls.touch ? 'Tik op Pikken' : 'Druk op F';
      this.say(
        this.kind.scaresCats
          ? 'Een kat! Hij is bang voor je.'
          : `Een kat! ${how} als hij vlak voor je snavel is.`,
        true,
      );
    } else if (!this.fireSeen && this.fires.some((fire) => fire.room === room)) {
      this.fireSeen = true;
      this.say('Pas op, heet! Zie je een "!"? Dan komen de vlammen.', true);
    }
  }

  private speakerAdvice(): string {
    const { worn } = this.ctx.save;
    if (hasPower(worn, 'smash')) {
      const how = this.ctx.controls.touch ? 'tik op Pikken' : 'druk op F';
      return `Een speaker! Vlieg ernaartoe en ${how} om hem kapot te slaan!`;
    }
    if (hasPower(worn, 'soundproof')) return 'Een speaker! Gelukkig heb je een koptelefoon op.';
    return 'Herrie! Vlieg door de openingen in de geluidsgolven!';
  }

  /** Takes the darkness away, also when the bird came in through a gap. */
  private lightUp(roomId: number): void {
    const darkness = this.darkness.get(roomId);
    if (!darkness) return;
    this.darkness.delete(roomId);
    this.tweens.add({ targets: darkness, alpha: 0, duration: 700 });
  }

  private checkGaps(): void {
    if (this.kind.fitsGaps || this.gapSeen) return;
    const body = this.bird.body as Phaser.Physics.Arcade.Body;
    const isAtGap = this.house.gaps.some(({ opening }) =>
      overlaps({ x: body.x, y: body.y, w: body.width, h: body.height }, opening, 6),
    );
    if (!isAtGap) return;
    this.gapSeen = true;
    this.say('Dit gaatje is te klein. Alleen een mus past erdoor!', true);
  }

  private revealSurprise(room: Room, kind: SurpriseKind): void {
    const texts: Record<SurpriseKind, string> = {
      treasure: 'Verrassing: een schat vol zaadjes!',
      life: 'Verrassing: een extra leven!',
      superpower: 'Verrassing: een superkracht!',
      present: 'Verrassing: een cadeau!',
      bed: 'Verrassing: een lekker bed!',
      seedRain: 'Zaadjesregen! Ontwijk ze en raap ze daarna op!',
      trap: 'Een valstrik! Pas op voor de kat!',
    };
    this.say(texts[kind], true);
    this.ctx.audio.play(kind === 'trap' ? 'refuse' : 'bonus');
    if (kind !== 'seedRain') return;
    let landed = 0;
    const hole = hatchInFloor(room, this.house.doors);
    const rain = new SeedRain(
      this,
      room,
      hole,
      () => {
        this.vitals.hitByFlyingSeed();
        this.ctx.audio.play('hurt', 0.5, 1.4);
        this.cameras.main.shake(90, 0.003);
      },
      (image) => this.addSeed(image, room.id, rainSeedId(room, landed++)),
    );
    this.rains.push(rain);
  }

  private updateVitals(dt: number, activity: Activity): void {
    if (this.vitals.update(dt, activity) > 0) {
      this.ctx.audio.play('hurt');
      this.cameras.main.flash(250, 255, 90, 90);
    }
    if (this.vitals.tired && !this.wasTired) {
      this.ctx.audio.play('tired', 0.5, 0.7);
      this.say(`${this.name} is moe! Zoek een plek om te zitten.`, true);
    }
    this.wasTired = this.vitals.tired;
  }

  private updatePeck(dt: number): void {
    this.peckTime -= dt;
    this.peckCooldown -= dt;
    const wantsToPeck = this.ctx.controls.take('peck');
    if (wantsToPeck && this.peckCooldown <= 0) {
      this.peckTime = PECK_SECONDS;
      this.peckCooldown = PECK_COOLDOWN;
      this.hasPeckedSpeaker = false;
      this.ctx.audio.play('plop', 0.5, 1.8);
    }
    if (this.peckTime <= 0) return;

    const area = peckArea(this.bird, this.bird.flipX);
    for (const cat of this.cats) {
      if (cat.room !== this.currentRoom || !overlaps(area, cat.hitBox)) continue;
      if (cat.peck(this.bird.x, this.kind.peckPower)) this.celebratePeck(cat);
    }
    for (const speaker of this.speakers) {
      if (speaker.room !== this.currentRoom || speaker.isBroken || this.hasPeckedSpeaker) continue;
      if (overlaps(area, speaker.area)) this.peckSpeaker(speaker);
    }
  }

  private peckSpeaker(speaker: RoomSpeaker): void {
    const { audio, save } = this.ctx;
    this.hasPeckedSpeaker = true;
    if (!hasPower(save.worn, 'smash')) {
      audio.play('refuse', 0.4);
      this.say('Pikken helpt niet. Met een hamertje uit de shop kan hij wel kapot!', true);
      return;
    }
    speaker.smash();
    this.cameras.main.shake(110, 0.005);
    if (speaker.isBroken) {
      audio.play('crash', 1);
      audio.play('win', 0.6);
      this.say('KRAK! De speaker is kapot. Lekker stil!', true);
      return;
    }
    audio.play('crash', 0.6, 1.5);
    this.say(`Bonk! Nog ${speaker.strength} keer.`, true);
  }

  private celebratePeck(cat: RoomCat): void {
    const { audio } = this.ctx;
    audio.play('meow', 0.8, 1.5);
    audio.play('hurt', 0.4, 0.7);
    this.cameras.main.shake(90, 0.004);
    if (!cat.beaten) {
      this.say('Raak! De kat heeft nog 1 leven.', true);
      return;
    }
    audio.play('win', 0.7);
    // Only the first time, otherwise there is no need to choose between rooms any more.
    const isFirst = !this.beatenCats.has(cat.room.id);
    this.beatenCats.add(cat.room.id);
    if (isFirst) this.run.wallet += CAT_SEEDS;
    const reward = isFirst ? ` Je krijgt ${CAT_SEEDS} zaadjes.` : '';
    this.say(`Hoera, de kat is verslagen!${reward}`, true);
  }

  private updateFires(dt: number): void {
    this.playTime += dt;
    const body = this.bird.body as Phaser.Physics.Arcade.Body;
    const birdBox = { x: body.x, y: body.y, w: body.width, h: body.height };
    for (const fire of this.fires) {
      const here = fire.room === this.currentRoom;
      fire.update(this.playTime, here);
      const area = fire.hotArea;
      if (here && area && overlaps(birdBox, area)) this.touchFire(area);
    }
  }

  private touchFire(area: Rect): void {
    if (hasPower(this.ctx.save.worn, 'fireproof')) {
      if (!this.mittsSeen) this.say('Dankzij je ovenwantjes voel je niks van het vuur!', true);
      this.mittsSeen = true;
      return;
    }
    if (!this.vitals.hit()) return;
    this.turboTime = 0;
    this.isMega = false;
    this.bird.setVelocity(this.bird.x < area.x + area.w / 2 ? -260 : 260, -420);
    this.ctx.audio.play('hurt', 0.8);
    this.cameras.main.shake(200, 0.008);
    this.say(`Au, heet! ${this.name} heeft zich gebrand!`, true);
  }

  private updateSpeakers(dt: number): void {
    const { center } = this.bird.body as Phaser.Physics.Arcade.Body;
    for (const speaker of this.speakers) {
      const here = speaker.room === this.currentRoom;
      speaker.update(dt, here);
      if (here && speaker.hits(center)) this.hearSpeaker(speaker);
    }
  }

  private hearSpeaker(speaker: RoomSpeaker): void {
    const { audio, save } = this.ctx;
    if (hasPower(save.worn, 'soundproof')) {
      if (!this.headphonesSeen) this.say('Dankzij je koptelefoon hoor je niks!', true);
      this.headphonesSeen = true;
      return;
    }
    if (!this.vitals.hit()) return;
    this.turboTime = 0;
    this.isMega = false;
    this.bird.setVelocity(this.bird.x < speaker.x ? -300 : 300, -160);
    audio.play('hurt', 0.8);
    audio.deafen(DEAF_SECONDS);
    this.cameras.main.shake(260, 0.01);
    this.say(`WAT EEN HERRIE! ${this.name} hoort even bijna niks meer!`, true);
  }

  private updateCats(dt: number, isSwimming: boolean): void {
    const body = this.bird.body as Phaser.Physics.Arcade.Body;
    const birdBox = { x: body.x, y: body.y, w: body.width, h: body.height };
    for (const cat of this.cats) {
      const here = cat.room === this.currentRoom && !isSwimming;
      cat.update(dt, here ? this.bird : null);
      if (!here || cat.harmless || !overlaps(birdBox, cat.hitBox)) continue;
      if (!this.vitals.hit()) continue;
      this.turboTime = 0;
      this.isMega = false;
      this.bird.setVelocity(this.bird.x < cat.x ? -320 : 320, -420);
      this.ctx.audio.play('hurt', 0.8);
      this.cameras.main.shake(200, 0.008);
      this.say(`Au! De kat heeft ${this.name} te pakken!`, true);
    }
  }

  private collectPickups(): void {
    this.pickups = this.pickups.filter((pickup) => {
      const { image, roomId } = pickup;
      const distance = Math.hypot(image.x - this.bird.x, image.y - this.bird.y);
      if (roomId !== this.currentRoom.id || distance > PICKUP_DISTANCE) return true;
      if (!pickup.take()) return true;
      this.tweens.killTweensOf(image);
      this.tweens.add({
        targets: image,
        y: image.y - 40,
        alpha: 0,
        duration: 220,
        onComplete: () => image.destroy(),
      });
      return false;
    });
  }

  private doorAtBird(): Door | undefined {
    const feet = (this.bird.body as Phaser.Physics.Arcade.Body).bottom;
    return this.house.doors.find(
      (door) =>
        !this.run.isDoorOpen(door) &&
        Math.abs(feet - door.ledge.y) < 8 &&
        this.bird.x > door.ledge.x - 15 &&
        this.bird.x < door.ledge.x + door.ledge.w + 15,
    );
  }

  private updateDeposit(dt: number, door: Door | undefined): void {
    this.depositWait -= dt;
    if (!door || !this.ctx.controls.deposit || this.depositWait > 0) return;
    this.depositWait = DEPOSIT_INTERVAL;

    const { audio } = this.ctx;
    const result = this.run.deposit(door);
    if (result === 'noSeeds' || result === 'reserved') {
      this.depositWait = 0.6;
      audio.play('refuse', 0.4);
      this.say(
        result === 'noSeeds'
          ? 'Je zaadjes zijn op. Zoek er nog meer!'
          : 'Bewaar je zaadjes! Je hebt ze nodig voor de grote deur.',
      );
      return;
    }
    this.updateCounter(door);
    audio.play('plop', 0.7, 0.8 + (this.run.deposited(door) / door.price) * 0.7);
    this.throwSeedInBowl(door);
    if (result === 'opened') this.openDoor(door);
  }

  private updateCounter(door: Door): void {
    const text = this.run.isDoorOpen(door)
      ? 'Open!'
      : `${this.run.deposited(door)} / ${door.price}`;
    this.counters.get(door.id)!.setText(text);
  }

  private throwSeedInBowl(door: Door): void {
    const seed = this.add.image(this.bird.x, this.bird.y - 16, 'seed').setDisplaySize(18, 22);
    seed.setDepth(DEPTH.effect);
    this.tweens.add({
      targets: seed,
      x: door.bowl.x,
      y: { value: door.bowl.y - 18, ease: 'Back.easeIn' },
      duration: 180,
      onComplete: () => seed.destroy(),
    });
  }

  private openDoor(door: Door): void {
    this.ctx.audio.play('door', 0.9);
    if (door.to === null) {
      this.say('De grote deur is open! Vlieg naar buiten!', true);
      this.shineLight(door.opening);
      return;
    }
    this.shutterBodies.get(door.id)!.destroy();
    const shutter = this.shutters.get(door.id)!;
    this.tweens.add({ targets: shutter, alpha: 0, duration: 300 });
    this.lightUp(door.to);
  }

  private shineLight({ x, y, w, h }: Rect): void {
    const light = this.add.rectangle(x + 10, y + 10, w - 20, h - 10, 0xfff7c2).setOrigin(0);
    light.setDepth(DEPTH.door).setAlpha(0);
    this.tweens.add({ targets: light, alpha: 0.95, duration: 400 });
    this.tweens.add({
      targets: light,
      alpha: 0.6,
      delay: 400,
      duration: 500,
      yoyo: true,
      repeat: -1,
    });
  }

  private updateLooks(activity: Activity): void {
    const { tired, protection } = this.vitals;
    if (protection > 1.4) this.bird.stop().setTexture('bird-ouch');
    else if (activity === 'fly') this.bird.play(tired ? 'tired-fly' : 'fly', true);
    else if (activity === 'bed') this.bird.stop().setTexture('bird-sleep');
    else if (activity === 'swim') this.bird.stop().setTexture('bird-sit');
    else this.bird.stop().setTexture(tired ? 'bird-tired-sit' : 'bird-sit');

    // Two quick nods with the head.
    const nod =
      this.peckTime > 0 ? Math.abs(Math.sin((this.peckTime / PECK_SECONDS) * 2 * Math.PI)) : 0;
    this.bird.setAngle(nod * (this.bird.flipX ? -38 : 38));

    this.bird.setAlpha(protection > 0 && Math.floor(protection * 10) % 2 === 0 ? 0.4 : 1);
    if (this.vitals.superpower > 0) this.bird.setTint(0xfff2a0);
    else this.bird.clearTint();
    this.sleepText
      .setVisible(activity === 'bed')
      .setPosition(this.bird.x + 14, this.bird.y - 58 + Math.sin(this.time.now / 300) * 5);
  }

  private inDanger(): boolean {
    if (this.vitals.secondsUntilLifeLost !== null) return true;
    const isLoud = this.speakers.some((s) => s.room === this.currentRoom && !s.isBroken);
    if (isLoud && !hasPower(this.ctx.save.worn, 'soundproof')) return true;
    return this.cats.some(
      (cat) =>
        !cat.beaten &&
        !this.kind.scaresCats &&
        cat.room === this.currentRoom &&
        Math.abs(cat.x - this.bird.x) < 330,
    );
  }

  private sendHud(canDeposit: boolean): void {
    const { energy, lives, tired, superpower, secondsUntilLifeLost } = this.vitals;
    this.ctx.onHud({
      energy,
      lives,
      tired,
      superpower,
      secondsUntilLifeLost,
      canDeposit,
      seeds: this.run.wallet,
    });
  }

  // --- The end ---

  private checkEscape(): void {
    const exit = this.house.doors.find((d) => d.to === null)!;
    if (!this.run.isDoorOpen(exit) || !contains(exit.opening, this.bird)) return;
    this.state = 'ended';
    this.ctx.audio.play('win', 0.9);
    this.bird.play('fly');
    this.bird.body!.enable = false;
    this.tweens.add({
      targets: this.bird,
      x: exit.opening.x + exit.opening.w / 2,
      y: exit.opening.y + 90,
      scale: 0.12,
      alpha: 0,
      duration: 900,
      onComplete: () => this.ctx.onEscaped(this.run.wallet),
    });
  }

  private die(): void {
    this.state = 'ended';
    this.ctx.onProgress(null);
    this.sendHud(false);
    this.sleepText.setVisible(false);
    this.bird.stop().setTexture('bird-ouch').setAlpha(1);
    this.bird.body!.enable = false;
    this.tweens.add({
      targets: this.bird,
      y: floorY(this.currentRoom) - 20,
      angle: 180,
      ease: 'Bounce.easeOut',
      duration: 900,
      onComplete: () => this.ctx.onDead(),
    });
  }

  private get name(): string {
    return this.ctx.save.birdName;
  }

  /** Less important messages wait their turn so they do not flicker. */
  private say(text: string, important = false): void {
    if (!important && this.messageWait > 0) return;
    this.messageWait = 2.5;
    this.ctx.onMessage(text);
  }
}

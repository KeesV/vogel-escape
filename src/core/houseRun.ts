import { exitPath, type Door, type House } from './house';

export type DepositResult = 'deposited' | 'opened' | 'noSeeds' | 'reserved' | 'alreadyOpen';

/** One attempt at a house: which seeds were found and which doors are open. */
export class HouseRun {
  wallet: number;
  private readonly collected = new Set<string>();
  private readonly deposits = new Map<string, number>();
  private readonly path: Door[];

  constructor(
    readonly house: House,
    savings: number,
  ) {
    this.wallet = savings;
    this.path = exitPath(house);
  }

  collect(seedId: string): boolean {
    if (this.collected.has(seedId)) return false;
    this.collected.add(seedId);
    this.wallet++;
    return true;
  }

  deposited(door: Door): number {
    return this.deposits.get(door.id) ?? 0;
  }

  isDoorOpen(door: Door): boolean {
    return this.deposited(door) >= door.price;
  }

  isRoomOpen(roomId: number): boolean {
    const door = this.house.doors.find((d) => d.to === roomId);
    return !door || this.isDoorOpen(door);
  }

  /** Puts one seed in the bowl of a door. */
  deposit(door: Door): DepositResult {
    if (this.isDoorOpen(door)) return 'alreadyOpen';
    if (this.wallet <= 0) return 'noSeeds';
    if (!this.path.includes(door) && !this.canStillEscape(this.wallet - 1)) return 'reserved';
    this.wallet--;
    this.deposits.set(door.id, this.deposited(door) + 1);
    return this.isDoorOpen(door) ? 'opened' : 'deposited';
  }

  /** Whether the big door stays affordable with this many seeds in the pocket. */
  canStillEscape(wallet = this.wallet): boolean {
    const seedsLeft = (roomId: number) =>
      this.house.rooms[roomId]!.seeds.filter((s) => !this.collected.has(s.id)).length;

    let available = wallet;
    for (const room of this.house.rooms) {
      if (this.isRoomOpen(room.id)) available += seedsLeft(room.id);
    }
    for (const door of this.path) {
      if (this.isDoorOpen(door)) continue;
      available -= door.price - this.deposited(door);
      if (available < 0) return false;
      if (door.to !== null) available += seedsLeft(door.to);
    }
    return true;
  }
}

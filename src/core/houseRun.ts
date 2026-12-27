import { exitPath, type Door, type House } from './house';

export type DepositResult = 'deposited' | 'opened' | 'noSeeds' | 'reserved' | 'alreadyOpen';

/** One attempt at a house: which seeds were found and which doors are open. */
export class HouseRun {
  wallet: number;
  private readonly collected = new Set<string>();
  private readonly deposits = new Map<string, number>();
  /** Rooms the bird got into, also through a gap without paying. */
  private readonly visited = new Set<number>();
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

  /** Remembers a room the bird is in now. */
  visit(roomId: number): void {
    this.visited.add(roomId);
  }

  isRoomOpen(roomId: number): boolean {
    if (this.visited.has(roomId)) return true;
    const door = this.house.doors.find((d) => d.to === roomId);
    return !door || this.isDoorOpen(door);
  }

  /** Puts one seed in the bowl of a door, unless the bird could not escape any more after that. */
  deposit(door: Door): DepositResult {
    if (this.isDoorOpen(door)) return 'alreadyOpen';
    if (this.wallet <= 0) return 'noSeeds';
    const before = this.deposited(door);
    const couldEscape = this.canStillEscape();
    this.wallet--;
    this.deposits.set(door.id, before + 1);
    if (couldEscape && !this.canStillEscape()) {
      this.wallet++;
      this.deposits.set(door.id, before);
      return 'reserved';
    }
    return this.isDoorOpen(door) ? 'opened' : 'deposited';
  }

  /** Whether the big door stays affordable with this many seeds in the pocket. */
  canStillEscape(wallet = this.wallet): boolean {
    return this.escapePlan(wallet) !== null;
  }

  /** The doors to pay, in order, to get out of the house; null when there are not enough seeds. */
  escapePlan(wallet = this.wallet): Door[] | null {
    const isNeeded = (door: Door) =>
      door.to === null ? !this.isDoorOpen(door) : !this.isRoomOpen(door.to);
    // A bird that slipped through a gap can go on from there, or still visit the skipped rooms.
    const furthest = this.path.findLastIndex((door) => door.to !== null && !isNeeded(door));
    const plans = [this.path.slice(furthest + 1), this.path].map((way) => way.filter(isNeeded));
    return plans.find((plan) => this.canPay(plan, wallet)) ?? null;
  }

  private canPay(plan: Door[], wallet: number): boolean {
    const seedsLeft = (roomId: number) =>
      this.house.rooms[roomId]!.seeds.filter((s) => !this.collected.has(s.id)).length;

    let available = wallet;
    for (const room of this.house.rooms) {
      if (this.isRoomOpen(room.id)) available += seedsLeft(room.id);
    }
    for (const door of plan) {
      available -= door.price - this.deposited(door);
      if (available < 0) return false;
      if (door.to !== null) available += seedsLeft(door.to);
    }
    return true;
  }
}

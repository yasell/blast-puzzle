import { IRandom } from './IRandom';

/** Picks one item at random. */
export function pickRandom<T>(items: ReadonlyArray<T>, random: IRandom): T {
  if (items.length === 0) {
    throw new RangeError('Cannot pick from an empty list');
  }
  return items[random.nextInt(items.length)] as T;
}

/** Puts the items in a random order (Fisher-Yates): every order is equally likely. */
export function shuffleInPlace<T>(items: T[], random: IRandom): void {
  for (let last = items.length - 1; last > 0; last--) {
    const other = random.nextInt(last + 1);
    const moved = items[last] as T;
    items[last] = items[other] as T;
    items[other] = moved;
  }
}

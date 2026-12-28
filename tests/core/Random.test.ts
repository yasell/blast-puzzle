import { describe, expect, it } from 'vitest';
import { pickRandom, shuffleInPlace } from '../../assets/scripts/core/random/Sampling';
import { SeededRandom } from '../../assets/scripts/core/random/SeededRandom';

function draw(seed: number, count: number, bound: number): number[] {
  const random = new SeededRandom(seed);
  return Array.from({ length: count }, () => random.nextInt(bound));
}

describe('SeededRandom', () => {
  it('repeats the same sequence for the same seed', () => {
    expect(draw(42, 50, 1000)).toEqual(draw(42, 50, 1000));
  });

  it('gives different sequences for different seeds', () => {
    expect(draw(1, 50, 1000)).not.toEqual(draw(2, 50, 1000));
  });

  // Taken from another implementation of the algorithm. If these numbers change, every link with
  // ?seed= opens a different game, and the other tests would not notice.
  it.each([
    { seed: 42, numbers: [601, 448, 852, 669, 174, 526, 273, 624, 865, 472] },
    { seed: 1798020000000, numbers: [215, 281, 274, 477, 805] },
  ])('gives the numbers of mulberry32 for the seed $seed', ({ seed, numbers }) => {
    expect(draw(seed, numbers.length, 1000)).toEqual(numbers);
  });

  it('stays within the requested range', () => {
    for (const value of draw(7, 2000, 5)) {
      expect(Number.isInteger(value) && value >= 0 && value < 5).toBe(true);
    }
  });

  it('spreads values evenly enough for a game', () => {
    const counts = [0, 0, 0, 0, 0];
    for (const value of draw(2024, 50000, 5)) {
      counts[value] = (counts[value] ?? 0) + 1;
    }

    for (const count of counts) {
      expect(count).toBeGreaterThan(9500);
      expect(count).toBeLessThan(10500);
    }
  });

  it('accepts seeds beyond 32 bits, such as timestamps', () => {
    expect(draw(1798020000000, 10, 100)).toEqual(draw(1798020000000, 10, 100));
  });

  it('refuses a bound that is not a positive whole number', () => {
    const random = new SeededRandom(1);

    expect(() => random.nextInt(0)).toThrow(RangeError);
    expect(() => random.nextInt(-3)).toThrow(RangeError);
    expect(() => random.nextInt(2.5)).toThrow(RangeError);
  });
});

describe('sampling helpers', () => {
  it('shuffles without losing or duplicating items', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];

    shuffleInPlace(items, new SeededRandom(3));

    expect(items).not.toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(items.slice().sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('picks an item of the list', () => {
    expect(['a', 'b', 'c']).toContain(pickRandom(['a', 'b', 'c'], new SeededRandom(5)));
  });

  it('cannot pick from an empty list', () => {
    expect(() => pickRandom([], new SeededRandom(5))).toThrow(RangeError);
  });
});

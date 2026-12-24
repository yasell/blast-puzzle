import { IRandom } from '../../assets/scripts/core/random/IRandom';

/**
 * Repeats a short sequence for as long as it is asked. For tests that fix the first "random"
 * values and do not care how many more a shuffle or a large refill will draw.
 */
export class RepeatingRandom implements IRandom {
  private position = 0;

  constructor(private readonly values: number[]) {
    if (values.length === 0) {
      throw new Error('RepeatingRandom needs at least one value');
    }
  }

  public nextInt(maxExclusive: number): number {
    const value = this.values[this.position++ % this.values.length] as number;
    return value % maxExclusive;
  }
}

import { IRandom } from '../../assets/scripts/core/random/IRandom';

/** Returns a prepared sequence of numbers, so a test decides what "random" turns out to be. */
export class ScriptedRandom implements IRandom {
  private position = 0;

  constructor(private readonly values: number[]) {}

  public nextInt(maxExclusive: number): number {
    const value = this.values[this.position++];
    if (value === undefined) {
      throw new Error(`ScriptedRandom was asked for more than its ${this.values.length} values`);
    }
    return value % maxExclusive;
  }

  /** True once every prepared value has been used: the test predicted the randomness exactly. */
  public isExhausted(): boolean {
    return this.position === this.values.length;
  }
}

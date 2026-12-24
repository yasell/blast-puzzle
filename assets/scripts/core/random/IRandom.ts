/**
 * Source of randomness for everything that affects gameplay.
 *
 * It is always passed in from outside, never created by the rules themselves, so a game can be
 * reproduced from its seed: in tests, in bug reports and in the balance simulation.
 */
export interface IRandom {
  /** A uniformly distributed integer from 0 (inclusive) to `maxExclusive` (exclusive). */
  nextInt(maxExclusive: number): number;
}

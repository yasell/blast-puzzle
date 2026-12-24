import { BurnPattern } from '../board/Tile';

/** Turns a burn into points. Replace the implementation to rebalance the game. */
export interface IScorePolicy {
  /** Points for destroying `tileCount` tiles in one burn of the given shape. */
  pointsFor(tileCount: number, pattern: BurnPattern): number;
}

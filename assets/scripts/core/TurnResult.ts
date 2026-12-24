import { Cell } from './board/Grid';
import { BurnPattern, SuperTile } from './board/Tile';
import { PlacedTile, TileMove, TileSpawn } from './board/TileChanges';
import { GameSnapshot } from './GameState';

/** Tiles destroyed together. A chain reaction is several burn steps in a row. */
export interface BurnStep {
  readonly type: 'burn';
  /** The tapped cell, or the center of the blast. */
  readonly origin: Cell;
  readonly pattern: BurnPattern;
  readonly tiles: ReadonlyArray<PlacedTile>;
  /** Points awarded for this burn. */
  readonly points: number;
  /** Super tile that appears in `origin` as the reward for a large group, if any. */
  readonly reward: SuperTile | null;
}

/** Two tiles exchanged their cells. */
export interface SwapStep {
  readonly type: 'swap';
  readonly moves: [TileMove, TileMove];
}

/** Tiles fell into the gaps and new ones dropped in from above; both happen at once. */
export interface SettleStep {
  readonly type: 'settle';
  readonly moves: ReadonlyArray<TileMove>;
  readonly spawns: ReadonlyArray<TileSpawn>;
}

/** The board had no moves and was rearranged. */
export interface ShuffleStep {
  readonly type: 'shuffle';
  readonly moves: ReadonlyArray<TileMove>;
  readonly shufflesLeft: number;
}

/**
 * One thing that happened during a turn. The model resolves a whole turn at once and reports
 * it as an ordered list of steps; the view plays them back one after another. Applying the steps
 * to the board as it was before the turn gives exactly the board after it.
 */
export type TurnStep = BurnStep | SwapStep | SettleStep | ShuffleStep;

export type RejectReason =
  | 'gameOver'
  | 'outOfBounds'
  | 'emptyCell'
  | 'groupTooSmall'
  | 'noCharges'
  | 'sameCell'
  | 'sameTiles';

export interface AcceptedTurn {
  readonly accepted: true;
  readonly steps: ReadonlyArray<TurnStep>;
  /** The game after the turn. */
  readonly state: GameSnapshot;
}

/** The action was not allowed; nothing changed. */
export interface RejectedTurn {
  readonly accepted: false;
  readonly reason: RejectReason;
}

export type TurnResult = AcceptedTurn | RejectedTurn;

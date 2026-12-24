import { Cell } from '../board/Grid';

/** Tap a tile: burn its color group or set off a super tile. Costs one move. */
export interface TapAction {
  readonly type: 'tap';
  readonly cell: Cell;
}

/** Bomb booster: burn everything around the cell. Costs a charge, not a move. */
export interface BombAction {
  readonly type: 'bomb';
  readonly cell: Cell;
}

/** Teleport booster: swap two tiles. Costs a charge, not a move. */
export interface TeleportAction {
  readonly type: 'teleport';
  readonly from: Cell;
  readonly to: Cell;
}

/**
 * Everything a player can do. Actions are plain data: together with the seed, the list of
 * actions is a complete, replayable record of a game.
 */
export type GameAction = TapAction | BombAction | TeleportAction;

export type BoosterKind = 'bomb' | 'teleport';

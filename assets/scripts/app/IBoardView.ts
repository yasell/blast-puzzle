import { BoardSnapshot } from '../core/board/Board';
import { Cell } from '../core/board/Grid';
import { TurnStep } from '../core/TurnResult';

export type CellTapListener = (cell: Cell) => void;

/**
 * What the game scenario needs from whatever draws the board. The scenario depends only on this
 * contract, so it runs without the engine: Cocos implements it in view/, tests use a fake.
 */
export interface IBoardView {
  /** Draws the board as it is, without animation. */
  show(board: BoardSnapshot): void;

  /**
   * Plays one step of a turn. The promise settles as soon as the next step can be shown, even if
   * the end of the animation is still playing; the scenario sends nothing else to the board until
   * then.
   */
  play(step: TurnStep): Promise<void>;

  /** Tells the player that tapping this cell did nothing. */
  refuse(cell: Cell): void;

  /** Marks the tile the player has picked for a two-tap action; null removes the mark. */
  select(cell: Cell | null): void;

  /** Sets who is told when the player taps a cell. */
  onCellTap(listener: CellTapListener): void;
}

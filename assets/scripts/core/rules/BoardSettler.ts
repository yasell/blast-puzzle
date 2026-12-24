import { Board } from '../board/Board';
import { SettleStep } from '../TurnResult';
import { Gravity } from './Gravity';
import { Refill } from './Refill';

/** Brings the board back to a full state after tiles were removed. */
export class BoardSettler {
  constructor(
    private readonly gravity: Gravity,
    private readonly refill: Refill,
  ) {}

  /** Lets the tiles fall and tops the columns up. Returns null when nothing had to move. */
  public settle(board: Board): SettleStep | null {
    const moves = this.gravity.apply(board);
    const spawns = this.refill.apply(board);
    if (moves.length === 0 && spawns.length === 0) {
      return null;
    }
    return { type: 'settle', moves, spawns };
  }
}

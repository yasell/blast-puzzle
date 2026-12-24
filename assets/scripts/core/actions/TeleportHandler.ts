import { sameCell } from '../board/Grid';
import { sameKind } from '../board/Tile';
import { Turn } from '../Turn';
import { RejectReason } from '../TurnResult';
import { TeleportAction } from './GameAction';
import { IActionHandler } from './IActionHandler';

/**
 * The teleport booster: swaps two tiles anywhere on the board. Swapping identical tiles would
 * change nothing, so it is refused and the charge is kept.
 */
export class TeleportHandler implements IActionHandler<TeleportAction> {
  public handle(action: TeleportAction, turn: Turn): RejectReason | null {
    const board = turn.board;
    if (!turn.state.hasBooster('teleport')) {
      return 'noCharges';
    }
    if (!board.contains(action.from) || !board.contains(action.to)) {
      return 'outOfBounds';
    }
    if (sameCell(action.from, action.to)) {
      return 'sameCell';
    }
    const first = board.get(action.from);
    const second = board.get(action.to);
    if (first === null || second === null) {
      return 'emptyCell';
    }
    if (sameKind(first, second)) {
      return 'sameTiles';
    }

    turn.state.spendBooster('teleport');
    board.swap(action.from, action.to);
    turn.record({
      type: 'swap',
      moves: [
        { id: first.id, from: action.from, to: action.to },
        { id: second.id, from: action.to, to: action.from },
      ],
    });
    return null;
  }
}

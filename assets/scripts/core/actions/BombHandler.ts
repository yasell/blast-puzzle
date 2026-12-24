import { RadiusShape } from '../shapes/AreaShapes';
import { Turn } from '../Turn';
import { RejectReason } from '../TurnResult';
import { Burner } from './Burner';
import { BombAction } from './GameAction';
import { IActionHandler } from './IActionHandler';

/** The bomb booster: burns every tile around the chosen cell. Works on any cell. */
export class BombHandler implements IActionHandler<BombAction> {
  constructor(
    private readonly burner: Burner,
    private readonly blastArea: RadiusShape,
  ) {}

  public handle(action: BombAction, turn: Turn): RejectReason | null {
    if (!turn.state.hasBooster('bomb')) {
      return 'noCharges';
    }
    if (!turn.board.contains(action.cell)) {
      return 'outOfBounds';
    }
    turn.state.spendBooster('bomb');
    const cells = this.blastArea.cells(turn.board, action.cell);
    this.burner.blast(turn, cells, action.cell, 'radius');
    return null;
  }
}

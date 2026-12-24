import { SuperTilePolicy } from '../policies/SuperTilePolicy';
import { GroupFinder } from '../rules/GroupFinder';
import { Turn } from '../Turn';
import { RejectReason } from '../TurnResult';
import { Burner } from './Burner';
import { TapAction } from './GameAction';
import { IActionHandler } from './IActionHandler';

/**
 * A tap on a tile. A color tile burns its whole group, and a large enough group leaves a super
 * tile in the tapped cell. A super tile goes off. Either way the tap costs one move.
 */
export class TapHandler implements IActionHandler<TapAction> {
  constructor(
    private readonly groups: GroupFinder,
    private readonly burner: Burner,
    private readonly rewards: SuperTilePolicy,
    private readonly minGroupSize: number,
  ) {}

  public handle(action: TapAction, turn: Turn): RejectReason | null {
    const cell = action.cell;
    if (!turn.board.contains(cell)) {
      return 'outOfBounds';
    }
    const tile = turn.board.get(cell);
    if (tile === null) {
      return 'emptyCell';
    }

    if (tile.type === 'super') {
      turn.state.spendMove();
      this.burner.fireSuperTile(turn, tile, cell);
      return null;
    }

    const group = this.groups.find(turn.board, cell);
    if (group.length < this.minGroupSize) {
      return 'groupTooSmall';
    }
    turn.state.spendMove();
    this.burner.burnGroup(turn, group, cell, this.rewards.rewardFor(group.length));
    return null;
  }
}

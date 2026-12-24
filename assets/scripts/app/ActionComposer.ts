import { BoosterKind, GameAction } from '../core/actions/GameAction';
import { Cell, sameCell } from '../core/board/Grid';

/**
 * Turns taps on the board into game actions.
 *
 * A plain tap is an action by itself. An armed booster changes what the next taps mean, and the
 * teleport needs two of them: the first one picks a tile, the second one completes the swap.
 */
export class ActionComposer {
  private booster: BoosterKind | null = null;
  private picked: Cell | null = null;

  /** The booster the next taps will use, if any. */
  public get armedBooster(): BoosterKind | null {
    return this.booster;
  }

  /** The first tile of a teleport, while the second one is awaited. */
  public get pickedCell(): Cell | null {
    return this.picked;
  }

  /** Arms the booster; a second call for the same booster puts it away. */
  public toggle(kind: BoosterKind): void {
    this.booster = this.booster === kind ? null : kind;
    this.picked = null;
  }

  /** Back to plain taps: the action went through, or a new game has begun. */
  public reset(): void {
    this.booster = null;
    this.picked = null;
  }

  /**
   * The action this tap completes, or null if the tap only prepared one. The booster stays
   * armed until `reset`: the game may still refuse the action, and the player tries again.
   */
  public tap(cell: Cell): GameAction | null {
    switch (this.booster) {
      case null:
        return { type: 'tap', cell };
      case 'bomb':
        return { type: 'bomb', cell };
      case 'teleport':
        return this.teleportTap(cell);
    }
  }

  private teleportTap(cell: Cell): GameAction | null {
    if (this.picked === null) {
      this.picked = cell;
      return null;
    }
    if (sameCell(this.picked, cell)) {
      this.picked = null; // tapping the picked tile again lets it go
      return null;
    }
    return { type: 'teleport', from: this.picked, to: cell };
  }
}

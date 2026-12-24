import { ReadonlyBoard } from '../board/Board';
import { Cell, cellIndex } from '../board/Grid';
import { SuperTile } from '../board/Tile';
import { GroupFinder } from './GroupFinder';

/** A color group large enough to burn. `cell` is its first cell in reading order. */
export interface GroupMove {
  readonly type: 'group';
  readonly cell: Cell;
  readonly size: number;
}

/** A super tile: it can always be tapped. */
export interface SuperTileMove {
  readonly type: 'super';
  readonly cell: Cell;
  readonly tile: SuperTile;
}

/** A tap the game would accept. */
export type PossibleMove = GroupMove | SuperTileMove;

/** Answers "is there anything left to tap?" and lists the available taps. */
export class MoveFinder {
  constructor(
    private readonly groups: GroupFinder,
    private readonly minGroupSize: number,
  ) {}

  public hasMove(board: ReadonlyBoard): boolean {
    return this.listMoves(board).length > 0;
  }

  /** One entry per burnable group and one per super tile, in reading order. */
  public listMoves(board: ReadonlyBoard): PossibleMove[] {
    const moves: PossibleMove[] = [];
    const seen: boolean[] = [];

    board.forEachCell((cell, tile) => {
      if (tile === null || seen[cellIndex(board, cell)]) {
        return;
      }
      if (tile.type === 'super') {
        moves.push({ type: 'super', cell, tile });
        return;
      }
      const group = this.groups.find(board, cell);
      for (const member of group) {
        seen[cellIndex(board, member)] = true;
      }
      if (group.length >= this.minGroupSize) {
        moves.push({ type: 'group', cell, size: group.length });
      }
    });
    return moves;
  }
}

import { Board } from '../board/Board';
import { Cell } from '../board/Grid';
import { TileMove } from '../board/TileChanges';

/** Lets tiles fall into the empty cells below them. */
export class Gravity {
  /** Compacts every column towards the bottom and reports the tiles that changed their cell. */
  public apply(board: Board): TileMove[] {
    const moves: TileMove[] = [];
    for (let col = 0; col < board.cols; col++) {
      let landingRow = board.rows - 1;
      for (let row = board.rows - 1; row >= 0; row--) {
        const from: Cell = { col, row };
        const tile = board.get(from);
        if (tile === null) {
          continue;
        }
        if (row !== landingRow) {
          const to: Cell = { col, row: landingRow };
          board.set(to, tile);
          board.set(from, null);
          moves.push({ id: tile.id, from, to });
        }
        landingRow--;
      }
    }
    return moves;
  }
}

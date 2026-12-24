import { Board } from '../board/Board';
import { Cell } from '../board/Grid';
import { TileSpawn } from '../board/TileChanges';
import { TileFactory } from '../board/TileFactory';

/** Tops the board up with new tiles. */
export class Refill {
  constructor(private readonly tiles: TileFactory) {}

  /**
   * Fills the empty cells at the top of every column. Run it after gravity: by then the gaps
   * of a column are all at its top.
   *
   * New tiles of a column start stacked right above the board and all fall the same distance,
   * which is what `fromRow` describes.
   */
  public apply(board: Board): TileSpawn[] {
    const spawns: TileSpawn[] = [];
    for (let col = 0; col < board.cols; col++) {
      const gap = this.gapAtTop(board, col);
      for (let row = gap - 1; row >= 0; row--) {
        const cell: Cell = { col, row };
        const tile = this.tiles.randomColorTile();
        board.set(cell, tile);
        spawns.push({ tile, cell, fromRow: row - gap });
      }
    }
    return spawns;
  }

  private gapAtTop(board: Board, col: number): number {
    let gap = 0;
    while (gap < board.rows && board.get({ col, row: gap }) === null) {
      gap++;
    }
    return gap;
  }
}

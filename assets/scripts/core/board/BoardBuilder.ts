import { Board } from './Board';
import { GridSize } from './Grid';
import { SuperTileKind } from './Tile';
import { TileFactory } from './TileFactory';

/** One cell of a hand-made layout: a color index or the kind of a super tile. */
export type TileSpec = number | SuperTileKind;

/** Board contents described row by row, from the top. For hand-made levels and for tests. */
export type TileLayout = ReadonlyArray<ReadonlyArray<TileSpec>>;

/** Creates filled boards: random ones for normal play, exact ones from a layout. */
export class BoardBuilder {
  constructor(private readonly tiles: TileFactory) {}

  public random(grid: GridSize): Board {
    const board = new Board(grid.cols, grid.rows);
    for (let row = 0; row < grid.rows; row++) {
      for (let col = 0; col < grid.cols; col++) {
        board.set({ col, row }, this.tiles.randomColorTile());
      }
    }
    return board;
  }

  public fromLayout(layout: TileLayout, grid: GridSize): Board {
    if (layout.length !== grid.rows) {
      throw new RangeError(`Layout has ${layout.length} rows, the board needs ${grid.rows}`);
    }
    const board = new Board(grid.cols, grid.rows);
    layout.forEach((specs, row) => {
      if (specs.length !== grid.cols) {
        throw new RangeError(`Layout row ${row} has ${specs.length} cells, not ${grid.cols}`);
      }
      specs.forEach((spec, col) => {
        const tile =
          typeof spec === 'number' ? this.tiles.colorTile(spec) : this.tiles.superTile(spec);
        board.set({ col, row }, tile);
      });
    });
    return board;
  }
}

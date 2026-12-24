import { Cell, GridSize, isInside } from '../core/board/Grid';
import { Point, Size } from './Geometry';

/** Dimensions of the tile art, in its own pixels. */
export interface TileMetrics {
  /** Side of the square a tile takes in the grid: the front face of the cube. */
  readonly cellSize: number;
  /** How far the art rises above its cell: the top face of the cube, drawn over the cell above. */
  readonly lip: number;
}

/**
 * Geometry of the board: where a cell is on screen and which cell is under a point.
 *
 * The one place that converts between board cells (row 0 at the top) and the coordinates of the
 * tile layer (origin in the center, y pointing up, in pixels of the tile art). The grid never
 * changes its proportions; the layer is scaled as a whole when the grid is larger than the area
 * it has to fit. Plain arithmetic with no engine in it, so it is covered by tests.
 */
export class BoardLayout {
  /** Scale of the tile layer that makes the grid fit the area. Never above 1: art is not blown up. */
  public readonly scale: number;
  private readonly cellSize: number;
  /** Left edge of column 0. */
  private readonly left: number;
  /** Top edge of row 0. */
  private readonly top: number;

  constructor(
    private readonly grid: GridSize,
    area: Size,
    tile: TileMetrics,
  ) {
    const width = grid.cols * tile.cellSize;
    const height = grid.rows * tile.cellSize + tile.lip;
    this.scale = Math.min(1, area.width / width, area.height / height);
    this.cellSize = tile.cellSize;
    this.left = -width / 2;
    this.top = height / 2 - tile.lip;
  }

  /**
   * Center of the cell. Rows above the board (negative ones) are fine: that is where new tiles
   * start their fall.
   */
  public positionOf(cell: Cell): Point {
    return {
      x: this.left + (cell.col + 0.5) * this.cellSize,
      y: this.top - (cell.row + 0.5) * this.cellSize,
    };
  }

  /** The cell under the point, or null when the point misses the grid. */
  public cellAt(point: Point): Cell | null {
    const cell: Cell = {
      col: Math.floor((point.x - this.left) / this.cellSize),
      row: Math.floor((this.top - point.y) / this.cellSize),
    };
    return isInside(this.grid, cell) ? cell : null;
  }
}

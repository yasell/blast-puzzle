import { Cell, GridSize } from '../board/Grid';
import { IAreaShape } from './IAreaShape';

/** The whole row of the origin cell. */
export class RowShape implements IAreaShape {
  public cells(grid: GridSize, origin: Cell): Cell[] {
    const cells: Cell[] = [];
    for (let col = 0; col < grid.cols; col++) {
      cells.push({ col, row: origin.row });
    }
    return cells;
  }
}

/** The whole column of the origin cell. */
export class ColumnShape implements IAreaShape {
  public cells(grid: GridSize, origin: Cell): Cell[] {
    const cells: Cell[] = [];
    for (let row = 0; row < grid.rows; row++) {
      cells.push({ col: origin.col, row });
    }
    return cells;
  }
}

/**
 * Every cell within `radius` steps of the origin, diagonal steps included: a square with a side
 * of 2 * radius + 1 cells. Radius 1 is the classic 3x3 bomb.
 */
export class RadiusShape implements IAreaShape {
  constructor(private readonly radius: number) {
    if (!Number.isInteger(radius) || radius < 0) {
      throw new RangeError(`Radius must be a non-negative integer, got ${radius}`);
    }
  }

  public cells(grid: GridSize, origin: Cell): Cell[] {
    const cells: Cell[] = [];
    const firstRow = Math.max(0, origin.row - this.radius);
    const lastRow = Math.min(grid.rows - 1, origin.row + this.radius);
    const firstCol = Math.max(0, origin.col - this.radius);
    const lastCol = Math.min(grid.cols - 1, origin.col + this.radius);
    for (let row = firstRow; row <= lastRow; row++) {
      for (let col = firstCol; col <= lastCol; col++) {
        cells.push({ col, row });
      }
    }
    return cells;
  }
}

/** Every cell of the board. */
export class WholeBoardShape implements IAreaShape {
  public cells(grid: GridSize): Cell[] {
    const cells: Cell[] = [];
    for (let row = 0; row < grid.rows; row++) {
      for (let col = 0; col < grid.cols; col++) {
        cells.push({ col, row });
      }
    }
    return cells;
  }
}

import { Cell, GridSize } from '../board/Grid';

/**
 * An area of the board described relative to one cell: a row, a column, a blast radius.
 * Boosters and super tiles share these shapes, so a new effect is a new shape and nothing else.
 */
export interface IAreaShape {
  /** Cells covered when the shape is applied at `origin`, clipped to the grid. */
  cells(grid: GridSize, origin: Cell): Cell[];
}

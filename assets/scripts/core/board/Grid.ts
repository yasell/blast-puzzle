/**
 * A position on the board.
 *
 * Columns are counted from the left and rows from the top, so row 0 is the topmost row.
 * Gravity pulls tiles towards larger row indices, and new tiles enter from negative rows.
 * The view converts this to engine coordinates in one place.
 */
export interface Cell {
  readonly col: number;
  readonly row: number;
}

/** Size of a rectangular grid, in cells. */
export interface GridSize {
  readonly cols: number;
  readonly rows: number;
}

export function sameCell(a: Cell, b: Cell): boolean {
  return a.col === b.col && a.row === b.row;
}

/** True for a cell with whole-number coordinates that lies within the grid. */
export function isInside(grid: GridSize, cell: Cell): boolean {
  return (
    Number.isInteger(cell.col) &&
    Number.isInteger(cell.row) &&
    cell.col >= 0 &&
    cell.col < grid.cols &&
    cell.row >= 0 &&
    cell.row < grid.rows
  );
}

/** Position of the cell in a row-by-row listing of the grid. */
export function cellIndex(grid: GridSize, cell: Cell): number {
  return cell.row * grid.cols + cell.col;
}

/** The cell at the given position of a row-by-row listing: the inverse of `cellIndex`. */
export function cellOfIndex(grid: GridSize, index: number): Cell {
  return { col: index % grid.cols, row: Math.floor(index / grid.cols) };
}

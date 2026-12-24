import { Cell } from '../../assets/scripts/core/board/Grid';

export function at(col: number, row: number): Cell {
  return { col, row };
}

/** Cells as sorted "col:row" keys, for comparing sets of cells regardless of their order. */
export function keys(cells: ReadonlyArray<Cell>): string[] {
  return cells.map((cell) => `${cell.col}:${cell.row}`).sort();
}

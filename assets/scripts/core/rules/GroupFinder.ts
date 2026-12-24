import { ReadonlyBoard } from '../board/Board';
import { Cell, cellIndex } from '../board/Grid';

const NEIGHBOR_STEPS: ReadonlyArray<Cell> = [
  { col: 1, row: 0 },
  { col: -1, row: 0 },
  { col: 0, row: 1 },
  { col: 0, row: -1 },
];

/** Finds groups of same-colored tiles that touch by their sides. */
export class GroupFinder {
  /**
   * Returns the cells of the group that contains `start`, nearest first (breadth-first order),
   * so the list also tells how the burn spreads from the tapped tile. A super tile or an empty
   * cell belongs to no group: the result is then empty.
   */
  public find(board: ReadonlyBoard, start: Cell): Cell[] {
    const startTile = board.get(start);
    if (startTile === null || startTile.type !== 'color') {
      return [];
    }

    const color = startTile.color;
    const seen: boolean[] = [];
    const group: Cell[] = [start];
    seen[cellIndex(board, start)] = true;

    let head = 0;
    while (head < group.length) {
      const current = group[head++] as Cell;
      for (const step of NEIGHBOR_STEPS) {
        const next: Cell = { col: current.col + step.col, row: current.row + step.row };
        if (!board.contains(next) || seen[cellIndex(board, next)]) {
          continue;
        }
        const tile = board.get(next);
        if (tile !== null && tile.type === 'color' && tile.color === color) {
          seen[cellIndex(board, next)] = true;
          group.push(next);
        }
      }
    }
    return group;
  }
}

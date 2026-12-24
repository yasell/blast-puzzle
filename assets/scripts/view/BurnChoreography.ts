import { Cell } from '../core/board/Grid';
import { BurnPattern } from '../core/board/Tile';

/**
 * The timing of a burn: tiles do not vanish all at once, the burn spreads from the cell where
 * it began. Plain arithmetic on cells, so it is covered by tests; the board only plays it.
 */

/** Seconds the burn takes to move one step further from its origin. */
const SPREAD_TIME: Record<BurnPattern, number> = {
  group: 0.035,
  row: 0.04,
  column: 0.04,
  radius: 0.07,
  board: 0.05,
};

/**
 * How many steps the burn needs to reach the cell.
 *
 * A color group burns from tile to neighboring tile. Rockets fly along their line. A blast
 * spreads in squares around its center, the same way the rules measure its radius.
 */
export function burnDistance(pattern: BurnPattern, origin: Cell, cell: Cell): number {
  const dx = Math.abs(cell.col - origin.col);
  const dy = Math.abs(cell.row - origin.row);
  switch (pattern) {
    case 'group':
      return dx + dy;
    case 'row':
      return dx;
    case 'column':
      return dy;
    case 'radius':
    case 'board':
      return Math.max(dx, dy);
  }
}

/** When the tile in the cell starts to disappear, in seconds from the start of the burn. */
export function burnDelay(pattern: BurnPattern, origin: Cell, cell: Cell): number {
  return burnDistance(pattern, origin, cell) * SPREAD_TIME[pattern];
}

/** How far the burn gets from its origin, in steps: the length of a beam, the size of a wave. */
export function burnReach(pattern: BurnPattern, origin: Cell, cells: ReadonlyArray<Cell>): number {
  let reach = 0;
  for (const cell of cells) {
    reach = Math.max(reach, burnDistance(pattern, origin, cell));
  }
  return reach;
}

/** Seconds the burn takes to reach its farthest tile. */
export function burnSpreadTime(pattern: BurnPattern, reach: number): number {
  return reach * SPREAD_TIME[pattern];
}

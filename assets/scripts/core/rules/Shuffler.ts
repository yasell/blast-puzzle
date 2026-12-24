import { Board } from '../board/Board';
import { Cell, sameCell } from '../board/Grid';
import { Tile } from '../board/Tile';
import { TileMove } from '../board/TileChanges';
import { IRandom } from '../random/IRandom';
import { shuffleInPlace } from '../random/Sampling';
import { MoveFinder } from './MoveFinder';

export interface ShuffleResult {
  /** Every tile that ended up in a different cell. */
  readonly moves: TileMove[];
  /** False when no arrangement of the tiles on the board can produce a move. */
  readonly playable: boolean;
}

const RANDOM_ATTEMPTS = 10;

/**
 * Rearranges the tiles of a board that has no moves left.
 *
 * A plain random permutation is tried first. If luck fails several times in a row, the tiles of
 * the most common color are laid out side by side, which guarantees a move whenever the tiles
 * on the board allow one at all.
 */
export class Shuffler {
  constructor(
    private readonly random: IRandom,
    private readonly moveFinder: MoveFinder,
    private readonly minGroupSize: number,
  ) {}

  public shuffle(board: Board): ShuffleResult {
    const cells = readingOrder(board);
    const before = cells.map((cell) => board.get(cell));
    const tiles = before.slice();

    for (let attempt = 0; attempt < RANDOM_ATTEMPTS; attempt++) {
      shuffleInPlace(tiles, this.random);
      place(board, cells, tiles);
      if (this.moveFinder.hasMove(board)) {
        return { moves: movesSince(board, cells, before), playable: true };
      }
    }

    place(board, snakeOrder(board), this.withLargestColorFirst(tiles));
    return {
      moves: movesSince(board, cells, before),
      playable: this.moveFinder.hasMove(board),
    };
  }

  /**
   * Moves enough tiles of the most common color to the front of the list to form a group.
   * Laid out along a snake path, neighbors in the list are neighbors on the board.
   */
  private withLargestColorFirst(tiles: ReadonlyArray<Tile | null>): (Tile | null)[] {
    const countByColor: number[] = [];
    let bestColor = -1;
    let bestCount = 0;
    for (const tile of tiles) {
      if (tile !== null && tile.type === 'color') {
        const count = (countByColor[tile.color] || 0) + 1;
        countByColor[tile.color] = count;
        if (count > bestCount) {
          bestCount = count;
          bestColor = tile.color;
        }
      }
    }
    if (bestCount < this.minGroupSize) {
      return tiles.slice();
    }

    const front: (Tile | null)[] = [];
    const rest: (Tile | null)[] = [];
    for (const tile of tiles) {
      const joinsGroup =
        tile !== null &&
        tile.type === 'color' &&
        tile.color === bestColor &&
        front.length < this.minGroupSize;
      (joinsGroup ? front : rest).push(tile);
    }
    return front.concat(rest);
  }
}

function readingOrder(board: Board): Cell[] {
  const cells: Cell[] = [];
  board.forEachCell((cell) => cells.push(cell));
  return cells;
}

/** Every cell exactly once, each one touching the previous: rows alternate direction. */
function snakeOrder(board: Board): Cell[] {
  const cells: Cell[] = [];
  for (let row = 0; row < board.rows; row++) {
    for (let i = 0; i < board.cols; i++) {
      cells.push({ col: row % 2 === 0 ? i : board.cols - 1 - i, row });
    }
  }
  return cells;
}

function place(board: Board, cells: ReadonlyArray<Cell>, tiles: ReadonlyArray<Tile | null>): void {
  cells.forEach((cell, index) => board.set(cell, tiles[index] as Tile | null));
}

function movesSince(
  board: Board,
  cells: ReadonlyArray<Cell>,
  before: ReadonlyArray<Tile | null>,
): TileMove[] {
  const originById: Record<number, Cell> = {};
  cells.forEach((cell, index) => {
    const tile = before[index];
    if (tile) {
      originById[tile.id] = cell;
    }
  });

  const moves: TileMove[] = [];
  for (const cell of cells) {
    const tile = board.get(cell);
    if (tile === null) {
      continue;
    }
    const from = originById[tile.id] as Cell;
    if (!sameCell(from, cell)) {
      moves.push({ id: tile.id, from, to: cell });
    }
  }
  return moves;
}

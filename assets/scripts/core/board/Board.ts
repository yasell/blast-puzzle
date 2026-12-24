import { Cell, GridSize, cellIndex, isInside } from './Grid';
import { Tile } from './Tile';

/** Immutable copy of the board contents, row by row starting from the top-left cell. */
export interface BoardSnapshot extends GridSize {
  readonly tiles: ReadonlyArray<Tile | null>;
}

/** Read-only view of the board, for code that inspects it but must not change it. */
export interface ReadonlyBoard extends GridSize {
  contains(cell: Cell): boolean;
  /** The tile in the cell, or null if the cell is empty. Throws if the cell is off the board. */
  get(cell: Cell): Tile | null;
  /** Visits every cell row by row, starting from the top-left one. */
  forEachCell(visit: (cell: Cell, tile: Tile | null) => void): void;
  snapshot(): BoardSnapshot;
}

/**
 * The grid of tiles. It knows nothing about the rules: it stores tiles and guards its bounds.
 */
export class Board implements ReadonlyBoard {
  public readonly cols: number;
  public readonly rows: number;
  private readonly tiles: (Tile | null)[] = [];

  constructor(cols: number, rows: number) {
    if (!isPositiveInteger(cols) || !isPositiveInteger(rows)) {
      throw new RangeError(`Board size must be positive integers, got ${cols}x${rows}`);
    }
    this.cols = cols;
    this.rows = rows;
    for (let i = 0; i < cols * rows; i++) {
      this.tiles.push(null);
    }
  }

  public contains(cell: Cell): boolean {
    return isInside(this, cell);
  }

  public get(cell: Cell): Tile | null {
    // The index has been validated, so the slot always exists.
    return this.tiles[this.indexOf(cell)] as Tile | null;
  }

  public set(cell: Cell, tile: Tile | null): void {
    this.tiles[this.indexOf(cell)] = tile;
  }

  public swap(a: Cell, b: Cell): void {
    const tileAtA = this.get(a);
    this.set(a, this.get(b));
    this.set(b, tileAtA);
  }

  public forEachCell(visit: (cell: Cell, tile: Tile | null) => void): void {
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const cell: Cell = { col, row };
        visit(cell, this.get(cell));
      }
    }
  }

  public snapshot(): BoardSnapshot {
    return { cols: this.cols, rows: this.rows, tiles: this.tiles.slice() };
  }

  private indexOf(cell: Cell): number {
    if (!isInside(this, cell)) {
      throw new RangeError(
        `Cell (${cell.col}, ${cell.row}) is outside the ${this.cols}x${this.rows} board`,
      );
    }
    return cellIndex(this, cell);
  }
}

function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

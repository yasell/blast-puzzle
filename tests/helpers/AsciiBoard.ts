import { Board, ReadonlyBoard } from '../../assets/scripts/core/board/Board';
import { TileLayout, TileSpec } from '../../assets/scripts/core/board/BoardBuilder';
import { SuperTileKind, Tile } from '../../assets/scripts/core/board/Tile';
import { TileFactory } from '../../assets/scripts/core/board/TileFactory';

/**
 * Boards drawn as text, so a test shows the position it is about.
 * Letters are colors (A is color 0), "-" "|" "*" "#" are the row, column, radius and
 * whole-board super tiles, and "." is an empty cell.
 */
const COLOR_SYMBOLS = 'ABCDEFGH';
const SUPER_SYMBOLS: Record<SuperTileKind, string> = {
  row: '-',
  column: '|',
  radius: '*',
  board: '#',
};
const EMPTY = '.';

export function layoutOf(rows: string[]): TileLayout {
  return rows.map((row) => [...row].map(specOf));
}

export function boardOf(rows: string[], tiles: TileFactory = fixedTiles()): Board {
  const board = new Board(rows[0]?.length ?? 0, rows.length);
  rows.forEach((symbols, row) => {
    [...symbols].forEach((symbol, col) => {
      if (symbol !== EMPTY) {
        const spec = specOf(symbol);
        const tile = typeof spec === 'number' ? tiles.colorTile(spec) : tiles.superTile(spec);
        board.set({ col, row }, tile);
      }
    });
  });
  return board;
}

export function render(board: ReadonlyBoard): string[] {
  const rows: string[] = [];
  board.forEachCell((cell, tile) => {
    rows[cell.row] = (rows[cell.row] ?? '') + symbolOf(tile);
  });
  return rows;
}

/** A factory for boards whose tiles are all spelled out: it must never need randomness. */
function fixedTiles(): TileFactory {
  return new TileFactory(COLOR_SYMBOLS.length, {
    nextInt: () => {
      throw new Error('A board drawn as text does not use random tiles');
    },
  });
}

function specOf(symbol: string): TileSpec {
  const color = COLOR_SYMBOLS.indexOf(symbol);
  if (color >= 0) {
    return color;
  }
  const kinds = Object.keys(SUPER_SYMBOLS) as SuperTileKind[];
  const kind = kinds.find((candidate) => SUPER_SYMBOLS[candidate] === symbol);
  if (kind === undefined) {
    throw new Error(`Unknown board symbol "${symbol}"`);
  }
  return kind;
}

export function symbolOf(tile: Tile | null): string {
  if (tile === null) {
    return EMPTY;
  }
  return tile.type === 'color' ? (COLOR_SYMBOLS[tile.color] ?? '?') : SUPER_SYMBOLS[tile.kind];
}

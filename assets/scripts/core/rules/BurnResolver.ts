import { Board } from '../board/Board';
import { Cell } from '../board/Grid';
import { BurnPattern, SuperTile, SuperTileKind, TileId } from '../board/Tile';
import { PlacedTile } from '../board/TileChanges';
import { IAreaShape } from '../shapes/IAreaShape';

/** The area every kind of super tile burns. A new kind cannot be added without its shape. */
export type SuperTileShapes = Readonly<Record<SuperTileKind, IAreaShape>>;

/** One blast: the tiles destroyed together, around one origin. */
export interface BurnWave {
  readonly origin: Cell;
  readonly pattern: BurnPattern;
  readonly tiles: PlacedTile[];
}

interface Blast {
  readonly origin: Cell;
  readonly pattern: BurnPattern;
  readonly cells: ReadonlyArray<Cell>;
}

/**
 * Removes tiles from the board and follows the chain reaction: a super tile caught in a blast
 * goes off too, once the blast that caught it is over.
 */
export class BurnResolver {
  constructor(private readonly shapes: SuperTileShapes) {}

  /** Burns the given cells. Returns the waves in the order they happen; the first is the area. */
  public burnArea(
    board: Board,
    origin: Cell,
    cells: ReadonlyArray<Cell>,
    pattern: BurnPattern,
  ): BurnWave[] {
    return this.resolve(board, { origin, cells, pattern }, {});
  }

  /** Sets off the super tile standing in `cell`: burns its area and whatever that triggers. */
  public fireSuperTile(board: Board, tile: SuperTile, cell: Cell): BurnWave[] {
    const fired: Record<TileId, boolean> = {};
    fired[tile.id] = true;
    return this.resolve(board, this.blastOf(board, tile, cell), fired);
  }

  private resolve(board: Board, first: Blast, fired: Record<TileId, boolean>): BurnWave[] {
    const waves: BurnWave[] = [];
    const queue: Blast[] = [first];

    let head = 0;
    while (head < queue.length) {
      const blast = queue[head++] as Blast;
      const tiles: PlacedTile[] = [];
      for (const cell of blast.cells) {
        const tile = board.get(cell);
        if (tile === null) {
          continue; // burned by an earlier wave
        }
        board.set(cell, null);
        tiles.push({ tile, cell });
        if (tile.type === 'super' && !fired[tile.id]) {
          fired[tile.id] = true;
          queue.push(this.blastOf(board, tile, cell));
        }
      }
      if (tiles.length > 0) {
        waves.push({ origin: blast.origin, pattern: blast.pattern, tiles });
      }
    }
    return waves;
  }

  private blastOf(board: Board, tile: SuperTile, cell: Cell): Blast {
    return { origin: cell, pattern: tile.kind, cells: this.shapes[tile.kind].cells(board, cell) };
  }
}

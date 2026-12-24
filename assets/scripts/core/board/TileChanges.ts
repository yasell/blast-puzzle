import { Cell } from './Grid';
import { Tile, TileId } from './Tile';

/** A tile together with the cell it occupies, or occupied when it was removed. */
export interface PlacedTile {
  readonly tile: Tile;
  readonly cell: Cell;
}

/** A tile that changed its cell. */
export interface TileMove {
  readonly id: TileId;
  readonly from: Cell;
  readonly to: Cell;
}

/** A new tile entering the board from above. */
export interface TileSpawn {
  readonly tile: Tile;
  readonly cell: Cell;
  /** Virtual row above the board (negative) where the tile starts its fall. */
  readonly fromRow: number;
}

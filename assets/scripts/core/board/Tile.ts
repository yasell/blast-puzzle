/** Stable identity of a tile. Lets the view follow one tile across turns. */
export type TileId = number;

/** All kinds of super tiles. A new kind is added here, and the type follows. */
export const SUPER_TILE_KINDS = ['row', 'column', 'radius', 'board'] as const;

/** What a super tile burns when it goes off. */
export type SuperTileKind = (typeof SUPER_TILE_KINDS)[number];

/** The shape of a burned area: a color group, or the area of a blast. */
export type BurnPattern = 'group' | SuperTileKind;

export interface ColorTile {
  readonly id: TileId;
  readonly type: 'color';
  /** Index of the color, from 0 to the number of colors minus one. */
  readonly color: number;
}

export interface SuperTile {
  readonly id: TileId;
  readonly type: 'super';
  readonly kind: SuperTileKind;
}

export type Tile = ColorTile | SuperTile;

/** True when swapping the two tiles would change nothing for the player. */
export function sameKind(a: Tile, b: Tile): boolean {
  if (a.type === 'color') {
    return b.type === 'color' && a.color === b.color;
  }
  return b.type === 'super' && a.kind === b.kind;
}

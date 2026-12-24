import { IRandom } from '../random/IRandom';
import { ColorTile, SuperTile, SuperTileKind } from './Tile';

/** Creates tiles and hands out their ids, so every tile of a game has a unique identity. */
export class TileFactory {
  private nextId = 1;

  constructor(
    private readonly colors: number,
    private readonly random: IRandom,
  ) {}

  public randomColorTile(): ColorTile {
    return this.colorTile(this.random.nextInt(this.colors));
  }

  public colorTile(color: number): ColorTile {
    if (!Number.isInteger(color) || color < 0 || color >= this.colors) {
      throw new RangeError(`Color ${color} is outside the palette of ${this.colors} colors`);
    }
    return { id: this.nextId++, type: 'color', color };
  }

  public superTile(kind: SuperTileKind): SuperTile {
    return { id: this.nextId++, type: 'super', kind };
  }
}

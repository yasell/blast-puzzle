import { SuperTile } from '../board/Tile';
import { TileFactory } from '../board/TileFactory';
import { SuperTileRule } from '../GameConfig';
import { IRandom } from '../random/IRandom';
import { pickRandom } from '../random/Sampling';

/** Decides which super tile, if any, the player earns for burning a group. */
export class SuperTilePolicy {
  private readonly rules: SuperTileRule[];

  constructor(
    rules: ReadonlyArray<SuperTileRule>,
    private readonly random: IRandom,
    private readonly tiles: TileFactory,
  ) {
    this.rules = rules.slice().sort((a, b) => b.minGroupSize - a.minGroupSize);
  }

  /** The super tile earned by a group of this size, or null for an ordinary group. */
  public rewardFor(groupSize: number): SuperTile | null {
    for (const rule of this.rules) {
      if (groupSize >= rule.minGroupSize) {
        return this.tiles.superTile(pickRandom(rule.kinds, this.random));
      }
    }
    return null;
  }
}

import { BurnPattern } from '../board/Tile';
import { ScoreConfig } from '../GameConfig';
import { IScorePolicy } from './IScorePolicy';

/**
 * A color group pays for its size squared, so one large group beats several small ones and
 * planning ahead is rewarded. Blasts pay a flat rate per tile: their size is not the player's
 * achievement, the group that earned the super tile was.
 */
export class QuadraticScorePolicy implements IScorePolicy {
  constructor(private readonly config: ScoreConfig) {}

  public pointsFor(tileCount: number, pattern: BurnPattern): number {
    if (pattern === 'group') {
      return tileCount * tileCount * this.config.groupMultiplier;
    }
    return tileCount * this.config.blastTilePoints;
  }
}

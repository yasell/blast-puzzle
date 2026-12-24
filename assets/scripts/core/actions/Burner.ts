import { Cell } from '../board/Grid';
import { BurnPattern, SuperTile } from '../board/Tile';
import { IScorePolicy } from '../policies/IScorePolicy';
import { BurnResolver, BurnWave } from '../rules/BurnResolver';
import { Turn } from '../Turn';

/**
 * Burns tiles on behalf of the action handlers: resolves the chain reaction, awards the points
 * and records every wave as a step.
 */
export class Burner {
  constructor(
    private readonly resolver: BurnResolver,
    private readonly score: IScorePolicy,
  ) {}

  /** Burns a color group. `reward`, if any, is the super tile left in the tapped cell. */
  public burnGroup(
    turn: Turn,
    cells: ReadonlyArray<Cell>,
    origin: Cell,
    reward: SuperTile | null,
  ): void {
    this.recordWaves(turn, this.resolver.burnArea(turn.board, origin, cells, 'group'), reward);
    if (reward !== null) {
      turn.board.set(origin, reward);
    }
  }

  /** Burns an arbitrary area, such as a booster blast, and every super tile caught in it. */
  public blast(turn: Turn, cells: ReadonlyArray<Cell>, origin: Cell, pattern: BurnPattern): void {
    this.recordWaves(turn, this.resolver.burnArea(turn.board, origin, cells, pattern), null);
  }

  /** Sets off the super tile standing in `cell`. */
  public fireSuperTile(turn: Turn, tile: SuperTile, cell: Cell): void {
    this.recordWaves(turn, this.resolver.fireSuperTile(turn.board, tile, cell), null);
  }

  private recordWaves(turn: Turn, waves: BurnWave[], reward: SuperTile | null): void {
    waves.forEach((wave, index) => {
      const points = this.score.pointsFor(wave.tiles.length, wave.pattern);
      turn.state.addScore(points);
      turn.record({
        type: 'burn',
        origin: wave.origin,
        pattern: wave.pattern,
        tiles: wave.tiles,
        points,
        reward: index === 0 ? reward : null,
      });
    });
  }
}

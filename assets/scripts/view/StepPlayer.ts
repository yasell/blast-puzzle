import { BurnPattern, TileId } from '../core/board/Tile';
import { TileMove } from '../core/board/TileChanges';
import { BurnStep, SettleStep, TurnStep } from '../core/TurnResult';
import { BoardTiles } from './BoardTiles';
import { burnDelay, burnReach, burnSpreadTime } from './BurnChoreography';
import { BurnEffects } from './BurnEffects';
import { Point } from './Geometry';
import { NodeShaker } from './NodeShaker';
import { ScorePopups } from './ScorePopups';

const FALL_START_TIME = 0.12;
const FALL_TIME_PER_ROW = 0.11;
const SWAP_TIME = 0.25;
const SHUFFLE_TIME = 0.4;
const GATHER_TIME = 0.24;
/** Shards of one burn are shared among its tiles, so a large burn does not flood the screen. */
const SHARDS_PER_BURN = 130;
const MIN_SHARDS_PER_TILE = 2;
const MAX_SHARDS_PER_TILE = 7;
const REWARD_SHARDS = 12;
/** Width of a rocket trail, as a share of a cell. */
const BEAM_THICKNESS = 0.6;
/** A shock wave keeps going for a moment after it has reached the last tile. */
const WAVE_EXTRA_TIME = 0.2;
const RADIUS_SHAKE = 7;
const BOARD_SHAKE = 14;

/**
 * Plays the steps of a turn: decides what moves, burns and blows up, when and for how long. A
 * step is over as soon as the next one can be shown; the end of its animation plays on by itself.
 *
 * Effects, popups and shakes only decorate the burns: the scene may leave any of them out.
 */
export class StepPlayer {
  constructor(
    private readonly tiles: BoardTiles,
    private readonly cellSize: number,
    private readonly effects: BurnEffects | null,
    private readonly popups: ScorePopups | null,
    private readonly shaker: NodeShaker | null,
  ) {}

  public play(step: TurnStep): Promise<unknown> {
    switch (step.type) {
      case 'burn':
        return this.playBurn(step);
      case 'settle':
        return this.playSettle(step);
      case 'swap':
        return this.playMoves(step.moves, SWAP_TIME);
      case 'shuffle':
        return this.playMoves(step.moves, SHUFFLE_TIME);
    }
  }

  private async playBurn(step: BurnStep): Promise<void> {
    const origin = this.tiles.positionOf(step.origin);
    this.popups?.show(step.points, this.tiles.worldPositionOf(step.origin));
    if (step.reward !== null) {
      // The group is pressed into the tapped cell, and the reward comes out of it.
      await Promise.all(step.tiles.map((burned) => this.gatherTile(burned.tile.id, origin)));
      const reward = this.tiles.add(step.reward, step.origin);
      this.effects?.burst(origin, reward.burstColor, REWARD_SHARDS);
      reward.appear(); // it goes on growing while the tiles fall, and may be falling itself
      return;
    }

    this.showBlast(step, origin);
    const shards = Math.max(
      MIN_SHARDS_PER_TILE,
      Math.min(MAX_SHARDS_PER_TILE, Math.round(SHARDS_PER_BURN / step.tiles.length)),
    );
    await Promise.all(
      step.tiles.map((burned) =>
        this.burnTile(burned.tile.id, burnDelay(step.pattern, step.origin, burned.cell), shards),
      ),
    );
  }

  /** What a burn shows besides its tiles disappearing: nothing for a group, a blast otherwise. */
  private showBlast(step: BurnStep, origin: Point): void {
    const effects = this.effects;
    if (effects === null) {
      return;
    }
    const cells = step.tiles.map((burned) => burned.cell);
    const reach = burnReach(step.pattern, step.origin, cells);
    const spreadTime = burnSpreadTime(step.pattern, reach);
    const length = (reach + 0.5) * this.cellSize;
    const thickness = this.cellSize * BEAM_THICKNESS;
    // A new burn pattern does not compile until it is given a look here.
    const blasts: Record<BurnPattern, () => void> = {
      group: () => undefined,
      row: () => effects.beam(origin, length, thickness, false, spreadTime),
      column: () => effects.beam(origin, length, thickness, true, spreadTime),
      radius: () => {
        effects.ring(origin, length, spreadTime + WAVE_EXTRA_TIME);
        this.shaker?.shake(RADIUS_SHAKE);
      },
      board: () => {
        effects.flash();
        effects.ring(origin, length, spreadTime + WAVE_EXTRA_TIME);
        this.shaker?.shake(BOARD_SHAKE);
      },
    };
    blasts[step.pattern]();
  }

  /**
   * Resolves when the tile bursts; what is left of it shrinks away while the next step plays. The
   * node returns to the pool only after that, because the pool stops everything that animates it.
   */
  private burnTile(id: TileId, delay: number, shards: number): Promise<void> {
    const view = this.tiles.take(id);
    const position = this.tiles.positionOf(view.cell);
    const color = view.burstColor;
    return new Promise<void>((burst, fail) => {
      const gone = view.burn(delay, () => {
        // Runs inside the loop of the engine. An exception let out of here would come back in every
        // frame and freeze the game, so it goes to whoever plays the step.
        try {
          this.effects?.burst(position, color, shards);
          burst();
        } catch (error) {
          fail(error);
        }
      });
      void gone.then(() => this.tiles.recycle(view));
    });
  }

  private async gatherTile(id: TileId, into: Point): Promise<void> {
    const view = this.tiles.take(id);
    await view.gatherTo(into, GATHER_TIME);
    this.tiles.recycle(view);
  }

  /** Tiles fall into the gaps and new ones drop in from above the board, all at once. */
  private playSettle(step: SettleStep): Promise<unknown> {
    const falls = step.moves.map((move) =>
      this.tiles.drop(move.id, move.to, fallTime(move.to.row - move.from.row)),
    );
    const arrivals = step.spawns.map(({ tile, cell, fromRow }) => {
      this.tiles.add(tile, { col: cell.col, row: fromRow });
      return this.tiles.drop(tile.id, cell, fallTime(cell.row - fromRow));
    });
    return Promise.all(falls.concat(arrivals));
  }

  private playMoves(moves: ReadonlyArray<TileMove>, duration: number): Promise<unknown> {
    return Promise.all(moves.map((move) => this.tiles.move(move.id, move.to, duration)));
  }
}

function fallTime(rows: number): number {
  return FALL_START_TIME + FALL_TIME_PER_ROW * Math.sqrt(rows);
}

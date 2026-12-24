import { BoosterKind } from './actions/GameAction';
import { Board } from './board/Board';
import { GameConfig } from './GameConfig';

export type GameStatus = 'playing' | 'won' | 'lost';

/** Why the game was lost: no moves left on the counter, or nothing left to burn on the board. */
export type LossReason = 'outOfMoves' | 'noMoves';

/** What the outside world may know about a game at one moment. Immutable. */
export interface GameSnapshot {
  readonly status: GameStatus;
  readonly lossReason: LossReason | null;
  readonly score: number;
  readonly targetScore: number;
  readonly movesLeft: number;
  readonly shufflesLeft: number;
  readonly boosters: Readonly<Record<BoosterKind, number>>;
}

/**
 * Everything that changes during a game. It never leaves the core: the outside world only gets
 * snapshots, and the rules change it through methods that keep the counters consistent.
 */
export class GameState {
  public readonly board: Board;
  private readonly targetScore: number;
  private readonly boosters: Record<BoosterKind, number>;
  private score = 0;
  private movesLeft: number;
  private shufflesLeft: number;
  private status: GameStatus = 'playing';
  private lossReason: LossReason | null = null;

  constructor(board: Board, config: GameConfig) {
    this.board = board;
    this.targetScore = config.targetScore;
    this.movesLeft = config.moves;
    this.shufflesLeft = config.maxShuffles;
    this.boosters = {
      bomb: config.boosters.bomb.charges,
      teleport: config.boosters.teleport.charges,
    };
  }

  public isPlaying(): boolean {
    return this.status === 'playing';
  }

  public hasReachedTarget(): boolean {
    return this.score >= this.targetScore;
  }

  public hasMovesLeft(): boolean {
    return this.movesLeft > 0;
  }

  public hasShufflesLeft(): boolean {
    return this.shufflesLeft > 0;
  }

  public hasBooster(kind: BoosterKind): boolean {
    return this.boosters[kind] > 0;
  }

  public spendMove(): void {
    if (this.movesLeft <= 0) {
      throw new Error('There are no moves left to spend');
    }
    this.movesLeft--;
  }

  public spendBooster(kind: BoosterKind): void {
    if (this.boosters[kind] <= 0) {
      throw new Error(`There are no ${kind} charges left to spend`);
    }
    this.boosters[kind]--;
  }

  /** Uses up one shuffle and returns how many remain. */
  public spendShuffle(): number {
    if (this.shufflesLeft <= 0) {
      throw new Error('There are no shuffles left to spend');
    }
    return --this.shufflesLeft;
  }

  public addScore(points: number): void {
    this.score += points;
  }

  public win(): void {
    this.status = 'won';
  }

  public lose(reason: LossReason): void {
    this.status = 'lost';
    this.lossReason = reason;
  }

  public snapshot(): GameSnapshot {
    return {
      status: this.status,
      lossReason: this.lossReason,
      score: this.score,
      targetScore: this.targetScore,
      movesLeft: this.movesLeft,
      shufflesLeft: this.shufflesLeft,
      boosters: { bomb: this.boosters.bomb, teleport: this.boosters.teleport },
    };
  }
}

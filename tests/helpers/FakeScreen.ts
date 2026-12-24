import { GameViews } from '../../assets/scripts/app/GamePresenter';
import { CellTapListener, IBoardView } from '../../assets/scripts/app/IBoardView';
import { BoosterTapListener, IBoostersView } from '../../assets/scripts/app/IBoostersView';
import { IHudView } from '../../assets/scripts/app/IHudView';
import { IResultView } from '../../assets/scripts/app/IResultView';
import { BoosterKind } from '../../assets/scripts/core/actions/GameAction';
import { BoardSnapshot } from '../../assets/scripts/core/board/Board';
import { Cell } from '../../assets/scripts/core/board/Grid';
import { GameSnapshot } from '../../assets/scripts/core/GameState';
import { TurnStep } from '../../assets/scripts/core/TurnResult';

/** What happened on the fake screen, in order: lets a test check what was shown before what. */
type ScreenLog = string[];

interface Playback {
  readonly finish: () => void;
  readonly fail: (error: Error) => void;
}

/**
 * A board without a screen. Steps normally "finish" at once; after `holdPlayback` every step
 * stays on screen until the test ends it, which is how a test looks at a turn in progress.
 */
export class FakeBoardView implements IBoardView {
  public readonly shown: BoardSnapshot[] = [];
  public readonly played: TurnStep[] = [];
  public readonly refused: Cell[] = [];
  public selected: Cell | null = null;
  private listener: CellTapListener | null = null;
  private held = false;
  private playback: Playback | null = null;

  constructor(private readonly log: ScreenLog) {}

  public show(board: BoardSnapshot): void {
    this.shown.push(board);
    this.log.push('board shown');
  }

  public play(step: TurnStep): Promise<void> {
    this.played.push(step);
    this.log.push(`play ${step.type}`);
    if (!this.held) {
      return Promise.resolve();
    }
    return new Promise<void>((finish, fail) => {
      this.playback = { finish, fail };
    });
  }

  public refuse(cell: Cell): void {
    this.refused.push(cell);
  }

  public select(cell: Cell | null): void {
    this.selected = cell;
  }

  public onCellTap(listener: CellTapListener): void {
    this.listener = listener;
  }

  /** The player taps a cell on the screen. */
  public tapCell(cell: Cell): void {
    if (this.listener === null) {
      throw new Error('Nobody listens to taps on the board yet');
    }
    this.listener(cell);
  }

  public holdPlayback(): void {
    this.held = true;
  }

  /** The animation of the current step comes to its end. */
  public finishStep(): void {
    this.takePlayback().finish();
  }

  /** The animation of the current step breaks. */
  public failStep(error: Error): void {
    this.takePlayback().fail(error);
  }

  public isPlaying(): boolean {
    return this.playback !== null;
  }

  private takePlayback(): Playback {
    const playback = this.playback;
    if (playback === null) {
      throw new Error('No step is being played back');
    }
    this.playback = null;
    return playback;
  }
}

export class FakeHudView implements IHudView {
  public moves: number | null = null;
  public score: number | null = null;
  public targetScore: number | null = null;
  public readonly shuffles: number[] = [];

  constructor(private readonly log: ScreenLog) {}

  public showMoves(movesLeft: number): void {
    this.moves = movesLeft;
    this.log.push(`moves ${movesLeft}`);
  }

  public showScore(score: number, targetScore: number): void {
    this.score = score;
    this.targetScore = targetScore;
    this.log.push(`score ${score}`);
  }

  public announceShuffle(shufflesLeft: number): void {
    this.shuffles.push(shufflesLeft);
    this.log.push('shuffle announced');
  }
}

export class FakeBoostersView implements IBoostersView {
  public charges: Readonly<Record<BoosterKind, number>> | null = null;
  public armed: BoosterKind | null = null;
  public readonly refused: BoosterKind[] = [];
  private listener: BoosterTapListener | null = null;

  public showCharges(charges: Readonly<Record<BoosterKind, number>>): void {
    this.charges = charges;
  }

  public showArmed(kind: BoosterKind | null): void {
    this.armed = kind;
  }

  public refuse(kind: BoosterKind): void {
    this.refused.push(kind);
  }

  public onBoosterTap(listener: BoosterTapListener): void {
    this.listener = listener;
  }

  /** The player taps a booster button. */
  public tapBooster(kind: BoosterKind): void {
    if (this.listener === null) {
      throw new Error('Nobody listens to the booster buttons yet');
    }
    this.listener(kind);
  }
}

export class FakeResultView implements IResultView {
  /** The result on screen; null while the end screen is hidden. */
  public result: GameSnapshot | null = null;
  private listener: (() => void) | null = null;

  constructor(private readonly log: ScreenLog) {}

  public show(result: GameSnapshot): void {
    this.result = result;
    this.log.push(`result ${result.status}`);
  }

  public hide(): void {
    this.result = null;
  }

  public onRestart(listener: () => void): void {
    this.listener = listener;
  }

  /** The player presses "play again". */
  public pressRestart(): void {
    if (this.listener === null) {
      throw new Error('Nobody listens to the restart button yet');
    }
    this.listener();
  }
}

/** The whole screen as the scenario sees it, with one log of everything shown on it. */
export class FakeScreen implements GameViews {
  public readonly log: ScreenLog = [];
  public readonly board = new FakeBoardView(this.log);
  public readonly hud = new FakeHudView(this.log);
  public readonly boosters = new FakeBoostersView();
  public readonly result = new FakeResultView(this.log);

  /** Forgets what was logged so far, so a test can look at one action only. */
  public clearLog(): void {
    this.log.length = 0;
  }
}

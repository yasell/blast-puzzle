import { BoosterKind } from '../core/actions/GameAction';
import { Cell } from '../core/board/Grid';
import { Game } from '../core/Game';
import { GameSnapshot } from '../core/GameState';
import { AcceptedTurn, RejectReason } from '../core/TurnResult';
import { ActionComposer } from './ActionComposer';
import { IBoardView } from './IBoardView';
import { IBoostersView } from './IBoostersView';
import { IHudView } from './IHudView';
import { IResultView } from './IResultView';

/** Everything on screen the scenario talks to. */
export interface GameViews {
  readonly board: IBoardView;
  readonly hud: IHudView;
  readonly boosters: IBoostersView;
  readonly result: IResultView;
}

/** Rejections the player should see on the tapped tile; the others cannot come from a tap. */
const SHOWN_REJECTIONS: ReadonlyArray<RejectReason> = ['groupTooSmall', 'sameTiles'];

/**
 * The scenario of a game session: turns what the player does into game actions and has the
 * result shown, step by step.
 *
 * The game resolves a turn at once, but showing it takes time. Until the screen has caught up
 * with the model, input is ignored: the player cannot act on a position that no longer exists.
 */
export class GamePresenter {
  private readonly composer = new ActionComposer();
  private game: Game;
  private showingTurn = false;

  /** @param newGame starts a fresh game; called once now and again on every restart */
  constructor(
    private readonly newGame: () => Game,
    private readonly views: GameViews,
  ) {
    this.game = newGame();
  }

  /** Shows the starting position and begins to listen to the player. */
  public start(): void {
    this.views.board.onCellTap((cell) => {
      // A failure is rethrown by `tapCell`, so it surfaces as an unhandled rejection.
      void this.tapCell(cell);
    });
    this.views.boosters.onBoosterTap((kind) => this.tapBooster(kind));
    this.views.result.onRestart(() => this.restart());
    this.showGame();
  }

  /**
   * The player tapped a cell. The promise resolves once everything the tap caused has been
   * shown, and rejects if the board could not show it.
   */
  public async tapCell(cell: Cell): Promise<void> {
    if (!this.acceptsInput()) {
      return;
    }
    const action = this.composer.tap(cell);
    this.views.board.select(this.composer.pickedCell);
    if (action === null) {
      return;
    }

    const before = this.game.snapshot();
    const turn = this.game.dispatch(action);
    if (!turn.accepted) {
      if (SHOWN_REJECTIONS.indexOf(turn.reason) >= 0) {
        this.views.board.refuse(cell);
      }
      return;
    }
    this.disarm();
    await this.showTurn(turn, before.score);
  }

  /** The player tapped a booster: take it, or put it back if it is already taken. */
  public tapBooster(kind: BoosterKind): void {
    if (!this.acceptsInput()) {
      return;
    }
    const takesIt = this.composer.armedBooster !== kind;
    if (takesIt && this.game.snapshot().boosters[kind] === 0) {
      this.views.boosters.refuse(kind);
      return;
    }
    this.composer.toggle(kind);
    this.views.board.select(null);
    this.views.boosters.showArmed(this.composer.armedBooster);
  }

  /** Starts a new game. Waits for nothing, so it is ignored while a turn is being shown. */
  public restart(): void {
    if (this.showingTurn) {
      return;
    }
    this.game = this.newGame();
    this.views.result.hide();
    this.showGame();
  }

  private acceptsInput(): boolean {
    return !this.showingTurn && this.game.snapshot().status === 'playing';
  }

  private async showTurn(turn: AcceptedTurn, scoreBefore: number): Promise<void> {
    this.showingTurn = true;
    // Moves and charges are spent the moment the action is taken; the score grows burn by burn.
    this.views.hud.showMoves(turn.state.movesLeft);
    this.views.boosters.showCharges(turn.state.boosters);
    let score = scoreBefore;
    try {
      for (const step of turn.steps) {
        if (step.type === 'burn') {
          score += step.points;
          this.views.hud.showScore(score, turn.state.targetScore);
        } else if (step.type === 'shuffle') {
          this.views.hud.announceShuffle(step.shufflesLeft);
        }
        await this.views.board.play(step);
      }
    } catch (error) {
      // The model is the source of truth: if the playback broke, redraw the board from it.
      this.views.board.show(this.game.board.snapshot());
      throw error;
    } finally {
      this.showingTurn = false;
      this.showCounters(turn.state);
      if (turn.state.status !== 'playing') {
        this.views.result.show(turn.state);
      }
    }
  }

  private showGame(): void {
    this.views.board.show(this.game.board.snapshot());
    this.showCounters(this.game.snapshot());
    this.disarm();
  }

  private showCounters(state: GameSnapshot): void {
    this.views.hud.showMoves(state.movesLeft);
    this.views.hud.showScore(state.score, state.targetScore);
    this.views.boosters.showCharges(state.boosters);
  }

  /** Back to plain taps: no booster in hand, no tile picked. */
  private disarm(): void {
    this.composer.reset();
    this.views.board.select(null);
    this.views.boosters.showArmed(null);
  }
}

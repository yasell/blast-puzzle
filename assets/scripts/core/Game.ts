import { GameAction } from './actions/GameAction';
import { IActionHandler } from './actions/IActionHandler';
import { ReadonlyBoard } from './board/Board';
import { GameSnapshot, GameState } from './GameState';
import { BoardSettler } from './rules/BoardSettler';
import { MoveFinder, PossibleMove } from './rules/MoveFinder';
import { Shuffler } from './rules/Shuffler';
import { Turn } from './Turn';
import { RejectReason, TurnResult } from './TurnResult';

/** One handler per action type. A new action type does not compile until it has a handler. */
export type ActionHandlers = {
  readonly [K in GameAction['type']]: IActionHandler<Extract<GameAction, { readonly type: K }>>;
};

/**
 * The game as the rest of the application sees it: send an action, get back what happened.
 *
 * A turn is resolved completely and synchronously. The game knows nothing about animation or
 * time; it describes the turn as a list of steps and the view decides how to show them.
 */
export class Game {
  constructor(
    private readonly state: GameState,
    private readonly handlers: ActionHandlers,
    private readonly settler: BoardSettler,
    private readonly moveFinder: MoveFinder,
    private readonly shuffler: Shuffler,
  ) {}

  /** The live board. Read-only: only actions change it. */
  public get board(): ReadonlyBoard {
    return this.state.board;
  }

  public snapshot(): GameSnapshot {
    return this.state.snapshot();
  }

  /** Taps the game would accept right now. Useful for hints and for bots. */
  public possibleMoves(): PossibleMove[] {
    return this.state.isPlaying() ? this.moveFinder.listMoves(this.state.board) : [];
  }

  public dispatch(action: GameAction): TurnResult {
    if (!this.state.isPlaying()) {
      return rejected('gameOver');
    }

    const turn = new Turn(this.state);
    const rejection = this.handlerFor(action).handle(action, turn);
    if (rejection !== null) {
      return rejected(rejection);
    }

    const settled = this.settler.settle(turn.board);
    if (settled !== null) {
      turn.record(settled);
    }
    this.conclude(turn);
    return { accepted: true, steps: turn.steps, state: this.state.snapshot() };
  }

  private handlerFor(action: GameAction): IActionHandler<GameAction> {
    return this.handlers[action.type];
  }

  /** Decides how the turn ends: victory first, then the move counter, then a dead board. */
  private conclude(turn: Turn): void {
    const state = turn.state;
    if (state.hasReachedTarget()) {
      state.win();
      return;
    }
    if (!state.hasMovesLeft()) {
      state.lose('outOfMoves');
      return;
    }
    if (this.moveFinder.hasMove(turn.board)) {
      return;
    }
    if (!state.hasShufflesLeft()) {
      state.lose('noMoves');
      return;
    }

    const shufflesLeft = state.spendShuffle();
    const shuffle = this.shuffler.shuffle(turn.board);
    turn.record({ type: 'shuffle', moves: shuffle.moves, shufflesLeft });
    if (!shuffle.playable) {
      state.lose('noMoves'); // no arrangement of these tiles has a move
    }
  }
}

function rejected(reason: RejectReason): TurnResult {
  return { accepted: false, reason };
}

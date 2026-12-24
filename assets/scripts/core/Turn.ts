import { Board } from './board/Board';
import { GameState } from './GameState';
import { TurnStep } from './TurnResult';

/** A turn in progress: the state being changed and the log of what has happened so far. */
export class Turn {
  public readonly steps: TurnStep[] = [];

  constructor(public readonly state: GameState) {}

  public get board(): Board {
    return this.state.board;
  }

  public record(step: TurnStep): void {
    this.steps.push(step);
  }
}

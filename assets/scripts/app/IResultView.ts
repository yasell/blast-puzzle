import { GameSnapshot } from '../core/GameState';

/** The screen that ends a game and offers another one. */
export interface IResultView {
  /** Shows how the game ended: won, or lost and why. */
  show(result: GameSnapshot): void;

  hide(): void;

  /** Sets who is told when the player asks for a new game. */
  onRestart(listener: () => void): void;
}

import { Turn } from '../Turn';
import { RejectReason } from '../TurnResult';
import { GameAction } from './GameAction';

/**
 * The rules of one kind of action. A new booster is a new action type plus its handler;
 * the turn pipeline in `Game` stays as it is.
 */
export interface IActionHandler<TAction extends GameAction> {
  /**
   * Applies the action to the turn in progress and records what happened.
   * Returns the reason when the action is not allowed; in that case nothing has changed.
   */
  handle(action: TAction, turn: Turn): RejectReason | null;
}

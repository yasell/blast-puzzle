import { GamePresenter } from '../app/GamePresenter';
import { Game } from '../core/Game';
import { DEFAULT_GAME_CONFIG } from '../core/GameConfig';
import { createGame } from '../core/GameFactory';
import { SeededRandom } from '../core/random/SeededRandom';
import { BoardView } from './BoardView';
import { BoostersView } from './BoostersView';
import { HudView } from './HudView';
import { levelFromQuery, seedFromQuery } from './LaunchOptions';
import { ResultView } from './ResultView';

const { ccclass, property } = cc._decorator;

/** Longest side of a board the page address may ask for; larger ones are too small to tap. */
const MAX_BOARD_SIDE = 20;

/**
 * Composition root of the scene: creates the game and connects it to what is on screen.
 * The only component that knows about all three layers.
 */
@ccclass
export class GameBootstrap extends cc.Component {
  @property(BoardView)
  private board: BoardView | null = null;

  @property(HudView)
  private hud: HudView | null = null;

  @property(BoostersView)
  private boosters: BoostersView | null = null;

  @property(ResultView)
  private result: ResultView | null = null;

  protected start(): void {
    const { board, hud, boosters, result } = this;
    if (board === null || hud === null || boosters === null || result === null) {
      throw new Error('GameBootstrap: a part of the screen is not set in the scene');
    }

    const query = window.location.search;
    const level = levelFromQuery(query, DEFAULT_GAME_CONFIG, {
      maxColors: board.colorCount,
      maxSide: MAX_BOARD_SIDE,
    });
    let seed = seedFromQuery(query) ?? Date.now();
    const newGame = (): Game => {
      // The seed is all it takes to replay a game: open the page with ?seed=<number>.
      // eslint-disable-next-line no-console -- cc.log is silent in a release build
      console.log(`Blast Puzzle: seed ${seed}`);
      return createGame(level, new SeededRandom(seed++));
    };

    new GamePresenter(newGame, { board, hud, boosters, result }).start();
  }
}

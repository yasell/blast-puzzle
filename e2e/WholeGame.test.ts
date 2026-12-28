import { Page } from 'playwright';
import { describe, expect, it } from 'vitest';
import { GameAction } from '../assets/scripts/core/actions/GameAction';
import { Game } from '../assets/scripts/core/Game';
import { DEFAULT_GAME_CONFIG, GameConfig } from '../assets/scripts/core/GameConfig';
import { createGame } from '../assets/scripts/core/GameFactory';
import { SeededRandom } from '../assets/scripts/core/random/SeededRandom';
import { PossibleMove } from '../assets/scripts/core/rules/MoveFinder';
import { TurnStep } from '../assets/scripts/core/TurnResult';
import { at } from '../tests/helpers/Cells';
import { DESKTOP, PHONE, PHONE_SIDEWAYS, Platform, openBuild } from './BuiltGame';
import { GameScreen, finalPositionOf, positionOf } from './GameScreen';

/** The level numbers a scenario sets, named the same in the config and in the address. */
type Level = Partial<Pick<GameConfig, 'cols' | 'rows' | 'colors' | 'moves'>>;

function newGame(seed: number, level: Level): Game {
  return createGame({ ...DEFAULT_GAME_CONFIG, ...level }, new SeededRandom(seed));
}

/**
 * Starts the same game in the browser and on the bare rules, and lets the scenario play the two
 * side by side.
 *
 * @param ownError see `openBuild`
 */
async function playSideBySide(
  platform: Platform,
  seed: number,
  level: Level,
  scenario: (screen: GameScreen, game: Game) => Promise<void>,
  ownError?: string,
): Promise<void> {
  const parameters = Object.entries({ seed, ...level }).map(([name, value]) => `${name}=${value}`);
  const play = async (page: Page): Promise<void> => {
    const game = newGame(seed, level);
    const screen = new GameScreen(page, platform, game.board);
    await screen.shows(positionOf(game));
    await scenario(screen, game);
  };
  await openBuild(platform, `?${parameters.join('&')}`, play, ownError);
}

/** Makes the action in both games and waits until the screen shows what the rules say. */
async function act(
  screen: GameScreen,
  game: Game,
  action: GameAction,
): Promise<ReadonlyArray<TurnStep>> {
  await screen.perform(action);
  const turn = game.dispatch(action);
  if (!turn.accepted) {
    throw new Error(`The scenario is wrong: ${JSON.stringify(action)} is refused, ${turn.reason}`);
  }
  await screen.shows(positionOf(game), `After ${JSON.stringify(action)}`);
  return turn.steps;
}

/** One action of every kind, each of them right after the one before. */
async function playEveryAction(screen: GameScreen, game: Game): Promise<void> {
  await act(screen, game, bestTap(game));
  await act(screen, game, { type: 'teleport', from: at(0, 0), to: at(8, 9) });
  await act(screen, game, { type: 'bomb', cell: at(4, 5) });

  await screen.shows(finalPositionOf(game));
}

/** What a careful player taps: a super tile if there is one, otherwise the largest group. */
function bestTap(game: Game): GameAction {
  const worth = (move: PossibleMove): number => (move.type === 'super' ? Infinity : move.size);
  const best = game.possibleMoves().reduce((a, b) => (worth(b) > worth(a) ? b : a));
  return { type: 'tap', cell: best.cell };
}

/**
 * The components of view/ need the engine and have no unit tests: this is where they are checked.
 * After every action the screen is compared with the rules, and the next tap follows at once: a
 * game that keeps the input closed after the tiles have landed loses that tap and falls behind.
 */
describe.concurrent('the built game', () => {
  it.each([
    ['a mouse in Chromium', DESKTOP],
    ['a finger on an iPhone in WebKit', PHONE],
  ])('is won with %s', async (_name, platform) => {
    await playSideBySide(platform, 42, {}, async (screen, game) => {
      let turns = 0;
      while (game.snapshot().status === 'playing') {
        await act(screen, game, bestTap(game));
        turns++;
      }

      expect(turns).toBe(26);
      await screen.shows({ ...finalPositionOf(game), score: '528/500', result: 'ПОБЕДА!' });
    });
  });

  it('is lost when the moves run out, and the next one starts with the next seed', async () => {
    const level = { moves: 2 };
    await playSideBySide(DESKTOP, 42, level, async (screen, game) => {
      await act(screen, game, bestTap(game));
      await act(screen, game, bestTap(game));
      await screen.shows({ ...finalPositionOf(game), result: 'ХОДЫ КОНЧИЛИСЬ' });

      await screen.tapRestart();

      const next = newGame(43, level);
      const { score } = await screen.shows(positionOf(next));
      expect(score).toBe('0/500'); // at once, not counted down from the last game
      await screen.shows({ ...finalPositionOf(next), result: null });
    });
  });

  it('is lost when the board is dead and there are no reshuffles left', async () => {
    await playSideBySide(DESKTOP, 7, { cols: 3, rows: 3, colors: 5 }, async (screen, game) => {
      const steps: TurnStep[] = [];
      for (const cell of [at(1, 1), at(2, 0), at(2, 0), at(0, 1)]) {
        steps.push(...(await act(screen, game, { type: 'tap', cell })));
      }

      expect(steps.filter((step) => step.type === 'shuffle')).toHaveLength(3);
      await screen.shows({ ...finalPositionOf(game), result: 'ХОДОВ НЕТ' });
    });
  });

  it('is lost when a reshuffle cannot help, however many are left', async () => {
    await playSideBySide(DESKTOP, 2, { cols: 2, rows: 2, colors: 5 }, async (screen, game) => {
      await act(screen, game, { type: 'tap', cell: at(0, 0) });

      expect(game.snapshot().shufflesLeft).toBe(2);
      await screen.shows({
        ...finalPositionOf(game),
        result: 'ХОДОВ НЕТ',
        details: 'ОЧКИ: 4 ИЗ 500\nПЕРЕМЕШИВАНИЕ НЕ ПОМОГЛО',
      });
    });
  });

  it('takes a booster right after a move', async () => {
    await playSideBySide(DESKTOP, 42, {}, playEveryAction);
  });

  it('turns on a phone held sideways, so its cells stay large enough for a finger', async () => {
    await playSideBySide(PHONE_SIDEWAYS, 42, {}, async (screen, game) => {
      expect(await screen.cellSide()).toBeGreaterThan(30);
      await playEveryAction(screen, game);
    });
  });

  it('goes on from the right position when the effects fail in every turn', async () => {
    const error = 'The burst is broken on purpose';
    const scenario = async (screen: GameScreen, game: Game): Promise<void> => {
      await screen.breakBursts(error);
      for (let turn = 0; turn < 3; turn++) {
        await act(screen, game, bestTap(game));
      }
      await screen.shows(finalPositionOf(game));
    };
    await playSideBySide(DESKTOP, 42, {}, scenario, error);
  });
});

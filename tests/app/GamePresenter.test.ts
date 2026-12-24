import { describe, expect, it } from 'vitest';
import { GamePresenter } from '../../assets/scripts/app/GamePresenter';
import { Game } from '../../assets/scripts/core/Game';
import { GameConfig } from '../../assets/scripts/core/GameConfig';
import { IRandom } from '../../assets/scripts/core/random/IRandom';
import { render } from '../helpers/AsciiBoard';
import { at } from '../helpers/Cells';
import { FakeScreen } from '../helpers/FakeScreen';
import { gameOn } from '../helpers/GameOn';
import { RepeatingRandom } from '../helpers/RepeatingRandom';
import { replaySteps } from '../helpers/ReplaySteps';
import { ScriptedRandom } from '../helpers/ScriptedRandom';

/**
 * Tapping (0, 1) burns the three A tiles for 9 points; the refill below turns the board into
 * DAC / CBD / BCD, where (2, 1) is the next move (4 points) and (2, 0) is a lone tile.
 */
const BOARD = ['ABC', 'AAD', 'BCD'];
const REFILL = [2, 3, 0, 1, 1];
const GROUP = at(0, 1);
const NEXT_GROUP = at(2, 1);
const LONE_TILE = at(2, 0);

interface Session {
  readonly screen: FakeScreen;
  readonly presenter: GamePresenter;
  /** The games started so far; the last one is being played. */
  readonly games: Game[];
  readonly game: () => Game;
}

interface SessionOptions {
  readonly board?: string[];
  readonly random?: () => IRandom;
  readonly config?: Partial<GameConfig>;
}

function startSession(options: SessionOptions = {}): Session {
  const games: Game[] = [];
  const screen = new FakeScreen();
  const newRandom = options.random ?? ((): IRandom => new ScriptedRandom(REFILL));
  const presenter = new GamePresenter(() => {
    const game = gameOn(options.board ?? BOARD, newRandom(), options.config);
    games.push(game);
    return game;
  }, screen);
  presenter.start();
  return { screen, presenter, games, game: () => games[games.length - 1] as Game };
}

describe('starting a session', () => {
  it('shows the position, the counters and the boosters of a new game', () => {
    const { screen, game } = startSession();

    expect(screen.board.shown).toEqual([game().board.snapshot()]);
    expect(screen.hud).toMatchObject({ moves: 10, score: 0, targetScore: 1000 });
    expect(screen.boosters.charges).toEqual({ bomb: 3, teleport: 5 });
    expect(screen.boosters.armed).toBeNull();
    expect(screen.result.result).toBeNull();
    expect(screen.board.played).toEqual([]);
  });

  it('listens to taps on the board', () => {
    const { screen, game } = startSession();

    screen.board.tapCell(GROUP);

    expect(screen.board.played).toHaveLength(1);
    expect(game().snapshot().movesLeft).toBe(9);
  });
});

describe('a tap on a group', () => {
  it('has the turn played back step by step', async () => {
    const { screen, presenter } = startSession();

    await presenter.tapCell(GROUP);

    expect(screen.board.played.map((step) => step.type)).toEqual(['burn', 'settle']);
  });

  it('counts the move at once and the points when the tiles burn', async () => {
    const { screen, presenter } = startSession();
    screen.clearLog();

    await presenter.tapCell(GROUP);

    expect(screen.log.slice(0, 4)).toEqual(['moves 9', 'score 9', 'play burn', 'play settle']);
    expect(screen.hud).toMatchObject({ moves: 9, score: 9 });
  });

  it('gives the board everything it needs to end up in the position of the model', async () => {
    const { screen, presenter, game } = startSession();
    const before = game().board.snapshot();

    await presenter.tapCell(GROUP);

    expect(replaySteps(before, screen.board.played)).toEqual(game().board.snapshot().tiles);
  });
});

describe('a tap that burns nothing', () => {
  it('is refused on the tapped cell and costs nothing', async () => {
    const { screen, presenter, game } = startSession();

    await presenter.tapCell(LONE_TILE);

    expect(screen.board.refused).toEqual([LONE_TILE]);
    expect(screen.board.played).toEqual([]);
    expect(game().snapshot()).toMatchObject({ score: 0, movesLeft: 10 });
  });

  it('gets no reaction when it misses the board', async () => {
    const { screen, presenter } = startSession();

    await presenter.tapCell(at(7, 7));

    expect(screen.board.refused).toEqual([]);
    expect(screen.board.played).toEqual([]);
  });
});

describe('while a turn is being shown', () => {
  it('ignores taps and boosters: the position on screen is not the real one yet', async () => {
    const { screen, presenter, game } = startSession();
    screen.board.holdPlayback();
    const turn = presenter.tapCell(GROUP);

    await presenter.tapCell(NEXT_GROUP);
    await presenter.tapCell(LONE_TILE);
    presenter.tapBooster('bomb');

    expect(screen.board.played).toHaveLength(1);
    expect(screen.board.refused).toEqual([]);
    expect(screen.boosters.armed).toBeNull();
    expect(game().snapshot().movesLeft).toBe(9);
    screen.board.finishStep();
    await Promise.resolve();
    screen.board.finishStep();
    await turn;
  });

  it('accepts taps again as soon as the turn has been shown', async () => {
    const { screen, presenter, game } = startSession();
    await presenter.tapCell(GROUP);

    await presenter.tapCell(NEXT_GROUP);

    expect(screen.board.played.map((step) => step.type)).toEqual([
      'burn',
      'settle',
      'burn',
      'settle',
    ]);
    expect(game().snapshot()).toMatchObject({ movesLeft: 8, score: 13 });
    expect(screen.hud).toMatchObject({ moves: 8, score: 13 });
  });
});

describe('when the playback of a turn fails', () => {
  it('redraws the board from the model and reports the failure', async () => {
    const { screen, presenter, game } = startSession();
    screen.board.holdPlayback();
    const turn = presenter.tapCell(GROUP);

    screen.board.failStep(new Error('the animation broke'));

    await expect(turn).rejects.toThrow('the animation broke');
    expect(screen.board.shown).toHaveLength(2);
    expect(screen.board.shown[1]).toEqual(game().board.snapshot());
    expect(screen.hud).toMatchObject({ moves: 9, score: 9 });
  });

  it('lets the player go on', async () => {
    const { screen, presenter } = startSession();
    screen.board.holdPlayback();
    const brokenTurn = presenter.tapCell(GROUP);
    screen.board.failStep(new Error('the animation broke'));
    await expect(brokenTurn).rejects.toThrow();

    void presenter.tapCell(NEXT_GROUP);

    expect(screen.board.played).toHaveLength(2);
    expect(screen.board.isPlaying()).toBe(true);
  });
});

describe('the bomb booster', () => {
  const anyRefill = (): IRandom => new RepeatingRandom([0, 1, 2, 3, 1, 0, 3, 2]);

  it('is taken with a tap and put back with a second one', () => {
    const { screen, presenter } = startSession();

    presenter.tapBooster('bomb');
    expect(screen.boosters.armed).toBe('bomb');

    presenter.tapBooster('bomb');
    expect(screen.boosters.armed).toBeNull();
  });

  it('listens to the booster buttons', () => {
    const { screen } = startSession();

    screen.boosters.tapBooster('bomb');

    expect(screen.boosters.armed).toBe('bomb');
  });

  it('burns the tiles around the tapped cell for a charge, not for a move', async () => {
    const { screen, presenter, game } = startSession({ random: anyRefill });
    presenter.tapBooster('bomb');

    await presenter.tapCell(at(0, 0));

    const blast = screen.board.played[0];
    expect(blast).toMatchObject({ type: 'burn', pattern: 'radius', origin: at(0, 0), points: 8 });
    expect(game().snapshot()).toMatchObject({ movesLeft: 10, boosters: { bomb: 2, teleport: 5 } });
    expect(screen.boosters.charges).toEqual({ bomb: 2, teleport: 5 });
    expect(screen.hud).toMatchObject({ moves: 10, score: game().snapshot().score });
  });

  it('is put back once it has been used', async () => {
    const { screen, presenter } = startSession({ random: anyRefill });
    presenter.tapBooster('bomb');

    await presenter.tapCell(at(0, 0));

    expect(screen.boosters.armed).toBeNull();
  });

  it('cannot be taken when no charges are left', () => {
    const { screen, presenter } = startSession({
      config: { boosters: { bomb: { charges: 0, radius: 1 }, teleport: { charges: 5 } } },
    });

    presenter.tapBooster('bomb');

    expect(screen.boosters.refused).toEqual(['bomb']);
    expect(screen.boosters.armed).toBeNull();
  });
});

describe('the teleport booster', () => {
  it('marks the first tile and waits for the second', async () => {
    const { screen, presenter, game } = startSession();
    presenter.tapBooster('teleport');

    await presenter.tapCell(at(2, 0));

    expect(screen.board.selected).toEqual(at(2, 0));
    expect(screen.board.played).toEqual([]);
    expect(game().snapshot().boosters.teleport).toBe(5);
  });

  it('lets the marked tile go when it is tapped again', async () => {
    const { screen, presenter } = startSession();
    presenter.tapBooster('teleport');
    await presenter.tapCell(at(2, 0));

    await presenter.tapCell(at(2, 0));

    expect(screen.board.selected).toBeNull();
    expect(screen.boosters.armed).toBe('teleport');
  });

  it('swaps two tiles for a charge, not for a move, and is put back', async () => {
    const { screen, presenter, game } = startSession();
    presenter.tapBooster('teleport');
    await presenter.tapCell(at(2, 0));

    await presenter.tapCell(at(2, 1));

    expect(screen.board.played.map((step) => step.type)).toEqual(['swap']);
    expect(render(game().board)).toEqual(['ABD', 'AAC', 'BCD']);
    expect(game().snapshot()).toMatchObject({ movesLeft: 10, boosters: { bomb: 3, teleport: 4 } });
    expect(screen.boosters.charges).toEqual({ bomb: 3, teleport: 4 });
    expect(screen.boosters.armed).toBeNull();
    expect(screen.board.selected).toBeNull();
  });

  it('refuses to swap identical tiles and keeps the first one marked', async () => {
    const { screen, presenter, game } = startSession();
    presenter.tapBooster('teleport');
    await presenter.tapCell(at(0, 0));

    await presenter.tapCell(at(1, 1));

    expect(screen.board.refused).toEqual([at(1, 1)]);
    expect(screen.board.selected).toEqual(at(0, 0));
    expect(screen.boosters.armed).toBe('teleport');
    expect(game().snapshot().boosters.teleport).toBe(5);
  });

  it('forgets the marked tile when another booster is taken instead', async () => {
    const { screen, presenter } = startSession();
    presenter.tapBooster('teleport');
    await presenter.tapCell(at(2, 0));

    presenter.tapBooster('bomb');

    expect(screen.board.selected).toBeNull();
    expect(screen.boosters.armed).toBe('bomb');
  });
});

describe('the end of the game', () => {
  it('shows the victory only when the winning turn has been played to its end', async () => {
    const { screen, presenter } = startSession({ config: { targetScore: 9 } });
    screen.board.holdPlayback();
    const turn = presenter.tapCell(GROUP);

    screen.board.finishStep();
    await Promise.resolve();
    expect(screen.result.result).toBeNull();

    screen.board.finishStep();
    await turn;
    expect(screen.result.result).toMatchObject({ status: 'won', score: 9 });
    expect(screen.log[screen.log.length - 1]).toBe('result won');
  });

  it('shows the defeat when the moves run out', async () => {
    const { screen, presenter } = startSession({ config: { moves: 1 } });

    await presenter.tapCell(GROUP);

    expect(screen.result.result).toMatchObject({ status: 'lost', lossReason: 'outOfMoves' });
  });

  it('announces a shuffle before the tiles start to move', async () => {
    // After the tap the board is CB / BC: nothing to burn, but the tiles can be rearranged.
    const { screen, presenter, game } = startSession({
      board: ['AA', 'BC'],
      random: () => new RepeatingRandom([2, 1, 0]),
      config: { maxShuffles: 1 },
    });
    screen.clearLog();

    await presenter.tapCell(at(0, 0));

    expect(screen.hud.shuffles).toEqual([0]);
    expect(screen.log.indexOf('shuffle announced')).toBe(screen.log.indexOf('play shuffle') - 1);
    expect(game().snapshot().status).toBe('playing');
    expect(screen.result.result).toBeNull();
  });

  it('shows the defeat when the board is dead and the shuffles are used up', async () => {
    const { screen, presenter } = startSession({
      board: ['AA', 'BC'],
      random: () => new ScriptedRandom([3, 0]),
      config: { maxShuffles: 0 },
    });

    await presenter.tapCell(at(0, 0));

    expect(screen.result.result).toMatchObject({ status: 'lost', lossReason: 'noMoves' });
  });

  it('leaves the finished game alone: no taps, no boosters', async () => {
    const { screen, presenter, game } = startSession({ config: { targetScore: 9 } });
    await presenter.tapCell(GROUP);

    await presenter.tapCell(NEXT_GROUP);
    await presenter.tapCell(LONE_TILE);
    presenter.tapBooster('bomb');

    expect(game().snapshot().status).toBe('won');
    expect(screen.board.played).toHaveLength(2);
    expect(screen.board.refused).toEqual([]);
    expect(screen.boosters.armed).toBeNull();
  });
});

describe('a new game', () => {
  it('starts when the player asks for it on the end screen', async () => {
    const { screen, presenter, games, game } = startSession({ config: { targetScore: 9 } });
    await presenter.tapCell(GROUP);

    screen.result.pressRestart();

    expect(games).toHaveLength(2);
    expect(screen.result.result).toBeNull();
    expect(screen.board.shown[screen.board.shown.length - 1]).toEqual(game().board.snapshot());
    expect(screen.hud).toMatchObject({ moves: 10, score: 0 });
    expect(screen.boosters.charges).toEqual({ bomb: 3, teleport: 5 });
  });

  it('can be played like the first one', async () => {
    const { screen, presenter, game } = startSession({ config: { targetScore: 9 } });
    await presenter.tapCell(GROUP);
    presenter.restart();

    await presenter.tapCell(GROUP);

    expect(game().snapshot()).toMatchObject({ status: 'won', score: 9 });
    expect(screen.result.result).toMatchObject({ status: 'won' });
  });

  it('puts back the booster the player was holding', async () => {
    const { screen, presenter } = startSession();
    presenter.tapBooster('teleport');
    await presenter.tapCell(at(2, 0));

    presenter.restart();

    expect(screen.boosters.armed).toBeNull();
    expect(screen.board.selected).toBeNull();
  });

  it('does not start in the middle of a turn that is still being shown', async () => {
    const { screen, presenter, games } = startSession();
    screen.board.holdPlayback();
    const turn = presenter.tapCell(GROUP);

    presenter.restart();

    expect(games).toHaveLength(1);
    screen.board.finishStep();
    await Promise.resolve();
    screen.board.finishStep();
    await turn;
  });
});

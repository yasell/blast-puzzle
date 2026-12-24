import { describe, expect, it, vi } from 'vitest';
import { GameAction } from '../../assets/scripts/core/actions/GameAction';
import { BoardSnapshot } from '../../assets/scripts/core/board/Board';
import { Cell } from '../../assets/scripts/core/board/Grid';
import { BurnPattern } from '../../assets/scripts/core/board/Tile';
import { Game } from '../../assets/scripts/core/Game';
import { DEFAULT_GAME_CONFIG, GameConfig } from '../../assets/scripts/core/GameConfig';
import { createGame } from '../../assets/scripts/core/GameFactory';
import { GameSnapshot } from '../../assets/scripts/core/GameState';
import { SeededRandom } from '../../assets/scripts/core/random/SeededRandom';
import { TurnResult, TurnStep } from '../../assets/scripts/core/TurnResult';
import { replaySteps } from '../helpers/ReplaySteps';

/**
 * Property-style tests: hundreds of games played by a careless random player, with the rules
 * that must hold after every single action checked each time.
 */
const GAMES_PER_CONFIG = 80;
const MAX_ACTIONS = 400;

// Hundreds of games with a full check after every action take a few seconds, more so when
// coverage is being measured.
vi.setConfig({ testTimeout: 30000 });

/** The real level, but long enough to see everything happen. */
const LONG_GAME: GameConfig = { ...DEFAULT_GAME_CONFIG, moves: 80, targetScore: 1000000 };

/** A cramped board with many colors: dead ends, shuffles and "no moves" losses are common. */
const CRAMPED_GAME: GameConfig = {
  ...DEFAULT_GAME_CONFIG,
  cols: 4,
  rows: 4,
  colors: 6,
  moves: 80,
  targetScore: 1000000,
  boosters: { bomb: { charges: 4, radius: 1 }, teleport: { charges: 4 } },
};

interface PlayedAction {
  readonly action: GameAction;
  readonly result: TurnResult;
}

interface Position {
  readonly board: BoardSnapshot;
  readonly state: GameSnapshot;
}

function randomAction(game: Game, config: GameConfig, player: SeededRandom): GameAction {
  const anyCell = (): Cell => ({
    col: player.nextInt(config.cols),
    row: player.nextInt(config.rows),
  });
  const moves = game.possibleMoves();
  const choice = player.nextInt(10);
  const move = moves[player.nextInt(Math.max(1, moves.length))];

  if (choice < 7 && move !== undefined) {
    return { type: 'tap', cell: move.cell };
  }
  if (choice === 7) {
    return { type: 'tap', cell: anyCell() };
  }
  if (choice === 8) {
    return { type: 'bomb', cell: anyCell() };
  }
  return { type: 'teleport', from: anyCell(), to: anyCell() };
}

function checkAction(
  game: Game,
  before: Position,
  { action, result }: PlayedAction,
  context: string,
): void {
  const after: Position = { board: game.board.snapshot(), state: game.snapshot() };

  if (!result.accepted) {
    expect(after, `${context}: a rejected action must change nothing`).toEqual(before);
    return;
  }

  expect(
    replaySteps(before.board, result.steps),
    `${context}: the steps must lead from the old board to the new one`,
  ).toEqual(after.board.tiles);

  expect(
    after.board.tiles.every((tile) => tile !== null),
    `${context}: the board must be full`,
  ).toBe(true);
  const ids = after.board.tiles.map((tile) => tile?.id);
  expect(new Set(ids).size, `${context}: tile ids must be unique`).toBe(ids.length);

  expect(result.state, `${context}: the reported state must be the real one`).toEqual(after.state);

  let burnPoints = 0;
  for (const step of result.steps) {
    if (step.type === 'burn') {
      burnPoints += step.points;
    }
  }
  expect(after.state.score - before.state.score, `${context}: score`).toBe(burnPoints);

  const spentMoves = before.state.movesLeft - after.state.movesLeft;
  expect(spentMoves, `${context}: only a tap costs a move`).toBe(action.type === 'tap' ? 1 : 0);
  expect(before.state.boosters.bomb - after.state.boosters.bomb, `${context}: bomb charges`).toBe(
    action.type === 'bomb' ? 1 : 0,
  );
  expect(
    before.state.boosters.teleport - after.state.boosters.teleport,
    `${context}: teleport charges`,
  ).toBe(action.type === 'teleport' ? 1 : 0);

  const shuffles = result.steps.filter((step) => step.type === 'shuffle').length;
  expect(before.state.shufflesLeft - after.state.shufflesLeft, `${context}: shuffles`).toBe(
    shuffles,
  );

  if (after.state.status === 'playing') {
    expect(game.possibleMoves().length, `${context}: a live game has a move`).toBeGreaterThan(0);
    expect(after.state.movesLeft, `${context}: a live game has moves left`).toBeGreaterThan(0);
  }
  if (after.state.status === 'won') {
    expect(after.state.score).toBeGreaterThanOrEqual(after.state.targetScore);
  }
  if (after.state.lossReason === 'outOfMoves') {
    expect(after.state.movesLeft).toBe(0);
  }
}

function playGame(config: GameConfig, seed: number): PlayedAction[] {
  const game = createGame(config, new SeededRandom(seed));
  const player = new SeededRandom(seed + 100000);
  const played: PlayedAction[] = [];

  while (played.length < MAX_ACTIONS && game.snapshot().status === 'playing') {
    const before: Position = { board: game.board.snapshot(), state: game.snapshot() };
    const action = randomAction(game, config, player);
    const record: PlayedAction = { action, result: game.dispatch(action) };
    checkAction(game, before, record, `seed ${seed}, action ${played.length}`);
    played.push(record);
  }
  return played;
}

function count(games: PlayedAction[][], matches: (played: PlayedAction) => boolean): number {
  return games.reduce((total, game) => total + game.filter(matches).length, 0);
}

function hasStep(played: PlayedAction, matches: (step: TurnStep) => boolean): boolean {
  return played.result.accepted && played.result.steps.some(matches);
}

/** Plays the games of a config once, however many tests look at them. */
const playedGames = new Map<GameConfig, PlayedAction[][]>();
function gamesOn(config: GameConfig): PlayedAction[][] {
  let games = playedGames.get(config);
  if (games === undefined) {
    games = [];
    for (let seed = 1; seed <= GAMES_PER_CONFIG; seed++) {
      games.push(playGame(config, seed));
    }
    playedGames.set(config, games);
  }
  return games;
}

describe.each([
  ['the default level', LONG_GAME],
  ['a cramped board', CRAMPED_GAME],
])('any game on %s', (_name, config) => {
  it('keeps its promises after every action', () => {
    // The promises are checked while the games are played; here we make sure that the careless
    // player did give them something to check.
    const games = gamesOn(config);

    expect(count(games, (played) => played.result.accepted)).toBeGreaterThan(1000);
    expect(count(games, (played) => !played.result.accepted)).toBeGreaterThan(100);
  });

  it('ends: nobody can play forever', () => {
    for (const game of gamesOn(config)) {
      const last = game[game.length - 1];

      expect(last?.result.accepted && last.result.state.status).not.toBe('playing');
    }
  });

  it('is fully determined by its seed and the actions', () => {
    const games = gamesOn(config);

    for (const seed of [1, 2, 3, 4, 5]) {
      expect(playGame(config, seed)).toEqual(games[seed - 1]);
    }
  });
});

describe('the random games together', () => {
  it('cover every mechanic, so the checks above are not empty', () => {
    const games = gamesOn(LONG_GAME).concat(gamesOn(CRAMPED_GAME));
    const burns = (played: PlayedAction, pattern?: BurnPattern): number =>
      played.result.accepted
        ? played.result.steps.filter(
            (step) => step.type === 'burn' && (pattern === undefined || step.pattern === pattern),
          ).length
        : 0;

    expect(
      count(games, (played) => hasStep(played, (step) => step.type === 'shuffle')),
    ).toBeGreaterThan(0);
    expect(
      count(games, (played) => hasStep(played, (step) => step.type === 'swap')),
    ).toBeGreaterThan(0);
    for (const pattern of ['group', 'row', 'column', 'radius', 'board'] as const) {
      expect(
        count(games, (played) => burns(played, pattern) > 0),
        pattern,
      ).toBeGreaterThan(0);
    }
    expect(
      count(games, (played) => burns(played) > 1),
      'chain reactions',
    ).toBeGreaterThan(0);

    const endings = games.map((game) => {
      const last = game[game.length - 1];
      return last?.result.accepted ? last.result.state.lossReason : null;
    });
    expect(endings).toContain('outOfMoves');
    expect(endings).toContain('noMoves');
  });
});

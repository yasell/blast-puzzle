import { describe, expect, it } from 'vitest';
import { GameAction } from '../../assets/scripts/core/actions/GameAction';
import { SuperTileKind } from '../../assets/scripts/core/board/Tile';
import { Game } from '../../assets/scripts/core/Game';
import { DEFAULT_GAME_CONFIG, GameConfig } from '../../assets/scripts/core/GameConfig';
import { createGame } from '../../assets/scripts/core/GameFactory';
import { IRandom } from '../../assets/scripts/core/random/IRandom';
import { SeededRandom } from '../../assets/scripts/core/random/SeededRandom';
import { AcceptedTurn, BurnStep, TurnResult } from '../../assets/scripts/core/TurnResult';
import { render } from '../helpers/AsciiBoard';
import { at } from '../helpers/Cells';
import { gameOn } from '../helpers/GameOn';
import { ScriptedRandom } from '../helpers/ScriptedRandom';

function tap(game: Game, col: number, row: number): TurnResult {
  return game.dispatch({ type: 'tap', cell: at(col, row) });
}

function accepted(result: TurnResult): AcceptedTurn {
  if (!result.accepted) {
    throw new Error(`The action was rejected: ${result.reason}`);
  }
  return result;
}

function stepTypes(result: TurnResult): string[] {
  return accepted(result).steps.map((step) => step.type);
}

function burnAt(result: AcceptedTurn, index: number): BurnStep {
  const step = result.steps[index];
  if (step === undefined || step.type !== 'burn') {
    throw new Error(`Step ${index} is not a burn`);
  }
  return step;
}

describe('tapping a color group', () => {
  const BOARD = ['ABC', 'AAD', 'BCD'];

  it('burns the group, drops the tiles above it and refills the board', () => {
    const random = new ScriptedRandom([2, 3, 0]);
    const game = gameOn(BOARD, random);

    const result = accepted(tap(game, 0, 1));

    expect(render(game.board)).toEqual(['DAC', 'CBD', 'BCD']);
    expect(stepTypes(result)).toEqual(['burn', 'settle']);
    expect(result.steps[0]).toMatchObject({
      type: 'burn',
      pattern: 'group',
      origin: at(0, 1),
      points: 9,
      reward: null,
    });
    expect(result.steps[1]).toMatchObject({ type: 'settle' });
    expect(random.isExhausted()).toBe(true);
  });

  it('costs one move and scores the size of the group squared', () => {
    const game = gameOn(BOARD, new ScriptedRandom([2, 3, 0]));

    const { state } = accepted(tap(game, 0, 1));

    expect(state).toMatchObject({ status: 'playing', score: 9, movesLeft: 9 });
    expect(game.snapshot()).toEqual(state);
  });

  it('refuses a group below the minimum size and spends nothing', () => {
    const game = gameOn(BOARD, new ScriptedRandom([]));

    expect(tap(game, 2, 0)).toEqual({ accepted: false, reason: 'groupTooSmall' });
    expect(game.snapshot()).toMatchObject({ score: 0, movesLeft: 10 });
    expect(render(game.board)).toEqual(BOARD);
  });

  it('refuses a tap outside the board', () => {
    const game = gameOn(BOARD, new ScriptedRandom([]));

    expect(tap(game, 3, 0)).toEqual({ accepted: false, reason: 'outOfBounds' });
    expect(tap(game, 0, -1)).toEqual({ accepted: false, reason: 'outOfBounds' });
    expect(tap(game, 0.5, 1)).toEqual({ accepted: false, reason: 'outOfBounds' });
  });
});

describe('the end of the game', () => {
  const BOARD = ['ABC', 'AAD', 'BCD'];
  const REFILL = [2, 3, 0];

  it('is won as soon as the target score is reached', () => {
    const game = gameOn(BOARD, new ScriptedRandom(REFILL), { targetScore: 9 });

    const { state } = accepted(tap(game, 0, 1));

    expect(state).toMatchObject({ status: 'won', lossReason: null, score: 9 });
  });

  it('is lost when the moves run out before the target is reached', () => {
    const game = gameOn(BOARD, new ScriptedRandom(REFILL), { moves: 1 });

    const { state } = accepted(tap(game, 0, 1));

    expect(state).toMatchObject({ status: 'lost', lossReason: 'outOfMoves', movesLeft: 0 });
  });

  it('is won, not lost, when the last move reaches the target', () => {
    const game = gameOn(BOARD, new ScriptedRandom(REFILL), { moves: 1, targetScore: 9 });

    expect(accepted(tap(game, 0, 1)).state.status).toBe('won');
  });

  it('accepts no more actions once it is over', () => {
    const game = gameOn(BOARD, new ScriptedRandom(REFILL), { targetScore: 9 });
    tap(game, 0, 1);
    const actions: GameAction[] = [
      { type: 'tap', cell: at(2, 1) },
      { type: 'bomb', cell: at(1, 1) },
      { type: 'teleport', from: at(0, 0), to: at(1, 0) },
    ];

    for (const action of actions) {
      expect(game.dispatch(action)).toEqual({ accepted: false, reason: 'gameOver' });
    }
    expect(game.possibleMoves()).toEqual([]);
  });
});

describe('super tiles', () => {
  it('rewards a large group with a super tile in the tapped cell', () => {
    const random = new ScriptedRandom([1, 0, 1, 2, 3]);
    const game = gameOn(['AAA', 'ABA', 'CDC'], random);

    const result = accepted(tap(game, 1, 0));

    const burn = burnAt(result, 0);
    expect(burn).toMatchObject({ pattern: 'group', points: 25 });
    expect(burn.tiles).toHaveLength(5);
    expect(burn.reward).toMatchObject({ type: 'super', kind: 'column' });
    expect(render(game.board)).toEqual(['B|D', 'ABC', 'CDC']);
    expect(game.board.get(at(1, 0))).toBe(burn.reward);
    expect(random.isExhausted()).toBe(true);
  });

  it('lets the reward fall with the rest of the column', () => {
    const game = gameOn(['AAA', 'AAA', 'BCB', 'CBC'], new SeededRandom(5), {
      superTiles: { radius: 1, rules: [{ minGroupSize: 6, kinds: ['board'] }] },
    });

    accepted(tap(game, 1, 0));

    expect(game.board.get(at(1, 1))).toMatchObject({ type: 'super', kind: 'board' });
  });

  it.each<[SuperTileKind, string, number]>([
    ['row', '-', 3],
    ['column', '|', 3],
    ['radius', '*', 9],
    ['board', '#', 9],
  ])('fires the %s tile when it is tapped', (kind, symbol, burnedTiles) => {
    const game = gameOn(['ABA', `B${symbol}B`, 'ABA'], new SeededRandom(11), {
      superTiles: { radius: 1, rules: [] },
    });

    const result = accepted(tap(game, 1, 1));

    const burn = burnAt(result, 0);
    expect(burn).toMatchObject({ pattern: kind, origin: at(1, 1), reward: null });
    expect(burn.tiles).toHaveLength(burnedTiles);
    expect(result.state).toMatchObject({ score: burnedTiles * 2, movesLeft: 9 });
  });

  it('burns the whole row and nothing else with a row tile', () => {
    const game = gameOn(['ABA', 'B-B', 'ABA'], new ScriptedRandom([0, 1, 2]));

    tap(game, 1, 1);

    expect(render(game.board)).toEqual(['ABC', 'ABA', 'ABA']);
  });

  it('plays a chain reaction as one move with a burn step per blast', () => {
    const game = gameOn(['ABA', '-A|', 'BAB'], new SeededRandom(3));

    const result = accepted(tap(game, 0, 1));

    expect(stepTypes(result).slice(0, 3)).toEqual(['burn', 'burn', 'settle']);
    expect(result.steps[0]).toMatchObject({ pattern: 'row', origin: at(0, 1), points: 6 });
    expect(result.steps[1]).toMatchObject({ pattern: 'column', origin: at(2, 1), points: 4 });
    expect(result.state).toMatchObject({ score: 10, movesLeft: 9 });
  });
});

describe('the bomb booster', () => {
  const DEAD_BOARD = ['ABAB', 'BABA', 'ABAB', 'BABA'];
  const boosters = { bomb: { charges: 2, radius: 1 }, teleport: { charges: 0 } };

  it('burns the tiles around the chosen cell for a charge, not for a move', () => {
    const game = gameOn(DEAD_BOARD, new SeededRandom(2), { boosters });

    const result = accepted(game.dispatch({ type: 'bomb', cell: at(0, 0) }));

    const burn = burnAt(result, 0);
    expect(burn).toMatchObject({ pattern: 'radius', origin: at(0, 0), points: 8 });
    expect(burn.tiles).toHaveLength(4);
    expect(result.state).toMatchObject({ movesLeft: 10, score: 8 });
    expect(result.state.boosters.bomb).toBe(1);
  });

  it('sets off the super tiles it catches', () => {
    const game = gameOn(['A|A', 'BAB', 'ABA'], new SeededRandom(2), { boosters });

    const result = accepted(game.dispatch({ type: 'bomb', cell: at(0, 0) }));

    expect(stepTypes(result).slice(0, 3)).toEqual(['burn', 'burn', 'settle']);
    expect(result.steps[1]).toMatchObject({ pattern: 'column', origin: at(1, 0) });
  });

  it('is refused without charges or outside the board', () => {
    const empty = gameOn(DEAD_BOARD, new SeededRandom(2), {
      boosters: { bomb: { charges: 0, radius: 1 }, teleport: { charges: 0 } },
    });
    const armed = gameOn(DEAD_BOARD, new SeededRandom(2), { boosters });

    expect(empty.dispatch({ type: 'bomb', cell: at(0, 0) })).toEqual({
      accepted: false,
      reason: 'noCharges',
    });
    expect(armed.dispatch({ type: 'bomb', cell: at(9, 9) })).toEqual({
      accepted: false,
      reason: 'outOfBounds',
    });
    expect(armed.snapshot().boosters.bomb).toBe(2);
  });
});

describe('the teleport booster', () => {
  const BOARD = ['AAB', 'BCD'];
  const boosters = { bomb: { charges: 0, radius: 1 }, teleport: { charges: 2 } };

  function teleport(game: Game, from: [number, number], to: [number, number]): TurnResult {
    return game.dispatch({ type: 'teleport', from: at(...from), to: at(...to) });
  }

  it('swaps two tiles for a charge, not for a move', () => {
    const game = gameOn(BOARD, new ScriptedRandom([]), { boosters });
    const first = game.board.get(at(2, 0));
    const second = game.board.get(at(2, 1));

    const result = accepted(teleport(game, [2, 0], [2, 1]));

    expect(render(game.board)).toEqual(['AAD', 'BCB']);
    expect(result.steps).toEqual([
      {
        type: 'swap',
        moves: [
          { id: first?.id, from: at(2, 0), to: at(2, 1) },
          { id: second?.id, from: at(2, 1), to: at(2, 0) },
        ],
      },
    ]);
    expect(result.state).toMatchObject({ movesLeft: 10, score: 0 });
    expect(result.state.boosters.teleport).toBe(1);
  });

  it('can move a super tile', () => {
    const game = gameOn(['A|', 'AB'], new ScriptedRandom([]), { boosters });

    accepted(teleport(game, [1, 0], [1, 1]));

    expect(render(game.board)).toEqual(['AB', 'A|']);
  });

  it.each([
    ['the same cell twice', [0, 0], [0, 0], 'sameCell'],
    ['two identical tiles', [0, 0], [1, 0], 'sameTiles'],
    ['a cell outside the board', [0, 0], [5, 5], 'outOfBounds'],
  ] as const)('is refused for %s and keeps the charge', (_case, from, to, reason) => {
    const game = gameOn(BOARD, new ScriptedRandom([]), { boosters });

    expect(teleport(game, [...from], [...to])).toEqual({ accepted: false, reason });
    expect(game.snapshot().boosters.teleport).toBe(2);
    expect(render(game.board)).toEqual(BOARD);
  });

  it('is refused without charges', () => {
    const game = gameOn(BOARD, new ScriptedRandom([]), {
      boosters: { bomb: { charges: 0, radius: 1 }, teleport: { charges: 0 } },
    });

    expect(teleport(game, [2, 0], [2, 1])).toEqual({ accepted: false, reason: 'noCharges' });
  });

  it('is followed by a shuffle if the swap destroys the last move', () => {
    const game = gameOn(['AAB', 'CDC'], new SeededRandom(4), { boosters });

    const result = accepted(teleport(game, [1, 0], [1, 1]));

    expect(stepTypes(result)).toEqual(['swap', 'shuffle']);
    expect(result.state).toMatchObject({ status: 'playing', shufflesLeft: 2 });
    expect(game.possibleMoves().length).toBeGreaterThan(0);
  });
});

describe('a board without moves', () => {
  it('is shuffled automatically, which uses up one of the shuffles', () => {
    const random = new ScriptedRandom([1, 0, 1, 2, 1]);
    const game = gameOn(['CC', 'AB'], random);

    const result = accepted(tap(game, 0, 0));

    expect(stepTypes(result)).toEqual(['burn', 'settle', 'shuffle']);
    expect(result.steps[2]).toMatchObject({ type: 'shuffle', shufflesLeft: 2 });
    expect(render(game.board)).toEqual(['BB', 'AA']);
    expect(result.state).toMatchObject({ status: 'playing', shufflesLeft: 2 });
    expect(random.isExhausted()).toBe(true);
  });

  it('loses the game once the shuffles are used up', () => {
    const game = gameOn(['CC', 'AB'], new ScriptedRandom([1, 0]), { maxShuffles: 0 });

    const result = accepted(tap(game, 0, 0));

    expect(stepTypes(result)).toEqual(['burn', 'settle']);
    expect(result.state).toMatchObject({ status: 'lost', lossReason: 'noMoves' });
  });

  it('loses the game at once when no arrangement of the tiles has a move', () => {
    // The refill brings the two colors still missing: four different tiles on a 2x2 board.
    // The shuffle then makes ten random attempts of three draws each before giving up.
    const refill = [3, 2];
    const shuffleAttempts = new Array<number>(30).fill(0);
    const game = gameOn(['CC', 'AB'], new ScriptedRandom(refill.concat(shuffleAttempts)));

    const result = accepted(tap(game, 0, 0));

    expect(stepTypes(result)).toEqual(['burn', 'settle', 'shuffle']);
    expect(result.state).toMatchObject({ status: 'lost', lossReason: 'noMoves', shufflesLeft: 2 });
  });

  it('counts the shuffles down across turns until none are left', () => {
    const game = gameOn(['CC', 'AB'], new ScriptedRandom([1, 0, 1, 2, 1]), { maxShuffles: 1 });

    const first = accepted(tap(game, 0, 0));
    expect(render(game.board)).toEqual(['BB', 'AA']);
    expect(first.state).toMatchObject({ status: 'playing', shufflesLeft: 0 });

    // Swapping one tile of each pair leaves a checkerboard: dead again, and no shuffle to spend.
    const second = accepted(game.dispatch({ type: 'teleport', from: at(0, 0), to: at(0, 1) }));

    expect(render(game.board)).toEqual(['AB', 'BA']);
    expect(stepTypes(second)).toEqual(['swap']);
    expect(second.state).toMatchObject({ status: 'lost', lossReason: 'noMoves' });
  });
});

describe('creating a game', () => {
  it('starts with a full random board that has at least one move', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const game = createGame(DEFAULT_GAME_CONFIG, new SeededRandom(seed));

      expect(game.board.snapshot().tiles.every((tile) => tile !== null)).toBe(true);
      expect(game.possibleMoves().length, `seed ${seed}`).toBeGreaterThan(0);
    }
  });

  it('starts with the counters from the config', () => {
    const game = createGame(DEFAULT_GAME_CONFIG, new SeededRandom(1));

    expect(game.snapshot()).toEqual({
      status: 'playing',
      lossReason: null,
      score: 0,
      targetScore: DEFAULT_GAME_CONFIG.targetScore,
      movesLeft: DEFAULT_GAME_CONFIG.moves,
      shufflesLeft: DEFAULT_GAME_CONFIG.maxShuffles,
      boosters: {
        bomb: DEFAULT_GAME_CONFIG.boosters.bomb.charges,
        teleport: DEFAULT_GAME_CONFIG.boosters.teleport.charges,
      },
    });
  });

  it('deals the same board for the same seed', () => {
    const first = createGame(DEFAULT_GAME_CONFIG, new SeededRandom(77));
    const second = createGame(DEFAULT_GAME_CONFIG, new SeededRandom(77));

    expect(render(first.board)).toEqual(render(second.board));
  });

  it('refuses an invalid config', () => {
    expect(() => createGame({ ...DEFAULT_GAME_CONFIG, cols: 0 }, new SeededRandom(1))).toThrow(
      /Invalid game config/,
    );
  });

  it('refuses a layout that does not match the board size or the palette', () => {
    expect(() => gameOn(['AB', 'BA'], new SeededRandom(1), { cols: 3 })).toThrow(RangeError);
    expect(() => gameOn(['AB', 'BA'], new SeededRandom(1), { rows: 3 })).toThrow(RangeError);
    expect(() => gameOn(['AB', 'BE'], new SeededRandom(1))).toThrow(RangeError);
  });

  it('reports a config that cannot produce a single move', () => {
    // Two cells and a "random" that never deals the same color twice in a row.
    const twoCells: GameConfig = { ...DEFAULT_GAME_CONFIG, cols: 1, rows: 2 };
    let calls = 0;
    const alternating: IRandom = { nextInt: () => calls++ % 2 };

    expect(() => createGame(twoCells, alternating)).toThrow(/Could not generate/);
  });
});

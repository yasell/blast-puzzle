import { describe, expect, it } from 'vitest';
import { DEFAULT_GAME_CONFIG, GameConfig } from '../../assets/scripts/core/GameConfig';
import { GameState } from '../../assets/scripts/core/GameState';
import { boardOf } from '../helpers/AsciiBoard';

function stateWith(overrides: Partial<GameConfig> = {}): GameState {
  const config: GameConfig = {
    ...DEFAULT_GAME_CONFIG,
    moves: 2,
    targetScore: 10,
    maxShuffles: 1,
    boosters: { bomb: { charges: 1, radius: 1 }, teleport: { charges: 0 } },
    ...overrides,
  };
  return new GameState(boardOf(['AB', 'BA']), config);
}

describe('GameState', () => {
  it('counts moves, shuffles and booster charges down', () => {
    const state = stateWith();

    state.spendMove();
    state.spendBooster('bomb');

    expect(state.spendShuffle()).toBe(0);
    expect(state.snapshot()).toMatchObject({ movesLeft: 1, shufflesLeft: 0 });
    expect(state.snapshot().boosters).toEqual({ bomb: 0, teleport: 0 });
    expect(state.hasBooster('bomb')).toBe(false);
    expect(state.hasShufflesLeft()).toBe(false);
    expect(state.hasMovesLeft()).toBe(true);
  });

  it('refuses to spend what is not there, so a counter can never go negative', () => {
    const state = stateWith({ moves: 1 });
    state.spendMove();
    state.spendShuffle();

    expect(() => state.spendMove()).toThrow(/no moves/);
    expect(() => state.spendShuffle()).toThrow(/no shuffles/);
    expect(() => state.spendBooster('teleport')).toThrow(/no teleport charges/);
  });

  it('knows when the target is reached', () => {
    const state = stateWith();

    state.addScore(9);
    expect(state.hasReachedTarget()).toBe(false);

    state.addScore(1);
    expect(state.hasReachedTarget()).toBe(true);
  });

  it('remembers how the game ended', () => {
    const won = stateWith();
    const lost = stateWith();

    won.win();
    lost.lose('noMoves');

    expect(won.snapshot()).toMatchObject({ status: 'won', lossReason: null });
    expect(lost.snapshot()).toMatchObject({ status: 'lost', lossReason: 'noMoves' });
    expect(won.isPlaying() || lost.isPlaying()).toBe(false);
  });

  it('hands out snapshots that later changes do not touch', () => {
    const state = stateWith();
    const before = state.snapshot();

    state.addScore(5);
    state.spendBooster('bomb');

    expect(before).toMatchObject({ score: 0, boosters: { bomb: 1, teleport: 0 } });
  });
});

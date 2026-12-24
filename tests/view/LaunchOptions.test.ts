import { describe, expect, it } from 'vitest';
import { DEFAULT_GAME_CONFIG } from '../../assets/scripts/core/GameConfig';
import { levelFromQuery, seedFromQuery } from '../../assets/scripts/view/LaunchOptions';

describe('the seed in the page address', () => {
  it('is read wherever it stands among the parameters', () => {
    expect(seedFromQuery('?seed=42')).toBe(42);
    expect(seedFromQuery('?cols=4&seed=7')).toBe(7);
    expect(seedFromQuery('?seed=7&cols=4')).toBe(7);
    expect(seedFromQuery('?seed=-3')).toBe(-3);
  });

  it('is absent when the address does not have one', () => {
    expect(seedFromQuery('')).toBeNull();
    expect(seedFromQuery('?cols=4')).toBeNull();
    expect(seedFromQuery('?myseed=5')).toBeNull();
  });

  it('is ignored when it is not a whole number the game can use', () => {
    expect(seedFromQuery('?seed=abc')).toBeNull();
    expect(seedFromQuery('?seed=1.5')).toBeNull();
    expect(seedFromQuery('?seed=')).toBeNull();
    expect(seedFromQuery('?seed=99999999999999999999')).toBeNull();
  });
});

describe('the level in the page address', () => {
  const LIMITS = { maxColors: 5, maxSide: 20 };
  const level = (query: string): unknown => levelFromQuery(query, DEFAULT_GAME_CONFIG, LIMITS);

  it('is the default level when the address says nothing about it', () => {
    expect(level('')).toEqual(DEFAULT_GAME_CONFIG);
    expect(level('?seed=42')).toEqual(DEFAULT_GAME_CONFIG);
  });

  it('changes only the numbers the address names', () => {
    expect(level('?cols=4&rows=5&colors=3')).toEqual({
      ...DEFAULT_GAME_CONFIG,
      cols: 4,
      rows: 5,
      colors: 3,
    });
    expect(level('?moves=5&target=100&shuffles=0')).toEqual({
      ...DEFAULT_GAME_CONFIG,
      moves: 5,
      targetScore: 100,
      maxShuffles: 0,
    });
  });

  it('never changes the default level itself', () => {
    level('?cols=4');

    expect(DEFAULT_GAME_CONFIG.cols).toBe(9);
  });

  it('is ignored as a whole when the rules cannot play it', () => {
    expect(level('?cols=0&moves=5')).toBe(DEFAULT_GAME_CONFIG);
    expect(level('?moves=-1')).toBe(DEFAULT_GAME_CONFIG);
    expect(level('?cols=1&rows=1')).toBe(DEFAULT_GAME_CONFIG);
  });

  it('is ignored as a whole when the screen cannot draw it', () => {
    expect(level('?colors=6')).toBe(DEFAULT_GAME_CONFIG);
    expect(level('?cols=21')).toBe(DEFAULT_GAME_CONFIG);
    expect(level('?rows=500')).toBe(DEFAULT_GAME_CONFIG);
  });

  it('skips numbers it cannot read and keeps the rest', () => {
    expect(level('?cols=abc&rows=5')).toEqual({ ...DEFAULT_GAME_CONFIG, rows: 5 });
  });
});

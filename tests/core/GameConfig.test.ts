import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GAME_CONFIG,
  GameConfig,
  assertValidGameConfig,
  validateGameConfig,
} from '../../assets/scripts/core/GameConfig';

function configWith(overrides: Partial<GameConfig>): GameConfig {
  return { ...DEFAULT_GAME_CONFIG, ...overrides };
}

describe('game config validation', () => {
  it('accepts the default config', () => {
    expect(validateGameConfig(DEFAULT_GAME_CONFIG)).toEqual([]);
    expect(() => assertValidGameConfig(DEFAULT_GAME_CONFIG)).not.toThrow();
  });

  it.each([
    ['cols', configWith({ cols: 0 })],
    ['rows', configWith({ rows: 2.5 })],
    ['colors', configWith({ colors: 0 })],
    ['minGroupSize', configWith({ minGroupSize: 0 })],
    ['moves', configWith({ moves: 0 })],
    ['targetScore', configWith({ targetScore: -5 })],
    ['maxShuffles', configWith({ maxShuffles: -1 })],
    ['score.groupMultiplier', configWith({ score: { groupMultiplier: 0, blastTilePoints: 1 } })],
    [
      'boosters.bomb.radius',
      configWith({ boosters: { bomb: { charges: 1, radius: -1 }, teleport: { charges: 1 } } }),
    ],
    [
      'boosters.teleport.charges',
      configWith({ boosters: { bomb: { charges: 1, radius: 1 }, teleport: { charges: 0.5 } } }),
    ],
    ['superTiles.radius', configWith({ superTiles: { radius: -2, rules: [] } })],
  ])('reports a bad %s', (field, config) => {
    const problems = validateGameConfig(config);

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(field);
  });

  it('reports a board too small to hold a single group', () => {
    const problems = validateGameConfig(configWith({ cols: 1, rows: 1, minGroupSize: 2 }));

    expect(problems.join(' ')).toContain('too small');
  });

  it('reports super tile rules that can never apply or name unknown kinds', () => {
    const problems = validateGameConfig(
      configWith({
        minGroupSize: 3,
        superTiles: {
          radius: 1,
          rules: [
            { minGroupSize: 2, kinds: ['row'] },
            { minGroupSize: 6, kinds: [] },
            { minGroupSize: 7, kinds: ['laser' as never] },
            { minGroupSize: 8, kinds: 'row' as never },
          ],
        },
      }),
    );

    expect(problems).toHaveLength(4);
    expect(problems[0]).toContain('rules[0].minGroupSize');
    expect(problems[1]).toContain('rules[1].kinds');
    expect(problems[2]).toContain('laser');
    expect(problems[3]).toContain('rules[3].kinds');
  });

  it('survives a config with whole sections missing, as broken JSON would be', () => {
    const broken = { cols: 9, rows: 10 } as unknown as GameConfig;

    const problems = validateGameConfig(broken);

    expect(problems.join(' ')).toContain('score is missing');
    expect(problems.join(' ')).toContain('boosters.bomb is missing');
    expect(problems.join(' ')).toContain('superTiles.rules is missing');
    expect(validateGameConfig(null as unknown as GameConfig)).toEqual([
      'the config must be an object',
    ]);
  });

  it('lists every problem in the thrown error', () => {
    expect(() => assertValidGameConfig(configWith({ cols: 0, moves: 0 }))).toThrow(
      /cols.*moves|moves.*cols/,
    );
  });
});

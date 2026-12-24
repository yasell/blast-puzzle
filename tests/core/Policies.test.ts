import { describe, expect, it } from 'vitest';
import { TileFactory } from '../../assets/scripts/core/board/TileFactory';
import { DEFAULT_GAME_CONFIG, SuperTileRule } from '../../assets/scripts/core/GameConfig';
import { QuadraticScorePolicy } from '../../assets/scripts/core/policies/QuadraticScorePolicy';
import { SuperTilePolicy } from '../../assets/scripts/core/policies/SuperTilePolicy';
import { ScriptedRandom } from '../helpers/ScriptedRandom';

describe('QuadraticScorePolicy', () => {
  const policy = new QuadraticScorePolicy({ groupMultiplier: 2, blastTilePoints: 3 });

  it('pays a color group for its size squared', () => {
    expect(policy.pointsFor(2, 'group')).toBe(8);
    expect(policy.pointsFor(5, 'group')).toBe(50);
  });

  it('pays a blast a flat rate per tile', () => {
    expect(policy.pointsFor(9, 'radius')).toBe(27);
    expect(policy.pointsFor(9, 'row')).toBe(27);
  });

  it('makes one large group worth more than the same tiles burned in pairs', () => {
    expect(policy.pointsFor(6, 'group')).toBeGreaterThan(3 * policy.pointsFor(2, 'group'));
  });
});

describe('SuperTilePolicy', () => {
  const rules = DEFAULT_GAME_CONFIG.superTiles.rules;

  function policy(
    random: ScriptedRandom,
    ownRules: ReadonlyArray<SuperTileRule> = rules,
  ): SuperTilePolicy {
    return new SuperTilePolicy(ownRules, random, new TileFactory(5, random));
  }

  it('gives nothing for a group below the smallest threshold', () => {
    const random = new ScriptedRandom([]);

    expect(policy(random).rewardFor(4)).toBeNull();
  });

  it('applies the rule with the largest threshold the group reaches', () => {
    const rewards = policy(new ScriptedRandom([0, 0, 0, 0]));

    expect(rewards.rewardFor(7)?.kind).toBe('radius');
    expect(rewards.rewardFor(8)?.kind).toBe('radius');
    expect(rewards.rewardFor(9)?.kind).toBe('board');
    expect(rewards.rewardFor(40)?.kind).toBe('board');
  });

  it('chooses between the kinds of one rule at random', () => {
    const rewards = policy(new ScriptedRandom([0, 1]));

    expect(rewards.rewardFor(5)?.kind).toBe('row');
    expect(rewards.rewardFor(5)?.kind).toBe('column');
  });

  it('does not care in which order the rules are written', () => {
    const rewards = policy(new ScriptedRandom([0]), rules.slice().reverse());

    expect(rewards.rewardFor(9)?.kind).toBe('board');
  });

  it('gives every reward an identity of its own', () => {
    const rewards = policy(new ScriptedRandom([0, 0]));

    expect(rewards.rewardFor(9)?.id).not.toBe(rewards.rewardFor(9)?.id);
  });

  it('awards nothing when there are no rules', () => {
    expect(policy(new ScriptedRandom([]), []).rewardFor(50)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import {
  burnDelay,
  burnDistance,
  burnReach,
  burnSpreadTime,
} from '../../assets/scripts/view/BurnChoreography';
import { at } from '../helpers/Cells';

const ORIGIN = at(4, 5);

describe('how far a burn has to travel', () => {
  it('starts in the cell it began in', () => {
    for (const pattern of ['group', 'row', 'column', 'radius', 'board'] as const) {
      expect(burnDistance(pattern, ORIGIN, ORIGIN)).toBe(0);
    }
  });

  it('goes from tile to neighboring tile in a color group', () => {
    expect(burnDistance('group', ORIGIN, at(5, 5))).toBe(1);
    expect(burnDistance('group', ORIGIN, at(5, 6))).toBe(2);
    expect(burnDistance('group', ORIGIN, at(2, 4))).toBe(3);
  });

  it('flies along the line of a rocket', () => {
    expect(burnDistance('row', ORIGIN, at(0, 5))).toBe(4);
    expect(burnDistance('row', ORIGIN, at(8, 5))).toBe(4);
    expect(burnDistance('column', ORIGIN, at(4, 0))).toBe(5);
    expect(burnDistance('column', ORIGIN, at(4, 9))).toBe(4);
  });

  it('spreads in squares around the center of a blast, corners included', () => {
    expect(burnDistance('radius', ORIGIN, at(5, 6))).toBe(1);
    expect(burnDistance('radius', ORIGIN, at(6, 3))).toBe(2);
    expect(burnDistance('board', ORIGIN, at(0, 0))).toBe(5);
  });
});

describe('when a tile starts to disappear', () => {
  it('is at once for the tile the burn began with', () => {
    expect(burnDelay('group', ORIGIN, ORIGIN)).toBe(0);
  });

  it('is later the farther the tile is', () => {
    const near = burnDelay('radius', ORIGIN, at(5, 5));
    const far = burnDelay('radius', ORIGIN, at(6, 7));

    expect(near).toBeGreaterThan(0);
    expect(far).toBeCloseTo(2 * near);
  });
});

describe('the reach of a burn', () => {
  it('is the distance to its farthest tile', () => {
    expect(burnReach('row', at(1, 5), [at(0, 5), at(1, 5), at(8, 5)])).toBe(7);
    expect(burnReach('radius', ORIGIN, [at(3, 4), at(4, 5), at(5, 6)])).toBe(1);
  });

  it('is zero for a burn of the origin alone, or of nothing', () => {
    expect(burnReach('group', ORIGIN, [ORIGIN])).toBe(0);
    expect(burnReach('board', ORIGIN, [])).toBe(0);
  });

  it('takes the time its farthest tile has to wait', () => {
    const cells = [at(0, 5), at(8, 5)];
    const reach = burnReach('row', at(1, 5), cells);

    expect(burnSpreadTime('row', reach)).toBeCloseTo(burnDelay('row', at(1, 5), at(8, 5)));
  });
});

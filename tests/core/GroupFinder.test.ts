import { describe, expect, it } from 'vitest';
import { GroupFinder } from '../../assets/scripts/core/rules/GroupFinder';
import { boardOf } from '../helpers/AsciiBoard';
import { at, keys } from '../helpers/Cells';

const finder = new GroupFinder();

describe('GroupFinder', () => {
  it('collects the tiles of one color that touch by their sides', () => {
    const board = boardOf([
      'AAB', //
      'BAB',
      'AAB',
    ]);

    const group = finder.find(board, at(0, 0));

    expect(keys(group)).toEqual(keys([at(0, 0), at(1, 0), at(1, 1), at(1, 2), at(0, 2)]));
  });

  it('does not connect tiles that only touch by a corner', () => {
    const board = boardOf([
      'AB', //
      'BA',
    ]);

    expect(finder.find(board, at(0, 0))).toEqual([at(0, 0)]);
  });

  it('lists the tapped cell first and then the rest by distance from it', () => {
    const board = boardOf(['AAAA']);

    expect(finder.find(board, at(1, 0))).toEqual([at(1, 0), at(2, 0), at(0, 0), at(3, 0)]);
  });

  it('stops at the edges of the board', () => {
    const board = boardOf([
      'AA', //
      'AA',
    ]);

    expect(finder.find(board, at(1, 1))).toHaveLength(4);
  });

  it('treats super tiles as walls and never starts a group from one', () => {
    const board = boardOf(['A-A']);

    expect(finder.find(board, at(0, 0))).toEqual([at(0, 0)]);
    expect(finder.find(board, at(1, 0))).toEqual([]);
  });

  it('finds nothing in an empty cell', () => {
    const board = boardOf(['A.A']);

    expect(finder.find(board, at(1, 0))).toEqual([]);
  });
});

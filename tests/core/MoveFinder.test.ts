import { describe, expect, it } from 'vitest';
import { GroupFinder } from '../../assets/scripts/core/rules/GroupFinder';
import { MoveFinder } from '../../assets/scripts/core/rules/MoveFinder';
import { boardOf } from '../helpers/AsciiBoard';
import { at } from '../helpers/Cells';

function finder(minGroupSize = 2): MoveFinder {
  return new MoveFinder(new GroupFinder(), minGroupSize);
}

describe('MoveFinder', () => {
  it('sees no moves when no two neighbors share a color', () => {
    const board = boardOf([
      'ABA', //
      'BAB',
      'ABA',
    ]);

    expect(finder().hasMove(board)).toBe(false);
    expect(finder().listMoves(board)).toEqual([]);
  });

  it('lists every burnable group once, by its first cell in reading order', () => {
    const board = boardOf([
      'AAB', //
      'CAB',
      'CDD',
    ]);

    expect(finder().listMoves(board)).toEqual([
      { type: 'group', cell: at(0, 0), size: 3 },
      { type: 'group', cell: at(2, 0), size: 2 },
      { type: 'group', cell: at(0, 1), size: 2 },
      { type: 'group', cell: at(1, 2), size: 2 },
    ]);
  });

  it('ignores groups smaller than the minimum size', () => {
    const board = boardOf([
      'AAB', //
      'CAB',
      'CDD',
    ]);

    expect(finder(3).listMoves(board)).toEqual([{ type: 'group', cell: at(0, 0), size: 3 }]);
  });

  it('counts a super tile as a move even on an otherwise dead board', () => {
    const board = boardOf([
      'AB', //
      'B|',
    ]);

    expect(finder().hasMove(board)).toBe(true);
    expect(finder().listMoves(board)).toEqual([
      { type: 'super', cell: at(1, 1), tile: board.get(at(1, 1)) },
    ]);
  });
});

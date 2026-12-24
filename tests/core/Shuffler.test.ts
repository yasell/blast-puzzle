import { describe, expect, it } from 'vitest';
import { ReadonlyBoard } from '../../assets/scripts/core/board/Board';
import { sameCell } from '../../assets/scripts/core/board/Grid';
import { IRandom } from '../../assets/scripts/core/random/IRandom';
import { SeededRandom } from '../../assets/scripts/core/random/SeededRandom';
import { GroupFinder } from '../../assets/scripts/core/rules/GroupFinder';
import { MoveFinder } from '../../assets/scripts/core/rules/MoveFinder';
import { Shuffler } from '../../assets/scripts/core/rules/Shuffler';
import { boardOf, render } from '../helpers/AsciiBoard';
import { replaySteps } from '../helpers/ReplaySteps';
import { ScriptedRandom } from '../helpers/ScriptedRandom';

const DEAD_BOARD = ['ABAB', 'BABA', 'ABAB'];

function moveFinder(minGroupSize = 2): MoveFinder {
  return new MoveFinder(new GroupFinder(), minGroupSize);
}

function shuffler(random: IRandom, minGroupSize = 2): Shuffler {
  return new Shuffler(random, moveFinder(minGroupSize), minGroupSize);
}

/** Random values that make ten shuffles in a row leave `size` items exactly where they were. */
function tenUnluckyShuffles(size: number): ScriptedRandom {
  const values: number[] = [];
  for (let attempt = 0; attempt < 10; attempt++) {
    for (let last = size - 1; last > 0; last--) {
      values.push(last);
    }
  }
  return new ScriptedRandom(values);
}

function sortedIds(board: ReadonlyBoard): number[] {
  return board
    .snapshot()
    .tiles.map((tile) => tile?.id ?? -1)
    .sort((a, b) => a - b);
}

describe('Shuffler', () => {
  it('keeps every tile and only changes where they are', () => {
    const board = boardOf(DEAD_BOARD);
    const idsBefore = sortedIds(board);

    shuffler(new SeededRandom(7)).shuffle(board);

    expect(sortedIds(board)).toEqual(idsBefore);
    expect(render(board).join('').split('').sort().join('')).toBe('AAAAAABBBBBB');
  });

  it('describes the rearrangement as moves from the old cell to the new one', () => {
    const board = boardOf(DEAD_BOARD);
    const before = board.snapshot();

    const { moves } = shuffler(new SeededRandom(7)).shuffle(board);

    expect(replaySteps(before, [{ type: 'shuffle', moves, shufflesLeft: 0 }])).toEqual(
      board.snapshot().tiles,
    );
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.some((move) => sameCell(move.from, move.to))).toBe(false);
  });

  it('leaves a board with a move, whatever the seed', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const board = boardOf(DEAD_BOARD);

      const { playable } = shuffler(new SeededRandom(seed)).shuffle(board);

      expect(playable, `seed ${seed}`).toBe(true);
      expect(moveFinder().hasMove(board), `seed ${seed}`).toBe(true);
    }
  });

  it('lays a group out by hand when random attempts keep failing', () => {
    const board = boardOf(['AB', 'BA']);
    const unlucky = tenUnluckyShuffles(4);

    const { playable } = shuffler(unlucky).shuffle(board);

    expect(playable).toBe(true);
    expect(render(board)).toEqual(['BB', 'AA']);
    expect(unlucky.isExhausted()).toBe(true);
  });

  it('builds a group of the required size, not just a pair', () => {
    const board = boardOf(['ABA', 'BAB', 'CCD']);

    const { playable } = shuffler(tenUnluckyShuffles(9), 3).shuffle(board);

    expect(playable).toBe(true);
    expect(render(board)).toEqual(['AAA', 'BBB', 'CCD']);
  });

  it('shuffles the tiles of a board that has a gap, leaving the gap out of the moves', () => {
    const board = boardOf(['A.', 'BA']);
    const before = board.snapshot();

    const { moves, playable } = shuffler(new SeededRandom(2)).shuffle(board);

    expect(playable).toBe(true);
    expect(sortedIds(board)).toEqual(sortedIds(boardOf(['A.', 'BA'])));
    expect(replaySteps(before, [{ type: 'shuffle', moves, shufflesLeft: 0 }])).toEqual(
      board.snapshot().tiles,
    );
  });

  it('admits defeat when no arrangement of the tiles has a move', () => {
    const board = boardOf(['AB', 'CD']);

    expect(shuffler(new SeededRandom(1)).shuffle(board).playable).toBe(false);
  });
});

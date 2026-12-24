import { describe, expect, it } from 'vitest';
import { TileFactory } from '../../assets/scripts/core/board/TileFactory';
import { BoardSettler } from '../../assets/scripts/core/rules/BoardSettler';
import { Gravity } from '../../assets/scripts/core/rules/Gravity';
import { Refill } from '../../assets/scripts/core/rules/Refill';
import { boardOf, render } from '../helpers/AsciiBoard';
import { at } from '../helpers/Cells';
import { ScriptedRandom } from '../helpers/ScriptedRandom';

describe('Gravity', () => {
  it('drops tiles into the gaps below them, keeping their order in the column', () => {
    const board = boardOf([
      'A.B', //
      'B..',
      '.CA',
      'C..',
    ]);

    new Gravity().apply(board);

    expect(render(board)).toEqual([
      '...', //
      'A..',
      'B.B',
      'CCA',
    ]);
  });

  it('reports only the tiles that moved, with where they came from', () => {
    const board = boardOf([
      'A.', //
      '.B',
      'C.',
    ]);
    const a = board.get(at(0, 0));
    const b = board.get(at(1, 1));

    const moves = new Gravity().apply(board);

    expect(moves).toEqual([
      { id: a?.id, from: at(0, 0), to: at(0, 1) },
      { id: b?.id, from: at(1, 1), to: at(1, 2) },
    ]);
  });

  it('leaves a settled board alone', () => {
    const board = boardOf(['..', 'AB']);

    expect(new Gravity().apply(board)).toEqual([]);
    expect(render(board)).toEqual(['..', 'AB']);
  });
});

describe('Refill', () => {
  it('fills the gaps at the top of every column with new tiles', () => {
    const random = new ScriptedRandom([2, 1, 0]);
    const board = boardOf(['..', '.A', 'BA']);

    new Refill(new TileFactory(3, random)).apply(board);

    expect(render(board)).toEqual(['BA', 'CA', 'BA']);
    expect(random.isExhausted()).toBe(true);
  });

  it('starts the new tiles of a column stacked right above the board', () => {
    const board = boardOf(['..', '.A', 'BA']);

    const spawns = new Refill(new TileFactory(3, new ScriptedRandom([2, 1, 0]))).apply(board);

    expect(spawns.map((spawn) => ({ cell: spawn.cell, fromRow: spawn.fromRow }))).toEqual([
      { cell: at(0, 1), fromRow: -1 },
      { cell: at(0, 0), fromRow: -2 },
      { cell: at(1, 0), fromRow: -1 },
    ]);
  });

  it('has nothing to do on a full board', () => {
    const board = boardOf(['AB', 'BA']);

    expect(new Refill(new TileFactory(3, new ScriptedRandom([]))).apply(board)).toEqual([]);
  });
});

describe('BoardSettler', () => {
  it('reports falling and new tiles as one step', () => {
    const board = boardOf(['A.', '.B']);
    const settler = new BoardSettler(
      new Gravity(),
      new Refill(new TileFactory(3, new ScriptedRandom([2, 2]))),
    );

    const step = settler.settle(board);

    expect(render(board)).toEqual(['CC', 'AB']);
    expect(step).toMatchObject({ type: 'settle' });
    expect(step?.moves).toHaveLength(1);
    expect(step?.spawns).toHaveLength(2);
  });

  it('reports nothing when the board is already settled', () => {
    const settler = new BoardSettler(
      new Gravity(),
      new Refill(new TileFactory(3, new ScriptedRandom([]))),
    );

    expect(settler.settle(boardOf(['AB', 'BA']))).toBeNull();
  });
});

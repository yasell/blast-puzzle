import { describe, expect, it } from 'vitest';
import { Burner } from '../../assets/scripts/core/actions/Burner';
import { TapHandler } from '../../assets/scripts/core/actions/TapHandler';
import { TeleportHandler } from '../../assets/scripts/core/actions/TeleportHandler';
import { sameKind } from '../../assets/scripts/core/board/Tile';
import { TileFactory } from '../../assets/scripts/core/board/TileFactory';
import { DEFAULT_GAME_CONFIG } from '../../assets/scripts/core/GameConfig';
import { GameState } from '../../assets/scripts/core/GameState';
import { QuadraticScorePolicy } from '../../assets/scripts/core/policies/QuadraticScorePolicy';
import { SuperTilePolicy } from '../../assets/scripts/core/policies/SuperTilePolicy';
import { BurnResolver } from '../../assets/scripts/core/rules/BurnResolver';
import { GroupFinder } from '../../assets/scripts/core/rules/GroupFinder';
import {
  ColumnShape,
  RadiusShape,
  RowShape,
  WholeBoardShape,
} from '../../assets/scripts/core/shapes/AreaShapes';
import { Turn } from '../../assets/scripts/core/Turn';
import { boardOf, render } from '../helpers/AsciiBoard';
import { at } from '../helpers/Cells';
import { ScriptedRandom } from '../helpers/ScriptedRandom';

/**
 * Between turns the board is always full, so a whole game never shows a handler an empty cell.
 * Handlers must still cope with one, because nothing in the types forbids it; these tests call
 * them directly on boards with holes.
 */
function turnOn(rows: string[]): Turn {
  return new Turn(new GameState(boardOf(rows), DEFAULT_GAME_CONFIG));
}

function tapHandler(): TapHandler {
  const random = new ScriptedRandom([]);
  const resolver = new BurnResolver({
    row: new RowShape(),
    column: new ColumnShape(),
    radius: new RadiusShape(1),
    board: new WholeBoardShape(),
  });
  return new TapHandler(
    new GroupFinder(),
    new Burner(resolver, new QuadraticScorePolicy(DEFAULT_GAME_CONFIG.score)),
    new SuperTilePolicy([], random, new TileFactory(5, random)),
    2,
  );
}

describe('action handlers on a board with holes', () => {
  it('refuse a tap on an empty cell and change nothing', () => {
    const turn = turnOn(['A.', 'AA']);

    expect(tapHandler().handle({ type: 'tap', cell: at(1, 0) }, turn)).toBe('emptyCell');
    expect(turn.steps).toEqual([]);
    expect(render(turn.board)).toEqual(['A.', 'AA']);
  });

  it('refuse to teleport a tile into or out of an empty cell', () => {
    const turn = turnOn(['A.', 'BA']);
    const handler = new TeleportHandler();

    expect(handler.handle({ type: 'teleport', from: at(0, 0), to: at(1, 0) }, turn)).toBe(
      'emptyCell',
    );
    expect(handler.handle({ type: 'teleport', from: at(1, 0), to: at(0, 1) }, turn)).toBe(
      'emptyCell',
    );
    expect(turn.state.snapshot().boosters.teleport).toBe(
      DEFAULT_GAME_CONFIG.boosters.teleport.charges,
    );
  });
});

describe('sameKind', () => {
  const tiles = new TileFactory(3, new ScriptedRandom([]));

  it('compares color tiles by color and super tiles by kind', () => {
    expect(sameKind(tiles.colorTile(1), tiles.colorTile(1))).toBe(true);
    expect(sameKind(tiles.colorTile(1), tiles.colorTile(2))).toBe(false);
    expect(sameKind(tiles.superTile('row'), tiles.superTile('row'))).toBe(true);
    expect(sameKind(tiles.superTile('row'), tiles.superTile('column'))).toBe(false);
  });

  it('never equates a color tile with a super tile', () => {
    expect(sameKind(tiles.colorTile(0), tiles.superTile('row'))).toBe(false);
    expect(sameKind(tiles.superTile('row'), tiles.colorTile(0))).toBe(false);
  });
});

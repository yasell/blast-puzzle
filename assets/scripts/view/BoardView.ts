import { CellTapListener, IBoardView } from '../app/IBoardView';
import { BoardSnapshot } from '../core/board/Board';
import { Cell, GridSize, cellOfIndex, sameCell } from '../core/board/Grid';
import { BurnPattern, Tile, TileId } from '../core/board/Tile';
import { TileMove } from '../core/board/TileChanges';
import { BurnStep, SettleStep, TurnStep } from '../core/TurnResult';
import { BoardLayout } from './BoardLayout';
import { burnDelay, burnReach, burnSpreadTime } from './BurnChoreography';
import { BurnEffects } from './BurnEffects';
import { Point } from './Geometry';
import { ScorePopups } from './ScorePopups';
import { TileView } from './TileView';

const { ccclass, property } = cc._decorator;

const FALL_START_TIME = 0.12;
const FALL_TIME_PER_ROW = 0.11;
const SWAP_TIME = 0.25;
const SHUFFLE_TIME = 0.4;
/** Added to the draw order of tiles that must not be covered, far above any row of the board. */
const TOP_LAYER_LIFT = 1000;
const GATHER_TIME = 0.24;
/** Shards of one burn are shared among its tiles, so a large burn does not flood the screen. */
const SHARDS_PER_BURN = 130;
const MIN_SHARDS_PER_TILE = 2;
const MAX_SHARDS_PER_TILE = 7;
const REWARD_SHARDS = 12;
/** Width of a rocket trail, as a share of a cell. */
const BEAM_THICKNESS = 0.6;
/** A shock wave keeps going for a moment after it has reached the last tile. */
const WAVE_EXTRA_TIME = 0.2;
const RADIUS_SHAKE = 7;
const BOARD_SHAKE = 14;
const SHAKE_STEPS = 6;
const SHAKE_STEP_TIME = 0.04;

/**
 * The board on screen: draws the tiles, plays the steps of a turn and reports taps as cells.
 *
 * The node of this component, less its padding, is the area the grid has to fit. The node carries
 * a mask, so tiles that drop in from above stay hidden until they cross its top edge.
 */
@ccclass
export class BoardView extends cc.Component implements IBoardView {
  @property({ type: cc.Prefab, tooltip: 'One tile; its root node carries a TileView' })
  private tilePrefab: cc.Prefab | null = null;

  @property({
    type: cc.Node,
    tooltip: 'Parent of the tile nodes; scaled as a whole to make the grid fit this node',
  })
  private tileLayer: cc.Node | null = null;

  @property({ tooltip: 'Side of a grid cell, in pixels of the tile art' })
  private cellSize = 100;

  @property({ tooltip: 'How far the tile art rises above its cell, in pixels of the art' })
  private tileLip = 12;

  @property({ tooltip: 'Space kept free between the edges of this node and the grid' })
  private padding = 0;

  @property({
    type: BurnEffects,
    tooltip: 'Draws bursts and blasts over the tiles; its node is scaled together with the tiles',
  })
  private effects: BurnEffects | null = null;

  @property({ type: ScorePopups, tooltip: 'Shows the points of a burn floating up from it' })
  private popups: ScorePopups | null = null;

  @property({ type: cc.Node, tooltip: 'Shaken by the large blasts; usually the whole field' })
  private shakeTarget: cc.Node | null = null;

  private readonly tiles = new Map<TileId, TileView>();
  private pool: cc.NodePool | null = null;
  private layout: BoardLayout | null = null;
  private grid: GridSize = { cols: 0, rows: 0 };
  private listener: CellTapListener | null = null;
  private shakeHome: cc.Vec2 | null = null;

  public show(board: BoardSnapshot): void {
    this.clear();
    this.grid = { cols: board.cols, rows: board.rows };
    const area = {
      width: this.node.width - 2 * this.padding,
      height: this.node.height - 2 * this.padding,
    };
    this.layout = new BoardLayout(this.grid, area, { cellSize: this.cellSize, lip: this.tileLip });
    this.layer().scale = this.layout.scale;
    if (this.effects !== null) {
      this.effects.node.scale = this.layout.scale;
    }
    board.tiles.forEach((tile, index) => {
      if (tile !== null) {
        this.addTile(tile, cellOfIndex(board, index));
      }
    });
  }

  public async play(step: TurnStep): Promise<void> {
    await this.playStep(step);
  }

  public refuse(cell: Cell): void {
    this.tiles.forEach((view) => {
      if (sameCell(view.cell, cell)) {
        view.shake();
      }
    });
  }

  public select(cell: Cell | null): void {
    this.tiles.forEach((view) => {
      const picked = cell !== null && sameCell(view.cell, cell);
      if (picked !== view.isPicked) {
        view.setPicked(picked);
        this.applyDrawOrder(view);
      }
    });
  }

  /** How many colors of tiles the tile prefab can draw. */
  public get colorCount(): number {
    const view = (this.prefab().data as cc.Node).getComponent(TileView);
    return view === null ? 0 : view.colorCount;
  }

  public onCellTap(listener: CellTapListener): void {
    this.listener = listener;
  }

  protected onEnable(): void {
    this.node.on(cc.Node.EventType.TOUCH_END, this.onTouchEnd, this);
  }

  protected onDisable(): void {
    this.node.off(cc.Node.EventType.TOUCH_END, this.onTouchEnd, this);
  }

  protected onDestroy(): void {
    if (this.pool !== null) {
      this.pool.clear();
    }
  }

  private playStep(step: TurnStep): Promise<unknown> {
    switch (step.type) {
      case 'burn':
        return this.playBurn(step);
      case 'settle':
        return this.playSettle(step);
      case 'swap':
        return this.playMoves(step.moves, SWAP_TIME);
      case 'shuffle':
        return this.playMoves(step.moves, SHUFFLE_TIME);
    }
  }

  private async playBurn(step: BurnStep): Promise<void> {
    const origin = this.boardLayout().positionOf(step.origin);
    if (this.popups !== null) {
      this.popups.show(step.points, this.layer().convertToWorldSpaceAR(cc.v2(origin.x, origin.y)));
    }
    if (step.reward !== null) {
      // The group is pressed into the tapped cell, and the reward comes out of it.
      await Promise.all(step.tiles.map((burned) => this.gatherTile(burned.tile.id, origin)));
      const reward = this.addTile(step.reward, step.origin);
      if (this.effects !== null) {
        this.effects.burst(origin, reward.burstColor, REWARD_SHARDS);
      }
      reward.appear(); // it goes on growing while the tiles fall, and may be falling itself
      return;
    }

    this.showBlast(step, origin);
    const shards = Math.max(
      MIN_SHARDS_PER_TILE,
      Math.min(MAX_SHARDS_PER_TILE, Math.round(SHARDS_PER_BURN / step.tiles.length)),
    );
    await Promise.all(
      step.tiles.map((burned) =>
        this.burnTile(burned.tile.id, burnDelay(step.pattern, step.origin, burned.cell), shards),
      ),
    );
  }

  /** What a burn shows besides its tiles disappearing: nothing for a group, a blast otherwise. */
  private showBlast(step: BurnStep, origin: Point): void {
    const effects = this.effects;
    if (effects === null) {
      return;
    }
    const cells = step.tiles.map((burned) => burned.cell);
    const reach = burnReach(step.pattern, step.origin, cells);
    const spreadTime = burnSpreadTime(step.pattern, reach);
    const length = (reach + 0.5) * this.cellSize;
    const thickness = this.cellSize * BEAM_THICKNESS;
    // A new burn pattern does not compile until it is given a look here.
    const blasts: Record<BurnPattern, () => void> = {
      group: () => undefined,
      row: () => effects.beam(origin, length, thickness, false, spreadTime),
      column: () => effects.beam(origin, length, thickness, true, spreadTime),
      radius: () => {
        effects.ring(origin, length, spreadTime + WAVE_EXTRA_TIME);
        this.shake(RADIUS_SHAKE);
      },
      board: () => {
        effects.flash();
        effects.ring(origin, length, spreadTime + WAVE_EXTRA_TIME);
        this.shake(BOARD_SHAKE);
      },
    };
    blasts[step.pattern]();
  }

  /**
   * Resolves when the tile bursts; what is left of it shrinks away while the next step plays. The
   * node returns to the pool only after that, because the pool stops everything that animates it.
   */
  private burnTile(id: TileId, delay: number, shards: number): Promise<void> {
    const view = this.takeTile(id);
    const position = this.boardLayout().positionOf(view.cell);
    const color = view.burstColor;
    return new Promise<void>((burst) => {
      const gone = view.burn(delay, () => {
        if (this.effects !== null) {
          this.effects.burst(position, color, shards);
        }
        burst();
      });
      void gone.then(() => this.tilePool().put(view.node));
    });
  }

  private async gatherTile(id: TileId, into: Point): Promise<void> {
    const view = this.takeTile(id);
    await view.gatherTo(into, GATHER_TIME);
    this.tilePool().put(view.node);
  }

  /** Takes the tile off the books: from now on it is only an animation. */
  private takeTile(id: TileId): TileView {
    const view = this.tileOf(id);
    this.tiles.delete(id);
    return view;
  }

  /** Jolts the field: a few quick moves that die out, ending exactly where it stood. */
  private shake(strength: number): void {
    const target = this.shakeTarget;
    if (target === null) {
      return;
    }
    if (this.shakeHome === null) {
      this.shakeHome = target.getPosition();
    }
    const home = this.shakeHome;
    cc.Tween.stopAllByTarget(target);
    let jolts = cc.tween(target);
    for (let i = 0; i < SHAKE_STEPS; i++) {
      const reach = strength * (1 - i / SHAKE_STEPS);
      jolts = jolts.to(SHAKE_STEP_TIME, {
        x: home.x + (Math.random() * 2 - 1) * reach,
        y: home.y + (Math.random() * 2 - 1) * reach,
      });
    }
    jolts.to(SHAKE_STEP_TIME, { x: home.x, y: home.y }).start();
  }

  /** Tiles fall into the gaps and new ones drop in from above the board, all at once. */
  private playSettle(step: SettleStep): Promise<unknown> {
    const falls = step.moves.map((move) =>
      this.dropTile(this.tileOf(move.id), move.to, move.to.row - move.from.row),
    );
    const arrivals = step.spawns.map((spawn) => {
      const start: Cell = { col: spawn.cell.col, row: spawn.fromRow };
      return this.dropTile(
        this.addTile(spawn.tile, start),
        spawn.cell,
        spawn.cell.row - spawn.fromRow,
      );
    });
    return Promise.all(falls.concat(arrivals));
  }

  private dropTile(view: TileView, to: Cell, rowsToFall: number): Promise<void> {
    const duration = FALL_START_TIME + FALL_TIME_PER_ROW * Math.sqrt(rowsToFall);
    const falling = view.fallTo(to, this.boardLayout().positionOf(to), duration);
    this.applyDrawOrder(view);
    return falling;
  }

  private playMoves(moves: ReadonlyArray<TileMove>, duration: number): Promise<unknown> {
    return Promise.all(
      moves.map((move) => {
        const view = this.tileOf(move.id);
        const moving = view.moveTo(move.to, this.boardLayout().positionOf(move.to), duration);
        this.applyDrawOrder(view);
        return moving;
      }),
    );
  }

  private addTile(tile: Tile, cell: Cell): TileView {
    const node = this.tilePool().get() ?? cc.instantiate(this.prefab());
    const view = node.getComponent(TileView);
    if (view === null) {
      throw new Error('BoardView: the tile prefab has no TileView on its root node');
    }
    view.show(tile, cell, this.boardLayout().positionOf(cell));
    node.parent = this.layer();
    this.applyDrawOrder(view);
    this.tiles.set(tile.id, view);
    return view;
  }

  /**
   * Cubes stand on each other: a tile hides the top face of the tile below it, so upper rows
   * are drawn over lower ones. Super tiles are objects rather than cubes and their art sticks
   * out of the cell, so they go on top of everything; so does a tile the player has picked.
   */
  private applyDrawOrder(view: TileView): void {
    const rowsFromBottom = this.grid.rows - view.cell.row;
    const onTop = view.tile.type === 'super' || view.isPicked;
    view.node.zIndex = rowsFromBottom + (onTop ? TOP_LAYER_LIFT : 0);
  }

  private clear(): void {
    const pool = this.tilePool();
    this.tiles.forEach((view) => pool.put(view.node));
    this.tiles.clear();
  }

  private onTouchEnd(event: cc.Event.EventTouch): void {
    const released = this.cellUnder(event.getLocation());
    const pressed = this.cellUnder(event.getStartLocation());
    if (released !== null && pressed !== null && sameCell(released, pressed)) {
      this.listener?.(released);
    }
  }

  private cellUnder(screenPoint: cc.Vec2): Cell | null {
    if (this.layout === null) {
      return null;
    }
    return this.layout.cellAt(this.layer().convertToNodeSpaceAR(screenPoint));
  }

  private tileOf(id: TileId): TileView {
    const view = this.tiles.get(id);
    if (view === undefined) {
      throw new Error(`BoardView: a step refers to tile ${id}, which is not on the board`);
    }
    return view;
  }

  private tilePool(): cc.NodePool {
    if (this.pool === null) {
      this.pool = new cc.NodePool(TileView);
    }
    return this.pool;
  }

  private boardLayout(): BoardLayout {
    if (this.layout === null) {
      throw new Error('BoardView: nothing can be animated before a board is shown');
    }
    return this.layout;
  }

  private layer(): cc.Node {
    if (this.tileLayer === null) {
      throw new Error('BoardView: the tile layer is not set in the scene');
    }
    return this.tileLayer;
  }

  private prefab(): cc.Prefab {
    if (this.tilePrefab === null) {
      throw new Error('BoardView: the tile prefab is not set in the scene');
    }
    return this.tilePrefab;
  }
}

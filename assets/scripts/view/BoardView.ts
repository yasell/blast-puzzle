import { CellTapListener, IBoardView } from '../app/IBoardView';
import { BoardSnapshot } from '../core/board/Board';
import { Cell, sameCell } from '../core/board/Grid';
import { TurnStep } from '../core/TurnResult';
import { BoardLayout } from './BoardLayout';
import { BoardTiles } from './BoardTiles';
import { BurnEffects } from './BurnEffects';
import { NodeShaker } from './NodeShaker';
import { ScorePopups } from './ScorePopups';
import { StepPlayer } from './StepPlayer';
import { TileView } from './TileView';

const { ccclass, property } = cc._decorator;

/**
 * The board on screen: fits the grid into the frame, hands the tiles and the steps of a turn over
 * to its parts and reports taps as cells.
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

  private layout: BoardLayout | null = null;
  private tiles: BoardTiles | null = null;
  private player: StepPlayer | null = null;
  private listener: CellTapListener | null = null;

  public show(board: BoardSnapshot): void {
    const area = {
      width: this.node.width - 2 * this.padding,
      height: this.node.height - 2 * this.padding,
    };
    this.layout = new BoardLayout(board, area, { cellSize: this.cellSize, lip: this.tileLip });
    this.layer().scale = this.layout.scale;
    if (this.effects !== null) {
      this.effects.node.scale = this.layout.scale;
    }
    this.boardTiles().show(board, this.layout);
  }

  public async play(step: TurnStep): Promise<void> {
    await this.stepPlayer().play(step);
  }

  public refuse(cell: Cell): void {
    this.boardTiles().refuse(cell);
  }

  public select(cell: Cell | null): void {
    this.boardTiles().select(cell);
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
    if (this.tiles !== null) {
      this.tiles.dispose();
    }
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

  /**
   * The parts of the board are plain classes, so the scene knows nothing about them. They are made
   * when first needed and not together with the fields: the engine constructs the component before
   * it gives it the properties of the scene.
   */
  private boardTiles(): BoardTiles {
    if (this.tiles === null) {
      this.tiles = new BoardTiles(this.prefab(), this.layer());
    }
    return this.tiles;
  }

  private stepPlayer(): StepPlayer {
    if (this.player === null) {
      const shaker = this.shakeTarget === null ? null : new NodeShaker(this.shakeTarget);
      this.player = new StepPlayer(
        this.boardTiles(),
        this.cellSize,
        this.effects,
        this.popups,
        shaker,
      );
    }
    return this.player;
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

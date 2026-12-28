# Blast Puzzle

A prototype of a puzzle game with the Blast mechanic, built with Cocos Creator 2.4.x and TypeScript.

**[Play in the browser](https://yasell.github.io/blast-puzzle/)** · [![CI](https://github.com/yasell/blast-puzzle/actions/workflows/ci.yml/badge.svg)](https://github.com/yasell/blast-puzzle/actions/workflows/ci.yml)

The main task and all four extra ones are done. The game can be played from start to finish: the board, moves and score, both boosters, super tiles, reshuffling, a win, both kinds of loss and a new game. The screen is built from the mockup.

| Task                                                  | Rules (`core`)                                   | Screen (`view`)                                      |
| ----------------------------------------------------- | ------------------------------------------------ | ---------------------------------------------------- |
| Burning a group, falling, refilling                   | `TapHandler`, `GroupFinder`, `Gravity`, `Refill` | `BoardView`, `StepPlayer`, `TileView`, `BurnEffects` |
| Counting moves and score                              | `GameState`, `QuadraticScorePolicy`              | `HudView`, `ScorePopups`                             |
| Winning and losing                                    | `Game`, `GameState`                              | `ResultView`                                         |
| Extra: reshuffling the board, up to 3 times           | `MoveFinder`, `Shuffler`                         | `StepPlayer`, `Toast`                                |
| Extra: the bomb booster                               | `BombHandler`                                    | `BoostersView`, `BoosterButton`                      |
| Extra: the teleport booster                           | `TeleportHandler`                                | `BoostersView`, `BoardTiles`, `StepPlayer`           |
| Extra: super tiles (row, column, radius, whole board) | `SuperTilePolicy`, `AreaShapes`, `BurnResolver`  | `TileView`, `BurnEffects`                            |

## Quick start

You need Node.js 22 (22.13 or later) or 24: Vitest and ESLint require it. CI runs the checks on Node 22.

```bash
npm install
npm run check      # linter, formatting, types, Cocos compatibility, tests with coverage, tests on the ES5 build
npm run simulate   # balance: bots play thousands of games on the real rules
```

The Cocos editor is not needed for this: the rules and the game scenario are plain TypeScript.

To run the game itself you need Cocos Creator 2.4.x (the project was saved in 2.4.15). The repository folder is the project: open it in the editor, open the scene `assets/scenes/Game.fire` and press the preview button.

The browser build is made from the command line:

```bash
npm run build:web  # build web-mobile with the editor, the result goes to build/web-mobile
npm run serve      # serve the build at http://localhost:4173
npm run test:e2e   # play the build in browsers and compare the screen with the core
npm run deploy     # publish the build to GitHub Pages
```

The path to the editor is set in the `COCOS_CREATOR` environment variable; the script checks the usual install locations by itself. The editor window with this project has to stay closed during the build.

Only the editor can build the game, and CI does not have it. So the build is published by a developer: `npm run deploy` replaces the contents of the `gh-pages` branch with the fresh build from `build/web-mobile`. The code itself is checked on CI on every push.

The game and its level can be set in the address of the page:

| Parameter                     | What it does                                                                                                                                             |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `seed=42`                     | The same game every time the page is opened; the games after it use the seeds 43, 44 and so on. The seed of every game is printed to the browser console |
| `cols`, `rows`, `colors`      | The size of the board and the number of colors. `?cols=3&rows=3&colors=5` is a tight board that soon needs a reshuffle                                   |
| `moves`, `target`, `shuffles` | The number of moves, the score target and the number of reshuffles                                                                                       |

Example: [a 3 × 3 board with a reshuffle](https://yasell.github.io/blast-puzzle/?cols=3&rows=3&colors=5). If the address describes an impossible level, all of its level parameters are ignored.

## Architecture

Three layers, with dependencies pointing one way: `view → app → core`.

| Layer  | What is in it                                          | Depends on the engine |
| ------ | ------------------------------------------------------ | :-------------------: |
| `core` | The rules of the game: board, turn, score, boosters    |          no           |
| `app`  | The game scenario: what to do with a tap, when to wait |          no           |
| `view` | Cocos components: sprites, animations, input           |          yes          |

```mermaid
flowchart LR
  View["view<br/>Cocos components"] -- "tap, booster" --> App["app<br/>game scenario"]
  App -- "dispatch(action)" --> Core["core<br/>rules"]
  Core -- "TurnResult: steps" --> App
  App -- "steps to animate" --> View
```

### A turn is data

The model computes the whole turn at once and returns an ordered list of steps.
The view plays them one after another, and the input is blocked meanwhile. The next step starts as soon as it can be shown: the end of the previous animation plays on by itself.

```ts
const game = createGame(config, new SeededRandom(seed));

const result = game.dispatch({ type: 'tap', cell: { col: 3, row: 5 } });
if (result.accepted) {
  result.steps; // burn → settle → shuffle …
  result.state; // score, moves, booster charges, game status
}
```

| Step      | What happened                                                                     |
| --------- | --------------------------------------------------------------------------------- |
| `burn`    | A group or the area of a blast burned; a chain reaction is several steps in a row |
| `swap`    | Two tiles changed places                                                          |
| `settle`  | Tiles fell into the gaps, and new ones dropped in from above                      |
| `shuffle` | There were no moves on the board, so the tiles were reshuffled                    |

What this gives:

- **The model knows nothing about time and animations.** It can run in Node: in the tests and in the balance simulation.
- **A game can be reproduced.** All the randomness goes through `IRandom`, so the seed and the list of actions define a game completely.
- **The view cannot drift away from the model.** After every action in 160 random games an invariant test applies the steps to the board as it was before the turn and compares the result with the board of the model.

### The game scenario

`GamePresenter` runs the game: it receives taps, sends actions to the core and shows the result step by step. All it knows about the screen is four contracts: `IBoardView` (the board), `IHudView` (the counters and announcements), `IBoostersView` (the booster buttons) and `IResultView` (the end screen).
Cocos implements them with components, the tests with a fake screen that records what it was shown and in what order.

- **While a turn is being shown, input is ignored.** The model is already in the new position, but the screen still shows the old one, and acting on it would be wrong. Taps are not queued: a delayed one would burn something other than what the player saw under the finger. The input opens as soon as the last tile has landed, usually 0.4–0.8 s after the tap.
- **The score grows along with the animation.** The move and the booster charge are taken at once, the points are added at every burn step.
- **The model is the source of truth.** If showing a turn fails, the board is redrawn from the model, the counters are brought in line with it, and the game goes on.
- **`ActionComposer` turns taps into actions.** A plain tap is an action by itself, the bomb changes the meaning of the next tap, and the teleport needs two taps. If the game rejects an action, the booster stays in hand, so the player can try again.

### Map of the core

| Path                  | Contents                                                                   |
| --------------------- | -------------------------------------------------------------------------- |
| `core/board`          | `Board`, tiles, coordinates, the tile factory                              |
| `core/rules`          | Finding a group, gravity, refill, finding moves, reshuffling, chain blasts |
| `core/shapes`         | Area shapes: row, column, radius, whole board                              |
| `core/actions`        | The player's actions and their handlers: tap, bomb, teleport               |
| `core/policies`       | The score formula, the rules for awarding super tiles                      |
| `core/random`         | `IRandom` and a seeded generator                                           |
| `core/Game.ts`        | The facade: `dispatch(action)` and the turn pipeline                       |
| `core/GameFactory.ts` | The only place where the dependencies of the core are put together         |

### How to extend it

Start with a new kind in the types: almost everything that depends on it is written as a `Record` or a `switch` over the kinds, and the project does not compile while something is missing. The last column is what you have to remember yourself.

| What is added                                                   | The compiler will ask for                                                                                                                                                         | The compiler will not notice                                                   |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **Super tile:** a kind in `SUPER_TILE_KINDS`                    | A shape in `GameFactory`, a sprite frame in `TileView`, the speed and the distance of the wave in `BurnChoreography`, the look of the blast in `StepPlayer.showBlast`             | An award rule in `GameConfig.superTiles.rules`, a picture in the `Tile` prefab |
| **Booster:** an action in `GameAction`, a kind in `BoosterKind` | An `IActionHandler` in `GameFactory`, charges in `GameState` (the initial ones and in the snapshot) and in `GameConfig`, a branch in `ActionComposer`, a button in `BoostersView` | A check of the charges in `validateGameConfig`, a button in the scene          |
| **Score formula:** an implementation of `IScorePolicy`          | —                                                                                                                                                                                 | Plugging it into `GameFactory`                                                 |

The turn pipeline in `Game` does not change in any of these cases. In the tests the compiler finds what is missing as well: the symbol of the super tile in `AsciiBoard`, its shape and the booster charges in the configs.
If the picture in the prefab or the button in the scene is forgotten, the game reports it in the console. Without an award rule the new super tile simply never appears.

## The view in Cocos

```
Canvas            1080 × 1920; GameBootstrap puts the game together
├─ Main Camera
├─ Background     the background from the mockup; BackgroundCover spreads it over the whole window
├─ Hud            HudView: the ball with the moves, the panel with the score
├─ Field
│  ├─ Frame       the frame of the board, 9-slice
│  ├─ Board       BoardView and a mask
│  │  ├─ Tiles    BoardTiles puts the tiles here, made from the Tile prefab
│  │  └─ Effects  BurnEffects: shards, rocket trails, shock waves
│  └─ Popups      ScorePopups: points floating up over the board
├─ Boosters       BoostersView: the title and two BoosterButton buttons
├─ Toast          an announcement over the board
└─ Result         ResultView: the end screen, hidden until the game is over
```

| Component                       | Role                                                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `GameBootstrap`                 | The composition root of the scene: creates the game and the scenario. The only component that knows about all the layers |
| `BoardView`                     | The board: fits the grid into the frame, turns touches into cells and leaves the rest to its parts                       |
| `TileView`                      | One tile: how every kind of tile looks and how a tile moves. Lives in the `Tile` prefab                                  |
| `BurnEffects`                   | Everything visible in a burn except the tiles themselves: shards, rocket trails, shock waves, the flash                  |
| `ScorePopups`                   | The points of a burn, floating up over the board                                                                         |
| `HudView`                       | The counters of moves and score; the score runs up to a new value instead of jumping to it                               |
| `BoostersView`, `BoosterButton` | The booster buttons: charges, the "in hand" state, a refusal when there are no charges left                              |
| `ResultView`                    | The end screen: the outcome, the reason and a button for a new game. While it is open, it takes all the input            |
| `Toast`                         | A short announcement, for example about a reshuffle                                                                      |
| `BackgroundCover`               | Keeps the background over the whole screen in a window of any shape                                                      |

The parts of `BoardView` are plain classes, and the scene knows nothing about them: `BoardTiles` keeps the tiles on the board (nodes from a pool, draw order, picking and refusing), `StepPlayer` plays the steps of a turn, `NodeShaker` shakes the board in large blasts.

Everything that can be computed without the engine is moved out of the components into plain modules and covered by tests: `BoardLayout` (cell ↔ point, scaling the board to its area), `CoverFit` (placing the background), `LaunchOptions` (the seed and the level from the address), `Texts` (all the phrases of the interface), `BurnChoreography` (the moment when each tile burns).

### How the scene follows the mockup

| Question           | Solution                                                                                                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Panel positions    | The coordinates and sizes are taken from Figma and were checked by laying the build over the mockup: the frames, the ball and the panels match, the labels are within 1–2 px                     |
| Panels             | In Figma they are components with edges of a fixed size. The sprites are set up the same way: the header and the board frame at their natural scale, the booster panel compressed in height only |
| Board size         | 9 × 10. To fit ten rows inside the rounded frame, the tile layer is scaled down to 0.978; only two rows are drawn in the mockup                                                                  |
| Draw order         | A tile is a 100 × 112 cube, and the upper 12 px are its top face. An upper row is drawn over the lower one and hides its top face; super tiles and the picked tile are drawn over everything     |
| New tiles          | Fall in from behind the top edge: the area of the board is clipped by a mask                                                                                                                     |
| Another board size | The board is scaled down as a whole and centered in the frame; the graphics are never stretched beyond their original size                                                                       |
| Font               | Marvin draws capitals only, so the labels are typed in capitals and shifted by a few pixels: the glyphs of the substitute font stand where they do in the mockup                                 |
| Not in the mockup  | The end screen, the announcement of a reshuffle and the "booster in hand" state are put together from the same panels and the same font                                                          |

### Different screens

The scene is drawn for a portrait screen of 1080 × 1920 and is always visible as a whole. In a window of another shape the background shows around it: in a wide one it moves towards the center, on a tall phone it is enlarged.
On a phone in landscape a cell would shrink to 17 px (iPhone 13), too small to hit with a finger. So there the engine lays the game on its side, with the top to the right, and a cell takes 31 px. A tablet is not turned: on an iPad a cell takes about 40 px as it is.
The build was checked in a 16:9 window with a mouse and in phone emulation with touches, in both orientations.

### Animations

There is no physics engine: all the motion is tweens and simple formulas. The arc of a shard is made of three tweens, the shock wave is redrawn every frame by a formula.

| Event                              | What is seen                                                                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| A group burns                      | The burn spreads in a wave from the tapped tile; a tile flashes and shatters into shards of its own color                                  |
| A large group                      | The tiles are pulled into the tapped cell, and a super tile comes out of it                                                                |
| A rocket: row or column            | Two "heads" fly apart along the line and leave a trail of light; the tiles burn as the heads pass them                                     |
| The bomb and the radius super tile | A shock wave in the shape of a ring, the board jolts                                                                                       |
| The whole-board super tile         | A flash, a wave across the whole board, a stronger shake                                                                                   |
| Points                             | Float up over the place of the burn; the more of them, the larger the text                                                                 |
| The rest                           | Falling and landing, a wobble when a tap does nothing, the swap and the reshuffle, the pulse of the picked tile and of the booster in hand |

Shards and sparks come from a pool that is filled during loading, and the shader of the vector graphics is warmed up in advance: the first large blast causes no stutter. The shards and the light are in different layers, so a blast of the whole board takes about twenty draw calls.

## Rules and decisions

The task leaves open questions to the developer. All the values are in `GameConfig`.

| Question                        | Decision                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Board                           | 9 × 10, 5 colors, as in the mockup                                                                                                                                                                                                                                                                                                                     |
| Smallest group                  | 2 tiles                                                                                                                                                                                                                                                                                                                                                |
| Score                           | A group of n tiles is worth n² points; a tile burned by a blast is worth 2 points                                                                                                                                                                                                                                                                      |
| Target and moves                | 500 points in 30 moves, chosen by simulation                                                                                                                                                                                                                                                                                                           |
| What costs a move               | Only a tap. Boosters spend a charge, not a move                                                                                                                                                                                                                                                                                                        |
| Boosters                        | Bomb × 3, radius 1 (a 3 × 3 square); teleport × 5                                                                                                                                                                                                                                                                                                      |
| Teleporting identical tiles     | Rejected, the charge is not spent                                                                                                                                                                                                                                                                                                                      |
| Booster in hand                 | Pressing the button takes the booster, pressing it again puts it back; after use it is put back by itself                                                                                                                                                                                                                                              |
| Picking a tile for the teleport | The first tap picks a tile, a second tap on the same tile lets it go                                                                                                                                                                                                                                                                                   |
| Super tiles                     | From 5 tiles: a row or a column; from 7: a radius of 2; from 9: the whole board                                                                                                                                                                                                                                                                        |
| A super tile inside a blast     | Goes off next, in a chain; the same one no more than once                                                                                                                                                                                                                                                                                              |
| Radius                          | A square with a side of 2R + 1, diagonals included                                                                                                                                                                                                                                                                                                     |
| Reshuffles                      | 3 per game; a move is guaranteed if any arrangement of the tiles has one                                                                                                                                                                                                                                                                               |
| A dead end with bombs left      | A booster does not count as a possible move: the board is reshuffled, and after the third time the game is lost, even if there are bombs left. Otherwise the reshuffle from the task would never happen while the player has at least one bomb, and there are three at the start. Besides, the player would have to guess that only a booster can help |
| Order of the end-of-turn checks | Win → out of moves → no moves on the board                                                                                                                                                                                                                                                                                                             |
| Starting board                  | Random, always with at least one move                                                                                                                                                                                                                                                                                                                  |
| New game                        | A button on the end screen; the seed of the next game is one higher                                                                                                                                                                                                                                                                                    |

## Balance

`npm run simulate -- --games 3000 --moves 25,30,37`: two bots without boosters, 3000 games for each number of moves, a target of 500 points:

| Moves  | Careful bot | Careless bot |
| :----: | :---------: | :----------: |
|   25   |     63%     |     11%      |
| **30** |   **82%**   |   **22%**    |
|   37   |     96%     |     43%      |

The careful bot sets off super tiles at once, otherwise it takes the largest group. The careless one taps any group.
With 30 moves careful play usually wins, and the boosters remain a reserve for the player.

A dead end on a 9 × 10 board with five colors never came up in the simulation, so reshuffling is covered by tests on a tight board.

## Limitations of Cocos Creator 2.4 and how they are checked

| Limitation                                                                     | Check                                                                                        |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| The editor compiles scripts one at a time, to ES5, with its own old TypeScript | `check:cocos` compiles every script the same way; `test:es5` runs all the tests on that code |
| Script names must be unique across the whole project                           | `check:cocos`                                                                                |
| `core` and `app` do not touch the engine                                       | ESLint rules and `tsconfig.core.json` without the DOM and `creator.d.ts`                     |
| No `const enum`, namespaces or re-exports                                      | ESLint rules                                                                                 |
| The physics engine must not be used                                            | The physics and collider modules are excluded from the build in the project settings         |
| The engine creates a component while its script is still loading               | An ESLint rule: a class or a constant is declared above the place where it is used           |

The last row is about how the engine learns the default values of properties: it calls the constructor of a component once while the script file is still running. Everything the constructor needs has to be declared by then. In a build such an error is silent, in the editor it goes to the console.

Along with physics, the modules the game does not need are excluded from the build (Spine, DragonBones, TiledMap, WebView and others): the engine takes 0.9 MB of the build, the whole build is 1.7 MB.

Editors 2.4.0–2.4.3 come with TypeScript 3.9.2, and 2.4.4 and later with 4.1.3 (according to the release notes; in the installed 2.4.15 the version was checked). `check:cocos` uses the older of the two compilers, 3.9.2, so the code builds in any editor of the 2.4 line.

The file with the engine types, `creator.d.ts`, is taken from the 2.4.15 editor with one fix: a comma is missing in an overload of `load`, and because of that `tsc` does not run. If the editor overwrites the file, the fix has to be repeated.

## Tests

217 tests. Everything that works without the engine (the core, the game scenario, the arithmetic and the texts of the screen) has 100% line coverage.

- **The rules one by one.** The board in a test is drawn as text, so the position can be seen in the test itself:

  ```ts
  const board = boardOf([
    'ABA',
    '-A|', // a row rocket and a column rocket
    'BAB',
  ]);
  ```

- **Whole games** with the "randomness" set in advance: a win, both kinds of loss, a super tile as a reward, a chain reaction, boosters, reshuffling.
- **The game scenario** on a fake screen: the order in which a turn is shown, blocking the input, both boosters, the end of a game and a new one, recovery when showing a turn fails.
- **Invariants** in 160 random games: the board is always full, the ids are unique, the steps reproduce the board, a rejected action changes nothing, the same seed gives the same game.

### End-to-end test in the browser

The Cocos components are checked by a separate test: it plays the built game in Chromium with a mouse and in WebKit with touches, as on an iPhone. The core plays the same game with the same seed, and after every action the screen has to show the same board, moves and booster charges, and at the end the same score and the same outcome.
The next tap is sent as soon as the tiles have landed. If the input opens later, the tap is lost and the test fails.

```bash
npx playwright install chromium webkit  # once: the browsers for the test
npm run build:web                       # the test plays the latest build, so rebuild it after changes
npm run test:e2e
```

The scenarios: a win in 26 moves, both kinds of loss, a new game, a reshuffle (including one that did not help), the bomb and the teleport right after a move, a phone in landscape, an effect that fails in every turn. This test is not a part of `npm run check` and does not run on CI: without the editor there is nothing to build the game with.

## Graphics and font

The graphics are exported from the mockup without changes: the slices from the frame set aside for them, the background and the booster icons from the overall view. The file names match the names of the layers.
The background goes into the build as a JPEG: 47 KB instead of 720, with no visible difference. The compression is set in the settings of the texture, the PNG itself is untouched.

The page of the build is our own, not the default one of the editor: the editor puts the files from `build-templates/web-mobile` over its own. The loading screen is painted in the colors of the game background, and its picture and the tab icon are put together from the tiles of the mockup.

The font in the mockup is Marvin by Canada Type. It is a paid font, and its license forbids making the font file publicly available, so it cannot be in a public repository or in the build on GitHub Pages.
The interface of the game is in Russian, so its place is taken by the free font with Cyrillic letters that is closest to it in style: [Shantell Sans](https://github.com/arrowtype/shantell-sans) ExtraBold, version 1.011, under the SIL OFL 1.1 license. The file is in `assets/fonts` without changes, next to the text of the license.

## Project structure

```
assets/scripts/core   the rules of the game, pure TypeScript
assets/scripts/app    the game scenario, pure TypeScript
assets/scripts/view   Cocos components and the arithmetic of the screen
assets/scenes         the scene of the game
assets/prefabs        prefabs: tile, shard, spark, floating points
assets/textures       graphics from the mockup: tiles, interface panels, background
assets/fonts          the font of the interface and its license
settings              project and build settings of Cocos
build-templates       the page of the web build: title, loading screen, tab icon
creator.d.ts          engine types from the editor
tests                 tests and helpers
e2e                   the end-to-end test of the built game in the browser
tools                 balance simulation, Cocos compatibility checks, build and deploy
.github/workflows     code checks on CI
```

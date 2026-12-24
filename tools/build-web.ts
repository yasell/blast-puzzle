/**
 * Builds the browser version of the game with the Cocos Creator editor, without opening its
 * window:
 *
 *   npm run build:web
 *   npm run build:web -- --debug   readable code, engine checks and cc.log switched on
 *
 * A Cocos Creator 2.4 project can only be built by the editor itself, so the editor has to be
 * installed. Point COCOS_CREATOR at its executable if it is not in one of the usual places.
 * Close the editor window with this project first: two editors must not work on one project.
 */
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';

const PROJECT_DIR = path.resolve('.');
const OUTPUT_DIR = path.join(PROJECT_DIR, 'build', 'web-mobile');
const DEBUG = process.argv.includes('--debug');
/** Options of the build panel; the rest comes from settings/builder.json. */
const BUILD_OPTIONS = `platform=web-mobile;debug=${DEBUG}`;

const USUAL_PLACES = [
  '/Applications/CocosCreator-2.4.15/CocosCreator.app/Contents/MacOS/CocosCreator',
  '/Applications/Cocos/Creator/2.4.15/CocosCreator.app/Contents/MacOS/CocosCreator',
  '/Applications/CocosCreator.app/Contents/MacOS/CocosCreator',
  'C:\\ProgramData\\cocos\\editors\\Creator\\2.4.15\\CocosCreator.exe',
];

function findEditor(): string {
  const fromEnvironment = process.env.COCOS_CREATOR;
  if (fromEnvironment !== undefined && fromEnvironment !== '') {
    if (!fs.existsSync(fromEnvironment)) {
      throw new Error(`COCOS_CREATOR points to "${fromEnvironment}", which does not exist`);
    }
    return fromEnvironment;
  }
  const found = USUAL_PLACES.find((candidate) => fs.existsSync(candidate));
  if (found === undefined) {
    throw new Error(
      'Cocos Creator 2.4.x was not found. Set COCOS_CREATOR to the path of its executable, ' +
        'for example .../CocosCreator.app/Contents/MacOS/CocosCreator',
    );
  }
  return found;
}

function folderSize(dir: string): number {
  let bytes = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    bytes += entry.isDirectory() ? folderSize(fullPath) : fs.statSync(fullPath).size;
  }
  return bytes;
}

const editor = findEditor();
console.log(`Building ${DEBUG ? 'a debug' : 'a release'} version with ${editor}`);
const startedAt = Date.now();
// The editor exits with 0 even when it built nothing, so the result is judged by the output.
fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
const run = spawnSync(editor, ['--path', PROJECT_DIR, '--build', BUILD_OPTIONS], {
  stdio: 'inherit',
});
if (run.error !== undefined) {
  throw run.error;
}
if (run.status !== 0 || !fs.existsSync(path.join(OUTPUT_DIR, 'index.html'))) {
  console.error(`\nThe build failed: the editor exited with code ${run.status}`);
  process.exit(1);
}
const megabytes = (folderSize(OUTPUT_DIR) / (1024 * 1024)).toFixed(1);
const seconds = ((Date.now() - startedAt) / 1000).toFixed(0);
console.log(`\nBuilt ${path.relative('.', OUTPUT_DIR)}: ${megabytes} MB in ${seconds} s`);

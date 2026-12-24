/**
 * Writes the scripts out as the Cocos editor would compile them (ES5, file by file, old
 * compiler), so the test suite can run against the code that actually ships: see `test:es5`.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { SCRIPTS_DIR, listScripts, transpileLikeCocos } from './CocosScripts';

const OUT_DIR = path.resolve('.cache', 'es5');

fs.rmSync(OUT_DIR, { recursive: true, force: true });
const scripts = listScripts();
for (const script of scripts) {
  const { code, problems } = transpileLikeCocos(script, 'es2015');
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  const target = path.join(OUT_DIR, path.relative(SCRIPTS_DIR, script)).replace(/\.ts$/, '.js');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, code);
}
console.log(`Emitted ${scripts.length} scripts as ES5 to ${path.relative('.', OUT_DIR)}`);

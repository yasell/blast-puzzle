/**
 * Fails when a script breaks a constraint of the Cocos Creator 2.4 editor:
 *
 * 1. It must compile on its own, to ES5, with the editor's old TypeScript. Syntax that compiler
 *    cannot parse is reported here instead of in the editor.
 * 2. Its file name must be unique in the project, whatever folder it is in.
 */
import * as path from 'node:path';
import { LEGACY_TS_VERSION, listScripts, transpileLikeCocos } from './CocosScripts';

function duplicateNameProblems(files: string[]): string[] {
  const filesByName = new Map<string, string[]>();
  for (const file of files) {
    const name = path.basename(file, '.ts').toLowerCase();
    filesByName.set(name, [...(filesByName.get(name) ?? []), path.relative('.', file)]);
  }
  return [...filesByName.values()]
    .filter((sameName) => sameName.length > 1)
    .map((sameName) => `Script names must be unique in a Cocos project: ${sameName.join(', ')}`);
}

const scripts = listScripts();
const problems = [
  ...scripts.flatMap((script) => transpileLikeCocos(script, 'commonjs').problems),
  ...duplicateNameProblems(scripts),
];

if (problems.length > 0) {
  console.error(problems.join('\n'));
  console.error(`\nCocos compatibility: ${problems.length} problem(s)`);
  process.exit(1);
}
console.log(
  `Cocos compatibility: ${scripts.length} scripts compile on their own to ES5 ` +
    `with TypeScript ${LEGACY_TS_VERSION}; all script names are unique`,
);

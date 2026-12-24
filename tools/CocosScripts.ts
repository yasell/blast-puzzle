/**
 * How the Cocos Creator 2.4 editor treats scripts, reproduced without the editor.
 *
 * The editor compiles every script on its own, with no knowledge of the other files, into ES5,
 * using the TypeScript it ships: 3.9.2 in editors 2.4.0 to 2.4.3 and 4.1.3 from 2.4.4 on. Both are
 * much older than the compiler this project uses for tooling, so the oldest of the two is
 * installed separately (as `typescript-cocos`) and used here the same way. Code that passes
 * compiles in every 2.4.x editor.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as legacyTs from 'typescript-cocos';

export const SCRIPTS_DIR = path.resolve('assets', 'scripts');
export const LEGACY_TS_VERSION: string = legacyTs.version;

export interface TranspiledScript {
  readonly code: string;
  /** Syntax the old compiler could not handle, as "file:line:column: message". */
  readonly problems: string[];
}

export function listScripts(dir: string = SCRIPTS_DIR): string[] {
  const scripts: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      scripts.push(...listScripts(fullPath));
    } else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
      scripts.push(fullPath);
    }
  }
  return scripts.sort();
}

/**
 * Compiles one script the way the editor does. The editor emits CommonJS modules; ES modules
 * are offered too, so the output can be loaded by the test runner.
 */
export function transpileLikeCocos(file: string, modules: 'commonjs' | 'es2015'): TranspiledScript {
  const output = legacyTs.transpileModule(fs.readFileSync(file, 'utf8'), {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: {
      target: legacyTs.ScriptTarget.ES5,
      module: modules === 'commonjs' ? legacyTs.ModuleKind.CommonJS : legacyTs.ModuleKind.ES2015,
      experimentalDecorators: true,
    },
  });

  const problems = (output.diagnostics ?? []).map((diagnostic) => {
    const message = legacyTs.flattenDiagnosticMessageText(diagnostic.messageText, '\n');
    if (diagnostic.file === undefined || diagnostic.start === undefined) {
      return `${path.relative('.', file)}: ${message}`;
    }
    const at = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);
    return `${path.relative('.', file)}:${at.line + 1}:${at.character + 1}: ${message}`;
  });
  return { code: output.outputText, problems };
}

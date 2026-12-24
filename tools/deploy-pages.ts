/**
 * Publishes the built game on GitHub Pages:
 *
 *   npm run build:web && npm run deploy
 *   npm run deploy -- --dry-run          prepare the commit, show what it holds, send nothing
 *   npm run deploy -- --message "..."    another commit message
 *
 * The game can only be built by the Cocos Creator editor, which a CI runner does not have, so
 * the build is made on a developer's machine and its output is pushed to the `gh-pages` branch
 * of `origin`. The branch holds nothing but the latest build: every deploy replaces it with one
 * fresh commit, so the repository does not grow with every build.
 */
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const BUILD_DIR = path.resolve('build', 'web-mobile');
const PAGES_BRANCH = 'gh-pages';

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function optionValue(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function countFiles(dir: string): number {
  let count = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name !== '.git') {
      count += entry.isDirectory() ? countFiles(path.join(dir, entry.name)) : 1;
    }
  }
  return count;
}

if (!fs.existsSync(path.join(BUILD_DIR, 'index.html'))) {
  fail('There is no build to publish: run "npm run build:web" first');
}
// A debug build ships the engine unminified; it is for looking into problems, not for players.
if (fs.readdirSync(BUILD_DIR).some((name) => /^cocos2d-js\./.test(name))) {
  fail('build/web-mobile holds a debug build: run "npm run build:web" without --debug first');
}

const dryRun = process.argv.includes('--dry-run');
const sourceCommit = git('.', 'rev-parse', '--short', 'HEAD');
const hasUncommittedChanges = git('.', 'status', '--porcelain') !== '';
if (hasUncommittedChanges) {
  console.warn('Warning: the working tree has uncommitted changes the build may include');
}
const message = optionValue('--message') ?? `Deploy ${sourceCommit}`;

const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'blast-pages-'));
try {
  fs.cpSync(BUILD_DIR, stage, { recursive: true });
  // Tells GitHub Pages to serve the files as they are instead of running them through Jekyll.
  fs.writeFileSync(path.join(stage, '.nojekyll'), '');
  git(stage, 'init', '--quiet', `--initial-branch=${PAGES_BRANCH}`);
  git(stage, 'add', '--all');
  git(stage, 'commit', '--quiet', '--message', message);

  const summary = `${countFiles(stage)} files, commit "${message.split('\n')[0]}"`;
  if (dryRun) {
    console.log(`Dry run: ${summary} would replace the ${PAGES_BRANCH} branch of origin`);
  } else {
    const remote = git('.', 'remote', 'get-url', 'origin');
    git(stage, 'push', '--force', '--quiet', remote, `${PAGES_BRANCH}:${PAGES_BRANCH}`);
    console.log(`Published ${summary} to the ${PAGES_BRANCH} branch of ${remote}`);
  }
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}

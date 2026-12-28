import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  BrowserContextOptions,
  BrowserType,
  Page,
  Route,
  chromium,
  devices,
  webkit,
} from 'playwright';
import { Point } from '../assets/scripts/view/Geometry';

const BUILD_DIR = path.resolve('build', 'web-mobile');
/** No such server: every request of the page is answered from the build folder. */
const ORIGIN = 'http://blast-puzzle.test';

if (!fs.existsSync(path.join(BUILD_DIR, 'index.html'))) {
  throw new Error('There is no build to test: run "npm run build:web" first');
}

/** Where the game is played: a browser, a device and what a tap is on it. */
export interface Platform {
  readonly browser: BrowserType;
  readonly device: BrowserContextOptions;
  readonly tap: (page: Page, at: Point) => Promise<void>;
}

export const DESKTOP: Platform = {
  browser: chromium,
  device: {},
  tap: (page, at) => page.mouse.click(at.x, at.y),
};

export const PHONE: Platform = {
  browser: webkit,
  device: devices['iPhone 13'],
  tap: (page, at) => page.touchscreen.tap(at.x, at.y),
};

export const PHONE_SIDEWAYS: Platform = { ...PHONE, device: devices['iPhone 13 landscape'] };

/**
 * Opens the built game and hands its page over to the scenario. An uncaught error in the page
 * fails the scenario at once, whatever it is waiting for at that moment.
 *
 * @param query parameters of the address, the seed and the level: `?seed=42&moves=2`
 * @param ownError message of an error the scenario causes itself. It has to appear, and any other
 *   error still fails the scenario
 */
export async function openBuild(
  platform: Platform,
  query: string,
  scenario: (page: Page) => Promise<void>,
  ownError?: string,
): Promise<void> {
  const browser = await platform.browser.launch();
  try {
    const page = await browser.newPage(platform.device);
    await page.route('**/*', serveFromDisk);
    let ownErrors = 0;
    const pageError = new Promise<never>((_resolve, reject) => {
      page.on('pageerror', (error) => {
        if (error.message === ownError) {
          ownErrors++;
        } else {
          reject(error);
        }
      });
    });
    const play = async (): Promise<void> => {
      await page.goto(`${ORIGIN}/${query}`);
      await scenario(page);
    };
    await Promise.race([play(), pageError]);
    if (ownError !== undefined && ownErrors === 0) {
      throw new Error(`The scenario is wrong: the page has never failed with "${ownError}"`);
    }
  } finally {
    await browser.close();
  }
}

async function serveFromDisk(route: Route): Promise<void> {
  const requested = decodeURIComponent(new URL(route.request().url()).pathname);
  const file = path.join(BUILD_DIR, requested === '/' ? 'index.html' : requested);
  await route.fulfill(fs.existsSync(file) ? { path: file } : { status: 404 });
}

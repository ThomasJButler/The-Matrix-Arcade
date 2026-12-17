import { test, expect, type Browser } from '@playwright/test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GAMES, type GameUnderTest } from '../support/games';
import { openPortal, reachPlay } from '../support/reach-play';

interface Run {
  frameMs: number;
  bytes: number;
  endScene: string;
}

interface GameNumbers {
  frameMs: number;
  bytes: number;
  frameMsRuns: number[];
  bytesRuns: number[];
  endScenes: string[];
  lostRuns: string[];
}

interface Baseline {
  recorded: string;
  platform: string;
  arch: string;
  chromium: string;
  games: Record<string, GameNumbers>;
}

const baselinePath = fileURLToPath(new URL('./baseline.json', import.meta.url));
const writing = process.env.PERF_WRITE_BASELINE === '1' || !existsSync(baselinePath);
const baseline: Baseline | null = writing ? null : JSON.parse(readFileSync(baselinePath, 'utf8'));
const playMs = 5_000;
const runsPerGame = 3;

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

const round2 = (value: number): number => Math.round(value * 100) / 100;

// the portal prefetches every preview: the portal's bytes, not the game's
const isPreview = (url: string): boolean => GAMES.some((game) => url.endsWith(game.preview));

const measure = async (browser: Browser, game: GameUnderTest): Promise<Run> => {
  const { baseURL, viewport, deviceScaleFactor, userAgent } = test.info().project.use;
  const context = await browser.newContext({ baseURL, viewport, deviceScaleFactor, userAgent, serviceWorkers: 'block' });
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    const bytesByRequest = new Map<string, number>();
    let counting = false;
    cdp.on('Network.requestWillBeSent', (event) => {
      if (counting && !isPreview(event.request.url)) bytesByRequest.set(event.requestId, bytesByRequest.get(event.requestId) ?? 0);
    });
    cdp.on('Network.dataReceived', (event) => {
      const sofar = bytesByRequest.get(event.requestId);
      if (sofar !== undefined) bytesByRequest.set(event.requestId, sofar + event.encodedDataLength);
    });
    cdp.on('Network.loadingFinished', (event) => {
      if (bytesByRequest.has(event.requestId)) bytesByRequest.set(event.requestId, event.encodedDataLength);
    });

    await openPortal(page, game);
    counting = true;
    await reachPlay(page, game).catch(async (error) => {
      await page.screenshot({ path: test.info().outputPath(`${game.id}-lost-${Date.now()}.png`) });
      const portalGame = await page.evaluate(() => document.body.dataset.portalGameId);
      throw new Error(`never reached play, portal on ${portalGame}: ${error}`);
    });
    counting = false;
    const bytes = [...bytesByRequest.values()].reduce((sum, value) => sum + value, 0);

    const frames = page.evaluate((ms) => new Promise<number[]>((resolve) => {
      const deltas: number[] = [];
      let start = -1;
      let last = -1;
      const tick = (now: number) => {
        if (start < 0) start = now;
        else deltas.push(now - last);
        last = now;
        if (now - start < ms) requestAnimationFrame(tick);
        else resolve(deltas);
      };
      requestAnimationFrame(tick);
    }), playMs);
    let playing = true;
    frames.then(() => { playing = false; }, () => { playing = false; });
    while (playing) await game.play(page);

    const frameMs = median(await frames);
    const endScene = await page.evaluate(() => document.body.dataset.gameReady ?? '');
    return { frameMs, bytes, endScene };
  } finally {
    await context.close();
  }
};

const results: Record<string, GameNumbers> = {};

for (const game of GAMES) {
  test(`${game.title}: frame time in play and bytes to first play`, async ({ browser }) => {
    const runs: Run[] = [];
    const lost: string[] = [];
    while (runs.length < runsPerGame) {
      // a run that never reaches play has no numbers; one more try, then fail
      const run = await measure(browser, game).catch((error: Error) => {
        if (lost.length > 0) throw error;
        lost.push(error.message.split('\n')[0]);
        return null;
      });
      if (run) runs.push(run);
    }

    const numbers: GameNumbers = {
      frameMs: round2(median(runs.map((run) => run.frameMs))),
      bytes: median(runs.map((run) => run.bytes)),
      frameMsRuns: runs.map((run) => round2(run.frameMs)),
      bytesRuns: runs.map((run) => run.bytes),
      endScenes: runs.map((run) => run.endScene),
      lostRuns: lost,
    };
    results[game.id] = numbers;
    test.info().annotations.push({ type: 'numbers', description: JSON.stringify(numbers) });
    if (!baseline) return;

    const before = baseline.games[game.id];
    expect(numbers.frameMs, 'median frame ms, at most 15% over the baseline').toBeLessThanOrEqual(before.frameMs * 1.15);
    expect(numbers.bytes, 'bytes to first play, at most 300 KB over the baseline').toBeLessThanOrEqual(before.bytes + 300 * 1024);
  });
}

test.afterAll(async ({ browser }) => {
  if (!writing || Object.keys(results).length < GAMES.length) return;
  const recorded: Baseline = {
    recorded: new Date().toISOString().slice(0, 10),
    platform: process.platform,
    arch: process.arch,
    chromium: browser.version(),
    games: results,
  };
  writeFileSync(baselinePath, `${JSON.stringify(recorded, null, 2)}\n`);
});

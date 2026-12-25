// L4 on web for C27 Charts: what VoiceOver on macOS says as its cursor
// walks each example from the Back button to its last expected stop, and,
// once the button has shown the other year, the good chart's points and the
// stale ones again. Needs Guidepup's setup and macOS automation permissions
// on the machine. Run through `python3 tool/voiceover_web.py C27`, which
// also writes the transcript.
//
// The walk is walkAll in c27_vo_walks.js, given every call it awaits: the
// start on Back, the moves, VoiceOver's reads, the waits between them and the
// page's reading, so that tool/test_voiceover_web_c27.py runs the same walk
// with stand-ins that are slow or fail. listener.js hears VoiceOver from the
// first of them to the last. No row may be silent (c27_vo_walks.js), so
// there is no liveness capture.
import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase } from './vo_helpers.js';
import { waitLog } from './speech_end.js';
import { keepAttempts } from './vo_attempts.js';
import {
  ALL, EXPECTED, SENT, abortedRecord, focusBack, isAfter, longestWalk, observeOf, rowsOf, slugOfWalk, timesText, walkAll,
} from './c27_vo_walks.js';

const part = (page, slug, name) => page.locator(`[flt-semantics-identifier="c27-${slug}-${name}"]`);

// Each attempt's log (vo_attempts.js): an attempt that stops before it is
// done prints the records it holds and an aborted record, in fixed words.
const begin = keepAttempts(test, abortedRecord);

// When each move was sent and each phrase read, with no speech: beside the
// run's log, one block an attempt, a stopped one's too.
const TIMES = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../build/evidence/C27/voiceover-web-times.log');
let times = [];
test.beforeEach(() => { times = []; });
test.afterEach(async ({ browserName }, info) => {
  await mkdir(path.dirname(TIMES), { recursive: true });
  await appendFile(TIMES, timesText(`${new Date().toISOString()} ${browserName}, ${info.title}, attempt ${info.retry + 1}, ms`, times));
});

for (const walk of ALL) {
  test(`voiceover reads ${walk}`, async ({ page, voiceOver, browserName }) => {
    // The walk at its longest without help, each command with its text's limit
    // and 4 s for slow reads (longestWait), 124 to 176 s; and a minute for
    // VoiceOver's start, the page and the commands themselves.
    test.setTimeout(longestWalk(walk) + 60_000);
    const slug = slugOfWalk(walk);
    const log = begin(browserName, walk);
    await page.goto(`/#/t/C27/${slug}`, { waitUntil: 'load' });
    await expect(part(page, slug, 'title')).toBeVisible();
    await page.waitForTimeout(600);
    await activateBrowser(browserName);
    await page.bringToFront();
    const verdicts = await walkAll({
      browser: browserName,
      walk,
      log,
      start: [
        // A real click, on inert text, puts keyboard focus in the page.
        () => page.getByRole('heading', { name: 'Example', level: 2 }).click({ timeout: 10_000 }),
        ...(isAfter(walk) ? [async () => {
          await part(page, slug, 'switch').click({ timeout: 10_000 });
          await expect(part(page, slug, 'title')).toHaveText(EXPECTED[walk].chart);
        }] : []),
        () => focusBack(page),
      ],
      // Returns once the key is sent: listener.js reads what follows.
      next: () => voiceOver.next(SENT),
      readPhrase: lastPhrase,
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      observe: observeOf(page, walk),
      note: waitLog('C27', `${browserName} ${walk}`),
      times,
    });
    // Each row's verdict holds its speech and its reading. Done only after
    // every check.
    expect(verdicts.map(([row]) => row)).toEqual(rowsOf(walk));
    for (const [row, judged] of verdicts) expect(judged.verdict, `${walk} ${row}: ${judged.reason}`).toBe('right');
    log.done();
  });
}

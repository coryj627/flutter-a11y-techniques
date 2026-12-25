// L4 on web for C07 Tabs: what VoiceOver on macOS says on the tab list, on
// each tab, when a tab is opened with VoiceOver's cursor on it, and in the
// panel. Needs Guidepup's setup and macOS automation permissions on the
// machine. Run through `python3 tool/voiceover_web.py C07`, which also
// writes the transcript.
//
// The walk itself, its captures, judging and holds, is `walk` in
// c07_vo_walks.js, which tool/test_voiceover_web_c07.py runs with stand-ins
// that fail at each call it awaits. Each of Guidepup's commands is given
// `{ capture: false }`: it returns once its key is sent, and reads nothing
// itself; the walk listens from the moment the command is called.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, lastPhrase, untilQuiet, waitUntilQuiet, READ_EVERY_MS } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, abortedRecord, walk } from './c07_vo_walks.js';

const line = (page, slug) => page.locator(`[flt-semantics-identifier="c07-${slug}-showing"]`);

/** What is given DOM focus first: the open tab; in bad-cupertino-tab-bar, whose tabs take none, the panel's button before them. */
function firstStop(page, slug) {
  if (slug === 'bad-cupertino-tab-bar') return page.getByRole('button', { name: 'Follow Fern', exact: true });
  return page.getByRole(slug === 'bad-no-selected-state' ? 'button' : 'tab', { name: 'Overview', exact: true });
}

/** waitUntilQuiet(page, 2000, 10000), handing on every phrase it reads, and reading as often as a capture does. */
const quietHearing = (page) => (onPhrase) => untilQuiet({
  read: async () => {
    const phrase = await lastPhrase();
    onPhrase(phrase);
    return phrase;
  },
  sleep: (ms) => page.waitForTimeout(ms),
  quietMs: 2000,
  limitMs: 10000,
  pollMs: READ_EVERY_MS,
});

const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    const log = begin(browserName, slug);
    await page.goto(`/#/t/C07/${slug}`, { waitUntil: 'load' });
    await expect(line(page, slug)).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    await waitUntilQuiet(page, 2000, 10000);

    const judged = await walk({
      browser: browserName,
      slug,
      log,
      readPhrase: lastPhrase,
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      quiet: quietHearing(page),
      focusFirst: () => firstStop(page, slug).focus(),
      previous: () => voiceOver.previous({ capture: false }),
      next: () => voiceOver.next({ capture: false }),
      act: () => voiceOver.act({ capture: false }),
      readShowing: () => line(page, slug).textContent(),
    });
    for (const [row, j] of Object.entries(judged)) expect(j.verdict, `${slug}: ${row}: ${j.reason}`).toBe('right');
  });
}

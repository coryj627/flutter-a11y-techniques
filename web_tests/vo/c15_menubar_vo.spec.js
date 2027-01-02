// L4 on web for C15 Menubar: what VoiceOver on macOS says when F10 opens the
// bar, at each item the arrow keys reach, after Escape, and when VoiceOver's
// own command opens File. Needs Guidepup's setup and macOS automation
// permissions on the machine. Run through
// `python3 tool/voiceover_web.py C15`, which also writes the transcript.
//
// NOT YET RUN: see the top of c15_vo_walks.js, which has the walk and its
// judge. listener.js reads VoiceOver beside all of it, and before each
// action the walk waits for VoiceOver's hint on the stop before, or for a
// limit (speech_end.js).
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { byId, openExample } from '../support/techniques.js';
import { READ_EVERY_MS, activateBrowser, lastPhrase } from './vo_helpers.js';
import { waitLog } from './speech_end.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, abortedRecord, walk } from './c15_vo_walks.js';

const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    test.setTimeout(4 * 60 * 1000);
    const log = begin(browserName, slug);
    const control = (part) => byId(page, `c15-${slug}-${part}`);
    await openExample(page, 'C15', slug, control('open'), { settle: 600 });
    await control('open').click();
    await control('status').waitFor();
    await page.waitForTimeout(600);
    await activateBrowser(browserName);
    await page.bringToFront();
    const press = (key) => () => page.keyboard.press(key);
    const verdicts = await walk({
      browser: browserName,
      slug,
      log,
      start: () => control('next').focus({ timeout: 10000 }),
      actions: {
        f10: press('F10'),
        new: press('ArrowDown'),
        export: press('ArrowDown'),
        escape: press('Escape'),
        file: () => control('file').focus({ timeout: 10000 }),
        opened: () => voiceOver.act({ capture: false }),
      },
      observe: () => page.evaluate((prefix) => {
        const part = (e) => e?.closest('[flt-semantics-identifier]')?.getAttribute('flt-semantics-identifier') ?? '';
        const has = (id) => document.querySelector(`[flt-semantics-identifier="${prefix}${id}"]`) !== null;
        const menus = [['file', 'new'], ['export', 'pdf'], ['view', 'grid']].filter(([, item]) => has(item)).map(([menu]) => menu);
        return { focus: part(document.activeElement).replace(prefix, '') || 'elsewhere', menus: menus.join(', ') || 'none' };
      }, `c15-${slug}-`),
      readPhrase: lastPhrase,
      note: waitLog('C15', slug),
      wait: () => page.waitForTimeout(READ_EVERY_MS),
    });
    for (const [row, judged] of verdicts) expect(judged.verdict, `${slug} ${row}: ${judged.reason}`).toBe('right');
    log.done();
  });
}

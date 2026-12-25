// L4 on web for I13 Drag and drop alternatives: what VoiceOver on macOS
// says on the chosen trail's radio button and on a move button, each given
// DOM focus; what it says, and where DOM focus is, after its own activation
// (VO-Space) of that button; and, in the two examples with no control, what
// a walk over the lists reads. The rows, their forms and the order in which
// each is held and printed are in i13_vo_walks.js (recordRow), tested on
// made-up phrases by web_tests/i13_drag_and_drop_alternatives.spec.js and
// tool/test_voiceover_web_i13.py.
//
// Needs Guidepup's setup and macOS automation permissions on the machine.
// Run through `python3 tool/voiceover_web.py I13`, which also writes the
// transcript.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, ROWS, abortedRecord, commands, recordRow } from './i13_vo_walks.js';

const status = (page, slug) => page.locator(`[flt-semantics-identifier="i13-${slug}-status"]`);

/** The status line, the name of the element with DOM focus, and whether the button got the click VO-Space makes, in one browser call. */
const readState = (page, slug) => page.evaluate((id) => {
  const e = document.activeElement;
  const outside = !e || e === document.body || e.tagName === 'FLUTTER-VIEW';
  return {
    arrived: window.i13Clicked === true,
    status: document.querySelector(`[flt-semantics-identifier="${id}"]`).textContent.trim(),
    focus: outside ? 'outside' : (e.getAttribute('aria-label') ?? e.textContent).trim(),
  };
}, `i13-${slug}-status`);

const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    const log = begin(browserName, slug);
    await page.goto(`/#/t/I13/${slug}`, { waitUntil: 'load' });
    await expect(status(page, slug)).toHaveText('Nothing moved yet');
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page and
    // VoiceOver's cursor on the heading above the example.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    await waitUntilQuiet(page, 2000, 10000);
    const command = commands(voiceOver);
    const button = (name) => page.getByRole('button', { name, exact: true });
    const acts = {
      radio: () => page.getByRole('radio', { name: 'Lake loop', exact: true }).focus(),
      before: () => button(ROWS[slug].before.name).focus(),
      button: () => button(ROWS[slug].button.name).focus(),
      step: async () => {
        await page.evaluate(() => {
          window.i13Clicked = false;
          window.addEventListener('click', () => { window.i13Clicked = true; }, { capture: true, once: true });
        });
        await command.activate();
      },
      walk: command.next,
    };
    let before = await lastPhrase();
    const results = {};
    for (const key of Object.keys(ROWS[slug])) {
      const row = await recordRow({
        browser: browserName, slug, key, before, log, act: acts[key], read: lastPhrase,
        wait: (ms) => page.waitForTimeout(ms), ms: { step: 5000, walk: 1200 }[key] ?? 3000, moves: key === 'walk' ? 14 : 1,
        readState: key === 'step' ? () => readState(page, slug) : null,
      });
      before = row.last;
      results[key] = row;
    }
    for (const [key, { verdict, reason }] of Object.entries(results)) {
      expect(verdict, `${slug}-${key}: ${reason}`).toBe('right');
    }
    log.done();
  });
}

// L4 on web for F18 Rating control: what VoiceOver on macOS says on each
// example's rating control, when the rating is changed from the keyboard
// with VoiceOver's cursor on it, on the move back from it, on good-radio's
// activation with VO-Space, and on the moves forward after that. Needs
// Guidepup's setup and macOS automation permissions on the machine. Run
// through `python3 tool/voiceover_web.py F18`, which also writes the
// transcript.
//
// The walk itself, its captures, judging and holds, is `walk` in
// f18_vo_walks.js, which tool/test_voiceover_web_f18.py runs with
// stand-ins that fail at each step. Every await, what has been observed
// before it, and where anything already wrong is held (keepAttempts'
// log.hold, before the next await):
//
//   await                           observed before it         held where
//   page.goto, expect visible,      nothing judged             -
//   activateBrowser, bringToFront,
//   the heading's click
//   waitUntilQuiet (first)          speech, only to wait for   - (no row yet; not a
//                                   quiet                      capture)
//   capture: readPhrase() (before)  nothing (the baseline)     -
//   capture: action                 the rows printed so far    -
//     focus (start), VO-Left,       (the phrase Guidepup logged
//     VO-Space, VO-Right            for a move is taken as
//                                   heard, and judged, first)
//     readFocus (change)            the rows so far            -
//     refocus (a slider only)       where focus was            the change, held with it
//     readFocus again               where focus was            the change, held with it
//     pressKey                      where focus was at the key the change, held with it
//   capture: readPhrase()           the phrases so far         -
//   capture: wait()                 the phrase just read       onPhrase: the row's verdict
//                                                              so far, before the wait
//   quiet() after the start         the start row              printed before it
//   readState() after the change    the change's speech        the change, held
//   the move back's capture         the change's state         the change, held with it;
//                                                              the back row on every phrase
//   VO-Space (good-radio)           start, change, back        printed
//   readState() after it            the activation's speech    the activation, held
//   the moves' captures             the activation's state     the activation, held with it;
//                                                              each move held on every phrase
//
// Chromium only: in Playwright's WebKit build VoiceOver's cursor leaves the
// page on a screen with a Material slider (F10, FL-029), four of the five
// here.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, lastPhrase, waitUntilQuiet, READ_EVERY_MS } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, SLIDERS, abortedRecord, activates, walk } from './f18_vo_walks.js';

const byId = (page, id) => page.locator(`[flt-semantics-identifier="${id}"]`);

/** The element given focus at the start: the slider's input, or the checked radio button "3 stars". */
function control(page, slug) {
  if (SLIDERS.includes(slug)) return byId(page, `f18-${slug}-rating`).locator('xpath=descendant-or-self::input[@type="range"]').first();
  return byId(page, 'f18-good-radio-3');
}

/**
 * The "Changes:" line and the control's value, in one browser call: a
 * slider's aria-valuetext, or the stars of the radio buttons checked,
 * joined by commas.
 */
const readState = (page, slug) => page.evaluate((s) => {
  const q = (id) => document.querySelector(`[flt-semantics-identifier="${id}"]`);
  const count = q(`f18-${s}-count`)?.textContent ?? '';
  if (s === 'good-radio') {
    const on = [1, 2, 3, 4, 5].filter((n) => q(`f18-good-radio-${n}`)?.getAttribute('aria-checked') === 'true');
    return { count, value: on.join(',') };
  }
  const wrapper = q(`f18-${s}-rating`);
  const input = wrapper?.matches('input[type="range"]') ? wrapper : wrapper?.querySelector('input[type="range"]');
  return { count, value: input?.getAttribute('aria-valuetext') ?? '(no slider)' };
}, slug);

const countLine = (page, slug) => byId(page, `f18-${slug}-count`);

const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only (FL-029)');
    const log = begin(browserName, slug);
    await page.goto(`/#/t/F18/${slug}`, { waitUntil: 'load' });
    await expect(countLine(page, slug)).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page. With
    // the mouse at the heading's place: a Material slider puts an empty
    // element over the page that a checked click never gets past (FL-029).
    const box = await page.getByRole('heading', { name: 'Example', level: 2 }).boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await waitUntilQuiet(page, 2000, 10000);

    const { onStart, onChange, onBack, onActivate, onMoves } = await walk({
      browser: browserName,
      slug,
      log,
      readPhrase: lastPhrase,
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      quiet: () => waitUntilQuiet(page, 2000, 10000),
      focusControl: () => control(page, slug).focus(),
      // Where DOM focus is, in one browser call. A slider's input is
      // disabled for half a second after a pointer event, and VoiceOver's
      // moves send some (FL-127); the walk then gives focus again, and
      // only on a slider.
      readFocus: () => control(page, slug).evaluate((el) => el === document.activeElement),
      refocus: () => control(page, slug).focus(),
      pressKey: (key) => page.keyboard.press(key),
      readState: () => readState(page, slug),
      // A VO command resolves once VoiceOver has spoken; the phrase
      // Guidepup logged for it is taken as heard during the command.
      previous: async () => {
        await voiceOver.previous();
        return { heard: [await voiceOver.lastSpokenPhrase()] };
      },
      activate: async () => {
        await voiceOver.act();
        return { heard: [await voiceOver.lastSpokenPhrase()] };
      },
      next: async () => {
        await voiceOver.next();
        return { heard: [await voiceOver.lastSpokenPhrase()] };
      },
    });
    expect(onStart.verdict, `${slug}: the control given focus: ${onStart.reason}`).toBe('right');
    expect(onChange.verdict, `${slug}: the change: ${onChange.reason}`).toBe('right');
    expect(onBack.verdict, `${slug}: the move back: ${onBack.reason}`).toBe('right');
    if (activates(slug)) expect(onActivate.verdict, `${slug}: the activation: ${onActivate.reason}`).toBe('right');
    expect(onMoves.verdict, `${slug}: the moves: ${onMoves.reason}`).toBe('right');
  });
}

// L4 on web for F18 Rating control: what VoiceOver on macOS says on each
// example's rating control, when the rating is changed from the keyboard
// with VoiceOver's cursor on it, on the move back from it, and on the moves
// forward after that. Needs Guidepup's setup and macOS automation
// permissions on the machine. Run through `python3 tool/voiceover_web.py
// F18`, which also writes the transcript.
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
//   capture: action (focus; the     the rows printed so far    -
//   focus check, refocus and key;   (the phrase Guidepup logged
//   VO-Left or VO-Right and the     for a move is taken as
//   phrase Guidepup logged)         heard, and judged, first)
//   capture: readPhrase()           the phrases so far         -
//   capture: wait()                 the phrase just read       onPhrase: the row's verdict
//                                                              so far, before the wait
//   quiet() after the start         the start row              printed before it
//   readCount()                     the change's speech        held (judgeChange, count
//                                                              not read)
//   the move back's capture         speech and the count       the change held with the
//                                                              count; the back row on
//                                                              every phrase
//   the moves' captures             start, change, back        printed; each move held
//                                                              on every phrase
//
// Chromium only: in Playwright's WebKit build VoiceOver's cursor leaves the
// page on a screen with a Material slider (F10, FL-029), three of the five
// here.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, lastPhrase, waitUntilQuiet, READ_EVERY_MS } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, SLIDERS, abortedRecord, changeKey, walk } from './f18_vo_walks.js';

const byId = (page, id) => page.locator(`[flt-semantics-identifier="${id}"]`);

/** The element given focus at the start: the slider's input, "3 stars", or bad-no-value's "4 stars" button. */
function control(page, slug) {
  if (SLIDERS.includes(slug)) return byId(page, `f18-${slug}-rating`).locator('xpath=descendant-or-self::input[@type="range"]').first();
  if (slug === 'good-radio') return byId(page, 'f18-good-radio-3');
  return byId(page, 'f18-bad-no-value-4').locator('xpath=descendant-or-self::*[@role="button"]').first();
}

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

    const { onStart, onChange, onBack, onMoves } = await walk({
      browser: browserName,
      slug,
      log,
      readPhrase: lastPhrase,
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      quiet: () => waitUntilQuiet(page, 2000, 10000),
      focusControl: () => control(page, slug).focus(),
      press: async () => {
        // A slider's input is disabled for half a second after a pointer
        // event, and VoiceOver's moves send some (FL-127); a disabled
        // input loses DOM focus, so the key would reach nothing. Focus is
        // given again if it has left the control, and the record says so.
        const kept = await control(page, slug).evaluate((el) => el === document.activeElement);
        if (!kept) await control(page, slug).focus();
        await page.keyboard.press(changeKey(slug));
        return { note: kept ? 'focus was on the control' : 'focus had left the control and was given again' };
      },
      readCount: () => countLine(page, slug).textContent(),
      // A VO move resolves once VoiceOver has spoken; the phrase Guidepup
      // logged for it is taken as heard during the move.
      previous: async () => {
        await voiceOver.previous();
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
    expect(onMoves.verdict, `${slug}: the moves: ${onMoves.reason}`).toBe('right');
  });
}

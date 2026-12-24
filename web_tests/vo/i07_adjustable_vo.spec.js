// L4 on web for I07 Adjustable: what VoiceOver on macOS says on each
// example's setting, when it is changed from the keyboard with VoiceOver's
// cursor on it, on the move back from it, and on the moves forward after
// that. Needs Guidepup's setup and macOS automation permissions on the
// machine. Run through `python3 tool/voiceover_web.py I07`, which also
// writes the transcript.
//
// The walk itself, its captures, judging and holds, is `walk` in
// i07_vo_walks.js, which tool/test_voiceover_web_i07.py runs with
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
//     VO-Right                      for a move is taken as
//                                   heard, and judged, first)
//     readFocus (change)            the rows so far            -
//     refocus                       where focus was            the change, held with it
//     readFocus again               where focus was            the change, held with it
//     pressKey                      where focus was at the key the change, held with it
//   capture: readPhrase()           the phrases so far         -
//   capture: wait()                 the phrase just read       onPhrase: the row's verdict
//                                                              so far, before the wait
//   quiet() after the start         the start row              printed before it
//   readState() after the change    the change's speech        the change, held
//   the move back's capture         the change's state         the change, held with it;
//                                                              the back row on every phrase
//   the moves' captures             start, back, change        printed; each move held on
//                                                              every phrase
//
// Chromium only: in Playwright's WebKit build VoiceOver's cursor leaves the
// page on a screen with a Material slider (F10, FL-029).
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, lastPhrase, waitUntilQuiet, READ_EVERY_MS } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, START, abortedRecord, changes, walk } from './i07_vo_walks.js';

const byId = (page, id) => page.locator(`[flt-semantics-identifier="${id}"]`);

/** The element given focus at the start: the slider's input, or bad-no-adjust's button "Smaller". */
function start(page, slug) {
  const part = byId(page, `i07-${slug}-${START[slug]}`);
  if (START[slug] === 'smaller') return part;
  return part.locator('xpath=descendant-or-self::input[@type="range"]').first();
}

/** The "Changes:" line and the slider's aria-valuetext, in one browser call. */
const readState = (page, slug) => page.evaluate((s) => {
  const q = (id) => document.querySelector(`[flt-semantics-identifier="${id}"]`);
  const input = q(`i07-${s}-size`)?.querySelector('input[type="range"]');
  return { count: q(`i07-${s}-count`)?.textContent ?? '', value: input?.getAttribute('aria-valuetext') ?? '(no slider)' };
}, slug);

const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only (FL-029)');
    const log = begin(browserName, slug);
    await page.goto(`/#/t/I07/${slug}`, { waitUntil: 'load' });
    await expect(byId(page, `i07-${slug}-count`)).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page. With
    // the mouse at the heading's place: a Material slider puts an empty
    // element over the page that a checked click never gets past (FL-029).
    const box = await page.getByRole('heading', { name: 'Example', level: 2 }).boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await waitUntilQuiet(page, 2000, 10000);

    // A VO command resolves once VoiceOver has spoken; the phrase Guidepup
    // logged for it is taken as heard during the command.
    const move = (command) => async () => {
      await command();
      return { heard: [await voiceOver.lastSpokenPhrase()] };
    };
    const { onStart, onChange, onBack, onMoves } = await walk({
      browser: browserName,
      slug,
      log,
      readPhrase: lastPhrase,
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      quiet: () => waitUntilQuiet(page, 2000, 10000),
      focusStart: () => start(page, slug).focus(),
      // Where DOM focus is, in one browser call. The input is disabled for
      // half a second after a pointer event, and VoiceOver's moves send
      // some (FL-127); the walk then gives focus again.
      readFocus: () => start(page, slug).evaluate((el) => el === document.activeElement),
      refocus: () => start(page, slug).focus(),
      pressKey: (key) => page.keyboard.press(key),
      readState: () => readState(page, slug),
      previous: move(() => voiceOver.previous()),
      next: move(() => voiceOver.next()),
    });
    expect(onStart.verdict, `${slug}: ${onStart.reason}`).toBe('right');
    if (changes(slug)) expect(onChange.verdict, `${slug}: ${onChange.reason}`).toBe('right');
    expect(onBack.verdict, `${slug}: ${onBack.reason}`).toBe('right');
    expect(onMoves.verdict, `${slug}: ${onMoves.reason}`).toBe('right');
  });
}

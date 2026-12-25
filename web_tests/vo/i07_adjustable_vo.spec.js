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
//   capture: readPhrase() (before)  nothing new, or late        the row before, with it,
//                                   speech of the row before    before the action
//   capture: action                 the row before is printed  -
//     focus (start), VO-Left,       (the phrase Guidepup logged
//     VO-Right                      for a move is judged first,
//                                   or held as stale)
//     readFocus (change)            the rows so far            -
//     refocus, with no pause        where focus was            the change, held with it
//     before the key
//     readFocus again               where focus was            the change, held with it
//     pressKey                      where focus was at the key the change, held with it
//   capture: readPhrase()           the phrases so far         -
//   capture: wait()                 the phrase just read       onHeard: the row's verdict
//                                                              so far, before the wait
//   quiet() after the start, its    the start row, and each    the start, held on every
//   reads and waits                 phrase quiet() reads       phrase
//   readState() after the change    the change's speech        the change, held
//   the move back's capture         the change's state         the change, held with it;
//                                                              the back row on every phrase
//   the moves' captures             start, back, change        printed; each move held on
//                                                              every phrase
//   one more readPhrase()           the moves                  held
//
// Chromium only: in Playwright's WebKit build VoiceOver's cursor leaves the
// page on a screen with a Material slider (F10, FL-029).
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, lastPhrase, untilQuiet, waitUntilQuiet, READ_EVERY_MS } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, START, abortedRecord, changes, pageReaders, walk } from './i07_vo_walks.js';

const byId = (page, id) => page.locator(`[flt-semantics-identifier="${id}"]`);

/** The element given focus at the start: the slider's input, or bad-no-adjust's button "Smaller". */
function start(page, slug) {
  const part = byId(page, `i07-${slug}-${START[slug]}`);
  if (START[slug] === 'smaller') return part;
  return part.locator('xpath=descendant-or-self::input[@type="range"]').first();
}

/**
 * waitUntilQuiet(page, 2000, 10000), handing on every phrase it reads, and
 * reading as often as a capture does.
 */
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

    // The phrase Guidepup logged for a VO command: one read, 50 ms after
    // it, which can be stale (see the walks file).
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
      quiet: quietHearing(page),
      focusStart: () => start(page, slug).focus(),
      // Where DOM focus is, and the state after the key. The input is
      // disabled for half a second after a pointer event, and VoiceOver's
      // moves send some (FL-127); the walk then gives focus again.
      ...pageReaders(page, slug),
      refocus: () => start(page, slug).focus(),
      pressKey: (key) => page.keyboard.press(key),
      previous: move(() => voiceOver.previous()),
      next: move(() => voiceOver.next()),
    });
    expect(onStart.verdict, `${slug}: ${onStart.reason}`).toBe('right');
    if (changes(slug)) expect(onChange.verdict, `${slug}: ${onChange.reason}`).toBe('right');
    expect(onBack.verdict, `${slug}: ${onBack.reason}`).toBe('right');
    expect(onMoves.verdict, `${slug}: ${onMoves.reason}`).toBe('right');
  });
}

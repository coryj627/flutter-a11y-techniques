// L4 on web for I07 Adjustable: what VoiceOver on macOS says on each
// example's setting, when it is changed from the keyboard with VoiceOver's
// cursor on it, on the move back from it, and on the moves forward after
// that. Needs Guidepup's setup and macOS automation permissions on the
// machine. Run through `python3 tool/voiceover_web.py I07`, which also
// writes the transcript.
//
// The walk itself, its judging and holds, is `walk` in i07_vo_walks.js,
// which tool/test_voiceover_web_i07.py runs with stand-ins that are slow or
// fail at each step. From its first step until after its last, listener.js
// reads VoiceOver beside every await below: each phrase is held (keepAttempts'
// log.hold) with its row as it is read, and a closing read ends each row,
// also where its command failed, which is thrown only then. So what is left
// to hold is what the page showed:
//
//   await                           then held or printed
//   goto to the click               nothing: there is no row yet
//   focus, VO-Left, VO-Right        before each, the row before is printed;
//     and 2 or 3 s after each       after them, the row's verdict is held
//   the wait before each of these   - (VoiceOver's hint for the stop before,
//     and before the change         or a limit: speech_end.js)
//   the change: readFocus           where focus was, held with the change
//     refocus and readFocus again   where focus was at the key, held; no pause
//     pressKey, and 3 s             before the key
//   readState                       the change's state, held
//   the move back's 2 s             the change, printed
//   the end of the walk             the moves, printed
//
// Chromium only: in Playwright's WebKit build VoiceOver's cursor leaves the
// page on a screen with a Material slider (F10, FL-029).
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, lastPhrase, READ_EVERY_MS } from './vo_helpers.js';
import { waitLog } from './speech_end.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, START, abortedRecord, changes, pageReaders, walk } from './i07_vo_walks.js';

const byId = (page, id) => page.locator(`[flt-semantics-identifier="${id}"]`);

/** The element given focus at the start: the slider's input, or bad-no-adjust's button "Smaller". */
function start(page, slug) {
  const part = byId(page, `i07-${slug}-${START[slug]}`);
  if (START[slug] === 'smaller') return part;
  return part.locator('xpath=descendant-or-self::input[@type="range"]').first();
}

const begin = keepAttempts(test, abortedRecord);

// The time limit of a test is the config's 3 minutes. The longest walk,
// good-cupertino's, takes some 60 s if no hint comes at all. longestWait,
// which holds each row but the last too, gives 58 s: 17 s for the click,
// with a page's name of 180 characters, and 41 s for its eight other
// commands before the last, by their longest forms (giving focus again as
// the start's). The last row is 2 s. VoiceOver's start and the page's
// lookups, each with a limit of its own, come before it.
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

    const { onStart, onChange, onBack, onMoves } = await walk({
      browser: browserName,
      slug,
      log,
      readPhrase: lastPhrase,
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      note: waitLog('I07', slug),
      click: () => page.mouse.click(box.x + box.width / 2, box.y + box.height / 2),
      focusStart: () => start(page, slug).focus(),
      // Where DOM focus is, and the state after the key. The input is
      // disabled for half a second after a pointer event, and VoiceOver's
      // moves send some (FL-127); the walk then gives focus again.
      ...pageReaders(page, slug),
      refocus: () => start(page, slug).focus(),
      pressKey: (key) => page.keyboard.press(key),
      // Without the option Guidepup reads VoiceOver itself before the
      // command returns; listener.js does that, beside it.
      previous: () => voiceOver.previous({ capture: false }),
      next: () => voiceOver.next({ capture: false }),
    });
    expect(onStart.verdict, `${slug}: ${onStart.reason}`).toBe('right');
    if (changes(slug)) expect(onChange.verdict, `${slug}: ${onChange.reason}`).toBe('right');
    expect(onBack.verdict, `${slug}: ${onBack.reason}`).toBe('right');
    expect(onMoves.verdict, `${slug}: ${onMoves.reason}`).toBe('right');
  });
}

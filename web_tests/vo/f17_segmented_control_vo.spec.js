// L4 on web for F17 Segmented control: what VoiceOver on macOS says on the
// segments, on the move back to what comes before them, and when a segment
// is chosen with VoiceOver's cursor on it. Needs Guidepup's setup and macOS
// automation permissions on the machine. Run through `python3
// tool/voiceover_web.py F17`, which also writes the transcript.
//
// In each example the first segment is given DOM focus, which VoiceOver's
// cursor follows (`<slug>-start`); one VO-Left reads what comes before it
// (`<slug>-back`); from there VO-Right goes to each segment in turn, the
// first included (`<slug>-moves`); then the first segment is given
// focus once more and chosen with VO-Space (`<slug>-change`), the line
// "Chosen:" is read, and one VO-Left after that capture shows that capture
// was live. Run and judged in f17_vo_walks.js (walk).
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, lastPhrase, waitUntilQuiet, READ_EVERY_MS } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, abortedRecord, segments, values, walk } from './f17_vo_walks.js';

// Every capture reads VoiceOver's last phrase every READ_EVERY_MS (50 ms):
// only the last phrase can be read, so a phrase replaced within one wait is
// lost (docs/waves/wave-7.md). The walk itself, its captures, judging and
// holds, is `walk` in f17_vo_walks.js, which tool/test_voiceover_web_f17.py
// runs with stand-ins that fail at each step: every capture is judged and
// held (keepAttempts' log.hold) on every new phrase and when it ends, before
// anything else is awaited, so an attempt that stops prints what it heard,
// and wrong speech fails the run even when a retry passes.

/**
 * The element of segment `i` of `slug`: by its identifier in a
 * SegmentedButton, by its role and name in the others (FL-007).
 */
function segment(page, slug, i) {
  if (['good-material', 'good-multi', 'bad-icons-unnamed', 'bad-group-unnamed'].includes(slug)) {
    return page.locator(`[flt-semantics-identifier="f17-${slug}-${values(slug)[i]}"]`);
  }
  return page.getByRole(slug === 'bad-toggle-buttons' ? 'checkbox' : 'button', { name: segments(slug)[i], exact: true });
}

const chosenLine = (page, slug) => page.locator(`[flt-semantics-identifier="f17-${slug}-chosen"]`);

const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    const log = begin(browserName, slug);
    await page.goto(`/#/t/F17/${slug}`, { waitUntil: 'load' });
    await expect(chosenLine(page, slug)).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    await waitUntilQuiet(page, 2000, 10000);
    const first = segment(page, slug, 0);

    const { onStart, onBack, onMoves, onChange } = await walk({
      browser: browserName,
      slug,
      log,
      readPhrase: lastPhrase,
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      quiet: () => waitUntilQuiet(page, 2000, 10000),
      focusFirst: () => first.focus(),
      previous: () => voiceOver.previous(),
      next: () => voiceOver.next(),
      act: () => voiceOver.act(),
      readChosen: () => chosenLine(page, slug).textContent(),
    });
    expect(onStart.verdict, `${slug}: the first segment: ${onStart.reason}`).toBe('right');
    expect(onBack.verdict, `${slug}: the move back: ${onBack.reason}`).toBe('right');
    expect(onMoves.verdict, `${slug}: the moves: ${onMoves.reason}`).toBe('right');
    expect(onChange.verdict, `${slug}: the change: ${onChange.reason}`).toBe('right');
  });
}

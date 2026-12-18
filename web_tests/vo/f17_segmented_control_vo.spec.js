// L4 on web for F17 Segmented control: what VoiceOver on macOS says on the
// segments, on the move back to what comes before them, and when a segment
// is chosen with VoiceOver's cursor on it. Needs Guidepup's setup and macOS
// automation permissions on the machine. Run through `python3
// tool/voiceover_web.py F17`, which also writes the transcript.
//
// In each example the first segment is given DOM focus, which VoiceOver's
// cursor follows (`<slug>-start`); one VO-Left reads what comes before it
// (`<slug>-back`); the first segment is given focus again and VO-Right goes
// to each other segment (`<slug>-moves`); then the first segment is given
// focus once more and chosen with VO-Space (`<slug>-change`), and one VO-Left
// after that capture shows that capture was live. Judged in f17_vo_walks.js.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, lastPhrase, waitUntilQuiet, withAttempt } from './vo_helpers.js';
import {
  ALL, abortedRecord, judgeBack, judgeChange, judgeMoves, judgeStart, movesRecord, newPhrases, record, segments, values,
} from './f17_vo_walks.js';

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * The wait between reads of VoiceOver's last phrase: 50 ms. Only the last
 * phrase can be read, so a phrase replaced within one wait is lost
 * (docs/waves/wave-7.md).
 */
const READ_EVERY_MS = 50;

/** Runs `action`, then reads VoiceOver's last phrase every READ_EVERY_MS for `ms`; the new phrases. */
async function heardAfter(page, action, ms = 3000) {
  const before = tidy(await lastPhrase());
  await action();
  const observations = [];
  const end = Date.now() + ms;
  while (Date.now() < end) {
    observations.push(tidy(await lastPhrase()));
    await page.waitForTimeout(READ_EVERY_MS);
  }
  return newPhrases(before, observations);
}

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

let current = null;
test.afterEach(async ({}, testInfo) => {
  if (current && !current.done) {
    const why = testInfo.error?.message ?? `the test ${testInfo.status}`;
    console.log(withAttempt(abortedRecord(current.browserName, current.slug, why), current.attempt));
  }
  current = null;
});

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    current = { browserName, slug, attempt: test.info().retry, done: false };
    const print = (line) => console.log(withAttempt(line, current.attempt));
    await page.goto(`/#/t/F17/${slug}`, { waitUntil: 'load' });
    await expect(chosenLine(page, slug)).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    await waitUntilQuiet(page, 2000, 10000);
    const first = segment(page, slug, 0);

    const start = await heardAfter(page, () => first.focus(), 3000);
    const onStart = judgeStart(slug, start);
    print(record(browserName, `${slug}-start`, start, onStart));
    await waitUntilQuiet(page, 2000, 10000);

    const back = await heardAfter(page, () => voiceOver.previous(), 2000);
    const onBack = judgeBack(slug, back);
    print(record(browserName, `${slug}-back`, back, onBack));

    await heardAfter(page, () => first.focus(), 2000);
    await waitUntilQuiet(page, 2000, 10000);
    const moves = [];
    for (let i = 1; i < segments(slug).length; i++) moves.push(await heardAfter(page, () => voiceOver.next(), 2000));
    const onMoves = judgeMoves(slug, moves);
    print(movesRecord(browserName, slug, moves, onMoves));

    await heardAfter(page, () => first.focus(), 2000);
    await waitUntilQuiet(page, 2000, 10000);
    const change = await heardAfter(page, () => voiceOver.act(), 3000);
    const chosen = tidy((await chosenLine(page, slug).textContent()) ?? '');
    // The positive control, in the same walk: a move is heard, so the
    // capture above was live.
    const after = await heardAfter(page, () => voiceOver.previous(), 2000);
    const onChange = judgeChange(slug, change, chosen, after.length > 0);
    print(record(browserName, `${slug}-change`, change, onChange, `; then ${chosen}; a move after: ${after.join(' / ') || '(nothing)'}`));
    current.done = true;
    expect(onStart.verdict, `${slug}: the first segment: ${onStart.reason}`).toBe('right');
    expect(onBack.verdict, `${slug}: the move back: ${onBack.reason}`).toBe('right');
    expect(onMoves.verdict, `${slug}: the moves: ${onMoves.reason}`).toBe('right');
    expect(onChange.verdict, `${slug}: the change: ${onChange.reason}`).toBe('right');
  });
}

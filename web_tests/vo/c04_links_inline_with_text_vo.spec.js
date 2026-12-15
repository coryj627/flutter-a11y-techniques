// L4 on web for C04 Links inline with text: what VoiceOver on macOS speaks
// for each example. Needs Guidepup's setup and macOS automation permissions
// on the machine. Run through `python3 tool/voiceover_web.py C04`, which also
// writes the transcript.
//
// No test in this file is retried by the runner. The shared config retries
// a failed test twice, and a retry that passes makes the run pass, so a wrong
// reading on the first attempt would be hidden. Each test retries instead,
// itself, only a walk cut short before the end of the screen with every stop
// right so far (runWalks, judgeWalk and judgeExampleWalk in
// c04_vo_walks.js). Every walk must read the whole screen, the title and the description, the
// "Example" heading, and every expected stop after it, each in its place:
// a wrong stop, or a walk that reached the end with any expected stop not
// read, fails the test for good, and every try is logged, so every attempt
// is in the transcript. Each record carries its attempt and its judge's
// status ([verdict ...]), and an attempt that stops before it is done (a
// throw in the walk, or in a fixture before the test began) prints an
// aborted record (keepAttempts in vo_attempts.js, abortedRecord in
// c04_vo_walks.js), as C08's, C09's, C10's, C11's and C14's do, so
// tool/voiceover_web.py keeps it and fails the run on any walk judged
// wrong. On every walk, one final "end of group" straight
// after the whole expected list is recorded and not judged, with its own end
// witness, which the record shows (the principal's decision of 2026-12-03;
// on every walk, not only where the tree measures a group, by the owner's
// decision of 2026-12-15, choice A).
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { walkToEndWitnessed } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import {
  EXAMPLES, abortedRecord, judgeOptions, judgeWalk, runWalks, screenStops, walkRecord,
} from './c04_vo_walks.js';

test.describe.configure({ retries: 0 });

// Each attempt's log (vo_attempts.js): every walk record is printed with
// its attempt as soon as it is judged; an attempt that stops before done()
// prints an aborted record, which tool/voiceover_web.py lists as
// incomplete. Nothing is held: each walk is judged and printed whole, and
// no judged row waits on a later step.
const begin = keepAttempts(test, abortedRecord);

for (const [slug, expected] of Object.entries(EXAMPLES)) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    const log = begin(browserName, slug);
    await page.goto(`/#/t/C04/${slug}`, { waitUntil: 'load' });
    await expect(page.getByRole('heading', { name: 'Example', exact: true, level: 2 })).toBeVisible();
    await page.waitForTimeout(600);
    // Walked with its end witness, and judged by the decision of 2026-12-03
    // on a final "end of group" (judgeWalk), which judgeOptions applies on
    // every walk (the owner's decision of 2026-12-15, choice A).
    const { verdict, reason, walks } = await runWalks(
      () => walkToEndWitnessed(page, voiceOver, browserName, 40),
      (stops, reachedEnd, walk) => judgeWalk(walk, expected, screenStops(slug), judgeOptions(slug)),
      { log: (n, stops, judged, walk) => log.print(walkRecord(browserName, slug, n, walk, judged)) });
    expect(verdict, `${slug}, walk ${walks}: ${reason}`).toBe('complete');
    log.done();
  });
}

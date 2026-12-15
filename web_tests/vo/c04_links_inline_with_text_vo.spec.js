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
// is in the transcript. On an example whose last element is inside a group
// on the web (GROUP_END_EXAMPLES), one final "end of group" after the last
// expected stop is recorded and not judged, with its own end witness, which
// the record shows (the principal's decision of 2026-12-03).
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { walkToEndWitnessed } from './vo_helpers.js';
import { EXAMPLES, judgeOptions, judgeWalk, runWalks, screenStops, walkRecord } from './c04_vo_walks.js';

test.describe.configure({ retries: 0 });

for (const [slug, expected] of Object.entries(EXAMPLES)) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    await page.goto(`/#/t/C04/${slug}`, { waitUntil: 'load' });
    await expect(page.getByRole('heading', { name: 'Example', exact: true, level: 2 })).toBeVisible();
    await page.waitForTimeout(600);
    // Walked with its end witness, and judged by the decision of 2026-12-03
    // on a final "end of group" (judgeWalk, GROUP_END_EXAMPLES).
    const { verdict, reason, walks } = await runWalks(
      () => walkToEndWitnessed(page, voiceOver, browserName, 40),
      (stops, reachedEnd, walk) => judgeWalk(walk, expected, screenStops(slug), judgeOptions(slug)),
      { log: (n, stops, judged, walk) => console.log(walkRecord(browserName, slug, n, walk, judged)) });
    expect(verdict, `${slug}, walk ${walks}: ${reason}`).toBe('complete');
  });
}

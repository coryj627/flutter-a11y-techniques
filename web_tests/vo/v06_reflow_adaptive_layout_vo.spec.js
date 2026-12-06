// L4 on web for V06 Reflow and adaptive layout: what VoiceOver on macOS speaks
// for each example. Needs Guidepup's setup and macOS automation
// permissions on the machine. Run through `python3 tool/voiceover_web.py
// V06`, which also writes the transcript.
//
// A copy of S12's s12_hiding_content_vo.spec.js on main (the S08 to S12
// judge update, pull request 222: S16's walk with the positions row and
// the "/" escape), with V06's screens (v06_vo_walks.js, itself a copy of
// s12_vo_walks.js), inside V12's VoiceOver state fixture (V12's
// v12_accessibility_settings_vo.spec.js and v12_vo_state.js, on main since
// pull request 221, copied as v06_vo_state.js).
//
// No test in this file is retried by the runner. The shared config retries
// a failed test twice, and a retry that passes makes the run pass, so a wrong
// reading on the first attempt would be hidden. Each test retries instead,
// itself, only a walk cut short before the end of the screen with every stop
// right so far, or a walk whose capture failed (a stop read as an empty
// phrase, or a move that read nothing new mid-walk) with nothing wrong
// read in it (runWalks, collectWalk, and judgeCollectedWalk in
// v06_vo_walks.js). Every walk must read the whole screen, the title and
// the description, a bad example's defect, the "Example" heading, and every
// expected stop after it, each in its place, and its end must be witnessed
// by a move back and a move forward again: a wrong stop, a failed witness,
// or a walk that reached the end with any expected stop not read, fails the
// test for good, and every try is logged, so every attempt is in the
// transcript.
//
// What is judged is the words and the stops. A layout is not spoken, so no
// V06 defect is heard: the expected lists say each bad example reads as its
// good counterpart. They are predictions from the page's elements and
// Chromium's accessibility tree (the web tree spec), made before any
// recording. The walks are made at the viewport this spec sets, 320 by 640
// CSS pixels, read in the page before each walk.
// Each test opens its example in a page of its own, from a fresh load.
// V06 does not use Guidepup's `voiceOverTest` fixture as it is: it swallows a
// failed `stop()`. This fixture does what that one does (the same start
// options, the same `navigateToWebContent`, from @guidepup/playwright's
// lib/voiceOverTest.js, read) inside withVoiceOverState (v06_vo_state.js),
// which reads the Mac's VoiceOver state with `pgrep -x VoiceOver` before it
// starts, puts that state back after the walk and Guidepup's stop (Guidepup's
// own restart of the user's VoiceOver if it was on, `killall VoiceOver` if it
// was off), reads it again the same way, and fails the test on a failed
// start, stop, or restore, Playwright keeping the walk's own failure beside
// it. Each state is logged on a `V06VOSTATE` line, which the transcript tool
// does not read (its rows are the `V06VO` lines).
import { test as base, expect } from '@playwright/test';
import { voiceOver as guidepupVoiceOver } from '@guidepup/guidepup';
import applicationIds from '@guidepup/playwright/lib/applicationIdMap.js';
import navigation from '@guidepup/playwright/lib/navigateVoiceOverToWebContent.js';
import userVoiceOver from '@guidepup/guidepup/lib/macOS/VoiceOver/startUserVoiceOver.js';
import { quitVoiceOver, voiceOverRunning, withVoiceOverState } from './v06_vo_state.js';
import { VO_HELP, cursorBounds, lastPhrase, phraseForMove, walkToEnd } from './vo_helpers.js';
import {
  EXPECTED_STOPS, collectWalk, judgeCollectedWalk, judgeOptions, positionsText, runWalks, screenStops,
  startText, stopsText, unresolvedText, witnessText,
} from './v06_vo_walks.js';

const test = base.extend({
  voiceOver: async ({ browserName, page }, use, testInfo) => {
    const applicationId = applicationIds.applicationIdMap[browserName];
    if (!applicationId) throw new Error(`Browser ${browserName} is not recognised.`);
    guidepupVoiceOver.navigateToWebContent = ({ capture } = {}) => navigation.navigateVoiceOverToWebContent({
      voiceOver: guidepupVoiceOver, page, applicationId, capture,
    });
    await withVoiceOverState({
      isRunning: () => voiceOverRunning(),
      start: () => guidepupVoiceOver.start({ capture: 'initial' }),
      use: () => use(guidepupVoiceOver),
      stop: () => guidepupVoiceOver.stop(),
      restart: () => userVoiceOver.startUserVoiceOver(),
      quit: () => quitVoiceOver(),
      log: (line) => console.log(`V06VOSTATE ${browserName} ${testInfo.title} | ${line}`),
    });
  },
});

test.describe.configure({ retries: 0 });
// 1.4.10's width: the walks read the examples as they reflow at 320.
test.use({ viewport: { width: 320, height: 640 } });

/**
 * One walk of the screen: walkToEnd with no moves starts it exactly as the
 * shared walk does (from Back, once VoiceOver is quiet), and collectWalk
 * (v06_vo_walks.js) captures the phrase and position on Back first, makes
 * the moves, keeps each stop's cursor position and every unchanged read,
 * and accepts the end only with its witness, a move back and a move forward
 * again. A help message VoiceOver gives for a move, in either wording
 * (VO_HELP), is replaced by the phrase Guidepup logged for it
 * (phraseForMove), as the form techniques' walks do; one that comes anyway
 * is left out by the judge only when it is about the stop before it, at
 * the same position.
 */
async function walkOnce(page, voiceOver, browserName, max = 40) {
  await walkToEnd(page, voiceOver, browserName, 0);
  const capture = async () => {
    let phrase = await lastPhrase();
    if (VO_HELP.test(phrase)) {
      phrase = phraseForMove(phrase, (await voiceOver.lastSpokenPhrase()).replace(/\s+/g, ' ').trim());
    }
    return { phrase, position: await cursorBounds() };
  };
  return collectWalk({
    next: () => voiceOver.next(),
    previous: () => voiceOver.previous(),
    capture,
    // The capture before the first move, on Back, which the first move is
    // compared with like every other.
    start: await capture(),
    max,
  });
}

for (const [slug, expected] of Object.entries(EXPECTED_STOPS)) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    await page.goto(`/#/t/V06/${slug}`, { waitUntil: 'load' });
    await expect(page.getByRole('heading', { name: 'Example', exact: true, level: 2 })).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(600);
    // The width the walk claims, witnessed in the page.
    expect(await page.evaluate(() => window.innerWidth), 'the viewport is 320 CSS pixels wide').toBe(320);
    let latest;
    const { verdict, reason, walks } = await runWalks(
      async () => {
        latest = await walkOnce(page, voiceOver, browserName, 40);
        return latest;
      },
      // A failed end witness is wrong for good, and an unresolved read
      // makes the walk incomplete (judgeCollectedWalk).
      () => judgeCollectedWalk(latest, expected, screenStops(slug), judgeOptions(slug)),
      {
        log: (walk, stops, judged) => {
          // Every try is logged whole, the screen's own stops and any help
          // message included, so that the committed transcript keeps each
          // walk's browser, example, try, and every stop it read, as
          // stopsText writes them: an empty phrase "(empty)", a walk with
          // no stops "(nothing)", and "/" in a stop "\/". Every walk logs
          // its start capture (`<slug>-walk-<n>-start`), the cursor's
          // position at each stop (`-positions`), and its unresolved reads
          // (`-unresolved`, "none" or each); a walk that read its end
          // witness logs it (`-end`). judgeTranscript in v06_vo_walks.js
          // reads them back, and web_tests/v06_reflow_adaptive_layout.spec.js
          // judges the committed transcript again from these rows alone.
          const shown = stopsText(stops);
          console.log(`V06VO ${browserName} ${slug}-walk-${walk} | ${shown} (${judged.verdict}: ${judged.reason})`);
          console.log(`V06VO ${browserName} ${slug}-walk-${walk}-start | ${startText(latest.start)}`);
          console.log(`V06VO ${browserName} ${slug}-walk-${walk}-positions | ${positionsText(latest.positions)}`);
          if (latest.witness) console.log(`V06VO ${browserName} ${slug}-walk-${walk}-end | ${witnessText(latest.witness)}`);
          console.log(`V06VO ${browserName} ${slug}-walk-${walk}-unresolved | ${unresolvedText(latest.unresolved)}`);
        },
      });
    expect(verdict, `${slug}, walk ${walks}: ${reason}`).toBe('complete');
  });
}

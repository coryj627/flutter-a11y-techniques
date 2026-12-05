// L4 on web for V09 Reduced motion and animation control: what VoiceOver on
// macOS speaks for each example. Needs Guidepup's setup and macOS automation
// permissions on the machine. Run through `python3 tool/voiceover_web.py
// V09`, which also writes the transcript.
//
// A copy of V06's v06_reflow_adaptive_layout_vo.spec.js (branch
// v06-reflow-adaptive-layout), itself S12's s12_hiding_content_vo.spec.js on
// main (the S08 to S12 judge update, pull request 222: S16's walk with the
// positions row and the "/" escape), with V09's screens (v09_vo_walks.js,
// V06's v06_vo_walks.js copied), inside V06's VoiceOver state fixture
// (v06_vo_state.js, copied as v09_vo_state.js). V06's 320-pixel viewport
// and its witness are left out: V09 is not about the width, and its walks
// are made at the VoiceOver config's viewport.
//
// No test in this file is retried by the runner. The shared config retries
// a failed test twice, and a retry that passes makes the run pass, so a wrong
// reading on the first attempt would be hidden. Each test retries instead,
// itself, only a walk cut short before the end of the screen with every stop
// right so far, or a walk whose capture failed (a stop read as an empty
// phrase, or a move that read nothing new mid-walk) with nothing wrong
// read in it (runWalks, collectWalk, and judgeCollectedWalk in
// v09_vo_walks.js). Every walk must read the whole screen, the title and
// the description, a bad example's defect, the "Example" heading, and every
// expected stop after it, each in its place, and its end must be witnessed
// by a move back and a move forward again: a wrong stop, a failed witness,
// or a walk that reached the end with any expected stop not read, fails the
// test for good, and every try is logged, so every attempt is in the
// transcript.
//
// What is judged is the words and the stops. Motion is drawn, not spoken,
// so no V09 defect is heard: the expected lists say each bad example reads
// as its good counterpart, but for the button bad-no-pause does not have.
// They are predictions from the page's elements and Chromium's
// accessibility tree (the web tree spec), made before any recording. The
// walks are made with no motion preference emulated, every example moving.
// Each test opens its example in a page of its own, from a fresh load.
// V09 does not use Guidepup's `voiceOverTest` fixture as it is: it swallows a
// failed `stop()`. This fixture does what that one does (the same start
// options, the same `navigateToWebContent`, from @guidepup/playwright's
// lib/voiceOverTest.js, read) inside withVoiceOverState (v09_vo_state.js),
// which reads the Mac's VoiceOver state with `pgrep -x VoiceOver` before it
// starts, puts that state back after the walk and Guidepup's stop (Guidepup's
// own restart of the user's VoiceOver if it was on, `killall VoiceOver` if it
// was off), reads it again the same way, and fails the test on a failed
// start, stop, or restore, Playwright keeping the walk's own failure beside
// it. Each state is logged on a `V09VOSTATE` line, which the transcript tool
// does not read (its rows are the `V09VO` lines).
import { test as base, expect } from '@playwright/test';
import { voiceOver as guidepupVoiceOver } from '@guidepup/guidepup';
import applicationIds from '@guidepup/playwright/lib/applicationIdMap.js';
import navigation from '@guidepup/playwright/lib/navigateVoiceOverToWebContent.js';
import userVoiceOver from '@guidepup/guidepup/lib/macOS/VoiceOver/startUserVoiceOver.js';
import { quitVoiceOver, voiceOverRunning, withVoiceOverState } from './v09_vo_state.js';
import { VO_HELP, cursorBounds, lastPhrase, phraseForMove, walkToEnd } from './vo_helpers.js';
import {
  EXPECTED_STOPS, collectWalk, judgeCollectedWalk, judgeOptions, positionsText, runWalks, screenStops,
  startText, stopsText, unresolvedText, witnessText,
} from './v09_vo_walks.js';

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
      log: (line) => console.log(`V09VOSTATE ${browserName} ${testInfo.title} | ${line}`),
    });
  },
});

test.describe.configure({ retries: 0 });

/**
 * One walk of the screen: walkToEnd with no moves starts it exactly as the
 * shared walk does (from Back, once VoiceOver is quiet), and collectWalk
 * (v09_vo_walks.js) captures the phrase and position on Back first, makes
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
    // Every example opens moving, its button reading "Pause", only when the
    // page is not asked for less motion. The baseline is set here, not left
    // to Playwright's default, and the page's own media query witnesses it
    // (on Codex's review of 9355dca). It is the default this walk was
    // recorded under, so the recording stands. The page is the test's own,
    // so nothing is left to restore.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(`/#/t/V09/${slug}`, { waitUntil: 'load' });
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(false);
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: no-preference)').matches)).toBe(true);
    await expect(page.getByRole('heading', { name: 'Example', exact: true, level: 2 })).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(600);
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
          // witness logs it (`-end`). judgeTranscript in v09_vo_walks.js
          // reads them back, and web_tests/v09_reduced_motion.spec.js
          // judges the committed transcript again from these rows alone.
          const shown = stopsText(stops);
          console.log(`V09VO ${browserName} ${slug}-walk-${walk} | ${shown} (${judged.verdict}: ${judged.reason})`);
          console.log(`V09VO ${browserName} ${slug}-walk-${walk}-start | ${startText(latest.start)}`);
          console.log(`V09VO ${browserName} ${slug}-walk-${walk}-positions | ${positionsText(latest.positions)}`);
          if (latest.witness) console.log(`V09VO ${browserName} ${slug}-walk-${walk}-end | ${witnessText(latest.witness)}`);
          console.log(`V09VO ${browserName} ${slug}-walk-${walk}-unresolved | ${unresolvedText(latest.unresolved)}`);
        },
      });
    expect(verdict, `${slug}, walk ${walks}: ${reason}`).toBe('complete');
  });
}

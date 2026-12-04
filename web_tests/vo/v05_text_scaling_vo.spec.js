// L4 on web for V05 Text scaling: what VoiceOver on macOS speaks
// for each example. Needs Guidepup's setup and macOS automation
// permissions on the machine. Run through `python3 tool/voiceover_web.py
// V05`, which also writes the transcript.
//
// A copy of V03's v03_dark_light_themes_vo.spec.js (pull request 225),
// itself S12's s12_hiding_content_vo.spec.js on main (the S08 to S12 judge
// update, pull request 222: S16's walk with the positions row and the "/"
// escape), with V05's screens (v05_vo_walks.js, a copy of V03's), inside
// V12's VoiceOver state fixture as V03 copied it (v05_vo_state.js). Added
// for V05: the text size the walk claims, the browser's default root font
// size, is witnessed before and after each walk (textSizeWitness).
//
// No test in this file is retried by the runner. The shared config retries
// a failed test twice, and a retry that passes makes the run pass, so a wrong
// reading on the first attempt would be hidden. Each test retries instead,
// itself, only a walk cut short before the end of the screen with every stop
// right so far, or a walk whose capture failed (a stop read as an empty
// phrase, or a move that read nothing new mid-walk) with nothing wrong
// read in it (runWalks, collectWalk, and judgeCollectedWalk in
// v05_vo_walks.js). Every walk must read the whole screen, the title and
// the description, a bad example's defect, the "Example" heading, and every
// expected stop after it, each in its place, and its end must be witnessed
// by a move back and a move forward again: a wrong stop, a failed witness,
// or a walk that reached the end with any expected stop not read, fails the
// test for good, and every try is logged, so every attempt is in the
// transcript.
//
// What is judged is the words and the stops. A text's size is not spoken,
// and a text cut short on the screen is whole in the page, so no V05 defect
// is heard: the expected lists say each bad example reads as its good
// counterpart. They were predictions from the page's elements and
// Chromium's accessibility tree (the web tree spec), made before any
// recording. The walks are made at the browser's default text size: before
// each walk and after it the page's computed root font size must be 16 px
// and the screen's description line one line of the 16 px font, its
// element's height 24 CSS pixels within 2 (textSizeWitness in
// v05_vo_walks.js, whose negative control, the same page at a root font of
// 32 px, is in the web tree spec).
// Each test opens its example in a page of its own, from a fresh load.
// V05 does not use Guidepup's `voiceOverTest` fixture as it is: it swallows a
// failed `stop()`. This fixture does what that one does (the same start
// options, the same `navigateToWebContent`, from @guidepup/playwright's
// lib/voiceOverTest.js, read) inside withVoiceOverState (v05_vo_state.js),
// which reads the Mac's VoiceOver state with `pgrep -x VoiceOver` before it
// starts, puts that state back after the walk and Guidepup's stop (Guidepup's
// own restart of the user's VoiceOver if it was on, `killall VoiceOver` if it
// was off), reads it again the same way, and fails the test on a failed
// start, stop, or restore, Playwright keeping the walk's own failure beside
// it. Each state is logged on a `V05VOSTATE` line, which the transcript tool
// does not read (its rows are the `V05VO` lines).
import { test as base, expect } from '@playwright/test';
import { voiceOver as guidepupVoiceOver } from '@guidepup/guidepup';
import applicationIds from '@guidepup/playwright/lib/applicationIdMap.js';
import navigation from '@guidepup/playwright/lib/navigateVoiceOverToWebContent.js';
import userVoiceOver from '@guidepup/guidepup/lib/macOS/VoiceOver/startUserVoiceOver.js';
import { quitVoiceOver, voiceOverRunning, withVoiceOverState } from './v05_vo_state.js';
import { VO_HELP, cursorBounds, lastPhrase, phraseForMove, walkToEnd } from './vo_helpers.js';
import {
  EXAMPLE_SCREENS, EXPECTED_STOPS, collectWalk, judgeCollectedWalk, judgeOptions, positionsText, runWalks, screenStops,
  startText, stopsText, textSizeReading, textSizeWitness, unresolvedText, witnessText,
} from './v05_vo_walks.js';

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
      log: (line) => console.log(`V05VOSTATE ${browserName} ${testInfo.title} | ${line}`),
    });
  },
});

test.describe.configure({ retries: 0 });

/**
 * One walk of the screen: walkToEnd with no moves starts it exactly as the
 * shared walk does (from Back, once VoiceOver is quiet), and collectWalk
 * (v05_vo_walks.js) captures the phrase and position on Back first, makes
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
    await page.goto(`/#/t/V05/${slug}`, { waitUntil: 'load' });
    // 20 s, not expect's default 5: a cold load timed out for V01 and V02.
    await expect(page.getByRole('heading', { name: 'Example', exact: true, level: 2 }))
      .toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(600);
    // The text size the walk claims, witnessed before it.
    const before = await textSizeReading(page, EXAMPLE_SCREENS[slug][1]);
    console.log(`V05VOSIZE ${browserName} ${slug} before | ${JSON.stringify(before)}`);
    expect(textSizeWitness(before), `${slug}: the default text size before the walk: ${JSON.stringify(before)}`).toBe(true);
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
          // witness logs it (`-end`). judgeTranscript in v05_vo_walks.js
          // reads them back, and web_tests/v05_text_scaling.spec.js
          // judges the committed transcript again from these rows alone.
          const shown = stopsText(stops);
          console.log(`V05VO ${browserName} ${slug}-walk-${walk} | ${shown} (${judged.verdict}: ${judged.reason})`);
          console.log(`V05VO ${browserName} ${slug}-walk-${walk}-start | ${startText(latest.start)}`);
          console.log(`V05VO ${browserName} ${slug}-walk-${walk}-positions | ${positionsText(latest.positions)}`);
          if (latest.witness) console.log(`V05VO ${browserName} ${slug}-walk-${walk}-end | ${witnessText(latest.witness)}`);
          console.log(`V05VO ${browserName} ${slug}-walk-${walk}-unresolved | ${unresolvedText(latest.unresolved)}`);
        },
      });
    // And after it: nothing changed the text size while VoiceOver walked.
    const after = await textSizeReading(page, EXAMPLE_SCREENS[slug][1]);
    console.log(`V05VOSIZE ${browserName} ${slug} after | ${JSON.stringify(after)}`);
    expect(textSizeWitness(after), `${slug}: the default text size after the walk: ${JSON.stringify(after)}`).toBe(true);
    expect(verdict, `${slug}, walk ${walks}: ${reason}`).toBe('complete');
  });
}

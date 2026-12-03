// L4 on web for S17 Text direction and RTL layout: what VoiceOver on macOS
// speaks for each example. Needs Guidepup's setup and macOS automation
// permissions on the machine. Run through `python3 tool/voiceover_web.py
// S17`, which also writes the transcript.
//
// No test in this file is retried by the runner. The shared config retries
// a failed test twice, and a retry that passes makes the run pass, so a wrong
// reading on the first attempt would be hidden. Each test retries instead,
// itself, only a walk whose capture failed (a stop read as an empty phrase,
// or an unresolved read, a gap) with nothing wrong read in it (runWalks and
// judgeWalk in s17_vo_walks.js). Every walk must read the whole screen, the
// title and the description, the "Example" heading, and every expected stop
// after it, each in its place: a wrong stop, before a gap or after it, a
// walk that reached the end with any expected stop not read, a walk that ran
// out of moves, or a failed end witness, fails the test for good, and every
// try is logged, so every attempt is in the transcript.
//
// The expected lists (EXPECTED_STOPS in s17_vo_walks.js) were written as
// predictions from the document's order, measured by the web tree spec,
// before any recording; the recording of 2026-11-27 read them exactly. Every walk is
// logged whole, so that the web tree spec can judge the committed
// transcript again (judgeTranscript).
//
// S17 does not use Guidepup's `voiceOverTest` fixture as it is: it swallows
// a failed `stop()`. This fixture does what that one does (the same start
// options, the same `navigateToWebContent`, from @guidepup/playwright's
// lib/voiceOverTest.js, read) inside withVoiceOverState (s17_vo_state.js,
// V12's), which reads the Mac's VoiceOver state with `pgrep -x VoiceOver`
// before it starts, puts that state back after the walk and Guidepup's stop
// (Guidepup's own restart of the user's VoiceOver if it was on, `killall
// VoiceOver` if it was off), reads it again the same way, and fails the
// test on a failed start, stop, or restore, Playwright keeping the walk's
// own failure beside it. Each state is logged on an `S17VOSTATE` line, which
// the transcript does not take.
import { test as base, expect } from '@playwright/test';
import { voiceOver as guidepupVoiceOver } from '@guidepup/guidepup';
import applicationIds from '@guidepup/playwright/lib/applicationIdMap.js';
import navigation from '@guidepup/playwright/lib/navigateVoiceOverToWebContent.js';
import userVoiceOver from '@guidepup/guidepup/lib/macOS/VoiceOver/startUserVoiceOver.js';
import { quitVoiceOver, voiceOverRunning, withVoiceOverState } from './s17_vo_state.js';
import { VO_HELP, cursorBounds, lastPhrase, phraseForMove, walkToEnd } from './vo_helpers.js';
import {
  EXPECTED_STOPS, NO_STOPS, collectWalk, helpAfterStop, judgeCollectedWalk, judgeOptions, runWalks, screenStops,
  unresolvedText,
  walkRowStops, witnessText,
} from './s17_vo_walks.js';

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
      log: (line) => console.log(`S17VOSTATE ${browserName} ${testInfo.title} | ${line}`),
    });
  },
});

test.describe.configure({ retries: 0 });

const EXAMPLES = EXPECTED_STOPS;

/**
 * One walk of the screen: walkToEnd (vo_helpers.js) with no moves starts it
 * exactly as the shared walk does (from Back, once VoiceOver is quiet), and
 * collectWalk (s17_vo_walks.js) moves on from there, keeping each stop's
 * cursor position, and accepts the end only with its witness, a move back
 * and a move forward again. A help message VoiceOver gives for a move is
 * replaced by the phrase Guidepup logged for it (phraseForMove), as the
 * form techniques' walks do.
 */
async function walkOnce(page, voiceOver, browserName) {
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
    max: 40,
  });
}

for (const [slug, expected] of Object.entries(EXAMPLES)) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    await page.goto(`/#/t/S17/${slug}`, { waitUntil: 'load' });
    await expect(page.getByRole('heading', { name: 'Example', exact: true, level: 2 })).toBeVisible();
    await page.waitForTimeout(600);
    let current;
    const { verdict, reason, walks } = await runWalks(
      async () => {
        current = await walkOnce(page, voiceOver, browserName);
        return current;
      },
      // A help message that comes anyway is left out by the judge only when
      // it is about the stop before it, at the same position; a failed end
      // witness is wrong for good (judgeCollectedWalk, judgeWalk).
      () => judgeCollectedWalk(current, expected, screenStops(slug), judgeOptions(slug)),
      {
        log: (walk, stops, judged) => {
          // Every try is logged whole, as it was captured, the screen's own
          // stops included, as S12's spec logs it, so that the transcript
          // keeps each walk's identity: its browser, its example, its try,
          // and the title, description, and heading it read. Every stop is
          // on the row, a help message included (walkRowStops), an empty
          // phrase written "(empty)", and a walk with no stops "(nothing)";
          // what was captured before the first move is on its own row,
          // `<slug>-walk-<n>-start`, and the cursor's position at each stop
          // on another,
          // `<slug>-walk-<n>-positions`, so that a help message is left out
          // again by the same rule (helpAfterStop) when the transcript is
          // judged. A walk that read its end witness logs it,
          // `<slug>-walk-<n>-end`, and every walk logs its unresolved reads,
          // `<slug>-walk-<n>-unresolved` ("none" or each). judgeTranscript in
          // s17_vo_walks.js reads them back and judges every walk again with
          // judgeWalk, and web_tests/s17_text_direction_rtl.spec.js judges
          // the committed transcript from these rows alone.
          const shown = walkRowStops(current);
          const left = stops.filter((_, i) => helpAfterStop(stops, current.positions, i)).length;
          const note = left ? ` [${left} help message${left > 1 ? 's' : ''} left out by position]` : '';
          const row = `S17VO ${browserName} ${slug}-walk-${walk}`;
          console.log(`${row} | ${shown} (${judged.verdict}: ${judged.reason}${note})`);
          console.log(`${row}-start | "${current.start.phrase}" at ${current.start.position}`);
          console.log(`${row}-positions | ${current.positions.join(' / ') || NO_STOPS}`);
          if (current.witness) console.log(`${row}-end | ${witnessText(current.witness)}`);
          console.log(`${row}-unresolved | ${unresolvedText(current.unresolved)}`);
        },
      });
    expect(verdict, `${slug}, walk ${walks}: ${reason}`).toBe('complete');
  });
}

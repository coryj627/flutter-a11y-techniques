// L4 on web for S17 Text direction and RTL layout: what VoiceOver on macOS
// speaks for each example. Needs Guidepup's setup and macOS automation
// permissions on the machine. Run through `python3 tool/voiceover_web.py
// S17`, which also writes the transcript.
//
// No test in this file is retried by the runner. The shared config retries
// a failed test twice, and a retry that passes makes the run pass, so a wrong
// reading on the first attempt would be hidden. Each test retries instead,
// itself, only a walk cut short before the end of the screen with every stop
// right so far, or a walk whose capture failed (a stop read as an empty
// phrase) with nothing wrong read in it (runWalks and judgeExampleWalk in
// s17_vo_walks.js, S08's judge). Every walk must read the whole screen, the
// title and the description, the "Example" heading, and every expected stop
// after it, each in its place: a wrong stop, or a walk that reached the end
// with any expected stop not read, fails the test for good, and every try
// is logged, so every attempt is in the transcript.
//
// The expected lists (EXPECTED_STOPS in s17_vo_walks.js) were written as
// predictions from the document's order, measured by the web tree spec,
// before any recording; the recording of 2026-11-27 read them exactly. Every walk is
// logged whole, so that the web tree spec can judge the committed
// transcript again (judgeTranscript).
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { VO_HELP, cursorBounds, lastPhrase, phraseForMove, walkToEnd } from './vo_helpers.js';
import { EXPECTED_STOPS, helpAfterStop, judgeExampleWalk, runWalks, screenStops } from './s17_vo_walks.js';

test.describe.configure({ retries: 0 });

const EXAMPLES = EXPECTED_STOPS;

/**
 * walkToEnd (vo_helpers.js), keeping the cursor's position at each stop, so
 * that the judge can tie a help message to the stop before it. walkToEnd
 * returns no positions, so the walk is made here: walkToEnd with no moves
 * starts it exactly as the shared walk does (from Back, once VoiceOver is
 * quiet), and the moves follow its rule (stopsToEnd in vo_logic.js: a move
 * is a stop when the cursor moved or a new phrase was spoken; two moves in
 * a row that do neither are the end), with `loggedForHelp` as the form
 * techniques use it (phraseForMove). The one difference is that each
 * stop's position is kept. Resolves to `{ stops, positions, reachedEnd }`.
 */
async function walkWithPositions(page, voiceOver, browserName, max = 40) {
  await walkToEnd(page, voiceOver, browserName, 0);
  const stops = [];
  const positions = [];
  let position = await cursorBounds();
  let unmoved = 0;
  for (let i = 0; i < max; i++) {
    await voiceOver.next();
    let phrase = await lastPhrase();
    if (VO_HELP.test(phrase)) {
      phrase = phraseForMove(phrase, (await voiceOver.lastSpokenPhrase()).replace(/\s+/g, ' ').trim());
    }
    const now = await cursorBounds();
    const spokeAnew = phrase !== '' && stops.length > 0 && phrase !== stops[stops.length - 1];
    if (now === position && !spokeAnew) {
      unmoved++;
      if (unmoved === 2) return { stops, positions, reachedEnd: true };
      continue;
    }
    unmoved = 0;
    position = now;
    stops.push(phrase);
    positions.push(now);
  }
  return { stops, positions, reachedEnd: false };
}

for (const [slug, expected] of Object.entries(EXAMPLES)) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    await page.goto(`/#/t/S17/${slug}`, { waitUntil: 'load' });
    await expect(page.getByRole('heading', { name: 'Example', exact: true, level: 2 })).toBeVisible();
    await page.waitForTimeout(600);
    let positions;
    const { verdict, reason, walks } = await runWalks(
      // A help message VoiceOver gives for a move is replaced by the phrase
      // Guidepup logged for it (phraseForMove), as the form techniques'
      // walks do; one that comes anyway is left out by the judge only when
      // it is about the stop before it, at the same position.
      async () => {
        const walk = await walkWithPositions(page, voiceOver, browserName, 40);
        positions = walk.positions;
        return walk;
      },
      (stops, reachedEnd) => judgeExampleWalk(stops, reachedEnd, expected, screenStops(slug), positions),
      {
        log: (walk, stops, judged) => {
          // Every walk is shown whole, the screen's title, its lines, and
          // the "Example" heading included, with the browser, the example,
          // and the attempt, so that judgeTranscript (s17_vo_walks.js) can
          // judge the committed transcript again from it. A help message
          // the judge left out by the cursor's position is taken out here
          // too, so the row judges the same with no positions.
          const kept = stops.filter((_, i) => !helpAfterStop(stops, positions, i));
          const shown = kept.join(' / ') || '(nothing)';
          const left = stops.length - kept.length;
          const note = left ? ` [${left} help message${left > 1 ? 's' : ''} left out by position]` : '';
          console.log(`S17VO ${browserName} ${slug}-walk-${walk} | ${shown} (${judged.verdict}: ${judged.reason}${note})`);
        },
      });
    expect(verdict, `${slug}, walk ${walks}: ${reason}`).toBe('complete');
  });
}

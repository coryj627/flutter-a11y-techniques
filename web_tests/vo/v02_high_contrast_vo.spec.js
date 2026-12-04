// L4 on web for V02 High contrast preference: what VoiceOver on macOS speaks for
// each example. Needs Guidepup's setup and macOS automation permissions on
// the machine. Run through `python3 tool/voiceover_web.py V02`, which also
// writes the transcript.
//
// No test in this file is retried by the runner. The shared config retries
// a failed test twice, and a retry that passes makes the run pass, so a wrong
// reading on the first attempt would be hidden. Each test walks again
// instead, itself, only a walk with nothing wrong read in it whose capture
// failed: a stop read as an empty phrase, or an unresolved read, a move that
// read nothing new mid-walk (runWalks, collectWalk, and judgeCollectedWalk
// in v02_vo_walks.js, S16's with the S08 to S12 judge update). Such a walk
// never passes, and at most three walks are made. Every walk must read the
// whole screen, the title and the description (and a bad example's
// defect), the "Example" heading, and every expected stop after it, each in
// its place, and its end must be witnessed by a move back and a move
// forward again. A stop past the last expected one, a wrong stop before or
// across an unresolved read, a failed witness, a walk that ran out of moves,
// or one that reached the end with an expected stop not read, fails the test
// for good, and no later walk is made. Every try is logged with its start
// capture, the cursor's position at each stop, its unresolved reads, and its
// end witness, so every attempt is in the transcript.
//
// VoiceOver's help message, in either wording ("You are currently on ..."
// or "You are currently in ...", VO_HELP in v02_vo_walks.js), is left out
// only at the position of a stop already judged whose spoken role is the
// one it names (helpAfterStop); it stays in the logged row, and the web tree
// spec's judgeTranscript leaves it out by the same rule, from the positions
// row. That rule is tested only on made-up walks.
//
// The text fields (V01's rules, the header of v02_vo_walks.js): each field
// is one stop judged by its field pattern; such a field read again in
// another form at exactly its position is a re-read, not a stop, kept in
// the walk's row and marked on its positions row; and when the last stop is
// a field, the end witness's move forward may read "" or another form of it
// at exactly its position, and its move back may read the stop before the
// last in its other form only when that stop is a field, at exactly its
// position. Every other stop is judged as before.
//
// Every phrase is recorded with its white space made single spaces
// (spokenText): the Cupertino fields' names hold a line break, and a line
// break would cut a logged row in two (tool/voiceover_web.py reads each to
// the end of its line).
//
// VoiceOver's last phrase is text, and a colour is drawn, not spoken: no
// V02 defect is in what is judged, which is the words and the stops. The
// expected lists are predictions (v02_vo_walks.js says from what). The
// browser's colour scheme and forced colours here are Playwright's
// defaults, light and none, whatever the Mac's are: the request for more
// contrast is off.
// Each test opens its example in a page of its own, from a fresh load, so
// that nothing one example does reaches another.
//
// V02 does not use Guidepup's `voiceOverTest` fixture as it is: it swallows a
// failed `stop()`. This fixture, V01's copy of V12's
// (web_tests/vo/v01_colour_contrast_vo.spec.js and
// v12_accessibility_settings_vo.spec.js, V01's on its branch, V12's on main), does what that one does (the same
// start options, the same `navigateToWebContent`, from @guidepup/playwright's
// lib/voiceOverTest.js, read) inside withVoiceOverState (v02_vo_state.js),
// which reads the Mac's VoiceOver state with `pgrep -x VoiceOver` before it
// starts, puts that state back after the walk and Guidepup's stop (Guidepup's
// own restart of the user's VoiceOver if it was on, `killall VoiceOver` if it
// was off), reads it again the same way, and fails the test on a failed
// start, stop, or restore, Playwright keeping the walk's own failure beside
// it. Each state is logged on a `V02VOSTATE` line, which the transcript tool
// does not read (its rows are the `V02VO` lines).
import { test as base, expect } from '@playwright/test';
import { voiceOver as guidepupVoiceOver } from '@guidepup/guidepup';
import applicationIds from '@guidepup/playwright/lib/applicationIdMap.js';
import navigation from '@guidepup/playwright/lib/navigateVoiceOverToWebContent.js';
import userVoiceOver from '@guidepup/guidepup/lib/macOS/VoiceOver/startUserVoiceOver.js';
import { quitVoiceOver, voiceOverRunning, withVoiceOverState } from './v02_vo_state.js';
import { cursorBounds, lastPhrase, walkToEnd } from './vo_helpers.js';
import { decodePng } from './v02_png.js';
import {
  EXPECTED_STOPS, VO_HELP, collectWalk, judgeCollectedWalk, judgeOptions, runWalks, screenStops, spokenText, walkLogLines,
  wholeScreen,
} from './v02_vo_walks.js';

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
      log: (line) => console.log(`V02VOSTATE ${browserName} ${testInfo.title} | ${line}`),
    });
  },
});

test.describe.configure({ retries: 0 });

/**
 * One walk of the screen: walkToEnd with no moves starts it exactly as the
 * shared walk does (from Back, once VoiceOver is quiet), and collectWalk
 * (v02_vo_walks.js) captures the phrase and position on Back first, makes
 * the moves, keeps each stop's cursor position and every unchanged read,
 * and accepts the end only with its witness, a move back and a move forward
 * again. A help message VoiceOver gives for a move, in either wording, is
 * replaced by the phrase Guidepup logged for it, the rule of phraseForMove
 * in vo_logic.js (which on main knows only the first wording); one that
 * comes anyway is left out by the judge only when it is about the stop
 * before it, at the same position. `whole` is the screen's whole expected
 * list (wholeScreen), from which collectWalk knows the marked text fields.
 */
async function walkOnce(page, voiceOver, browserName, whole, max = 40) {
  await walkToEnd(page, voiceOver, browserName, 0);
  const capture = async () => {
    let phrase = spokenText(await lastPhrase());
    if (VO_HELP.test(phrase)) phrase = spokenText(await voiceOver.lastSpokenPhrase());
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
    whole,
  });
}

/** The page's light colour: the app's scheme's surface, which forced colours do not change. */
const LIGHT_PAGE = 0xFBF8FF;
const hex = (c) => `#${c.toString(16).padStart(6, '0').toUpperCase()}`;

/** The media queries the walk's claims rest on. */
const mediaOf = (page) => page.evaluate(() => ({
  scheme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  forced: matchMedia('(forced-colors: active)').matches ? 'active' : 'none',
  more: matchMedia('(prefers-contrast: more)').matches,
}));

/** The page's colour as drawn: the bottom right of the viewport, where nothing else is drawn. */
async function drawnPage(page) {
  const s = decodePng(await page.screenshot());
  return s.at(s.width - 3, s.height - 3);
}

/**
 * The appearance and the preference the walk claims (light, no forced
 * colours, no contrast preference: the request for more contrast off),
 * set, not left to Playwright's defaults, and witnessed on the rendered
 * page before the walk: the media queries match, and the page is drawn in
 * the light page colour (the reviews of V01 and V03, 2026-12-03). Put back
 * after the walk, pass or fail, and checked. Logged on a `V02VOMEDIA`
 * line, which the transcript tool does not read.
 */
async function withClaimedAppearance(page, log, walk) {
  const was = await mediaOf(page);
  await page.emulateMedia({ colorScheme: 'light', forcedColors: 'none', contrast: 'no-preference' });
  try {
    expect(await mediaOf(page), 'the media queries the walk claims').toEqual({ scheme: 'light', forced: 'none', more: false });
    await expect.poll(async () => hex(await drawnPage(page)), { message: 'the page is drawn light' }).toBe(hex(LIGHT_PAGE));
    log(`set: light, forced colours none, no contrast preference; drawn page ${hex(await drawnPage(page))}`);
    await walk();
  } finally {
    await page.emulateMedia({ colorScheme: was.scheme, forcedColors: was.forced, contrast: was.more ? 'more' : 'no-preference' });
    const back = await mediaOf(page);
    log(`put back: ${JSON.stringify(back)} (was ${JSON.stringify(was)})`);
    expect(back, 'the media queries are back as they were').toEqual(was);
  }
}

for (const [slug, expected] of Object.entries(EXPECTED_STOPS)) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    await page.goto(`/#/t/V02/${slug}`, { waitUntil: 'load' });
    await expect(page.getByRole('heading', { name: 'Example', exact: true, level: 2 })).toBeVisible();
    await page.waitForTimeout(600);
    await withClaimedAppearance(page, (line) => console.log(`V02VOMEDIA ${browserName} ${slug} | ${line}`), async () => {
      let latest;
      const { verdict, reason, walks } = await runWalks(
        async () => {
          latest = await walkOnce(page, voiceOver, browserName, wholeScreen(expected, screenStops(slug)), 40);
          return latest;
        },
        // A failed end witness is wrong for good, and an unresolved read
        // makes the walk incomplete (judgeCollectedWalk).
        () => judgeCollectedWalk(latest, expected, screenStops(slug), judgeOptions(slug)),
        {
          log: (walk, stops, judged) => {
            // Every try is logged whole (walkLogLines), the screen's own stops
            // and any help message included, so that the committed transcript
            // keeps each walk's browser, example, try, and every stop it
            // read, as stopsText writes them: an empty phrase "(empty)", a
            // walk with no stops "(nothing)", and "/" in a stop "\/". Every
            // walk logs its start capture (`<slug>-walk-<n>-start`), the
            // cursor's position at each stop (`-positions`), and its
            // unresolved reads (`-unresolved`, "none" or each), a re-read's
            // position marked "re-read" on the positions row; a walk that
            // read its end witness logs it (`-end`). judgeTranscript in
            // v02_vo_walks.js reads them back, and
            // web_tests/v02_high_contrast.spec.js judges the committed
            // transcript again from these rows alone, and the lines' way
            // through tool/voiceover_web.py on made-up walks.
            for (const line of walkLogLines(browserName, slug, walk, judged, latest)) console.log(line);
          },
        });
      expect(verdict, `${slug}, walk ${walks}: ${reason}`).toBe('complete');
    });
  });
}

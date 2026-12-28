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
// itself, up to three walks, and only a walk that is incomplete with nothing
// wrong read in it: one with a stop read as an empty phrase, a move that
// read nothing new mid-walk, a notification, a side of the end witness on
// which no words were heard, a cursor that was lost at the end, a call that
// failed or had no end, three silent moves, or a page that was not read
// again after it (runWalks, collectWalk, and judgeExample in
// v06_vo_walks.js). The walk that passes must read the whole screen, the title and
// the description, a bad example's defect, the "Example" heading, and every
// expected stop after it, each in its place, and its end must be witnessed
// by a move back and a move forward again (on bad-scroll-row in Chromium by
// "end of group" and the page itself: closesAtStart; the last tab said again in
// other words at the same place is no stop of its own: tabAgain): a wrong stop, a witness
// that read other words or stood at another place, or a walk that reached the
// end with an expected stop missing and no lost read that can account for
// it, fails the test for good, and every try is logged, so every attempt is in the
// transcript.
//
// What is judged is the words and the stops. A layout is not spoken, so no
// V06 defect is heard: the expected lists say each bad example reads as its
// good counterpart, but for the rail's destinations (buttons before the
// page, where the bar's are tabs after it). The recording of 2026-12-25
// (docs/evidence/V06/voiceover-web.md) read all of them. The walks are made
// at the viewport this spec sets, 320 by 640 CSS pixels, read in the page
// before each walk.
// Each test opens its example in a browser of its own, and each walk begins
// with a fresh load. Before VoiceOver is sent anything, and once more after the
// walk's last move, the page's whole accessibility snapshot is read
// (Playwright's ariaSnapshot) and must be the example's (EXPECTED_PAGES):
// another page fails the test, whatever else happened, one without the
// "Example" heading and one of another width included. Only a page that was
// still loading, or could not be read, ends the try alone (openedPage).
// VoiceOver takes the pointer along, onto Back too, whose tooltip then opens
// and is on the page: before each snapshot the pointer is moved away and the
// tooltip is waited for (pageReads). One that stays leaves the page not read.
//
// Every awaited call has an end (v06_vo_session.js): one that fails or hangs
// stops the walk or the press in its time (20 s for most, 60 s for a wait for
// VoiceOver to finish, 150 s for VoiceOver's start, and between 10 s and 90 s
// for the others), in fixed words, incomplete
// unless what it had heard is wrong, and the next try gets a new browser and
// a new VoiceOver. What happens is written to
// build/evidence/V06/voiceover-web-progress.log as it happens. A start or a
// stop of VoiceOver that was given up goes on: it is waited for, with an end,
// before VoiceOver is started again and before its state is put back.
//
// A macOS notification read while the walks run is written as fixed words
// (v06_vo_notifications.js), as far as it can be told as one: read the
// transcript whole before it is committed.
//
// Each command to VoiceOver waits until VoiceOver has given its help for the
// stop before, or for a limit made from that stop's length (speech_end.js,
// used by voiceOverWalks in v06_vo_walks.js); a wait that ended at its limit
// is noted in build/evidence/V06/voiceover-web-waits.log and fails nothing.
//
// good-scrolling-table's walk only passes over its two buttons. After it the
// page is loaded again, and compared again, and each button is pressed with VoiceOver's own
// activation, the table's place read before and after (v06_vo_presses.js).
//
// V06 does not use Guidepup's `voiceOverTest` fixture as it is: it swallows a
// failed `stop()`. This fixture does what that one does (the same start
// options, from @guidepup/playwright's lib/voiceOverTest.js, read) inside withVoiceOverState (v06_vo_state.js),
// which reads the Mac's VoiceOver state with `pgrep -x VoiceOver` before the
// test's body, where the first walk starts VoiceOver, puts that state back after the walk and Guidepup's stop (Guidepup's
// own restart of the user's VoiceOver if it was on, `killall VoiceOver` if it
// was off), reads it again the same way, and fails the test on a failed
// stop or restore (a start that failed is a try that stopped), Playwright keeping the walk's own failure beside
// it. Each state is logged on a `V06VOSTATE` line, which the transcript tool
// does not read (its rows are the `V06VO` lines).
import { test as base, expect } from '@playwright/test';
import { voiceOver as guidepupVoiceOver } from '@guidepup/guidepup';
import userVoiceOver from '@guidepup/guidepup/lib/macOS/VoiceOver/startUserVoiceOver.js';
import { quitVoiceOver, voiceOverRunning, withVoiceOverState } from './v06_vo_state.js';
import { READ_EVERY_MS, activateBrowser, cursorBounds, lastPhrase } from './vo_helpers.js';
import { longestWait, speechEnd, waitLog } from './speech_end.js';
import {
  EXAMPLE_SCREENS, EXPECTED_STOPS, TOOLTIP_MS, judgeExample, openedPage, pageReads, pageText, positionsText, runWalks,
  startText, stopsText, unresolvedText, voiceOverWalks, waitedTexts, witnessText,
} from './v06_vo_walks.js';
import { ASKS_MS, CALL_MS, WAIT_MS, bounds, browserSession, heldCalls, kindOf, letGo, progressLog } from './v06_vo_session.js';
import { PRESS_EXAMPLE, PRESS_TRIES, pressKey, pressText, readTable, tableArgs } from './v06_vo_presses.js';

/** What happens, as it happens: the runner's own output is lost with a run that is stopped. */
const progress = progressLog('V06');

/** How long VoiceOver may take to start, and to stop: Guidepup's own ends, two tries each. */
const START_MS = 150_000;
const STOP_MS = 90_000;
/** How long the owner's own VoiceOver may take to come back. */
const RESTART_MS = 60_000;
/** How long one that was given up is still waited for, each time, before VoiceOver is started, stopped or read. */
const SETTLE_MS = 30_000;
/** How long the browser may take to start. */
const LAUNCH_MS = 90_000;
/**
 * The most that putting VoiceOver back takes (withVoiceOverState): two rounds
 * of a stop, three waits for what was given up and one restart, a restart
 * more, and 15 s twice for the state with each restart; and a minute.
 */
const PUT_BACK_MS = 2 * (STOP_MS + 3 * SETTLE_MS) + 3 * (RESTART_MS + 30_000) + 60_000;
/**
 * The `session` fixture's own time, 800 s. Playwright 1.65 gives a fixture
 * with a `timeout` one budget for its set-up and its clean-up together
 * (workerProcessEntry.js: Fixture, TimeoutManager), apart from the test's: the
 * body's time does not count in it, and test.setTimeout() does not change
 * it. Without one, the set-up has the config's 180 s, since the test's
 * own limit is set in its body. And a fixture whose set-up runs out of time
 * is not cleaned up at all, nor waited for; nor is one that is told to stop
 * during its set-up. So VoiceOver is started in the body (`ready`), when
 * putting it back is sure to run, and this covers a browser that is given up
 * only at its end, the body's last call to VoiceOver, and then all of the putting back. Used up only if
 * everything hangs.
 */
const SESSION_MS = LAUNCH_MS + 10_000 + ASKS_MS + PUT_BACK_MS;

const test = base.extend({
  // The test's browser and VoiceOver (browserSession in v06_vo_session.js):
  // not Playwright's `page`, whose context the runner closes with no end but
  // the test's own limit.
  session: [async ({ browserName, playwright }, use, testInfo) => {
    const say = (line) => {
      console.log(line);
      progress(line);
    };
    const title = `${browserName} ${testInfo.title}`;
    const onStop = (what, error) => {
      session.stopped();
      progress(`${title}: ${what}${error ? `: ${kindOf(error)}` : ''}`);
    };
    // Every call but the reads and the pauses between them, some 20 a second.
    const onCall = (what) => {
      if (!/^(?:reading|the wait|waiting for VoiceOver to)/.test(what)) progress(`${title}: ${what}`);
    };
    const bound = bounds({ onStop, onCall });
    // One that is given up goes on, and may turn VoiceOver on or off late.
    const held = heldCalls({ ms: SETTLE_MS });
    const voiceOver = {
      start: held.hold('starting VoiceOver', () => guidepupVoiceOver.start({ capture: 'initial' })),
      stop: held.hold('stopping VoiceOver', () => guidepupVoiceOver.stop()),
      settle: held.settle,
    };
    const session = browserSession({
      browserType: playwright[browserName], voiceOver, bound, launchMs: LAUNCH_MS, log: (line) => progress(`${title}: ${line}`),
    });
    progress(`${title}: begins`);
    try {
      // One that does not start is started anew by the first attempt.
      await session.launch().catch(() => {});
      await withVoiceOverState({
        isRunning: () => voiceOverRunning(),
        use: async () => {
          try {
            await use({ session, voiceOver: guidepupVoiceOver, say, onStop, onCall });
          } finally {
            // Before VoiceOver is stopped: a body that goes on asks it nothing more.
            await session.finish();
          }
        },
        // With no start ever asked for there is nothing to stop.
        stop: async () => (session.asked ? bound('stopping VoiceOver', voiceOver.stop, STOP_MS)() : undefined),
        restart: bound('starting VoiceOver again', held.hold('starting VoiceOver again', () => userVoiceOver.startUserVoiceOver()), RESTART_MS),
        settle: held.settle,
        quit: () => quitVoiceOver(),
        log: (line) => say(`V06VOSTATE ${browserName} ${testInfo.title} | ${line}`),
      });
    } finally {
      await session.close();
      progress(`${title}: over, ${testInfo.status}`);
    }
  }, { timeout: SESSION_MS }],
});

test.describe.configure({ retries: 0 });
// 1.4.10's width: the walks read the examples as they reflow at 320.
test.use({ viewport: { width: 320, height: 640 } });

/** Waits for the example's screen, as every walk starts from it: within SHOWN_MS. */
async function shown(page) {
  await expect(page.getByRole('heading', { name: 'Example', exact: true, level: 2 })).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(600);
}
const SHOWN_MS = 30_000;

/** How long the start's click and focus may wait for their element, as a lookup, not as speech. */
const LOOKUP_MS = 10_000;

/**
 * The most one walk of `slug` takes: its waits at their limits, the lookups of
 * its click and focus, and half a second a command to send it and read the
 * cursor's place.
 */
const walkMs = (slug) => longestWait(waitedTexts(slug)) + 2 * LOOKUP_MS + 500 * waitedTexts(slug).length;

/**
 * The most one try of the two presses takes: 20 s for the load, the start's
 * two commands with their lookups, and four captures (each button reached and
 * pressed), each of 12 s at most (`listen`) and then its wait.
 */
const PRESS_TRY_MS = 20_000 + 2 * LOOKUP_MS + longestWait(waitedTexts(PRESS_EXAMPLE).slice(0, 2))
  + 4 * (12_000 + longestWait(['Scroll right button group']));

/**
 * The most that stopping an attempt and making it anew takes: the longest a
 * call or a wait may last, the page read again after it (the pointer moved, a
 * snapshot, and Back's tooltip waited for), what was given up, VoiceOver's stop and start, the
 * browser's end and start, and the page: its load, its screen, and what is
 * read of it.
 */
const SNAPSHOT_MS = 2 * CALL_MS + TOOLTIP_MS;
const RENEW_MS = Math.max(CALL_MS, WAIT_MS) + SNAPSHOT_MS + 2 * SETTLE_MS + STOP_MS + START_MS + 2 * 10_000 + LAUNCH_MS + 60_000 + SHOWN_MS + SNAPSHOT_MS + CALL_MS;

/**
 * The time limit of a test's body, there to catch what has no end of its own
 * (the fixture's set-up and clean-up have theirs, SESSION_MS): 190 s for
 * VoiceOver's first start and the page, three walks, and for the table three tries
 * of its presses, each made anew at worst. For the table 190 s, 3 x (322 s and
 * 680 s) and 3 x (154 s and 680 s), 95 minutes; for the longest of the others,
 * bad-extended-rail, 190 s and 3 x (197 s and 680 s), 47 minutes.
 * With every help given, a right first walk takes some 50 to 100 s, and a
 * call that hangs stops it within a minute (v06_vo_session.js).
 */
const limitMs = (slug) => 40_000 + START_MS + 3 * (walkMs(slug) + RENEW_MS)
  + (slug === PRESS_EXAMPLE ? PRESS_TRIES * (PRESS_TRY_MS + RENEW_MS) : 0);

/** Guidepup returns once the key is sent, and reads nothing: only `end.readPhrase` reads VoiceOver. */
const SENT = { capture: false };

/**
 * How a test's page is opened and read, each call with its end: `load()` gives
 * the session the example's page, loaded anew, `shown()` waits for its screen,
 * and `width()` and `snapshot()` read it (pageReads).
 */
const pageOf = (made, slug) => {
  const { session } = made;
  const bound = bounds(made);
  const open = async (page) => {
    if (page.url() === 'about:blank') await page.goto(`/#/t/V06/${slug}`, { waitUntil: 'load' });
    else await page.reload({ waitUntil: 'load' });
  };
  return {
    load: () => session.ready(open, open),
    shown: bound('waiting for the example\'s screen', () => shown(session.page), SHOWN_MS),
    ...pageReads({ slug, page: () => session.page, bound }),
  };
};

/**
 * The walks and the presses (voiceOverWalks in v06_vo_walks.js, which sends
 * each command once VoiceOver has finished with the one before, and gives
 * each awaited call an end): every awaited call is made here and passed in.
 * The start is the shared walks' (startAtBack in vo_helpers.js): a real click
 * on inert text, since the browser can come up with focus in its own toolbar,
 * then DOM focus on Back. `session.page` is read at each call, since an
 * attempt that stopped is followed by a new browser. What asks VoiceOver, or
 * brings the browser to the front, goes through `session.asks`: a body that goes
 * on once the test is over does neither.
 */
const walksOf = ({ session, voiceOver, onStop, onCall }, browserName, slug) => voiceOverWalks({
  title: EXAMPLE_SCREENS[slug][0],
  end: speechEnd({ readPhrase: session.asks('reading VoiceOver\'s last phrase', lastPhrase), note: letGo(waitLog('V06', `${browserName} ${slug}`)) }),
  onStop,
  onCall,
  wait: () => session.page.waitForTimeout(READ_EVERY_MS),
  front: session.asks('bringing the browser to the front', async () => {
    await activateBrowser(browserName);
    await session.page.bringToFront();
  }),
  click: () => session.page.getByRole('heading', { name: 'Example', level: 2 }).click({ timeout: LOOKUP_MS }),
  focusBack: () => session.page.getByRole('button', { name: 'Back' }).focus({ timeout: LOOKUP_MS }),
  next: session.asks('VoiceOver\'s move on', () => voiceOver.next(SENT)),
  previous: session.asks('VoiceOver\'s move back', () => voiceOver.previous(SENT)),
  position: session.asks('reading where VoiceOver\'s cursor is', cursorBounds),
});

/**
 * VoiceOver's own activation of the table's two buttons (runPresses in
 * v06_vo_presses.js, which says what a row is and what is wrong). `open`
 * loads the page anew and compares it, as a walk's is: another page, or
 * another width, ends the test.
 */
const pressButtons = (walks, open, { session, voiceOver, say }, browserName) => walks.press({
  reload: open,
  focusButton: (button) => session.page.locator(`[flt-semantics-identifier="v06-${PRESS_EXAMPLE}-${button}"]`)
    .locator('xpath=descendant-or-self::*[@role="button"]').first().focus({ timeout: LOOKUP_MS }),
  act: session.asks('VoiceOver\'s activation', () => voiceOver.act(SENT)),
  look: (arm) => session.page.evaluate(readTable, tableArgs(arm)),
  wait: (ms) => session.page.waitForTimeout(ms),
  log: (n, row, judged) => say(`V06VO ${browserName} ${pressKey(n, row.side)} | ${pressText(row, judged)}`),
});

for (const slug of Object.keys(EXPECTED_STOPS)) {
  test(`voiceover reads ${slug}`, async ({ session: made, browserName }) => {
    test.setTimeout(limitMs(slug));
    const { session, say } = made;
    const screen = walksOf(made, browserName, slug);
    let latest;
    let tries = 0;
    // The name of the row that another page than the example's is told in.
    let begun = () => `${slug}-walk-${tries}-page`;
    // The page is compared before VoiceOver is sent anything. Another page
    // fails the test there and then.
    const page = pageOf(made, slug);
    const open = openedPage({
      ...page,
      slug,
      open: page.load,
      log: (seen) => say(`V06VO ${browserName} ${begun()} | ${seen}`),
    });
    const { verdict, reason, walks } = await runWalks(
      async () => {
        tries += 1;
        // And read once more after the walk's last move.
        latest = await screen.walk(40, open, page.snapshot);
        return latest;
      },
      // A failed end witness is wrong for good, but for a cursor that was
      // lost, and an unresolved read makes the walk incomplete
      // (judgeExample).
      () => judgeExample(slug, latest, browserName),
      {
        log: (walk, stops, judged) => {
          // Every try is logged whole, the screen's own stops and any help
          // message included, so that the committed transcript keeps each
          // walk's browser, example, try, and every stop it read, as
          // stopsText writes them: an empty phrase "(empty)", a walk with
          // no stops "(nothing)", and "/" in a stop "\/". Every walk logs
          // its page before and after (`<slug>-walk-<n>-page`,
          // `-page-end`), its start capture (`-start`), the cursor's
          // position at each stop (`-positions`), and its unresolved reads
          // (`-unresolved`, "none" or each); a walk that read its end
          // witness logs it (`-end`). judgeTranscript in v06_vo_walks.js
          // reads them back, and web_tests/v06_reflow_adaptive_layout.spec.js
          // judges the committed transcript again from these rows alone.
          const shown = stopsText(stops);
          say(`V06VO ${browserName} ${slug}-walk-${walk} | ${shown} (${judged.verdict}: ${judged.reason})`);
          say(`V06VO ${browserName} ${slug}-walk-${walk}-page | ${pageText(latest.page)}`);
          say(`V06VO ${browserName} ${slug}-walk-${walk}-page-end | ${pageText(latest.pageEnd)}`);
          say(`V06VO ${browserName} ${slug}-walk-${walk}-start | ${startText(latest.start)}`);
          say(`V06VO ${browserName} ${slug}-walk-${walk}-positions | ${positionsText(latest.positions)}`);
          if (latest.witness || latest.cut) say(`V06VO ${browserName} ${slug}-walk-${walk}-end | ${witnessText(latest.witness, latest.cut)}`);
          say(`V06VO ${browserName} ${slug}-walk-${walk}-unresolved | ${unresolvedText(latest.unresolved)}`);
        },
      });
    expect(verdict, `${slug}, walk ${walks}: ${reason}`).toBe('complete');
    if (slug !== PRESS_EXAMPLE) return;
    let loads = 0;
    begun = () => `${slug}-press-${loads}-page`;
    const pressed = await pressButtons(screen, () => {
      loads += 1;
      return open();
    }, made, browserName);
    expect(pressed.verdict, `${slug}, press try ${pressed.tries}: ${pressed.reason}`).toBe('right');
  });
}

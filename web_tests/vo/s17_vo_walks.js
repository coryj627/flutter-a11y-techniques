// How web_tests/vo/s17_text_direction_rtl_vo.spec.js judges and repeats
// its VoiceOver walks. Kept apart from the spec, with no VoiceOver and no
// browser, so that web_tests/s17_text_direction_rtl.spec.js can test it on
// made-up walks in CI. A copy of S08's s08_vo_walks.js (not imported: that
// file is another technique's), with S17's screens; the judge is the same,
// and spokenRole knows the roles S17's screens have: a heading and a
// button. No S17 screen has a list or a group.

import { VO_HELP } from './vo_logic.js';

/** The heading every example screen has, as VoiceOver reads it. */
export const EXAMPLE_HEADING = 'heading level 2 Example';

const GOOD = 'Good example for Text direction and RTL layout.';
const BAD = 'Bad example for Text direction and RTL layout.';

/**
 * What each S17 example screen shows above its "Example" heading, as
 * VoiceOver reads it: the screen's title as a level 1 heading, the line
 * that says whether it is a good or a bad example, and a bad example's
 * defect (ExampleScreen in lib/app/screens.dart, with the titles and
 * defects of lib/techniques/s17_text_direction_rtl/s17_text_direction_rtl.dart).
 * No S17 example is a custom solution, so no screen has the custom solution
 * note. web_tests/s17_text_direction_rtl.spec.js checks that each screen
 * shows these texts, so that a change to them is caught.
 */
export const EXAMPLE_SCREENS = {
  'good-locale': ['Steps in an Arabic locale', `${GOOD} Material.`],
  'good-number': ['A number kept left to right', `${GOOD} Widgets layer.`],
  'bad-directionality-only': [
    'Right to left with Directionality alone', `${BAD} Material.`,
    'Defect: A screen reader reads the steps 3, 2, 1.',
  ],
  'bad-fixed-direction': [
    'Steps fixed left to right', `${BAD} Material.`,
    'Defect: Step 1 is drawn on the left and read last.',
  ],
  'bad-number-mixed': [
    'A number inside Arabic text', `${BAD} Widgets layer.`,
    'Defect: The number is drawn as 0100 555 1+.',
  ],
};

/** The three steps, 1 choose, 2 pay, 3 collect, and the two buttons. */
export const STEPS = ['١ اختر', '٢ ادفع', '٣ استلم'];
export const PREVIOUS = 'السابق';
export const NEXT = 'التالي';
export const HELP_TEXT = 'للمساعدة اتصل على';
export const PHONE = '+1 555 0100';
/** The note above every example with the Arabic override (FL-360, S16). */
export const ARABIC_NOTE = 'Once opened, the app reads as Arabic until restarted.';
const COUNTS = ['Previous: 0', 'Next: 0'];

// slug -> everything VoiceOver speaks (web_tests/vo/s17_text_direction_rtl_vo.spec.js,
// which judges each walk against it; kept here so that the web tree spec
// can judge the committed transcript with it too) after the "Example"
// heading, to the end of the screen, in order, one entry for each element
// its cursor stops on.
//
// PREDICTIONS, not yet heard: written from the document's order (the web
// tree spec's ORDERS) before any recording, with the role words VoiceOver
// used in S11's and C18's recordings ("button" after the name, "heading
// level n" before it). On a screen with the Arabic override the whole page
// is lang="ar" (FL-360, S16), and VoiceOver on iOS said roles in Arabic
// there ("زر", "عنوان"), so the role words, and the title's, may differ on
// the web too. The first recording is to be read against these lists, and
// they are to be corrected from it, never the other way round.
export const EXPECTED_STOPS = {
  // The note; right to left: step 1 first, then "Previous", then "Next".
  'good-locale': [ARABIC_NOTE, ...STEPS, `${PREVIOUS} button`, `${NEXT} button`, ...COUNTS],
  // The note; the sentence, then the number, two elements.
  'good-number': [ARABIC_NOTE, HELP_TEXT, PHONE],
  // Bad examples: the defect must be audible where the web shows it.
  // No override, no note. Read from the left: 3, 2, 1, and "Next" before
  // "Previous" (FL-370).
  'bad-directionality-only': [...[...STEPS].reverse(), `${NEXT} button`, `${PREVIOUS} button`, ...COUNTS],
  // The note; step 1 drawn on the left, read last.
  'bad-fixed-direction': [ARABIC_NOTE, ...[...STEPS].reverse(), `${PREVIOUS} button`, `${NEXT} button`, ...COUNTS],
  // The note; one element, the text in its logical order: the defect is in
  // how it is drawn, which a screen reader does not show (spec, section 3).
  'bad-number-mixed': [ARABIC_NOTE, `${HELP_TEXT} ${PHONE}`],
};

/** The stops VoiceOver reads above the "Example" heading of `slug`'s screen. */
export const screenStops = (slug) => {
  const [title, ...lines] = EXAMPLE_SCREENS[slug];
  return [`heading level 1 ${title}`, ...lines];
};

/** The role a help message names: "list" for "You are currently on a list, …". */
export function helpRole(phrase) {
  const m = /^You are currently on (?:an? )?(.+?)(?:,| inside of |\.)/.exec(phrase);
  return m ? m[1].trim() : null;
}

/**
 * The role VoiceOver spoke in a stop's reading, from where VoiceOver puts
 * it, or null for a stop that has none: "heading level 1" for "heading
 * level 1 Steps in an Arabic locale" (a heading's role comes first),
 * "button" for "التالي button" (a button's comes last). A plain text or a
 * count, such as "١ اختر" or "Next: 0", has no role, whatever words its
 * label holds. These are the only roles on S17's screens. S08's list and
 * group roles are left out: no S17 screen has a list or a list item. The
 * heading's level is kept, as S11's copy of this judge does, so that a
 * help message is matched to the role as VoiceOver spoke it.
 */
export function spokenRole(reading) {
  const heading = /^(heading level \d+) \S/.exec(reading);
  if (heading) return heading[1];
  if (/\S button$/.test(reading)) return 'button';
  return null;
}

/**
 * Whether stop `i` of a walk is a help message about the stop before it:
 * VO_HELP, the cursor at the same position as for stop `i - 1` (from
 * `positions`, the walk's record of where the cursor was at each stop), the
 * stop before it a reading, neither empty nor a help message, and the role
 * the help names the role spoken in that reading (spokenRole): "heading
 * level 1", or "heading", for a level 1 heading's reading, "button" for a
 * button's. The help's role is matched against the reading's role, never
 * against its label. False whenever any of that cannot be shown,
 * `positions` missing included.
 */
export function helpAfterStop(stops, positions, i) {
  if (!VO_HELP.test(stops[i]) || i === 0 || !Array.isArray(positions)) return false;
  if (positions.length !== stops.length || positions[i] !== positions[i - 1]) return false;
  const before = stops[i - 1];
  if (before === '' || VO_HELP.test(before)) return false;
  const named = helpRole(stops[i]);
  const spoken = spokenRole(before);
  if (named === null || spoken === null) return false;
  const role = named.toLowerCase();
  return role === spoken || (role === 'heading' && spoken.startsWith('heading level '));
}

/**
 * Judges one walk of an example screen: `stops` in order, whether the walk
 * reached the end of the screen (two moves in a row that changed nothing),
 * `expected`, everything VoiceOver must say after the "Example" heading to
 * the end of the screen, in order, and `screen`, the stops the screen has
 * before the heading (screenStops), and `positions`, the cursor's position
 * at each stop, when the walk recorded them. The walk must read the whole screen:
 * `screen`, then the heading, then `expected`, every stop in its place and
 * nothing else. Returns `{ verdict, reason }`, the verdict one of:
 *
 * - "wrong": a stop that READ something other than the one expected in its
 *   place (a stop read in other words, a stop skipped so that a later one
 *   comes early, a stop after the last expected one), or a walk that
 *   reached the end of the screen with any expected stop not read, the
 *   title, the description, the heading, or a list item included. This
 *   fails the test whichever try it is in, and is looked for first: a walk
 *   with a wrong reading is wrong even if a capture in it also failed.
 * - "incomplete": a walk whose capture failed or fell short, with nothing
 *   wrong read in it: a stop read as an empty phrase (the AppleScript read
 *   of VoiceOver's last phrase gave nothing for a move that changed the
 *   cursor's position), or a walk cut short before the end (it ran out of
 *   moves) with every stop so far the expected one in its place. Only such
 *   a walk may be walked again (runWalks, at most three walks, each
 *   logged), and an empty phrase never passes: no expected stop is empty,
 *   so three such walks fail the test. An empty stop past the last expected
 *   one is not a failed capture but an element the screen does not have:
 *   it is wrong, as any stop there is.
 * - "complete": the walk reached the end and read exactly the whole screen,
 *   with no empty stop.
 *
 * A stop that is VoiceOver's help message ("You are currently on a list,
 * inside of web content. …", VO_HELP) is left out only when it is tied to
 * the stop before it (helpAfterStop): `positions`, the cursor's position at
 * each stop as the walk recorded it, shows the cursor had not moved, the
 * stop before it is a reading (neither empty nor help), and the role the
 * help names ("on a list") is the role spoken in that reading, from its
 * role part only (spokenRole: "end of list" and "list 3 items" are the
 * list's; "heading level 1 Bulleted list" is a heading's, whatever its
 * name says). It is then
 * VoiceOver's speech about the element just judged. Any other help message
 * is a stop like any other, and since no expected stop is a help message it
 * is wrong and fails for good: one at a new position (an element nothing
 * else was read for), one naming a role the reading before it does not
 * have, one with no stop before it, and every help message in a walk with
 * no positions. A help message given in place of an element's own speech
 * is at a new position, and fails. The fourth recording
 * (docs/evidence/probes/s08/voiceover-web-round4-fail.md.txt, WebKit,
 * good-numbered) read every expected stop and then the list's help message
 * after "end of list"; it recorded no positions, so its walk still judges
 * wrong.
 *
 * An empty stop holds the place of the stop expected there: the walks that
 * gave one (the second and third recordings, WebKit, the screen's level 1
 * heading; docs/evidence/probes/s08/voiceover-web-round2-fail.md.txt and
 * round 3) read every later stop in its place. This is the rule the
 * principal set on 2026-11-26: an empty reading is a failed capture, walked
 * again, and a reading of the wrong words fails for good. C04's and S06's
 * judges count an empty phrase as a wrong stop; C02's lets it stand for
 * WebKit's level 1 heading. S08's lets it stand for nothing.
 */
export function judgeExampleWalk(walked, reachedEnd, expected, screen = [], positions = undefined) {
  // VoiceOver's own help message (VO_HELP, vo_logic.js), when it is about
  // the element just read, is not a stop of the page (helpAfterStop).
  const stops = walked.filter((stop, i) => !helpAfterStop(walked, positions, i));
  const whole = [...screen, EXAMPLE_HEADING, ...expected];
  const empty = [];
  for (let i = 0; i < stops.length; i++) {
    // A stop past the end of the screen is wrong, empty or not: an empty
    // phrase there is an element the screen does not have, not a failed
    // capture of one it does.
    if (i >= whole.length) {
      return { verdict: 'wrong', reason: `"${stops[i]}" was read after the last expected stop` };
    }
    if (stops[i] === '') {
      empty.push(i + 1);
      continue;
    }
    if (stops[i] !== whole[i]) {
      return { verdict: 'wrong', reason: `stop ${i + 1} was "${stops[i]}" where "${whole[i]}" was expected` };
    }
  }
  if (reachedEnd && stops.length < whole.length) {
    return {
      verdict: 'wrong',
      reason: `the walk reached the end after ${stops.length} of the ${whole.length} expected stops; "${whole[stops.length]}" was never read`,
    };
  }
  if (empty.length > 0) {
    return {
      verdict: 'incomplete',
      reason: `the capture failed: stop${empty.length > 1 ? 's' : ''} ${empty.join(', ')} read as an empty phrase, nothing else wrong`,
    };
  }
  if (stops.length === whole.length) {
    return reachedEnd
      ? { verdict: 'complete', reason: 'the whole screen, every stop in its place' }
      : { verdict: 'incomplete', reason: 'every expected stop was read, but the walk did not reach the end' };
  }
  return { verdict: 'incomplete', reason: `the walk was cut short after ${stops.length} of the ${whole.length} expected stops, all right so far` };
}

/**
 * Walks up to `tries` times with `walkOnce()`, which resolves to
 * `{ stops, reachedEnd }`, and judges each walk with
 * `judge(stops, reachedEnd)`. `log(walk, stops, judged)` is called for
 * every try, so every attempt is kept. Stops at the first walk that is
 * "wrong" or "complete" and returns its verdict, with the number of walks
 * made; if no try was either, "incomplete". A wrong walk is never followed
 * by another try, so a later correct walk cannot hide it.
 */
export async function runWalks(walkOnce, judge, { tries = 3, log = () => {} } = {}) {
  let judged = { verdict: 'incomplete', reason: 'no walk was made' };
  for (let walk = 1; walk <= tries; walk++) {
    const { stops, reachedEnd } = await walkOnce();
    judged = judge(stops, reachedEnd);
    log(walk, stops, judged);
    if (judged.verdict !== 'incomplete') return { ...judged, walks: walk };
  }
  return { ...judged, walks: tries };
}

/** The browsers the web VoiceOver spec runs in. */
export const BROWSERS = ['chromium', 'webkit'];

/**
 * Judges a committed web VoiceOver transcript again, from its recorded
 * stops: `markdown` is docs/evidence/S17/voiceover-web.md as
 * tool/voiceover_web.py writes it, a "## <browser>" section per browser and
 * a row per walk, "| `<slug>-walk-<n>` | <stops, joined by " / "> (<verdict>:
 * <reason>) |". The spec logs every walk whole, the screen's own stops and
 * the "Example" heading included, with any VoiceOver help message that the
 * judge left out by the cursor's position already taken out (helpAfterStop),
 * so each row can be judged again with no positions.
 *
 * Every browser in BROWSERS and every slug in EXPECTED_STOPS must have its
 * walks numbered 1, 2, ... with no gap and no row twice, at most three;
 * every walk but the last must be recorded "incomplete" and must not judge
 * "complete" again, and the last must be recorded and judge "complete".
 * A row in a browser section that is not a walk row of that form, a row
 * for an unknown slug or browser, a duplicate row, and a missing browser
 * and slug pair are each a reason to fail. Returns `{ ok, reasons }`.
 */
export function judgeTranscript(markdown) {
  const reasons = [];
  const walks = new Map();
  let browser = null;
  for (const line of markdown.split('\n')) {
    const section = /^## (\S+)$/.exec(line);
    if (section) {
      browser = section[1];
      if (!BROWSERS.includes(browser)) reasons.push(`unknown browser section "${browser}"`);
      continue;
    }
    if (!line.startsWith('| `')) continue;
    if (browser === null || !BROWSERS.includes(browser)) {
      reasons.push(`a walk row outside a known browser's section: ${line}`);
      continue;
    }
    const row = /^\| `([a-z0-9-]+)-walk-(\d+)` \| (.*) \((complete|wrong|incomplete): ([^()]*)\) \|$/.exec(line);
    if (!row) {
      reasons.push(`a malformed row in ${browser}: ${line}`);
      continue;
    }
    const [, slug, n, shown, recorded] = row;
    if (!(slug in EXPECTED_STOPS)) {
      reasons.push(`an unknown example in ${browser}: ${slug}`);
      continue;
    }
    const key = `${browser} ${slug}`;
    if (!walks.has(key)) walks.set(key, new Map());
    const byNumber = walks.get(key);
    if (byNumber.has(Number(n))) {
      reasons.push(`${key}: walk ${n} is in the transcript twice`);
      continue;
    }
    const stops = shown === '(nothing)' ? [] : shown.split(' / ');
    byNumber.set(Number(n), { recorded, stops });
  }
  for (const b of BROWSERS) {
    for (const slug of Object.keys(EXPECTED_STOPS)) {
      const key = `${b} ${slug}`;
      const byNumber = walks.get(key);
      if (!byNumber) {
        reasons.push(`${key}: no walk in the transcript`);
        continue;
      }
      const numbers = [...byNumber.keys()].sort((x, y) => x - y);
      if (numbers.length > 3 || numbers.some((n, i) => n !== i + 1)) {
        reasons.push(`${key}: walks ${numbers.join(', ')} are not 1 to at most 3 with no gap`);
        continue;
      }
      numbers.forEach((n, i) => {
        const { recorded, stops } = byNumber.get(n);
        const last = i === numbers.length - 1;
        const verdict = judgeExampleWalk(stops, true, EXPECTED_STOPS[slug], screenStops(slug)).verdict;
        const want = last ? 'complete' : 'incomplete';
        if (recorded !== want) reasons.push(`${key}: walk ${n} was recorded "${recorded}", not "${want}"`);
        if (last && verdict !== 'complete') reasons.push(`${key}: walk ${n} judges "${verdict}" again`);
        if (!last && verdict === 'complete') reasons.push(`${key}: walk ${n} judges "complete", and another walk followed it`);
      });
    }
  }
  return { ok: reasons.length === 0, reasons };
}

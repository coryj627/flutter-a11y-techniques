// How web_tests/vo/c06_disclosure_vo.spec.js judges and repeats its
// VoiceOver walks. Kept apart from the spec, with no VoiceOver and no
// browser, so that web_tests/c06_disclosure.spec.js can test it on made-up
// walks in CI. Copied from C05's c05_vo_walks.js, itself written after
// C04's (not imported: those files are other techniques').
//
// "end of group": the principal's decision of 2026-12-03, after S17's sixth
// web recording, for every technique's example screens, applied here with
// the shared helpers in vo_logic.js (stopsToEndWitnessed, groupEndOf,
// judgeWithGroupEnd, witnessText; walkToEndWitnessed in vo_helpers.js), on
// every walk by the owner's decision of 2026-12-15 (choice A): on every
// walk judged against a whole expected list, of any example, one final
// "end of group" straight after the last expected stop is recorded and not
// judged, with its own end witness: back, the last expected stop at
// exactly its recorded position; forward, exactly "end of group" at its
// own. Recordings that day showed that whether the last element is inside
// a role="group" element on the web does not predict where VoiceOver says
// "end of group", so that measurement (GROUP_END_EXAMPLES) is kept as a
// record and no longer decides the rule. Anything else after the last
// expected stop is wrong for good, as before: another phrase, "end of
// group" twice, mid-walk, after a wrong stop, or with a failed witness.
// judgeExampleWalk itself is unchanged.
import { END_OF_GROUP, judgeWithGroupEnd, witnessText } from './vo_logic.js';

/** The heading every example screen has, as VoiceOver reads it. */
export const EXAMPLE_HEADING = 'heading level 2 Example';

/**
 * What each C06 example screen shows above its "Example" heading, as
 * VoiceOver reads it: the screen's title as a level 1 heading, the line
 * that says whether it is a good or a bad example, and a bad example's
 * defect (ExampleScreen in lib/app/screens.dart, with the titles and
 * defects of lib/techniques/c06_disclosure/c06_disclosure.dart). No C06
 * example is a custom solution, so none shows that note.
 * web_tests/c06_disclosure.spec.js checks that each screen shows these
 * texts, so that a change to them is caught.
 */
export const EXAMPLE_SCREENS = {
  'good-material': ['ExpansionTile as a button', 'Good example for Disclosure. Material.'],
  'bad-expansion-tile': [
    'ExpansionTile as it comes', 'Bad example for Disclosure. Material.',
    'Defect: On Android and iOS the control is not a button.',
  ],
  'bad-expand-icon': [
    'ExpandIcon beside a label', 'Bad example for Disclosure. Material.',
    'Defect: Nothing says whether the section is open, not even in words.',
  ],
  'bad-cupertino-expansion-tile': [
    'CupertinoExpansionTile', 'Bad example for Disclosure. Cupertino.',
    'Defect: A keyboard cannot reach the control, so it opens nothing.',
  ],
};

/** The stops VoiceOver reads above the "Example" heading of `slug`'s screen. */
export const screenStops = (slug) => {
  const [title, ...lines] = EXAMPLE_SCREENS[slug];
  return [`heading level 1 ${title}`, ...lines];
};

/**
 * Judges one walk of an example screen: `stops` in order, whether the walk
 * reached the end of the screen (two moves in a row that changed nothing),
 * `expected`, everything VoiceOver must say after the "Example" heading to
 * the end of the screen, in order, and `screen`, the stops the screen has
 * before the heading (screenStops). The walk must read the whole screen:
 * `screen`, then the heading, then `expected`, every stop in its place and
 * nothing else. Returns `{ verdict, reason }`, the verdict one of:
 *
 * - "wrong": a stop that is not the one expected in its place (a stop read
 *   in other words, an empty phrase, a stop skipped so that a later one
 *   comes early, a stop after the last expected one), or a walk that
 *   reached the end of the screen with any expected stop not read. This
 *   fails the test whichever try it is in.
 * - "complete": the walk reached the end and read exactly the whole screen.
 * - "incomplete": a walk cut short before the end (it ran out of moves)
 *   with nothing wrong so far: every stop it read is the expected one in
 *   its place. Only such a walk may be walked again.
 *
 * There is no exception for an empty first stop: as in C04, an empty
 * phrase anywhere is a wrong stop.
 */
export function judgeExampleWalk(stops, reachedEnd, expected, screen = []) {
  const whole = [...screen, EXAMPLE_HEADING, ...expected];
  for (let i = 0; i < stops.length; i++) {
    if (i >= whole.length) {
      return { verdict: 'wrong', reason: `"${stops[i]}" was read after the last expected stop` };
    }
    if (stops[i] !== whole[i]) {
      return { verdict: 'wrong', reason: `stop ${i + 1} was "${stops[i]}" where "${whole[i]}" was expected` };
    }
  }
  if (stops.length === whole.length) {
    return reachedEnd
      ? { verdict: 'complete', reason: 'the whole screen, every stop in its place' }
      : { verdict: 'incomplete', reason: 'every expected stop was read, but the walk did not reach the end' };
  }
  if (reachedEnd) {
    return {
      verdict: 'wrong',
      reason: `the walk reached the end after ${stops.length} of the ${whole.length} expected stops; "${whole[stops.length]}" was never read`,
    };
  }
  return { verdict: 'incomplete', reason: `the walk was cut short after ${stops.length} of the ${whole.length} expected stops, all right so far` };
}

/**
 * The examples whose last element after the "Example" heading is inside an
 * unnamed role="group" element on the web, closed and open alike: what
 * web_tests/c06_disclosure.spec.js measures, a record. Its test checks that
 * these are exactly the examples whose last element, the count, has such a
 * group ancestor, closed and after a click has opened the control, and
 * logs each example's measurement. It no longer decides the rule: by the
 * owner's decision of 2026-12-15 (choice A), every walk may end on one
 * witnessed "end of group" (above), whether or not its example is here.
 */
export const GROUP_END_EXAMPLES = new Set([
  'good-material', 'bad-expansion-tile', 'bad-expand-icon', 'bad-cupertino-expansion-tile',
]);

/**
 * The options judgeWalk takes for `slug`'s walks: `{ endOfGroup: true }`
 * for every slug, known or not, by the owner's decision of 2026-12-15
 * (choice A). `slug` is kept so that the call sites read as before.
 */
export const judgeOptions = (slug) => ({ endOfGroup: true });

/**
 * Judges one walk of `slug`'s screen, taken with stopsToEndWitnessed
 * (`walk`: `{ stops, positions, reachedEnd, witness }`), against `expected`
 * and `screen` as judgeExampleWalk does, through judgeWithGroupEnd: with
 * `endOfGroup` (judgeOptions(slug)'s, true on every walk, by the owner's
 * decision of 2026-12-15, choice A) a final "end of group" straight after
 * the last expected stop, with its end witness holding, is taken off and
 * noted in the reason (GROUP_END_NOTE); a failed witness is wrong; any
 * other walk is judged by judgeExampleWalk as it stands. An explicit
 * `{ endOfGroup: false }` turns the rule off, so that such an "end of
 * group" is wrong.
 */
export function judgeWalk(walk, slug, expected, screen = [], { endOfGroup } = judgeOptions(slug)) {
  const last = expected.length > 0 ? expected[expected.length - 1] : EXAMPLE_HEADING;
  return judgeWithGroupEnd(walk, last, endOfGroup === true,
    (stops, reachedEnd) => judgeExampleWalk(stops, reachedEnd, expected, screen));
}

/**
 * One walk's record, as the VoiceOver spec logs it: `C06VO <browser>
 * <label>-walk-<n> | <stops> (<verdict>: <reason>)`, the stops after the
 * "Example" heading for a complete walk, every stop for any other. A walk
 * that ended on "end of group" also carries its end witness (witnessText)
 * and the position of each stop shown, so that the transcript shows what
 * was checked.
 */
export function walkRecord(browserName, label, n, walk, judged) {
  const { stops } = walk;
  const from = judged.verdict === 'complete' ? stops.indexOf(EXAMPLE_HEADING) + 1 : 0;
  const shown = stops.slice(from);
  let line = `C06VO ${browserName} ${label}-walk-${n} | ${shown.join(' / ') || '(nothing)'} (${judged.verdict}: ${judged.reason})`;
  if (stops.length > 0 && stops[stops.length - 1] === END_OF_GROUP) {
    const positions = Array.isArray(walk.positions) ? walk.positions.slice(from).join(' / ') : 'none';
    line += `; end witness: ${witnessText(walk.witness)}; positions: ${positions}`;
  }
  return line;
}

/**
 * Walks up to `tries` times with `walkOnce()`, which resolves to
 * `{ stops, reachedEnd }` (and, for a walk taken with stopsToEndWitnessed,
 * its positions and end witness), and judges each walk with
 * `judge(stops, reachedEnd, walk)`. `log(n, stops, judged, walk)` is called
 * for every try, so every attempt is kept. Stops at the first walk that is
 * "wrong" or "complete" and returns its verdict, with the number of walks
 * made; if no try was either, "incomplete". A wrong walk is never followed
 * by another try, so a later correct walk cannot hide it.
 */
export async function runWalks(walkOnce, judge, { tries = 3, log = () => {} } = {}) {
  let judged = { verdict: 'incomplete', reason: 'no walk was made' };
  for (let walk = 1; walk <= tries; walk++) {
    const taken = await walkOnce();
    judged = judge(taken.stops, taken.reachedEnd, taken);
    log(walk, taken.stops, judged, taken);
    if (judged.verdict !== 'incomplete') return { ...judged, walks: walk };
  }
  return { ...judged, walks: tries };
}

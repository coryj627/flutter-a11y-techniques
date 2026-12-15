// How web_tests/vo/s06_screen_titles_vo.spec.js judges and repeats its
// VoiceOver walks. Kept apart from the spec, with no VoiceOver and no
// browser, so that web_tests/s06_screen_titles.spec.js can test it on
// made-up walks in CI. Written after C04's c04_vo_walks.js (not imported:
// that file is another technique's).
//
// "end of group": the principal's decision of 2026-12-03, after S17's sixth
// web recording, for every technique's example screens (END_OF_GROUP,
// groupEndOf, judgeWithGroupEnd, GROUP_END_NOTE and witnessText, shared in
// vo_logic.js). On an example whose last element after the "Example"
// heading is inside a role="group" element on the web, as the tree spec
// measures (GROUP_END_EXAMPLES: all six, their "Open orders" button inside
// the screen's column), one final "end of group" straight after the last
// expected stop is recorded and not judged, but only with its own end
// witness: back, the last expected stop at exactly its recorded position,
// forward, exactly "end of group" at its own. Anything else after the last
// expected stop is wrong for good, as before. First seen here in Chromium's
// bad-no-title-walk-1 on 2026-12-14
// (docs/evidence/probes/s06/voiceover-web-2026-12-14-fail.md.txt). The
// opened screen's walk is not an example's and its last element is in no
// group (measured in the tree spec), so it is judged as before.
import { END_OF_GROUP, judgeWithGroupEnd, witnessText } from './vo_logic.js';

/** The heading every example screen has, as VoiceOver reads it. */
export const EXAMPLE_HEADING = 'heading level 2 Example';

/**
 * What each S06 example screen shows above its "Example" heading, as
 * VoiceOver reads it: the screen's title as a level 1 heading, the line
 * that says whether it is a good or a bad example, and a bad example's
 * defect (ExampleScreen in lib/app/screens.dart, with the titles and
 * defects of lib/techniques/s06_screen_titles/s06_screen_titles.dart). No
 * S06 example is a custom solution, so no screen has the note.
 * web_tests/s06_screen_titles.spec.js checks that each screen shows these
 * texts, so that a change to them is caught.
 */
export const EXAMPLE_SCREENS = {
  'good-material': ['Material screen title', 'Good example for Screen and page titles. Material.'],
  'good-cupertino': ['Cupertino screen title', 'Good example for Screen and page titles. Cupertino.'],
  'bad-no-title': [
    'Screen with no title', 'Bad example for Screen and page titles. Material.',
    'Defect: The screen has no title, only large text.',
  ],
  'bad-vague-title': [
    'Screen titled Details', 'Bad example for Screen and page titles. Material.',
    'Defect: The title does not say what the screen is about.',
  ],
  'bad-no-document-title': [
    'Screen with no document title', 'Bad example for Screen and page titles. Material.',
    'Defect: The browser tab keeps the title of the screen before.',
  ],
  'bad-cupertino-unnamed': [
    'Cupertino bar that names no screen', 'Bad example for Screen and page titles. Cupertino.',
    'Defect: On Android, TalkBack is not told the screen\'s name.',
  ],
};

/**
 * The examples whose last element after the "Example" heading is inside a
 * role="group" element on the web, so that the decision of 2026-12-03
 * applies (above). Measured, not assumed: web_tests/s06_screen_titles.spec.js
 * checks that these are exactly the examples whose last element has a
 * group ancestor, in the state the walk is taken in.
 */
export const GROUP_END_EXAMPLES = new Set([
  'good-material', 'good-cupertino', 'bad-no-title', 'bad-vague-title',
  'bad-no-document-title', 'bad-cupertino-unnamed',
]);

/** The options the example walk's judge takes for `slug`. */
export const judgeOptions = (slug) => ({ endOfGroup: GROUP_END_EXAMPLES.has(slug) });

/**
 * Judges an example screen's walk taken with walkToEndWitnessed (`walk`:
 * `{ stops, positions, reachedEnd, witness }`) by judgeExampleWalk, through
 * judgeWithGroupEnd: on an example marked `endOfGroup` (judgeOptions), a
 * final "end of group" straight after the last of `expected`, with its end
 * witness holding, is left out and noted in the reason (GROUP_END_NOTE); a
 * failed witness is wrong; any other walk is judgeExampleWalk's as it
 * stands.
 */
export const judgeExampleWalkWitnessed = (walk, expected, screen, { endOfGroup = false } = {}) =>
  judgeWithGroupEnd(walk, expected.at(-1), endOfGroup,
    (stops, reachedEnd) => judgeExampleWalk(stops, reachedEnd, expected, screen));

/**
 * The VoiceOver record of one example walk, after `S06VO <browser> `: its
 * stops (after the "Example" heading when the walk is complete, every stop
 * otherwise) and its verdict, as before; then, when the walk ended on "end
 * of group", the end witness (witnessText) and each stop's position, so the
 * evidence shows what was checked.
 */
export function exampleWalkRecord(slug, n, walk, judged) {
  const { stops } = walk;
  const start = stops.indexOf(EXAMPLE_HEADING);
  const shown = (judged.verdict === 'complete' ? stops.slice(start + 1) : stops).join(' / ') || '(nothing)';
  let line = `${slug}-walk-${n} | ${shown} (${judged.verdict}: ${judged.reason})`;
  if (stops.at(-1) === END_OF_GROUP) {
    line += `; end witness: ${witnessText(walk.witness)}; positions: ${(walk.positions ?? []).join(' / ') || '(none)'}`;
  }
  return line;
}

/** The stops VoiceOver reads above the "Example" heading of `slug`'s screen. */
export const screenStops = (slug) => {
  const [title, ...lines] = EXAMPLE_SCREENS[slug];
  return [`heading level 1 ${title}`, ...lines];
};

/**
 * Judges one walk of a screen: `stops` in order, whether the walk reached
 * the end of the screen (two moves in a row that changed nothing), and
 * `whole`, every stop the screen must read, in order. Returns
 * `{ verdict, reason }`, the verdict one of:
 *
 * - "wrong": a stop that is not the one expected in its place (a stop read
 *   in other words, an empty phrase, a stop skipped so that a later one
 *   comes early, a stop after the last expected one), or a walk that
 *   reached the end of the screen with any expected stop not read. This
 *   fails the test whichever try it is in.
 * - "complete": the walk reached the end and read exactly the whole screen.
 * - "incomplete": a walk cut short before the end (it ran out of moves)
 *   with nothing wrong so far. Only such a walk may be walked again.
 */
export function judgeWalk(stops, reachedEnd, whole) {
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
 * An example screen's walk: `screen` (screenStops), the "Example" heading,
 * then `expected`, everything after the heading to the end of the screen.
 */
export const judgeExampleWalk = (stops, reachedEnd, expected, screen = []) =>
  judgeWalk(stops, reachedEnd, [...screen, EXAMPLE_HEADING, ...expected]);

/**
 * Walks up to `tries` times with `walkOnce()`, which resolves to
 * `{ stops, reachedEnd }` (and, from walkToEndWitnessed, positions and
 * an end witness), and judges each walk with `judge(stops, reachedEnd,
 * taken)`, `taken` the whole walk. `log(walk, stops, judged, taken)` is
 * called for every try, so every attempt is kept. Stops at the first walk that is
 * "wrong" or "complete" and returns its verdict, with the number of walks
 * made; if no try was either, "incomplete". A wrong walk is never followed
 * by another try, so a later correct walk cannot hide it.
 */
export async function runWalks(walkOnce, judge, { tries = 3, log = () => {} } = {}) {
  let judged = { verdict: 'incomplete', reason: 'no walk was made' };
  for (let walk = 1; walk <= tries; walk++) {
    const taken = await walkOnce();
    const { stops, reachedEnd } = taken;
    judged = judge(stops, reachedEnd, taken);
    log(walk, stops, judged, taken);
    if (judged.verdict !== 'incomplete') return { ...judged, walks: walk };
  }
  return { ...judged, walks: tries };
}

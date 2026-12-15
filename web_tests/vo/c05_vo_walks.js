// How web_tests/vo/c05_accordion_vo.spec.js judges and repeats its
// VoiceOver walks. Kept apart from the spec, with no VoiceOver and no
// browser, so that web_tests/c05_accordion.spec.js can test it on made-up
// walks in CI. Written after C04's c04_vo_walks.js (not imported: that file
// is another technique's).
//
// "end of group": the principal's decision of 2026-12-03 (S17's sixth web
// recording; V01's and S17's walk modules) is the rule: one final "end of
// group" straight after the last expected stop is recorded and not judged,
// but only with its own end witness: back, the last expected stop at
// exactly its recorded position; forward, exactly "end of group" at its
// own. The owner's decision of 2026-12-15 (choice A) applies it to every
// C05 walk judged against a whole expected list, whatever the walk's
// label: the 2026-12-15 recordings heard "end of group" where no unnamed
// group surrounds the last element (C13's good-action, S06's opened
// screens), so where the last element sits does not decide it. Anything
// else after the last expected stop stays wrong. The shared helpers do it
// (walkToEndWitnessed, stopsToEndWitnessed, groupEndOf, judgeWithGroupEnd
// and witnessText in vo_logic.js); judgeWalk below only wires C05's judge,
// judgeExampleWalk, unchanged, into judgeWithGroupEnd.
import { END_OF_GROUP, judgeWithGroupEnd, witnessText } from './vo_logic.js';

/** The heading every example screen has, as VoiceOver reads it. */
export const EXAMPLE_HEADING = 'heading level 2 Example';

/**
 * The note a custom solution shows above its "Example" heading
 * (CustomSolutionNote in lib/app/widgets.dart): the label, then the
 * example's own reason, its `customSolution` in
 * lib/techniques/c05_accordion/c05_accordion.dart.
 * docs/custom-solutions.md lists the custom solutions.
 */
const customSolution = (reason) => 'Custom solution: not vetted by a real-world example. '
  + 'It is tested here in isolation, with screen-reader transcripts, but has not been built into a real app '
  + `and tested in a user journey. Do not treat it as a vetted technique. Why it is flagged: ${reason}`;

/**
 * What each C05 example screen shows above its "Example" heading, as
 * VoiceOver reads it: the screen's title as a level 1 heading, the line
 * that says whether it is a good or a bad example, a custom solution's
 * note (customSolution, above), and a bad example's defect (ExampleScreen
 * in lib/app/screens.dart, with the titles, reasons, and defects of
 * lib/techniques/c05_accordion/c05_accordion.dart).
 * web_tests/c05_accordion.spec.js checks that each screen shows these
 * texts, so that a change to them is caught.
 */
export const EXAMPLE_SCREENS = {
  'good-material': [
    'Material accordion', 'Good example for Accordion. Material.',
    customSolution('Headers built by hand: a ListTile inside Semantics(button: true, expanded:) with a heading, an iOS value, and a focus ring of their own, and panels built only while open; ExpansionTile has no expanded state and, on Android and iOS, no button role (FL-264).'),
  ],
  'good-cupertino': [
    'Cupertino accordion', 'Good example for Accordion. Cupertino.',
    customSolution('Headers built by hand: a CupertinoListTile given keyboard focus by FocusableActionDetector, inside Semantics(button: true, expanded:) with a heading, an iOS value, and a focus ring of their own; CupertinoExpansionTile takes no keyboard focus and has no state (FL-265).'),
  ],
  'good-custom': [
    'Accordion built from Semantics', 'Good example for Accordion. Widgets layer.',
    customSolution('Headers built by hand from the widgets layer: a GestureDetector and FocusableActionDetector inside Semantics(button: true, expanded:) with a heading and an iOS value, and panels built only while open; no Flutter accordion widget gives the role and the state (FL-264, FL-265).'),
  ],
  'bad-no-state': [
    'Headers with no state', 'Bad example for Accordion. Widgets layer.',
    'Defect: Nothing says whether a section is open or closed.',
  ],
  'bad-heading-on-button': [
    'Heading on the button', 'Bad example for Accordion. Widgets layer.',
    'Defect: On the web each header is a heading only: not a button, and with no state.',
  ],
  'bad-no-heading': [
    'Headers that are not headings', 'Bad example for Accordion. Widgets layer.',
    'Defect: The headers look like headings but are not headings.',
  ],
  'bad-hidden-panel': [
    'Closed sections kept hidden', 'Bad example for Accordion. Widgets layer.',
    'Defect: Tab goes into closed sections, to buttons that are not shown.',
  ],
  'bad-expansion-tile': [
    'Material ExpansionTile', 'Bad example for Accordion. Material.',
    'Defect: On Android and iOS the headers are not buttons.',
  ],
  'bad-cupertino-expansion-tile': [
    'CupertinoExpansionTile', 'Bad example for Accordion. Cupertino.',
    'Defect: A keyboard cannot reach the headers, so it opens nothing.',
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
 * phrase anywhere is a wrong stop. C05's walks have not been recorded yet.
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
 * The walks, by label (`<slug>` closed, `<slug>-open` after Shipping has
 * been opened), whose example's last element after the "Example" heading is
 * inside an unnamed role="group" element on the web, in the state the walk
 * is taken in: all eighteen. Measured, not assumed, by
 * web_tests/c05_accordion.spec.js (each one's last element is the count,
 * "Presses: 0", inside the screen's column, a group), which fails if this
 * set and the page part ways. A record only: by the owner's decision of
 * 2026-12-15 (choice A) it no longer decides where the rule applies
 * (judgeOptions).
 */
const SLUGS = [
  'good-material', 'good-cupertino', 'good-custom', 'bad-no-state', 'bad-heading-on-button',
  'bad-no-heading', 'bad-hidden-panel', 'bad-expansion-tile', 'bad-cupertino-expansion-tile',
];
export const GROUP_END_EXAMPLES = new Set(SLUGS.flatMap((slug) => [slug, `${slug}-open`]));

/**
 * The options every walk is judged with: `{ endOfGroup: true }`, for any
 * label, known or not, by the owner's decision of 2026-12-15 (choice A,
 * above). The label is taken so callers need not change.
 */
export const judgeOptions = (_label) => ({ endOfGroup: true });

/**
 * Judges one walk taken with walkToEndWitnessed or stopsToEndWitnessed
 * (`{ stops, positions, reachedEnd, witness }`) of the walk `label`:
 * judgeExampleWalk, as it is, through judgeWithGroupEnd (the decision of
 * 2026-12-03, above), with the last stop of `expected` as the last expected
 * stop. `options` defaults to judgeOptions(label), the rule on; an explicit
 * `{ endOfGroup: false }` turns it off (tested, so the off switch stays
 * working).
 */
export function judgeWalk(walk, label, expected, screen = [], options = judgeOptions(label)) {
  return judgeWithGroupEnd(walk, expected.at(-1), options.endOfGroup,
    (stops, reachedEnd) => judgeExampleWalk(stops, reachedEnd, expected, screen));
}

/**
 * The console row for try `n` of the walk `label` in `browserName`, in its
 * format from before the decision of 2026-12-03: the stops after the
 * "Example" heading for a complete walk, every stop for any other, then the
 * verdict and its reason. A walk that ended on "end of group" also gets its
 * end witness (witnessText) and the recorded positions of its last two
 * stops, the ones the witness is checked against, so the transcript shows
 * what was checked. A walk without positions or witness (walkToEnd's) is
 * shown as before.
 */
export function record(browserName, label, n, walk, judged) {
  const { stops } = walk;
  const start = stops.indexOf(EXAMPLE_HEADING);
  const shown = (judged.verdict === 'complete' ? stops.slice(start + 1) : stops).join(' / ') || '(nothing)';
  let row = `C05VO ${browserName} ${label}-walk-${n} | ${shown} (${judged.verdict}: ${judged.reason})`;
  if (stops.at(-1) === END_OF_GROUP && 'witness' in walk) {
    const at = walk.positions?.slice(-2).map((p) => `at ${p}`).join(' and ') ?? 'no positions';
    row += ` [end witness: ${witnessText(walk.witness)}; "${stops.at(-2) ?? ''}" and "${END_OF_GROUP}" recorded ${at}]`;
  }
  return row;
}

/**
 * Walks up to `tries` times with `walkOnce()`, which resolves to
 * `{ stops, reachedEnd }` (and, from walkToEndWitnessed, `positions` and
 * `witness`), and judges each walk with `judge(stops, reachedEnd, walk)`,
 * `walk` the whole of what `walkOnce` resolved to.
 * `log(walk, stops, judged, taken)` is called for every try, `taken` again
 * the whole walk, so every attempt is kept. Stops at the first walk that is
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

// How web_tests/vo/c04_links_inline_with_text_vo.spec.js judges and repeats
// its VoiceOver walks. Kept apart from the spec, with no VoiceOver and no
// browser, so that web_tests/c04_links_inline_with_text.spec.js can test it
// on made-up walks in CI. Written after C02's c02_vo_walks.js (not imported:
// that file is another technique's), for screens that end with the example
// and have no count after it.
import { END_OF_GROUP, judgeWithGroupEnd, witnessText } from './vo_logic.js';

/** The heading every example screen has, as VoiceOver reads it. */
export const EXAMPLE_HEADING = 'heading level 2 Example';

/**
 * The note a custom solution shows above its "Example" heading
 * (CustomSolutionNote in lib/app/widgets.dart): the label, then the
 * example's own reason, its `customSolution` in
 * lib/techniques/c04_links_inline_with_text/
 * c04_links_inline_with_text.dart.
 * docs/custom-solutions.md lists the custom solutions.
 */
const customSolution = (reason) => 'Custom solution: not vetted by a real-world example. '
  + 'It is tested here in isolation, with screen-reader transcripts, but has not been built into a real app '
  + `and tested in a user journey. Do not treat it as a vetted technique. Why it is flagged: ${reason}`;

/**
 * What each C04 example screen shows above its "Example" heading, as
 * VoiceOver reads it: the screen's title as a level 1 heading, the line
 * that says whether it is a good or a bad example, a custom solution's
 * note (customSolution, above), and a bad example's defect
 * (ExampleScreen in lib/app/screens.dart, with the titles, reasons, and
 * defects of lib/techniques/c04_links_inline_with_text/
 * c04_links_inline_with_text.dart). web_tests/c04_links_inline_with_text.spec.js
 * checks that each screen shows these texts, so that a change to them is
 * caught.
 */
export const EXAMPLE_SCREENS = {
  'good-material': [
    'Material links in a sentence', 'Good example for Links inline with text. Material.',
    customSolution('An inline link built by hand: Semantics(link: true, linkUrl:) round an InkWell in a WidgetSpan, with key bindings, a focus ring, and sort keys; a TextSpan link takes no keyboard focus (FL-240).'),
  ],
  'good-cupertino': [
    'Cupertino links in a sentence', 'Good example for Links inline with text. Cupertino.',
    customSolution('An inline link built by hand from FocusableActionDetector, Semantics, and a GestureDetector in a WidgetSpan, in Cupertino\'s blue; Flutter has no link widget (FL-221) and a TextSpan link takes no focus (FL-240).'),
  ],
  'good-custom': [
    'Widgets-layer links in a sentence', 'Good example for Links inline with text. Widgets layer.',
    customSolution('An inline link built by hand from FocusableActionDetector, Semantics, and a GestureDetector in a WidgetSpan; a TextSpan link takes no keyboard focus (FL-240).'),
  ],
  'bad-text-span': [
    'Link in a text span', 'Bad example for Links inline with text. Widgets layer.',
    'Defect: A keyboard cannot reach the link.',
  ],
  'bad-out-of-order': [
    'Links read after their sentence', 'Bad example for Links inline with text. Material.',
    'Defect: A screen reader reads the sentence without its links, then the links.',
  ],
  'bad-colour-only': [
    'Links shown by colour alone', 'Bad example for Links inline with text. Material.',
    'Defect: Only a colour close to the text tells the links apart.',
  ],
  'bad-merged': [
    'Sentence and links as one element', 'Bad example for Links inline with text. Material.',
    'Defect: A screen reader finds the sentence as one link, and not the second link.',
  ],
};

const FIRST = 'link links in text';
const SECOND = 'link stand-alone links';
const IN_ORDER = ['Read about', FIRST, 'and', SECOND, 'first.'];

// slug -> everything VoiceOver speaks after the "Example" heading, to the
// end of the screen, in order, one entry for each element its cursor stops
// on. Because every stop is listed, the lists also show what is not spoken.
// Kept here, not in the VoiceOver spec, so that the tree spec can measure
// the element each list ends on (GROUP_END_EXAMPLES, a record).
export const EXAMPLES = {
  // The sentence is read in its order, each link in its place, with its
  // role and name.
  'good-material': IN_ORDER,
  'good-cupertino': IN_ORDER,
  'good-custom': IN_ORDER,
  // Bad examples: the defect must be audible where the web shows it. An <a>
  // with no href is read as a link (FL-032, as in C03's bad-no-address); the
  // defect is the keyboard (see the tree spec).
  'bad-text-span': ['Read about', FIRST, 'first.'],
  // The sentence without its links, as a group, then the links inside it
  // (FL-413, as in V13's first build).
  'bad-out-of-order': [
    'Read about and first. group',
    FIRST,
    SECOND,
    'end of Read about and first. group',
  ],
  // The defect is in what is drawn, not in what is heard.
  'bad-colour-only': IN_ORDER,
  // One link, the whole sentence.
  'bad-merged': ['link Read about links in text and stand-alone links first.'],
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
 *   reached the end of the screen with any expected stop not read, the
 *   title, the description, the heading, or a link included. This fails the
 *   test whichever try it is in.
 * - "complete": the walk reached the end and read exactly the whole screen.
 * - "incomplete": a walk cut short before the end (it ran out of moves)
 *   with nothing wrong so far: every stop it read is the expected one in
 *   its place. Only such a walk may be walked again.
 *
 * There is no exception for an empty first stop. C02 measured WebKit
 * reading a screen's level 1 heading as an empty phrase and allows it; no
 * C04 walk has shown it (docs/evidence/C04/voiceover-web.md: every walk
 * complete on its first try), so here it is a wrong stop like any other.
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
 * VoiceOver's final "end of group" (END_OF_GROUP), the principal's decision
 * of 2026-12-03 (S17's sixth web recording; the shared helpers
 * stopsToEndWitnessed, groupEndOf and judgeWithGroupEnd in vo_logic.js): one
 * final "end of group" straight after the whole expected list is recorded
 * and not judged, but only with its own end witness (one move back to the
 * last expected stop at its recorded position, one forward to "end of
 * group" at its own). Anything else after the last expected stop stays
 * wrong: another phrase, "end of group" twice, mid-walk, after a wrong
 * stop, or with a failed witness.
 *
 * The owner's decision of 2026-12-15 (choice A) applies the rule on every
 * walk judged against a whole expected list, any example: recordings that
 * day heard "end of group" with no unnamed group around the last element
 * (C13's good-action, S06's opened screens), so where the tree puts a group
 * does not predict where VoiceOver says it.
 *
 * GROUP_END_EXAMPLES is kept as a record, not a gate: it is what the tree
 * spec (web_tests/c04_links_inline_with_text.spec.js) measures, the
 * examples whose last named element after the heading, in the state the
 * walk is taken in, has an unnamed role="group" ancestor. The tree spec
 * expects the measured set to equal it and logs each example's
 * measurement. It no longer decides whether the rule applies. Every
 * screen's content is one group, the screen's column (PageScaffold,
 * lib/app/widgets.dart).
 */
export const GROUP_END_EXAMPLES = new Set([
  // Measured 2026-12-15: every example's last element after the heading
  // has a role="group" ancestor ("first." in five, bad-out-of-order's
  // second link, bad-merged's one link).
  'good-material', 'good-cupertino', 'good-custom',
  'bad-text-span', 'bad-out-of-order', 'bad-colour-only', 'bad-merged',
]);

/**
 * The options judgeWalk takes for any walk: the rule on a final "end of
 * group" applies on every walk, whatever its slug (the owner's decision of
 * 2026-12-15, choice A). `_slug` is kept so callers need not change;
 * judgeWalk still takes explicit options, so `{ endOfGroup: false }` turns
 * the rule off.
 */
export const judgeOptions = (_slug) => ({ endOfGroup: true });

/**
 * Judges one walk taken with walkToEndWitnessed (`walk`: `{ stops,
 * positions, reachedEnd, witness }`) by the decision of 2026-12-03
 * (judgeWithGroupEnd) and judgeExampleWalk, unchanged. `endOfGroup` is
 * judgeOptions(slug)'s, true on every walk (the owner's decision of
 * 2026-12-15, choice A); false, given explicitly, turns the rule off. With
 * it, a witnessed final "end of group" straight after the last expected
 * stop is left out of what
 * judgeExampleWalk sees, and GROUP_END_NOTE is added to the reason; a
 * failed witness is wrong; any other walk is judgeExampleWalk's as it
 * stands.
 */
export function judgeWalk(walk, expected, screen = [], { endOfGroup = false } = {}) {
  const lastExpected = [...screen, EXAMPLE_HEADING, ...expected].at(-1);
  return judgeWithGroupEnd(walk, lastExpected, endOfGroup,
    (stops, reachedEnd) => judgeExampleWalk(stops, reachedEnd, expected, screen));
}

/**
 * A judged walk's status, as the record's `[verdict <status>]` field
 * carries it for tool/voiceover_web.py, which reads that field instead of
 * the speech: "complete" is the parser's "right"; "wrong" and "incomplete"
 * are themselves. Anything else throws, so a record the parser cannot class
 * is never printed.
 */
export function status(judged) {
  const s = { complete: 'right', wrong: 'wrong', incomplete: 'incomplete' }[judged?.verdict];
  if (!s) throw new Error(`not a verdict: ${judged?.verdict}`);
  return s;
}

/**
 * The transcript record of try `n` of `slug`'s walk in `browserName`:
 * `C04VO <browser> <slug>-walk-<n> [verdict <status>] | <stops> (<verdict>:
 * <reason>)`. The spec adds the attempt (withAttempt, through
 * keepAttempts' print), so tool/voiceover_web.py keeps every attempt and
 * fails the run on any walk judged wrong. A complete walk read the screen's
 * own stops exactly as listed, so only what follows the heading is shown;
 * any other try is shown whole. When the walk ended on "end of group", its
 * end witness (witnessText) is added after the reason, with the positions
 * recorded for the last expected stop and for "end of group", which the
 * witness must match, so the transcript shows what was checked.
 */
export function walkRecord(browserName, slug, n, walk, judged) {
  const { stops } = walk;
  const start = stops.indexOf(EXAMPLE_HEADING);
  const shown = (judged.verdict === 'complete' ? stops.slice(start + 1) : stops).join(' / ') || '(nothing)';
  const k = stops.length;
  const witness = stops.at(-1) === END_OF_GROUP
    ? `; end witness: ${witnessText(walk.witness)}; recorded: "${stops[k - 2]}" at ${walk.positions?.[k - 2]}, "${END_OF_GROUP}" at ${walk.positions?.[k - 1]}`
    : '';
  return `C04VO ${browserName} ${slug}-walk-${n} [verdict ${status(judged)}] | ${shown} (${judged.verdict}: ${judged.reason}${witness})`;
}

/**
 * The record of an attempt that stopped before it was done (keepAttempts
 * in vo_attempts.js prints it, with the attempt), under the example's own
 * key, with the error's first line: tool/voiceover_web.py lists it as
 * incomplete. As C14's.
 */
export const abortedRecord = (browserName, slug, error) =>
  `C04VO ${browserName} ${slug} [aborted] | ${String(error?.message ?? error).split('\n')[0]}`;

/**
 * Walks up to `tries` times with `walkOnce()`, which resolves to a walk
 * `{ stops, reachedEnd, ... }`, and judges each walk with
 * `judge(stops, reachedEnd, walk)`. `log(n, stops, judged, walk)` is called
 * for every try, so every attempt is kept. Stops at the first walk that is
 * "wrong" or "complete" and returns its verdict, with the number of walks
 * made; if no try was either, "incomplete". A wrong walk is never followed
 * by another try, so a later correct walk cannot hide it.
 */
export async function runWalks(walkOnce, judge, { tries = 3, log = () => {} } = {}) {
  let judged = { verdict: 'incomplete', reason: 'no walk was made' };
  for (let n = 1; n <= tries; n++) {
    const walk = await walkOnce();
    judged = judge(walk.stops, walk.reachedEnd, walk);
    log(n, walk.stops, judged, walk);
    if (judged.verdict !== 'incomplete') return { ...judged, walks: n };
  }
  return { ...judged, walks: tries };
}

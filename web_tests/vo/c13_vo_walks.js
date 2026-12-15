// How web_tests/vo/c13_snackbar_vo.spec.js judges and repeats its
// VoiceOver walks. Kept apart from the spec, with no VoiceOver and no
// browser, so that web_tests/c13_snackbar.spec.js can test it on made-up
// walks in CI. Written after C04's c04_vo_walks.js (not imported: that file
// is another technique's). A C13 walk reads a screen whose message is shown,
// and a banner's message sits above the screen's description, so the judge
// takes the whole screen as one list.
//
// "end of group": the principal's decision of 2026-12-03, for every
// technique's example screens, applied with the shared helpers in
// vo_logic.js (END_OF_GROUP, stopsToEndWitnessed, groupEndOf,
// judgeWithGroupEnd, GROUP_END_NOTE, witnessText; walkToEndWitnessed in
// vo_helpers.js). On every walk judged against a whole expected list (the
// owner's decision of 2026-12-15, choice A), one final "end of group"
// straight after the last expected stop is recorded and not judged, with
// its own end witness. Which examples end inside an unnamed group, as the
// tree spec measures (GROUP_END_EXAMPLES), is kept as a record and no
// longer decides it: the 2026-12-15 recording heard it after good-action,
// which the tree measures outside one. Anything else after the last
// expected stop is wrong, as before (judgeShownWalk).
import { END_OF_GROUP, judgeWithGroupEnd, witnessText } from './vo_logic.js';

/** The heading every example screen has, as VoiceOver reads it. */
export const EXAMPLE_HEADING = 'heading level 2 Example';

/**
 * What each C13 example screen shows above its "Example" heading, as
 * VoiceOver reads it: the screen's title as a level 1 heading, the line
 * that says whether it is a good or a bad example, and a bad example's
 * defect (ExampleScreen in lib/app/screens.dart, with the titles and
 * defects of lib/techniques/c13_snackbar/c13_snackbar.dart). No C13 example
 * is a custom solution (docs/custom-solutions.md), so no screen has the
 * note. web_tests/c13_snackbar.spec.js checks that each screen shows these
 * texts, so that a change to them is caught.
 */
export const EXAMPLE_SCREENS = {
  'good-action': ['SnackBar with an action', 'Good example for Snackbar and transient messages. Material.'],
  'good-message': ['SnackBar whose news is also on the page', 'Good example for Snackbar and transient messages. Material.'],
  'good-banner': ['MaterialBanner', 'Good example for Snackbar and transient messages. Material.'],
  'bad-action-times-out': [
    'Action that times out', 'Bad example for Snackbar and transient messages. Material.',
    'Defect: Undo goes after four seconds, and nothing gives more time.',
  ],
  'bad-only-in-message': [
    'Information only in a SnackBar', 'Bad example for Snackbar and transient messages. Material.',
    'Defect: The code is shown for four seconds and nowhere else.',
  ],
  'bad-inline-banner': [
    'Banner put in the page', 'Bad example for Snackbar and transient messages. Material.',
    'Defect: The banner is not announced.',
  ],
};

/** The stops VoiceOver reads above the "Example" heading of `slug`'s screen. */
export const screenStops = (slug) => {
  const [title, ...lines] = EXAMPLE_SCREENS[slug];
  return [`heading level 1 ${title}`, ...lines];
};

/**
 * Judges one walk: `stops` in order, whether the walk reached the end of the
 * screen (two moves in a row that changed nothing), and `whole`, everything
 * VoiceOver must say from the stop after Back to the end of the screen, in
 * order. The walk must read exactly `whole`, every stop in its place and
 * nothing else. Returns `{ verdict, reason }`, the verdict one of:
 *
 * - "wrong": a stop that is not the one expected in its place (a stop read
 *   in other words, an empty phrase, a stop skipped so that a later one
 *   comes early, a stop after the last expected one), or a walk that
 *   reached the end of the screen with any expected stop not read. This
 *   fails the test whichever try it is in.
 * - "complete": the walk reached the end and read exactly `whole`.
 * - "incomplete": a walk cut short before the end (it ran out of moves)
 *   with nothing wrong so far. Only such a walk may be walked again.
 *
 * There is no exception for an empty first stop, as in C04.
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
 * Walks up to `tries` times with `walkOnce()`, which resolves to
 * `{ stops, reachedEnd }` (or a walk of stopsToEndWitnessed, with its
 * positions and end witness), and judges each walk with
 * `judge(stops, reachedEnd, taken)`, `taken` the whole walk.
 * `log(walk, stops, judged, taken)` is called for every try. Stops at the first walk that is "wrong" or "complete" and
 * returns its verdict, with the number of walks made; if no try was either,
 * "incomplete". A wrong walk is never followed by another try.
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

/**
 * The whole screen of each example whose message stays, once it is shown,
 * as VoiceOver reads it from the stop after Back. Set from the first two
 * recordings (2026-11-22, docs/evidence/probes/c13/voiceover-web-round1-fail.md.txt
 * and voiceover-web-round2-fail.md.txt): the message is the group's name,
 * read with "group" on entering it, and is not a stop of its own inside
 * it; VoiceOver says "end of" the group on leaving it. The banner is read
 * straight after the screen's title, before its description, where it is
 * drawn.
 *
 * The browsers differ at Close, and at nothing else: Chromium read it
 * "Close Close", with no role, in both recordings, and WebKit "Close
 * button" in both. After the second recording's walk, Close's tooltip was
 * shown in both browsers. While it is shown the tree names the button
 * "Close Close" and keeps its role, a button
 * (docs/evidence/probes/c13/close_probe.txt; FL-249). Each browser's list
 * is exact.
 */
const CLOSE = { chromium: 'Close Close', webkit: 'Close button' };

/** The whole expected walk of `slug`, with its message shown, in `browserName`. */
export function shownWalk(slug, browserName) {
  if (!(browserName in CLOSE)) throw new Error(`no expected walk for ${browserName}`);
  switch (slug) {
    case 'good-action':
      return [
        ...screenStops('good-action'),
        EXAMPLE_HEADING,
        'Archive message button',
        'Archived: 1',
        'Message archived group',
        'Undo button',
        CLOSE[browserName],
        'end of Message archived group',
      ];
    case 'good-banner':
      return [
        screenStops('good-banner')[0],
        'You are offline. group',
        'Go online button',
        'end of You are offline. group',
        ...screenStops('good-banner').slice(1),
        EXAMPLE_HEADING,
        'Go offline button',
        'Status: offline',
      ];
    default:
      throw new Error(`no expected walk for ${slug}`);
  }
}

/** The examples whose screen is walked with the message shown. */
export const SHOWN_SLUGS = ['good-action', 'good-banner'];

/**
 * A record, not a gate: the examples walked whose last element after the
 * "Example" heading is inside an unnamed `role="group"` element on the
 * web, with the message shown, as web_tests/c13_snackbar.spec.js measures
 * in Chromium. The bare "end of group" is VoiceOver leaving a group with
 * no name; leaving a named one reads "end of <name> group".
 *
 * - good-banner: "Status: offline", inside the screen's column, an
 *   unnamed group (PageScaffold, lib/app/widgets.dart). In the set.
 * - good-action: Close, whose only group is the SnackBar's own, "Message
 *   archived" (the SnackBar is not in the screen's column). Its list
 *   already ends on VoiceOver's "end of Message archived group". Not in
 *   the set, yet the recording of 2026-12-15
 *   (docs/evidence/probes/c13/voiceover-web-2026-12-15-fail.md.txt) heard
 *   a bare "end of group" after it, with its end witness holding.
 *
 * So the measurement does not predict where VoiceOver says "end of group",
 * and, by the owner's decision of 2026-12-15 (choice A), it no longer
 * decides the rule: judgeOptions gives every walk the rule. The tree spec
 * still measures this set and asserts it equals what it measures.
 */
export const GROUP_END_EXAMPLES = new Set(['good-banner']);

/**
 * The options the walk judge takes for example `slug`: the rule on every
 * walk, any slug (the owner's decision of 2026-12-15, choice A). The slug
 * is still taken, so callers need not change, and no longer matters.
 */
export const judgeOptions = () => ({ endOfGroup: true });

/**
 * Judges one walk of stopsToEndWitnessed (`walk`: `{ stops, positions,
 * reachedEnd, witness }`) of `slug`'s screen against `whole`, its expected
 * list: judgeWalk, unchanged, through judgeWithGroupEnd, so that a final
 * "end of group" straight after the last expected stop, with its end
 * witness holding, is left out of what judgeWalk sees and noted in the
 * reason (GROUP_END_NOTE), on every example (the principal's decision of
 * 2026-12-03, on every walk by the owner's decision of 2026-12-15, choice
 * A). A failed witness is wrong; "end of group" twice, mid-walk, or after
 * any other stop is wrong as before. `options` defaults to
 * judgeOptions(slug); `{ endOfGroup: false }` turns the rule off, so that
 * a final "end of group" is a stop after the last expected one, wrong.
 */
export function judgeShownWalk(walk, slug, whole, options = judgeOptions(slug)) {
  return judgeWithGroupEnd(walk, whole[whole.length - 1], options.endOfGroup,
    (stops, reachedEnd) => judgeWalk(stops, reachedEnd, whole));
}

/**
 * The VoiceOver record of try `n` of `slug`'s walk in `browserName`, as
 * console lines, each "C13VO <browser> <row> | <text>". The first is the
 * row it always had: the stops, then the verdict and its reason. When the
 * walk ended on "end of group", two rows follow, so the evidence shows what
 * was checked: `-walk-<n>-end`, the end witness (witnessText), and
 * `-walk-<n>-positions`, the cursor's position at each stop.
 */
export function walkRecord(browserName, slug, n, walk, judged) {
  const at = `C13VO ${browserName} ${slug}-walk-${n}`;
  const lines = [`${at} | ${walk.stops.join(' / ') || '(nothing)'} (${judged.verdict}: ${judged.reason})`];
  if (walk.stops[walk.stops.length - 1] === END_OF_GROUP) {
    lines.push(`${at}-end | ${witnessText(walk.witness)}`);
    lines.push(`${at}-positions | ${(walk.positions ?? []).join(' / ') || '(none)'}`);
  }
  return lines;
}

/**
 * Judges one after-action recording (FL-297): `before`, the phrase
 * VoiceOver last said before Enter on the message's action; `heard`, every
 * new phrase it gave in the six seconds after (heardAfter leaves out one
 * equal to `before`); `said`, the message the action shows. It asserts
 * nothing about whether `said` or the move to Back is heard: the recordings
 * varied (docs/specs/C13-snackbar.md, section 7). Returns `{ verdict,
 * reason }`:
 *
 * - "wrong": the phrase before the press already held the message, or was
 *   "Back", so what follows could be stale; or nothing at all was heard,
 *   an empty capture.
 * - "recorded": anything else. The row is logged, and proves nothing
 *   either way about whether VoiceOver presents the message.
 *
 * The spec also requires the page's line to have changed back (the action
 * acted) and assertCaptureIsLive after the six seconds.
 */
export function judgeAfterAction(before, heard, said) {
  if ((before ?? '').includes(said)) {
    return { verdict: 'wrong', reason: `the phrase before the press, "${before}", already held "${said}"` };
  }
  if (before === 'Back') return { verdict: 'wrong', reason: 'the phrase before the press was already "Back"' };
  if (!heard.length || heard.every((p) => !p)) return { verdict: 'wrong', reason: 'nothing was heard after the press' };
  return { verdict: 'recorded', reason: `${heard.length} phrase(s) recorded; nothing is asserted about them` };
}

// How web_tests/vo/v02_high_contrast_vo.spec.js walks, judges and repeats
// its VoiceOver walks, and how web_tests/v02_high_contrast.spec.js judges
// the committed transcript again. Kept apart from the spec, with no VoiceOver
// and no browser, so that the web tree spec can test it on made-up walks in
// CI. A copy of V01's v01_vo_walks.js (branch origin/v01-colour-contrast),
// which is S16's s16_vo_walks.js (on main) with the update the S08 to S12
// judges have on branch origin/web-vo-judges-s08-s12 (the positions row, a
// stop's "/" and "\" escaped, both wordings of VoiceOver's help message, the
// end witness's move back reading that help), and V01's own text-field rules
// (the principal's decisions of 2026-11-28 after V01's first web recording).
// V02's own: the screens, the expected stops, the roles spokenRole knows, and
// the field patterns.
//
// Why V01's text-field rules and not S16's walk alone: every V02 example has a
// text field with a hint, a placeholder, or an error, and such a field's
// element changes when VoiceOver's cursor gives it DOM focus
// (docs/evidence/probes/v02/fields_web.txt): good-material's and
// bad-ignores-preference's input has aria-label "Email" at rest and "Email\nRequired"
// with placeholder "Required" when focused; bad-hovered-error's "Email\n<its
// error>" at rest and "Email\nRequired\n<its error>" with placeholder
// "Required" when focused (measured with the error "Enter an email address",
// which became "Not valid" after iOS VoiceOver read the longer one twice); each Cupertino field "Email\nRequired" at
// rest and the same with placeholder "Required" when focused. V01's first
// recording read such a field in more than one form by focus, once both forms
// at the same position. So, for the fields only:
//
// - each field is marked in EXPECTED_STOPS as a text field with a hint
//   (fieldWithHint) and judged by its own pattern, one stop:
//   FIELD_PATTERN, `^Email( Required){0,2} edit text$`, V01's, for the four
//   fields with a hint or a placeholder, and ERROR_FIELD_PATTERN,
//   `^Email( Required)? Not valid( Required)? edit text$`, for
//   bad-hovered-error's field, whose error is in its name in every form;
//   bad-ignores-preference's field alone may also be read "Email Required",
//   its name with focus and no role (NAME_ONLY_FIELD_PATTERN, FL-142's
//   Chromium form, heard in the fifth web recording);
// - a reading in a form of a field pattern at exactly the position of the
//   stop before it, when that stop was read in such a form, is that stop
//   read again (a re-read): not a stop; it stays in the walk's row, and its
//   position is written "re-read <bounds>" on the positions row;
// - the end witness, when the last stop is a field (good-cupertino's and
//   bad-no-contrast-variant's): the move forward may read an empty phrase or
//   another form of it, at exactly its recorded position; the move back may
//   read the stop before the last in its other field form only if that stop
//   is a field, at exactly its recorded position.
//
// Every other stop is judged exactly. The expected lists are predictions
// (EXPECTED_STOPS says from what), and the web VoiceOver recording, which
// the principal makes, is what checks them.
//
// What a walk can show: VoiceOver's last phrase is text. A colour is drawn,
// not spoken, so no V02 defect is in it, and nothing said changes with the
// request for more contrast: these lists judge words, and a bad example's
// controls are expected to read as a good example's do. The contrast is
// judged by web_tests/v02_high_contrast.spec.js, from Chromium's screenshots.

/**
 * How VoiceOver's own help message for the element under its cursor starts,
 * in both its wordings: "You are currently on a button, …", and "You are
 * currently in a empty group.", first captured in S08's ninth web recording
 * (2026-11-28), which the principal decided is the same kind of message.
 * Defined here, not taken from vo_logic.js, whose VO_HELP on main has only
 * the first wording (the second is on branch origin/web-vo-judges-s08-s12);
 * the VoiceOver spec tests with this one.
 */
export const VO_HELP = /^You are currently (?:on|in) /;

/**
 * A phrase as the walk records it: every run of white space, a line break
 * included, one space, and none at either end. VoiceOver's last phrase,
 * read over AppleScript, comes so already (runAppleScript in vo_logic.js);
 * the phrase Guidepup logs is made so in the VoiceOver spec. The Cupertino
 * fields' names hold a line break ("Email\nRequired", their aria-label), and
 * a line break in a phrase would cut the walk's console row in two:
 * tool/voiceover_web.py reads each row to the end of its line only.
 */
export const spokenText = (raw) => String(raw).replace(/\s+/g, ' ').trim();

/** The heading every example screen has, as VoiceOver reads it. */
export const EXAMPLE_HEADING = 'heading level 2 Example';

/**
 * What each V02 example screen shows above its "Example" heading, as
 * VoiceOver reads it: the screen's title as a level 1 heading, the line
 * that says whether it is a good or a bad example, and a bad example's
 * defect (ExampleScreen in lib/app/screens.dart, with the titles and
 * defects of lib/techniques/v02_high_contrast/v02_high_contrast.dart).
 * No V02 example is a custom solution, so no screen has the custom solution
 * note. web_tests/v02_high_contrast.spec.js checks that each screen shows
 * these texts, so that a change to them is caught.
 */
export const EXAMPLE_SCREENS = {
  'good-material': ['Theme with more contrast on request', 'Good example for High contrast preference. Material.'],
  'good-cupertino': ['Cupertino grey with a contrast variant', 'Good example for High contrast preference. Cupertino.'],
  'bad-ignores-preference': [
    'Theme that ignores the request', 'Bad example for High contrast preference. Material.',
    'Defect: Asking for more contrast changes nothing.',
  ],
  'bad-hovered-error': [
    'Field in error under the contrast theme', 'Bad example for High contrast preference. Material.',
    'Defect: With more contrast, hovering hides the label.',
  ],
  'bad-no-contrast-variant': [
    'Cupertino grey with no contrast variant', 'Bad example for High contrast preference. Cupertino.',
    'Defect: Asking for more contrast changes nothing.',
  ],
};

/**
 * How a text field with a hint may be read, after its white space is made
 * single spaces (spokenText): "Email", "Required" none, once or twice, then
 * "edit text". The principal's decision of 2026-11-28: VoiceOver read
 * "Email Required edit text" for a Cupertino field without focus, whose
 * aria-label is "Email\nRequired", and "Email Required Required edit text"
 * for a field with DOM focus, which also has placeholder "Required"; a
 * Material field without focus has aria-label "Email".
 */
export const FIELD_PATTERN = /^Email( Required){0,2} edit text$/;

/**
 * How bad-hovered-error's field may be read, from its element in Chromium
 * and WebKit (docs/evidence/probes/v02/error_field_web.txt, 2026-12-03):
 * its aria-label, "Email\nNot valid" at rest and "Email\nRequired\nNot
 * valid" with DOM focus (the error Text merged into the field's label by
 * the catalog's TestId, whose MergeSemantics takes it in, FL-183; without
 * that wrapper the error Text is its own node, error_node.txt); its
 * aria-description, "Not valid" in both (the
 * decorator's own `Semantics(hint: errorText)`, which the web engine writes
 * as aria-description); and, with focus, placeholder "Required". So:
 * "Email", "Required" or not, "Not valid" (the label), then at most one
 * more "Not valid" (the description) and at most one more "Required" (the
 * placeholder), in either order, then "edit text". The first web recording
 * (2026-12-03, docs/evidence/probes/v02/voiceover-web-round1-fail.md.txt)
 * read "Email Required Not valid Not valid edit text" in both browsers.
 * Recorded and not judged: how many times "Required" and "Not valid" are
 * read, within these forms. Still judged: one stop, in its place, its name
 * beginning "Email", the role "edit text", "Not valid" at least once and
 * at most twice, "Required" at most twice.
 */
export const ERROR_FIELD_PATTERN = /^Email( Required)? Not valid( Not valid( Required)?| Required( Not valid)?)? edit text$/;

/**
 * How bad-ignores-preference's field, and no other, may be read: in a form of
 * FIELD_PATTERN, or "Email Required" alone, its name with DOM focus
 * ("Email\nRequired", its aria-label) with no placeholder and no role. That
 * is the form FL-142 records for a Material field with a label and a hint on
 * arrival in Chromium, and F02's web transcript reads for one ("Date of birth
 * DD/MM/YYYY", F02's expected list for Chromium). The principal's fifth web
 * recording (2026-12-04, docs/evidence/probes/v02/voiceover-web-round5-fail.md.txt)
 * read this field so in Chromium, and its end witness's move back read it
 * "Email Required Required edit text" at the same position: VoiceOver's
 * whole phrase for the field, not a phrase cut short, so a form of this one
 * field (the principal's instruction of 2026-12-04: decide from the evidence,
 * and widen nothing beyond the field it was heard on). The other fields,
 * good-material's of the same kind included, still need the role.
 */
export const NAME_ONLY_FIELD_PATTERN = /^(Email( Required){0,2} edit text|Email Required)$/;

/** Every field pattern. */
export const FIELD_PATTERNS = [FIELD_PATTERN, ERROR_FIELD_PATTERN, NAME_ONLY_FIELD_PATTERN];

/**
 * Whether `reading` is a form of some text field with a hint: of any field
 * pattern. For the tests' description of the patterns only: a stop, a
 * re-read and an end witness are each matched by matchesStop against the
 * one field expected there, never by this (the first review of pull
 * request 226: matched by any pattern, a re-read or a witness could invent
 * or lose the error).
 */
export const fieldForm = (reading) => FIELD_PATTERNS.some((p) => p.test(spokenText(reading)));

/**
 * A stop of an expected list that is a text field with a hint (a
 * field-pattern stop): judged by its pattern (FIELD_PATTERN unless given), not by its words. `sample` is
 * a reading the first recording heard for it, for made-up walks only.
 */
const fieldWithHint = (sample, pattern = FIELD_PATTERN) => Object.freeze({ kind: 'text field with a hint', pattern, sample });

/**
 * A stop of an expected list that is a text field with no hint: its words
 * are judged exactly (`text`); the mark matters only to the end witness's
 * move forward (witnessForwardHolds).
 */
const textField = (text) => Object.freeze({ kind: 'text field', text, sample: text });

/** Whether an expected stop is a text field with a hint (fieldWithHint). */
export const isFieldWithHint = (entry) => entry !== null && typeof entry === 'object' && entry.kind === 'text field with a hint';

/** Whether an expected stop is marked a text field, with a hint or not. */
export const isMarkedField = (entry) => isFieldWithHint(entry)
  || (entry !== null && typeof entry === 'object' && entry.kind === 'text field');

/**
 * Whether `reading` is the expected stop `entry`: a plain stop and a text
 * field with no hint by their words exactly, a text field with a hint by
 * FIELD_PATTERN.
 */
export function matchesStop(reading, entry) {
  if (isFieldWithHint(entry)) return entry.pattern.test(spokenText(reading));
  if (isMarkedField(entry)) return reading === entry.text;
  return reading === entry;
}

/** A reading of an expected stop, for made-up walks: its words, or a field's sample. */
export const readingOf = (entry) => (typeof entry === 'string' ? entry : entry.sample);

/** An expected stop as a judge's reason names it. */
export const stopLabel = (entry) => (isFieldWithHint(entry)
  ? `a text field with a hint, ${entry.pattern}` : `"${readingOf(entry)}"`);

// slug -> everything VoiceOver speaks (web_tests/vo/v02_high_contrast_vo.spec.js,
// which judges each walk against it; kept here so that the web tree spec
// can judge the committed transcript with it too) after the "Example"
// heading, to the end of the screen, in order, one entry for each element
// its cursor stops on. Predicted, not recorded: from the page's elements
// (the web tree spec; docs/evidence/probes/v02/fields_web.txt) and from what
// V01's recording read for the same kinds of element (docs/evidence/V01/
// voiceover-web.md on V01's branch: "We reply within two days.", the
// fields' forms, "Send button"). Each field is a field-pattern stop; its
// sample is the form V01's recording read for the same kind of field.
const MATERIAL_FIELD = fieldWithHint('Email Required Required edit text');
const CUPERTINO_FIELD = fieldWithHint('Email Required edit text');
const ERROR_FIELD = fieldWithHint('Email Not valid edit text', ERROR_FIELD_PATTERN);
const NAME_ONLY_FIELD = fieldWithHint('Email Required Required edit text', NAME_ONLY_FIELD_PATTERN);
const form = (field) => ['We reply within two days.', field, 'Send button'];

export const EXPECTED_STOPS = {
  'good-material': form(MATERIAL_FIELD),
  'good-cupertino': [CUPERTINO_FIELD],
  'bad-ignores-preference': form(NAME_ONLY_FIELD),
  'bad-hovered-error': form(ERROR_FIELD),
  'bad-no-contrast-variant': [CUPERTINO_FIELD],
};

/** The stops VoiceOver reads above the "Example" heading of `slug`'s screen. */
export const screenStops = (slug) => {
  const [title, ...lines] = EXAMPLE_SCREENS[slug];
  return [`heading level 1 ${title}`, ...lines];
};

/**
 * Everything a walk must read, in order: `screen` (screenStops), the
 * "Example" heading, then `expected`. collectWalk takes it to know which
 * stops are marked text fields (its re-reads and its end witness).
 */
export const wholeScreen = (expected, screen = []) => [...screen, EXAMPLE_HEADING, ...expected];

/**
 * The role a help message names: "button" for "You are currently on a
 * button, …". Both of VoiceOver's wordings, "You are currently on a …" and
 * "You are currently in a …" (VO_HELP); "empty group" in the second, as
 * S08's ninth recording heard it, is taken as a group.
 */
export function helpRole(phrase) {
  const m = /^You are currently (?:on|in) (?:an? )?(.+?)(?:,| inside of |\.)/.exec(phrase);
  return m ? m[1].trim().replace(/^empty /, '') : null;
}

/**
 * The role VoiceOver spoke in a reading, from the role part of the reading
 * only, never from the element's name: "heading" for "heading level 1
 * Choice shown by a shape"; "button" for "Week current item button";
 * "checkbox" for "Send me updates unchecked checkbox"; "radio button" for
 * "Day Not selected radio button, 1 of 3"; "radio group" for "Calendar view
 * radio group"; "text field", the words of VoiceOver's help message, for
 * "Email edit text". Null for a reading with no role part, such as a plain
 * text, and for the end of a group ("end of Calendar view radio group"):
 * such a stop allows no help message after it. These are the roles V01's
 * lists expect.
 */
export function spokenRole(reading) {
  if (/^heading level \d+ /.test(reading)) return 'heading';
  if (/^end of /.test(reading)) return null;
  if (/ button$/.test(reading)) return 'button';
  if (/ checkbox$/.test(reading)) return 'checkbox';
  if (/ radio button, \d+ of \d+$/.test(reading)) return 'radio button';
  if (/ radio group$/.test(reading)) return 'radio group';
  if (/ edit text$/.test(reading)) return 'text field';
  return null;
}

/**
 * Whether stop `i` of a walk is a help message about the stop before it:
 * VO_HELP, the cursor at the same position as for stop `i - 1` (from
 * `positions`, the walk's record of where the cursor was at each stop), the
 * stop before it a reading, neither empty nor a help message, and the role
 * the help names the same as the role spoken in that reading (spokenRole),
 * never a word of the element's name. False whenever any of that cannot be
 * shown, `positions` missing included.
 */
export function helpAfterStop(stops, positions, i) {
  if (!VO_HELP.test(stops[i]) || i === 0 || !Array.isArray(positions)) return false;
  if (positions.length !== stops.length || positions[i] !== positions[i - 1]) return false;
  const before = stops[i - 1];
  if (before === '' || VO_HELP.test(before)) return false;
  const role = helpRole(stops[i]);
  return role !== null && role === spokenRole(before);
}

/**
 * Every row name of a transcript (`<row>-walk-<n>`), with the stops its
 * walk must read after the "Example" heading (`expected`) and the screen's
 * own stops before it (`screen`): one per example.
 */
export const TRANSCRIPT_ROWS = Object.fromEntries(Object.entries(EXPECTED_STOPS)
  .map(([slug, expected]) => [slug, { expected, screen: screenStops(slug) }]));

/**
 * Judges one walk of an example screen with no gaps: `walked`, its stops in
 * order, whether the walk reached the end of the screen, `expected`,
 * everything VoiceOver must say after the "Example" heading to the end of
 * the screen, in order, `screen`, the stops the screen has before the
 * heading (screenStops), and `positions`, the cursor's position at each
 * stop, when the walk recorded them. The walk must read the whole screen:
 * `screen`, then the heading, then `expected`, every stop in its place and
 * nothing else. S08's judge, as S16's copy has it. Returns
 * `{ verdict, reason }`, the verdict one of:
 *
 * - "wrong": a stop past the last expected one, empty or not, which is
 *   looked for before anything else (an empty phrase there is an element
 *   the screen does not have, not a failed capture of one it does); a stop
 *   that READ something other than the one expected in its place; or a walk
 *   that reached the end with any expected stop not read. A walk with a
 *   wrong reading is wrong even if a capture in it also failed.
 * - "incomplete": a stop read as an empty phrase (a failed capture, which
 *   holds the place of the stop expected there), with nothing wrong read;
 *   or a walk that did not reach its end, every stop so far right (judgeWalk
 *   makes that one wrong: a walk that ran out of moves is wrong for good).
 *   No expected stop is empty, so an empty phrase never passes.
 * - "complete": the walk reached the end and read exactly the whole screen,
 *   with no empty stop.
 *
 * A help message (VO_HELP) is left out only when helpAfterStop ties it to
 * the stop before it; any other is a stop like any other, and since no
 * expected stop is a help message it is wrong.
 *
 * An expected stop is matched by matchesStop: a text field with a hint by
 * FIELD_PATTERN, every other stop by its words exactly. `rereads` lists the
 * walk's re-reads (`{ after, phrase, position }`, collectWalk): each must
 * hold by rereadProblem, and the stop it re-reads must be judged in the
 * place of a text field with a hint; otherwise the walk is wrong. A re-read
 * is not a stop.
 */
export function judgeExampleWalk(walked, reachedEnd, expected, screen = [], positions = undefined, rereads = []) {
  const keep = walked.map((_, i) => !helpAfterStop(walked, positions, i));
  const stops = walked.filter((_, i) => keep[i]);
  const whole = wholeScreen(expected, screen);
  const reread = rereadPlaces(walked, positions, keep, rereads);
  if (typeof reread === 'string') return { verdict: 'wrong', reason: reread };
  const empty = [];
  for (let i = 0; i < stops.length; i++) {
    if (i >= whole.length) {
      return { verdict: 'wrong', reason: `"${stops[i]}" was read after the last expected stop` };
    }
    if (reread.has(i) && !isFieldWithHint(whole[i])) {
      return { verdict: 'wrong', reason: `stop ${i + 1}, "${stops[i]}", was read again at its position, where ${stopLabel(whole[i])}, no text field with a hint, was expected` };
    }
    const other = (reread.get(i) ?? []).find((phrase) => !matchesStop(phrase, whole[i]));
    if (other !== undefined) {
      return { verdict: 'wrong', reason: `stop ${i + 1} was read again as "${other}", not a form of ${stopLabel(whole[i])}, the field expected there` };
    }
    if (stops[i] === '') {
      empty.push(i + 1);
      continue;
    }
    if (!matchesStop(stops[i], whole[i])) {
      return { verdict: 'wrong', reason: `stop ${i + 1} was "${stops[i]}" where ${stopLabel(whole[i])} was expected` };
    }
  }
  if (reachedEnd && stops.length < whole.length) {
    return {
      verdict: 'wrong',
      reason: `the walk reached the end after ${stops.length} of the ${whole.length} expected stops; ${stopLabel(whole[stops.length])} was never read`,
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
 * Why a re-read `r` (`{ after, phrase, position }`: read after stop `after`
 * of `walked`, counted from 1) is not one, or null when it is: the stop it
 * follows must be a stop of the walk (not a help message left out), and
 * the re-read must be at exactly the position recorded for that stop
 * (`positions`, one per stop of `walked`). With no positions it cannot be
 * shown, and is not one. The principal's decision 3 of 2026-11-28. Whether
 * the stop and its re-read are forms of the field expected at that place
 * is judged where the stop is placed (judgeExampleWalk, judgeWalk), by
 * matchesStop against that field alone, never by any field pattern (the
 * first review of pull request 226).
 */
export function rereadProblem(walked, positions, keep, r) {
  const k = r.after;
  if (!Number.isInteger(k) || k < 1 || k > walked.length || !keep[k - 1]) {
    return `a re-read "${r.phrase}" after stop ${k}, which the walk does not have`;
  }
  if (!Array.isArray(positions) || positions.length !== walked.length || positions[k - 1] !== r.position) {
    return `a re-read "${r.phrase}" after stop ${k} at ${r.position}, not at that stop's recorded position`;
  }
  return null;
}

/**
 * The places, among the stops that `keep` keeps, of the stops `rereads`
 * re-read (a Map from index to the phrases read again there), or the reason
 * one of them is not a re-read (rereadProblem), as a string.
 */
function rereadPlaces(walked, positions, keep, rereads) {
  const places = new Map();
  for (const r of rereads) {
    const problem = rereadProblem(walked, positions, keep, r);
    if (problem) return problem;
    const at = keep.slice(0, r.after).filter(Boolean).length - 1;
    places.set(at, [...(places.get(at) ?? []), r.phrase]);
  }
  return places;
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

/**
 * VoiceOver's announcement as its cursor leaves a group, "end of group".
 * S17's sixth web recording (2026-12-03) read it in Chromium after the
 * last expected stop of two examples, at the page's own bounds, not on an
 * element; none of its earlier recordings had it. The principal's decision
 * of 2026-12-03, for every technique's example screens: it is VoiceOver's
 * own announcement and varies between recordings, so it is recorded and
 * not judged, on the examples whose last element is inside a group on the
 * web (GROUP_END_EXAMPLES). S17's rule (s17_vo_walks.js on its branch,
 * read, not imported).
 */
export const END_OF_GROUP = 'end of group';

/**
 * The examples whose last element is inside a `role="group"` element on the
 * web: all five. Every example screen's content is one group (the screen's
 * column, PageScaffold in lib/app/screens.dart), and each example's last
 * element (the button "Send", or a Cupertino field) is inside it, as the
 * web tree spec measures ("the last element of each example marked for
 * "end of group" is inside a group").
 */
export const GROUP_END_EXAMPLES = new Set([
  'good-material', 'good-cupertino', 'bad-ignores-preference', 'bad-hovered-error', 'bad-no-contrast-variant',
]);

/** The options judgeCollectedWalk takes for example `slug`. */
export const judgeOptions = (slug) => ({ endOfGroup: GROUP_END_EXAMPLES.has(slug) });

/**
 * A trailing "end of group" taken off a walk, by S17's rule: on an example
 * marked for it (`endOfGroup`), the walk's last stop exactly "end of group"
 * straight after a stop that is the screen's last expected one (`whole`,
 * wholeScreen), with no unresolved read or re-read after it, and the end
 * witness reading, back, the last expected stop, its phrase exactly or,
 * where that stop is a marked field, another of its forms (the first web
 * recording read a Cupertino field "Email Required edit text" in the walk
 * and "Email Required Required edit text" on the move back, at the same
 * position), at exactly its recorded position, and, forward, "end of
 * group" at its own.
 * Returns null where the walk does not end so (it is then judged as it
 * is, so "end of group" anywhere else, or on an unmarked example, is a
 * stop, and wrong); `{ wrong }` where it ends so and the rest does not
 * hold; otherwise the stops and positions without it.
 */
export function takeGroupEnd({ endOfGroup = false } = {}, stops, positions, gaps, rereads, witness, whole) {
  const n = stops.length;
  if (!endOfGroup || n < 2 || stops[n - 1] !== END_OF_GROUP || stops[n - 2] === END_OF_GROUP) return null;
  if (!matchesStop(stops[n - 2], whole[whole.length - 1])) return null;
  if (gaps.some((after) => after >= n) || rereads.some((r) => r.after >= n)) {
    return { wrong: `a lost read or a re-read after "${END_OF_GROUP}"` };
  }
  // The move back reads the last expected stop again, its phrase exactly,
  // or, where that stop is a marked field, another of its forms (V01's
  // field witness), and either only at exactly its recorded position.
  const last = whole[whole.length - 1];
  const backReads = witness && (witness.back.phrase === stops[n - 2]
    || (isMarkedField(last) && matchesStop(witness.back.phrase, last)));
  if (!Array.isArray(positions) || positions.length !== n || !witness
    || !backReads || witness.back.position !== positions[n - 2]
    || witness.forward.phrase !== END_OF_GROUP || witness.forward.position !== positions[n - 1]) {
    return {
      wrong: `the end witness after "${END_OF_GROUP}" did not read "${stops[n - 2]}" back at ${positions?.[n - 2]} and "${END_OF_GROUP}" forward at ${positions?.[n - 1]}`,
    };
  }
  return { stops: stops.slice(0, -1), positions: positions.slice(0, -1) };
}

/** How the VoiceOver spec logs an empty phrase, and a walk with no stops. */
export const EMPTY_STOP = '(empty)';
export const NO_STOPS = '(nothing)';

/** The browsers every V02 recording walks in, each once. */
export const BROWSERS = ['chromium', 'webkit'];

/**
 * A cursor position as VoiceOver's AppleScript gives it, "left, top, right,
 * bottom" (cursorBounds in vo_helpers.js): four whole numbers. A position
 * in a transcript row that is not one is malformed.
 */
export const BOUNDS = /^-?\d+, -?\d+, -?\d+, -?\d+$/;

/**
 * How the positions row writes a re-read's position (collectWalk): "re-read
 * " before its cursor bounds, in the re-read's place among the walk row's
 * readings.
 */
export const REREAD = 're-read ';
export const rereadAt = (position) => `${REREAD}${position}`;

const ROW = /^\| `([a-z-]+)-walk-(\d+)` \| (.*) \((complete|wrong|incomplete): (.*)\) \|$/;
const END_ROW = /^\| `([a-z-]+)-walk-(\d+)-end` \| back "(.*)" at (.*) \/ forward "(.*)" at (.*) \|$/;
const UNRESOLVED_ROW = /^\| `([a-z-]+)-walk-(\d+)-unresolved` \| (.*) \|$/;
const START_ROW = /^\| `([a-z-]+)-walk-(\d+)-start` \| "(.*)" at (.*) \|$/;
const POSITIONS_ROW = /^\| `([a-z-]+)-walk-(\d+)-positions` \| (.*) \|$/;

/**
 * Judges a committed web VoiceOver transcript (docs/evidence/V02/voiceover-web.md)
 * again, from its rows alone, never from stops rebuilt from the
 * expectations. The VoiceOver spec logs every try whole, the screen's own
 * stops included, as `<row>-walk-<n>`, and with it the walk's start
 * capture (`-start`), the cursor's position at each stop (`-positions`), its
 * unresolved reads (`-unresolved`), and, when it read one, its end witness
 * (`-end`); tool/voiceover_web.py writes them under a heading per browser.
 * `<row>` is a key of TRANSCRIPT_ROWS. Returns the problems found, empty
 * when the transcript is right. S16's judgeTranscript (s16_vo_walks.js),
 * as the S08 to S12 judge update has it (s12_vo_walks.js on branch
 * origin/web-vo-judges-s08-s12, which took S17's positions row and the
 * checks S17's judgeTranscript makes with it; each read, not imported): an
 * unresolved read must be at the position before it, and
 * the end witness's move forward at the last stop's recorded position and
 * its move back elsewhere:
 *
 * - exactly one result line, a pass for every browser and example
 *   (resultProblems);
 * - every table row must be one of the five kinds, in a known browser's
 *   section; a malformed one, or one outside a browser's section, is a
 *   problem; a section for an unknown browser is a problem;
 * - every browser in BROWSERS and every row in TRANSCRIPT_ROWS must have
 *   walks, numbered 1, 2, … with no gap and no repeat, at most three, and
 *   nothing else may have any; so an empty transcript fails, and so do
 *   sixteen copies of one row;
 * - every walk must have its start row, once (the capture before its first
 *   move, at cursor bounds), its positions row, once (one cursor bounds per
 *   stop), and its unresolved-reads row, once ("none", or each read "after
 *   stop K"); an unresolved read whose phrase is not empty and not the
 *   phrase of the stop it came after (or of the start, after none) hides
 *   words, and fails, and so does one after a stop the walk does not have,
 *   or at a position other than the one before it (the start's, or the
 *   stop's it came after); and the last walk its end witness row: the move
 *   back read the stop before the last, not empty, at a position other
 *   than the last stop's, and the move forward read the last stop at its
 *   recorded position; every position must be cursor bounds (BOUNDS). An earlier walk has an end row when it reached its end
 *   (the VoiceOver spec logs every witness); one without has not, and
 *   judges wrong. So a transcript with any kind of row removed fails;
 * - every walk is judged again by judgeWalk on the stops it recorded, with
 *   its positions, its gaps, and whether it was witnessed at its end: the
 *   last must be recorded complete and judge complete; every earlier one
 *   must be recorded incomplete and judge incomplete, so a wrong earlier
 *   walk, or one that ran out of moves, fails the transcript, whatever came
 *   after.
 *
 * Because the positions are recorded, a help message is judged here by the
 * rule the walk was judged by (helpAfterStop): left out only at the
 * position of the stop before it, whose spoken role is the one it names. A
 * walk whose positions row is malformed is judged with no positions, so
 * that every help message in it is a stop, and fails.
 *
 * The text fields (this file's header), from the rows alone: the walk row
 * holds every reading, re-reads included; a re-read is a reading whose
 * position the positions row writes "re-read <bounds>" (REREAD), and only
 * such a reading is one; it must hold by rereadProblem (at exactly the
 * recorded position of the stop before it) and that stop must be judged in
 * the place of a text field with a hint, the stop and every re-read of it
 * forms of that very field by matchesStop (judgeWalk), or the walk is
 * wrong. A reading the
 * positions row does not mark is a stop, so a re-read missing from the
 * positions row is a second stop, and fails; with no usable positions row
 * no reading is a re-read. An unresolved read may repeat the stop's
 * re-reads as well as the stop. The end witness is judged by
 * witnessBackHolds and witnessForwardHolds with the row's whole screen, as
 * collectWalk judged it, only at the recorded positions; with no usable
 * positions row it does not hold.
 */
/**
 * The one result line a passing transcript has, as tool/voiceover_web.py
 * writes it: "Result: PASS (<n> passed (<time>))", Playwright's summary,
 * with <n> one test for every browser and example (BROWSERS by
 * TRANSCRIPT_ROWS) and nothing failed, flaky, or skipped. The
 * coordinator's rule of 2026-11-28: a recording whose walks completed but
 * whose VoiceOver cleanup failed is written "Result: FAIL" and must not
 * pass.
 */
export const RESULT_LINE = /^Result: (PASS|FAIL)\b.*$/;
export const expectedPasses = () => BROWSERS.length * Object.keys(TRANSCRIPT_ROWS).length;
export const passResult = (time = '2.0m') => `Result: PASS (${expectedPasses()} passed (${time}))`;
const PASS_RESULT = /^Result: PASS \((\d+) passed \(\d+(?:\.\d+)?(?:ms|s|m|h)\)\)$/;

/** The problems with a transcript's result line: there must be exactly one, a pass for every pair. */
export function resultProblems(text) {
  const lines = text.split('\n').filter((l) => /^Result:/.test(l));
  if (lines.length !== 1) return [`${lines.length} result lines, where exactly one is needed`];
  const pass = PASS_RESULT.exec(lines[0]);
  if (!pass) return [`the result line is not a pass of the form tool/voiceover_web.py writes: "${lines[0]}"`];
  if (Number(pass[1]) !== expectedPasses()) {
    return [`the result line counts ${pass[1]} passed, where ${expectedPasses()} browser and example pairs are recorded`];
  }
  return [];
}

export function judgeTranscript(text) {
  const problems = [...resultProblems(text)];
  const walks = new Map(); // "browser row" -> Map(n -> { stops, was })
  const ends = new Map(); // "browser row n" -> the end witness
  const unresolvedRows = new Map(); // "browser row n" -> "none" or the reads
  const starts = new Map(); // "browser row n" -> the start capture
  const positionRows = new Map(); // "browser row n" -> the positions' text
  let browser = null;
  const known = (slug) => BROWSERS.includes(browser) && Object.hasOwn(TRANSCRIPT_ROWS, slug);
  for (const line of text.split('\n')) {
    const section = /^## (\S+)$/.exec(line);
    if (section) {
      browser = section[1];
      if (!BROWSERS.includes(browser)) problems.push(`a section for an unknown browser, "${browser}"`);
      continue;
    }
    if (!line.startsWith('| ') || line.startsWith('| Example |') || line.startsWith('| --- |')) continue;
    const startRow = START_ROW.exec(line);
    if (startRow) {
      const [, slug, n, phrase, position] = startRow;
      const key = `${browser} ${slug} ${n}`;
      if (!known(slug)) {
        problems.push(`a start row for an unknown browser or example: ${line}`);
      } else if (!BOUNDS.test(position)) {
        problems.push(`${browser} ${slug}: walk ${n}'s start row has a position that is not cursor bounds: ${line}`);
      } else if (starts.has(key)) {
        problems.push(`${browser} ${slug}: the start of walk ${n} appears twice`);
      } else {
        starts.set(key, { phrase, position });
      }
      continue;
    }
    const positionsRow = POSITIONS_ROW.exec(line);
    if (positionsRow) {
      const [, slug, n, shown] = positionsRow;
      const key = `${browser} ${slug} ${n}`;
      if (!known(slug)) {
        problems.push(`a positions row for an unknown browser or example: ${line}`);
      } else if (positionRows.has(key)) {
        problems.push(`${browser} ${slug}: the positions of walk ${n} appear twice`);
      } else {
        positionRows.set(key, shown);
      }
      continue;
    }
    const unresolvedRow = UNRESOLVED_ROW.exec(line);
    if (unresolvedRow) {
      const [, slug, n, reads] = unresolvedRow;
      const key = `${browser} ${slug} ${n}`;
      if (!known(slug)) {
        problems.push(`an unresolved-reads row for an unknown browser or example: ${line}`);
      } else if (unresolvedRows.has(key)) {
        problems.push(`${browser} ${slug}: the unresolved reads of walk ${n} appear twice`);
      } else {
        unresolvedRows.set(key, reads);
      }
      continue;
    }
    const end = END_ROW.exec(line);
    if (end) {
      const [, slug, n, back, backAt, forward, forwardAt] = end;
      const key = `${browser} ${slug}`;
      if (!known(slug)) {
        problems.push(`an end row for an unknown browser or example: ${line}`);
      } else if (!BOUNDS.test(backAt) || !BOUNDS.test(forwardAt)) {
        problems.push(`${key}: walk ${n}'s end row has positions that are not cursor bounds: ${line}`);
      } else if (ends.has(`${key} ${n}`)) {
        problems.push(`${key}: the end of walk ${n} appears twice`);
      } else {
        ends.set(`${key} ${n}`, { back, backAt, forward, forwardAt });
      }
      continue;
    }
    const m = ROW.exec(line);
    if (!m) {
      problems.push(`a malformed row: ${line}`);
      continue;
    }
    const [, slug, n, shown, was] = m;
    if (!BROWSERS.includes(browser)) {
      problems.push(`a row outside a browser's section: ${line}`);
      continue;
    }
    if (!Object.hasOwn(TRANSCRIPT_ROWS, slug)) {
      problems.push(`${browser}: a row for an unknown example, "${slug}"`);
      continue;
    }
    const key = `${browser} ${slug}`;
    if (!walks.has(key)) walks.set(key, new Map());
    if (walks.get(key).has(Number(n))) {
      problems.push(`${key}: walk ${n} appears twice`);
      continue;
    }
    const stops = stopsOf(shown);
    walks.get(key).set(Number(n), { stops, was });
  }
  for (const b of BROWSERS) {
    for (const [slug, { expected, screen }] of Object.entries(TRANSCRIPT_ROWS)) {
      const key = `${b} ${slug}`;
      const tries = walks.get(key);
      if (!tries) {
        problems.push(`${key}: no walk`);
        continue;
      }
      const numbers = [...tries.keys()].sort((x, y) => x - y);
      if (numbers.some((n, i) => n !== i + 1) || numbers.length > 3) {
        problems.push(`${key}: walks numbered ${numbers.join(', ')}`);
        continue;
      }
      const all = wholeScreen(expected, screen);
      for (const n of numbers) {
        const { stops: readings, was } = tries.get(n);
        const last = n === numbers.length;
        const reads = unresolvedRows.get(`${key} ${n}`);
        unresolvedRows.delete(`${key} ${n}`);
        if (reads === undefined) problems.push(`${key}: walk ${n} has no unresolved-reads row`);
        const start = starts.get(`${key} ${n}`);
        starts.delete(`${key} ${n}`);
        if (!start) problems.push(`${key}: walk ${n} has no start row`);
        const shownAt = positionRows.get(`${key} ${n}`);
        positionRows.delete(`${key} ${n}`);
        if (shownAt === undefined) problems.push(`${key}: walk ${n} has no positions row`);
        const at = shownAt === undefined ? null : positionsOf(shownAt);
        if (shownAt !== undefined && (at === null || at.length !== readings.length)) {
          problems.push(`${key}: walk ${n}'s positions row does not give cursor bounds for each of its ${readings.length} readings: ${shownAt}`);
        }
        const usable = at !== null && at.length === readings.length;
        // The re-reads, only where the positions row marks them; every
        // other reading is a stop.
        const { stops, positions, rereads } = usable
          ? splitReadings(readings, at) : { stops: readings, positions: undefined, rereads: [] };
        const read = reads === undefined ? [] : readsOf(reads);
        if (read === null) problems.push(`${key}: walk ${n}'s unresolved-reads row is malformed: ${reads}`);
        // An unresolved read hides no words: its phrase is empty, or the
        // phrase of the stop it came after (or of the start, after none),
        // or of one of that stop's re-reads.
        for (const r of read ?? []) {
          const before = r.after === 0 ? start?.phrase : stops[r.after - 1];
          const heard = [before, ...rereads.filter((x) => x.after === r.after).map((x) => x.phrase)];
          if (r.phrase !== '' && !heard.includes(r.phrase)) {
            problems.push(`${key}: walk ${n}'s unresolved read after stop ${r.after} read "${r.phrase}", where only "" or "${before}" is a gap: those words are a stop`);
          }
        }
        // An unresolved read is an unchanged read: after a stop the walk
        // has, at the position the cursor had before it (the start's, or
        // the stop's before it). S17's check (s17_vo_walks.js, read, not
        // imported).
        for (const r of read ?? []) {
          const prior = r.after === 0 ? start?.position : positions?.[r.after - 1];
          if (r.after > stops.length || (prior !== undefined && r.position !== prior)) {
            problems.push(`${key}: walk ${n} has an unresolved read that is not an unchanged one: after stop ${r.after} at ${r.position}`);
          }
        }
        const gaps = (read ?? []).map((r) => r.after);
        // The walk reached its end only if its end row is there and is a
        // witness: the move back read the stop before the last, not empty,
        // at that stop's recorded position, and the move forward read the
        // last stop at its recorded position (S17's check, from the
        // positions row; with no usable positions row, no witness).
        const end = ends.get(`${key} ${n}`);
        ends.delete(`${key} ${n}`);
        // A trailing "end of group" on a marked example: taken off, with its
        // own witness rule (takeGroupEnd), before the walk is judged.
        const groupEnd = takeGroupEnd(judgeOptions(slug), stops, positions, gaps, rereads,
          end && { back: { phrase: end.back, position: end.backAt }, forward: { phrase: end.forward, position: end.forwardAt } }, all);
        if (groupEnd?.wrong) problems.push(`${key}: walk ${n}: ${groupEnd.wrong}`);
        if (groupEnd && !groupEnd.wrong) {
          const judgedEnd = judgeWalk(groupEnd.stops, true, expected, screen, groupEnd.positions, gaps, rereads).verdict;
          if (last && (was !== 'complete' || judgedEnd !== 'complete')) {
            problems.push(`${key}: the last walk, ${n}, was recorded ${was} and judges ${judgedEnd}`);
          }
          if (!last && (was !== 'incomplete' || judgedEnd !== 'incomplete')) {
            problems.push(`${key}: walk ${n}, before the last, was recorded ${was} and judges ${judgedEnd}`);
          }
          continue;
        }
        if (groupEnd?.wrong) continue;
        const before = stops[stops.length - 2];
        const lastStop = stops[stops.length - 1];
        // The move back and the move forward are judged by
        // witnessBackHolds and witnessForwardHolds, from the positions row
        // and with the row's whole screen (its marked text fields), as
        // collectWalk judged them. With no usable positions row neither
        // holds: an end witness holds only at the recorded positions (S17's
        // rule; the sixth review of pull request 226), which are then not
        // there (that row's problem is reported above).
        const backHolds = Boolean(end) && positions !== undefined
          && witnessBackHolds({ phrase: end.back, position: end.backAt }, stops, positions, all);
        const forwardHolds = Boolean(end) && positions !== undefined
          && witnessForwardHolds({ phrase: end.forward, position: end.forwardAt }, stops, positions, all);
        const witnessed = Boolean(end) && stops.length >= 2 && backHolds && forwardHolds;
        if (end && !witnessed) {
          problems.push(`${key}: walk ${n}'s end witness read back "${end.back}" at ${end.backAt} and forward "${end.forward}" at ${end.forwardAt}, where "${before}" and then "${lastStop}" at another position were expected`);
        }
        if (last && !end) problems.push(`${key}: the last walk, ${n}, has no end witness`);
        // Every walk judged again with judgeWalk, its gaps and re-reads
        // included: a wrong verdict always wins, so a wrong earlier walk
        // fails the transcript.
        const judged = judgeWalk(stops, witnessed, expected, screen, positions, gaps, rereads).verdict;
        if (last && (was !== 'complete' || judged !== 'complete')) {
          problems.push(`${key}: the last walk, ${n}, was recorded ${was} and judges ${judged}`);
        }
        if (!last && (was !== 'incomplete' || judged !== 'incomplete')) {
          problems.push(`${key}: walk ${n}, before the last, was recorded ${was} and judges ${judged}`);
        }
      }
    }
  }
  for (const key of ends.keys()) problems.push(`${key}: an end witness for a walk that does not exist`);
  for (const key of unresolvedRows.keys()) problems.push(`${key}: an unresolved-reads row for a walk that does not exist`);
  for (const key of starts.keys()) problems.push(`${key}: a start row for a walk that does not exist`);
  for (const key of positionRows.keys()) problems.push(`${key}: a positions row for a walk that does not exist`);
  return problems;
}

/**
 * A walk's stops as its row writes them: " / " between two stops, an empty
 * phrase "(empty)", no stops "(nothing)", and in a stop every backslash
 * and "/" written with a backslash before it, so that " / " only ever
 * separates two stops. Not in S16's: S10's bad-merged reads "Rating: 3.4 /
 * 5 Reviews: 856 68 68% progress indicator", which S16's row would split
 * into two stops.
 */
export function stopsText(stops) {
  return stops.map((s) => (s === '' ? EMPTY_STOP : s.replace(/[\\/]/g, '\\$&'))).join(' / ') || NO_STOPS;
}

/** The stops of a walk row's text (stopsText), each as it was read. */
export function stopsOf(shown) {
  if (shown === NO_STOPS) return [];
  return shown.split(' / ').map((s) => (s === EMPTY_STOP ? '' : s.replace(/\\(.)/g, '$1')));
}

/** One transcript row, as the VoiceOver spec logs a walk and the tool writes it. */
export function transcriptRow(slug, n, stops, verdict, reason) {
  return `| \`${slug}-walk-${n}\` | ${stopsText(stops)} (${verdict}: ${reason}) |`;
}

// --- The walk and its end witness -----------------------------------------
//
// S16's collector (s16_vo_walks.js, read, not imported). collectWalk moves
// VoiceOver's cursor forward through a screen and keeps every stop with the
// cursor's position. Its moves and its capture are passed in, so that the
// web tree spec can drive it with made-up screens and captures.
//
// The walk begins with a capture on Back, before the first move (its start
// row), and every move, the first included, is compared with the stop
// before it, or with that start capture. A move is a stop when the cursor
// moved or a non-empty phrase other than that one was spoken, even at
// unchanged bounds; so a move that is not a stop, an unchanged read, is an
// empty phrase or a repeat, and hides no words. An unchanged read is kept,
// never dropped:
//
// - One unchanged read followed by a move that moves on is unresolved: the
//   move may have reached an element whose capture was lost (the old
//   phrase and bounds given again, or an empty phrase at the old bounds),
//   and the next capture skips past it. A walk with any unresolved read is
//   "incomplete" whatever its stops say (they may lack an element), is
//   walked again, at most three walks, and never passes. Each walk logs
//   its unresolved reads.
// - Two unchanged reads in a row look like the end of the screen, and so
//   does a capture that froze. So the end is accepted only with a witness:
//   one move back, whose fresh capture must be the stop before the last,
//   by its phrase, not empty, at exactly that stop's recorded position
//   (S17's rule, the sixth review of pull request 226; S16's took any
//   position other than the last stop's); then one move forward, whose
//   capture must be the last stop again, by its phrase and its position.
//   The move back may instead read VoiceOver's help message about the stop
//   before the last, at exactly that stop's recorded position
//   (witnessBackHolds, the principal's decision of 2026-11-28). A frozen capture reads the last stop at
//   its position for the move back, an empty one reads "": either fails,
//   for good ("wrong"). Both readings are logged as the walk's end row.
// - The text fields (this file's header), given the screen's whole
//   expected list (`whole`): a reading that matches FIELD_PATTERN, at
//   exactly the position of the stop before it, read itself in such a form,
//   on a screen with a text field with a hint, is a re-read, kept apart from
//   the stops (`rereads`) and compared with like a stop for the next move;
//   and the witness is judged by witnessBackHolds and witnessForwardHolds
//   with `whole`. Without `whole`, no field rule applies.
//
// What the witness cannot show: that the last stop is the screen's last
// element. If the capture froze exactly at the screen's last element, or
// VoiceOver stops moving early while elements follow, the walk ends there,
// and the judge fails it only if an element it needed is missing.

/**
 * Walks forward with `next()` (one move), reading `capture()` (resolves to
 * `{ phrase, position }`) after each, from `start`, the capture before the
 * first move (`{ phrase, position }`, where the walk begins, on Back); at
 * most `max` moves. At the apparent end, moves back with `previous()` and
 * forward again with `next()`, capturing after each (the witness). `whole`
 * is the screen's whole expected list (wholeScreen), for the text-field
 * rules; without it, none apply. Resolves to `{ stops, positions,
 * reachedEnd, witness, problem, unresolved, rereads, start }`: `witness` is
 * `{ back, forward }`, each a capture, when it was read; `problem` says why
 * the walk failed for good, or is null; `unresolved` lists the unresolved
 * reads; `rereads` the re-reads, each `{ after, phrase, position }`, read
 * after stop `after` (counted from 1).
 */
export async function collectWalk({ next, previous, capture, start, max = 40, whole = undefined }) {
  const stops = [];
  const positions = [];
  const unresolved = [];
  const rereads = [];
  const rereading = Array.isArray(whole) && whole.some(isFieldWithHint);
  let position = start.position;
  // The last phrase read at the current stop: its reading, or its latest
  // re-read; the start's before the first stop.
  let heard = start.phrase;
  let unmoved = 0;
  let pending = null;
  const done = (reachedEnd, witness, problem) => ({ stops, positions, reachedEnd, witness, problem, unresolved, rereads, start });
  for (let i = 0; i < max; i++) {
    await next();
    const { phrase, position: now } = await capture();
    // Compared with the stop before it (or its latest re-read), or with the
    // start capture before the first stop: a changed, non-empty phrase is a
    // stop even where the cursor's bounds did not change, so an unresolved
    // read is only ever an empty phrase or the previous one, and hides no
    // words.
    const spokeAnew = phrase !== '' && phrase !== heard;
    if (now === position && !spokeAnew) {
      unmoved++;
      if (unmoved < 2) {
        pending = { after: stops.length, phrase, position: now };
        continue;
      }
      if (stops.length < 2) return done(false, null, 'the end is not witnessed: fewer than two stops');
      await previous();
      const back = await capture();
      await next();
      const forward = await capture();
      const witness = { back, forward };
      const before = stops[stops.length - 2];
      const last = stops[stops.length - 1];
      const lastAt = positions[positions.length - 1];
      if (!witnessBackHolds(back, stops, positions, whole)) {
        return done(false, witness,
          `the end is not witnessed: a move back read "${back.phrase}" at ${back.position}, where "${before}" (or VoiceOver's help about it, at ${positions[positions.length - 2]}) was expected away from ${lastAt}`);
      }
      if (!witnessForwardHolds(forward, stops, positions, whole)) {
        return done(false, witness,
          `the end is not witnessed: a move forward again read "${forward.phrase}" at ${forward.position}, where "${last}" was expected at ${lastAt}`);
      }
      return done(true, witness, null);
    }
    if (unmoved === 1 && pending) unresolved.push(pending);
    unmoved = 0;
    pending = null;
    heard = phrase;
    // A text field with a hint read again where it is, in another form: not
    // a stop (the principal's decision 3 of 2026-11-28).
    if (rereading && now === position && stops.length > 0 && formsOfOneField(whole, stops[stops.length - 1], phrase)) {
      rereads.push({ after: stops.length, phrase, position: now });
      continue;
    }
    position = now;
    stops.push(phrase);
    positions.push(now);
  }
  return done(false, null, null);
}

/**
 * Whether `a` and `b` are both forms of one and the same text field with a
 * hint expected on the screen (`whole`), each by matchesStop against that
 * field's own pattern: never by any field pattern, so a normal field's
 * form never stands for the field in error, nor the other way round (the
 * first review of pull request 226).
 */
export function formsOfOneField(whole, a, b) {
  return Array.isArray(whole) && whole.some((e) => isFieldWithHint(e) && matchesStop(a, e) && matchesStop(b, e));
}

/**
 * Whether the end witness's move forward holds, for a walk's `stops` and
 * `positions`, on a screen whose whole expected list is `whole`
 * (wholeScreen): it must be at exactly the position recorded for the last
 * stop, and read the last stop's phrase (S16's rule). When the screen's
 * last expected stop is a marked text field and the walk's last stop is it
 * (matchesStop), it may instead read an empty phrase, or, for a text field
 * with a hint, another form of it (FIELD_PATTERN). The principal's decision
 * 4 of 2026-11-28: the first recording's moves forward onto a field read ""
 * at its exact position, and a field with a hint read in either form. No
 * other last stop has this leniency; without `whole` or positions, none.
 */
export function witnessForwardHolds(forward, stops, positions, whole = undefined) {
  if (stops.length < 1 || !Array.isArray(positions) || positions.length !== stops.length) return false;
  const last = stops[stops.length - 1];
  if (forward.position !== positions[positions.length - 1]) return false;
  if (forward.phrase === last) return true;
  const entry = Array.isArray(whole) ? whole[whole.length - 1] : undefined;
  if (!isMarkedField(entry) || !matchesStop(last, entry)) return false;
  return forward.phrase === '' || (isFieldWithHint(entry) && matchesStop(forward.phrase, entry));
}

/**
 * Whether the end witness's move back holds, for a walk's `stops` and
 * `positions`. It must read something other than an empty phrase, at
 * exactly the position recorded for the stop before the last (and so not
 * the last stop's), whatever it reads, and either:
 *
 * - the stop before the last, by its phrase (S16's words; the position,
 *   S17's rule on main, that an end witness holds only at the recorded
 *   position: the sixth review of pull request 226 found the move back
 *   accepted by its words at any position other than the last stop's); or
 * - VoiceOver's help message about that stop (VO_HELP, either wording),
 *   whose role (helpRole) is the role spoken in that stop's reading, at
 *   exactly the position recorded for that stop during the walk
 *   (helpAfterStop, this technique's own rule, on the stop and the move
 *   back). The principal's decision, 2026-11-28, after S08's ninth and tenth
 *   web recordings read "You are currently in a empty group." there: the
 *   position recorded during the walk ties the help to that element, and a
 *   new phrase at another position than the last stop's shows the capture
 *   is live. Such a witness shows liveness and position, not the element's
 *   words.
 *
 * - when the screen's stop before the last (in `whole`, wholeScreen) is a
 *   text field with a hint and the walk's stop before the last is it
 *   (matchesStop): another form of it (FIELD_PATTERN), at exactly the
 *   position recorded for that stop. The principal's decision 4 of
 *   2026-11-28, for good-cupertino's Chromium walk in the first recording,
 *   whose move back read "Email Required Required edit text" where the walk
 *   had read "Email Required edit text".
 *
 * Help of another role, an empty or a frozen reading fail, and so does a
 * field's other form for any other stop; any reading, the stop's own words
 * included, at any other position fails. Without positions, one per stop,
 * nothing holds: the recorded position cannot be shown.
 */
export function witnessBackHolds(back, stops, positions, whole = undefined) {
  if (stops.length < 2 || back.phrase === '') return false;
  // The position first, for every form: the recorded position of the stop
  // before the last, never the last stop's.
  if (!Array.isArray(positions) || positions.length !== stops.length) return false;
  const beforeAt = positions[positions.length - 2];
  if (back.position !== beforeAt || back.position === positions[positions.length - 1]) return false;
  const before = stops[stops.length - 2];
  if (back.phrase === before) return true;
  // The expected entry of the stop before the last: the screen's one before
  // its last, or, where the walk ends in "end of group" (takeGroupEnd), the
  // screen's last.
  const entry = !Array.isArray(whole) || whole.length < 2 ? undefined
    : stops[stops.length - 1] === END_OF_GROUP ? whole[whole.length - 1] : whole[whole.length - 2];
  if (isFieldWithHint(entry) && matchesStop(before, entry) && matchesStop(back.phrase, entry)) return true;
  return helpAfterStop([before, back.phrase], [beforeAt, back.position], 1);
}

/**
 * Judges a collected walk: a failed witness is wrong for good; otherwise
 * judgeWalk on its stops, positions, whether it reached its end, its
 * unresolved reads as gaps, and its re-reads.
 */
export function judgeCollectedWalk(walk, expected, screen, options = {}) {
  if (walk.problem) return { verdict: 'wrong', reason: walk.problem };
  const gaps = walk.unresolved.map((u) => u.after);
  const rereads = walk.rereads ?? [];
  const end = takeGroupEnd(options, walk.stops, walk.positions, gaps, rereads, walk.witness, wholeScreen(expected, screen));
  if (end?.wrong) return { verdict: 'wrong', reason: end.wrong };
  const judged = judgeWalk(end ? end.stops : walk.stops, walk.reachedEnd, expected, screen, end ? end.positions : walk.positions,
    gaps, rereads);
  return end ? { ...judged, reason: `${judged.reason}; then "${END_OF_GROUP}", recorded, not judged` } : judged;
}

/**
 * The reads of an unresolved-reads row's text: [] for "none", each
 * "after stop K: "phrase" at position" as `{ after, phrase, position }`
 * otherwise, or null when the text is neither.
 */
export function readsOf(text) {
  if (text === 'none') return [];
  const reads = text.split(' ; ').map((r) => /^after stop (\d+): "(.*)" at (.*)$/.exec(r));
  if (reads.some((g) => !g || !BOUNDS.test(g[3]))) return null;
  return reads.map((g) => ({ after: Number(g[1]), phrase: g[2], position: g[3] }));
}

/**
 * Judges a walk's captured stops with its gaps: `gaps` lists, for each
 * unresolved read, the number of stops captured before it ("after stop
 * K"), a place where the walk may have passed an element it never
 * captured. S16's rule, in order:
 *
 * 1. A wrong verdict always wins: the captured stops are judged even when
 *    there are gaps.
 * 2. Before the first gap the stops must be the expected list (the screen's
 *    own stops, the heading, the example's) exactly, each in its place; a
 *    stop read as an empty phrase holds the place of the stop expected
 *    there (judgeExampleWalk's empty-capture rule).
 * 3. Across a gap the next captured stop must be the next expected one (the
 *    lost read was an extra or a repeated element; which, it cannot tell)
 *    or the one after it (the lost read was the next expected one); with n
 *    gaps at one place, up to n expected stops may be passed over. Any
 *    other stop is wrong for good, and so is a stop past the expected end.
 * 4. A walk that did not reach its end (it ran out of moves) is wrong for
 *    good, with or without gaps; one that reached its end with an expected
 *    stop unread, beyond what its trailing gaps may have passed over, is
 *    wrong.
 * 5. A walk with no wrong stop and at least one gap, or one stop read as an
 *    empty phrase, is incomplete: walked again, at most three walks, and
 *    never passed. Only a walk with neither is complete.
 *
 * With no gaps this is judgeExampleWalk, help-message rule included, except
 * that a walk that did not reach its end is wrong (4). With gaps, a help
 * message left out by judgeExampleWalk's rule is left out first, and the
 * gaps are counted in the stops that remain.
 *
 * Every expected stop is matched by matchesStop (a text field with a hint
 * by FIELD_PATTERN), and `rereads` are judged as judgeExampleWalk judges
 * them: each must hold by rereadProblem, and the stop it re-reads may be
 * placed only where a text field with a hint is expected.
 */
export function judgeWalk(walked, reachedEnd, expected, screen = [], positions = undefined, gaps = [], rereads = []) {
  if (gaps.length === 0) {
    const judged = judgeExampleWalk(walked, reachedEnd, expected, screen, positions, rereads);
    if (!reachedEnd && judged.verdict === 'incomplete') {
      return { verdict: 'wrong', reason: `the walk did not reach its end: ${judged.reason}` };
    }
    return judged;
  }
  const keep = walked.map((_, i) => !helpAfterStop(walked, positions, i));
  const stops = walked.filter((_, i) => keep[i]);
  const reread = rereadPlaces(walked, positions, keep, rereads);
  if (typeof reread === 'string') return { verdict: 'wrong', reason: reread };
  const at = gaps.map((after) => keep.slice(0, after).filter(Boolean).length);
  const whole = wholeScreen(expected, screen);
  // Every place in `whole` the walk can be at, given what it captured.
  let places = new Set([0]);
  let empty = false;
  for (let i = 0; i < stops.length; i++) {
    const lost = at.filter((g) => g === i).length;
    if (lost > 0) {
      const wider = new Set();
      for (const c of places) for (let d = 0; d <= lost; d++) wider.add(c + d);
      places = wider;
    }
    const next = new Set();
    for (const c of places) {
      if (c >= whole.length) continue;
      if (reread.has(i) && !(isFieldWithHint(whole[c]) && reread.get(i).every((phrase) => matchesStop(phrase, whole[c])))) continue;
      if (stops[i] === '' || matchesStop(stops[i], whole[c])) next.add(c + 1);
    }
    if (stops[i] === '') empty = true;
    if (next.size === 0) {
      const wanted = [...places].filter((c) => c < whole.length).map((c) => stopLabel(whole[c]));
      return {
        verdict: 'wrong',
        reason: wanted.length === 0
          ? `"${stops[i]}" was read after the last expected stop`
          : `stop ${i + 1} was "${stops[i]}" where ${wanted.join(' or ')} was expected${lost > 0 ? ', across a gap' : ''}`,
      };
    }
    places = next;
  }
  if (!reachedEnd) return { verdict: 'wrong', reason: 'the walk did not reach its end' };
  const trailing = at.filter((g) => g === stops.length).length;
  if (![...places].some((c) => whole.length - c <= trailing)) {
    const c = Math.max(...places);
    return { verdict: 'wrong', reason: `the walk reached the end with ${stopLabel(whole[c])} never read` };
  }
  return {
    verdict: 'incomplete',
    reason: `${gaps.length} unresolved read${gaps.length > 1 ? 's' : ''} (after stop${gaps.length > 1 ? 's' : ''} ${gaps.join(', ')})${empty ? ' and an empty stop' : ''}, every captured stop in an expected place: an element may be missing, so the walk is walked again`,
  };
}

/** The transcript row's text for a walk's unresolved reads: "none", or each read. */
export function unresolvedText(unresolved) {
  if (unresolved.length === 0) return 'none';
  return unresolved.map((u) => `after stop ${u.after}: "${u.phrase}" at ${u.position}`).join(' ; ');
}

/** The transcript row's text for a walk's end witness. */
export function witnessText(witness) {
  if (!witness) return 'no witness';
  const side = (w) => `"${w.phrase}" at ${w.position}`;
  return `back ${side(witness.back)} / forward ${side(witness.forward)}`;
}

/** The transcript row's text for a walk's start capture. */
export function startText(start) {
  return `"${start.phrase}" at ${start.position}`;
}

/**
 * The transcript row's text for the cursor's position at each reading of a
 * walk: a stop's bounds, or a re-read's written "re-read <bounds>"
 * (rereadAt; walkReadings makes the list).
 */
export function positionsText(positions) {
  return positions.join(' / ') || NO_STOPS;
}

/**
 * The positions of a positions row's text, one per reading of the walk row,
 * each cursor bounds (BOUNDS), or "re-read " and cursor bounds for a
 * re-read; [] for a walk with no readings; null when one of them is
 * neither.
 */
export function positionsOf(text) {
  if (text === NO_STOPS) return [];
  const positions = text.split(' / ');
  const ok = (p) => BOUNDS.test(p.startsWith(REREAD) ? p.slice(REREAD.length) : p);
  return positions.every(ok) ? positions : null;
}

/**
 * A walk's readings in the order they were read, as its row writes them
 * (every stop, and each re-read right after the stop it re-reads), and
 * their positions, each re-read's marked (rereadAt): for walkLogLines.
 */
export function walkReadings(walk) {
  const readings = [];
  const places = [];
  const rereads = walk.rereads ?? [];
  for (let k = 0; k <= walk.stops.length; k++) {
    if (k > 0) {
      readings.push(walk.stops[k - 1]);
      places.push(walk.positions[k - 1]);
    }
    for (const r of rereads.filter((x) => x.after === k)) {
      readings.push(r.phrase);
      places.push(rereadAt(r.position));
    }
  }
  return { readings, places };
}

/**
 * A walk row's readings split by its positions row (positionsOf, one per
 * reading): a reading whose position is marked "re-read " is a re-read of
 * the stop before it (`{ after, phrase, position }`); every other reading
 * is a stop, with its position. walkReadings' inverse.
 */
export function splitReadings(readings, places) {
  const stops = [];
  const positions = [];
  const rereads = [];
  readings.forEach((phrase, i) => {
    if (places[i].startsWith(REREAD)) {
      rereads.push({ after: stops.length, phrase, position: places[i].slice(REREAD.length) });
    } else {
      stops.push(phrase);
      positions.push(places[i]);
    }
  });
  return { stops, positions, rereads };
}

/** A walk's start row: the capture before its first move. */
export function startRow(slug, n, start) {
  return `| \`${slug}-walk-${n}-start\` | ${startText(start)} |`;
}

/** A walk's positions row: the cursor's position at each of its stops. */
export function positionsRow(slug, n, positions) {
  return `| \`${slug}-walk-${n}-positions\` | ${positionsText(positions)} |`;
}

/** A walk's end witness row, as the VoiceOver spec logs it and the tool writes it. */
export function endRow(slug, n, witness) {
  return `| \`${slug}-walk-${n}-end\` | ${witnessText(witness)} |`;
}

/** A walk's unresolved-reads row, as the VoiceOver spec logs it and the tool writes it. */
export function unresolvedRow(slug, n, unresolved) {
  return `| \`${slug}-walk-${n}-unresolved\` | ${unresolvedText(unresolved)} |`;
}

/**
 * The console lines the VoiceOver spec prints for one try of `slug` in
 * `browser`: `walk` its number, `judged` its verdict, `latest` the
 * collected walk (collectWalk). tool/voiceover_web.py turns each line
 * "V02VO <browser> <row> | <text>" into the transcript row "| `<row>` |
 * <text> |" under the browser's heading, reading <text> to the end of its
 * line, so no line may hold a line break (spokenText). The walk row holds
 * every reading, a re-read included, and the positions row marks each
 * re-read's position (walkReadings); a stop number in a reason counts the
 * stops only.
 */
export function walkLogLines(browser, slug, walk, judged, latest) {
  const at = `V02VO ${browser} ${slug}-walk-${walk}`;
  const { readings, places } = walkReadings(latest);
  return [
    `${at} | ${stopsText(readings)} (${judged.verdict}: ${judged.reason})`,
    `${at}-start | ${startText(latest.start)}`,
    `${at}-positions | ${positionsText(places)}`,
    ...(latest.witness ? [`${at}-end | ${witnessText(latest.witness)}`] : []),
    `${at}-unresolved | ${unresolvedText(latest.unresolved)}`,
  ];
}

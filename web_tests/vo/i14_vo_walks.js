// What VoiceOver on macOS must say at each row of I14's web walks, what the
// page must show after it, the walk itself, and the log records the spec
// prints. Used by i14_scrolling_regions_vo.spec.js, which passes in every
// call the walk awaits (VoiceOver, the page, the clock), so that
// tool/test_voiceover_web_i14.py runs this same walk with stand-ins and
// slows and fails each await in turn. No VoiceOver here, so it can be read
// on its own.
//
// listener.js reads VoiceOver from the click that starts the walk to its
// end, beside whatever the walk awaits. Before each command after the click
// the walk waits for VoiceOver's hint on what the command before made it
// say, or for a limit (speech_end.js), and so it does after the last. A row
// is one command, a time listened for from its end, a closing read, and then
// two readings of the page: what has DOM focus, and whether the row's part
// is in view in the part of the screen that scrolls. What is said after the
// closing read, up to the next row's command or the end of the walk, is
// late.
//
// Every row is judged by whole utterances: its phrases, in order, must be
// exactly one of its expected lists, and the readings those of STATE. No row
// may be silent, so there is no liveness row: silence is wrong, or, right
// after a hint that the row's stop gives too, incomplete (sameHint).
//
// Wrong is final. The row is judged again and held on every phrase, late
// ones too, as it closes, and on every reading, so that what is wrong is
// printed, and fails the run, even when a later await throws and a retry
// then passes. It is printed as the next row begins, when nothing more can
// be said in it.

import { withListener } from './listener.js';
import { longestWait, speechEnd } from './speech_end.js';

const TERMS = {
  booking: 'Booking Book at least one hour before the boat leaves, and a place is held for you and for one bicycle.',
  boarding: 'Boarding Boarding closes ten minutes before the boat leaves, so have your ticket ready at the gate.',
  luggage: 'Luggage Each person may bring two bags, and the crew will help you put larger loads in the hold.',
};
const BOATS = ['Alder', 'Birch', 'Cedar', 'Elm', 'Fern', 'Hazel'];
const capital = (word) => word[0].toUpperCase() + word.slice(1);

/**
 * slug -> row -> browser -> the lists of phrases that are right, VoiceOver's
 * hints taken out (speech).
 *
 * - `opened`: VoiceOver's activation (VO-Space) on "Open ferry terms",
 *   which has DOM focus: the screen opens and VoiceOver goes to its Back
 *   button. Chromium reads the first stop of a screen that opened in many
 *   forms, and WebKit in two so far, so the row is judged by its words
 *   (OPENING): what it must show is that the cursor is on the new screen's
 *   Back.
 * - every other row: one VO-Right from the row before it, or, for the first
 *   row of a box or of the cards, from the button that has DOM focus: Back
 *   for bad-text-box, the box's first button for good-controls-inside, the
 *   first card for good-sideways-cards. Named for the part it moves onto.
 *
 * `luggage` of good-controls-inside is the one row that goes to text that
 * starts out of view and takes no focus. Its speech is expected because S08
 * `bad-lazy-list` read such text (Orders 7 to 13) in Chromium and WebKit
 * (docs/evidence/S08/voiceover-web.md). How far the box scrolls varied
 * between S08's recordings (docs/flutter-limitations.md, FL-011): it is not
 * claimed, and the part's place is not judged (inScroller).
 */
const both = (...lists) => ({ chromium: lists, webkit: lists });
const texts = (parts) => Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, both([v])]));
const opening = { opened: both(['Back button']), title: both(['heading level 1 Ferry terms']) };
const first = ({ booking, boarding }) => ({ booking, boarding });
const save = (part) => both([`Save ${capital(part)} button`]);
export const EXPECTED = {
  'good-material': { ...opening, ...first(texts(TERMS)) },
  'good-cupertino': { ...opening, ...first(texts(TERMS)) },
  'good-controls-inside': {
    boarding: both([TERMS.boarding]),
    'save-boarding': save('boarding'),
    luggage: both([TERMS.luggage]),
    'save-luggage': save('luggage'),
  },
  'good-sideways-cards': {
    ...Object.fromEntries(BOATS.slice(1).map((b) => [b.toLowerCase(), both([`${b} button`])])),
    chosen: both(['Chosen boat: none']),
  },
  'bad-text-box': {
    title: both(['heading level 1 Scrolling box of text alone']),
    kind: both(['Bad example for Scrolling regions. Widgets layer.']),
    defect: both(['Defect: Tab goes past the box and no key scrolls it, so someone with a keyboard cannot read past its first lines.']),
    example: both(['heading level 2 Example']),
    ...first(texts(TERMS)),
  },
  'bad-own-controller': { ...opening, ...first(texts(TERMS)) },
};
export const ALL = Object.keys(EXPECTED);

/** The examples whose first row opens a screen of their own. */
export const SCREENS = ['good-material', 'good-cupertino', 'bad-own-controller'];

/** What has DOM focus before the first row of an example with no screen of its own. */
export const START = { 'good-controls-inside': 'save-booking', 'good-sideways-cards': 'alder', 'bad-text-box': 'Back' };

/** The lists of phrases that are right at `row` of `slug` in `browser`, or undefined. */
export const listsOf = (slug, row, browser) => EXPECTED[slug]?.[row]?.[browser];

/**
 * A phrase that `opened` may hold: nothing but Back, its role, and the words
 * for unnamed groups round it. Every opening in Chromium committed for
 * S06 and F05 is made of these (tool/test_voiceover_web_i14.py reads them
 * from docs/evidence/S06/voiceover-web.md, docs/evidence/F05/voiceover-web.md,
 * docs/evidence/probes/s06/voiceover-web-*.md.txt and
 * docs/evidence/probes/f05/voiceover-web-opening.md): "Back button group";
 * "group", "Back button"; "empty group", "Back Back", "Back"; "Back and 2
 * more items group", "Back button, group"; "Back button, group group". In
 * WebKit "group", "Back button" was heard in four of the seven openings of
 * I14's two recordings (docs/evidence/I14/voiceover-web.md and
 * docs/evidence/probes/i14/web-voiceover-first-recording.md), and "Back
 * button" alone in the others. The last phrase must name Back.
 */
const OPENING = /^(?:(?:Back|button|(?:empty )?group|and \d+ more items?)(?:,? (?=\S)|$))+$/;
const byWords = (row) => row === 'opened';
const OPENING_SHOWN = 'only Back, its role and unnamed groups, with Back last';

/** The rows walked for `slug`, in order. */
export const rowsOf = (slug) => Object.keys(EXPECTED[slug]);

/** Whether a row moves onto a button, which VoiceOver gives DOM focus. */
const isButton = (slug, row) => EXPECTED[slug][row].chromium[0][0].endsWith(' button');

/**
 * slug -> row -> what the page must show once the row has closed,
 * as the spec reads it (OBSERVED, in order): `focus`, what has DOM focus (a
 * part of the example, or 'Back'): the last button VoiceOver's cursor came
 * to, as text takes no focus; `inView`, "yes" where at least 16 pixels of
 * the height and 40 of the width of the row's part are in sight: inside the
 * view that scrolls, everything round it that clips, and the browser's
 * viewport; or "(none)" for a row that does not judge it. It does not say
 * that a move brought the part there: only `fern`, `hazel` and
 * `save-luggage` start with less than that in view, and `elm` starts with
 * 64 of its 200 pixels. stateOf gives it for a browser.
 */
export const OBSERVED = ['focus', 'inView'];
export const STATE = Object.fromEntries(ALL.map((slug) => {
  let focus = SCREENS.includes(slug) ? 'Back' : START[slug];
  return [slug, Object.fromEntries(rowsOf(slug).map((row) => {
    if (isButton(slug, row) && row !== 'opened') focus = row;
    return [row, { focus, inView: inScroller(slug, row) ? 'yes' : '(none)' }];
  }))];
}));

/**
 * Where focus leaves Back in Chromium as VoiceOver's cursor comes to the
 * text: the examples whose scroll view holds no control (FL-827). It goes to
 * the page's body: read on both rows of each in the second recording
 * (docs/evidence/I14/voiceover-web.md), and off Back in all 12 attempts of
 * the first (docs/evidence/probes/i14/web-voiceover-first-recording.md),
 * whose reading had no name for the place. WebKit kept it on Back, and
 * nowhere else may focus be on the body.
 */
const LOSES_FOCUS = ['good-material', 'good-cupertino', 'bad-text-box', 'bad-own-controller'];

/** STATE's readings for `row` of `slug` as `browser` must show them, or undefined. */
export function stateOf(slug, row, browser) {
  const expected = STATE[slug]?.[row];
  const lost = browser === 'chromium' && LOSES_FOCUS.includes(slug) && (row === 'booking' || row === 'boarding');
  return lost ? { ...expected, focus: 'body' } : expected;
}

/** Whether the row judges that its part is in view in the scroll view. */
function inScroller(slug, row) {
  if (slug === 'good-sideways-cards') return row !== 'chosen';
  return row === 'booking' || row === 'boarding' || row.startsWith('save-');
}

// From here to isHint: copied whole from web_tests/vo/c14_vo_walks.js
// (through F13's and F05's copies); keep them the same, but for four roles
// of the help that recordings hold: "button, group", for Cupertino's Back
// (S06), "selectable text", for text, "selectable list item", for a text in
// a list item (I16, in Chromium), and "selected radio button" (I13, in
// Chromium); a place (", 3 of 5") after the role; the second command of a list's hint; and the sentence
// on the more content menu.

/**
 * VoiceOver's own hints, which it reads after a pause on an element: where
 * the cursor is ("You are currently on a button, inside of web content.",
 * "You are currently in a group."), and how to act on it ("To click this
 * button, press Control-Option-Space."). Each is matched as a whole
 * sentence, so that only the hint is removed from a phrase and any speech
 * before or after it in the same phrase is still judged (Codex, round 4).
 */
const HINT_SENTENCES = [
  // Where the cursor is, in its exact shape: the role VoiceOver names (its
  // multi-word roles first, then one word, or a heading's level), and where it is ("inside of web content"),
  // with or without its full stop. Bounded, so that page speech after a hint
  // with no full stop is kept, and the hint's role word never lends a role
  // to it (Codex, review round 5 of C09, and the C11 check after it).
  /You are currently (?:on|in) (?:a|an) (?:heading level \d|(?:(?:selected )?radio|pop up|menu|toggle|disclosure triangle|tab) button|button, group|selectable (?:text|list item)|(?:secure )?text field|search (?:field|text field)|check ?box|combo box|list box|menu (?:item|bar)|tab group|web (?:area|content)|alert dialog|[a-z]+)(?:, inside of (?:a |an )?(?:web content|web area|dialog|alert dialog|group|[a-z]+))?(?:, \d+ of \d+)?\.?/g,
  // How to act, up to the exact key command, so that speech after a
  // command with no full stop is kept (Codex, review round 5 of C09).
  // A list's hint has two commands (recorded in S08's probe, round 4).
  /\bTo [^.,]+, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?(?: or Control-Option(?:-[A-Za-z]+)+(?: Arrow)?)?\.?/g,
  // Its other sentence, as committed recordings hold it.
  /\bPress Control-Option-Command-Slash to bring up the more content menu\.?/g,
];

/**
 * A macOS notification from Claude, the one app that notifies while a
 * recording runs, as VoiceOver reads it: "Claude, <title>, <text> group To
 * open the notifications menu, press Control-Option-N." Not the page's
 * speech: left out whole, but only in that shape, from the app's name to
 * the hint. Page speech before or after it leaves the phrase to be judged,
 * its hint sentence alone taken out, and the match never crosses one
 * notification's hint or sender into another's (Codex, review rounds 4 to 6 of C09).
 */
export const isNotification = (phrase) => /^Claude, (?:(?!To open the notifications menu|Claude, )[^])*\bgroup,? To open the notifications menu, press Control-Option-N\.?\s*$/.test(phrase);

/**
 * The first phrase in `lists` (arrays of phrases, nested or not) that holds a
 * notification's hint or its sender ("Claude, ", with or without the hint;
 * Codex, round 8 of C09) but is not a notification alone: page speech and a
 * notification read together, which cannot be told apart safely, since the
 * notification's own text can lend a role or a state. Every judge refuses
 * such a capture, and the example is to be recorded again (Codex, the C11
 * check after round 6 of C09).
 */
export function mixedNotification(...lists) {
  return lists.flat(Infinity).find(
    (p) => typeof p === 'string' && /To open the notifications menu, press Control-Option-N|\bClaude, /.test(p) && !isNotification(p),
  ) ?? null;
}

/**
 * The page's speech in `phrase`: the phrase with VoiceOver's hint sentences
 * taken out and trimmed, or '' for a hint alone or a notification.
 */
export function speech(phrase) {
  if (isNotification(phrase)) return '';
  let out = phrase;
  for (const re of HINT_SENTENCES) out = out.replace(re, ' ');
  return out.replace(/\s+/g, ' ').trim();
}

/** The page's speech in `phrases`, hints taken out, phrases with none dropped. */
export const heardOf = (phrases) => phrases.map(speech).filter((p) => p !== '');

/**
 * Whether `phrase` is nothing but VoiceOver's hints (or a notification).
 */
export const isHint = (phrase) => speech(phrase) === '';

const BUTTON_ROLES = ['button', 'button, group', 'group'];

/**
 * The roles VoiceOver's help may name for the row's own stop. No stop of
 * these walks is in a list or is a radio button (none of the screens has
 * either), so help that names "selectable list item" or "selected radio
 * button" is taken out of the speech whole, and is wrong at every row.
 */
function rolesOf(slug, row) {
  if (isButton(slug, row)) return BUTTON_ROLES;
  const heading = /^heading level \d/.exec(EXPECTED[slug][row].chromium[0][0]);
  return heading ? [heading[0]] : ['selectable text'];
}

/** Help on how to act that names what is round a stop, and not the stop. */
const ROUND_IT = /^To (?:exit this (?:web area|group)|interact with items in this group), press /;

/**
 * The roles that the help in `phrase` names: where the cursor is ("You are
 * currently on a button"), and what to act on ("To click this button"),
 * which is the words after "this" or "the".
 */
function rolesNamed(phrase) {
  if (isNotification(phrase)) return [];
  const [where, act] = HINT_SENTENCES.map((sentence) => phrase.match(sentence) ?? []);
  return [
    ...where.map((s) => s.replace(/^You are currently (?:on|in) (?:a|an) /, '').replace(/(?:, inside of .*)?(?:, \d+ of \d+)?\.?$/, '')),
    ...act.filter((s) => !ROUND_IT.test(s)).flatMap((s) => /.*\b(?:this|the) (.+), press /.exec(s)?.[1] ?? []),
  ];
}

/**
 * The fault in the help in `phrases`, as they were heard at `row`, or null:
 * help that names a role the row's stop does not have contradicts the row's
 * own speech, before it or after it. The help of the row before (for the
 * first row, of the button the walk starts from) may still come, in phrases
 * of its own, before this row's speech, and not after it or `late`. Until
 * the row's own speech has come, help alone says nothing against it.
 */
function hintFault(slug, row, phrases, late = false) {
  const rows = rowsOf(slug);
  const own = rolesOf(slug, row);
  const before = row === rows[0] ? BUTTON_ROLES : rolesOf(slug, rows[rows.indexOf(row) - 1]);
  const speaks = late ? 0 : phrases.findIndex((p) => !isHint(p));
  if (speaks === -1) return null;
  for (const [i, phrase] of phrases.entries()) {
    const role = rolesNamed(phrase).find((r) => !own.includes(r) && !(i < speaks && before.includes(r)));
    if (role !== undefined) return wrong(`help for "${role}" at a stop that is ${own.map((r) => `"${r}"`).join(' or ')}: "${phrase}"`);
  }
  return null;
}

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const isPrefix = (a, b) => a.length <= b.length && a.every((x, i) => x === b[i]);
/** Whether `a` is `b` with none, some, or all of its phrases left out. */
const isWithin = (a, b) => {
  let i = 0;
  for (const x of b) if (i < a.length && x === a[i]) i += 1;
  return i === a.length;
};
const wrong = (reason) => ({ verdict: 'wrong', reason });
const shownLists = (lists) => lists.map((l) => JSON.stringify(l)).join(' or ');

/**
 * What is already final in the phrases heard at `row` of `slug` in
 * `browser`, however it goes on: wrong, with its reason, or null. A phrase with a
 * notification read together with page speech (mixedNotification) cannot
 * be judged, so it is set aside; the clean page speech is wrong if a phrase
 * of it is in none of the row's lists, or if the clean page speech before
 * the first such phrase is the start of none of them. Either stays true as
 * phrases are added, so a wrong verdict never turns into anything else. An
 * opening is wrong at a phrase with any other word than OPENING has. Help
 * that contradicts the row's own speech is wrong too (hintFault).
 */
function finalWrong(slug, row, phrases, browser) {
  const lists = listsOf(slug, row, browser);
  if (!lists) return wrong(`no expected speech for ${slug} ${row} in ${browser}`);
  const firstMixed = phrases.findIndex((p) => mixedNotification([p]) !== null);
  const unmixed = phrases.filter((p) => mixedNotification([p]) === null);
  const clean = heardOf(unmixed);
  if (byWords(row)) {
    const other = clean.find((p) => !OPENING.test(p));
    return other === undefined ? hintFault(slug, row, unmixed) : wrong(`"${other}" is more than ${OPENING_SHOWN}`);
  }
  const stray = clean.find((p) => !lists.some((l) => l.includes(p)));
  if (stray !== undefined) return wrong(`"${stray}" is in none of ${shownLists(lists)}`);
  // After a mixed phrase too: it may hold some of the row's phrases, so the
  // clean ones need not be all of a list, but are in its order, once each.
  if (!lists.some((l) => isWithin(clean, l))) return wrong(`out of order or said twice; expected ${shownLists(lists)}`);
  const before = heardOf(firstMixed === -1 ? phrases : phrases.slice(0, firstMixed));
  if (!lists.some((l) => isPrefix(before, l))) return wrong(`expected ${shownLists(lists)}`);
  return hintFault(slug, row, unmixed);
}

/**
 * The verdict on the phrases of `row` of `slug` before it has closed: wrong
 * where finalWrong says so, and otherwise incomplete, since speech still
 * missing is judged only when the row has closed (judge).
 */
export function judgeSoFar(slug, row, phrases, browser) {
  return finalWrong(slug, row, phrases, browser)
    ?? { verdict: 'incomplete', reason: 'the row did not close' };
}

/**
 * Whether `before`, the last phrase read before the command of `row`, is
 * nothing but help, and help that the row's own stop gives too. The row's
 * hint is then no new phrase, and its words, and an empty phrase after
 * them, can have fallen between two reads: silence is no proof of anything.
 */
function sameHint(slug, row, before) {
  if (!before || !isHint(before)) return false;
  const roles = rolesNamed(before);
  return roles.length > 0 && roles.every((role) => rolesOf(slug, row).includes(role));
}

/**
 * The judgement of what was heard at `row` of `slug`, once the row has
 * closed, `before` being the last phrase read before its command: wrong where finalWrong says so; incomplete-notification where a
 * notification was read together with page speech, to be recorded again;
 * right when the page's speech is exactly one of the expected lists, or, for
 * an opening, when its last phrase names Back;
 * incomplete when hints alone were heard, which show that VoiceOver spoke
 * and not what it said first, or when nothing new was heard after a hint
 * that this stop gives too (sameHint); wrong otherwise (speech missing, or
 * nothing heard).
 */
export function judge(slug, row, heard, browser, before = null) {
  const final = finalWrong(slug, row, heard, browser);
  if (final) return final;
  const mixed = mixedNotification(heard);
  if (mixed) return { verdict: 'incomplete-notification', reason: `a notification was read together with page speech, record again: "${mixed}"` };
  const lists = listsOf(slug, row, browser);
  const words = byWords(row);
  const shown = words ? OPENING_SHOWN : shownLists(lists);
  const said = heardOf(heard);
  if (words ? /\bBack\b/.test(said.at(-1) ?? '') : lists.some((l) => same(l, said))) return { verdict: 'right', reason: 'as expected' };
  if (heard.length > 0 && said.length === 0) return { verdict: 'incomplete', reason: `only ${heard.some(isNotification) ? 'a notification, or that and a hint,' : 'a hint'} was heard; expected ${shown}` };
  if (heard.length === 0 && sameHint(slug, row, before)) return { verdict: 'incomplete', reason: `nothing new was heard after a hint that this stop gives too; expected ${shown}` };
  return wrong(heard.length === 0 ? `nothing was heard; expected ${shown}` : `expected ${shown}`);
}

/**
 * The page's readings so far at `row` of `slug` in `browser` (`seen`,
 * name -> value, in the order of OBSERVED), judged: wrong at the first
 * reading that is not the one stateOf gives, or that it does not give at
 * all; otherwise null.
 * A wrong reading stays wrong whatever is read after it.
 */
export function judgeState(slug, row, seen, browser) {
  const expected = stateOf(slug, row, browser);
  for (const [name, value] of Object.entries(seen)) {
    if (!expected || !(name in expected)) return wrong(`no expected ${name} for ${slug} ${row}, read ${JSON.stringify(value)}`);
    if (value !== expected[name]) return wrong(`${name}: ${JSON.stringify(value)}, expected ${JSON.stringify(expected[name])}`);
  }
  return null;
}

/** The readings for a record: `focus: x; inView: y`. */
export const stateText = (seen) => Object.entries(seen).map(([k, v]) => `${k}: ${v}`).join('; ');

const shownOf = (phrases) => phrases.join(' / ') || '(nothing new)';

/** How a phrase heard after its row had closed is shown in its record. */
export const LATE = '[late] ';

/**
 * The fault in `late`, the phrases heard after the row had closed, or null:
 * anything but VoiceOver's hints is page speech that came after the row's
 * window, and wrong, and so is help for a role the row's stop does not have
 * (hintFault), unless the row was `silent`, with no page speech heard when
 * it closed: help alone says nothing against it, late or not; a notification read together with page speech cannot be
 * told apart (mixedNotification), so the row is to be recorded again.
 */
export function lateFault(slug, row, late, silent = false) {
  const unmixed = late.filter((p) => mixedNotification([p]) === null);
  const stray = heardOf(unmixed)[0];
  if (stray !== undefined) return wrong(`then, late, "${stray}"`);
  const contradicts = hintFault(slug, row, unmixed, !silent);
  if (contradicts) return wrong(`then, late, ${contradicts.reason}`);
  const mixed = mixedNotification(late);
  return mixed === null ? null
    : { verdict: 'incomplete-notification', reason: `then, late, a notification was read together with page speech, record again: "${mixed}"` };
}

/**
 * The verdict on a row of a walk as it stands: `{ row, before, heard, late,
 * seen, closed, ended }`, the last phrase before its command, its phrases,
 * those that came late, the page's readings so far, whether it has closed,
 * and whether the walk has gone on from it, the wait after it over.
 * What is wrong comes first, then what must be recorded again. Until the
 * walk has gone on, nothing else is more than incomplete: more may be said,
 * and a retry may rescue right speech with a failure after it. A row that
 * never closed, since something failed within it, has no late speech and no
 * silence to judge: only a wrong phrase makes it wrong. Silence is final only
 * once the walk has gone on. A row in which no page speech was heard when it
 * closed (nothing, or hints and notifications alone) is judged with what came
 * late as if that had come in time, but that page speech is still late.
 */
export function rowVerdict(slug, browser, { row, before, heard, late, seen, closed, ended }) {
  const silent = closed && heardOf(heard.filter((p) => mixedNotification([p]) === null)).length === 0;
  const spoken = closed && (ended || heard.length > 0)
    ? judge(slug, row, silent ? [...heard, ...late] : heard, browser, before)
    : judgeSoFar(slug, row, [...heard, ...late], browser);
  const found = [spoken, judgeState(slug, row, seen, browser), closed ? lateFault(slug, row, late, silent) : null].filter((v) => v !== null);
  return found.find((v) => v.verdict === 'wrong')
    ?? found.find((v) => v.verdict === 'incomplete-notification')
    ?? (ended ? spoken : { verdict: 'incomplete', reason: `the walk did not go on: speech ${spoken.verdict}, ${Object.keys(seen).length} of ${OBSERVED.length} readings done` });
}

/** How long each row is listened to: a screen's opening takes longer. */
export const listenMs = (row) => (row === 'opened' ? 6000 : 3000);

/** What the two commands that start a walk make VoiceOver say, at the most, for the length of the waits. */
const STARTS = ['heading level 2 Example', 'Open ferry terms button'];

/**
 * The most that the rows of `slug` and the waits take: the one after each
 * command, the last row's included, at its limit, and 8 seconds a row for
 * its command, its listening and the page's readings.
 */
export const longestWalk = (slug) => Math.max(...['chromium', 'webkit'].map((browser) =>
  longestWait([...STARTS, ...rowsOf(slug).flatMap((row) => listsOf(slug, row, browser)[0])]))) + rowsOf(slug).length * 8000;

/**
 * The time limit of one attempt: the longest walk (bad-text-box, 140
 * seconds with every wait at its limit), 20 for the browser to come to the
 * front, 20 for the two lookups that start the walk, and nearly 3 minutes for
 * VoiceOver's own start and the page's.
 */
export const ATTEMPT_MS = 6 * 60 * 1000;

/**
 * The walk of one example, with listener.js listening throughout: the
 * commands of `start`, in order, which put the page and VoiceOver where the
 * first row begins, and whose speech is no row's; then each row's command,
 * `move(row)`, its listening time, and its readings, `observe[name](row)` in
 * the order of OBSERVED. After each command, before the next or the end of
 * the walk, `end` (speech_end.js) waits for VoiceOver's hint, or for its limit, which `note`
 * is told of; what is said meanwhile is the row's before, and late. The row
 * is judged and held (rowVerdict) before its command, on every phrase, as it
 * closes and after each reading, and printed when no more can be said in it:
 * in the next row's action, before the command, or after the walk's last
 * read. Once wrong, its verdict stays. Returns [row, verdict] pairs.
 */
export async function walkAll({ browser, slug, log, start, move, readPhrase, wait, observe, now = Date.now, note, end = speechEnd({ readPhrase, now, note }) }) {
  const rows = rowsOf(slug).map((row) => ({ row, before: null, heard: [], late: [], seen: {}, closed: false, ended: false, verdict: null }));
  const judged = (r) => {
    if (r.verdict?.verdict !== 'wrong') r.verdict = rowVerdict(slug, browser, r);
    return rowRecord(browser, slug, r.row, [...r.heard, ...r.late.map((p) => LATE + p)], stateText(r.seen), r.verdict);
  };
  const hold = (r) => log.hold(r.row, judged(r));
  const settle = (r) => {
    r.ended = true;
    log.print(judged(r), r.row);
  };
  let last = null; // what the last read gave, '' too
  const read = async () => {
    const phrase = await end.readPhrase();
    last = String(phrase ?? '').replace(/\s+/g, ' ').trim();
    return phrase;
  };
  await withListener({ readPhrase: read, wait, now }, async (ear) => {
    // Not quiet(1, 1): when the clock ticks between its first two
    // statements that makes no read at all, and the wait then throws.
    const finished = () => end.finished(() => ear.quiet(20, 20));
    for (const command of start) {
      await end.command(command)();
      await finished();
    }
    for (const [i, r] of rows.entries()) {
      await ear.row((phrase, late) => {
        (late ? r.late : r.heard).push(phrase);
        hold(r);
      }, end.command(() => {
        if (i > 0) settle(rows[i - 1]);
        r.before = last;
        hold(r);
        return move(r.row);
      }), listenMs(r.row));
      r.closed = true;
      hold(r);
      for (const name of OBSERVED) {
        r.seen[name] = await observe[name](r.row);
        hold(r);
      }
      // After the last row too: its hint is judged like any other's.
      await finished();
    }
  });
  settle(rows.at(-1));
  return rows.map((r) => [r.row, r.verdict]);
}

/**
 * Given to every VoiceOver command: it returns once it is sent, without
 * Guidepup's own reading. The listener's reads are the only ones.
 */
const SENT = { capture: false };

/** How long a lookup may take. */
const FOUND = { timeout: 10000 };

/**
 * Puts DOM focus on Back. As in I16's walk: while Back's tooltip is open,
 * Chromium names the button "Back" twice, so the pointer is moved away
 * first, and Back is found with its tooltip open too.
 */
async function focusBack(page) {
  await page.mouse.move(500, 600);
  await page.getByRole('button', { name: 'Back' }).focus(FOUND);
}

/**
 * walkAll's `start` and `move` with Playwright's `page` and Guidepup's
 * `voiceOver`. `start` is a real click, on inert text, which puts keyboard
 * focus in the page, and then DOM focus on the button the walk of `slug`
 * starts from, which VoiceOver's cursor follows. What is not found fails the
 * attempt after ten seconds. `move` is VoiceOver's activation for `opened`,
 * and one VO-Right for any other row.
 */
export const commandsOf = (page, voiceOver, slug) => ({
  start: [
    () => page.getByRole('heading', { name: 'Example', level: 2 }).click(FOUND),
    () => {
      const from = SCREENS.includes(slug) ? 'open' : START[slug];
      return from === 'Back' ? focusBack(page) : page.locator(`[flt-semantics-identifier="i14-${slug}-${from}"]`).focus(FOUND);
    },
  ],
  move: (row) => (row === 'opened' ? voiceOver.act(SENT) : voiceOver.next(SENT)),
});

/**
 * Each reading of the page after a row (OBSERVED), for Playwright's `page`:
 * `observe[name](row)`. Each is one `evaluate`, one browser call, so that no
 * reading has an answer that a second call could lose. `focus` tells apart
 * the places where focus is on no control: "body", "flutter-view" (the
 * element round the page) and "a scroller" (an element that scrolls; the
 * engine makes it clip for half a second after the pointer moves).
 */
export const observeOf = (page, slug) => ({
  focus: () => page.evaluate((prefix) => {
    const e = document.activeElement;
    if (!e || e === document.body) return 'body';
    if (e.tagName === 'FLUTTER-VIEW') return 'flutter-view';
    if (e.tagName === 'FLT-SEMANTICS' && /scroll|hidden/.test(getComputedStyle(e).overflow)) return 'a scroller';
    const id = e.closest('[flt-semantics-identifier]')?.getAttribute('flt-semantics-identifier');
    if (id?.startsWith(prefix)) return id.slice(prefix.length);
    return (e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 30) || e.tagName;
  }, `i14-${slug}-`),
  inView: (row) => (inScroller(slug, row) ? page.evaluate((id) => {
    const found = document.querySelectorAll(`[flt-semantics-identifier="${id}"]`);
    if (found.length !== 1) return `(${found.length} elements)`;
    const a = found[0].getBoundingClientRect();
    // What is in sight: the part, less what the viewport and each element
    // round it that clips leave out.
    let [left, top, right, bottom] = [Math.max(a.left, 0), Math.max(a.top, 0), Math.min(a.right, innerWidth), Math.min(a.bottom, innerHeight)];
    let views = 0;
    for (let v = found[0].parentElement; v; v = v.parentElement) {
      const { overflow } = getComputedStyle(v);
      if (overflow === 'visible') continue;
      const b = v.getBoundingClientRect();
      [left, top, right, bottom] = [Math.max(left, b.left), Math.max(top, b.top), Math.min(right, b.right), Math.min(bottom, b.bottom)];
      // The page's body clips too, and is no scroll view.
      if (v !== document.body && /scroll|hidden/.test(overflow)) views += 1;
    }
    if (!views) return '(no scroll view)';
    const high = bottom - top;
    const wide = right - left;
    // About a line of its text, and a fifth of a card's width.
    return high >= 16 && wide >= 40 ? 'yes' : 'no';
  }, `i14-${slug}-${row}`) : Promise.resolve('(none)')),
});

/**
 * One row's record: `I14VO <browser> <slug>-<row> [verdict <status>] |
 * <heard> [<state>] (<verdict>: <reason>)`. The status is a field before
 * the separator, which tool/voiceover_web.py reads; the speech after it
 * cannot change how the row is classed.
 */
export const rowRecord = (browser, slug, row, heard, state, judged) =>
  `I14VO ${browser} ${slug}-${row} [verdict ${judged.verdict}] | ${shownOf(heard)}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;

// Why an attempt stopped, in fixed words: an error's own message can quote
// what VoiceOver said or what the page showed, which an aborted record must
// not carry (as F12's).
const ABORTS = [
  [/^VoiceOver capture is not live\b/, () => 'VoiceOver capture is not live (speech not recorded)'],
  [/^VoiceOver did not go quiet\b/, () => 'VoiceOver did not go quiet (speech not recorded)'],
  [/^AppleScript failed\b/, () => 'AppleScript failed (its output not recorded)'],
  [/^(\w+(?:\.\w+)*): Timeout (\d+)ms exceeded\b/, (m) => `${m[1]}: Timeout ${m[2]}ms exceeded`],
  [/^Test timeout of (\d+)ms exceeded\b/, (m) => `Test timeout of ${m[1]}ms exceeded`],
  [/^the test (failed|timedOut|interrupted|passed)$/, (m) => `the test ${m[1]}`],
];

/** Why an attempt stopped, from its error message, as ABORTS words it. */
export function abortReason(error) {
  // Playwright colours its messages, and puts the error's own name first:
  // both are taken out before matching.
  const message = String(error?.message ?? error).replace(/\u001b\[[0-9;]*m/g, '').replace(/^\w*Error: /, '');
  // The spec's own check of a row, which begins "<slug> <row>: ".
  const judged = ALL.flatMap((slug) => rowsOf(slug).map((row) => [slug, row])).find(([slug, row]) => message.startsWith(`${slug} ${row}: `));
  if (judged) return `the row ${judged.join('-')} was not right: it says why`;
  for (const [pattern, words] of ABORTS) {
    const m = message.match(pattern);
    if (m) return words(m);
  }
  return 'stopped on an error not recorded here (it may quote speech; see the run log)';
}

/** The record of an attempt that stopped, with why in fixed words (abortReason). */
export const abortedRecord = (browser, slug, error) =>
  `I14VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

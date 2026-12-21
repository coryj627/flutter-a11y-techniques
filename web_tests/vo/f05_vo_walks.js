// What VoiceOver on macOS must say at each row of F05's web walks, what the
// page must show after it, the walk itself, and the log records the spec
// prints. Used by f05_redundant_entry_vo.spec.js, which passes in every call
// the walk awaits (VoiceOver, the page, the clock), so that
// tool/test_voiceover_web_f05.py runs this same walk with stand-ins and
// fails each await in turn. No VoiceOver here, so it can be read on its own.
//
// Every row is judged by whole utterances: the new phrases VoiceOver was
// given after the row's action, in order, must be exactly one of the row's
// expected lists. A word match would let extra speech pass: the order
// number is both a field's value and the start of its own speech.
//
// Wrong is final. Each row's verdict so far (judgeSoFar) is held on every
// new phrase, before anything else is awaited, and the row's whole verdict
// as soon as its capture ends, so that a wrong phrase is printed, and fails
// the run, even when a later read of the page or a later row throws and a
// retry then passes (Codex, F11 rounds 1 and 2, F12, F13, F17).
//
// The page is judged with the speech: after each row the spec reads, one
// browser call each, whether the box or switch is checked, the value the
// page has for the row's field, what has DOM focus, and the change count;
// each is compared with what the row must leave (STATE), and a wrong
// reading is held before the next read. A row is right only when its
// speech and every reading are right. Every capture is judged: no row may
// be silent, so there is no liveness capture.

export const ALL = ['good-same-as-shipping', 'good-steps', 'good-cupertino', 'bad-asks-again'];

/** The examples with a shipping and a billing address. */
export const ADDRESSES = ['good-same-as-shipping', 'good-cupertino'];

/**
 * slug -> row -> browser -> the lists of phrases that are right, each list
 * exactly as heard in the recordings of that example, row and browser,
 * VoiceOver's hints taken out (speech). Every list is one heard on the
 * example, row and browser it is written under, in the recordings of
 * 2026-12-19 (docs/evidence/F05/voiceover-web.md), and on no other.
 *
 * - `ticked`: VoiceOver's activation (VO-Space) on the box or the switch,
 *   which has DOM focus, after the shipping address was typed.
 * - `billing`: one VO-Right from the box or the switch, onto the billing
 *   street address, which the tick filled in.
 * - `opened`: VoiceOver's activation on Next, which has DOM focus, after the
 *   order number was typed: the second step opens.
 * - `title`: one VO-Right from where the second step put VoiceOver.
 * - `order`: one more VO-Right, onto the second step's order number.
 * - `back`: one VO-Left from the field (the billing street address or the
 *   order number), onto the box, the switch or the second step's title.
 * - `again`: one VO-Right, back onto the same field, which now has had
 *   focus, so that its value is in the page (FL-632, recorded in F12).
 *
 * On a move onto a text field VoiceOver replaces its reading of the field
 * with its help at once, before a read of its last phrase can see it (F06's
 * walk, and the form techniques'). Guidepup reads VoiceOver's last phrase
 * once, 50 ms after each action, and logs it: that entry is read right
 * after every action and its phrases are the row's first (loggedPhrases),
 * judged and held before the polling starts, and shown in the record
 * marked LOGGED.
 */
const both = (lists) => ({ chromium: lists, webkit: lists });
const CHROMIUM_EMPTY = 'Billing street address edit text';
const FILLED = '12 Test Lane contents selected Billing street address edit text';
const TITLE = 'heading level 1 Step 2 of 2: Confirm your return';
const CARRIED = 'ORD-0042 contents selected Order number edit text';
export const EXPECTED = {
  'good-same-as-shipping': {
    ticked: { chromium: [['checked']], webkit: [['checked Billing address same as shipping address checkbox']] },
    // Chromium reads the filled field empty as the cursor lands (FL-632, recorded in F12).
    billing: { chromium: [[CHROMIUM_EMPTY]], webkit: [[FILLED]] },
    back: both([['Billing address same as shipping address checked checkbox']]),
    again: both([[FILLED]]),
  },
  'good-cupertino': {
    ticked: { chromium: [['on']], webkit: [['on Billing address same as shipping address switch']] },
    billing: { chromium: [[CHROMIUM_EMPTY]], webkit: [[FILLED]] },
    back: both([['Billing address same as shipping address on switch']]),
    again: both([[FILLED]]),
  },
  'good-steps': {
    // In Chromium VoiceOver can read a group, then the Back button in the
    // middle of being built, while the step opens (Guidepup's log of the
    // activation; docs/evidence/probes/f05/voiceover-web-opening.md).
    opened: {
      chromium: [['Back button'], ['group', 'Back button'], ['empty group', 'Back Back', 'Back']],
      webkit: [['Back button']],
    },
    title: both([[TITLE]]),
    // Chromium reads the carried number's field empty as the cursor lands
    // (FL-632, recorded in F12): the same words as bad-asks-again's, told apart by the
    // value reading and by `again`.
    order: { chromium: [['Order number edit text']], webkit: [[CARRIED]] },
    back: both([[TITLE]]),
    again: both([[CARRIED]]),
  },
  // The defect: the second step's order number is empty.
  'bad-asks-again': {
    opened: { chromium: [['Back button'], ['group', 'Back button']], webkit: [['Back button']] },
    title: both([[TITLE]]),
    order: both([['Order number edit text']]),
    back: both([[TITLE]]),
    again: both([['Order number edit text']]),
  },
};

/** The lists of phrases that are right at `row` of `slug` in `browser`, or undefined. */
export const listsOf = (slug, row, browser) => EXPECTED[slug]?.[row]?.[browser];

/**
 * slug -> row -> what the page must show once the row's speech is
 * captured, as the spec reads it (OBSERVED, in order): `checked`, the box's
 * or switch's aria-checked ("(none)" where the example has none on the
 * screen); `value`, the value the page has for the row's field, the billing
 * street address or the second step's order number ("(none)" where it is
 * not on the screen); `focus`, what has DOM focus (a part of the example,
 * 'Back', or 'outside' for no element); `count`, the change count's text
 * ("(no count)" on the second step, which has none).
 *
 * A field the app filled in has no value in the page until it is focused
 * (FL-632, recorded in F12): the billing street address after the tick, and the carried
 * order number, read "" until VoiceOver's cursor or Tab gives them focus.
 */
export const OBSERVED = ['checked', 'value', 'focus', 'count'];
const TYPED = `Changes: ${'12 Test Lane'.length + 'TE1 1ST'.length}`;
export const STATE = {
  'good-same-as-shipping': {
    ticked: { checked: 'true', value: '', focus: 'same', count: TYPED },
    billing: { checked: 'true', value: '12 Test Lane', focus: 'bill-street', count: TYPED },
    back: { checked: 'true', value: '12 Test Lane', focus: 'same', count: TYPED },
    again: { checked: 'true', value: '12 Test Lane', focus: 'bill-street', count: TYPED },
  },
  'good-cupertino': {
    ticked: { checked: 'true', value: '', focus: 'same', count: TYPED },
    billing: { checked: 'true', value: '12 Test Lane', focus: 'bill-street', count: TYPED },
    back: { checked: 'true', value: '12 Test Lane', focus: 'same', count: TYPED },
    again: { checked: 'true', value: '12 Test Lane', focus: 'bill-street', count: TYPED },
  },
  'good-steps': {
    opened: { checked: '(none)', value: '', focus: 'Back', count: '(no count)' },
    title: { checked: '(none)', value: '', focus: 'Back', count: '(no count)' },
    order: { checked: '(none)', value: 'ORD-0042', focus: 'confirm-order', count: '(no count)' },
    back: { checked: '(none)', value: 'ORD-0042', focus: 'confirm-order', count: '(no count)' },
    again: { checked: '(none)', value: 'ORD-0042', focus: 'confirm-order', count: '(no count)' },
  },
  'bad-asks-again': {
    opened: { checked: '(none)', value: '', focus: 'Back', count: '(no count)' },
    title: { checked: '(none)', value: '', focus: 'Back', count: '(no count)' },
    order: { checked: '(none)', value: '', focus: 'confirm-order', count: '(no count)' },
    back: { checked: '(none)', value: '', focus: 'confirm-order', count: '(no count)' },
    again: { checked: '(none)', value: '', focus: 'confirm-order', count: '(no count)' },
  },
};

/** The field whose value the `value` reading reads, by example. */
export const FIELD = {
  'good-same-as-shipping': 'bill-street',
  'good-cupertino': 'bill-street',
  'good-steps': 'confirm-order',
  'bad-asks-again': 'confirm-order',
};

// From here to isHint: copied whole from web_tests/vo/c14_vo_walks.js
// (through F13's copy); keep them the same.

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
  /You are currently (?:on|in) (?:a|an) (?:heading level \d|(?:radio|pop up|menu|toggle|disclosure triangle|tab) button|(?:secure )?text field|search (?:field|text field)|check ?box|combo box|list box|menu (?:item|bar)|tab group|web (?:area|content)|alert dialog|[a-z]+)(?:, inside of (?:a |an )?(?:web content|web area|dialog|alert dialog|group|[a-z]+))?\.?/g,
  // How to act, up to the exact key command, so that speech after a
  // command with no full stop is kept (Codex, review round 5 of C09).
  /\bTo [^.,]+, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?\.?/g,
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

/**
 * VoiceOver's hint on a text field that the copied helpers do not take out,
 * since it names no Control-Option command: "To enter text in this field,
 * type." (F04's recordings). Matched whole, and taken out only on the rows
 * where a committed F05 recording heard it (FIELD_HINT_ROWS): where the
 * cursor lands on a field. Anywhere else it stays in the phrase, which is
 * then wrong.
 */
const FIELD_HINT = /\bTo enter text in this field, type\.?/g;
export const FIELD_HINT_ROWS = {
  'good-same-as-shipping': ['billing', 'again'],
  'good-cupertino': ['billing', 'again'],
  'good-steps': ['order', 'again'],
  'bad-asks-again': ['order', 'again'],
};
const fieldHintAllowed = (slug, row) => FIELD_HINT_ROWS[slug]?.includes(row) ?? false;

/** The page's speech in `phrases` at `row` of `slug`, every hint allowed there taken out. */
export function pageSpeech(slug, row, phrases) {
  const out = heardOf(phrases);
  if (!fieldHintAllowed(slug, row)) return out;
  return out.map((p) => p.replace(FIELD_HINT, ' ').replace(/\s+/g, ' ').trim()).filter((p) => p !== '');
}

/** The rows walked for `slug`, in order. */
export const rowsOf = (slug) => Object.keys(EXPECTED[slug]);

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const isPrefix = (a, b) => a.length <= b.length && a.every((x, i) => x === b[i]);
const wrong = (reason) => ({ verdict: 'wrong', reason });
const shownLists = (lists) => lists.map((l) => JSON.stringify(l)).join(' or ');

/**
 * What is already final in the phrases of a capture at `row` of `slug` in
 * `browser`,
 * however it goes on: wrong, with its reason, or null. A phrase with a
 * notification read together with page speech (mixedNotification) cannot
 * be judged, so it is set aside; the clean page speech is wrong if a phrase
 * of it is in none of the row's lists, or if the clean page speech before
 * the first such phrase is the start of none of them. Either stays true as
 * phrases are added, so a wrong verdict never turns into anything else.
 */
function finalWrong(slug, row, phrases, browser) {
  const lists = listsOf(slug, row, browser);
  if (!lists) return wrong(`no expected speech for ${slug} ${row} in ${browser}`);
  const firstMixed = phrases.findIndex((p) => mixedNotification([p]) !== null);
  const clean = pageSpeech(slug, row, phrases.filter((p) => mixedNotification([p]) === null));
  const stray = clean.find((p) => !lists.some((l) => l.includes(p)));
  if (stray !== undefined) return wrong(`"${stray}" is in none of ${shownLists(lists)}`);
  const before = pageSpeech(slug, row, firstMixed === -1 ? phrases : phrases.slice(0, firstMixed));
  if (!lists.some((l) => isPrefix(before, l))) return wrong(`expected ${shownLists(lists)}`);
  return null;
}

/**
 * The verdict on a capture at `row` of `slug` that has not ended, for the
 * record held on every new phrase: wrong where finalWrong says so, and
 * otherwise incomplete, since speech still missing is judged only when the
 * capture ends (judge).
 */
export function judgeSoFar(slug, row, phrases, browser) {
  return finalWrong(slug, row, phrases, browser)
    ?? { verdict: 'incomplete', reason: `the capture did not end: ${shownOf(phrases)}` };
}

/**
 * The judgement of what was heard at `row` of `slug`, once the capture has
 * ended: wrong where finalWrong says so; incomplete-notification where a
 * notification was read together with page speech, to be recorded again;
 * right when the page's speech is exactly one of the expected lists; wrong
 * otherwise (speech missing, hints alone, or nothing heard).
 */
export function judge(slug, row, heard, browser) {
  const final = finalWrong(slug, row, heard, browser);
  if (final) return final;
  const mixed = mixedNotification(heard);
  if (mixed) return { verdict: 'incomplete-notification', reason: `a notification was read together with page speech, record again: "${mixed}"` };
  const lists = listsOf(slug, row, browser);
  if (lists.some((l) => same(l, pageSpeech(slug, row, heard)))) return { verdict: 'right', reason: 'as expected' };
  return wrong(heard.length === 0 ? `nothing was heard; expected ${shownLists(lists)}` : `expected ${shownLists(lists)}`);
}

/**
 * The page's readings so far at `row` of `slug` (`seen`, name -> value, in
 * the order of OBSERVED), judged: wrong at the first reading that is not
 * the one STATE gives, or that STATE does not give at all; otherwise null.
 * A wrong reading stays wrong whatever is read after it.
 */
export function judgeState(slug, row, seen) {
  const expected = STATE[slug]?.[row];
  for (const [name, value] of Object.entries(seen)) {
    if (!expected || !(name in expected)) return wrong(`no expected ${name} for ${slug} ${row}, read ${JSON.stringify(value)}`);
    if (value !== expected[name]) return wrong(`${name}: ${JSON.stringify(value)}, expected ${JSON.stringify(expected[name])}`);
  }
  return null;
}

/**
 * A row's verdict from its speech's judgement and its readings so far:
 * wrong if the speech is wrong, then wrong if a reading is wrong, and
 * otherwise the speech's verdict. When the readings are not all done
 * (`done` false), a verdict that is not wrong is held as incomplete: right
 * speech then a failure may be rescued by a retry.
 */
export function rowVerdict(slug, row, judged, seen, done) {
  if (judged.verdict === 'wrong') return judged;
  const state = judgeState(slug, row, seen);
  if (state) return state;
  if (done || judged.verdict === 'incomplete-notification') return judged;
  return { verdict: 'incomplete', reason: `the row did not end: speech ${judged.verdict}, ${Object.keys(seen).length} of ${OBSERVED.length} readings done` };
}

/** The readings for a record: `checked: x; value: "y"; focus: z; count`. */
export const stateText = (seen) => Object.entries(seen)
  .map(([k, v]) => (k === 'value' ? `value: ${JSON.stringify(v)}` : `${k}: ${v}`)).join('; ');

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * Runs `action`, then reads VoiceOver's last phrase with `readPhrase()` and
 * awaits `wait()` in turn until `ms` have passed. `before` is the phrase
 * read just before the action, the baseline; `tails()`, asked once after
 * the action, gives the forms the end of Guidepup's log of the action can
 * take, which replace the baseline when there are any: a first read equal
 * to one is not new, and anything else is (logTails). Returns `{ phrases, last }`:
 * the new phrases, each change from the phrase read before it (the first
 * compared with `before`), empty reads and a phrase repeated straight after
 * itself left out; and the last phrase read. Only the leading unchanged
 * baseline is left out: a later return to it is new speech and kept.
 * `onPhrase(phrases)` is called on every new phrase, synchronously, before
 * the next wait or read, so that a wrong phrase is held even if the polling
 * or a later read throws.
 */
export async function capture({
  readPhrase, wait, action, ms, before, tails = () => [], onPhrase = () => {}, now = Date.now,
}) {
  await action();
  // What VoiceOver last said when the polling starts: the end of what was
  // logged during the action (`tails()`, asked once, after it), or, with
  // nothing logged, the baseline. Only the first read may match it; after
  // that each change is new, a return to the baseline included.
  const seed = tails();
  const out = [];
  let last = seed.length ? null : before;
  let first = seed.length > 0;
  const end = now() + ms;
  while (now() < end) {
    const phrase = tidy(await readPhrase());
    if (phrase && first) {
      first = false;
      if (seed.includes(phrase)) last = phrase;
    }
    if (phrase && phrase !== last && phrase !== out[out.length - 1]) {
      out.push(phrase);
      onPhrase([...out]);
    }
    if (phrase) last = phrase;
    await wait();
  }
  return { phrases: out, last };
}

const shownOf = (phrases) => phrases.join(' / ') || '(nothing new)';

/** The phrases of a row for its record, those from Guidepup's log marked LOGGED. */
const shownLogged = (logged, phrases) => phrases.map((p, i) => (i < logged.length ? LOGGED + p : p));

/** How a phrase from Guidepup's log of an action is shown in its row's record. */
export const LOGGED = '[logged] ';

/** A full stop then space: between a phrase's own sentences, VoiceOver's help among them. */
const JOIN = /\.\s+/;

/**
 * The phrases Guidepup logged for an action, from `logged`, its log entry.
 * With the "initial" capture @guidepup/playwright starts VoiceOver with,
 * Guidepup reads VoiceOver's last phrase once, 50 ms after the action, and
 * stops (VoiceOverClient.js, pollForSpokenPhrases): the entry is that one
 * read, or empty when it was the phrase Guidepup logged before. It is one
 * of VoiceOver's phrases, never several joined, and a real utterance
 * boundary (tool/test_voiceover_web_f05.py, GuidepupLogsOneRead). It is
 * split at every ". " only to take VoiceOver's help apart from page
 * speech: no phrase the examples say has one inside it, and each of
 * VoiceOver's hint sentences is matched with or without its full stop, so
 * help still comes out sentence by sentence and only help comes out
 * (pageSpeech); every piece of page speech is judged. An entry with a
 * notification's sender or hint in it is kept whole, so that the
 * notification rules come first: a notification alone is left out, and
 * one with anything else spoils the row (mixedNotification).
 * The phrase from before the action, `before`, which Guidepup logs when
 * VoiceOver has not spoken yet at its read (its last entry was another
 * phrase), is left out only when the entry is exactly the whole of it:
 * VoiceOver's last phrase unchanged, the same rule as the polling's. An
 * entry that only starts with it is one utterance that repeats its words,
 * and is judged whole, never cut (Codex, F05 round 4).
 */
export function loggedPhrases(logged, before) {
  const entry = tidy(logged ?? '');
  if (!entry) return [];
  const split = (text) => (/\bClaude, |To open the notifications menu/.test(text)
    ? [text] : text.split(JOIN).map(tidy).filter((p) => p !== ''));
  if (before && entry === tidy(before)) return [];
  return split(entry);
}

/** Whether `phrase` is VoiceOver's help and nothing else: no page speech, no notification. */
const helpOnly = (phrase) => !isNotification(phrase) && speech(phrase) === '';

/**
 * The forms VoiceOver's last phrase can take when the polling starts after
 * an action whose log entry was `entry`, split into `logged`
 * (loggedPhrases), so that a first read equal to one is the same utterance
 * and not new: the whole entry, which is one read of VoiceOver's last
 * phrase (loggedPhrases); or, where the entry ends in help, a run of its
 * last pieces that are all help and nothing else, joined again with ". "
 * (the help left after VoiceOver dropped what came before it, which may
 * pass unseen; only help is discounted). A piece of page speech is never
 * offered on its own, nor page pieces joined other than as the whole
 * entry: neither is an utterance that was logged, and a first read that
 * holds one is new speech (Codex, F05 rounds 3 and 4). Empty with nothing
 * logged.
 */
export function logTails(logged, entry) {
  if (logged.length === 0) return [];
  const out = [tidy(entry)];
  for (let k = 1; k <= logged.length; k++) {
    const run = logged.slice(logged.length - k);
    if (!run.every(helpOnly)) break;
    const joined = run.join('. ');
    if (!out.includes(joined)) out.push(joined);
  }
  return out;
}

/** How a phrase heard after a row's capture ended is shown in its record. */
export const LATE = '[late] ';

/**
 * The fault in `late`, phrases heard after the capture of a row ended and
 * before the next row's action (or the walk's end), or null: anything but
 * VoiceOver's hints is page speech that came after the row's window, and
 * wrong; a notification read together with page speech is wrong too, as it
 * cannot be told apart (mixedNotification).
 */
export function lateFault(slug, row, late) {
  const mixed = mixedNotification(late);
  if (mixed) return wrong(`then, late, a notification with page speech: "${mixed}"`);
  const stray = pageSpeech(slug, row, late)[0];
  return stray === undefined ? null : wrong(`then, late, "${stray}"`);
}

/**
 * One row of a walk: `action`, then at once Guidepup's log of it
 * (`readLogged`), whose phrases (loggedPhrases) are judged so far and held
 * before anything else is awaited, so that a wrong phrase VoiceOver said
 * while the action was awaited is held even if the polling then throws;
 * then the capture (capture) from `before`, the row's verdict so far, over
 * the logged phrases and then the polled ones (logTails), held
 * under the row's name on every new phrase (judgeSoFar), its verdict held
 * as soon as the capture ends (rowVerdict),
 * then each of the page's readings (`observe`, name -> read function, in
 * the order of OBSERVED) read in turn and the verdict held again after
 * each, before the next read. Returns the row, to be finished (finishRow)
 * once the phrase after it has been read: the record held then is the
 * row's whole verdict, but for speech that may still come late.
 */
export async function walkRow({
  browser, slug, row, log, readPhrase, readLogged, wait, action, ms, before, observe, now = Date.now,
}) {
  let logged = [];
  let entry = '';
  // A wrong record, once held, is the row's for good (Wrong is final): no
  // later hold or print replaces it.
  let wrongRecord = null;
  const keep = (record, verdict) => {
    if (verdict.verdict === 'wrong' && wrongRecord === null) wrongRecord = record;
    log.hold(row, wrongRecord ?? record);
  };
  const held = (phrases) => {
    const verdict = judgeSoFar(slug, row, phrases, browser);
    keep(rowRecord(browser, slug, row, shownLogged(logged, phrases), '', verdict), verdict);
  };
  const { phrases: polled, last } = await capture({
    readPhrase,
    wait,
    action: async () => {
      await action();
      entry = tidy((await readLogged()) ?? '');
      logged = loggedPhrases(entry, before);
      if (logged.length) held(logged);
    },
    tails: () => logTails(logged, entry),
    ms,
    before,
    now,
    onPhrase: (sofar) => held([...logged, ...sofar]),
  });
  const heard = [...logged, ...polled];
  const judged = judge(slug, row, heard, browser);
  const seen = {};
  const shown = shownLogged(logged, heard);
  const hold = (done) => {
    const verdict = rowVerdict(slug, row, judged, seen, done);
    keep(rowRecord(browser, slug, row, shown, stateText(seen), verdict), verdict);
  };
  hold(false);
  for (const name of OBSERVED) {
    seen[name] = await observe[name]();
    hold(false);
  }
  hold(true);
  return { browser, slug, row, heard: shown, judged, seen, last, wrongRecord: () => wrongRecord };
}

/**
 * Finishes a row walked by walkRow with `read`, the first phrase read after
 * its readings: if it differs from the row's last phrase it came after the
 * row's window and is kept, marked late (LATE); page speech there is wrong
 * (lateFault). Prints the row's record, which forgets the held one, and
 * returns its verdict. Synchronous: called before anything else is awaited.
 */
export function finishRow(log, done, read) {
  const { browser, slug, row, heard, judged, seen, last, wrongRecord } = done;
  const late = read && read !== last ? [read] : [];
  const verdict = rowVerdict(slug, row, judged, seen, true);
  const final = verdict.verdict === 'wrong' ? verdict : (lateFault(slug, row, late) ?? verdict);
  // A wrong record held during the row is printed whatever came after it.
  const kept = wrongRecord?.() ?? null;
  if (kept !== null && final.verdict !== 'wrong') {
    log.print(kept, row);
    return { verdict: 'wrong', reason: 'held wrong during the row' };
  }
  log.print(rowRecord(browser, slug, row, [...heard, ...late.map((p) => LATE + p)], stateText(seen), final), row);
  return final;
}

/** How long each row is listened to: the second step's opening takes longer. */
export const listenMs = (row) => (row === 'opened' ? 6000 : 3000);

/**
 * The walk of one example: for each of its rows, `prepare(row)` (which puts
 * the page where the row starts and returns the row's action), then the
 * phrase VoiceOver last said, which is the row's baseline and also finishes
 * the row before (finishRow), then the row (walkRow); after the last row
 * one more read finishes it. Returns [row, verdict] pairs. Every call the
 * walk awaits is one of the functions passed in, so that
 * tool/test_voiceover_web_f05.py can fail each in turn
 * (EveryAwaitOfTheWalkFails). Only the first row's `prepare` acts on the
 * page (the spec's); a later row's speech between rows is the row before's.
 */
export async function walkAll({ browser, slug, log, prepare, readPhrase, readLogged, wait, observe, now = Date.now }) {
  const verdicts = [];
  let previous = null;
  for (const row of rowsOf(slug)) {
    const action = await prepare(row);
    const before = tidy(await readPhrase());
    if (previous) verdicts.push([previous.row, finishRow(log, previous, before)]);
    previous = await walkRow({ browser, slug, row, log, readPhrase, readLogged, wait, action, ms: listenMs(row), before, observe, now });
  }
  if (previous) verdicts.push([previous.row, finishRow(log, previous, tidy(await readPhrase()))]);
  return verdicts;
}

/**
 * Each reading of the page after a row (OBSERVED), for Playwright's `page`.
 * Each is one `evaluate`, one browser call, so that no reading has an answer
 * that a second call could lose (Codex, F13 round 2).
 */
export const observeOf = (page, slug) => ({
  checked: () => page.evaluate((id) => {
    const found = document.querySelectorAll(`[flt-semantics-identifier="${id}"]`);
    if (found.length === 0) return '(none)';
    if (found.length > 1) return `(${found.length} controls)`;
    const e = found[0].matches('[aria-checked]') ? found[0] : found[0].querySelector('[aria-checked]');
    return e ? e.getAttribute('aria-checked') : '(no state)';
  }, `f05-${slug}-same`),
  value: () => page.evaluate((id) => {
    const found = document.querySelectorAll(`[flt-semantics-identifier="${id}"] input`);
    if (found.length === 0) return '(none)';
    if (found.length > 1) return `(${found.length} inputs)`;
    return found[0].value;
  }, `f05-${slug}-${FIELD[slug]}`),
  focus: () => page.evaluate((prefix) => {
    const e = document.activeElement;
    if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
    const id = e.closest('[flt-semantics-identifier]')?.getAttribute('flt-semantics-identifier');
    if (id?.startsWith(prefix)) return id.slice(prefix.length);
    return (e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 30) || e.tagName;
  }, `f05-${slug}-`),
  count: () => page.evaluate((id) => {
    const found = document.querySelectorAll(`[flt-semantics-identifier="${id}"]`);
    if (found.length === 0) return '(no count)';
    if (found.length > 1) return `(${found.length} counts)`;
    return found[0].textContent.replace(/\s+/g, ' ').trim();
  }, `f05-${slug}-count`),
});

/**
 * One row's record: `F05VO <browser> <slug>-<row> [verdict <status>] |
 * <heard> [<state>] (<verdict>: <reason>)`. The status is a field before
 * the separator, which tool/voiceover_web.py reads; the speech after it
 * cannot change how the row is classed.
 */
export const rowRecord = (browser, slug, row, heard, state, judged) =>
  `F05VO ${browser} ${slug}-${row} [verdict ${judged.verdict}] | ${shownOf(heard)}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;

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
  // Playwright colours its messages: the codes are taken out before matching.
  const message = String(error?.message ?? error).replace(/\u001b\[[0-9;]*m/g, '');
  for (const [pattern, words] of ABORTS) {
    const m = message.match(pattern);
    if (m) return words(m);
  }
  return 'stopped on an error not recorded here (it may quote speech; see the run log)';
}

/** The record of an attempt that stopped, with why in fixed words (abortReason). */
export const abortedRecord = (browser, slug, error) =>
  `F05VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

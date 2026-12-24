// What VoiceOver on macOS must say at each row of I14's web walks, what the
// page must show after it, the walk itself, and the log records the spec
// prints. Used by i14_scrolling_regions_vo.spec.js, which passes in every
// call the walk awaits (VoiceOver, the page, the clock), so that
// tool/test_voiceover_web_i14.py runs this same walk with stand-ins and
// fails each await in turn. No VoiceOver here, so it can be read on its own.
//
// After F05's walk (web_tests/vo/f05_vo_walks.js). Every row is judged by
// whole utterances: the new phrases VoiceOver was given after the row's
// action, in order, must be exactly one of the row's expected lists.
//
// Wrong is final. Each row's verdict so far (judgeSoFar) is held on every
// new phrase, before anything else is awaited, and the row's whole verdict
// as soon as its capture ends, so that a wrong phrase is printed, and fails
// the run, even when a later read of the page or a later row throws and a
// retry then passes.
//
// The page is judged with the speech: after each row the spec reads, one
// browser call each, what has DOM focus and whether the row's part is in
// view in the part of the screen that scrolls; each is compared with what
// the row must leave (STATE), and a wrong reading is held before the next
// read. Every capture is judged: no row may be silent, so there is no
// liveness capture.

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
 *   button. Chromium has read the first stop of a screen that opened in
 *   more than one form (docs/evidence/S06/voiceover-web.md, the `-opening`
 *   rows, and docs/evidence/F05/voiceover-web.md, `good-steps-opened`):
 *   each is allowed, and "Back button, group" only for Cupertino's Back,
 *   which is a button in a button (FL-303).
 * - every other row: one VO-Right from the row before it, or, for the first
 *   row of a box or of the cards, from the button that has DOM focus: Back
 *   for bad-text-box, the box's first button for good-controls-inside, the
 *   first card for good-sideways-cards. Named for the part it moves onto.
 *
 * No row goes to a part that starts out of view and takes no focus: how far
 * VoiceOver's moves scroll a view on the web varied from recording to
 * recording in S08 (docs/flutter-limitations.md, FL-011), and nothing here
 * claims it. The one such row, `luggage` of good-controls-inside, comes
 * after a button that took focus and scrolled the box, and its place is not
 * judged (inScroller).
 */
const both = (...lists) => ({ chromium: lists, webkit: lists });
const texts = (parts) => Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, both([v])]));
const BACKS = [['Back button'], ['Back button group'], ['group', 'Back button']];
const openingOf = (backs) => ({ opened: { chromium: backs, webkit: [['Back button']] }, title: both(['heading level 1 Ferry terms']) });
const opening = openingOf(BACKS);
const first = ({ booking, boarding }) => ({ booking, boarding });
const save = (part) => both([`Save ${capital(part)} button`]);
export const EXPECTED = {
  'good-material': { ...opening, ...first(texts(TERMS)) },
  'good-cupertino': { ...openingOf([...BACKS, ['Back button, group']]), ...first(texts(TERMS)) },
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

/** The rows walked for `slug`, in order. */
export const rowsOf = (slug) => Object.keys(EXPECTED[slug]);

/** Whether a row moves onto a button, which VoiceOver gives DOM focus. */
const isButton = (slug, row) => EXPECTED[slug][row].chromium[0][0].endsWith(' button');

/**
 * slug -> row -> what the page must show once the row's speech is captured,
 * as the spec reads it (OBSERVED, in order): `focus`, what has DOM focus (a
 * part of the example, or 'Back'): the last button VoiceOver's cursor came
 * to, as text takes no focus; `inView`, whether the row's part is in the
 * view that scrolls ("yes"), or "(none)" for a row that does not judge it.
 */
export const OBSERVED = ['focus', 'inView'];
export const STATE = Object.fromEntries(ALL.map((slug) => {
  let focus = SCREENS.includes(slug) ? 'Back' : START[slug];
  return [slug, Object.fromEntries(rowsOf(slug).map((row) => {
    if (isButton(slug, row) && row !== 'opened') focus = row;
    return [row, { focus, inView: inScroller(slug, row) ? 'yes' : '(none)' }];
  }))];
}));

/** Whether the row judges that its part is in view in the scroll view. */
function inScroller(slug, row) {
  if (slug === 'good-sideways-cards') return row !== 'chosen';
  return row === 'booking' || row === 'boarding' || row.startsWith('save-');
}

// From here to isHint: copied whole from web_tests/vo/c14_vo_walks.js
// (through F13's and F05's copies); keep them the same, but for two roles
// of the help that committed recordings hold: "button, group", for
// Cupertino's Back (S06), and "selectable text", for text; a place (", 3 of
// 5") after the role; and the sentence on the more content menu.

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
  /You are currently (?:on|in) (?:a|an) (?:heading level \d|(?:radio|pop up|menu|toggle|disclosure triangle|tab) button|button, group|selectable text|(?:secure )?text field|search (?:field|text field)|check ?box|combo box|list box|menu (?:item|bar)|tab group|web (?:area|content)|alert dialog|[a-z]+)(?:, inside of (?:a |an )?(?:web content|web area|dialog|alert dialog|group|[a-z]+))?(?:, \d+ of \d+)?\.?/g,
  // How to act, up to the exact key command, so that speech after a
  // command with no full stop is kept (Codex, review round 5 of C09).
  /\bTo [^.,]+, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?\.?/g,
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
  const clean = heardOf(phrases.filter((p) => mixedNotification([p]) === null));
  const stray = clean.find((p) => !lists.some((l) => l.includes(p)));
  if (stray !== undefined) return wrong(`"${stray}" is in none of ${shownLists(lists)}`);
  const before = heardOf(firstMixed === -1 ? phrases : phrases.slice(0, firstMixed));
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
 * right when the page's speech is exactly one of the expected lists;
 * incomplete when hints alone were heard, which show that VoiceOver spoke
 * and not what it said first; wrong otherwise (speech missing, or nothing
 * heard).
 */
export function judge(slug, row, heard, browser) {
  const final = finalWrong(slug, row, heard, browser);
  if (final) return final;
  const mixed = mixedNotification(heard);
  if (mixed) return { verdict: 'incomplete-notification', reason: `a notification was read together with page speech, record again: "${mixed}"` };
  const lists = listsOf(slug, row, browser);
  if (lists.some((l) => same(l, heardOf(heard)))) return { verdict: 'right', reason: 'as expected' };
  if (heard.length > 0 && heardOf(heard).length === 0) return { verdict: 'incomplete', reason: `only a hint was heard; expected ${shownLists(lists)}` };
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

/** The readings for a record: `focus: x; inView: y`. */
export const stateText = (seen) => Object.entries(seen).map(([k, v]) => `${k}: ${v}`).join('; ');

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

/**
 * Where VoiceOver's help starts in `entry`, or its length. Help is the end
 * of a phrase; what is before it is page speech, full stops and all.
 */
function helpAt(entry) {
  for (let i = entry.search(/\b(?:You are currently |To )/); i !== -1 && i < entry.length;) {
    if (speech(entry.slice(i)) === '') return i;
    const next = entry.slice(i + 1).search(/\b(?:You are currently |To )/);
    if (next === -1) break;
    i += 1 + next;
  }
  return entry.length;
}

/**
 * The phrases Guidepup logged for an action, from `logged`, its log entry:
 * with the "initial" capture @guidepup/playwright starts VoiceOver with, it
 * is one read of VoiceOver's last phrase, 50 ms after the action (F05's
 * walk and tool/test_voiceover_web_f05.py, GuidepupLogsOneRead), so it is
 * one phrase here and never split: speech() takes its help out where it is
 * judged. One that is exactly the phrase from before the action is not in
 * this list but kept apart (staleLogged).
 */
export function loggedPhrases(logged, before) {
  const entry = tidy(logged ?? '');
  return !entry || (before && entry === tidy(before)) ? [] : [entry];
}

/**
 * Whether `logged` is exactly the phrase from before the action: VoiceOver
 * had not spoken yet, or it said the same again for the action, and which
 * of the two cannot be told. It is shown (STALE), and a row with one is
 * never right (staleJudged).
 */
export const staleLogged = (logged, before) => {
  const entry = tidy(logged ?? '');
  return entry !== '' && entry === tidy(before ?? '');
};

/** How a logged phrase equal to the one before the action is shown. */
export const STALE = '[as before] ';

/** `judged`, but never right when the action's logged phrase was the one before it. */
export const staleJudged = (judged, stale) => (stale && judged.verdict === 'right'
  ? { verdict: 'incomplete', reason: 'as expected, after a logged phrase that is the one before: said again or not cannot be told, record again' }
  : judged);

/**
 * The forms VoiceOver's last phrase can take when the polling starts after
 * an action that logged `logged` (loggedPhrases), so that a first read
 * equal to one is the same utterance and not new: the entry whole, or the
 * help at its end alone, which VoiceOver is left with after it drops the
 * page speech before it. Page speech cut from the entry is never offered:
 * a first read of it is new speech.
 */
export function logTails(logged) {
  return logged.flatMap((entry) => {
    const help = isNotification(entry) ? '' : entry.slice(helpAt(entry));
    return help && help !== entry ? [entry, help] : [entry];
  });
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
  const stray = heardOf(late)[0];
  return stray === undefined ? null : wrong(`then, late, "${stray}"`);
}

/**
 * One row of a walk: `action`, then at once Guidepup's log of it
 * (`readLogged`), whose phrases (loggedPhrases, staleLogged) are judged so far and held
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
  let stale = [];
  // A wrong record, once held, is the row's for good (Wrong is final): no
  // later hold or print replaces it.
  let wrongRecord = null;
  const keep = (record, verdict) => {
    if (verdict.verdict === 'wrong' && wrongRecord === null) wrongRecord = record;
    log.hold(row, wrongRecord ?? record);
  };
  const held = (phrases) => {
    const verdict = judgeSoFar(slug, row, phrases, browser);
    keep(rowRecord(browser, slug, row, [...stale, ...shownLogged(logged, phrases)], '', verdict), verdict);
  };
  const { phrases: polled, last } = await capture({
    readPhrase,
    wait,
    action: async () => {
      await action();
      entry = tidy((await readLogged()) ?? '');
      logged = loggedPhrases(entry, before);
      if (staleLogged(entry, before)) stale = [STALE + entry];
      if (logged.length || stale.length) held(logged);
    },
    tails: () => logTails(logged),
    ms,
    before,
    now,
    onPhrase: (sofar) => held([...logged, ...sofar]),
  });
  const heard = [...logged, ...polled];
  const judged = staleJudged(judge(slug, row, heard, browser), stale.length > 0);
  const seen = {};
  const shown = [...stale, ...shownLogged(logged, heard)];
  const hold = (done) => {
    const verdict = rowVerdict(slug, row, judged, seen, done);
    keep(rowRecord(browser, slug, row, shown, stateText(seen), verdict), verdict);
  };
  hold(false);
  for (const name of OBSERVED) {
    seen[name] = await observe[name](row);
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

/** How long each row is listened to: a screen's opening takes longer. */
export const listenMs = (row) => (row === 'opened' ? 6000 : 3000);

/**
 * The walk of one example: for each of its rows, `prepare(row)` (which puts
 * the page where the row starts and returns the row's action), then the
 * phrase VoiceOver last said, which is the row's baseline and also finishes
 * the row before (finishRow), then the row (walkRow); after the last row
 * one more read finishes it. Returns [row, verdict] pairs. Every call the
 * walk awaits is one of the functions passed in, so that
 * tool/test_voiceover_web_i14.py can fail each in turn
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
 * Each reading of the page after a row (OBSERVED), for Playwright's `page`:
 * `observe[name](row)`. Each is one `evaluate`, one browser call, so that no
 * reading has an answer that a second call could lose.
 */
export const observeOf = (page, slug) => ({
  focus: () => page.evaluate((prefix) => {
    const e = document.activeElement;
    if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
    const id = e.closest('[flt-semantics-identifier]')?.getAttribute('flt-semantics-identifier');
    if (id?.startsWith(prefix)) return id.slice(prefix.length);
    return (e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 30) || e.tagName;
  }, `i14-${slug}-`),
  inView: (row) => (inScroller(slug, row) ? page.evaluate((id) => {
    const found = document.querySelectorAll(`[flt-semantics-identifier="${id}"]`);
    if (found.length !== 1) return `(${found.length} elements)`;
    let view = found[0].parentElement;
    while (view && !/scroll|hidden/.test(getComputedStyle(view).overflow)) view = view.parentElement;
    if (!view) return '(no scroll view)';
    const a = found[0].getBoundingClientRect();
    const b = view.getBoundingClientRect();
    const high = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    // At least a line of it, or for a card a fifth of it.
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
  `I14VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

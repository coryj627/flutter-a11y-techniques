// What VoiceOver on macOS must say at each stop of C27's web walks, what the
// page must show after it, the walk itself, and the log records the spec
// prints. Used by c27_charts_vo.spec.js, which passes in every call the walk
// awaits (VoiceOver, the page, the clock), so that
// tool/test_voiceover_web_c27.py runs this same walk with stand-ins and
// fails each await in turn. No VoiceOver here, so it can be read on its own.
//
// A walk starts on the Back button and makes one VO-Right for each row, so
// each row is one stop, in the order of the screen: a stop too many, one
// missing or one out of place makes the row where it happens wrong. That is
// how bad-nothing-exposed's defect is heard: the row after the summary is
// the text under the chart. Every row is judged by whole utterances: the
// new phrases VoiceOver was given after the row's move must be exactly the
// row's one phrase. No row may be silent, so there is no liveness capture.
//
// Wrong is final. Each row's verdict so far (judgeSoFar) is held on every
// new phrase, before anything else is awaited, and the row's whole verdict
// as soon as its capture ends, so that a wrong phrase is printed, and fails
// the run, even when a later read of the page or a later row throws and a
// retry then passes (as in F05, whose walk this follows).
//
// The page is judged with the speech: after each row the spec reads the
// chart's title, which says the year that is drawn (OBSERVED). So a row of
// a walk after the button says "Q1, 20 orders" while the page shows 2024.

const QUARTERS = ['q1', 'q2', 'q3', 'q4'];
const POINTS_2025 = ['Q1, 20 orders, below target', 'Q2, 35 orders, below target', 'Q3, 50 orders', 'Q4, 80 orders'];
const POINTS_2024 = ['Q1, 45 orders', 'Q2, 15 orders, below target', 'Q3, 60 orders', 'Q4, 30 orders, below target'];
const LEGEND = 'The dashed line is the target. Red, hatched bars are below it.';
const BUTTON = 'Show the other year button';

const points = (texts) => Object.fromEntries(QUARTERS.map((q, i) => [q, texts[i]]));
/** The screen above the example: its title, what it is, its defect, and the "Example" heading. */
const above = (good, title, defect) => ({
  title: `heading level 1 ${title}`,
  about: `${good ? 'Good' : 'Bad'} example for Charts. Widgets layer.`,
  ...(defect ? { defect: `Defect: ${defect}` } : {}),
  example: 'heading level 2 Example',
});
const top = (year, best) => ({ chart: `Orders in ${year}`, summary: `${best} had the most orders.` });
const GOOD = above(true, 'Bar chart with a node for each bar');
const STALE = above(false, 'Data points left at the old numbers',
  "After the button shows the other year, the bars change and a screen reader still reads the first year's numbers.");

/**
 * walk -> row -> the one phrase that is right there, in Chromium and in
 * WebKit, VoiceOver's hints taken out (speech). A walk
 * ending `-after` starts once the button has been clicked and the chart's
 * title says 2024. bad-colour-only is not walked: its points say what
 * good-series-shapes's do, and its defect is for the eye.
 */
export const EXPECTED = {
  'good-data-points': { ...GOOD, ...top(2025, 'Q4'), ...points(POINTS_2025), legend: LEGEND, switch: BUTTON },
  'good-data-points-after': { ...GOOD, ...top(2024, 'Q3'), ...points(POINTS_2024), legend: LEGEND, switch: BUTTON },
  'good-series-shapes': {
    ...above(true, 'Two lines told apart by shape'),
    chart: 'Orders, this year and last year',
    ...points([
      'Q1, this year 20, last year 45 orders', 'Q2, this year 35, last year 15 orders',
      'Q3, this year 50, last year 60 orders', 'Q4, this year 80, last year 30 orders',
    ]),
    'this-year': 'This year',
    'last-year': 'Last year',
  },
  // The defect: nothing between the texts above and under the chart.
  'bad-nothing-exposed': {
    ...above(false, 'Drawn chart with no data points exposed',
      'A screen reader goes from the text above the chart to the text under it: no quarter and no number is read.'),
    ...top(2025, 'Q4'),
    legend: LEGEND,
  },
  // The defect: no quarter.
  'bad-bare-values': {
    ...above(false, 'Data points with no names',
      'A screen reader reads four numbers of orders and never which quarter each one is for.'),
    ...top(2025, 'Q4'),
    ...points(['20 orders, below target', '35 orders, below target', '50 orders', '80 orders']),
    legend: LEGEND,
  },
  // The defect: red bars are below the target, and no point says it is one.
  'bad-colour-in-alternative': {
    ...above(false, 'Words that say a colour and not what it means',
      'A screen reader says that red bars are below the target, and never which quarters those are.'),
    ...top(2025, 'Q4'),
    ...points(['Q1, 20 orders', 'Q2, 35 orders', 'Q3, 50 orders', 'Q4, 80 orders']),
    legend: LEGEND,
  },
  // The defect: 2024's title and bars, 2025's points.
  'bad-stale-points-after': { ...STALE, ...top(2024, 'Q3'), ...points(POINTS_2025), legend: LEGEND, switch: BUTTON },
};

export const ALL = Object.keys(EXPECTED);

/** The example a walk is of. */
export const slugOfWalk = (walk) => walk.replace(/-after$/, '');

/** Whether the example's button is clicked before the walk. */
export const isAfter = (walk) => walk.endsWith('-after');

/** The lists of phrases that are right at `row` of `walk`, or undefined. */
export const listsOf = (walk, row) => {
  const phrase = Object.hasOwn(EXPECTED, walk) && Object.hasOwn(EXPECTED[walk], row) ? EXPECTED[walk][row] : undefined;
  return phrase === undefined ? undefined : [[phrase]];
};

/** The page's readings after each row, in order: the title of the chart. */
export const OBSERVED = ['chart'];

/** What each reading must be at every row of `walk`. */
export const stateOf = (walk) => ({ chart: EXPECTED[walk]?.chart });

/** The rows walked for `walk`, in order. */
export const rowsOf = (walk) => Object.keys(EXPECTED[walk]);

// From here to isHint: copied whole from web_tests/vo/f05_vo_walks.js
// (from C14's); keep them the same.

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

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const isPrefix = (a, b) => a.length <= b.length && a.every((x, i) => x === b[i]);
const wrong = (reason) => ({ verdict: 'wrong', reason });
const shownLists = (lists) => lists.map((l) => JSON.stringify(l)).join(' or ');

/**
 * What is already final in the phrases of a capture at `row` of `walk`,
 * however it goes on: wrong, with its reason, or null. A phrase with a
 * notification read together with page speech (mixedNotification) cannot
 * be judged, so it is set aside; the clean page speech is wrong if a phrase
 * of it is in none of the row's lists, or if the clean page speech before
 * the first such phrase is the start of none of them. Either stays true as
 * phrases are added, so a wrong verdict never turns into anything else.
 */
function finalWrong(walk, row, phrases) {
  const lists = listsOf(walk, row);
  if (!lists) return wrong(`no expected speech for ${walk} ${row}`);
  const firstMixed = phrases.findIndex((p) => mixedNotification([p]) !== null);
  const clean = pageSpeech(row, phrases.filter((p) => mixedNotification([p]) === null));
  const stray = clean.find((p) => !lists.some((l) => l.includes(p)));
  if (stray !== undefined) return wrong(`"${stray}" is in none of ${shownLists(lists)}`);
  const before = pageSpeech(row, firstMixed === -1 ? phrases : phrases.slice(0, firstMixed));
  if (!lists.some((l) => isPrefix(before, l))) return wrong(`expected ${shownLists(lists)}`);
  return null;
}

/**
 * The verdict on a capture at `row` of `walk` that has not ended, for the
 * record held on every new phrase: wrong where finalWrong says so, and
 * otherwise incomplete, since speech still missing is judged only when the
 * capture ends (judge).
 */
export function judgeSoFar(walk, row, phrases) {
  return finalWrong(walk, row, phrases)
    ?? { verdict: 'incomplete', reason: `the capture did not end: ${shownOf(phrases)}` };
}

/**
 * The judgement of what was heard at `row` of `walk`, once the capture has
 * ended: wrong where finalWrong says so; incomplete-notification where a
 * notification was read together with page speech, to be recorded again;
 * right when the page's speech is exactly the row's; wrong otherwise
 * (speech missing, or nothing heard). Hints alone are incomplete.
 */
export function judge(walk, row, heard) {
  const final = finalWrong(walk, row, heard);
  if (final) return final;
  const mixed = mixedNotification(heard);
  if (mixed) return { verdict: 'incomplete-notification', reason: `a notification was read together with page speech, record again: "${mixed}"` };
  // A hint is VoiceOver's help for a stop, and a notification can cover one, so something was said and missed:
  // never right, and no evidence of a wrong either.
  if (heard.length > 0 && pageSpeech(row, heard).length === 0) return { verdict: 'incomplete', reason: 'only a hint was heard: record again' };
  const lists = listsOf(walk, row);
  if (lists.some((l) => same(l, pageSpeech(row, heard)))) return { verdict: 'right', reason: 'as expected' };
  return wrong(heard.length === 0 ? `nothing was heard; expected ${shownLists(lists)}` : `expected ${shownLists(lists)}`);
}

/**
 * The page's readings so far at a row of `walk` (`seen`, name -> value),
 * judged: wrong at the first reading that is not the one stateOf gives, or
 * that it does not give at all; otherwise null. A wrong reading stays wrong
 * whatever is read after it.
 */
export function judgeState(walk, seen) {
  const expected = stateOf(walk);
  for (const [name, value] of Object.entries(seen)) {
    if (expected[name] === undefined) return wrong(`no expected ${name} for ${walk}, read ${JSON.stringify(value)}`);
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
export function rowVerdict(walk, judged, seen, done) {
  if (judged.verdict === 'wrong') return judged;
  const state = judgeState(walk, seen);
  if (state) return state;
  if (done || judged.verdict === 'incomplete-notification') return judged;
  return { verdict: 'incomplete', reason: `the row did not end: speech ${judged.verdict}, ${Object.keys(seen).length} of ${OBSERVED.length} readings done` };
}

/** The readings for a record: `chart: Orders in 2025`. */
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
 * The phrases Guidepup logged for a move, from `logged`, its log entry.
 * With the "initial" capture @guidepup/playwright starts VoiceOver with,
 * Guidepup reads VoiceOver's last phrase once, 50 ms after the move, and
 * stops: the entry is that one read, or empty when it was the phrase
 * Guidepup logged before (tool/test_voiceover_web_f05.py,
 * GuidepupLogsOneRead). It is split only where one of VoiceOver's own help
 * sentences begins, so that a full stop before the help is not left on the
 * page's speech; the examples' own texts have full stops inside them, and
 * are never split. An entry with a notification's sender or hint in it is
 * kept whole, so that the notification rules come first. An entry that is
 * exactly the phrase from before the move is stale (staleEntry) and not one
 * of these; one that only starts with it is one utterance that repeats its
 * words, and is judged whole.
 */
export function loggedPhrases(logged, before) {
  const entry = tidy(logged ?? '');
  if (!entry || staleEntry(entry, before)) return [];
  if (/\bClaude, |To open the notifications menu/.test(entry)) return [entry];
  return entry.split(HELP_START).map(tidy).filter((p) => p !== '');
}

/** How a stale entry (staleEntry) is shown in its row's record. */
export const AS_BEFORE = '[as before] ';

/**
 * Whether Guidepup's log entry for a move is exactly the phrase from before
 * it, `before`. Guidepup logs that when VoiceOver has not spoken yet at its
 * read, and also when VoiceOver said the same words again for the move: the
 * two cannot be told apart, so the entry is never dropped (I07's rule). It
 * is shown in the record (AS_BEFORE), and page speech in it keeps the row from
 * being right (staleVerdict).
 */
export const staleEntry = (logged, before) => {
  const entry = tidy(logged ?? '');
  return entry !== '' && Boolean(before) && entry === tidy(before);
};

/**
 * A row's judgement once a stale entry is counted: a wrong or spoiled one
 * stays as it is; a right one is incomplete when the entry holds page
 * speech, as VoiceOver may have said it for this move as well, and is to be
 * recorded again. VoiceOver's help alone changes nothing.
 */
export function staleVerdict(judged, stale) {
  if (judged.verdict !== 'right' || stale === '' || helpOnly('q1', stale) || isNotification(stale)) return judged;
  return { verdict: 'incomplete', reason: `"${stale}" was logged for the move, which may be from before it or said again: record again` };
}

/**
 * Where one of VoiceOver's help sentences begins after a full stop, with
 * the full stop when it ends VoiceOver's reading of a control. A text that
 * ends in a full stop of its own keeps it (pageSpeech).
 */
const HELP_START = /(?<=\.)\s+(?=You are currently (?:on|in) |To [^.,]+, press Control-Option|Press Control-Option-Command-Slash )/;

/**
 * VoiceOver's hint on a plain text, "You are currently on a selectable
 * text, inside of web content.", whose two-word role the copied helpers do
 * not take out. F04's, F11's, F17's and F18's committed recordings heard it
 * on their texts. Taken out only on the rows whose stop is a text (the
 * headings and the button are not); on any other row it stays in the
 * phrase, which is then wrong. It never stands in for the row's own text.
 */
const TEXT_HINT = /You are currently on (?:a|an) selectable text(?:, \d+ of \d+)?(?:, inside of (?:web content|web area))?\.?/g;

/**
 * Two more forms of VoiceOver's help, which F18's recordings heard and the
 * copied helpers do not take out: where the cursor is with its place in a
 * set ("You are currently on a button, 3 of 5."), and the sentence on the
 * more content menu. No C27 recording has heard either on its stops.
 */
const MORE_HINTS = [
  /You are currently on (?:a|an) (?:heading level \d|button), \d+ of \d+(?:, inside of (?:web content|web area))?\.?/g,
  /\bPress Control-Option-Command-Slash to bring up the more content menu\.?/g,
];
export const isTextRow = (row) => !['title', 'example', 'switch'].includes(row);

/**
 * The page's speech in `phrases` at `row`, every hint allowed there taken
 * out. Where a hint was read in the same phrase, or was split from it, the
 * full stop that joined the two is not the page's: it is taken off a phrase
 * that is not one of the texts the examples have, when it is one without it.
 */
export function pageSpeech(row, phrases) {
  // The mixed-notification rule comes first in every judge, so a phrase
  // here holds a whole notification or none.
  const hints = isTextRow(row) ? [...MORE_HINTS, TEXT_HINT] : MORE_HINTS;
  const own = phrases.map((p) => (isNotification(p) ? p : hints.reduce((q, hint) => q.replace(hint, ' '), p)));
  return heardOf(own).map((p) => (!TEXTS.has(p) && p.endsWith('.') && TEXTS.has(p.slice(0, -1)) ? p.slice(0, -1) : p));
}

/** Every phrase of every walk. */
const TEXTS = new Set(Object.values(EXPECTED).flatMap((rows) => Object.values(rows)));

/** Whether `phrase` is VoiceOver's help and nothing else at `row`: no page speech, no notification. */
const helpOnly = (row, phrase) => !isNotification(phrase) && pageSpeech(row, [phrase]).length === 0;

/**
 * The forms VoiceOver's last phrase can take when the polling starts after
 * an action whose log entry was `entry`, split into `logged`
 * (loggedPhrases), so that a first read equal to one is the same utterance
 * and not new: the whole entry, which is one read of VoiceOver's last
 * phrase (loggedPhrases); or, where the entry ends in help, a run of its
 * last pieces that are all help and nothing else, joined again with a space
 * (the help left after VoiceOver dropped what came before it, which may
 * pass unseen; only help is discounted). A piece of page speech is never
 * offered on its own, nor page pieces joined other than as the whole
 * entry: neither is an utterance that was logged, and a first read that
 * holds one is new speech. Empty with nothing logged.
 */
export function logTails(row, logged, entry) {
  if (logged.length === 0) return [];
  const out = [tidy(entry)];
  for (let k = 1; k <= logged.length; k++) {
    const run = logged.slice(logged.length - k);
    if (!run.every((p) => helpOnly(row, p))) break;
    const joined = run.join(' ');
    if (!out.includes(joined)) out.push(joined);
  }
  return out;
}

/** How a phrase heard after a row's capture ended is shown in its record. */
export const LATE = '[late] ';

/**
 * The fault in `late`, phrases heard after the capture of a row ended and
 * before the next row's action (or the walk's end), or null: anything but
 * VoiceOver's hints allowed at `row` is page speech that came after the row's window, and
 * wrong; a notification read together with page speech is wrong too, as it
 * cannot be told apart (mixedNotification).
 */
export function lateFault(row, late) {
  const mixed = mixedNotification(late);
  if (mixed) return wrong(`then, late, a notification with page speech: "${mixed}"`);
  const stray = pageSpeech(row, late)[0];
  return stray === undefined ? null : wrong(`then, late, "${stray}"`);
}

/**
 * One row of a walk: `action`, then at once Guidepup's log of it
 * (`readLogged`), whose phrases (loggedPhrases) are judged so far and held
 * before anything else is awaited (an entry that is the phrase from before
 * the action is stale, and counted by staleVerdict), so that a wrong phrase
 * VoiceOver said while the action was awaited is held even if the polling then throws;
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
  browser, walk, row, log, readPhrase, readLogged, wait, action, ms, before, observe, now = Date.now,
}) {
  let logged = [];
  let entry = '';
  let stale = '';
  // A wrong record, once held, is the row's for good (Wrong is final): no
  // later hold or print replaces it.
  let wrongRecord = null;
  const keep = (record, verdict) => {
    if (verdict.verdict === 'wrong' && wrongRecord === null) wrongRecord = record;
    log.hold(row, wrongRecord ?? record);
  };
  const withStale = (phrases) => [...(stale === '' ? [] : [AS_BEFORE + stale]), ...shownLogged(logged, phrases)];
  const held = (phrases) => {
    const verdict = judgeSoFar(walk, row, phrases);
    keep(rowRecord(browser, walk, row, withStale(phrases), '', verdict), verdict);
  };
  const { phrases: polled, last } = await capture({
    readPhrase,
    wait,
    action: async () => {
      await action();
      entry = tidy((await readLogged()) ?? '');
      logged = loggedPhrases(entry, before);
      if (staleEntry(entry, before)) stale = entry;
      if (logged.length || stale) held(logged);
    },
    tails: () => logTails(row, logged, entry),
    ms,
    before,
    now,
    onPhrase: (sofar) => held([...logged, ...sofar]),
  });
  const heard = [...logged, ...polled];
  const judged = staleVerdict(judge(walk, row, heard), stale);
  const seen = {};
  const shown = withStale(heard);
  const hold = (done) => {
    const verdict = rowVerdict(walk, judged, seen, done);
    keep(rowRecord(browser, walk, row, shown, stateText(seen), verdict), verdict);
  };
  hold(false);
  for (const name of OBSERVED) {
    seen[name] = await observe[name]();
    hold(false);
  }
  hold(true);
  return { browser, walk, row, heard: shown, judged, seen, last, wrongRecord: () => wrongRecord };
}

/**
 * Finishes a row walked by walkRow with `read`, the first phrase read after
 * its readings: if it differs from the row's last phrase it came after the
 * row's window and is kept, marked late (LATE); page speech there is wrong
 * (lateFault). Prints the row's record, which forgets the held one, and
 * returns its verdict. Synchronous: called before anything else is awaited.
 */
export function finishRow(log, done, read) {
  const { browser, walk, row, heard, judged, seen, last, wrongRecord } = done;
  const late = read && read !== last ? [read] : [];
  const verdict = rowVerdict(walk, judged, seen, true);
  const final = verdict.verdict === 'wrong' ? verdict : (lateFault(row, late) ?? verdict);
  // A wrong record held during the row is printed whatever came after it.
  const kept = wrongRecord?.() ?? null;
  if (kept !== null && final.verdict !== 'wrong') {
    log.print(kept, row);
    return { verdict: 'wrong', reason: 'held wrong during the row' };
  }
  log.print(rowRecord(browser, walk, row, [...heard, ...late.map((p) => LATE + p)], stateText(seen), final), row);
  return final;
}

/** How long each row is listened to. */
export const LISTEN_MS = 3000;

/**
 * One walk: `start()` once, which puts VoiceOver on the Back button (the
 * spec's); then, for each row, the phrase VoiceOver last said, which is the
 * row's baseline and also finishes the row before (finishRow), and the row
 * (walkRow), whose action is `next`, one VO-Right; after the last row one
 * more read finishes it. Returns [row, verdict] pairs. Every call the walk
 * awaits is one of the functions passed in, so that
 * tool/test_voiceover_web_c27.py can fail each in turn
 * (EveryAwaitOfTheWalkFails).
 */
export async function walkAll({ browser, walk, log, start, next, readPhrase, readLogged, wait, observe, now = Date.now }) {
  const verdicts = [];
  let previous = null;
  await start();
  for (const row of rowsOf(walk)) {
    const before = tidy(await readPhrase());
    if (previous) verdicts.push([previous.row, finishRow(log, previous, before)]);
    previous = await walkRow({ browser, walk, row, log, readPhrase, readLogged, wait, action: next, ms: LISTEN_MS, before, observe, now });
  }
  if (previous) verdicts.push([previous.row, finishRow(log, previous, tidy(await readPhrase()))]);
  return verdicts;
}

/**
 * Each reading of the page after a row (OBSERVED), for Playwright's `page`:
 * one `evaluate`, one browser call.
 */
export const observeOf = (page, walk) => ({
  chart: () => page.evaluate((id) => {
    const found = document.querySelectorAll(`[flt-semantics-identifier="${id}"]`);
    if (found.length !== 1) return `(${found.length} titles)`;
    return found[0].textContent.replace(/\s+/g, ' ').trim();
  }, `c27-${slugOfWalk(walk)}-title`),
});

/**
 * One row's record: `C27VO <browser> <walk>-<row> [verdict <status>] |
 * <heard> [<state>] (<verdict>: <reason>)`. The status is a field before
 * the separator, which tool/voiceover_web.py reads; the speech after it
 * cannot change how the row is classed.
 */
export const rowRecord = (browser, walk, row, heard, state, judged) =>
  `C27VO ${browser} ${walk}-${row} [verdict ${judged.verdict}] | ${shownOf(heard)}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;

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
export const abortedRecord = (browser, walk, error) =>
  `C27VO ${browser} ${walk} [aborted] | ${abortReason(error)}`;

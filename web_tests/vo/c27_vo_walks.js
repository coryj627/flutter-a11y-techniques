// What VoiceOver on macOS must say at each stop of C27's web walks, what the
// page must show after it, the walk itself, and the log records the spec
// prints. Used by c27_charts_vo.spec.js, which passes in every call the walk
// awaits (VoiceOver, the page, the clock), so that
// tool/test_voiceover_web_c27.py runs this same walk with stand-ins that are
// slow or fail at each await. No VoiceOver here, so it can be read on its own.
//
// A walk starts on the Back button and makes one VO-Right for each row, so
// each row is one stop, in the order of the screen: a stop too many before
// the last row, one missing or one out of place makes the row where it
// happens wrong. The walk ends on the last row and does not move past it.
// That is how bad-nothing-exposed's defect is heard: the row after the
// summary is the text under the chart. Every row is judged by whole
// utterances: what VoiceOver says from the row's move until 3 seconds after
// it must be exactly the row's one phrase. No row may be silent, so there is
// no liveness capture.
//
// listener.js hears VoiceOver from the start to the end of the walk, beside
// whatever the walk awaits. What it hears after a row has closed, while the
// page is read or before the next move, is that row's still, and late.
//
// Wrong is final. A row is judged and held anew at everything observed of it,
// before anything else is awaited (rowOfWalk): each phrase, late or not, its
// close, and each reading of the page. So a wrong phrase is printed, and
// fails the run, even when a later read of the page or a later row fails and
// a retry then passes (as in F05). A row whose move failed never closes: it
// is wrong if what was heard already is, and otherwise incomplete.
//
// The page is judged with the speech: after each row the spec reads the
// chart's title, which says the year that is drawn (OBSERVED). So a row of
// a walk after the button says "Q1, 20 orders" while the page shows 2024.

import { withListener } from './listener.js';

const QUARTERS = ['q1', 'q2', 'q3', 'q4'];
const POINTS_2025 = ['Q1, 20 orders, below target', 'Q2, 35 orders, below target', 'Q3, 50 orders', 'Q4, 80 orders'];
const POINTS_2024 = ['Q1, 45 orders', 'Q2, 15 orders, below target', 'Q3, 60 orders', 'Q4, 30 orders, below target'];
const LEGEND = 'The dashed line is the target, 40 orders. Red, hatched bars are below it.';
// Without the target's number, in bad-colour-in-alternative alone.
const LEGEND_WITHOUT_NUMBER = 'The dashed line is the target. Red, hatched bars are below it.';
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
      "A screen reader goes from the text above the chart to the text under it: no quarter's number of orders is read. " +
      'The chart has no data points, and the numbers and quarters round it are hidden from the screen reader, as they are in the good chart.'),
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
      'A screen reader says that red bars are below the target, and never which quarters those are ' +
      'or how many orders the target is.'),
    ...top(2025, 'Q4'),
    ...points(['Q1, 20 orders', 'Q2, 35 orders', 'Q3, 50 orders', 'Q4, 80 orders']),
    legend: LEGEND_WITHOUT_NUMBER,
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

// From here to isHint: copied from web_tests/vo/f05_vo_walks.js (from C14's).
// One difference: a hint may give two key commands (HINT_SENTENCES).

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
  // command with no full stop is kept (Codex, review round 5 of C09). A
  // list's hint has two: "press Control-Option-Right Arrow or
  // Control-Option-Left Arrow" (S08's recording).
  /\bTo [^.,]+, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?(?: or Control-Option(?:-[A-Za-z]+)+(?: Arrow)?)?\.?/g,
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
/** Whether every phrase of `a` is in `b`, in the same order, with any of `b` left out. */
const isInOrder = (a, b) => {
  let at = 0;
  return a.every((x) => {
    at = b.indexOf(x, at) + 1;
    return at > 0;
  });
};
const ONLY_A_HINT = { verdict: 'incomplete', reason: 'only a hint was heard: record again' };
const wrong = (reason) => ({ verdict: 'wrong', reason });
const shownLists = (lists) => lists.map((l) => JSON.stringify(l)).join(' or ');

/**
 * What is already final in the phrases of a capture at `row` of `walk`,
 * however it goes on: wrong, with its reason, or null. A phrase with a
 * notification read together with page speech (mixedNotification) cannot
 * be judged, so it is set aside, and may stand for one phrase or more that
 * are missing. The clean page speech of the whole capture is wrong if a
 * phrase of it is in none of the row's lists, or if for none of them it is
 * all in the list, in order, the part before the first such phrase with
 * nothing left out: so a phrase said twice, or out of order, is wrong after
 * a notification too. Each stays true as phrases are added, so a wrong
 * verdict never turns into anything else.
 */
function finalWrong(walk, row, phrases) {
  const lists = listsOf(walk, row);
  if (!lists) return wrong(`no expected speech for ${walk} ${row}`);
  const firstMixed = phrases.findIndex((p) => mixedNotification([p]) !== null);
  const clean = pageSpeech(row, phrases.filter((p) => mixedNotification([p]) === null));
  const stray = clean.find((p) => !lists.some((l) => l.includes(p)));
  if (stray !== undefined) return wrong(`"${stray}" is in none of ${shownLists(lists)}`);
  const before = pageSpeech(row, firstMixed === -1 ? phrases : phrases.slice(0, firstMixed));
  if (!lists.some((l) => isPrefix(before, l) && isInOrder(clean, l))) return wrong(`expected ${shownLists(lists)}`);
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
  if (heard.length > 0 && pageSpeech(row, heard).length === 0) return ONLY_A_HINT;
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

/**
 * Given to every VoiceOver command: Guidepup then returns once the key is
 * sent, and reads nothing itself. listener.js does the reading.
 */
export const SENT = { capture: false };

const shownOf = (phrases) => phrases.join(' / ') || '(nothing new)';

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

/**
 * VoiceOver's help that names another role than a text's, or a group. A
 * phrase can leave a role out that its help says (F17's recording: "Bold /
 * You are currently on a button."), and no text of these examples has one.
 */
const OTHER_HELP = /You are currently (?:on|in) (?:a|an) (?!selectable text)/;
export const isTextRow = (row) => !['title', 'example', 'switch'].includes(row);

/**
 * The page's speech in `phrases` at `row`, every hint allowed there taken
 * out. On a text a phrase with help that names another role is kept whole,
 * and is then wrong; it is looked for in the phrase as it was heard, since
 * MORE_HINTS take such a sentence out. Where a hint was read in the same
 * phrase, the full stop that joined the two is not the page's: it is taken
 * off a phrase that is not one of the texts the examples have, when it is
 * one without it.
 */
export function pageSpeech(row, phrases) {
  // The mixed-notification rule comes first in every judge, so a phrase
  // here holds a whole notification or none.
  const hints = isTextRow(row) ? [...MORE_HINTS, TEXT_HINT] : MORE_HINTS;
  const own = phrases.map((p) => (isNotification(p) ? p : hints.reduce((q, hint) => q.replace(hint, ' '), p)));
  const other = (p) => isTextRow(row) && !isNotification(p) && OTHER_HELP.test(p);
  const kept = own.map((p, i) => (other(phrases[i]) ? phrases[i] : speech(p))).filter((p) => p !== '');
  return kept.map((p) => (!TEXTS.has(p) && p.endsWith('.') && TEXTS.has(p.slice(0, -1)) ? p.slice(0, -1) : p));
}

/** Every phrase of every walk. */
const TEXTS = new Set(Object.values(EXPECTED).flatMap((rows) => Object.values(rows)));

/**
 * Whether `phrase` is VoiceOver's help and nothing else at `row`: no page
 * speech, and no notification, nor the end of one, which looks like help and
 * is mixedNotification's to judge.
 */
const helpOnly = (row, phrase) => !isNotification(phrase) && mixedNotification([phrase]) === null
  && pageSpeech(row, [phrase]).length === 0;

/** How a phrase heard after a row closed is shown in its record. */
export const LATE = '[late] ';

/**
 * The fault in `late`, phrases heard after the capture of a row ended and
 * before the next row's action (or the walk's end), or null: anything but
 * VoiceOver's hints allowed at `row` is page speech that came after the
 * row's window, and wrong; a notification read together with page speech
 * cannot be told apart (mixedNotification), so it spoils the row, to be
 * recorded again, as the same phrase does during the capture. It never
 * takes back a wrong verdict (rowOfWalk).
 */
export function lateFault(row, late) {
  const stray = pageSpeech(row, late.filter((p) => mixedNotification([p]) === null))[0];
  if (stray !== undefined) return wrong(`then, late, "${stray}"`);
  const mixed = mixedNotification(late);
  return mixed === null ? null
    : { verdict: 'incomplete-notification', reason: `then, late, a notification was read together with page speech, record again: "${mixed}"` };
}

/**
 * `phrases`, heard on a move from the row `from` to `row`, without the help
 * for `from` that they begin with. VoiceOver gives its help for a text
 * about three seconds after it has read it, which is when the next move is
 * made, so the first thing heard on a heading or on the button can be the
 * help of the text before. It is not `row`'s speech, for it or against it.
 * Only at the start, and only what is help and nothing else at `from`: the
 * same sentence after the row's own phrase, or late, is about this stop,
 * and is judged. The first row follows the Back button, no row (`from`
 * null), and has nothing left out.
 */
function withoutHelpBefore(from, phrases) {
  if (from === null) return phrases;
  const start = phrases.findIndex((p) => !helpOnly(from, p));
  return start === -1 ? [] : phrases.slice(start);
}

/**
 * What is observed of one row of a walk, judged and held (`log.hold`) at each
 * observation: `hear`, a phrase from the listener; `close`, once the row has
 * been listened to; `read`, a reading of the page, the last of them with
 * `done`; and `print`, once nothing more can be heard of it, which prints the
 * record in place of the held one and returns the verdict. Every one is
 * synchronous. The help of the row before (`from`) that comes first is shown
 * and not judged (withoutHelpBefore).
 *
 * Until `close`, which never comes if the move failed, the row is judged only
 * for what is already wrong (judgeSoFar), late speech included: a failed
 * command may still have been sent. After it, late speech can make the row
 * worse and never better (lateFault).
 */
export function rowOfWalk({ browser, walk, row, from, log }) {
  const heard = [];
  const late = [];
  const seen = {};
  let judged = null; // the speech, once the row has closed
  let done = false;
  let last = null; // { record, verdict }
  const verdictNow = () => {
    if (judged === null) return judgeSoFar(walk, row, withoutHelpBefore(from, [...heard, ...late]));
    const verdict = rowVerdict(walk, judged, seen, done);
    return verdict.verdict === 'wrong' ? verdict : (lateFault(row, late) ?? verdict);
  };
  const hold = () => {
    const verdict = verdictNow();
    // Once wrong, a row is never held as anything else.
    if (last?.verdict.verdict !== 'wrong' || verdict.verdict === 'wrong') {
      last = { verdict, record: rowRecord(browser, walk, row, [...heard, ...late.map((p) => LATE + p)], stateText(seen), verdict) };
    }
    log.hold(row, last.record);
  };
  hold();
  return {
    hear(phrase, isLate) {
      (isLate ? late : heard).push(phrase);
      hold();
    },
    close() {
      const own = withoutHelpBefore(from, heard);
      // Nothing but that help: something was said, and nothing of this stop.
      judged = heard.length > 0 && own.length === 0 ? ONLY_A_HINT : judge(walk, row, own);
      hold();
    },
    read(name, value) {
      seen[name] = value;
      done = OBSERVED.every((n) => Object.hasOwn(seen, n));
      hold();
    },
    print() {
      log.print(last.record, row);
      return last.verdict;
    },
  };
}

/** How long each row is listened to, from the end of its move. */
export const LISTEN_MS = 3000;

/**
 * One walk, with VoiceOver listened to throughout (listener.js): `start()`,
 * which puts it on the Back button, whose speech is no row's, and a wait for
 * quiet; then, for each row, `next`, one VO-Right, LISTEN_MS, and the page's
 * readings (`observe`, name -> read function, in the order of OBSERVED). A
 * row is printed when nothing more can be heard of it: within the next row's
 * action, before its command, or, for the last, once the listener has
 * stopped. Returns [row, verdict] pairs. A failure is thrown, and the rows
 * not printed are held as they stand. Every call the walk awaits is one of
 * the functions passed in, so that tool/test_voiceover_web_c27.py can slow
 * and fail each in turn.
 */
export async function walkAll({ browser, walk, log, start, next, readPhrase, wait, observe, now = Date.now }) {
  const verdicts = [];
  let settle = () => {};
  await withListener({ readPhrase, wait, now }, async (ear) => {
    await start();
    await ear.quiet(2000, 10000);
    let from = null;
    for (const row of rowsOf(walk)) {
      let observed = null;
      await ear.row((phrase, late) => { observed.hear(phrase, late); }, () => {
        settle();
        observed = rowOfWalk({ browser, walk, row, from, log });
        settle = () => { verdicts.push([row, observed.print()]); };
        return next();
      }, LISTEN_MS);
      observed.close();
      for (const name of OBSERVED) observed.read(name, await observe[name]());
      from = row;
    }
  });
  settle();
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

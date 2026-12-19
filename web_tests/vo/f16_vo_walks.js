// How web_tests/vo/f16_date_time_pickers_vo.spec.js judges what VoiceOver
// on macOS says in F16's pickers. Kept apart from the spec, with no
// VoiceOver and no browser, so that web_tests/f16_date_time_pickers.spec.js
// can test the judges on made-up phrases in CI.
//
// Every judge reads whole phrases: a phrase is compared whole with what is
// expected (trimmed, runs of white space made one), never searched for a
// word, so a name found inside another phrase cannot pass for it. Each
// phrase is judged alone, never the phrases joined. VoiceOver's own hints
// ("You are currently on ...", "To ... press Control-Option-...") are left
// out before judging: they are VoiceOver's, not the page's.
//
// Wrong is final (Codex, F16 round 2, as F13's walkRow). The spec runs every
// row through walkRow: the row's verdict so far (judgeSoFar) is held on every
// new phrase, before the next read, wait or move; its whole verdict as soon
// as its last capture ends, before the page is read; and each observation of
// the page after it (shown, closed, focus) is checked as it is read, a wrong
// one printed as the row's wrong record at once. So a wrong phrase or a wrong
// observation is printed, and fails the run, even when a later step throws
// and a retry then passes. tool/test_voiceover_web_f16.py tests that through
// tool/voiceover_web.py.

export const DATE_TITLE = 'Select departure date';
export const TIME_TITLE = 'Select departure time';

const tidy = (phrase) => String(phrase ?? '').replace(/\s+/g, ' ').trim();

/**
 * VoiceOver's own hints, which it reads after a pause on an element: where
 * the cursor is ("You are currently on a button, inside of web content.")
 * and how to act on it ("To click this button, press Control-Option-Space.").
 * Each is matched as a whole sentence, so that only the hint is taken out of
 * a phrase and page speech before or after it in the same phrase is still
 * judged. Copied from web_tests/vo/c14_vo_walks.js.
 */
const HINT_SENTENCES = [
  /You are currently (?:on|in) (?:a|an) (?:heading level \d|(?:radio|pop up|menu|toggle|disclosure triangle|tab) button|(?:secure )?text field|search (?:field|text field)|check ?box|combo box|list box|menu (?:item|bar)|tab group|web (?:area|content)|alert dialog|[a-z]+)(?:, inside of (?:a |an )?(?:web content|web area|dialog|alert dialog|group|[a-z]+))?\.?/g,
  /\bTo [^.,]+, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?\.?/g,
];

/**
 * Whether `phrase` holds a macOS notification: its hint ("To open the
 * notifications menu, press Control-Option-N") or the sender that notifies
 * while a recording runs ("Claude, "). From any app, alone or read together
 * with page speech, it cannot be told apart from the page's speech safely,
 * so such a phrase is never judged as the page's: the capture is spoiled,
 * incomplete-notification, to be recorded again (as C14's
 * mixedNotification, widened to every sender).
 */
export const holdsNotification = (phrase) => /To open the notifications menu|\bClaude, /.test(phrase);

/** The page's speech in `phrase`: VoiceOver's hint sentences taken out, tidied ('' for a hint alone). */
export function speech(phrase) {
  let out = tidy(phrase);
  for (const re of HINT_SENTENCES) out = out.replace(re, ' ');
  return tidy(out);
}

/** Whether `phrase` is nothing but VoiceOver's hints. */
export const isHint = (phrase) => speech(phrase) === '';

/**
 * The page's speech in `phrases`, in order: hint sentences taken out,
 * phrases left empty dropped, and every phrase holding a notification
 * dropped (spoiled tells whether there was one).
 */
export const pagePhrases = (phrases) => phrases.filter((p) => !holdsNotification(tidy(p))).map(speech).filter((p) => p !== '');

/** The page's speech in `phrases` before the first phrase holding a notification. */
const pageBeforeNotification = (phrases) => {
  const at = phrases.findIndex((p) => holdsNotification(tidy(p)));
  return pagePhrases(at === -1 ? phrases : phrases.slice(0, at));
};

/** Whether a phrase of `phrases` holds a notification. */
export const spoiled = (phrases) => phrases.some((p) => holdsNotification(tidy(p)));

/**
 * The texts of an example's screen, which VoiceOver must not read while a
 * picker is open: the app bar's Back button, the "Example" heading, the
 * screen's title line, and the button that opened the picker.
 */
const BEHIND = [/^Back\b/, /\bExample\b/, /\bFerry to Brier Island\b/, /\bDeparture (?:date|time): /];

/** Whether `phrase` reads the screen behind an open picker. */
export const readsBehind = (phrase) => BEHIND.some((re) => re.test(phrase));

/**
 * How `phrase` announces a dialog: null when it does not; `{ named: true,
 * name }` for "<name> dialog ...", the name being everything before
 * "dialog"; `{ named: false }` for a bare "dialog" or VoiceOver's summary
 * of a dialog with no name, "<first item> and <n> more items dialog" (C08).
 */
export function dialogForm(phrase) {
  if (isHint(phrase)) return null;
  const m = phrase.match(/\b(?:web )?dialog\b/i);
  if (!m) return null;
  const before = phrase.slice(0, m.index).replace(/^[\s,.]+|[\s,.]+$/g, '');
  if (before === '' || /\band \d+ more items?$/i.test(before)) return { named: false };
  return { named: true, name: before };
}

/**
 * The first control read on an example screen, `phrase`, with and without
 * VoiceOver's "group" after it. Each such control is a child of the
 * screen's unnamed group (role="group", no label;
 * docs/evidence/probes/f16/web_opener_group.txt), and VoiceOver adds
 * "group" when its cursor comes into that group from outside it, which
 * some recordings did and others did not, row by row. Both are whole
 * utterances; nothing else is. Rows read inside a picker never take it.
 */
const enteringScreen = (phrase) => [phrase, `${phrase} group`];

/**
 * What each row must hear, measured in the recordings
 * (docs/evidence/F16/voiceover-web.md, and the spec's section 7), by kind:
 * `first`, for a row read where VoiceOver's cursor is put or comes, the
 * whole phrases one of which must be the first the page gives; `all`, for a
 * walk of moves, whole phrases each of which must be heard, in any order,
 * and `never`, text no phrase may hold; `opening`, for a picker opened with
 * VoiceOver's activation, the title a phrase must name the dialog by;
 * `unannounced`, for the time picker, whose opening VoiceOver is not told
 * of (FL-676). What the page must show after the speech (shown, closed,
 * focus) is checked by the spec, through walkRow's `checks`.
 */
export const EXPECT = {
  // VoiceOver reads a name and its role with no comma between them.
  'good-date-open': { first: enteringScreen('Departure date: Friday, January 15, 2027 button') },
  // VoiceOver's activation of the button: the dialog named by its title,
  // nothing of the screen behind; the picker shown.
  'good-date-opened': { opening: DATE_TITLE },
  // The chosen day's state is aria-current, which VoiceOver reads as
  // "current item", not "selected" (FL-201).
  'good-date-chosen': { first: ['15, Friday, January 15, 2027 current item button'] },
  'good-date-today': { first: ['12, Tuesday, January 12, 2027, Today button'] },
  // Escape: the picker closed, focus back on its button, which VoiceOver
  // reads, as in every recording, without "group".
  'good-date-escape': { first: ['Departure date: Friday, January 15, 2027 button'] },
  // From Switch to input, where VoiceOver is as the picker opens, six
  // moves reach the month buttons and the first days. Each month button is
  // read twice, its name and its tooltip, then its name alone. The year
  // button, between the header and Previous month in the DOM, is passed
  // over (FL-678): no phrase may name it, so the row fails once VoiceOver
  // reaches it.
  'good-date-moves': {
    all: ['Previous month', 'Next month', '1, Friday, January 1, 2027 button'],
    never: 'Select year',
  },
  // The positive control in the same launch: with VoiceOver's cursor put
  // on it, the year button is read, so it is in what VoiceOver sees.
  'good-date-year': { first: ['Select year January 2027 button'] },
  // FL-678 the other way: from Previous month, one move back reads the
  // header group's end, the next Switch to input; the year is passed over.
  'good-date-back': {
    all: ['end of Select departure date Fri, Jan 15 group', 'Switch to input Switch to input'],
    never: 'Select year',
  },
  'good-time-open': { first: enteringScreen('Departure time: 9:30 AM button') },
  // The time picker opens with no dialog announced (FL-676); the picker shown.
  'good-time-opened': { unannounced: true },
  // The hour, with VoiceOver's cursor put on it: the dialog's name, then
  // the slider, named by nothing but its value text (FL-028), then the
  // header's group.
  'good-time-hour': { first: ['Select departure time dialog Select hours 9 slider 9:30 AM Select departure time group'] },
  // The read-only field: its value, "contents selected", its label, and
  // "clickable text", not an edit field.
  'bad-read-only-field-field': {
    first: enteringScreen('Friday, January 15, 2027 contents selected Departure date clickable text'),
  },
  // VoiceOver's activation of the field, a click, opens the picker, named
  // as from the button (the keyboard's defect is judged in the tree spec).
  'bad-read-only-field-act': { opening: DATE_TITLE },
  // A wheel: a slider named by nothing but its value (FL-673).
  'bad-cupertino-wheel-month': { first: enteringScreen('January slider') },
};

/** The rows the spec walks for each example, in order: every row is judged. */
export const ROWS = {
  'good-date': ['good-date-open', 'good-date-opened', 'good-date-moves', 'good-date-year', 'good-date-back',
    'good-date-chosen', 'good-date-today', 'good-date-escape'],
  'good-time': ['good-time-open', 'good-time-opened', 'good-time-hour'],
  'bad-read-only-field': ['bad-read-only-field-field', 'bad-read-only-field-act'],
  'bad-cupertino-wheel': ['bad-cupertino-wheel-month'],
};

const right = (reason) => ({ verdict: 'right', reason });
const wrong = (reason) => ({ verdict: 'wrong', reason });
const unfinished = (phrases) => ({ verdict: 'incomplete', reason: `the capture did not end: ${shownOf(phrases)}` });
const listed = (want) => want.map((w) => `"${w}"`).join(' or ');

/**
 * What a finished capture that is not already wrong cannot be judged right
 * on: a phrase holding a notification (incomplete-notification, to record
 * again), or no speech of the page at all, nothing or VoiceOver's hints
 * alone (incomplete: the capture is not shown live, so silence proves
 * nothing). Null when the page's speech can be judged.
 */
function ending(phrases) {
  if (spoiled(phrases)) {
    return { verdict: 'incomplete-notification', reason: `a notification was read, record again: ${shownOf(phrases)}` };
  }
  if (pagePhrases(phrases).length === 0) {
    return { verdict: 'incomplete', reason: `no speech of the page was heard, so the capture is not shown live: ${shownOf(phrases)}` };
  }
  return null;
}

/**
 * A `first` row: the first phrase the page gave must be, whole, one of
 * `want`. Once a first phrase is heard, it decides; with none yet, the row
 * is unfinished until the capture has `ended`, and then wrong.
 */
function firstAt(want, phrases, ended) {
  const first = pageBeforeNotification(phrases)[0];
  if (first !== undefined && !want.includes(first)) return wrong(`read "${first}", not ${listed(want)}`);
  if (!ended) return unfinished(phrases);
  return ending(phrases) ?? right(`read "${first}"`);
}

/**
 * A picker opened with VoiceOver's activation: nothing of the screen
 * behind and no dialog named but by `title`, each wrong at once; a phrase
 * that names the dialog by `title`, whole, judged once the capture ended.
 */
function openingAt(title, phrases, ended) {
  const page = pagePhrases(phrases);
  const behind = page.find(readsBehind);
  if (behind) return wrong(`the screen behind was read: "${behind}"`);
  const naming = page.map(dialogForm).filter((f) => f?.named);
  const other = naming.find((f) => f.name !== title);
  if (other) return wrong(`the dialog was named "${other.name}", not "${title}"`);
  if (!ended) return unfinished(phrases);
  const end = ending(phrases);
  if (end) return end;
  return naming.length > 0 ? right(`the dialog was named "${title}"`)
    : wrong(`no phrase named the dialog "${title}": ${page.join(' / ')}`);
}

/**
 * What was said as the time picker opened (FL-676): the browser's focus
 * goes to no element of it, and VoiceOver went to the barrier, "Dismiss"
 * (once "Dismiss group"), the first phrase, whole; no phrase announces a
 * dialog, named or not; nothing of the screen behind. Written to fail once
 * the picker is announced.
 */
export const UNANNOUNCED_FIRST = ['Dismiss', 'Dismiss group'];

function unannouncedAt(phrases, ended) {
  const page = pagePhrases(phrases);
  const behind = page.find(readsBehind);
  if (behind) return wrong(`the screen behind was read: "${behind}"`);
  const announced = page.find((p) => dialogForm(p));
  if (announced) return wrong(`a dialog was announced: "${announced}" (FL-676 fixed?)`);
  const first = pageBeforeNotification(phrases)[0];
  if (first !== undefined && !UNANNOUNCED_FIRST.includes(first)) return wrong(`read "${first}", not ${listed(UNANNOUNCED_FIRST)}`);
  if (!ended) return unfinished(phrases);
  return ending(phrases) ?? right(`no dialog announced; VoiceOver went to "${first}" (FL-676)`);
}

/**
 * A walk of VoiceOver's moves: nothing of the screen behind and no phrase
 * holding `never`, each wrong at once; something said and every one of
 * `all` heard, each whole, judged once the last move's capture ended.
 */
function walkAt({ all, never }, phrases, ended) {
  const page = pagePhrases(phrases);
  const behind = page.find(readsBehind);
  if (behind) return wrong(`the screen behind was read: "${behind}"`);
  const reached = never && page.find((p) => p.includes(never));
  if (reached) return wrong(`read "${reached}", which the row must pass over`);
  if (!ended) return unfinished(phrases);
  const end = ending(phrases);
  if (end) return end;
  const missing = all.filter((w) => !page.includes(w));
  return missing.length === 0 ? right(`read ${all.map((w) => `"${w}"`).join(', ')}`)
    : wrong(`never read: ${missing.map((w) => `"${w}"`).join(', ')}`);
}

function judgeAt(key, phrases, ended) {
  const e = EXPECT[key];
  if (!e) throw new Error(`no expectation for ${key}`);
  if (e.first) return firstAt(e.first, phrases, ended);
  if (e.opening) return openingAt(e.opening, phrases, ended);
  if (e.unannounced) return unannouncedAt(phrases, ended);
  if (e.all) return walkAt(e, phrases, ended);
  throw new Error(`no kind for ${key}`);
}

/**
 * The verdict on a capture at row `key` that has not ended, for the record
 * the spec holds on every new phrase: wrong where nothing that follows can
 * make it right, otherwise incomplete. A wrong one never turns into
 * anything else (judge checks the same first).
 */
export const judgeSoFar = (key, phrases) => judgeAt(key, phrases, false);

/**
 * The judgement of row `key` once its capture has ended: right, wrong, or
 * incomplete (ending) where it cannot be judged.
 */
export const judge = (key, phrases) => judgeAt(key, phrases, true);

/** Judges a `first` row (the web spec's judge tests call it). */
export function judgeFirst(key, phrases) {
  const want = EXPECT[key]?.first;
  if (!want) throw new Error(`no expectation for ${key}`);
  return firstAt(want, phrases, true);
}

/** Judges what was said as a picker opened, for a dialog titled `title`. */
export const judgeOpening = (title, phrases) => openingAt(title, phrases, true);

/** Judges what was said as the time picker opened (FL-676). */
export const judgeUnannounced = (phrases) => unannouncedAt(phrases, true);

/** Judges a walk row. */
export function judgeWalk(key, phrases) {
  if (!EXPECT[key]?.all) throw new Error(`no expectation for ${key}`);
  return walkAt(EXPECT[key], phrases, true);
}

/**
 * The verdict to hold for a row whose capture has ended, until its record
 * is printed: its judgement where that is wrong on speech heard, and
 * otherwise incomplete. Right speech then a failure is incomplete, and may
 * be rescued by a retry; a capture that heard nothing is not believed wrong
 * until the row is finished (its printed record is).
 */
export function heldVerdict(judged, heard) {
  if (judged.verdict === 'wrong' && pagePhrases(heard).length > 0) return judged;
  if (judged.verdict === 'incomplete-notification') return judged;
  return { verdict: 'incomplete', reason: `the row's record was not printed: ${judged.verdict}, ${judged.reason}` };
}

/**
 * The phrases an action caused, from `observations`, the successive reads
 * of VoiceOver's last phrase after it, given `before`, the read just before
 * it: only the leading reads unchanged from before are left out; once
 * something else has been heard, a return to it is kept (as C08's
 * newPhrases). Empty reads and a phrase held over several reads count once.
 */
export function newPhrases(before, observations) {
  const out = [];
  let last = before;
  for (const now of observations) {
    if (!now) continue;
    if (now !== last) out.push(now);
    last = now;
  }
  return out;
}

/**
 * Runs `action`, then reads VoiceOver's last phrase with `readPhrase()` and
 * awaits `wait()` in turn until `ms` have passed, and returns the new
 * phrases, as newPhrases. `onPhrase(phrases)` is called on every new
 * phrase, synchronously, before the next wait or read: walkRow holds the
 * row's verdict there, so that a wrong phrase is kept even if the polling
 * or a later read throws. VoiceOver and the page are passed in, so that
 * tool/test_voiceover_web_f16.py can make each step fail.
 */
export async function capture({ readPhrase, wait, action, ms, onPhrase = () => {}, now = Date.now }) {
  const before = tidy(await readPhrase());
  await action();
  const out = [];
  let last = before;
  const end = now() + ms;
  while (now() < end) {
    const phrase = tidy(await readPhrase());
    if (phrase && phrase !== last) {
      out.push(phrase);
      onPhrase([...out]);
    }
    if (phrase) last = phrase;
    await wait();
  }
  return out;
}

/**
 * One row of a walk, as the spec runs it: each of `actions` in turn (one,
 * or a move each for a walk), each followed by its capture, the row's
 * verdict so far held under its key on every new phrase (judgeSoFar); its
 * whole verdict held as soon as the last capture ends (judge, heldVerdict),
 * and where it cannot be judged (a notification, or no page speech) printed
 * as incomplete and an error thrown; then each of `checks`, `{ name, read, want }`, an observation of the
 * page: read, and if it is not `want`, the row's wrong record printed at
 * once, before anything else is awaited, and an error thrown, which fails
 * the test; otherwise the held record updated with it. Last, the record is
 * printed, which forgets the held one. Returns the judgement. Whatever
 * throws after a wrong phrase arrives, the attempt's afterEach prints the
 * held wrong record (vo_attempts.js).
 */
export async function walkRow({ browser, key, log, readPhrase, wait, actions, ms, checks = [], now = Date.now }) {
  const hold = (phrases, state, verdict) => log.hold(key, rowRecord(browser, key, phrases, state, verdict));
  const heard = [];
  for (const action of actions) {
    const got = await capture({
      readPhrase, wait, action, ms, now,
      onPhrase: (mine) => { const sofar = [...heard, ...mine]; hold(sofar, '', judgeSoFar(key, sofar)); },
    });
    heard.push(...got);
  }
  const judged = judge(key, heard);
  hold(heard, '', heldVerdict(judged, heard));
  if (judged.verdict.startsWith('incomplete')) {
    // Not a reading of the page: printed as what it is, and the test made
    // to fail, so that the walk is recorded again (a passing test with an
    // incomplete row would let the run pass).
    log.print(rowRecord(browser, key, heard, '', judged), key);
    throw new Error(`${key}: ${judged.reason}`);
  }
  const states = [];
  for (const { name, read, want } of checks) {
    const value = await read();
    states.push(`${name}: ${value}`);
    if (value !== want) {
      const failed = wrong(`${name} was ${value}, not ${want}` + (judged.verdict === 'wrong' ? `; and ${judged.reason}` : ''));
      log.print(rowRecord(browser, key, heard, states.join('; '), failed), key);
      throw new Error(failed.reason);
    }
    hold(heard, states.join('; '), heldVerdict(judged, heard));
  }
  log.print(judgedRecord(browser, key, heard, states.join('; '), judged), key);
  return judged;
}

const shownOf = (phrases) => phrases.join(' / ') || '(nothing new)';

/**
 * A judged row's record, `F16VO <browser> <key> [verdict <status>] | <what
 * was heard> [<state>] (<verdict>: <reason>)`: the status is a field before
 * the separator, so the speech cannot change how tool/voiceover_web.py
 * classes the row.
 */
export function judgedRecord(browser, key, phrases, state, judged) {
  if (!['right', 'wrong'].includes(judged.verdict)) throw new Error(`not a verdict: ${judged.verdict}`);
  return `F16VO ${browser} ${key} [verdict ${judged.verdict}] | ${shownOf(phrases)}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;
}

/**
 * Which of the picker's two buttons, OK and Cancel, the page has, read in
 * one go: run in the page by page.evaluate, so that one browser call gives
 * both (Codex, F16 round 3). A button's name is its aria-label, else its
 * text, tidied, compared whole. Self-contained: page.evaluate sends its
 * source alone.
 */
export function pickerButtonsInPage() {
  const names = [...document.querySelectorAll('[role="button"]')]
    .map((b) => String(b.getAttribute('aria-label') || b.textContent || '').replace(/\s+/g, ' ').trim());
  return { ok: names.includes('OK'), cancel: names.includes('Cancel') };
}

/**
 * Where the browser's focus is: the identifier of the nearest element with
 * one round document.activeElement, or "(none)". One browser call, run in
 * the page by page.evaluate.
 */
export function focusInPage() {
  return document.activeElement?.closest('[flt-semantics-identifier]')?.getAttribute('flt-semantics-identifier') ?? '(none)';
}

const POLL_MS = 200;

/**
 * Reads `snapshot()` (one browser call), every 200 ms with `sleep`, until
 * `done(snapshot)` or the deadline `ms` after the first read, and returns
 * the last snapshot: at the deadline the snapshot last read is the
 * observation, never read again, so a later failure cannot replace it.
 */
async function pollFor({ snapshot, sleep, now = Date.now, ms }, done) {
  const end = now() + ms;
  for (;;) {
    const seen = await snapshot();
    if (done(seen) || now() >= end) return seen;
    await sleep(POLL_MS);
  }
}

const bothShown = (b) => b.ok && b.cancel;
const bothGone = (b) => !b.ok && !b.cancel;

/**
 * The checks of walkRow on the picker, from snapshots of pickerButtonsInPage:
 * shown needs both buttons there, closed both gone; one without the other is
 * neither (Codex, F16 round 3: OK gone with Cancel left is not closed).
 */
export const shownCheck = (observe) => ({
  name: 'shown', want: true, read: async () => bothShown(await pollFor(observe, bothShown)),
});
export const closedCheck = (observe) => ({
  name: 'closed', want: true, read: async () => bothGone(await pollFor(observe, bothGone)),
});

/** walkRow's check that focus came back to the good date picker's button: one snapshot of focusInPage. */
export const focusCheck = ({ snapshot }) => ({ name: 'focus', want: 'f16-good-date-open', read: () => snapshot() });

/** A row's record with any status, the held ones included (incomplete). */
export const rowRecord = (browser, key, phrases, state, judged) =>
  `F16VO ${browser} ${key} [verdict ${judged.verdict}] | ${shownOf(phrases)}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;

/** The record of an attempt that stopped before it was done. */
export const abortedRecord = (browser, slug, error) =>
  `F16VO ${browser} ${slug} [aborted] | ${String(error?.message ?? error).split('\n')[0]}`;

// How web_tests/vo/i07_adjustable_vo.spec.js runs and judges what
// VoiceOver says in each example of I07 Adjustable. Kept apart from the
// spec, with no VoiceOver and no browser, so that
// tool/test_voiceover_web_i07.py can run the same walk and judges with
// stand-ins that say chosen phrases and fail at any step. The capture and
// the judges are F18's (web_tests/vo/f18_vo_walks.js), whose sliders give
// the same rows.
//
// The walk of one example, in order:
//   start     the element START names given DOM focus, which VoiceOver's
//             cursor follows: the slider's input; in bad-no-adjust, which
//             has nothing to focus, the button after it, "Smaller";
//   change    sliders only: where DOM focus is, read; then the Right arrow.
//             DOM focus may have left the input (VoiceOver's moves send
//             pointer events, after which the input is disabled for half a
//             second and loses focus, FL-127): the record says so, and
//             focus is given again and read again before the key;
//   state     sliders only: the "Changes:" line and the input's
//             aria-valuetext, read in one browser call;
//   back      one VO-Left, which also shows that the capture of the change
//             was live: it must read the page's own speech (FORMS), not
//             only a hint or a notification. In bad-no-adjust it reaches
//             the setting itself;
//   moves     VO-Right, MOVES[slug] times, to the change count.
// A VO move resolves only once VoiceOver has spoken, so the phrase Guidepup
// logged for it is taken as the first phrase heard, then the poll goes on.
//
// Every phrase is judged alone and whole: it must be exactly one of the
// forms its place permits (FORMS). Nothing is taken out of a phrase first:
// a VoiceOver hint is accepted only in a row that lists it. A macOS
// notification read alone is not the page's speech, and makes the row
// incomplete (record again); one read together with page speech spoils it.
// What is definitively wrong (a phrase, a state read) is final: no later
// notification, hint or failure makes it anything else.

export const ALL = ['good-material', 'good-cupertino', 'bad-stuck-step', 'bad-no-adjust', 'bad-next-value'];
export const SLIDERS = ['good-material', 'good-cupertino', 'bad-stuck-step', 'bad-next-value'];

/** The part of the example given focus at the start: "size", the slider, or "smaller", the button. */
export const START = {
  'good-material': 'size',
  'good-cupertino': 'size',
  'bad-stuck-step': 'size',
  'bad-no-adjust': 'smaller',
  'bad-next-value': 'size',
};

/** Whether the walk of `slug` has the change: only a slider takes the key. */
export const changes = (slug) => SLIDERS.includes(slug);

/** The records of `slug`'s walk, by key, in the order of the walk. */
export const rowsOf = (slug) => ['start', ...(changes(slug) ? ['change'] : []), 'back', 'moves'];

/** The key pressed for the change. */
export const CHANGE_KEY = 'ArrowRight';

/**
 * The state the key must leave, read in one browser call: the "Changes:"
 * line and the input's aria-valuetext. bad-stuck-step's is its defect:
 * nothing changed.
 */
export const STATE = {
  'good-material': { count: 'Changes: 1', value: 'Large' },
  'good-cupertino': { count: 'Changes: 1', value: 'Large' },
  'bad-stuck-step': { count: 'Changes: 0', value: 'Medium' },
  'bad-next-value': { count: 'Changes: 1', value: 'Large' },
};

/**
 * The forms of each row of each example. `forms` are the whole phrases that
 * announce the row's place; `hints` the whole phrases of VoiceOver's own
 * usage hint, accepted in that row and nowhere else, and never counted as
 * the announcement; `needs` must be among the phrases heard.
 *
 * NOT YET RECORDED: these are the forms F18's, F10's and F12's web
 * recordings heard for the same widgets, with I07's words. I07's first
 * recording is to confirm or correct each row, and a hint it does not hear
 * in a row is to be taken out of that row.
 */
const HINT = {
  slider: 'You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.',
  group: 'You are currently on a group.',
  text: 'You are currently on a selectable text.',
  button: 'You are currently on a button. To click this button, press Control-Option-Space.',
};

const row = (forms, hints = []) => ({ forms, hints, needs: forms[0] });

const button = (name) => row([`${name} button`], [HINT.button]);
const count = (n) => row([`Changes: ${n}`], [HINT.text]);

/** The rows of a slider named "Text size", read as Medium and then as `after`, with the rows `rest` after it. */
const slider = (after, rest) => ({
  start: row(['Medium slider Text size group'], [HINT.slider]),
  change: row([`${after} slider`], [HINT.slider]),
  back: row(['Text size group'], [HINT.group]),
  moves: [
    row([`${after} slider`], [HINT.slider]),
    row(['end of Text size group'], [HINT.group]),
    ...rest,
  ],
});

export const FORMS = {
  'good-material': slider('Large', [count(1)]),
  'good-cupertino': slider('Large', [button('Smaller'), button('Larger'), count(1)]),
  // The defect: read as Medium again after the key.
  'bad-stuck-step': slider('Medium', [count(0)]),
  // The defect: text, with no "slider".
  'bad-no-adjust': {
    start: button('Smaller'),
    back: row(['Text size Medium'], [HINT.text]),
    moves: [button('Smaller'), button('Larger'), count(0)],
  },
  // As good-cupertino: the next values never reach the web, so its defect
  // is not there on this platform.
  'bad-next-value': slider('Large', [button('Smaller'), button('Larger'), count(1)]),
};

/** How many VO-Right moves follow the move back, per example. */
export const MOVES = Object.fromEntries(ALL.map((slug) => [slug, FORMS[slug].moves.length]));

/** A macOS notification as VoiceOver reads it, whole. Copied from C16. */
export const isNotification = (phrase) => /^Claude, (?:(?!To open the notifications menu|Claude, )[^])*\bgroup,? To open the notifications menu, press Control-Option-N\.?\s*$/.test(phrase);

/** The first phrase that holds a notification's hint or sender but is not one alone. Copied from C16. */
export function mixedNotification(...lists) {
  return lists.flat(Infinity).find(
    (p) => typeof p === 'string' && /To open the notifications menu, press Control-Option-N|\bClaude, /.test(p) && !isNotification(p),
  ) ?? null;
}

/** A phrase as read from VoiceOver, its runs of white space as one. */
export const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/** A phrase compared whole: white space as one, a final full stop and commas dropped (VoiceOver's pauses). */
const whole = (phrase) => tidy(phrase).replace(/\.$/, '').replace(/,/g, '');

/** Whether `phrase` is, whole, one of `forms`. */
export const isOneOf = (phrase, forms) => forms.map(whole).includes(whole(phrase));

/** The page's speech in `phrases`: every phrase but a notification read alone. */
export const pageSpeech = (phrases) => phrases.filter((p) => !isNotification(p));

const wrong = (reason) => ({ verdict: 'wrong', reason });
const incomplete = (reason) => ({ verdict: 'incomplete', reason });
const right = (reason) => ({ verdict: 'right', reason });
const formsOf = (forms) => (forms.length ? forms.map((f) => `"${f}"`).join(', ') : 'nothing');

/** The verdict when a notification spoiled `phrases`, or null. */
function spoiled(phrases) {
  const mixed = mixedNotification(phrases);
  if (mixed) return { verdict: 'wrong', notification: true, reason: `a notification was read together with page speech, record again: "${mixed}"` };
  if (phrases.some(isNotification)) return { verdict: 'wrong', notification: true, reason: 'a notification was read, record again' };
  return null;
}

const isWrong = (j) => j.verdict === 'wrong' && !j.notification;

/**
 * What is already final in `phrases`, however the capture goes on: wrong
 * for a phrase read clean (no notification in it) that is none of the
 * row's forms; else the
 * notification's verdict if one spoiled the capture; else null. More
 * phrases never turn a wrong verdict into another, so the walk holds it as
 * soon as the phrase arrives.
 */
export function faults(phrases, row, what) {
  for (const p of phrases) {
    if (isNotification(p) || mixedNotification([p]) !== null) continue;
    if (isOneOf(p, row.forms) || isOneOf(p, row.hints ?? [])) continue;
    return wrong(`${what}: "${tidy(p)}" is none of ${formsOf([...row.forms, ...(row.hints ?? [])])}`);
  }
  return spoiled(phrases);
}

/**
 * Judges a complete capture of a row: nothing final wrong (faults), and
 * the row's `needs` among the phrases heard. Where it is missing, a capture
 * that heard only the row's hint is incomplete (the reader missed the
 * announcement, record again), and one that heard nothing is wrong.
 */
export function judgeRow(phrases, row, what) {
  const f = faults(phrases, row, what);
  if (f) return f;
  const heard = pageSpeech(phrases);
  if (heard.length === 0) return wrong(`${what}: nothing was said`);
  if (row.needs && !heard.some((p) => isOneOf(p, [row.needs]))) {
    if (heard.every((p) => isOneOf(p, row.hints ?? []))) return incomplete(`${what}: only VoiceOver's hint was heard, record again`);
    return wrong(`${what}: "${row.needs}" was not read`);
  }
  return right(`${what}: ${formsOf(row.forms)}`);
}

export const judgeStart = (slug, phrases) => judgeRow(phrases, FORMS[slug].start, WHAT.start);
export const judgeBack = (slug, phrases) => judgeRow(phrases, FORMS[slug].back, WHAT.back);

const WHAT = { start: 'the start', change: 'the change', back: 'the move back' };

/** The number in a "Changes: N" line, or null. */
const countOf = (line) => {
  const m = /^Changes: (\d+)$/.exec(tidy(line ?? ''));
  return m ? Number(m[1]) : null;
};

/**
 * Judges the change (the Right arrow on a slider): its speech (`phrases`),
 * and what was observed with it:
 *   focus  where DOM focus was: `lost`, whether it had left the input when
 *          read before the key; `atKey`, whether it was on the input when
 *          the key was pressed (null: no key pressed yet);
 *   state  the "Changes:" line and the value, read once after the capture
 *          (null: not read yet);
 *   live   the verdict of the move back after it, which shows the capture
 *          was live only if it read the page as measured (null: not ended).
 * Final wrong, in any order of arrival: a phrase that is none of the
 * forms; more changes than STATE's; fewer, or a value other than STATE's,
 * with the key pressed on the input. Only a key pressed elsewhere (a
 * slider whose focus could not be given again) is a delivery failure, and
 * incomplete: also for bad-stuck-step, whose right state, nothing changed,
 * is then no evidence. Then a notification spoils it; then anything not
 * yet observed is incomplete; then the row's speech.
 */
export function judgeChange(slug, phrases, { focus = { lost: null, atKey: null }, state = null, live = null } = {}) {
  const row = FORMS[slug].change;
  const what = WHAT.change;
  const f = faults(phrases, row, what);
  if (f && isWrong(f)) return f;
  if (state !== null) {
    const want = STATE[slug];
    const n = countOf(state.count);
    const expected = countOf(want.count);
    if (n === null) return wrong(`${what}: the line reads "${tidy(state.count ?? '')}", not a count of changes`);
    if (n > expected) return wrong(`${what}: the line reads "${tidy(state.count)}", more changes than ${expected}`);
    if (focus.atKey === false) {
      return incomplete(`${what}: the line reads "${tidy(state.count)}", and the key was pressed with DOM focus off the slider: record again`);
    }
    if (n < expected) return wrong(`${what}: the line reads "${tidy(state.count)}": nothing changed`);
    if (tidy(state.value ?? '') !== want.value) return wrong(`${what}: the value reads "${tidy(state.value ?? '')}", not "${want.value}"`);
  }
  if (f) return f;
  if (focus.atKey === null) return incomplete(`${what}: the key was not pressed`);
  if (state === null) return incomplete(`${what}: the state was not read`);
  if (live === null) return incomplete(`${what}: ${tidy(state.count)}; the capture after it did not end`);
  if (live.verdict !== 'right') return incomplete(`${what}: the capture after it did not read the page as measured (${live.verdict}), so this capture is not shown to be live`);
  return judgeRow(phrases, row, what);
}

/**
 * Judges the moves (each an array of phrases), each against its place's
 * row, in order. With `lastOpen`, the last move is a capture still running,
 * judged only for what is already final. Any wrong move makes the moves
 * wrong; else a notification spoils them; else any move incomplete (one
 * that heard only a hint), fewer moves than MOVES, or an open move, is
 * incomplete. Only then right.
 */
export function judgeMoves(slug, moves, { lastOpen = false } = {}) {
  const rows = FORMS[slug].moves;
  const judged = moves.map((move, k) => {
    const what = `move ${k + 1}`;
    if (k >= rows.length) return wrong(`${what}: more moves than measured`);
    if (lastOpen && k === moves.length - 1) return faults(move, rows[k], what) ?? incomplete(`${what} did not end`);
    return judgeRow(move, rows[k], what);
  });
  const bad = judged.find(isWrong) ?? judged.find((j) => j.notification);
  if (bad) return bad;
  const open = judged.find((j) => j.verdict === 'incomplete');
  if (open) return open;
  if (moves.length < rows.length) return incomplete(`${moves.length} moves`);
  return right('each move read its place as measured');
}

/** A capture still running under `key` (start or back), judged only for what is already final. */
export function judgeSoFar(slug, key, phrases) {
  const what = WHAT[key];
  return faults(phrases, FORMS[slug][key], what) ?? incomplete(`${what}: the capture did not end: ${shownOf(phrases)}`);
}

/** What is held for an attempt that stops: a wrong or spoiled verdict as it is, anything else incomplete. */
const heldOf = (judged, why) => (judged.verdict === 'wrong' ? judged : incomplete(`${why}: ${judged.reason}`));

const tidyAll = (phrases) => phrases.map(tidy);

/**
 * Reads the last phrase with `readPhrase()` (before), runs `action`, then
 * reads it and awaits `wait()` in turn until `ms` have passed (by `now`).
 * `action` may return `{ heard, note }`: `heard`, the phrases VoiceOver
 * said while the action ran, as Guidepup logged them for a VO move (which
 * resolves only once VoiceOver has spoken, so the poll that follows can
 * start after the announcement, with only VoiceOver's hint left to read);
 * `note`, a line for the row's record. Returns the phrase from before, the
 * note, and each new phrase, heard ones first: a phrase that differs from
 * the one before it, so that only the unchanged phrase from before the
 * action is left out, and speech that moves on and comes back to it is
 * kept. `onPhrase(phrases)` is called on every new phrase, synchronously,
 * before the next wait or read.
 */
export async function capture({ readPhrase, wait, action, ms, onPhrase = () => {}, now = Date.now }) {
  const before = tidy(await readPhrase());
  const done = (await action()) ?? {};
  const phrases = [];
  let last = before;
  const take = (raw) => {
    const phrase = tidy(raw ?? '');
    if (phrase !== '' && phrase !== last) {
      phrases.push(phrase);
      onPhrase([...phrases]);
    }
    if (phrase !== '') last = phrase;
  };
  for (const phrase of done.heard ?? []) take(phrase);
  const end = now() + ms;
  while (now() < end) {
    take(await readPhrase());
    await wait();
  }
  return { before, phrases, note: done.note ?? '' };
}

/**
 * The walk of one example, as the spec runs it with VoiceOver and the page
 * (passed in, so that tool/test_voiceover_web_i07.py can run the same walk
 * with stand-ins that fail at any step): `focusStart` (start); on a slider
 * `readFocus`, `refocus` (if focus had left), `readFocus` again,
 * `pressKey` (change) and `readState`; `previous` (back); then `next`
 * MOVES[slug] times. `readFocus` and `readState` are each one browser call.
 *
 * Every observation is judged and held before the next await: each capture
 * on every new phrase and again when it ends; each reading of focus as soon
 * as it returns; the state as soon as it is read; the change again once the
 * move back has ended. Each row is printed whole as soon as it can be
 * judged whole, so a printed verdict is never weaker than the one held.
 * There is no capture that is only recorded. `quiet()` waits for VoiceOver
 * to go quiet after the start; it reads no row. Returns the judgements.
 */
export async function walk({
  browser, slug, log, readPhrase, wait, now = Date.now, quiet, focusStart, readFocus, refocus, pressKey,
  readState, previous, next,
}) {
  const cap = (action, ms, onPhrase) => capture({ readPhrase, wait, action, ms, onPhrase, now });
  const holdRow = (key) => (phrases) => log.hold(key, record(browser, `${slug}-${key}`, phrases, heldOf(judgeSoFar(slug, key, phrases), 'the walk did not end')));

  const { phrases: start } = await cap(focusStart, 3000, holdRow('start'));
  const onStart = judgeStart(slug, start);
  log.print(record(browser, `${slug}-start`, start, onStart), 'start');
  await quiet();

  // The change: everything observed of it, held after each observation.
  const focus = { lost: null, atKey: null };
  let change = [];
  let state = null;
  const changeNote = () => {
    const parts = [];
    if (focus.lost === false) parts.push('DOM focus was on the slider');
    if (focus.lost === true) {
      parts.push('DOM focus had left the slider (FL-127)');
      if (focus.atKey !== null) parts.push(`given again: ${focus.atKey ? 'on the slider' : 'not on the slider'} at the key`);
    }
    if (state !== null) parts.push(`then ${tidy(state.count ?? '')}, value "${tidy(state.value ?? '')}"`);
    return parts.length ? `; ${parts.join('; ')}` : '';
  };
  const changeRecord = (judged) => record(browser, `${slug}-change`, change, judged, changeNote());
  const holdChange = () => {
    if (!changes(slug)) return;
    log.hold('change', changeRecord(heldOf(judgeChange(slug, change, { focus, state }), 'the walk did not end')));
  };
  if (changes(slug)) {
    ({ phrases: change } = await cap(async () => {
      focus.lost = !(await readFocus());
      holdChange();
      if (focus.lost) {
        await refocus();
        focus.atKey = Boolean(await readFocus());
      } else {
        focus.atKey = true;
      }
      holdChange();
      await pressKey(CHANGE_KEY);
    }, 3000, (sofar) => {
      change = sofar;
      holdChange();
    }));
    state = await readState();
    holdChange();
  }

  const { phrases: back } = await cap(previous, 2000, holdRow('back'));
  const onBack = judgeBack(slug, back);
  log.print(record(browser, `${slug}-back`, back, onBack), 'back');
  let onChange = null;
  if (changes(slug)) {
    onChange = judgeChange(slug, change, { focus, state, live: onBack });
    log.print(changeRecord(onChange), 'change');
  }

  const moves = [];
  for (let i = 0; i < MOVES[slug]; i++) {
    const { phrases } = await cap(next, 2000, (sofar) => holdMoves({ browser, slug, moves: [...moves, sofar], open: true, log }));
    moves.push(phrases);
    holdMoves({ browser, slug, moves, log });
  }
  const onMoves = judgeMoves(slug, moves);
  log.print(movesRecord(browser, slug, moves, onMoves), 'moves');
  log.done();
  return { onStart, onChange, onBack, onMoves };
}

/** Holds the moves so far, judged, under 'moves', before the next await. */
export function holdMoves({ browser, slug, moves, open = false, log }) {
  const judged = judgeMoves(slug, moves, { lastOpen: open });
  log.hold('moves', movesRecord(browser, slug, moves, heldOf(judged, `the walk did not end after move ${moves.length}`)));
  return judged;
}

export const STATUSES = ['right', 'wrong', 'incomplete', 'incomplete-notification'];

export function status(judged) {
  const s = judged.notification ? 'incomplete-notification' : judged.verdict;
  if (!STATUSES.includes(s)) throw new Error(`not a verdict: ${s}`);
  return s;
}

const shownOf = (phrases) => tidyAll(phrases).join(' / ') || '(nothing new)';

/**
 * One row's log record, `I07VO <browser> <key> [verdict <status>] | <what
 * was heard> (<verdict>: <reason>)`, the status a field before the
 * separator, as F18's.
 */
export const record = (browser, key, phrases, judged, extra = '') =>
  `I07VO ${browser} ${key} [verdict ${status(judged)}] | ${shownOf(phrases)}${extra} (${judged.verdict}: ${judged.reason})`;

export const movesRecord = (browser, slug, moves, judged) =>
  `I07VO ${browser} ${slug}-moves [verdict ${status(judged)}] | ${moves.map((m, i) => `move ${i + 1}: ${shownOf(m)}`).join('; ') || '(no moves)'} (${judged.verdict}: ${judged.reason})`;

/**
 * The record of an attempt that stopped before its walk ended. Its reason
 * is one of two fixed phrases, never the error's own text, which can quote
 * what VoiceOver or the page said.
 */
export const abortedRecord = (browser, slug, error) =>
  `I07VO ${browser} ${slug} [aborted] | ${/timeout|timed out/i.test(String(error?.message ?? error)) ? 'a step timed out' : 'a step failed'} before the walk ended`;

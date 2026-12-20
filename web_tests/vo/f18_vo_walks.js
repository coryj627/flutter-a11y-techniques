// How web_tests/vo/f18_rating_control_vo.spec.js runs and judges what
// VoiceOver says in each example of F18 Rating control. Kept apart from the
// spec, with no VoiceOver and no browser, so that
// tool/test_voiceover_web_f18.py can run the same walk and judges with
// stand-ins that say chosen phrases and fail at any step.
//
// The walk of one example, in order:
//   start     the rating's control given DOM focus, which VoiceOver's
//             cursor follows: the slider's input, or the checked radio
//             button ("3 stars");
//   change    where DOM focus is, read; then one key, the Right arrow. On a
//             slider, DOM focus may have left the input (VoiceOver's moves
//             send pointer events, after which the input is disabled for
//             half a second and loses focus, FL-127): the record says so,
//             and focus is given again and read again before the key. On
//             the radio group, focus must still be on "3 stars": lost, the
//             change is wrong at once;
//   state     the "Changes:" line and the control's value (a slider's
//             aria-valuetext, or the radio buttons checked), read in one
//             browser call;
//   back      one VO-Left, which also shows that the capture of the change
//             was live: it must read the page's own speech (FORMS), not
//             only a hint or a notification;
//   activate  good-radio only: VO-Space, VoiceOver's own activation, on
//             the radio button the move back reached ("3 stars"); then the
//             state again. The first move after it is its liveness;
//   moves     VO-Right, MOVES[slug] times.
// A VO move resolves only once VoiceOver has spoken, so the phrase Guidepup
// logged for it is taken as the first phrase heard, then the poll goes on.
//
// Every phrase is judged alone and whole: it must be exactly one of the
// forms its place permits (FORMS), each the speech F18's web recording
// heard there. Nothing is taken out of a phrase first: a VoiceOver hint is
// accepted only where a recording heard it, as a form of that row. A macOS
// notification read alone is not the page's speech, and makes the row
// incomplete (record again); one read together with page speech spoils it.
// What is definitively wrong (a phrase, focus lost from the radio group, a
// state read) is final: no later notification, hint or failure makes it
// anything else.

export const ALL = ['good-slider', 'good-radio', 'bad-percent', 'bad-unlabelled', 'bad-no-value'];
export const SLIDERS = ['good-slider', 'bad-percent', 'bad-unlabelled', 'bad-no-value'];

/** How many VO-Right moves follow the move back (or the activation), per example. */
export const MOVES = {
  'good-slider': 3,
  'bad-percent': 3,
  'bad-unlabelled': 2,
  'good-radio': 4,
  'bad-no-value': 3,
};

/** The key pressed for the change. */
export const changeKey = () => 'ArrowRight';

/** Whether the walk of `slug` activates a radio button with VO-Space after the move back. */
export const activates = (slug) => slug === 'good-radio';

/**
 * The state each change must leave, read in one browser call: the
 * "Changes:" line, and the control's value (a slider's aria-valuetext, or
 * the stars of the radio buttons checked, joined by commas).
 */
export const STATE = {
  'good-slider': { change: { count: 'Changes: 1', value: '4 of 5 stars' } },
  'bad-percent': { change: { count: 'Changes: 1', value: '80%' } },
  'bad-unlabelled': { change: { count: 'Changes: 1', value: '4 of 5 stars' } },
  'bad-no-value': { change: { count: 'Changes: 1', value: '' } },
  'good-radio': {
    change: { count: 'Changes: 1', value: '4' },
    activate: { count: 'Changes: 2', value: '3' },
  },
};

/**
 * The forms of each row of each example, as F18's web recording heard them
 * in Chromium. `forms` are the whole phrases that announce the row's place;
 * `hints` the whole phrases of VoiceOver's own usage hint that a recording
 * heard in that row, accepted there and nowhere else, and never counted as
 * the announcement; `needs`, if set, must be among the phrases heard;
 * `silent` marks a row where no page speech is measured, which then needs
 * the capture after it to have read the page.
 */
// VoiceOver's hints, as F18's web recordings heard them (2026-12-19). A
// slider's change is read as the slider again with its new value, "4 of 5
// stars slider", then its hint (second recording, every attempt).
const HINT = {
  slider: 'You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.',
  group: 'You are currently on a group.',
  text: 'You are currently on a selectable text.',
  radio: (n) => `You are currently on a radio button, ${n} of 5. To select this option, press Control-Option-Space. Press Control-Option-Command-Slash to bring up the more content menu.`,
  selectedRadio: (n) => `You are currently on a selected radio button, ${n} of 5.`,
};

const row = (forms, hints = []) => ({ forms, hints, needs: forms[0] });

/** The rows of a slider named "Rating", read as `start` and then as `up` after the change. */
const namedSlider = (start, up) => ({
  start: row([`${start} slider Rating group`], [HINT.slider]),
  change: row([`${up} slider`], [HINT.slider]),
  back: row(['Rating group'], [HINT.group]),
  moves: [
    row([`${up} slider`], [HINT.slider]),
    row(['end of Rating group'], [HINT.group]),
    row(['Changes: 1'], [HINT.text]),
  ],
});

export const FORMS = {
  'good-slider': namedSlider('3 of 5 stars', '4 of 5 stars'),
  'bad-percent': namedSlider('60%', '80%'),
  'bad-unlabelled': {
    // "group" after it, as the committed recording heard it. The first
    // recording, not kept, also heard it without "group"; that form is
    // not accepted until a committed recording has it.
    start: row(['3 of 5 stars slider group'], [HINT.slider]),
    change: row(['4 of 5 stars slider'], [HINT.slider]),
    back: row(['Rating'], [HINT.text]),
    moves: [
      row(['4 of 5 stars slider'], [HINT.slider]),
      row(['Changes: 1'], [HINT.text]),
    ],
  },
  // The slider's value is empty, and the browser gives the stand-in
  // number instead (FL-125): "1 slider Rating group", "1 slider" (F18
  // recording, 2026-12-19).
  'bad-no-value': namedSlider('1', '1'),
  'good-radio': {
    start: row(['3 stars selected radio button, 3 of 5 Rating radio group']),
    change: row(['4 stars selected radio button, 4 of 5']),
    back: row(['3 stars Not selected radio button, 3 of 5'], [HINT.radio(3)]),
    // VO-Space on "3 stars", which the move back has just read: VoiceOver
    // says its new state alone (F18 recording, 2026-12-19, every attempt).
    activate: row(['selected']),
    moves: [
      row(['4 stars Not selected radio button, 4 of 5'], [HINT.radio(4)]),
      row(['5 stars Not selected radio button, 5 of 5'], [HINT.radio(5)]),
      row(['end of Rating radio group']),
      row(['Changes: 2'], [HINT.text]),
    ],
  },
};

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
 * row's forms (any page speech at all, where it has none); else the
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
 * announcement, record again), and one that heard nothing is wrong. A
 * silent row is right here; judgeAct also needs the capture after it.
 */
export function judgeRow(phrases, row, what) {
  const f = faults(phrases, row, what);
  if (f) return f;
  if (row.silent) return right(`${what}: nothing was said`);
  const heard = pageSpeech(phrases);
  if (heard.length === 0) return wrong(`${what}: nothing was said`);
  if (row.needs && !heard.some((p) => isOneOf(p, [row.needs]))) {
    if (heard.every((p) => isOneOf(p, row.hints ?? []))) return incomplete(`${what}: only VoiceOver's hint was heard, record again`);
    return wrong(`${what}: "${row.needs}" was not read`);
  }
  return right(`${what}: ${formsOf(row.forms)}`);
}

export const judgeStart = (slug, phrases) => judgeRow(phrases, FORMS[slug].start, 'the control given focus');
export const judgeBack = (slug, phrases) => judgeRow(phrases, FORMS[slug].back, 'the move back');

const WHAT = { start: 'the control given focus', change: 'the change', back: 'the move back', activate: 'the activation' };

/** The number in a "Changes: N" line, or null. */
const countOf = (line) => {
  const m = /^Changes: (\d+)$/.exec(tidy(line ?? ''));
  return m ? Number(m[1]) : null;
};

/**
 * Judges a change (`key` 'change', the Right arrow) or good-radio's
 * activation (`key` 'activate', VO-Space): its speech (`phrases`), and
 * what was observed with it:
 *   focus  for the change, where DOM focus was: `lost`, whether it had left
 *          the control when read before the key; `atKey`, whether it was on
 *          the control when the key was pressed (null: no key pressed yet);
 *   state  the "Changes:" line and the control's value, read once after the
 *          capture (null: not read yet);
 *   live   the verdict of the capture after it (the move back, or the first
 *          move), which shows the capture was live only if it read the page
 *          as measured (null: not ended yet).
 * Final wrong, in any order of arrival: a phrase that is none of the
 * forms; focus lost from the radio group before the key (a slider's is
 * FL-127, which the record says); more changes than one; no change with
 * the key pressed on the control (only a key pressed elsewhere, a slider
 * whose focus could not be given again, is a delivery failure, and
 * incomplete); a value other than STATE's. Then a notification spoils it;
 * then anything not yet observed is incomplete; then the row's speech.
 */
export function judgeAct(slug, key, phrases, { focus = { lost: null, atKey: null }, state = null, live = null } = {}) {
  const row = FORMS[slug][key];
  const what = WHAT[key];
  const f = faults(phrases, row, what);
  if (f && isWrong(f)) return f;
  if (key === 'change' && focus.lost === true && !SLIDERS.includes(slug)) {
    return wrong(`${what}: DOM focus had left the control before the key`);
  }
  if (state !== null) {
    const want = STATE[slug][key];
    const n = countOf(state.count);
    const expected = countOf(want.count);
    if (n === null) return wrong(`${what}: the line reads "${tidy(state.count ?? '')}", not a count of changes`);
    if (n > expected) return wrong(`${what}: the line reads "${tidy(state.count)}", more changes than one`);
    if (n < expected) {
      if (key === 'change' && focus.atKey === false) {
        return incomplete(`${what}: the line reads "${tidy(state.count)}", and the key was pressed with DOM focus off the control: record again`);
      }
      return wrong(`${what}: the line reads "${tidy(state.count)}": nothing changed`);
    }
    if (tidy(state.value ?? '') !== want.value) return wrong(`${what}: the value reads "${tidy(state.value ?? '')}", not "${want.value}"`);
  }
  if (f) return f;
  if (key === 'change' && focus.atKey === null) return incomplete(`${what}: the key was not pressed`);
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
 * (passed in, so that tool/test_voiceover_web_f18.py can run the same walk
 * with stand-ins that fail at any step): `focusControl` (start);
 * `readFocus`, `refocus` (a slider whose focus had left), `readFocus` again
 * and `pressKey` (change); `readState`; `previous` (back); for good-radio
 * `activate` and `readState`; then `next` MOVES[slug] times. `readFocus`
 * and `readState` are each one browser call.
 *
 * Every observation is judged and held before the next await: each capture
 * on every new phrase and again when it ends; each reading of focus as soon
 * as it returns; the state as soon as it is read; the change and the
 * activation again once the capture after each has ended. Each row is
 * printed whole, judged with everything held for it, as soon as it can be
 * judged whole, so a printed verdict is never weaker than the one held.
 * Every capture of speech is judged: there is no capture that is only
 * recorded. `quiet()` waits for VoiceOver to go quiet between the start and
 * the change; it reads no row. Returns the judgements.
 */
export async function walk({
  browser, slug, log, readPhrase, wait, now = Date.now, quiet, focusControl, readFocus, refocus, pressKey,
  readState, previous, activate, next,
}) {
  const cap = (action, ms, onPhrase) => capture({ readPhrase, wait, action, ms, onPhrase, now });
  const holdRow = (key) => (phrases) => log.hold(key, record(browser, `${slug}-${key}`, phrases, heldOf(judgeSoFar(slug, key, phrases), 'the walk did not end')));

  const { phrases: start } = await cap(focusControl, 3000, holdRow('start'));
  const onStart = judgeStart(slug, start);
  log.print(record(browser, `${slug}-start`, start, onStart), 'start');
  await quiet();

  // The change: everything observed of it, held after each observation.
  const focus = { lost: null, atKey: null };
  let change = [];
  let state = null;
  const changeNote = () => {
    const parts = [];
    if (focus.lost === false) parts.push('DOM focus was on the control');
    if (focus.lost === true) {
      parts.push(SLIDERS.includes(slug)
        ? 'DOM focus had left the slider (FL-127)'
        : 'DOM focus had left the control');
      if (focus.atKey !== null && SLIDERS.includes(slug)) parts.push(`given again: ${focus.atKey ? 'on the control' : 'not on the control'} at the key`);
    }
    if (state !== null) parts.push(`then ${tidy(state.count ?? '')}, value "${tidy(state.value ?? '')}"`);
    return parts.length ? `; ${parts.join('; ')}` : '';
  };
  const changeRecord = (judged) => record(browser, `${slug}-change`, change, judged, changeNote());
  const holdChange = () => log.hold('change', changeRecord(heldOf(judgeAct(slug, 'change', change, { focus, state }), 'the walk did not end')));
  ({ phrases: change } = await cap(async () => {
    focus.lost = !(await readFocus());
    holdChange();
    if (focus.lost && SLIDERS.includes(slug)) {
      await refocus();
      focus.atKey = Boolean(await readFocus());
    } else {
      focus.atKey = !focus.lost;
    }
    holdChange();
    await pressKey(changeKey(slug));
  }, 3000, (sofar) => {
    change = sofar;
    holdChange();
  }));
  state = await readState();
  holdChange();

  const { phrases: back } = await cap(previous, 2000, (sofar) => {
    holdRow('back')(sofar);
    holdChange();
  });
  const onBack = judgeBack(slug, back);
  log.print(record(browser, `${slug}-back`, back, onBack), 'back');
  const onChange = judgeAct(slug, 'change', change, { focus, state, live: onBack });
  log.print(changeRecord(onChange), 'change');

  // good-radio: VoiceOver's own activation, on the radio button the move
  // back reached. Its liveness is the first move after it.
  let onActivate = null;
  let activation = [];
  let after = null;
  const activateRecord = (judged) => record(browser, `${slug}-activate`, activation, judged,
    after === null ? '' : `; then ${tidy(after.count ?? '')}, value "${tidy(after.value ?? '')}"`);
  const holdActivate = () => log.hold('activate', activateRecord(heldOf(judgeAct(slug, 'activate', activation, { state: after }), 'the walk did not end')));
  if (activates(slug)) {
    ({ phrases: activation } = await cap(activate, 3000, (sofar) => {
      activation = sofar;
      holdActivate();
    }));
    holdActivate();
    after = await readState();
    holdActivate();
  }

  const moves = [];
  for (let i = 0; i < MOVES[slug]; i++) {
    const { phrases } = await cap(next, 2000, (sofar) => holdMoves({ browser, slug, moves: [...moves, sofar], open: true, log }));
    moves.push(phrases);
    holdMoves({ browser, slug, moves, log });
    if (i === 0 && activates(slug)) {
      onActivate = judgeAct(slug, 'activate', activation, { state: after, live: judgeRow(phrases, FORMS[slug].moves[0], 'move 1') });
      log.print(activateRecord(onActivate), 'activate');
    }
  }
  const onMoves = judgeMoves(slug, moves);
  log.print(movesRecord(browser, slug, moves, onMoves), 'moves');
  log.done();
  return { onStart, onChange, onBack, onActivate, onMoves };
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
 * One row's log record, `F18VO <browser> <key> [verdict <status>] | <what
 * was heard> (<verdict>: <reason>)`, the status a field before the
 * separator, as C16's and F17's.
 */
export const record = (browser, key, phrases, judged, extra = '') =>
  `F18VO ${browser} ${key} [verdict ${status(judged)}] | ${shownOf(phrases)}${extra} (${judged.verdict}: ${judged.reason})`;

export const movesRecord = (browser, slug, moves, judged) =>
  `F18VO ${browser} ${slug}-moves [verdict ${status(judged)}] | ${moves.map((m, i) => `move ${i + 1}: ${shownOf(m)}`).join('; ') || '(no moves)'} (${judged.verdict}: ${judged.reason})`;

/**
 * The record of an attempt that stopped before its walk ended. Its reason
 * is one of two fixed phrases, never the error's own text, which can quote
 * what VoiceOver or the page said.
 */
export const abortedRecord = (browser, slug, error) =>
  `F18VO ${browser} ${slug} [aborted] | ${/timeout|timed out/i.test(String(error?.message ?? error)) ? 'a step timed out' : 'a step failed'} before the walk ended`;

// How web_tests/vo/i07_adjustable_vo.spec.js runs and judges what
// VoiceOver says in each example of I07 Adjustable. Kept apart from the
// spec, with no VoiceOver and no browser, so that
// tool/test_voiceover_web_i07.py can run the same walk and judges with
// stand-ins that say chosen phrases and fail at any step. The capture and
// the judges come from F18's (web_tests/vo/f18_vo_walks.js), whose sliders
// give the same rows; the speech between captures is judged as F15's.
//
// The walk of one example, in order:
//   start     the element START names given DOM focus, which VoiceOver's
//             cursor follows: the slider's input; in bad-no-adjust, which
//             has nothing to focus, the button after it, "Smaller";
//   change    sliders only: where DOM focus is, read; then the Right arrow.
//             DOM focus may have left the input (VoiceOver's moves send
//             pointer events, after which the input is disabled for half a
//             second and loses focus, FL-127): the record says so, and
//             focus is given again and read again before the key, with no
//             pause, in which it could leave again. VoiceOver may read the
//             slider for that, with its value from before the key: such a
//             reading is marked, and is not the change's (judgeChange);
//   state     sliders only: the "Changes:" line, the input's
//             aria-valuetext, and whether the key arrived with the enabled
//             input as its target, read in one browser call;
//   back      one VO-Left, which also shows that the capture of the change
//             was live: it must read the page's own speech (FORMS), not
//             only a hint or a notification. In bad-no-adjust it reaches
//             the setting itself;
//   moves     VO-Right, MOVES[slug] times, to the change count.
// The phrase Guidepup logged for a VO move is taken as the first one heard,
// then the poll goes on. It can be a stale one. @guidepup/playwright starts
// VoiceOver with the "initial" capture, with which Guidepup reads
// VoiceOver's last phrase once, 50 ms after the move, and logs it unless it
// is the phrase Guidepup itself logged last (VoiceOverClient.js,
// #pollForSpokenPhrases). It logs nothing for a focus or a key it did not
// send, so what was said after those, or a hint, is logged again as the
// next move's if VoiceOver has not spoken by then. A logged phrase that is
// the one from before the move is therefore never dropped (VoiceOver may
// have said it again, at the wrong place) and never lets a row be right
// (nothing may have been said): the row is wrong if what follows shows it,
// else incomplete. So is a hint of the row before, which can come between
// the read before the move and the move, whether Guidepup logged it or,
// where Guidepup logged nothing (its one read was its own last phrase, or
// failed), the poll reads it before anything else. A poll that reads the
// unchanged phrase is left out: it is a read, not something said.
//
// What VoiceOver says after a capture has ended belongs to that row: while
// the walk waits for quiet after the start, at the read before the next
// action, and at one more read after the last move. Late speech can make
// its row worse, and never supplies an announcement the row missed. A
// capture that was wrong when it ended, silent or not, stays wrong whatever
// is said later: a notification after it does not make it "record again".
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
 * nothing changed. START_VALUE goes with a count of 0 in every example.
 */
export const START_VALUE = 'Medium';
export const STATE = {
  'good-material': { count: 'Changes: 1', value: 'Large' },
  'good-cupertino': { count: 'Changes: 1', value: 'Large' },
  'bad-stuck-step': { count: 'Changes: 0', value: 'Medium' },
  'bad-next-value': { count: 'Changes: 1', value: 'Large' },
};

/**
 * The forms of each row of each example. `forms` are the whole phrases that
 * announce the row's place, one of which must be among the phrases heard;
 * `hints` the whole phrases of VoiceOver's own usage hint, accepted in that
 * row and nowhere else, and never counted as the announcement.
 *
 * NOT YET RECORDED: these are the forms F18's, F10's and F12's web
 * recordings heard for the same widgets, with I07's words. I07's first
 * recording is to confirm or correct each row's announcement.
 *
 * The hints on a button, a text and a group have two forms each, without
 * and with ", inside of web content": committed recordings hold both, and
 * the form changes between attempts of one row (F12's round 1, C11, C16).
 * Both stay whichever a recording hears. No recording has the second for a
 * slider, so it is not allowed there. A group has three more, also hints
 * only: with "To interact with items in this group", in both forms (I03,
 * I08; C09 without "inside of web content"), and "You are currently in a
 * group." (docs/evidence/probes/f13/web-voiceover-first-recording-popup.md).
 * Not allowed: "You are currently on a button, group". "X button, group"
 * was recorded in S13 bad-role-on-standard, a button inside a button, and
 * F09 bad-tile-not-merged, as well as S06 good-cupertino, so it can mark a
 * real fault.
 */
const INSIDE = ', inside of web content.';
const LEAVE = ' To exit this web area, press Control-Option-Shift-Up Arrow.';
const INTERACT = ' To interact with items in this group, press Control-Option-Shift-Down Arrow.';
const CLICK = ' To click this button, press Control-Option-Space.';
const HINT = {
  slider: ['You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.'],
  group: [
    'You are currently on a group.', `You are currently on a group${INSIDE}${LEAVE}`,
    `You are currently on a group.${INTERACT}`, `You are currently on a group${INSIDE}${INTERACT}${LEAVE}`,
    'You are currently in a group.',
  ],
  text: ['You are currently on a selectable text.', `You are currently on a selectable text${INSIDE}${LEAVE}`],
  button: [`You are currently on a button.${CLICK}`, `You are currently on a button${INSIDE}${CLICK}${LEAVE}`],
};

const row = (forms, hints) => ({ forms, hints });

const button = (name) => row([`${name} button`], HINT.button);
const count = (n) => row([`Changes: ${n}`], HINT.text);

/** The rows of a slider named "Text size", read as Medium and then as `after`, with the rows `rest` after it. */
const slider = (after, rest) => ({
  start: row(['Medium slider Text size group'], HINT.slider),
  change: row([`${after} slider`], HINT.slider),
  back: row(['Text size group'], HINT.group),
  moves: [
    row([`${after} slider`], HINT.slider),
    row(['end of Text size group'], HINT.group),
    ...rest,
  ],
});

export const FORMS = {
  'good-material': slider('Large', [count(1)]),
  'good-cupertino': slider('Large', [button('Smaller'), button('Larger'), count(1)]),
  // The defect: still Medium after the key. Where focus had to be given
  // again, the change's own speech is not required, and the unchanged value
  // is heard at the first move (judgeChange).
  'bad-stuck-step': slider('Medium', [count(0)]),
  // The defect: text, with no "slider".
  'bad-no-adjust': {
    // The first control given focus is read with the example screen's own
    // unnamed group in some runs and without it in others (F12, F16): here,
    // and at no later stop.
    start: row(['Smaller button', 'Smaller button group'], HINT.button),
    back: row(['Text size Medium'], HINT.text),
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
    if (isOneOf(p, row.forms) || isOneOf(p, row.hints)) continue;
    return wrong(`${what}: "${tidy(p)}" is none of ${formsOf([...row.forms, ...row.hints])}`);
  }
  return spoiled(phrases);
}

/**
 * What was heard of a row: `stale`, the phrases logged for its command that
 * may have been said before it; `phrases`, those said in its capture; and
 * `late`, those said after the capture ended.
 */
export const heardNothing = () => ({ stale: [], phrases: [], late: [] });

/** What is already final in a row's capture and its late speech (faults). */
const faultsOf = (heard, row, what) => faults([...heard.phrases, ...heard.late], row, what);

/**
 * Judges a complete capture of a row, first by itself, then with what was
 * said after it (`late`). A capture that is wrong by itself, silence
 * included, stays wrong whatever is said later, a notification too; late
 * speech can only make the verdict worse (faults).
 *
 * By itself: nothing final wrong (faults), and one of the row's `forms`
 * among the phrases heard. Where it is missing, a capture that heard only the
 * row's hint is incomplete (the reader missed the announcement, record
 * again), and one that heard nothing is wrong. With a stale phrase the row
 * is never right: wrong where nothing at all followed it and it is not the
 * row's own speech, since VoiceOver then either said that or said nothing;
 * else incomplete.
 */
export function judgeRow(heard, row, what) {
  const alone = judgeCapture(heard, row, what);
  if (isWrong(alone)) return alone;
  return faultsOf(heard, row, what) ?? alone;
}

/** judgeRow's first half: the finished capture by itself, late speech left out. */
function judgeCapture(heard, row, what) {
  const f = faults(heard.phrases, row, what);
  if (f) return f;
  const said = pageSpeech(heard.phrases);
  const own = [...row.forms, ...row.hints];
  if (heard.stale.length) {
    if (said.length === 0 && !heard.stale.some((p) => isOneOf(p, own))) {
      return wrong(`${what}: nothing was said but "${heard.stale[0]}", from before it or again`);
    }
    return incomplete(`${what}: "${heard.stale[0]}" was logged for the move, which may be from before it or said again: record again`);
  }
  if (said.length === 0) return wrong(`${what}: nothing was said`);
  if (!said.some((p) => isOneOf(p, row.forms))) {
    if (said.every((p) => isOneOf(p, row.hints))) return incomplete(`${what}: only VoiceOver's hint was heard, record again`);
    return wrong(`${what}: none of ${formsOf(row.forms)} was read`);
  }
  return right(`${what}: ${formsOf(row.forms)}`);
}

const WHAT = { start: 'the start', change: 'the change', back: 'the move back' };

export const judgeStart = (slug, heard) => judgeRow(heard, FORMS[slug].start, WHAT.start);
export const judgeBack = (slug, heard) => judgeRow(heard, FORMS[slug].back, WHAT.back);

/** The number in a "Changes: N" line, or null. */
const countOf = (line) => {
  const m = /^Changes: (\d+)$/.exec(tidy(line ?? ''));
  return m ? Number(m[1]) : null;
};

/** The slider of `slug` read with its value from before the key: alone, or with its group as at the start. */
const oldReadings = (slug) => [`${START_VALUE} slider`, ...FORMS[slug].start.forms];

/**
 * Which phrases of the change, captured and then late, are such an old
 * reading in a place where it can be one: before any phrase of the
 * change's own. In bad-stuck-step the old reading is also the change's own
 * phrase, and nothing tells the two apart.
 */
function oldAt(slug, heard) {
  const all = [...heard.phrases, ...heard.late];
  const old = oldReadings(slug);
  const own = FORMS[slug].change.forms.filter((form) => !isOneOf(form, old));
  const first = all.findIndex((p) => isOneOf(p, own));
  return all.map((p, i) => isOneOf(p, old) && (first < 0 || i < first));
}

/** `heard` with the phrases `drop` marks (as oldAt) left out. */
function without(heard, drop) {
  const n = heard.phrases.length;
  return {
    ...heard,
    phrases: heard.phrases.filter((_, i) => !drop[i]),
    late: heard.late.filter((_, i) => !drop[n + i]),
  };
}

/**
 * Judges the change (the Right arrow on a slider): its speech (`heard`),
 * and what was observed with it:
 *   focus  where DOM focus was: `lost`, whether it had left the input when
 *          read before the key; `atKey`, whether it was on the input when
 *          the key was pressed (null: no key pressed yet);
 *   state  the "Changes:" line, the value, and `arrived`, whether the key
 *          arrived with the enabled input as its target, read once after
 *          the capture (null: not read yet);
 *   live   the verdict of the move back after it, which shows the capture
 *          was live only if it read the page as measured (null: not ended).
 * Final wrong, in any order of arrival and wherever the key went: a phrase
 * that is none of the forms; more changes than STATE's; a value that
 * contradicts the count read with it. Fewer changes is final wrong only if
 * the key arrived, and then whatever the reading of focus before it said:
 * the key's own target is the better witness. A key pressed with DOM focus
 * elsewhere, or one that did not arrive, is a delivery failure, and
 * incomplete: also for bad-stuck-step, whose right state, nothing changed,
 * is then no evidence.
 * So is a finished capture without the change's speech, once the move back
 * has shown that it was live. Then a notification spoils it, in the capture
 * or after it; then anything not yet observed is incomplete; then right.
 *
 * The slider read with its value from before the key (oldAt), before the
 * change's own phrase, is no fault in two cases, and is never the change's
 * speech. One: focus had left and was given again (`focus.lost`), which
 * VoiceOver may read out. Two: the key is not known to have arrived, since
 * it is then correct speech for a slider that has not changed. Once the
 * key arrived, the old value alone is wrong.
 *
 * bad-stuck-step with focus given again: its own phrase and that reading
 * are the same words, so no speech there shows anything of the key. It is
 * judged by its state alone (the key arrived, no change, the value as it
 * was) and a live move back; silence is no fault, and any phrase but the
 * old reading and the hint is wrong. The unchanged value is heard after
 * the key at the first move.
 */
export function judgeChange(slug, heard, { focus = { lost: null, atKey: null }, state = null, live = null } = {}) {
  const row = FORMS[slug].change;
  const what = WHAT.change;
  const old = oldAt(slug, heard);
  const stateOnly = focus.lost === true && isOneOf(row.forms[0], oldReadings(slug));
  // Its own phrases: without the old readings that are no fault here.
  const own = focus.lost === true || state?.arrived !== true ? without(heard, old) : heard;
  const f = faultsOf(own, row, what);
  if (f && isWrong(f)) return f;
  if (state !== null) {
    const want = STATE[slug];
    const n = countOf(state.count);
    const expected = countOf(want.count);
    if (n === null) return wrong(`${what}: the line reads "${tidy(state.count ?? '')}", not a count of changes`);
    if (n > expected) return wrong(`${what}: the line reads "${tidy(state.count)}", more changes than ${expected}`);
    const value = n === expected ? want.value : START_VALUE;
    if (tidy(state.value ?? '') !== value) return wrong(`${what}: the value reads "${tidy(state.value ?? '')}" with "${tidy(state.count)}", not "${value}"`);
    if (state.arrived === true && n < expected) return wrong(`${what}: the line reads "${tidy(state.count)}": nothing changed`);
    if (focus.atKey === false) {
      return incomplete(`${what}: the line reads "${tidy(state.count)}", and the key was pressed with DOM focus off the slider: record again`);
    }
    if (state.arrived !== true) return incomplete(`${what}: the line reads "${tidy(state.count)}", and the key did not arrive at the slider: record again`);
  }
  // The finished capture by itself, before a late notification is looked at.
  const alone = own.phrases.length === 0 && heard.phrases.length > 0
    ? wrong(`${what}: only the value from before the key was read, "${heard.phrases[0]}"`)
    : judgeCapture(own, row, what);
  if (state !== null && live?.verdict === 'right' && !stateOnly && isWrong(alone)) return alone;
  if (f) return f;
  if (focus.atKey === null) return incomplete(`${what}: the key was not pressed`);
  if (state === null) return incomplete(`${what}: the state was not read`);
  if (live === null) return incomplete(`${what}: ${tidy(state.count)}; the capture after it did not end`);
  if (live.verdict !== 'right') return incomplete(`${what}: the capture after it did not read the page as measured (${live.verdict}), so this capture is not shown to be live`);
  if (stateOnly) {
    return right(`${what}, by its state alone: the key arrived, ${tidy(state.count)}, value "${tidy(state.value)}"; focus had been given again, so speech after the key was not shown`);
  }
  return alone;
}

/**
 * Judges the moves (each what was heard of it), each against its place's
 * row, in order. With `lastOpen`, the last move is a capture still running,
 * judged only for what is already final. Any wrong move makes the moves
 * wrong; else a notification spoils them; else any move incomplete (one
 * that heard only a hint, or logged a stale phrase), fewer moves than MOVES, or an open move, is
 * incomplete. Only then right.
 */
export function judgeMoves(slug, moves, { lastOpen = false } = {}) {
  const rows = FORMS[slug].moves;
  const judged = moves.map((move, k) => {
    const what = `move ${k + 1}`;
    if (k >= rows.length) return wrong(`${what}: more moves than measured`);
    if (lastOpen && k === moves.length - 1) return faultsOf(move, rows[k], what) ?? incomplete(`${what} did not end`);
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
export function judgeSoFar(slug, key, heard) {
  const what = WHAT[key];
  return faultsOf(heard, FORMS[slug][key], what) ?? incomplete(`${what}: the capture did not end: ${shownOf(heard)}`);
}

/** What is held for an attempt that stops: a wrong or spoiled verdict as it is, anything else incomplete. */
const heldOf = (judged, why) => (judged.verdict === 'wrong' ? judged : incomplete(`${why}: ${judged.reason}`));

/**
 * Reads the last phrase with `readPhrase()` (before), which `onBefore` is
 * told of before anything else is awaited, runs `action`, then reads it and
 * awaits `wait()` in turn until `ms` have passed (by `now`). `action` may
 * return `{ heard }`, the phrases Guidepup logged for a VO move: one that
 * is the phrase from before the action, or one of `earlier` (the hints of
 * the row before), is stale (see the top of this file); any other is the
 * first said. One of `earlier` that the poll reads before anything else
 * was said is stale too. Returns { stale, phrases, late, last }: `phrases`, each that
 * differs from the one before it, so that of the poll's reads only the
 * unchanged phrase from before the action is left out, and speech that
 * moves on and comes back to it is kept; `late`, none yet; `last`, the last
 * phrase read. `onHeard({ stale, phrases, late })` is called on every new
 * phrase, synchronously, before the next wait or read.
 */
export async function capture({
  readPhrase, wait, action, ms, earlier = [], onBefore = () => {}, onHeard = () => {}, now = Date.now,
}) {
  const before = tidy(await readPhrase());
  onBefore(before);
  const done = (await action()) ?? {};
  const got = heardNothing();
  let last = before;
  const add = (list, phrase) => {
    list.push(phrase);
    last = phrase;
    onHeard({ stale: [...got.stale], phrases: [...got.phrases], late: [] });
  };
  for (const raw of done.heard ?? []) {
    const phrase = tidy(raw ?? '');
    if (phrase === '') continue;
    add(phrase === before || isOneOf(phrase, earlier) ? got.stale : got.phrases, phrase);
  }
  const end = now() + ms;
  while (now() < end) {
    const phrase = tidy((await readPhrase()) ?? '');
    if (phrase !== '' && phrase !== last) {
      add(got.phrases.length === 0 && isOneOf(phrase, earlier) ? got.stale : got.phrases, phrase);
    }
    await wait();
  }
  return { ...got, last };
}

/**
 * The walk of one example, as the spec runs it with VoiceOver and the page
 * (passed in, so that tool/test_voiceover_web_i07.py can run the same walk
 * with stand-ins that fail at any step): `focusStart` (start); `quiet`; on
 * a slider `readFocus`, `refocus` (if focus had left), `readFocus` again,
 * `pressKey` (change) and `readState`; `previous` (back); then `next`
 * MOVES[slug] times. `readFocus` and `readState` are each one browser call
 * (pageReaders). `quiet(onPhrase)` waits for VoiceOver to go quiet after
 * the start, and hands on each phrase it reads.
 *
 * Every observation is judged and held before the next await: each capture
 * on every new phrase and again when it ends; each reading of focus as soon
 * as it returns; the state as soon as it is read; the change again once the
 * move back has ended; and each phrase said after a capture ended, with the
 * row of that capture. A row is printed whole once nothing more can be
 * heard of it: the start and the move back at the read before the next
 * action; the change, whose late speech was heard before the move back,
 * when that has ended; the moves after one more read. So a printed verdict
 * is never weaker than the one held. Returns the judgements.
 */
export async function walk({
  browser, slug, log, readPhrase, wait, now = Date.now, quiet, focusStart, readFocus, refocus, pressKey,
  readState, previous, next,
}) {
  const forms = FORMS[slug];
  // The last phrase read; and the row whose capture ended last: `onLate`
  // takes each phrase said since, `settle` prints the row.
  let last = null;
  let onLate = () => {};
  let settle = () => {};
  const hear = (raw) => {
    const phrase = tidy(raw ?? '');
    if (phrase === '' || phrase === last) return;
    last = phrase;
    onLate(phrase);
  };
  const cap = async (action, ms, onHeard, after = null, row = null) => {
    const { last: end, ...heard } = await capture({
      readPhrase, wait, action, ms, now, onHeard,
      earlier: after ? after.hints.filter((h) => !isOneOf(h, row.hints)) : [],
      onBefore: (phrase) => {
        hear(phrase);
        settle();
        onLate = () => {};
        settle = () => {};
      },
    });
    last = end;
    return heard;
  };

  // A row judged by its speech alone, start or back.
  const plain = async (key, action, ms, judge, after) => {
    const hold = (heard, judged) => log.hold(key, record(browser, `${slug}-${key}`, heard, heldOf(judged, 'the walk did not end')));
    const done = { heard: null, judged: null };
    done.heard = await cap(action, ms, (sofar) => hold(sofar, judgeSoFar(slug, key, sofar)), after, forms[key]);
    const again = () => {
      done.judged = judge(slug, done.heard);
      hold(done.heard, done.judged);
    };
    again();
    onLate = (phrase) => {
      done.heard.late.push(phrase);
      again();
    };
    settle = () => log.print(record(browser, `${slug}-${key}`, done.heard, done.judged), key);
    return done;
  };

  const start = await plain('start', focusStart, 3000, judgeStart, null);
  await quiet(hear);

  // The change: everything observed of it, held after each observation.
  const focus = { lost: null, atKey: null };
  let change = heardNothing();
  let state = null;
  const changeNote = () => {
    const parts = [];
    if (focus.lost === false) parts.push('DOM focus was on the slider');
    if (focus.lost === true) {
      parts.push('DOM focus had left the slider (FL-127)');
      if (focus.atKey !== null) parts.push(`given again: ${focus.atKey ? 'on the slider' : 'not on the slider'} at the key`);
    }
    if (state !== null) {
      parts.push(`the key ${state.arrived === true ? 'arrived' : 'did not arrive'}`);
      parts.push(`then ${tidy(state.count ?? '')}, value "${tidy(state.value ?? '')}"`);
    }
    return parts.length ? `; ${parts.join('; ')}` : '';
  };
  const changeRecord = (judged) => record(browser, `${slug}-change`, change, judged, changeNote(), focus.lost === true ? oldAt(slug, change) : []);
  const holdChange = () => log.hold('change', changeRecord(heldOf(judgeChange(slug, change, { focus, state }), 'the walk did not end')));
  if (changes(slug)) {
    change = await cap(async () => {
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
    });
    onLate = (phrase) => {
      change.late.push(phrase);
      holdChange();
    };
    state = await readState();
    holdChange();
  }

  const back = await plain('back', previous, 2000, judgeBack, changes(slug) ? forms.change : forms.start);
  let onChange = null;
  if (changes(slug)) {
    // The move back as its capture read it: speech after that does not
    // undo that the capture was live.
    onChange = judgeChange(slug, change, { focus, state, live: back.judged });
    log.print(changeRecord(onChange), 'change');
  }

  const moves = [];
  for (let i = 0; i < MOVES[slug]; i++) {
    const move = await cap(next, 2000, (sofar) => holdMoves({ browser, slug, moves: [...moves, sofar], open: true, log }),
      i === 0 ? forms.back : forms.moves[i - 1], forms.moves[i]);
    moves.push(move);
    holdMoves({ browser, slug, moves, log });
    onLate = (phrase) => {
      move.late.push(phrase);
      holdMoves({ browser, slug, moves, log });
    };
  }
  hear(await readPhrase());
  const onMoves = judgeMoves(slug, moves);
  log.print(movesRecord(browser, slug, moves, onMoves), 'moves');
  log.done();
  return { onStart: start.judged, onChange, onBack: back.judged, onMoves };
}

/**
 * The walk's two readings of the page, for Playwright's `page`, each one
 * browser call. `readFocus` says where DOM focus is, and listens, once, for
 * the next key: whether it arrives as CHANGE_KEY with the slider's input,
 * enabled, as its target. `readState` gives the "Changes:" line, the
 * input's aria-valuetext, and what the listener saw. Tested without
 * VoiceOver in web_tests/i07_adjustable.spec.js.
 */
export const pageReaders = (page, slug) => ({
  readFocus: () => page.evaluate(({ id, key }) => {
    const input = () => document.querySelector(`[flt-semantics-identifier="${id}"]`)?.querySelector('input[type="range"]');
    window.i07Arrived = false;
    if (window.i07Listener) window.removeEventListener('keydown', window.i07Listener, true);
    window.i07Listener = (e) => {
      window.i07Arrived = e.key === key && e.target === input() && !e.target.disabled;
    };
    window.addEventListener('keydown', window.i07Listener, { capture: true, once: true });
    return input() !== undefined && input() === document.activeElement;
  }, { id: `i07-${slug}-size`, key: CHANGE_KEY }),
  readState: () => page.evaluate((s) => {
    const q = (id) => document.querySelector(`[flt-semantics-identifier="${id}"]`);
    const input = q(`i07-${s}-size`)?.querySelector('input[type="range"]');
    return {
      count: q(`i07-${s}-count`)?.textContent ?? '',
      value: input?.getAttribute('aria-valuetext') ?? '(no slider)',
      arrived: window.i07Arrived === true,
    };
  }, slug),
});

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

/**
 * How a stale phrase, one heard after its row's capture ended, and the
 * slider's old value where focus was given again, are shown in a record.
 */
export const STALE = '[as before] ';
export const LATE = '[late] ';
export const AGAIN = '[focus given again] ';

/** `again` marks the phrases, captured and then late, shown with AGAIN. */
const shownOf = ({ stale, phrases, late }, again = []) => [
  ...stale.map((p) => STALE + tidy(p)),
  ...phrases.map((p, i) => (again[i] ? AGAIN : '') + tidy(p)),
  ...late.map((p, i) => LATE + (again[phrases.length + i] ? AGAIN : '') + tidy(p)),
].join(' / ') || '(nothing new)';

/**
 * One row's log record, `I07VO <browser> <key> [verdict <status>] | <what
 * was heard> (<verdict>: <reason>)`, the status a field before the
 * separator, as F18's.
 */
export const record = (browser, key, heard, judged, extra = '', again = []) =>
  `I07VO ${browser} ${key} [verdict ${status(judged)}] | ${shownOf(heard, again)}${extra} (${judged.verdict}: ${judged.reason})`;

export const movesRecord = (browser, slug, moves, judged) =>
  `I07VO ${browser} ${slug}-moves [verdict ${status(judged)}] | ${moves.map((m, i) => `move ${i + 1}: ${shownOf(m)}`).join('; ') || '(no moves)'} (${judged.verdict}: ${judged.reason})`;

/**
 * The record of an attempt that stopped before its walk ended. Its reason
 * is one of two fixed phrases, never the error's own text, which can quote
 * what VoiceOver or the page said.
 */
export const abortedRecord = (browser, slug, error) =>
  `I07VO ${browser} ${slug} [aborted] | ${/timeout|timed out/i.test(String(error?.message ?? error)) ? 'a step timed out' : 'a step failed'} before the walk ended`;

// How web_tests/vo/i07_adjustable_vo.spec.js runs and judges what
// VoiceOver says in each example of I07 Adjustable. Kept apart from the
// spec, with no VoiceOver and no browser, so that
// tool/test_voiceover_web_i07.py can run the same walk and judges with
// stand-ins that say chosen phrases and fail at any step. The judges come
// from F18's (web_tests/vo/f18_vo_walks.js), whose sliders give the same
// rows; late speech is judged as F15's.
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
// Before each of them, and once after the last, the walk waits for
// VoiceOver's hint for the stop before, or a limit (speech_end.js).
// Only the key, where focus was given again, follows at once.
// listener.js listens throughout, beside whatever the walk awaits. A row is
// an action, a time listened for from its end, and a closing read. Its
// phrases are those read from its action on; those after its closing read,
// until the next row's action or the end of the walk, are late: they can
// make their row worse, and never supply an announcement it missed. Only its
// hint counts, for a row that had heard nothing when it closed, as if it had
// come in time; so silence is final once the wait after the row is over. A
// row that heard something wrong stays wrong whatever is said later: a
// notification does not make it "record again".
//
// The first thing heard can be the hint of the row before. It is shown,
// marked, and not judged: it can make its row neither right nor wrong.
//
// Every phrase is judged alone and whole: it must be exactly one of the
// forms its place permits (FORMS). Nothing is taken out of a phrase first:
// a VoiceOver hint is accepted only in a row that lists it. A macOS
// notification read alone is not the page's speech, and makes the row
// incomplete (record again); one read together with page speech spoils it.
// What is definitively wrong (a phrase, a state read) is final: no later
// notification, hint or failure makes it anything else.

import { withListener } from './listener.js';
import { speechEnd } from './speech_end.js';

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
 * Heard in I07's recording (2026-12-25, Chromium;
 * docs/evidence/I07/voiceover-web.md), at each kind of stop, the hints in
 * their short form:
 *   start    "Medium slider Text size group"; in bad-no-adjust "Smaller
 *            button group";
 *   change   "Large slider"; in bad-stuck-step only "Medium slider", for
 *            giving focus again;
 *   back     "Text size group"; in bad-no-adjust "Text size Medium";
 *   moves    "Large slider" or "Medium slider", "end of Text size group",
 *            "Smaller button", "Larger button", "Changes: 1" or "Changes: 0".
 *
 * The new value alone, "Large", was heard once in each of the two failed
 * recordings before it (docs/evidence/probes/i07/). It is how VoiceOver may
 * announce a change while its cursor stays on the slider: the person hears
 * what the row is about, and the start and the first move are judged for the
 * role. So it is allowed in the change of the three examples the key
 * changes, and nowhere else. The state must show the change too
 * (judgeChange). The old value alone is wrong, in bad-stuck-step as well.
 *
 * Allowed, and not heard in that recording:
 * - "Smaller button" at bad-no-adjust's start: F12 and F16 were each
 *   recorded once with their first control read so, and once with "group"
 *   after it (F12's round 1 is in docs/evidence/probes/f12/, and F16's two
 *   are told of in docs/evidence/probes/f16/web_opener_group.txt).
 * - "dimmed slider" beside "slider", as in F11: F10's recording read every
 *   Flutter slider in Chromium so, at the same kind of stop, and F18's and
 *   I07's none. It is a real fault, an enabled slider called unavailable: a
 *   Flutter slider's input is disabled for half a second after any pointer
 *   event, and VoiceOver's moves send some (FL-127). It is not of this
 *   technique's making, in the good examples or the bad ones. The record
 *   has the words as heard.
 * - "Medium slider" as bad-stuck-step's change with DOM focus kept: focus
 *   had left the slider before every key of the recording. The first move
 *   read the same words after the key.
 * - The old reading with its group, "Medium slider Text size group", for
 *   giving focus again: heard at the start, for the same action.
 * - The hints with ", inside of web content" on a button, a text and a
 *   group: other committed recordings hold them, and the form changes
 *   between attempts of one row (F12's round 1, C11, C16). None has it for
 *   a slider, so it is not allowed there.
 * - A group's three other hints: with "To interact with items in this
 *   group", in both forms (I03, I08; C09 without "inside of web content"),
 *   and "You are currently in a group."
 *   (docs/evidence/probes/f13/web-voiceover-first-recording-popup.md).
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

/** A slider read with `value`, and what follows it: also "dimmed" (FL-127). */
const sliderForms = (value, then = '') => [`${value} slider${then}`, `${value} dimmed slider${then}`];
const button = (name) => row([`${name} button`], HINT.button);
const count = (n) => row([`Changes: ${n}`], HINT.text);

/** The rows of a slider named "Text size", read as Medium and then as `after`, with the rows `rest` after it. */
const slider = (after, rest) => ({
  start: row(sliderForms('Medium', ' Text size group'), HINT.slider),
  // The new value alone too, where the key gives one.
  change: row([...sliderForms(after), ...(after === START_VALUE ? [] : [after])], HINT.slider),
  back: row(['Text size group'], HINT.group),
  moves: [
    row(sliderForms(after), HINT.slider),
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
    // unnamed group in some recordings and without it in others: here, and
    // at no later stop.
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
 * What was heard of a row: `standing`, VoiceOver's last phrase as read
 * before its action; `before`, the hint of the row before, where that came
 * first; `phrases`, what was said in its capture; `late`, what was said
 * after the capture ended; and `over`, whether nothing more can be heard of
 * it: the wait after it has ended.
 */
export const heardNothing = () => ({ standing: '', before: [], phrases: [], late: [], over: false });

/**
 * `heard`, for a row in whose capture the page said nothing, and of which
 * the first thing heard later was its own hint, as it would be had that hint
 * come in time; any other as it is.
 */
function inTime(heard, row) {
  const at = heard.late.findIndex((p) => !isNotification(p));
  if (pageSpeech(heard.phrases).length > 0 || at < 0 || !isOneOf(heard.late[at], row.hints)) return heard;
  return { ...heard, phrases: [...heard.phrases, ...heard.late.slice(0, at + 1)], late: heard.late.slice(at + 1) };
}

/** What is already final in a row's capture and its late speech (faults). */
const faultsOf = (heard, row, what) => faults([...heard.phrases, ...heard.late], row, what);

/**
 * Judges a complete capture of a row, first by itself, then with what was
 * said after it (`late`). A capture that is wrong by itself stays wrong
 * whatever is said later, a notification too; late speech can only make the
 * verdict worse (faults). Silence is wrong only once the row is `over`, and
 * not if its hint came late (inTime).
 *
 * By itself: nothing final wrong (faults), and one of the row's `forms`
 * among the phrases heard. Where it is missing, a capture that heard only the
 * row's hint is incomplete (the reader missed the announcement, record
 * again), and one that heard nothing is wrong. But after a hint that this
 * row gives too, silence is incomplete: if the row's words and the empty
 * phrase after them fall between two reads, its hint looks like no change.
 */
export function judgeRow(found, row, what) {
  const heard = inTime(found, row);
  const alone = judgeCapture(heard, row, what);
  if (isWrong(alone)) return alone;
  return faultsOf(heard, row, what) ?? alone;
}

/** judgeRow's first half: the finished capture by itself, late speech left out. */
function judgeCapture(heard, row, what) {
  const f = faults(heard.phrases, row, what);
  if (f) return f;
  const said = pageSpeech(heard.phrases);
  if (said.length === 0) {
    if (!heard.over) return incomplete(`${what}: nothing was heard before the wait after it ended`);
    return heard.before.length === 0 && isOneOf(heard.standing, row.hints)
      ? incomplete(`${what}: nothing new was heard after a hint that this row gives too, record again`)
      : wrong(`${what}: nothing was said`);
  }
  const announced = said.find((p) => isOneOf(p, row.forms));
  if (announced === undefined) {
    if (said.every((p) => isOneOf(p, row.hints))) return incomplete(`${what}: only VoiceOver's hint was heard, record again`);
    return wrong(`${what}: none of ${formsOf(row.forms)} was read`);
  }
  return right(`${what}: "${announced}"`);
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
const oldReadings = (slug) => [...sliderForms(START_VALUE), ...FORMS[slug].start.forms];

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
 * So is a finished capture without the change's speech (but see judgeRow on
 * silence after an equal hint), once the move back has shown that it was
 * live. Then a notification spoils it, in the capture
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
  const own = inTime(focus.lost === true || state?.arrived !== true ? without(heard, old) : heard, row);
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
 * that heard only a hint), fewer moves than MOVES, or an open move, is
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
 * The walk of one example, as the spec runs it with VoiceOver and the page
 * (passed in, so that tool/test_voiceover_web_i07.py can run the same walk
 * with stand-ins that are slow or fail at any step): `click`, on inert
 * text, which puts keyboard focus in the page; `focusStart` (start); on a
 * slider `readFocus`, `refocus` (if focus had left), `readFocus` again,
 * `pressKey` (change) and `readState`; `previous` (back); then `next`
 * MOVES[slug] times. `readFocus` and `readState` are each one browser call
 * (pageReaders); `readPhrase`, `wait` and `now` are listener.js's, and
 * `note` speech_end.js's.
 *
 * Each row begins with speech_end.js's wait, and one more follows the last,
 * so what is said in it is the row before's, late. The change's comes before
 * focus is read, which can have left meanwhile (FL-127). There is none
 * between giving it again and the key: in all three recordings focus had left
 * before every key, so a wait there could lose it once more.
 *
 * Every observation is judged and held at once: each phrase, late or not,
 * with its row; each row again when it closes, and when the wait after it is
 * over; each reading of focus and the state as they return; the change again
 * once the move back has closed.
 * A row is printed whole once nothing more can be heard of it: the start
 * and the move back before the next action; the change, whose late speech
 * was heard before the move back, when that has closed; the moves when the
 * listener has stopped. So a printed verdict is never weaker than the one
 * held. Returns the judgements.
 */
export async function walk({
  browser, slug, log, readPhrase, wait, now = Date.now, note, click, focusStart, readFocus, refocus, pressKey,
  readState, previous, next,
}) {
  const forms = FORMS[slug];
  const end = speechEnd({ readPhrase, now, note });
  // VoiceOver's last phrase as the listener last read it.
  let standing = '';
  const read = async () => {
    const phrase = await end.readPhrase();
    standing = tidy(String(phrase ?? ''));
    return phrase;
  };
  // Until VoiceOver has finished with the last command's stop.
  const finished = (ear) => end.finished(() => ear.quiet(1, 1));
  // Judges the row before again and prints it, once nothing more can be heard of it.
  let settle = () => {};
  /**
   * One row of the listener's, once VoiceOver has finished with the stop
   * before: what is heard goes into `heard`, and `hold` is called on each
   * phrase. `after` is the row before, whose hints, but not `row`'s own,
   * are kept apart where they come first.
   */
  const listen = async (ear, { heard, hold, action, ms, after = null, row = null }) => {
    await finished(ear);
    const earlier = after ? after.hints.filter((h) => !isOneOf(h, row.hints)) : [];
    return ear.row((phrase, late) => {
      const first = heard.phrases.length === 0 && isOneOf(phrase, earlier);
      (late ? heard.late : first ? heard.before : heard.phrases).push(phrase);
      hold();
    }, () => {
      settle();
      settle = () => {};
      heard.standing = standing;
      return action();
    }, ms);
  };

  // A row judged by its speech alone, start or back.
  const plain = async (ear, key, action, ms, judge, after) => {
    const done = { heard: heardNothing(), judged: null };
    let closed = false;
    const hold = () => {
      done.judged = closed ? judge(slug, done.heard) : judgeSoFar(slug, key, done.heard);
      log.hold(key, record(browser, `${slug}-${key}`, done.heard, heldOf(done.judged, 'the walk did not end')));
    };
    await listen(ear, { heard: done.heard, hold, action, ms, after, row: forms[key] });
    closed = true;
    hold();
    settle = () => {
      done.heard.over = true;
      hold();
      log.print(record(browser, `${slug}-${key}`, done.heard, done.judged), key);
    };
    return done;
  };

  // The change: everything observed of it, held after each observation.
  const focus = { lost: null, atKey: null };
  const change = heardNothing();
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
  const changeTheSlider = async () => {
    focus.lost = !(await readFocus());
    holdChange();
    if (focus.lost) {
      await end.command(refocus)();
      focus.atKey = Boolean(await readFocus());
    } else {
      focus.atKey = true;
    }
    holdChange();
    await end.command(pressKey)(CHANGE_KEY);
  };

  const moves = [];
  let onChange = null;
  const { start, back } = await withListener({ readPhrase: read, wait, now }, async (ear) => {
    await end.command(click)();
    const start = await plain(ear, 'start', end.command(focusStart), 3000, judgeStart, null);
    if (changes(slug)) {
      await listen(ear, { heard: change, hold: holdChange, action: changeTheSlider, ms: 3000 });
      settle = () => { change.over = true; };
      state = await readState();
      holdChange();
    }
    const back = await plain(ear, 'back', end.command(previous), 2000, judgeBack, changes(slug) ? forms.change : forms.start);
    if (changes(slug)) {
      // The move back as it closed: speech after that does not undo that
      // the change was heard live.
      onChange = judgeChange(slug, change, { focus, state, live: back.judged });
      log.print(changeRecord(onChange), 'change');
    }
    for (let i = 0; i < MOVES[slug]; i++) {
      const move = heardNothing();
      let open = true;
      const hold = () => holdMoves({ browser, slug, moves, open, log });
      const action = () => {
        moves.push(move);
        return end.command(next)();
      };
      await listen(ear, { heard: move, hold, action, ms: 2000, after: i === 0 ? forms.back : forms.moves[i - 1], row: forms.moves[i] });
      open = false;
      hold();
      settle = () => {
        move.over = true;
        hold();
      };
    }
    await finished(ear);
    return { start, back };
  });
  settle();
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
 * How the hint of the row before, a phrase heard after its row's capture
 * ended, and the slider's old value where focus was given again are shown
 * in a record.
 */
export const BEFORE = '[row before] ';
export const LATE = '[late] ';
export const AGAIN = '[focus given again] ';

/** `again` marks the phrases, captured and then late, shown with AGAIN. */
const shownOf = ({ before, phrases, late }, again = []) => [
  ...before.map((p) => BEFORE + tidy(p)),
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

// How web_tests/vo/f18_rating_control_vo.spec.js runs and judges what
// VoiceOver says in each example of F18 Rating control. Kept apart from the
// spec, with no VoiceOver and no browser, so that
// tool/test_voiceover_web_f18.py can run the same walk with stand-ins that
// fail at any step, and web_tests/f18_rating_control.spec.js can test the
// judges on made-up phrases in CI.
//
// The walk of one example, in order:
//   start   the rating's control given DOM focus, which VoiceOver's cursor
//           follows: the slider, the checked radio button ("3 stars"), or
//           bad-no-value's "4 stars" button;
//   change  one key with DOM focus there: the Right arrow on a slider or a
//           radio button, Enter on the star button;
//   count   the "Changes:" line read from the page;
//   back    one VO-Left, which also shows that the capture of the change
//           was live: it must read the page's own speech (FORMS), not only
//           a hint or a notification;
//   moves   VO-Right, MOVES[slug] times.
//
// Every phrase is judged alone and whole: it must be exactly one of the
// forms its place permits (FORMS), each the speech F18's web recording
// heard there. Nothing is taken out of a phrase first: a VoiceOver hint is
// accepted only where a recording heard it, as a form of that row. A macOS
// notification read alone is not the page's speech, and makes the row
// incomplete (record again); one read together with page speech spoils it.

export const ALL = ['good-slider', 'good-radio', 'bad-percent', 'bad-unlabelled', 'bad-no-value'];
export const SLIDERS = ['good-slider', 'bad-percent', 'bad-unlabelled'];

/** How many VO-Right moves follow the move back, per example. */
export const MOVES = {
  'good-slider': 3,
  'bad-percent': 3,
  'bad-unlabelled': 2,
  'good-radio': 4,
  'bad-no-value': 3,
};

/** The key pressed for the change. */
export const changeKey = (slug) => (slug === 'bad-no-value' ? 'Enter' : 'ArrowRight');

/** The "Changes:" line the change must leave. */
export const CHANGED = 'Changes: 1';

/**
 * The forms of each row of each example, as F18's web recording heard them
 * in Chromium. `forms` are the whole phrases that announce the row's place;
 * `hints` the whole phrases of VoiceOver's own usage hint that a recording
 * heard in that row, accepted there and nowhere else, and never counted as
 * the announcement; `needs`, if set, must be among the phrases heard;
 * `silent` marks a row where no page speech is measured, which then needs
 * the move back to have read the page.
 */
export const FORMS = {
  'good-slider': {
    start: { forms: ['3 of 5 stars slider Rating group'], needs: '3 of 5 stars slider Rating group' },
    change: { forms: ['4 of 5 stars'], needs: '4 of 5 stars' },
    back: { forms: ['Rating group'], needs: 'Rating group' },
    moves: [
      { forms: ['4 of 5 stars slider'], needs: '4 of 5 stars slider' },
      { forms: ['end of Rating group'], needs: 'end of Rating group' },
      { forms: ['Changes: 1'], needs: 'Changes: 1' },
    ],
  },
  'bad-percent': {
    start: { forms: ['60% slider Rating group'], needs: '60% slider Rating group' },
    change: { forms: ['80%'], needs: '80%' },
    back: { forms: ['Rating group'], needs: 'Rating group' },
    moves: [
      { forms: ['80% slider'], needs: '80% slider' },
      { forms: ['end of Rating group'], needs: 'end of Rating group' },
      { forms: ['Changes: 1'], needs: 'Changes: 1' },
    ],
  },
  'bad-unlabelled': {
    start: { forms: ['3 of 5 stars slider'], needs: '3 of 5 stars slider' },
    change: { forms: ['4 of 5 stars'], needs: '4 of 5 stars' },
    back: { forms: ['Rating'], needs: 'Rating' },
    moves: [
      { forms: ['4 of 5 stars slider'], needs: '4 of 5 stars slider' },
      { forms: ['Changes: 1'], needs: 'Changes: 1' },
    ],
  },
  'good-radio': {
    start: { forms: ['3 stars selected radio button 3 of 5 Rating radio group'], needs: '3 stars selected radio button 3 of 5 Rating radio group' },
    change: { forms: ['4 stars selected radio button 4 of 5'], needs: '4 stars selected radio button 4 of 5' },
    back: { forms: ['3 stars radio button 3 of 5'], needs: '3 stars radio button 3 of 5' },
    moves: [
      { forms: ['4 stars selected radio button 4 of 5'], needs: '4 stars selected radio button 4 of 5' },
      { forms: ['5 stars radio button 5 of 5'], needs: '5 stars radio button 5 of 5' },
      { forms: ['end of Rating radio group'], needs: 'end of Rating radio group' },
      { forms: ['Changes: 1'], needs: 'Changes: 1' },
    ],
  },
  'bad-no-value': {
    start: { forms: ['4 stars button'], needs: '4 stars button' },
    change: { forms: [], silent: true },
    back: { forms: ['3 stars button'], needs: '3 stars button' },
    moves: [
      { forms: ['4 stars button'], needs: '4 stars button' },
      { forms: ['5 stars button'], needs: '5 stars button' },
      { forms: ['Changes: 1'], needs: 'Changes: 1' },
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
 * silent row is judged by judgeChange, which also needs the move back.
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

/**
 * Judges the change: its speech (`phrases`), the "Changes:" line read
 * after it (`count`, null while not yet read), and the move back's verdict
 * (`back`, null while that capture has not ended), which shows the capture
 * was live only if it read the page's own speech as measured: a move back
 * that heard only a hint, a notification or nothing leaves the change
 * incomplete. Speech that is final wrong is wrong first, whatever is read
 * after, so the walk holds it before it reads the line. A line that does
 * not read the change is incomplete, never wrong: the key may not have
 * reached the page, which the tree tests show it does.
 */
export function judgeChange(slug, phrases, count, back) {
  const row = FORMS[slug].change;
  const f = faults(phrases, row, 'the change');
  if (f) return f;
  if (count === null) return incomplete('the change: the "Changes:" line was not read');
  if (count !== CHANGED) return incomplete(`the change: the line reads "${count}", not "${CHANGED}": the key did not reach the page, record again`);
  if (back === null) return incomplete(`the change: ${count}; the move back after it did not end`);
  if (back.verdict !== 'right') return incomplete(`the change: the move back did not read the page as measured (${back.verdict}), so the capture is not shown to be live`);
  return judgeRow(phrases, row, 'the change');
}

/**
 * Judges the moves (each an array of phrases), each against its place's
 * row, in order. With `lastOpen`, the last move is a capture still running,
 * judged only for what is already final. Any wrong move makes the moves
 * wrong; else a notification spoils them; else fewer moves than MOVES, or
 * an open move, is incomplete.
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
  if (lastOpen || moves.length < rows.length) return incomplete(`${moves.length} moves${lastOpen ? ', the last not ended' : ''}`);
  return right('each move read its place as measured');
}

/** A capture still running under `key` (start, change or back), judged only for what is already final. */
export function judgeSoFar(slug, key, phrases) {
  const what = { start: 'the control given focus', change: 'the change', back: 'the move back' }[key];
  return faults(phrases, FORMS[slug][key], what) ?? incomplete(`${what}: the capture did not end: ${shownOf(phrases)}`);
}

/** What is held for an attempt that stops: a wrong or spoiled verdict as it is, anything else incomplete. */
const heldOf = (judged, why) => (judged.verdict === 'wrong' ? judged : incomplete(`${why}: ${judged.reason}`));

const tidyAll = (phrases) => phrases.map(tidy);

/**
 * Reads the last phrase with `readPhrase()` (before), runs `action`, then
 * reads it and awaits `wait()` in turn until `ms` have passed (by `now`).
 * Returns the phrase from before and each new phrase after the action: a
 * phrase that differs from the one read before it, so that only the
 * unchanged phrase from before is left out, and speech that moves on and
 * comes back to it is kept. `onPhrase(phrases)` is called on every new
 * phrase, synchronously, before the next wait or read.
 */
export async function capture({ readPhrase, wait, action, ms, onPhrase = () => {}, now = Date.now }) {
  const before = tidy(await readPhrase());
  await action();
  const phrases = [];
  let last = before;
  const end = now() + ms;
  while (now() < end) {
    const phrase = tidy(await readPhrase());
    if (phrase !== '' && phrase !== last) {
      phrases.push(phrase);
      onPhrase([...phrases]);
    }
    if (phrase !== '') last = phrase;
    await wait();
  }
  return { before, phrases };
}

/**
 * The walk of one example, as the spec runs it with VoiceOver and the page
 * (passed in, so that tool/test_voiceover_web_f18.py can run the same walk
 * with stand-ins that fail at any step): `focusControl` (start), `press`
 * (change), `readCount`, `previous` (back), then `next` MOVES[slug] times.
 *
 * Every observation is judged and held before the next await: each capture
 * on every new phrase and again when it ends; the "Changes:" line as soon
 * as it is read; the change again once the move back has ended. Each row is
 * printed whole, in place of what is held, as soon as it can be judged
 * whole. Every capture of speech is judged: there is no capture that is
 * only recorded. `quiet()` waits for VoiceOver to go quiet between the
 * start and the change; it reads no row. Returns the five judgements.
 */
export async function walk({
  browser, slug, log, readPhrase, wait, now = Date.now, quiet, focusControl, press, readCount, previous, next,
}) {
  const cap = (action, ms, onPhrase) => capture({ readPhrase, wait, action, ms, onPhrase, now });
  const holdRow = (key) => (phrases) => log.hold(key, record(browser, `${slug}-${key}`, phrases, heldOf(judgeSoFar(slug, key, phrases), 'the walk did not end')));

  const { phrases: start } = await cap(focusControl, 3000, holdRow('start'));
  const onStart = judgeStart(slug, start);
  log.print(record(browser, `${slug}-start`, start, onStart), 'start');
  await quiet();

  const { phrases: change } = await cap(press, 3000, holdRow('change'));
  const holdChange = (count, back, extra) => log.hold('change', record(browser, `${slug}-change`, change,
    heldOf(judgeChange(slug, change, count, back), 'the walk did not end'), extra));
  holdChange(null, null, '');
  const count = tidy((await readCount()) ?? '');
  holdChange(count, null, `; then ${count}`);

  const { phrases: back } = await cap(previous, 2000, (sofar) => {
    holdRow('back')(sofar);
    holdChange(count, null, `; then ${count}`);
  });
  const onBack = judgeBack(slug, back);
  log.print(record(browser, `${slug}-back`, back, onBack), 'back');
  const onChange = judgeChange(slug, change, count, onBack);
  log.print(record(browser, `${slug}-change`, change, onChange, `; then ${count}; the move back: ${onBack.verdict}`), 'change');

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
 * One row's log record, `F18VO <browser> <key> [verdict <status>] | <what
 * was heard> (<verdict>: <reason>)`, the status a field before the
 * separator, as C16's and F17's.
 */
export const record = (browser, key, phrases, judged, extra = '') =>
  `F18VO ${browser} ${key} [verdict ${status(judged)}] | ${shownOf(phrases)}${extra} (${judged.verdict}: ${judged.reason})`;

export const movesRecord = (browser, slug, moves, judged) =>
  `F18VO ${browser} ${slug}-moves [verdict ${status(judged)}] | ${moves.map((m, i) => `move ${i + 1}: ${shownOf(m)}`).join('; ') || '(no moves)'} (${judged.verdict}: ${judged.reason})`;

export const abortedRecord = (browser, slug, error) =>
  `F18VO ${browser} ${slug} [aborted] | ${String(error?.message ?? error).split('\n')[0]}`;

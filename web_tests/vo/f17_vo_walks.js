// How web_tests/vo/f17_segmented_control_vo.spec.js judges what VoiceOver
// says in each example of F17 Segmented control: on the first segment,
// given focus; on the move back from it, to what comes before the
// segments; on each move forward through the rest; and on the first
// segment chosen with VoiceOver's cursor left on it. Kept apart from the
// spec, with no VoiceOver and no browser, so that
// web_tests/f17_segmented_control.spec.js can test it on made-up phrases in
// CI, as C16's c16_vo_walks.js is.
//
// Each phrase is judged alone, never the phrases joined, and each must be,
// whole (VoiceOver's hint sentences taken out, a final full stop dropped),
// one of the announcements its place permits (FORMS): words matched
// anywhere in a phrase would let another element's name or role lend
// itself. The forms are the ones F17's first web recording measured in
// Chromium, each accepted exactly.
//
// The helpers that take VoiceOver's hints and macOS notifications out
// (HINT_SENTENCES, isNotification, mixedNotification, speech, newPhrases)
// are copied from C16's c16_vo_walks.js, which copied them from C11's.

export const ALL = ['good-material', 'good-multi', 'good-cupertino', 'bad-icons-unnamed', 'bad-group-unnamed', 'bad-toggle-buttons'];

const VIEWS = ['Day', 'Week', 'Month', 'Year'];
const STYLES = ['Bold', 'Italic', 'Underline'];

/** The segments' names of `slug`, in order ('' for a segment with no name). */
export function segments(slug) {
  if (slug === 'good-multi') return STYLES;
  if (slug === 'bad-icons-unnamed') return STYLES.map(() => '');
  if (slug === 'bad-toggle-buttons') return VIEWS.slice(0, 3);
  return VIEWS;
}

/** The value part of each segment's identifier, in order. */
export function values(slug) {
  return (slug === 'good-multi' || slug === 'bad-icons-unnamed' ? STYLES : segments(slug)).map((s) => s.toLowerCase());
}

/** The segment chosen when the example opens: Week, or Italic. */
export const initial = () => 1;

export const groupLabel = (slug) => (slug === 'good-multi' || slug === 'bad-icons-unnamed' ? 'Text style' : 'Calendar view');

const MULTI = ['good-multi', 'bad-icons-unnamed'];

/**
 * The phrases of segment `i` of `slug` reached by VO-Right, chosen or not
 * (`on`), as F17's first recording measured them in Chromium (2026-12-18),
 * each a whole phrase, in order:
 * - a one-choice segment: "<name> button", and "<name> current item
 *   button" when chosen (aria-current, FL-680, FL-201);
 * - a segment of `good-multi`, named by its tooltip: "<name> <name>", then
 *   "<name>" alone; no role and no state were heard on a move;
 * - `bad-icons-unnamed`'s: "button", "current item button";
 * - `bad-toggle-buttons`': "<name> checked checkbox" or "<name> unchecked
 *   checkbox".
 * Year, disabled, was not reached in the first recording; the second and
 * third heard "Year dimmed button" in `good-material` and
 * `bad-group-unnamed` (aria-disabled), then VoiceOver's hint "This item is
 * dimmed." (YEAR_HINT), and "Year button" in `good-cupertino` (FL-682).
 */
export function segmentPhrases(slug, i, on) {
  const name = segments(slug)[i];
  if (slug === 'bad-toggle-buttons') return [`${name} ${on ? 'checked' : 'unchecked'} checkbox`];
  if (slug === 'good-multi') return [`${name} ${name}`, name];
  if (slug === 'bad-icons-unnamed') return [on ? 'current item button' : 'button'];
  if (isDimmedYear(slug, i)) return ['Year dimmed button', YEAR_HINT];
  return [`${name}${on ? ' current item' : ''} button`];
}

/**
 * VoiceOver's hint after a disabled button, as F17's second recording
 * heard it on Year after "Year dimmed button", a phrase of its own ("You
 * are currently on a button. This item is dimmed."). Accepted only there
 * (segmentPhrases), never as a hint taken out everywhere: on an enabled
 * segment, on good-cupertino's Year (which FL-682 says is not reported
 * disabled) or on the change it would be wrong (Codex, F17 round 1).
 */
export const YEAR_HINT = 'This item is dimmed';

/** Whether segment `i` of `slug` is a SegmentedButton's disabled Year. */
const isDimmedYear = (slug, i) => segments(slug)[i] === 'Year' && slug !== 'good-cupertino';

/**
 * The phrase a move to segment `i` must have read, where the move's forms
 * also allow a phrase that may only come with it (Codex, F17 round 3):
 * Year's announcement, which YEAR_HINT alone does not replace; in
 * good-multi, the name twice, which every recording heard before the
 * name alone, the tooltip's text. Else null: the move has one form.
 */
function neededOn(slug, i) {
  if (isDimmedYear(slug, i)) return 'Year dimmed button';
  if (slug === 'good-multi') return `${segments(slug)[i]} ${segments(slug)[i]}`;
  return null;
}

/**
 * The phrase the first segment given focus must have read, where its forms
 * also allow phrases that may only come with it: in good-multi, the
 * announcement with the group VoiceOver enters (R1), "Bold button Text
 * style group", which every recording heard before the tooltip's phrases
 * ("Bold Bold", "Bold"); those never stand in for it (Codex, F17 round 3).
 * bad-group-unnamed's two forms are alternatives, each the announcement
 * (each heard alone in one recording), so nothing more is needed.
 */
const neededAtStart = (slug) => (slug === 'good-multi' ? startForms(slug)[0] : null);

/** The one-phrase announcement of segment `i`, as segmentPhrases' first. */
export const segmentForm = (slug, i, on) => segmentPhrases(slug, i, on)[0];

/** What the move back from the first segment reads: the group, or bad-group-unnamed's text. */
export function backForms(slug) {
  if (slug === 'bad-group-unnamed') return [groupLabel(slug)];
  return [`${groupLabel(slug)} group`];
}

/**
 * The first segment given focus, as measured: its announcement with the
 * group VoiceOver enters, "<announcement> <label> group"; in
 * `bad-group-unnamed` the announcement alone, or with the screen's
 * unnamed group, "Day button group"; and in `good-multi` the tooltip's
 * text after it, "Bold", at times after "Bold Bold" as on a move (the
 * first recording's second attempt and the third recording's first two).
 */
export function startForms(slug) {
  const name = segments(slug)[0];
  if (slug === 'bad-group-unnamed') return ['Day button', 'Day button group'];
  if (slug === 'good-multi') return [`${name} button ${groupLabel(slug)} group`, `${name} ${name}`, name];
  return [`${segmentForm(slug, 0, false)} ${groupLabel(slug)} group`];
}

/**
 * The phrases of the move forward to segment `i`: from the move back's
 * place, the first move reaches segment 0, and every move one more.
 */
export const moveForms = (slug, i) => segmentPhrases(slug, i, i === initial(slug));

/**
 * What may be said when the first segment is chosen with VoiceOver's
 * cursor on it, as measured: nothing for a segment whose state is
 * aria-current (FL-680), and "checked" for `bad-toggle-buttons`'
 * checkbox, the positive control in the same walk.
 */
export const changeForms = (slug) => (slug === 'bad-toggle-buttons' ? ['checked'] : []);

/**
 * VoiceOver's own hints, which it reads after a pause on an element. Each
 * is matched as a whole sentence, so that only the hint is removed from a
 * phrase. Copied from C16.
 */
const HINT_SENTENCES = [
  /You are currently (?:on|in) (?:a|an) (?:heading level \d|(?:radio|pop up|menu|toggle|disclosure triangle|tab) button|(?:secure )?text field|search (?:field|text field)|check ?box|combo box|list box|menu (?:item|bar)|tab group|web (?:area|content)|alert dialog|selectable text|[a-z]+)(?:, inside of (?:a |an )?(?:web content|web area|dialog|alert dialog|group|[a-z]+))?\.?/g,
  /\bTo [^.,]+, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?\.?/g,
];

/** A macOS notification as VoiceOver reads it, whole. Copied from C16. */
export const isNotification = (phrase) => /^Claude, (?:(?!To open the notifications menu|Claude, )[^])*\bgroup,? To open the notifications menu, press Control-Option-N\.?\s*$/.test(phrase);

/** The first phrase that holds a notification's hint or sender but is not one alone. Copied from C16. */
export function mixedNotification(...lists) {
  return lists.flat(Infinity).find(
    (p) => typeof p === 'string' && /To open the notifications menu, press Control-Option-N|\bClaude, /.test(p) && !isNotification(p),
  ) ?? null;
}

/** The page's speech in `phrase`: hints taken out, or '' for a hint alone or a notification. */
export function speech(phrase) {
  if (isNotification(phrase)) return '';
  let out = phrase;
  for (const re of HINT_SENTENCES) out = out.replace(re, ' ');
  return out.replace(/\s+/g, ' ').trim();
}

/** The page's speech in `phrases`, phrases with none dropped. */
export const heardOf = (phrases) => phrases.map(speech).filter((p) => p !== '');

const whole = (raw) => speech(raw).replace(/\.$/, '').replace(/,/g, '');

/** Whether `raw` is, whole, one of `forms` (commas ignored, as VoiceOver's pauses). */
export const isOneOf = (raw, forms) => forms.map((f) => f.replace(/\.$/, '').replace(/,/g, '')).includes(whole(raw));

/**
 * Words that contradict the page: a radio button or a "1 of 4" position,
 * which no segment has on web (FL-680).
 */
const CONTRADICTIONS = [
  [/\bradio button\b/i, 'a radio button was announced'],
  [/\b\d+ of \d+\b/, 'a position was announced'],
];

export function contradiction(phrases) {
  for (const p of heardOf(phrases)) {
    for (const [re, why] of CONTRADICTIONS) if (re.test(p)) return `${why}: "${p}"`;
  }
  return null;
}

/** The verdict when a notification spoiled `phrases`, or null. */
function spoiled(phrases) {
  const mixed = mixedNotification(phrases);
  if (mixed) return { verdict: 'wrong', notification: true, reason: `a notification was read together with page speech, record again: "${mixed}"` };
  if (phrases.some((p) => isNotification(p)) && heardOf(phrases).length === 0) {
    return { verdict: 'wrong', notification: true, reason: 'only a notification was read, record again' };
  }
  return null;
}

const wrong = (reason) => ({ verdict: 'wrong', reason });
const incomplete = (reason) => ({ verdict: 'incomplete', reason });
const isWrong = (j) => j.verdict === 'wrong' && !j.notification;
const formsOf = (forms) => forms.map((f) => `"${f}"`).join(', ');

/**
 * What is already final in `phrases`, however the capture goes on: wrong
 * for a phrase read clean (no notification in it) that contradicts the
 * page or is none of `forms` (any page speech at all, where `forms` is
 * empty); else the notification's verdict if one spoiled the capture; else
 * null. More phrases never turn a wrong verdict into another, so the spec
 * may hold it as soon as the phrase arrives (holdCapture, holdMoves).
 */
function faults(phrases, forms, what) {
  const clean = phrases.filter((p) => mixedNotification([p]) === null);
  const c = contradiction(clean);
  if (c) return wrong(c);
  for (const p of clean) {
    if (speech(p) === '' || isOneOf(p, forms)) continue;
    return forms.length === 0 ? wrong(`${what} was announced: "${speech(p)}"`) : wrong(`${what}: "${speech(p)}" is none of ${formsOf(forms)}`);
  }
  return spoiled(phrases);
}

/**
 * Judges a complete capture, `phrases`, against `forms`: nothing final
 * wrong (faults), at least one phrase of page speech (unless `silentOk`),
 * and `needs`, if given, among them.
 */
export function judgeAgainst(phrases, forms, what, { silentOk = false, needs = null } = {}) {
  const f = faults(phrases, forms, what);
  if (f) return f;
  const heard = phrases.filter((p) => speech(p) !== '');
  if (heard.length === 0) return silentOk ? { verdict: 'right', reason: `${what}: nothing was said` } : wrong(`${what}: nothing was said`);
  if (needs !== null && !heard.some((p) => isOneOf(p, [needs]))) return wrong(`${what}: "${needs}" was not read`);
  return { verdict: 'right', reason: `${what}: ${forms.map((f2) => `"${f2}"`).join(' or ')}` };
}

export const judgeStart = (slug, phrases) => judgeAgainst(phrases, startForms(slug), 'the first segment', { needs: neededAtStart(slug) });
export const judgeBack = (slug, phrases) => judgeAgainst(phrases, backForms(slug), 'the move back');

/**
 * Judges the moves (each an array of phrases): each move one of its
 * segment's forms (moveForms), in order. With `lastOpen`, the last move is
 * a capture still running, judged only for what is already final (faults):
 * missing speech is judged when the capture ends. Any wrong move makes the
 * walk wrong, whatever the other moves read, so a wrong verdict is final;
 * else a notification spoils it; else fewer moves than segments, or an
 * open move, is incomplete.
 */
export function judgeMoves(slug, moves, { lastOpen = false } = {}) {
  const n = segments(slug).length;
  const judged = moves.map((move, k) => {
    if (k >= n) return wrong(`move ${k + 1}: more moves than segments`);
    const what = `move ${k + 1}`;
    if (lastOpen && k === moves.length - 1) return faults(move, moveForms(slug, k), what) ?? incomplete(`${what} did not end`);
    return judgeAgainst(move, moveForms(slug, k), what, { needs: neededOn(slug, k) });
  });
  const bad = judged.find(isWrong) ?? judged.find((j) => j.notification);
  if (bad) return bad;
  if (lastOpen || moves.length < n) return incomplete(`${moves.length} moves${lastOpen ? ', the last not ended' : ''}`);
  return { verdict: 'right', reason: 'each move read the next segment as measured' };
}

/**
 * Judges the move after the change, VO-Left from the first segment, which
 * shows the change's capture was live: as F17's recordings heard it, it
 * reads what the move back read from the same place (backForms: "Calendar
 * view group", or bad-group-unnamed's text). Anything else read clean is
 * wrong; a notification is incomplete-notification; nothing, or
 * VoiceOver's hint alone, is incomplete: not live (Codex, F17 round 2).
 * With `open`, the capture is still running: only what is already final.
 */
export function judgeLive(slug, phrases, { open = false } = {}) {
  const what = 'the move after the change';
  const f = faults(phrases, backForms(slug), what);
  if (f) return f;
  if (open) return incomplete(`${what} did not end`);
  if (heardOf(phrases).length === 0) return incomplete(`${what} read no page speech: the capture may not have been live, record again`);
  return { verdict: 'right', reason: `${what}: ${shownOf(heardOf(phrases))}` };
}

/**
 * Judges the change: what VoiceOver said when the first segment was
 * chosen with its cursor on it (`phrases`), given that the line "Chosen:"
 * read `chosen` afterwards and the judgement of the move after it, `live`
 * (judgeLive), which shows the capture was working; `live` null before
 * that move. A line that does not read the first segment chosen is
 * incomplete, never wrong: VoiceOver's press may not have reached the
 * page, and the tree tests prove the segment can be chosen.
 *
 * What is already wrong comes first, whatever else is read: speech that
 * is final wrong (an announcement where none is measured, FL-680; anything
 * but "checked" for the checkbox), then a wrong move after the change; a
 * wrong verdict is final, so the walk holds it before its next await, and
 * the row the walk prints at its end is never weaker than one it held
 * (Codex, F12 round 4). Then a notification, the line, and liveness.
 */
export function judgeChange(slug, phrases, chosen, live) {
  const forms = changeForms(slug);
  const f = faults(phrases, forms, 'the change');
  if (f && isWrong(f)) return f;
  if (live && isWrong(live)) return live;
  if (f) return f;
  if (live?.notification) return live;
  const expected = MULTI.includes(slug) ? 'Chosen: Bold, Italic' : 'Chosen: Day';
  if (chosen !== expected) return incomplete(`the segment was not chosen: "${chosen}", record again`);
  if (live === null) return incomplete(`${chosen}; the capture after the change did not end`);
  if (live.verdict !== 'right') return incomplete(live.reason);
  if (forms.length === 0) return { verdict: 'right', reason: 'nothing was said for the change (FL-680), and the move after it was heard' };
  return judgeAgainst(phrases, forms, 'the change');
}

/**
 * A capture still running (`key` start, back or change), judged only for
 * what is already final (faults): wrong, or a notification's verdict;
 * otherwise incomplete, since missing speech is judged when it ends.
 */
export function judgeSoFar(slug, key, phrases) {
  const forms = { start: startForms, back: backForms, change: changeForms }[key](slug);
  const what = { start: 'the first segment', back: 'the move back', change: 'the change' }[key];
  return faults(phrases, forms, what) ?? incomplete(`${what}: the capture did not end: ${shownOf(phrases)}`);
}

/** What is held for an attempt that stops: a wrong or spoiled verdict as it is, anything else incomplete. */
const heldOf = (judged, why) => (judged.verdict === 'wrong' ? judged : incomplete(`${why}: ${judged.reason}`));

/**
 * Holds judgeSoFar's verdict on `phrases` under `key` (keepAttempts'
 * `log.hold`, vo_attempts.js), for the attempt's afterEach to print if the
 * attempt stops before the row is printed whole. The walk calls it on
 * every new phrase, before the next read or wait (capture's onPhrase).
 */
export function holdCapture({ browser, slug, key, phrases, log }) {
  log.hold(key, record(browser, `${slug}-${key}`, phrases, heldOf(judgeSoFar(slug, key, phrases), 'the walk did not end')));
}

/**
 * Holds the moves so far, judged (judgeMoves), under 'moves': the walk
 * calls it on every new phrase of a move's capture, with the capture so far
 * as an open last move, and after each completed capture, always before
 * the next await. If anything later throws (the polling, the next move, a
 * read of the page), afterEach prints it, so a wrong move fails the run
 * even when a retry passes (Codex, F17 round 1, as F11's holdMoves).
 */
export function holdMoves({ browser, slug, moves, open = false, log }) {
  const judged = judgeMoves(slug, moves, { lastOpen: open });
  log.hold('moves', movesRecord(browser, slug, moves, heldOf(judged, `the walk did not end after move ${moves.length}`)));
  return judged;
}

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * Reads the last phrase with `readPhrase()` (before), runs `action`, then
 * reads it and awaits `wait()` in turn until `ms` have passed (by `now`).
 * Returns the phrase from before and each new phrase after the action: a
 * phrase that differs from the one read before it, so that only the
 * unchanged phrase from before is left out, and speech that moves on and
 * comes back to it is kept (Codex, F11 round 2). `onPhrase(phrases)` is
 * called on every new phrase, synchronously, before the next wait or read,
 * so that the walk's hold sees it even if the polling then throws.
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
 * (passed in, so that tool/test_voiceover_web_f17.py can run the same walk
 * with stand-ins that fail at any of the calls it awaits): the first
 * segment given focus (start); one VO-Left (back); from there VO-Right to
 * each segment in turn (moves); the first segment given focus again, its
 * speech not captured; VO-Space on it (change); the "Chosen:" line read;
 * one VO-Left, judged (judgeLive), to show the change's capture was live.
 *
 * Every observation is judged and held before the next await: each
 * capture on every new phrase and again when it ends, the "Chosen:" line
 * as soon as it is read; each row is printed whole, in place of what is
 * held, as soon as it can be judged whole. Every capture is judged; the
 * first segment given focus again is not captured. Returns the
 * four judgements for the spec's assertions.
 */
export async function walk({
  browser, slug, log, readPhrase, wait, now = Date.now, quiet, focusFirst, previous, next, act, readChosen,
}) {
  const cap = (action, ms, onPhrase) => capture({ readPhrase, wait, action, ms, onPhrase, now });
  const hold = (key) => (phrases) => holdCapture({ browser, slug, key, phrases, log });

  const { phrases: start } = await cap(focusFirst, 3000, hold('start'));
  const onStart = judgeStart(slug, start);
  log.print(record(browser, `${slug}-start`, start, onStart), 'start');
  await quiet();

  const { phrases: back } = await cap(previous, 2000, hold('back'));
  const onBack = judgeBack(slug, back);
  log.print(record(browser, `${slug}-back`, back, onBack), 'back');

  const moves = [];
  for (let i = 0; i < segments(slug).length; i++) {
    const { phrases } = await cap(next, 2000, (sofar) => holdMoves({ browser, slug, moves: [...moves, sofar], open: true, log }));
    moves.push(phrases);
    holdMoves({ browser, slug, moves, log });
  }
  const onMoves = judgeMoves(slug, moves);
  log.print(movesRecord(browser, slug, moves, onMoves), 'moves');

  // Given focus again, the first segment's speech is not captured: no
  // recording has it, so there is nothing to judge it by (Codex, F17
  // round 2); the change's capture starts from whatever was said there.
  await focusFirst();
  await quiet();
  const { phrases: change } = await cap(act, 3000, hold('change'));
  holdCapture({ browser, slug, key: 'change', phrases: change, log });
  const chosen = tidy((await readChosen()) ?? '');
  const changeRecord = (judged, after) => record(browser, `${slug}-change`, change, judged,
    `; then ${chosen}${after ? `; a move after: ${after.join(' / ') || '(nothing)'}` : ''}`);
  const holdChange = (after, live) => log.hold('change', changeRecord(
    heldOf(judgeChange(slug, change, chosen, live), 'the walk did not end'), after));
  holdChange(null, null);
  const { phrases: after } = await cap(previous, 2000, (sofar) => holdChange(sofar, judgeLive(slug, sofar, { open: true })));
  const onChange = judgeChange(slug, change, chosen, judgeLive(slug, after));
  log.print(changeRecord(onChange, after), 'change');
  log.done();
  return { onStart, onBack, onMoves, onChange };
}

/** Phrases in `observations` that differ from the one before. Copied from C16. */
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

export const STATUSES = ['right', 'wrong', 'incomplete', 'incomplete-notification'];

export function status(judged) {
  const s = judged.notification ? 'incomplete-notification' : judged.verdict;
  if (!STATUSES.includes(s)) throw new Error(`not a verdict: ${s}`);
  return s;
}

const shownOf = (phrases) => phrases.join(' / ') || '(nothing new)';

/**
 * One row's log record, `F17VO <browser> <key> [verdict <status>] | <what
 * was heard> (<verdict>: <reason>)`, the status a field before the
 * separator, as C16's.
 */
export const record = (browser, key, phrases, judged, extra = '') =>
  `F17VO ${browser} ${key} [verdict ${status(judged)}] | ${shownOf(phrases)}${extra} (${judged.verdict}: ${judged.reason})`;

export const movesRecord = (browser, slug, moves, judged) =>
  `F17VO ${browser} ${slug}-moves [verdict ${status(judged)}] | ${moves.map((m, i) => `move ${i + 1}: ${shownOf(m)}`).join('; ') || '(no moves)'} (${judged.verdict}: ${judged.reason})`;

export const abortedRecord = (browser, slug, error) =>
  `F17VO ${browser} ${slug} [aborted] | ${String(error?.message ?? error).split('\n')[0]}`;

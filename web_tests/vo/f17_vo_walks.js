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
 * Year, disabled, was not reached in the first recording: "Year dimmed
 * button" in `good-material` and `bad-group-unnamed` (aria-disabled), and
 * "Year button" in `good-cupertino` (FL-682).
 */
export function segmentPhrases(slug, i, on) {
  const name = segments(slug)[i];
  if (slug === 'bad-toggle-buttons') return [`${name} ${on ? 'checked' : 'unchecked'} checkbox`];
  if (slug === 'good-multi') return [`${name} ${name}`, name];
  if (slug === 'bad-icons-unnamed') return [on ? 'current item button' : 'button'];
  if (name === 'Year' && slug !== 'good-cupertino') return ['Year dimmed button'];
  return [`${name}${on ? ' current item' : ''} button`];
}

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
  // F17's own: the hint VoiceOver reads after a disabled button, measured
  // on Year in F17's second recording ("You are currently on a button.
  // This item is dimmed.").
  /\bThis item is dimmed\.?/g,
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

/**
 * Judges `phrases` against `forms`: at least one phrase of page speech
 * (unless `silentOk`), and every phrase one of the forms.
 */
export function judgeAgainst(phrases, forms, what, { silentOk = false } = {}) {
  const bad = spoiled(phrases);
  if (bad) return bad;
  const c = contradiction(phrases);
  if (c) return { verdict: 'wrong', reason: c };
  const heard = phrases.filter((p) => speech(p) !== '');
  if (heard.length === 0) {
    return silentOk ? { verdict: 'right', reason: `${what}: nothing was said` } : { verdict: 'wrong', reason: `${what}: nothing was said` };
  }
  for (const p of heard) {
    if (!isOneOf(p, forms)) return { verdict: 'wrong', reason: `${what}: "${speech(p)}" is none of ${forms.map((f) => `"${f}"`).join(', ')}` };
  }
  return { verdict: 'right', reason: `${what}: ${forms.map((f) => `"${f}"`).join(' or ')}` };
}

export const judgeStart = (slug, phrases) => judgeAgainst(phrases, startForms(slug), 'the first segment');
export const judgeBack = (slug, phrases) => judgeAgainst(phrases, backForms(slug), 'the move back');
export function judgeMoves(slug, moves) {
  if (moves.length !== segments(slug).length) return { verdict: 'incomplete', reason: `${moves.length} moves` };
  for (const [k, move] of moves.entries()) {
    const j = judgeAgainst(move, moveForms(slug, k), `move ${k + 1}`);
    if (j.verdict !== 'right') return j;
  }
  return { verdict: 'right', reason: 'each move read the next segment as measured' };
}

/**
 * Judges the change: what VoiceOver said when the first segment was
 * chosen with its cursor on it (`phrases`), given that the line "Chosen:"
 * read `chosen` afterwards and that a move after the capture was heard
 * (`live`), which shows the capture was working.
 */
export function judgeChange(slug, phrases, chosen, live) {
  const expected = MULTI.includes(slug) ? 'Chosen: Bold, Italic' : 'Chosen: Day';
  if (chosen !== expected) return { verdict: 'incomplete', reason: `the segment was not chosen: "${chosen}", record again` };
  if (!live) return { verdict: 'incomplete', reason: 'no move after the capture was heard: the capture may not have been live, record again' };
  const forms = changeForms(slug);
  if (forms.length === 0) {
    // Written to fail when VoiceOver starts to announce the change.
    const bad = spoiled(phrases);
    if (bad) return bad;
    const heard = heardOf(phrases);
    return heard.length === 0
      ? { verdict: 'right', reason: 'nothing was said for the change (FL-680), and the move after it was heard' }
      : { verdict: 'wrong', reason: `the change was announced: "${heard.join(' / ')}"` };
  }
  return judgeAgainst(phrases, forms, 'the change');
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

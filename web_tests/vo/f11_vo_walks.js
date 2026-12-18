// How web_tests/vo/f11_range_slider_vo.spec.js judges what VoiceOver says
// on a range slider's thumbs: where the walk starts (the start thumb, given
// DOM focus), each of VoiceOver's moves from there to the change count,
// and Tab from the start thumb to the end thumb. Kept apart from the spec,
// with no VoiceOver and no browser, so that web_tests/f11_range_slider.spec.js
// can test it on made-up phrases in CI, as C16's c16_vo_walks.js is.
//
// Each phrase of a capture is judged alone, never the phrases joined, and
// each, its VoiceOver hint sentences taken out, must be one of the whole
// announcements the place permits, and nothing more: a word found inside a
// phrase never passes for an announcement. The helpers that take
// VoiceOver's hints and macOS notifications out (HINT_SENTENCES,
// isNotification, mixedNotification, speech) are copied from C16's
// c16_vo_walks.js, which copied them from C11's, unchanged.

export const ALL = ['good-material', 'bad-merged', 'bad-percent-value'];

/** The plain HTML controls (PLAIN in the spec): not Flutter. */
export const PLAIN = ['plain-flutter-shape', 'plain-labelled-thumbs'];

/** The label of every example, the name of the group around the thumbs. */
export const LABEL = 'Price';

/** The change count, the last element of every example. */
export const COUNT = 'Changes: 0';

/**
 * Each walk's thumbs: [value, the name VoiceOver may read with it]. The
 * Flutter examples' thumbs have no name (FL-620); bad-merged has one
 * thumb (FL-126). The plain labelled control names its thumbs as APG's
 * example does.
 */
export const THUMBS = {
  'good-material': [['$200', null], ['$600', null]],
  'bad-merged': [['$200', null]],
  'bad-percent-value': [['20%', null], ['60%', null]],
  'plain-flutter-shape': [['$200', null], ['$600', null]],
  'plain-labelled-thumbs': [['$200', 'Minimum price'], ['$600', 'Maximum price']],
};

/**
 * Whether a thumb may be read "dimmed": FL-127, a Flutter slider's input
 * is disabled for half a second after any pointer event, and F10's walks
 * read every Flutter slider "dimmed". The plain controls are never
 * disabled, so "dimmed" said for them is wrong.
 */
const mayBeDimmed = (slug) => !slug.startsWith('plain-');

/**
 * VoiceOver's hint on a text element, "You are currently on a selectable
 * text, inside of web content.", whose two-word role the generic hint
 * below does not know, so that "text, inside of web content." would be
 * left as speech: C16's C16_HINTS, met again in F11's full run on the
 * change count. Taken out first.
 */
const TEXT_HINT = /You are currently on (?:a|an) selectable text(?:, inside of (?:web content|web area))?\.?/g;

/** Whether `phrase` has VoiceOver's hint on a text element (TEXT_HINT). */
const hasTextHint = (phrase) => new RegExp(TEXT_HINT.source).test(phrase);

const HINT_SENTENCES = [
  TEXT_HINT,
  /You are currently (?:on|in) (?:a|an) (?:heading level \d|(?:radio|pop up|menu|toggle|disclosure triangle|tab) button|(?:secure )?text field|search (?:field|text field)|check ?box|combo box|list box|menu (?:item|bar)|tab group|web (?:area|content)|alert dialog|[a-z]+)(?:, inside of (?:a |an )?(?:web content|web area|dialog|alert dialog|group|[a-z]+))?\.?/g,
  /\bTo [^.,]+, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?\.?/g,
];

/** A macOS notification from Claude, as VoiceOver reads it (C16's isNotification). */
export const isNotification = (phrase) => /^Claude, (?:(?!To open the notifications menu|Claude, )[^])*\bgroup,? To open the notifications menu, press Control-Option-N\.?\s*$/.test(phrase);

/** The first phrase in `phrases` with page speech and a notification read together (C16's). */
export const mixedNotification = (phrases) =>
  phrases.find((p) => /To open the notifications menu, press Control-Option-N|\bClaude, /.test(p) && !isNotification(p)) ?? null;

/** The page's speech in `phrase`: hints taken out, or '' for a hint alone or a notification. */
export function speech(phrase) {
  if (isNotification(phrase)) return '';
  let out = phrase;
  for (const re of HINT_SENTENCES) out = out.replace(re, ' ');
  return out.replace(/\s+/g, ' ').trim().replace(/\.$/, '');
}

/** The page's speech in `phrases`, phrases with none dropped. */
export const heardOf = (phrases) => phrases.map(speech).filter((p) => p !== '');

/**
 * The whole announcements VoiceOver may make for thumb `i` of `slug`: its
 * value, its name if it has one, then "slider", "dimmed" before it where
 * FL-127 allows; each also with the group VoiceOver enters named after it
 * ("<label> group"), as C16 measured for a button given focus in a group.
 */
export function thumbForms(slug, i) {
  const [value, name] = THUMBS[slug][i];
  const core = [`${value}${name ? ` ${name}` : ''} slider`];
  if (mayBeDimmed(slug)) core.push(`${value}${name ? ` ${name}` : ''} dimmed slider`);
  return core.flatMap((f) => [f, `${f} ${LABEL} group`]);
}

/** The group read alone: VoiceOver's cursor on the group, or entering it. */
const GROUP_FORMS = [`${LABEL} group`, LABEL];

/** The move past the last thumb: VoiceOver leaves the group (F10's "end of Volume group"). */
const END_FORMS = [`end of ${LABEL} group`];

const said = (phrases) => phrases.join(' / ') || '(nothing)';
const wrong = (reason) => ({ verdict: 'wrong', reason });
const right = (reason) => ({ verdict: 'right', reason });
const spoiled = (p) => ({ verdict: 'incomplete-notification', reason: `a notification was read together with page speech, record again: "${p}"` });

/**
 * Judges the capture after the start thumb is given DOM focus: at least
 * one phrase reads thumb 0 whole (thumbForms), and every other phrase is
 * that again or the group read alone. `before` is the phrase from before
 * the focus: when it is thumb 0's own reading, a capture that heard
 * nothing new may have dropped it as a repeat, so it is incomplete, not
 * wrong.
 */
export function judgeStart(slug, phrases, before = '') {
  const mixed = mixedNotification(phrases);
  if (mixed) return spoiled(mixed);
  const heard = heardOf(phrases);
  const forms = thumbForms(slug, 0);
  if (heard.length === 0) {
    return forms.includes(speech(before))
      ? { verdict: 'incomplete', reason: `nothing new was said, and the phrase before was the thumb's own: "${before}"` }
      : wrong('nothing was said on the start thumb');
  }
  const other = heard.find((p) => !forms.includes(p) && !GROUP_FORMS.includes(p));
  if (other !== undefined) return wrong(`something other than the start thumb (${forms[0]}) was read: "${other}"`);
  if (!heard.some((p) => forms.includes(p))) return wrong(`the start thumb was not read whole (${forms[0]}): ${said(heard)}`);
  return right(`the start thumb: ${said(heard)}`);
}

/**
 * The places VoiceOver's moves forward from the start thumb must read, in
 * order, each a list of whole forms; an `optional` place may be passed
 * over. Two-thumb examples: the end thumb, then the end of the group
 * (optional), then the count. bad-merged: the end of the group
 * (optional), then the count: no second thumb.
 */
export function movePlaces(slug) {
  const places = [];
  if (THUMBS[slug].length > 1) places.push({ forms: thumbForms(slug, 1), what: 'the end thumb' });
  places.push({ forms: END_FORMS, what: 'the end of the group', optional: true });
  places.push({ forms: [COUNT], what: 'the change count' });
  return places;
}

/**
 * Judges the moves forward (each an array of phrases) against movePlaces:
 * each move's page speech is one place's forms, whole, in order, the
 * optional one passed over or not, and the last move is the count. A move
 * with no page speech is wrong, except one that heard only VoiceOver's hint
 * on a text element, which makes the walk incomplete; a move that reads a
 * later place before an
 * earlier required one is wrong. Fewer moves than places, with every one
 * right, is incomplete.
 */
export function judgeMoves(slug, moves) {
  const places = movePlaces(slug);
  let at = 0;
  for (const [n, move] of moves.entries()) {
    const mixed = mixedNotification(move);
    if (mixed) return spoiled(mixed);
    const heard = heardOf(move);
    // A move that heard only VoiceOver's hint on a text element reached a
    // text whose own words the capture did not get (seen in F11's full run
    // on the plain HTML control as well as on Flutter's page, the count
    // read on the next move): where the walk is is not known, so the walk
    // is incomplete, never right, and only a retry can rescue it.
    if (heard.length === 0 && move.some(hasTextHint)) {
      return { verdict: 'incomplete', reason: `move ${n + 1} heard only VoiceOver's hint on a text element, not the text: ${moves.map((m) => said(m)).join(' | ')}` };
    }
    if (heard.length === 0) return wrong(`move ${n + 1} said nothing`);
    let matched = -1;
    for (let k = at; k < places.length; k++) {
      if (heard.every((p) => places[k].forms.includes(p))) { matched = k; break; }
      if (!places[k].optional) break;
    }
    if (matched < 0) return wrong(`move ${n + 1} read "${said(heard)}", where ${places[at]?.what ?? 'nothing more'} was expected`);
    at = matched + 1;
    if (at === places.length) {
      return n === moves.length - 1
        ? right(`moves: ${moves.map((m) => said(heardOf(m))).join(' | ')}`)
        : wrong(`moves went on after the count: ${said(heardOf(moves[n + 1]))}`);
    }
  }
  return { verdict: 'incomplete', reason: `the walk stopped before the count: ${moves.map((m) => said(heardOf(m))).join(' | ')}` };
}

/** Whether the moves so far have reached the count (the walk can stop). */
export const reachedCount = (moves) => moves.some((m) => heardOf(m).includes(COUNT));

/**
 * Judges the capture after Tab from the start thumb: the end thumb read
 * whole, and nothing else but the group alone. Only for examples with two
 * thumbs.
 */
export function judgeTab(slug, phrases) {
  const mixed = mixedNotification(phrases);
  if (mixed) return spoiled(mixed);
  const heard = heardOf(phrases);
  const forms = thumbForms(slug, 1);
  if (heard.length === 0) return wrong('nothing was said after Tab');
  const other = heard.find((p) => !forms.includes(p) && !GROUP_FORMS.includes(p));
  if (other !== undefined) return wrong(`something other than the end thumb (${forms[0]}) was read after Tab: "${other}"`);
  if (!heard.some((p) => forms.includes(p))) return wrong(`the end thumb was not read whole after Tab: ${said(heard)}`);
  return right(`Tab: ${said(heard)}`);
}

/** A transcript record: `F11VO <browser> <key> [verdict <status>] | <spoken> (<status>: <reason>)`. */
export const record = (browserName, key, phrases, judged) =>
  `F11VO ${browserName} ${key} [verdict ${judged.verdict}] | ${said(phrases)} (${judged.verdict}: ${judged.reason})`;

/** The record of an attempt that stopped before it was done. */
export const abortedRecord = (browserName, slug, why) =>
  `F11VO ${browserName} ${slug} [aborted] | (aborted: ${String(why).split('\n')[0]})`;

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
 * A capture that heard VoiceOver say something, but no page speech: only
 * its hint sentences or a macOS notification. VoiceOver spoke, so the
 * capture was live, but the page's own speech, if any, was missed or
 * covered: incomplete (incomplete-notification for a notification), never
 * right and never silence (Codex, F17 round 2, for F11).
 */
const unheard = (phrases) => {
  const note = phrases.find(isNotification);
  return note !== undefined
    ? { verdict: 'incomplete-notification', reason: `only a notification was read, record again: "${note}"` }
    : { verdict: 'incomplete', reason: `only VoiceOver's hint was read, not the page's speech: ${said(phrases)}` };
};

/**
 * The first clean phrase of `phrases` (cleanHeard) that is neither one of
 * `forms` nor the group read alone: page speech that no reading of the
 * place permits, wrong however the capture goes on.
 */
const strayIn = (phrases, forms) => cleanHeard(phrases).find((p) => !forms.includes(p) && !GROUP_FORMS.includes(p));

/**
 * A capture so far, on the start thumb (`key` 'start') or after Tab
 * ('tab'), judged only for what is already final: wrong if a clean phrase
 * is stray (strayIn), and otherwise incomplete, since what is still missing
 * is judged only when the capture ends (judgeStart, judgeTab). The spec
 * holds it on every new phrase (holdCapture).
 */
export function judgeSoFar(slug, key, phrases) {
  const forms = thumbForms(slug, key === 'start' ? 0 : 1);
  const stray = strayIn(phrases, forms);
  if (stray !== undefined) return wrong(`something other than the ${key === 'start' ? 'start' : 'end'} thumb (${forms[0]}) was read: "${stray}"`);
  return { verdict: 'incomplete', reason: `the capture did not end: ${said(heardOf(phrases))}` };
}

/** Holds judgeSoFar's verdict on `phrases` under `key`, for the attempt's afterEach. */
export function holdCapture({ browser, slug, key, phrases, log }) {
  log.hold(key, record(browser, `${slug}-${key}`, phrases, judgeSoFar(slug, key, phrases)));
}

/**
 * Judges the capture after the start thumb is given DOM focus: at least
 * one phrase reads thumb 0 whole (thumbForms), and every other phrase is
 * that again or the group read alone. `before` is the phrase from before
 * the focus: when it is thumb 0's own reading, a capture that heard
 * nothing new may have dropped it as a repeat, so it is incomplete, not
 * wrong.
 */
export function judgeStart(slug, phrases, before = '') {
  const forms = thumbForms(slug, 0);
  const stray = strayIn(phrases, forms);
  if (stray !== undefined) return wrong(`something other than the start thumb (${forms[0]}) was read: "${stray}"`);
  const mixed = mixedNotification(phrases);
  if (mixed) return spoiled(mixed);
  const heard = heardOf(phrases);
  if (heard.length === 0 && phrases.length > 0) return unheard(phrases);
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
 * The page speech of a capture that can be judged: its phrases, VoiceOver's
 * hints taken out, without any phrase that has a macOS notification read
 * together with page speech (mixedNotification), which cannot be split.
 * The clean phrases of a spoiled capture are still page speech.
 */
const cleanHeard = (phrases) => heardOf(phrases.filter((p) => mixedNotification([p]) === null));

/**
 * The places a known move may read from position `at` (the index of the
 * next place): `at` itself, and past each optional place the one after it,
 * up to the first required place.
 */
function reachable(places, at) {
  const out = [];
  for (let k = at; k < places.length; k++) {
    out.push(k);
    if (!places[k].optional) break;
  }
  return out;
}

/**
 * Judges the moves forward (each an array of phrases) against movePlaces:
 * each move's page speech is one place's forms, whole, in order, an
 * optional place passed over or not, and the last move is the count.
 *
 * A move is judged on its clean page speech (cleanHeard), so a phrase read
 * clean in a move that a notification also spoiled still says where
 * VoiceOver is. A move with phrases but no clean page speech, because a
 * notification was read or because it heard only VoiceOver's hint (on a
 * text element, whose words the capture missed, or any other), is unknown:
 * VoiceOver spoke, so the capture was live, but may have stayed
 * or read any place it could reach unheard, so every such position is
 * kept, and the judging goes on against all of them. A known move that no
 * kept position permits is wrong, whatever the unknown moves read: a
 * forbidden phrase after an unknown move stays wrong (Codex, F11 round 1).
 * A move with no phrase at all, silence, is wrong.
 *
 * Wrong is final: adding phrases to a move, or moves to the walk, never
 * turns a wrong walk into anything else, so the spec may hold a wrong
 * verdict as soon as the phrase that makes it arrives (holdMoves).
 *
 * A walk with a spoiled or unknown move and nothing wrong is incomplete
 * (incomplete-notification where a notification was read), never right;
 * fewer moves than places, with every one right, is incomplete.
 */
export function judgeMoves(slug, moves) {
  const places = movePlaces(slug);
  const shown = () => moves.map((m) => said(heardOf(m))).join(' | ');
  let positions = new Set([0]);
  let spoiledBy = null;
  let unknown = false;
  for (const [n, move] of moves.entries()) {
    const mixed = mixedNotification(move) ?? move.find(isNotification) ?? null;
    if (mixed !== null && spoiledBy === null) spoiledBy = mixed;
    const heard = cleanHeard(move);
    if (heard.length === 0) {
      if (move.length === 0) return wrong(`move ${n + 1} said nothing`);
      unknown = true;
      positions = new Set([...positions].flatMap((a) => [a, ...reachable(places, a).map((k) => k + 1)]));
      continue;
    }
    const next = new Set();
    for (const a of positions) {
      for (const k of reachable(places, a)) {
        if (heard.every((p) => places[k].forms.includes(p))) next.add(k + 1);
      }
    }
    if (next.size === 0) {
      const wants = [...new Set([...positions].map((a) => places[a]?.what ?? 'nothing more'))].join(' or ');
      return wrong(`move ${n + 1} read "${said(heard)}", where ${wants} was expected`);
    }
    positions = next;
  }
  if (spoiledBy !== null) return spoiled(spoiledBy);
  if (unknown) return { verdict: 'incomplete', reason: `a move heard only VoiceOver's hint, not the page's speech: ${moves.map((m) => said(m)).join(' | ')}` };
  if (positions.size === 1 && positions.has(places.length)) return right(`moves: ${shown()}`);
  return { verdict: 'incomplete', reason: `the walk stopped before the count: ${shown()}` };
}

/**
 * Holds the moves so far, judged (judgeMoves), under 'moves'
 * (vo_attempts.js): the spec calls it on every new phrase of a capture
 * (with the capture so far as the last move) and after each completed
 * capture, always before the next await. If anything later throws, a
 * read of VoiceOver, the polling, the next move, the attempt's afterEach
 * prints this record, so a wrong move fails the run even when a retry
 * passes (Codex, F11 rounds 1 and 2; as F12's recordStep). Only a wrong
 * verdict is held as it is; anything else is held incomplete, since the
 * walk did not end. The spec prints the whole walk's record under the
 * same key at its end.
 */
export function holdMoves({ browser, slug, moves, log }) {
  const judged = judgeMoves(slug, moves);
  const held = judged.verdict === 'wrong' || judged.verdict === 'incomplete-notification'
    ? judged
    : { verdict: 'incomplete', reason: `the walk did not end: after move ${moves.length}, ${judged.reason}` };
  log.hold('moves', record(browser, `${slug}-moves`, moves.map((m) => m.join(' + ') || '(nothing)'), held));
  return judged;
}

/** Whether the moves so far have reached the count (the walk can stop). */
export const reachedCount = (moves) => moves.some((m) => heardOf(m).includes(COUNT));

/**
 * Judges the capture after Tab from the start thumb: the end thumb read
 * whole, and nothing else but the group alone. Only for examples with two
 * thumbs.
 */
export function judgeTab(slug, phrases) {
  const forms = thumbForms(slug, 1);
  const stray = strayIn(phrases, forms);
  if (stray !== undefined) return wrong(`something other than the end thumb (${forms[0]}) was read after Tab: "${stray}"`);
  const mixed = mixedNotification(phrases);
  if (mixed) return spoiled(mixed);
  const heard = heardOf(phrases);
  if (heard.length === 0 && phrases.length > 0) return unheard(phrases);
  if (heard.length === 0) return wrong('nothing was said after Tab');
  const other = heard.find((p) => !forms.includes(p) && !GROUP_FORMS.includes(p));
  if (other !== undefined) return wrong(`something other than the end thumb (${forms[0]}) was read after Tab: "${other}"`);
  if (!heard.some((p) => forms.includes(p))) return wrong(`the end thumb was not read whole after Tab: ${said(heard)}`);
  return right(`Tab: ${said(heard)}`);
}

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * Runs `action`, then reads the last phrase with `readPhrase()` and awaits
 * `wait()` in turn until `ms` have passed, and returns the phrase from
 * before the action and each new phrase after it: every change of the
 * reading, the phrase from before the action left out only until the
 * reading first changes, a phrase repeated straight after itself kept
 * once. `onPhrase(phrases)` is called on every new phrase, synchronously, before the next wait or read: the spec holds
 * its verdict there, so that a wrong phrase is kept even if the polling or
 * a later read throws (Codex, F11 round 2). Kept here, with VoiceOver and
 * the page passed in, so that tool/test_voiceover_web_f11.py can make the
 * polling fail.
 */
export async function capture({ readPhrase, wait, action, ms, onPhrase = () => {}, now = Date.now }) {
  const before = tidy(await readPhrase());
  await action();
  const phrases = [];
  // Each reading is compared with the reading before it, as F12's capture
  // does, starting from the phrase before the action: so only that phrase,
  // while it is unchanged, is left out, and VoiceOver coming back to it
  // later (the start thumb read again after Tab) is kept (Codex, F11 round
  // 2). An empty reading is no phrase, and does not count as a change.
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
 * One attempt's walk on `slug`, as the spec runs it, with the page and
 * VoiceOver passed in: `readPhrase` (VoiceOver's last phrase), `wait` (the
 * polling interval), `focusStart` (DOM focus to the start thumb), `next`
 * (VO-Right), `pressTab`, `settle` (wait until VoiceOver is quiet), `now`
 * (the clock). Every observation is VoiceOver's speech, in three kinds
 * of capture, every one judged: the start thumb's, each move's, Tab's.
 * When the start thumb is given focus again before Tab, its speech is not
 * captured, judged or recorded (the same focus was judged on the start
 * thumb); what VoiceOver last said there is only Tab's phrase from before
 * the action, left out while it is unchanged (capture). Each is held, judged so far, on every new
 * phrase (holdCapture, holdMoves), and its record printed or held as soon
 * as its capture is complete, before the next await; so that whichever
 * await throws, what was already wrong is printed by the attempt's
 * afterEach and fails the run, even when a retry passes (Codex, F11 rounds
 * 1 to 3). Kept here so that tool/test_voiceover_web_f11.py can make each
 * await fail in turn. Ends the attempt (log.done) and returns the three
 * verdicts for the spec to assert.
 */
export async function walk({ browser, slug, log, readPhrase, wait, focusStart, next, pressTab, settle, now = Date.now }) {
  const captureAfter = (action, ms, onPhrase) => capture({ readPhrase, wait, action, ms, onPhrase, now });
  const hold = (key) => (phrases) => holdCapture({ browser, slug, key, phrases, log });

  const { before, phrases: start } = await captureAfter(focusStart, 3000, hold('start'));
  const onStart = judgeStart(slug, start, before);
  log.print(record(browser, `${slug}-start`, start, onStart), 'start');
  await settle();

  // The walk goes on to the count even after a wrong move, so that the
  // record shows everything VoiceOver read on the way.
  const moves = [];
  for (let i = 0; i < 5 && !reachedCount(moves); i++) {
    const { phrases } = await captureAfter(next, 1500,
      (sofar) => holdMoves({ browser, slug, moves: [...moves, sofar], log }));
    moves.push(phrases);
    holdMoves({ browser, slug, moves, log });
  }
  const onMoves = judgeMoves(slug, moves);
  log.print(record(browser, `${slug}-moves`, moves.map((m) => m.join(' + ') || '(nothing)'), onMoves), 'moves');

  let onTab = null;
  if (THUMBS[slug].length > 1) {
    await focusStart();
    await settle();
    const { phrases: tab } = await captureAfter(pressTab, 3000, hold('tab'));
    onTab = judgeTab(slug, tab);
    log.print(record(browser, `${slug}-tab`, tab, onTab), 'tab');
  }
  log.done();
  return { onStart, onMoves, onTab };
}

/** A transcript record: `F11VO <browser> <key> [verdict <status>] | <spoken> (<status>: <reason>)`. */
export const record = (browserName, key, phrases, judged) =>
  `F11VO ${browserName} ${key} [verdict ${judged.verdict}] | ${said(phrases)} (${judged.verdict}: ${judged.reason})`;

/** The record of an attempt that stopped before it was done. */
export const abortedRecord = (browserName, slug, why) =>
  `F11VO ${browserName} ${slug} [aborted] | (aborted: ${String(why).split('\n')[0]})`;

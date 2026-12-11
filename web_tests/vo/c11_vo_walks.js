// How web_tests/vo/c11_popover_vo.spec.js judges what VoiceOver says in
// each example: on Difficulty before it is activated, as the popover opens,
// on VoiceOver's moves through the popover, and after Escape. Kept apart
// from the spec, with no VoiceOver and no browser, so that
// web_tests/c11_popover.spec.js can test it on made-up phrases in CI, as
// C08's c08_vo_walks.js is.
//
// Each phrase is judged alone, never the phrases joined, so a name in one
// phrase and a role in another cannot pass for a button. The forms below
// are VoiceOver's in Chromium as C08's and I08's recordings heard them,
// and as C11's own recording (docs/evidence/C11/voiceover-web.md) heard them
// ("<name>, button", "heading level <n>, <name>", a state word after the
// name).

const ALL = ['good-material', 'good-widgets', 'bad-no-state', 'bad-tab-skips', 'bad-back-leaves'];

/** The examples whose popover takes DOM focus, on Close, when it opens. */
export const FOCUS_MOVES = ALL.filter((s) => s !== 'bad-tab-skips');

/** The examples whose Difficulty says whether the popover is shown. */
export const STATE = ALL.filter((s) => s !== 'bad-no-state');

export const HEADING = 'Moderate';
export const TEXT = '300 m of climbing.';

const EXPANDED = /\bexpanded\b/i;
const COLLAPSED = /\bcollapsed\b/i;
const BUTTON = /\bbutton\b/i;

/**
 * VoiceOver's own hints, which it reads after a pause on an element: where
 * the cursor is ("You are currently on a button, inside of web content.",
 * "You are currently in a group."), and how to act on it ("To click this
 * button, press Control-Option-Space."). Each is matched as a whole
 * sentence, so that only the hint is removed from a phrase and any speech
 * before or after it in the same phrase is still judged (Codex, round 4).
 */
const HINT_SENTENCES = [
  // Where the cursor is, in its exact shape: the role VoiceOver names (its
  // multi-word roles first, then one word, or a heading's level), and where it is ("inside of web content"),
  // with or without its full stop. Bounded, so that page speech after a hint
  // with no full stop is kept, and the hint's role word never lends a role
  // to it (Codex, review round 5 of C09, and the C11 check after it).
  /You are currently (?:on|in) (?:a|an) (?:heading level \d|(?:radio|pop up|menu|toggle|disclosure triangle|tab) button|(?:secure )?text field|search (?:field|text field)|check ?box|combo box|list box|menu (?:item|bar)|tab group|web (?:area|content)|alert dialog|[a-z]+)(?:, inside of (?:a |an )?(?:web content|web area|dialog|alert dialog|group|[a-z]+))?\.?/g,
  // How to act, up to the exact key command, so that speech after a
  // command with no full stop is kept (Codex, review round 5 of C09).
  /\bTo [^.,]+, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?\.?/g,
];

/**
 * A macOS notification from Claude, the one app that notifies while a
 * recording runs, as VoiceOver reads it: "Claude, <title>, <text> group To
 * open the notifications menu, press Control-Option-N." Not the page's
 * speech: left out whole, but only in that shape, from the app's name to
 * the hint. Page speech before or after it leaves the phrase to be judged,
 * its hint sentence alone taken out, and the match never crosses one
 * notification's hint or sender into another's (Codex, review rounds 4 to 6 of C09).
 */
export const isNotification = (phrase) => /^Claude, (?:(?!To open the notifications menu|Claude, )[^])*\bgroup,? To open the notifications menu, press Control-Option-N\.?\s*$/.test(phrase);

/**
 * The first phrase in `lists` (arrays of phrases, nested or not) that holds a
 * notification's hint or its sender ("Claude, ", with or without the hint;
 * Codex, round 8 of C09) but is not a notification alone: page speech and a
 * notification read together, which cannot be told apart safely, since the
 * notification's own text can lend a role or a state. Every judge refuses
 * such a capture, and the example is to be recorded again (Codex, the C11
 * check after round 6 of C09).
 */
export function mixedNotification(...lists) {
  return lists.flat(Infinity).find(
    (p) => typeof p === 'string' && /To open the notifications menu, press Control-Option-N|\bClaude, /.test(p) && !isNotification(p),
  ) ?? null;
}
// `notification` marks the capture as spoiled, not a reading of the page:
// its record says so in a field of its own (status), which no speech can
// fake. The verdict is unchanged. As C16's.
const mixedVerdict = (p) => ({ verdict: 'wrong', notification: true, reason: `a notification was read together with page speech, record again: "${p}"` });

// The notification hint anywhere else in a phrase: page speech may be
// bundled with it, so such a phrase is not dropped but judged, with the
// hint sentence alone taken out (as C09's judge, Codex round 4 of C09).

/**
 * The page's speech in `phrase`: the phrase with VoiceOver's hint sentences
 * taken out and trimmed, or '' for a hint alone or a notification.
 */
export function speech(phrase) {
  if (isNotification(phrase)) return '';
  let out = phrase;
  for (const re of HINT_SENTENCES) out = out.replace(re, ' ');
  return out.replace(/\s+/g, ' ').trim();
}

/** The page's speech in `phrases`, hints taken out, phrases with none dropped. */
export const heardOf = (phrases) => phrases.map(speech).filter((p) => p !== '');

/**
 * Whether `phrase` is nothing but VoiceOver's hints (or a notification):
 * its "button" never counts as Difficulty's or Close's role.
 */
export const isHint = (phrase) => speech(phrase) === '';

/**
 * Whether `phrase` reads Difficulty as a button, in `state`: 'expanded'
 * (the word "expanded" and not "collapsed"), 'collapsed' (the other way
 * round), or null (neither word: bad-no-state's button, which has none).
 */
export function difficulty(raw, state) {
  const phrase = speech(raw);
  if (phrase === '' || !/\bDifficulty\b/.test(phrase) || !BUTTON.test(phrase)) return false;
  const e = EXPANDED.test(phrase);
  const c = COLLAPSED.test(phrase);
  if (state === 'expanded') return e && !c;
  if (state === 'collapsed') return c && !e;
  return !e && !c;
}

/** Whether `phrase` is a state word said alone, as a change of state is announced. */
export const stateAlone = (phrase, state) => speech(phrase).replace(/[\s,.]/g, '').toLowerCase() === state;

/**
 * The popover's parts, each as a test of one phrase: the heading read as a
 * level-3 heading, the text (its full stop aside), and Close with its role.
 */
export const PARTS = {
  heading: (raw) => { const p = speech(raw); return p.includes(HEADING) && /\bheading level 3\b/i.test(p); },
  text: (raw) => speech(raw).includes(TEXT.replace(/\.$/, '')),
  close: (raw) => { const p = speech(raw); return /\bClose\b/.test(p) && BUTTON.test(p); },
};

/** Whether `phrase` reads anything of the popover: its heading, text, or Close. */
export const fromPopover = (raw) => partsIn(raw).length > 0;

/**
 * The texts of the example screen around the popover, other than
 * Difficulty, which is judged on its own: the app bar's Back button and its
 * title, a level-1 heading, the example's title (ExampleScreen in lib/app/screens.dart, with the titles in
 * lib/techniques/c11_popover/c11_popover.dart), the line that says whether
 * it is a good or a bad example, the custom-solution note, a bad example's
 * defect, the "Example" heading, and the card's own texts (_Card in
 * lib/techniques/c11_popover/examples.dart): "Ridge loop", "8 km, about
 * three hours.", the count, and Directions. "Close" is the popover's, and
 * \bClose\b does not match the count's "Closed".
 */
export const SCREEN = [
  /\bBack\b/,
  /\bheading level 1\b/i,
  /\bA popover in a MenuAnchor\b/,
  /\bA popover in a RawMenuAnchor\b/,
  /\bA button that does not say the popover is open\b/,
  /\bA popover that Tab goes past\b/,
  /\bA popover that Back goes past\b/,
  /\b(?:Good|Bad) example for Popover\b/i,
  /\bCustom solution\b/i,
  /\bDefect\b/,
  /\bExample\b/,
  /\bRidge loop\b/,
  /\b8 km\b/,
  /\babout three hours\b/,
  /\bClosed: \d/,
  /\bDirections\b/,
];

/** Whether `phrase` reads the screen around the popover (SCREEN). */
export const readsScreen = (raw) => { const p = speech(raw); return p !== '' && SCREEN.some((re) => re.test(p)); };

const said = (phrases) => phrases.join(' / ');
const wrong = (reason) => ({ verdict: 'wrong', reason });
const right = (reason) => ({ verdict: 'right', reason });

/** Difficulty's state before activation, and after Escape, in `slug`: null where it has none. */
const closedState = (slug) => (STATE.includes(slug) ? 'collapsed' : null);
const openState = (slug) => (STATE.includes(slug) ? 'expanded' : null);

/**
 * The first of `phrases`, its hints left out, that says a state that is
 * not `state`, with why, or null. Every phrase is looked at, not only those
 * that name Difficulty, since VoiceOver announces a change of state with
 * the word alone ("expanded"). Where the example's button has no state
 * (`state` null, bad-no-state), either word is wrong; otherwise the
 * opposite word is.
 */
export function stateProblem(phrases, state) {
  for (const p of heardOf(phrases)) {
    const e = EXPANDED.test(p);
    const c = COLLAPSED.test(p);
    if (state === null && (e || c)) return `a state was said for a button that has none: "${p}"`;
    if (state === 'expanded' && c) return `"collapsed" was said with the popover open: "${p}"`;
    if (state === 'collapsed' && e) return `"expanded" was said with the popover closed: "${p}"`;
  }
  return null;
}

/**
 * Judges what VoiceOver says when its cursor is put on Difficulty, before
 * it is activated: something said, nothing of the screen around it or of
 * the popover, no state word but "collapsed" in any phrase (none at all in
 * bad-no-state), and Difficulty read as a button, with "collapsed" where it
 * has a state.
 */
export function judgeButton(slug, phrases) {
  { const mixed = mixedNotification(phrases); if (mixed) return mixedVerdict(mixed); }
  const heard = heardOf(phrases);
  if (heard.length === 0) return wrong('nothing was said on Difficulty');
  const other = heard.find((p) => readsScreen(p) || fromPopover(p));
  if (other) return wrong(`something other than Difficulty was read: "${other}"`);
  const state = closedState(slug);
  const contradiction = stateProblem(heard, state);
  if (contradiction) return wrong(contradiction);
  const off = heard.find((p) => /\bDifficulty\b/.test(p) && !difficulty(p, state));
  if (off) return wrong(`Difficulty was not read as a button${state ? `, ${state}` : ' with no state'}: "${off}"`);
  return heard.some((p) => difficulty(p, state))
    ? right(`Difficulty, a button${state ? `, ${state}` : ', with no state'}`)
    : wrong(`Difficulty was never read: ${said(heard)}`);
}

/**
 * Judges what VoiceOver says as the popover opens, after its activation of
 * Difficulty and before any move:
 *
 * - something must have been said, and nothing of the screen around the
 *   popover (readsScreen);
 * - no phrase may say "collapsed", and none any state in bad-no-state
 *   (stateProblem): stale or contradictory speech;
 * - where DOM focus moves to Close (FOCUS_MOVES), Close must be read as a
 *   button; Difficulty may be read too, but only in its open state;
 * - in bad-tab-skips, whose focus stays on Difficulty, nothing of the
 *   popover may be read, and the change must be announced: Difficulty read
 *   expanded, or "expanded" alone.
 */
export function judgeOpening(slug, opened) {
  { const mixed = mixedNotification(opened); if (mixed) return mixedVerdict(mixed); }
  const heard = heardOf(opened);
  if (heard.length === 0) return wrong('nothing was said as the popover opened');
  const behind = heard.find(readsScreen);
  if (behind) return wrong(`the screen around the popover was read as it opened: "${behind}"`);
  const state = openState(slug);
  const contradiction = stateProblem(heard, state);
  if (contradiction) return wrong(contradiction);
  const stale = heard.find((p) => /\bDifficulty\b/.test(p) && !difficulty(p, state));
  if (stale) return wrong(`Difficulty was read in a state it is not in: "${stale}"`);
  if (FOCUS_MOVES.includes(slug)) {
    return heard.some(PARTS.close)
      ? right('Close was read as a button')
      : wrong(`Close was not read: ${said(heard)}`);
  }
  const inside = heard.find(fromPopover);
  if (inside) return wrong(`the popover was read, where focus stays on Difficulty: "${inside}"`);
  return heard.some((p) => difficulty(p, 'expanded') || stateAlone(p, 'expanded'))
    ? right('the change to expanded was announced on Difficulty')
    : wrong(`the change to expanded was not announced: ${said(heard)}`);
}

/** The parts of the popover `phrase` reads: 'heading', 'text', 'close'. */
export function partsIn(raw) {
  const phrase = speech(raw);
  if (phrase === '') return [];
  const out = [];
  if (phrase.includes(HEADING)) out.push('heading');
  if (phrase.includes(TEXT.replace(/\.$/, ''))) out.push('text');
  if (/\bClose\b/.test(phrase)) out.push('close');
  return out;
}

/**
 * The parts VoiceOver's moves must read, one a move, in order: back from
 * Close (VO-Left) to the text and then the heading where DOM focus moved
 * to Close (FOCUS_MOVES); on from Difficulty (VO-Right) to the heading and
 * then the text in bad-tab-skips, whose moves stop before Close, as
 * VoiceOver's cursor on it would move DOM focus there and change what
 * Escape does.
 */
export const walkOrder = (slug) => (FOCUS_MOVES.includes(slug) ? ['text', 'heading'] : ['heading', 'text']);

/**
 * Judges VoiceOver's moves through the open popover. `moves` holds one
 * array per move, the phrases that move caused, kept apart; `opened` is what
 * was said as the popover opened, which is credited only with where
 * VoiceOver first landed (judgeOpening), never with a part a move must
 * read. Each move is judged alone:
 *
 * - there must be as many moves as walkOrder has parts, and each must have
 *   said something;
 * - no phrase of a move may read the screen around the popover
 *   (readsScreen), or Difficulty, alone or merged with a part (a move back
 *   to the trigger is not a move through the popover), or say "collapsed"
 *   (any state in bad-no-state);
 * - the n-th move must read the n-th part of walkOrder, in a phrase of its
 *   own kind (PARTS: the heading as a level-3 heading), and nothing else
 *   of the popover: a move that reads another part (a stuck or reversed
 *   walk) or a phrase that reads two parts at once (merged) is wrong.
 */
export function judgeWalk(slug, opened, moves) {
  { const mixed = mixedNotification(opened, moves); if (mixed) return mixedVerdict(mixed); }
  const order = walkOrder(slug);
  if (moves.length !== order.length) {
    return wrong(`${moves.length} moves were made, not ${order.length}`);
  }
  for (const [i, move] of moves.entries()) {
    const bad = judgeMove(slug, i, move);
    if (bad) return bad;
  }
  return right(`read, one a move: ${order.join(', then ')}`);
}

/**
 * What judgeWalk finds wrong with move `i` (0-based) on its own, or null:
 * judgeWalk applies it to every move, so a move it finds wrong makes the
 * walk wrong, whatever the other moves say. It does not look for a
 * notification; judgeWalk does that first, over the whole walk. The spec
 * uses it to keep a wrong move that a later step's failure would
 * otherwise lose (Codex, round 1 of the attempt records).
 */
export function judgeMove(slug, i, move) {
  const order = walkOrder(slug);
  if (i >= order.length) return wrong(`${i + 1} moves were made, not ${order.length}`);
  const heard = heardOf(move);
  const n = i + 1;
  if (heard.length === 0) return wrong(`move ${n} said nothing`);
  const behind = heard.find(readsScreen);
  if (behind) return wrong(`move ${n} read the screen around the popover: "${behind}"`);
  const trigger = heard.find((p) => /\bDifficulty\b/.test(p));
  if (trigger) return wrong(`move ${n} read Difficulty, which is outside the popover: "${trigger}"`);
  const contradiction = stateProblem(heard, openState(slug));
  if (contradiction) return wrong(`move ${n}: ${contradiction}`);
  const merged = heard.find((p) => partsIn(p).length > 1);
  if (merged) return wrong(`move ${n} read ${partsIn(merged).join(' and ')} in one phrase: "${merged}"`);
  const want = order[i];
  const other = heard.find((p) => partsIn(p).some((part) => part !== want));
  if (other) return wrong(`move ${n} read ${partsIn(other)[0]}, not ${want}: "${other}"`);
  if (!heard.some(PARTS[want])) return wrong(`move ${n} did not read ${want}: ${said(heard)}`);
  return null;
}

/**
 * What the spec holds after each move, to be printed if the attempt stops
 * before its walk is done, or null: the verdict judgeWalk would give the
 * walk whatever the moves still to come say. A notification read with page
 * speech spoils the walk whatever else it holds, so judgeWalk's spoiled
 * verdict comes first; otherwise the first move judgeMove finds wrong,
 * which judgeWalk would find too. (Codex, rounds 1 and 2 of the attempt
 * records.)
 */
export function walkSoFar(slug, opened, moves) {
  if (mixedNotification(opened, moves)) return judgeWalk(slug, opened, moves);
  for (const [i, move] of moves.entries()) {
    const bad = judgeMove(slug, i, move);
    if (bad) return bad;
  }
  return null;
}

/**
 * Judges what VoiceOver says after Escape (`escaped`): the return to
 * Difficulty must be announced, and nothing else may be read.
 *
 * - something must have been said: a missing return announcement is wrong;
 * - nothing of the popover (stale speech: it is gone), nothing of the screen
 *   around it, and no "expanded" in any phrase, nor any state word in
 *   bad-no-state (stateProblem);
 * - Difficulty must be read as a button, collapsed, or with no state in
 *   bad-no-state. In bad-tab-skips, where focus never left Difficulty,
 *   "collapsed" alone, the change announced, is the return too.
 */
export function judgeReturn(slug, escaped) {
  { const mixed = mixedNotification(escaped); if (mixed) return mixedVerdict(mixed); }
  const heard = heardOf(escaped);
  if (heard.length === 0) return wrong('nothing was said after Escape: no return to Difficulty was announced');
  const inside = heard.find(fromPopover);
  if (inside) return wrong(`the popover was read after Escape: "${inside}"`);
  const behind = heard.find(readsScreen);
  if (behind) return wrong(`the screen around the popover was read after Escape: "${behind}"`);
  const state = closedState(slug);
  const contradiction = stateProblem(heard, state);
  if (contradiction) return wrong(contradiction);
  const off = heard.find((p) => /\bDifficulty\b/.test(p) && !difficulty(p, state));
  if (off) return wrong(`Difficulty was read in a state it is not in: "${off}"`);
  if (heard.some((p) => difficulty(p, state))) return right(`back on Difficulty${state ? `, ${state}` : ''}`);
  if (slug === 'bad-tab-skips' && heard.some((p) => stateAlone(p, 'collapsed'))) {
    return right('the change to collapsed was announced on Difficulty');
  }
  return wrong(`the return to Difficulty was not announced: ${said(heard)}`);
}

/**
 * The phrases an action caused, from `observations`, the successive reads of
 * VoiceOver's last phrase after the action, given `before`, the read just
 * before it. Only speech left unchanged from before the action is dropped:
 * once something else has been heard, a return to the before-action phrase
 * is new speech and is kept (VoiceOver read Difficulty again, say). A read
 * equal to the one just before it is the same speech still showing, and is
 * dropped; an empty read changes nothing. As C08's.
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
 * The statuses a record may carry in its `[verdict …]` field, which
 * tool/voiceover_web.py reads instead of the text after " | ", where the
 * speech is: right, wrong, incomplete, and incomplete-notification for a
 * capture spoiled by a notification read with page speech (mixedVerdict). As
 * C16's (STATUSES in c16_vo_walks.js).
 */
export const STATUSES = ['right', 'wrong', 'incomplete', 'incomplete-notification'];

/** The status of a judgement, for its record's `[verdict …]` field. */
export function status(judged) {
  const s = judged.notification ? 'incomplete-notification' : judged.verdict;
  if (!STATUSES.includes(s)) throw new Error(`not a verdict: ${s}`);
  return s;
}

const shownOf = (phrases) => phrases.join(' / ') || '(nothing new)';

/**
 * One judged row's log record, `C11VO <browser> <key> [verdict <status>] |
 * <what was heard> [<state>] (<verdict>: <reason>)`: the status is a field
 * before the separator, so the speech after it cannot change how the tool
 * classes the row. `state`, where there is one, is what was read from the
 * page. The spec prints the record, with its attempt (withAttempt), as soon
 * as the row is judged, before the next step, which may fail (as C16's).
 */
const judgedRecord = (browser, key, shown, state, judged) =>
  `C11VO ${browser} ${key} [verdict ${status(judged)}] | ${shown}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;

/**
 * The record of an attempt that stopped before it was done, under the
 * walk's own key, with the error's first line: tool/voiceover_web.py lists
 * it as incomplete. As C16's.
 */
export const abortedRecord = (browser, slug, error) =>
  `C11VO ${browser} ${slug} [aborted] | ${String(error?.message ?? error).split('\n')[0]}`;

/** The record of what was said on Difficulty, judged by judgeButton. */
export const buttonRecord = (browser, slug, button, onButton) =>
  judgedRecord(browser, `${slug}-button`, shownOf(button), '', onButton);

/** The record of what was said as the popover opened, judged by judgeOpening. */
export const openedRecord = (browser, slug, opened, { isShown, focus, expanded }, opening) =>
  judgedRecord(browser, `${slug}-opened`, shownOf(opened), `shown: ${isShown}; focus on ${focus}; aria-expanded ${expanded}`, opening);

/** The record of the moves, each move's phrases kept apart, judged by judgeWalk. */
export const movesRecord = (browser, slug, moves, walk) =>
  judgedRecord(browser, `${slug}-moves`, moves.map((m, i) => `move ${i + 1}: ${shownOf(m)}`).join('; ') || '(no moves)', '', walk);

/** The record of what was said after Escape, judged by judgeReturn. */
export function escapeRecord(browser, slug, escaped, after, back) {
  const closed = after ? `${after.ok ? 'closed' : 'not closed'}; ${after.count}; focus on ${after.focus}` : '';
  return judgedRecord(browser, `${slug}-escape`, shownOf(escaped), closed, back);
}

/**
 * The log records of one example's VoiceOver run, one per row of the
 * transcript, each with a key of its own (`<slug>-button`,
 * `<slug>-opened`, `<slug>-moves`, `<slug>-escape`), as buttonRecord,
 * openedRecord, movesRecord and escapeRecord write them. The spec prints
 * each as soon as its row is judged; this is their order.
 */
export function records(browser, slug, { button, onButton, opened, isShown, focus, expanded, opening, moves, walk, escaped, after, back }) {
  return [
    buttonRecord(browser, slug, button, onButton),
    openedRecord(browser, slug, opened, { isShown, focus, expanded }, opening),
    movesRecord(browser, slug, moves, walk),
    escapeRecord(browser, slug, escaped, after, back),
  ];
}

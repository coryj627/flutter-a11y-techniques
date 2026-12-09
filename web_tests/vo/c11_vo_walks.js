// How web_tests/vo/c11_popover_vo.spec.js judges what VoiceOver says in
// each example: on Difficulty before it is activated, as the popover opens,
// on VoiceOver's moves through the popover, and after Escape. Kept apart
// from the spec, with no VoiceOver and no browser, so that
// web_tests/c11_popover.spec.js can test it on made-up phrases in CI, as
// C08's c08_vo_walks.js is.
//
// Each phrase is judged alone, never the phrases joined, so a name in one
// phrase and a role in another cannot pass for a button. No recording has
// been made for C11 (docs/specs/C11-popover.md, section 6): the forms below
// are VoiceOver's in Chromium as C08's and I08's recordings heard them
// ("<name>, button", "heading level <n>, <name>", a state word after the
// name), and the first recording is to confirm them.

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
 * Whether `phrase` is one of VoiceOver's own hints, which it reads after a
 * pause on an element: where the cursor is ("You are currently on a
 * button, inside of web content."), and how to act on it ("To click this
 * button, press Control-Option-Space."). A hint is not the element's
 * speech: it is left out of every judgement below, and its "button" never
 * counts as Difficulty's or Close's role (C08's isHint).
 */
export const isHint = (phrase) => /^You are currently on\b/.test(phrase) || /\bpress Control-Option\b/.test(phrase);

/**
 * Whether `phrase` reads Difficulty as a button, in `state`: 'expanded'
 * (the word "expanded" and not "collapsed"), 'collapsed' (the other way
 * round), or null (neither word: bad-no-state's button, which has none).
 */
export function difficulty(phrase, state) {
  if (isHint(phrase) || !/\bDifficulty\b/.test(phrase) || !BUTTON.test(phrase)) return false;
  const e = EXPANDED.test(phrase);
  const c = COLLAPSED.test(phrase);
  if (state === 'expanded') return e && !c;
  if (state === 'collapsed') return c && !e;
  return !e && !c;
}

/** Whether `phrase` is a state word said alone, as a change of state is announced. */
export const stateAlone = (phrase, state) => phrase.replace(/[\s,.]/g, '').toLowerCase() === state;

/**
 * The popover's parts, each as a test of one phrase: the heading read as a
 * level-3 heading, the text (its full stop aside), and Close with its role.
 */
export const PARTS = {
  heading: (p) => !isHint(p) && p.includes(HEADING) && /\bheading level 3\b/i.test(p),
  text: (p) => !isHint(p) && p.includes(TEXT.replace(/\.$/, '')),
  close: (p) => !isHint(p) && /\bClose\b/.test(p) && BUTTON.test(p),
};

/** Whether `phrase` reads anything of the popover: its heading, text, or Close. */
export const fromPopover = (phrase) =>
  !isHint(phrase) && (phrase.includes(HEADING) || phrase.includes(TEXT.replace(/\.$/, '')) || /\bClose\b/.test(phrase));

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
export const readsScreen = (phrase) => !isHint(phrase) && SCREEN.some((re) => re.test(phrase));

const said = (phrases) => phrases.join(' / ');
const wrong = (reason) => ({ verdict: 'wrong', reason });
const right = (reason) => ({ verdict: 'right', reason });

/** Difficulty's state before activation, and after Escape, in `slug`: null where it has none. */
const closedState = (slug) => (STATE.includes(slug) ? 'collapsed' : null);
const openState = (slug) => (STATE.includes(slug) ? 'expanded' : null);

/**
 * Judges what VoiceOver says when its cursor is put on Difficulty, before
 * it is activated: something said, nothing of the screen around it or of
 * the popover, and Difficulty read as a button, with "collapsed" where it
 * has a state and with no state word in bad-no-state. A phrase that reads
 * Difficulty in another state is wrong.
 */
export function judgeButton(slug, phrases) {
  const heard = phrases.filter((p) => !isHint(p));
  if (heard.length === 0) return wrong('nothing was said on Difficulty');
  const other = heard.find((p) => readsScreen(p) || fromPopover(p));
  if (other) return wrong(`something other than Difficulty was read: "${other}"`);
  const state = closedState(slug);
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
 * - something must have been said, nothing of the screen around the
 *   popover (readsScreen), and nothing stale: no reading of Difficulty
 *   still collapsed;
 * - where DOM focus moves to Close (FOCUS_MOVES), Close must be read as a
 *   button; Difficulty may be read too, but only in its open state, and
 *   in bad-no-state with no state word at all;
 * - in bad-tab-skips, whose focus stays on Difficulty, nothing of the
 *   popover may be read, and the change must be announced: Difficulty read
 *   expanded, or "expanded" alone.
 */
export function judgeOpening(slug, opened) {
  const heard = opened.filter((p) => !isHint(p));
  if (heard.length === 0) return wrong('nothing was said as the popover opened');
  const behind = heard.find(readsScreen);
  if (behind) return wrong(`the screen around the popover was read as it opened: "${behind}"`);
  const state = openState(slug);
  const stale = heard.find((p) => /\bDifficulty\b/.test(p) && !difficulty(p, state));
  if (stale) return wrong(`Difficulty was read in a state it is not in: "${stale}"`);
  if (!STATE.includes(slug)) {
    const word = heard.find((p) => EXPANDED.test(p) || COLLAPSED.test(p));
    if (word) return wrong(`a state was said for a button that has none: "${word}"`);
  }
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

/**
 * Judges VoiceOver's moves through the open popover (`moves`), with what
 * was said as it opened (`opened`), which counts, since VoiceOver lands on
 * Close as the popover opens and is not moved back onto it:
 *
 * - the moves must have said something;
 * - no phrase may read the screen around the popover (readsScreen), or
 *   Difficulty still collapsed;
 * - the heading as a level-3 heading, the text, and, where focus moves into
 *   the popover, Close as a button must all be read. In bad-tab-skips the
 *   moves stop before Close, as VoiceOver's cursor on it would move DOM
 *   focus there and change what Escape does.
 */
export function judgeWalk(slug, opened, moves) {
  const moved = moves.filter((p) => !isHint(p));
  if (moved.length === 0) return wrong('the moves through the popover said nothing');
  const behind = moved.find(readsScreen);
  if (behind) return wrong(`the screen around the popover was read: "${behind}"`);
  const all = [...opened, ...moves].filter((p) => !isHint(p));
  const stale = all.find((p) => difficulty(p, 'collapsed'));
  if (stale) return wrong(`Difficulty was read collapsed with the popover open: "${stale}"`);
  const need = FOCUS_MOVES.includes(slug) ? ['heading', 'text', 'close'] : ['heading', 'text'];
  const missing = need.filter((part) => !all.some(PARTS[part]));
  return missing.length === 0
    ? right(`read: ${need.join(', ')}`)
    : wrong(`never read: ${missing.join(', ')}; heard: ${said(all)}`);
}

/**
 * Judges what VoiceOver says after Escape (`escaped`): the return to
 * Difficulty must be announced, and nothing else may be read.
 *
 * - something must have been said: a missing return announcement is wrong;
 * - nothing of the popover (stale speech: it is gone), nothing of the screen
 *   around it, and no reading of Difficulty still expanded;
 * - Difficulty must be read as a button, collapsed, or with no state in
 *   bad-no-state. In bad-tab-skips, where focus never left Difficulty,
 *   "collapsed" alone, the change announced, is the return too.
 */
export function judgeReturn(slug, escaped) {
  const heard = escaped.filter((p) => !isHint(p));
  if (heard.length === 0) return wrong('nothing was said after Escape: no return to Difficulty was announced');
  const inside = heard.find(fromPopover);
  if (inside) return wrong(`the popover was read after Escape: "${inside}"`);
  const behind = heard.find(readsScreen);
  if (behind) return wrong(`the screen around the popover was read after Escape: "${behind}"`);
  const state = closedState(slug);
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
 * The log records of one example's VoiceOver run, one per row of the
 * transcript, each with a key of its own (`<slug>-button`,
 * `<slug>-opened`, `<slug>-moves`, `<slug>-escape`): tool/voiceover_web.py
 * keeps the last record per browser and key, so a verdict on a line of its
 * own with the slug's key would replace the speech. Each record holds what
 * was heard, the state read from the page, and the verdict after it.
 */
export function records(browser, slug, { button, onButton, opened, isShown, focus, expanded, opening, moves, walk, escaped, after, back }) {
  const s = (phrases) => phrases.join(' / ') || '(nothing new)';
  const closed = after ? `${after.ok ? 'closed' : 'not closed'}; ${after.count}; focus on ${after.focus}` : '';
  return [
    `C11VO ${browser} ${slug}-button | ${s(button)} (${onButton.verdict}: ${onButton.reason})`,
    `C11VO ${browser} ${slug}-opened | ${s(opened)} [shown: ${isShown}; focus on ${focus}; aria-expanded ${expanded}] (${opening.verdict}: ${opening.reason})`,
    `C11VO ${browser} ${slug}-moves | ${s(moves)} (${walk.verdict}: ${walk.reason})`,
    `C11VO ${browser} ${slug}-escape | ${s(escaped)} [${closed}] (${back.verdict}: ${back.reason})`,
  ];
}

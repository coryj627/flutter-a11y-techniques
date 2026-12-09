// How web_tests/vo/c16_toolbar_vo.spec.js judges what VoiceOver says in
// each example: on the place the walk starts, on each of VoiceOver's moves
// through the toolbar's buttons and past them, and on the move back to what
// comes before the buttons. Kept apart from the spec, with no VoiceOver and
// no browser, so that web_tests/c16_toolbar.spec.js can test it on made-up
// phrases in CI, as C08's c08_vo_walks.js and C11's c11_vo_walks.js are.
//
// Each move is judged alone, and each phrase of a move alone, never the
// phrases joined, so a name in one phrase and a role in another cannot pass
// for a button. Each phrase, its hint sentences taken out, must be one of
// the whole announcements the place permits, and nothing more (Codex,
// round 1 of C16: words matched anywhere in a phrase let "Copy. Back,
// button" pass for Copy). The forms are the ones C16's first web recording
// measured in Chromium, each accepted exactly and nothing looser: a button
// is "<name> button", with no comma, then its text "<name>" alone may come
// as a phrase of its own right after it; the unnamed Print is "button"
// alone; Copy given focus in good-widgets is "Copy button Note actions
// group", the group VoiceOver enters named after the button; the toolbar's
// name is "Note actions", and in good-widgets "Note actions group"; the
// move past good-widgets' Print is "end of Note actions group", then
// "Copy" alone; and a text of the note is that text alone.
// The helpers that take VoiceOver's hints and macOS notifications out
// (HINT_SENTENCES, isNotification, mixedNotification, speech, heardOf,
// isHint, newPhrases) are copied from C11's c11_vo_walks.js unchanged.

const ALL = ['good-material', 'good-widgets', 'bad-unnamed', 'bad-no-keyboard'];

/**
 * The examples whose buttons take DOM focus: the walk starts on Copy, by
 * focus, and goes forward. In bad-no-keyboard no button can take focus, so
 * the walk starts on Save and goes back, to Copy and one past it.
 */
export const KEYBOARD = ALL.filter((s) => s !== 'bad-no-keyboard');

/** The examples whose toolbar has a name, a text before its buttons. */
export const NAMED = ALL.filter((s) => s !== 'bad-no-keyboard');

export const TOOLBAR = 'Note actions';
export const BUTTONS = ['Copy', 'Share', 'Print'];

/** The note's texts after the toolbar, which the move past it reads. */
export const AFTER = ['Eggs, bread, apples.', 'Pressed: none'];

/** The note's title, before the toolbar. */
export const BEFORE = 'Shopping list';

const BUTTON = /\bbutton\b/i;

/**
 * Words that contradict what the page has: Flutter has no toolbar role
 * (FL-790), so "toolbar" said for any of it is speech this page cannot
 * cause; and the buttons are plain, enabled buttons, never dimmed or
 * toggles. Looked for in every phrase of every capture.
 */
const CONTRADICTIONS = [
  // A role, as VoiceOver says one: the word after a name, at the end of
  // the announcement (with a count of items, if VoiceOver gives one), not
  // the word inside the page's own text (Codex, the first recording of C16:
  // the defect line "Tab goes past the toolbar, and ..." is page text).
  [/(?:^|\s)tool ?bar(?:,? \d+ items?)?\.?$/i, 'a toolbar was announced, where the page has no toolbar role'],
  [/\bdimmed\b/i, 'a button was said to be dimmed'],
  [/\bunavailable\b/i, 'a button was said to be unavailable'],
  [/\btoggle button\b/i, 'a toggle button was announced'],
];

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
// its record says so in a field of its own (STATUSES), which no speech can
// fake (Codex, round 3 of C16).
const mixedVerdict = (p) => ({ verdict: 'wrong', notification: true, reason: `a notification was read together with page speech, record again: "${p}"` });

// C16's own, outside C11's helpers: a capture with a whole notification
// and no page speech left once hints and notifications are taken out
// (heardOf) is spoiled as a mixed one is, not "said nothing", since the
// page's speech may have been lost under it; an empty capture, or one of
// hints alone, stays wrong (the coordinator, after round 7 of C16; Codex,
// round 8: a hint beside the notification once escaped this).
const onlyNotifications = (phrases) =>
  phrases.some((p) => typeof p === 'string' && isNotification(p)) && heard16(phrases).length === 0;
const notificationVerdict = (phrases) => ({ verdict: 'wrong', notification: true, reason: `only a notification was read, record again: "${phrases.join(' / ')}"` });
/** The spoiled verdict for `phrases`, mixed or a notification with no page speech, or null. */
function spoiled(phrases) {
  const mixed = mixedNotification(phrases);
  if (mixed) return mixedVerdict(mixed);
  return onlyNotifications(phrases) ? notificationVerdict(phrases) : null;
}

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
 * its "button" never counts as a button's role.
 */
export const isHint = (phrase) => speech(phrase) === '';

/**
 * C16's own hint sentences, outside C11's helpers: VoiceOver's "You are
 * currently on a selectable text, inside of web content.", whose two-word
 * role C11's HINT_SENTENCES does not know, so that "text, inside of web
 * content." was left as speech (the first recording of C16). Taken out
 * before C11's speech().
 */
const C16_HINTS = [/You are currently on (?:a|an) selectable text(?:, inside of (?:web content|web area))?\.?/g];

/** The page's speech in `raw`: C16's hints, then C11's (speech), taken out. */
export const pageSpeech = (raw) => speech(C16_HINTS.reduce((out, re) => out.replace(re, ' '), raw));

/** The page's speech in `phrases`, as heardOf, with C16's hints taken out too. */
export const heard16 = (phrases) => phrases.map(pageSpeech).filter((p) => p !== '');

/**
 * The toolbar's buttons `phrase` names, in the order of BUTTONS. A phrase
 * that names two is two buttons read as one.
 */
export const buttonsIn = (raw) => BUTTONS.filter((b) => new RegExp(`\\b${b}\\b`).test(pageSpeech(raw)));

/**
 * The page's speech in `raw` as one whole announcement: hints taken out,
 * a full stop at its end dropped, VoiceOver's case of "button" kept as said.
 */
const whole = (raw) => pageSpeech(raw).replace(/\.$/, '');

/** Whether `raw` is, whole, one of the announcements in `forms`. */
const isOneOf = (raw, forms) => forms.map((f) => f.replace(/\.$/, '')).includes(whole(raw));

/**
 * Whether `phrase` is, whole, the button `name` announced as a button:
 * "<name> button", as measured, and nothing else, so that no other
 * element's role or name can lend itself. With `name` null, a button with
 * no name: "button" alone (bad-unnamed's Print).
 */
export const readsButton = (raw, name) => isOneOf(raw, [name === null ? 'button' : `${name} button`]);

/** Copy given focus in good-widgets, as measured: the button, then the group VoiceOver enters. */
export const ENTERING_GROUP = `Copy button ${TOOLBAR} group`;

/** The move past good-widgets' Print, as measured: VoiceOver leaves the group. */
export const LEAVING_GROUP = `end of ${TOOLBAR} group`;

/**
 * What is wrong with `heard` (page speech) as VoiceOver's reading of the
 * button `name`, or null: at least one phrase, the first the button's
 * announcement (`announce`, "<name> button" unless given), and after it
 * only the button's text, "<name>" alone, as a phrase of its own right
 * after an announcement, as measured. A text with no announcement before
 * it is no reading of a button.
 */
export function buttonProblem(heard, name, announce = null) {
  const form = announce ?? (name === null ? 'button' : `${name} button`);
  if (heard.length === 0) return 'nothing was said';
  for (const [i, p] of heard.entries()) {
    if (isOneOf(p, [form])) continue;
    if (name !== null && i > 0 && isOneOf(p, [name]) && isOneOf(heard[i - 1], [form])) continue;
    return `something other than ${name ?? 'a button with no name'}, read as "${form}"${name === null ? '' : ` and then its text`}, was read: "${p}"`;
  }
  return null;
}

/** Whether `heard` (page speech) is the button `name` read as measured (buttonProblem). */
export const readsButtonMove = (heard, name) => buttonProblem(heard, name) === null;

/**
 * Whether `phrase` is, whole, the toolbar's name: its text, and in
 * good-widgets its group read with its role, "Note actions group", as
 * measured.
 */
export const readsName = (raw, slug) => isOneOf(raw, slug === 'good-widgets' ? [`${TOOLBAR} group`] : [TOOLBAR]);

/** Whether `phrase` is, whole, a text of the note after the toolbar. */
export const readsAfter = (raw) => isOneOf(raw, AFTER);

/**
 * The texts of the example screen other than the note: the app bar's Back
 * and its title, a level-1 heading, the example's title (the titles in
 * lib/techniques/c16_toolbar/c16_toolbar.dart), the line that says whether
 * it is a good or a bad example, the custom-solution note, a bad example's
 * defect, and the "Example" heading. "Save" is the note's button after the
 * text, which no move here reaches.
 */
export const SCREEN = [
  /\bBack\b/,
  /\bheading level 1\b/i,
  /\bAn AppBar whose actions are named icon buttons\b/,
  /\bA named group of icon buttons\b/,
  /\bAn icon button with no name\b/,
  /\bIcons that the keyboard cannot reach\b/,
  /\b(?:Good|Bad) example for Toolbar\b/i,
  /\bCustom solution\b/i,
  /\bDefect\b/,
  /\bExample\b/,
  /\bSave\b/,
];

/** Whether `phrase` reads the screen around the note (SCREEN). */
export const readsScreen = (raw) => { const p = pageSpeech(raw); return p !== '' && SCREEN.some((re) => re.test(p)); };

const said = (phrases) => phrases.join(' / ');
const wrong = (reason) => ({ verdict: 'wrong', reason });
const right = (reason) => ({ verdict: 'right', reason });

/** The first contradiction (CONTRADICTIONS) in any phrase of `lists`, or null. */
export function contradiction(...lists) {
  for (const p of heard16(lists.flat(Infinity))) {
    for (const [re, why] of CONTRADICTIONS) if (re.test(p)) return `${why}: "${p}"`;
  }
  return null;
}

/** What the n-th button is read as: its name, or null for bad-unnamed's Print. */
const nameOf = (slug, button) => (slug === 'bad-unnamed' && button === 'Print' ? null : button);

/** The announcement of the control the walk starts on, as measured. */
export const startForm = (slug) => (slug === 'bad-no-keyboard' ? 'Save button' : slug === 'good-widgets' ? ENTERING_GROUP : 'Copy button');

/**
 * Judges what VoiceOver says where the walk starts: Copy, given DOM focus,
 * in the examples whose buttons take it (KEYBOARD), read as a button and
 * nothing else; Save, in bad-no-keyboard, read as a button.
 *
 * `before` is the phrase VoiceOver had said just before focus was given,
 * which the capture compares its reads against and drops when repeated
 * (newPhrases). If the capture has no announcement of the control, and
 * `before` is exactly that announcement (startForm), VoiceOver was already
 * on the control and the capture dropped the repeat: the start is
 * incomplete, to record again, if the rest is no more than the control's
 * text. Without `before`, or with any other, the start is judged as said.
 */
export function judgeStart(slug, phrases, before = null) {
  { const spoilt = spoiled(phrases); if (spoilt) return spoilt; }
  const heard = heard16(phrases);
  const c = contradiction(heard);
  if (c) return wrong(c);
  const form = startForm(slug);
  const name = slug === 'bad-no-keyboard' ? 'Save' : 'Copy';
  // `before` is compared as newPhrases compares it: whitespace made one
  // space and trimmed, as the spec's tidy() does, and nothing else; a hint
  // or a stop in it means the capture would not have dropped the
  // announcement (Codex, round 10 of C16).
  if (typeof before === 'string' && before.replace(/\s+/g, ' ').trim() === form && !heard.some((p) => isOneOf(p, [form]))
    && heard.every((p) => isOneOf(p, [name]))) {
    return { verdict: 'incomplete', reason: `VoiceOver was already on ${name}; the capture drops the repeated announcement, "${form}", record again` };
  }
  if (heard.length === 0) return wrong('nothing was said where the walk starts');
  if (KEYBOARD.includes(slug)) {
    const problem = buttonProblem(heard, 'Copy', slug === 'good-widgets' ? ENTERING_GROUP : null);
    if (problem) return wrong(problem);
    return right(slug === 'good-widgets' ? `Copy, a button, in the group "${TOOLBAR}"` : 'Copy, a button');
  }
  const problem = buttonProblem(heard, 'Save');
  if (problem) return wrong(problem);
  return right('Save, a button');
}

/**
 * The parts the moves must read, one a move, in order: forward from Copy,
 * Share, Print and then a text of the note after the toolbar, where the
 * buttons take focus (KEYBOARD); back from Save in bad-no-keyboard, the
 * note's texts (any number of moves, each of them a text after the
 * toolbar), then Print, Share and Copy.
 */
export const walkOrder = (slug) => (KEYBOARD.includes(slug) ? ['Share', 'Print', 'after'] : ['Print', 'Share', 'Copy']);

const ORDER_BACK = ['Print', 'Share', 'Copy'];

/**
 * Judges one of VoiceOver's moves, `move`, the phrases it caused, the
 * `i`-th (from 0), given the moves before it (`prior`), so that the spec
 * can judge each move as soon as it is captured and print a wrong one
 * before the next capture can fail (Codex, round 4 of C16). The move alone
 * decides, each phrase whole:
 *
 * - a notification read with page speech spoils this move only
 *   (mixedVerdict, its `notification` set);
 * - it must say something, and no phrase may say a contradiction
 *   (CONTRADICTIONS), read the screen around the note (SCREEN), or name
 *   two of the toolbar's buttons (merged);
 * - forward (KEYBOARD): move 1 is Share and move 2 Print, each read as a
 *   button (buttonProblem: "<name> button", then its text alone may
 *   follow; "button" alone for bad-unnamed's Print), move 3 the note's
 *   texts after the toolbar, or in good-widgets "end of Note actions
 *   group" then "Copy" alone (measured), and there is no move 4;
 * - back (bad-no-keyboard): the note's texts after the toolbar until Print
 *   is read, then Print, Share and Copy, one a move, and nothing after
 *   Copy. Where an earlier move was spoiled, what it read is not known, so
 *   the next move may be any button it could have left the walk before; a
 *   later clean button fixes the place again (backPositions).
 */
export function judgeMove(slug, i, move, prior = []) {
  { const spoilt = spoiled(move); if (spoilt) return spoilt; }
  const n = i + 1;
  const heard = heard16(move);
  if (heard.length === 0) return wrong(`move ${n} said nothing`);
  const c = contradiction(heard);
  if (c) return wrong(`move ${n}: ${c}`);
  const behind = heard.find(readsScreen);
  if (behind) return wrong(`move ${n} read the screen around the note: "${behind}"`);
  const merged = heard.find((p) => buttonsIn(p).length > 1);
  if (merged) return wrong(`move ${n} read ${buttonsIn(merged).join(' and ')} in one phrase: "${merged}"`);
  if (KEYBOARD.includes(slug)) {
    if (i >= 3) return wrong(`move ${n}: more than 3 moves were made`);
    if (i < 2) {
      const name = nameOf(slug, ['Share', 'Print'][i]);
      const problem = buttonProblem(heard, name);
      if (problem) return wrong(`move ${n}: ${problem}`);
      return right(`move ${n}: ${name ?? 'a button with no name'}`);
    }
    // good-widgets: VoiceOver leaves the group, "end of Note actions
    // group", then reads "Copy" alone, as measured in every attempt of
    // C16's first recording, and not the note after the toolbar. Accepted
    // exactly; anything else here is judged as below.
    if (slug === 'good-widgets' && isOneOf(heard[0], [LEAVING_GROUP])) {
      if (heard.length === 2 && isOneOf(heard[1], ['Copy'])) {
        return right(`move 3: "${LEAVING_GROUP}", then Copy, as measured`);
      }
      return wrong(`move 3 read other than "${LEAVING_GROUP}", then Copy, exactly: "${heard.join(' / ')}"`);
    }
    if (slug === 'good-widgets') return wrong(`move 3 read something other than "${LEAVING_GROUP}", then Copy: "${heard.join(' / ')}"`);
    const button = heard.find((p) => buttonsIn(p).length > 0 || BUTTON.test(p));
    if (button) return wrong(`move 3 read a button, not past the toolbar: "${button}"`);
    const other = heard.find((p) => !readsAfter(p));
    if (other) return wrong(`move 3 read something other than the note after the toolbar: "${other}"`);
    return right('move 3: the note after the toolbar');
  }
  // Back from Save in bad-no-keyboard: where the walk can be now.
  const at = backPositions(slug, prior);
  if (at.has(0) && heard.every(readsAfter)) return right(`move ${n}: the note after the toolbar`);
  const wants = ORDER_BACK.filter((_, k) => at.has(k));
  if (wants.length === 0) return wrong(`move ${n} came after Copy, where the walk ends`);
  for (const want of wants) if (readsButtonMove(heard, want)) return right(`move ${n}: ${want}`);
  return wrong(`move ${n} read something other than ${wants.map((w) => `"${w} button"`).join(' or ')}: "${heard.join(' / ')}"`);
}

/**
 * Where the walk back from Save in bad-no-keyboard can be after `prior`:
 * the set of positions, 0 before Print (the note's texts), then 1, 2 and 3
 * once Print, Share and Copy are read. A move is judged against the
 * buttons one past a position in the set (and the note's texts at 0). A
 * clean move narrows the set to exactly where it put the walk; a move
 * whose reading is not known, spoiled by a notification or itself wrong,
 * keeps every place in the set and adds the one after each, since it may
 * have left VoiceOver where it was or moved it to the next button. So
 * after a spoiled move and a clean Print, only Share is next (Codex, round
 * 5 of C16), and a spoiled move after Print or Share that did not move
 * VoiceOver is no failure (Codex, round 6 of C16).
 */
export function backPositions(slug, prior) {
  let at = new Set([0]);
  for (const [i, m] of prior.entries()) {
    const known = !spoiled(m) && judgeMove(slug, i, m, prior.slice(0, i)).verdict === 'right';
    if (!known) {
      at = new Set([...at].flatMap((k) => (k < 3 ? [k, k + 1] : [k])));
      continue;
    }
    const heard = heard16(m);
    const k = ORDER_BACK.findIndex((b) => readsButtonMove(heard, b));
    at = new Set([k < 0 ? 0 : k + 1]);
  }
  return at;
}

/**
 * Where the walk back from Save in bad-no-keyboard stands after `moves`,
 * for the spec's decision to move again (Codex, round 7 of C16): 'done'
 * once a clean Copy has been read, so that the walk is surely on Copy;
 * 'uncertain' where a spoiled move may or may not have reached Copy; and
 * 'more' while Copy is still ahead. The walk never stops on a capture
 * that merely mentions Copy, a notification's text included.
 */
export function backWalkStep(slug, moves) {
  const at = backPositions(slug, moves);
  if (at.size === 1 && at.has(3)) return 'done';
  return at.has(3) ? 'uncertain' : 'more';
}

/**
 * Whether `phrases`, captured on a move back where the walk is
 * 'uncertain' (backWalkStep), is the move back from Copy rather than a
 * move to Copy: a spoiled move had reached Copy, and VoiceOver went on to
 * what comes before the buttons, the note's title, read clean and alone.
 * Then the spec takes it as the back move; any other capture is a move,
 * judged as one.
 */
export function isBackFromCopy(slug, moves, phrases) {
  if (backWalkStep(slug, moves) !== 'uncertain' || spoiled(phrases)) return false;
  const heard = heard16(phrases);
  return heard.length > 0 && heard.every((p) => isOneOf(p, [BEFORE]));
}

/**
 * Judges VoiceOver's moves. `moves` holds one array per move, the phrases
 * that move caused, kept apart. Each move is judged alone (judgeMove), and
 * a wrong verdict from any move that no notification spoiled makes the
 * walk wrong; only where no clean move is wrong does a spoiled move make
 * it incomplete, to record again (Codex, round 4 of C16: one spoiled move
 * once hid another that was plainly wrong). Then the walk must be whole:
 * forward (KEYBOARD), exactly three moves; back (bad-no-keyboard), ending
 * on Copy, with Print, Share and Copy each read.
 */
export function judgeWalk(slug, moves) {
  if (moves.length === 0) return wrong('no moves were made');
  const judged = moves.map((m, i) => judgeMove(slug, i, m, moves.slice(0, i)));
  const bad = judged.find((j) => j.verdict === 'wrong' && !j.notification);
  if (bad) return wrong(bad.reason);
  const spoiled = judged.find((j) => j.notification);
  if (spoiled) return spoiled;
  if (KEYBOARD.includes(slug)) {
    if (moves.length !== 3) return wrong(`${moves.length} moves were made, not 3`);
    return right(`Share, ${nameOf(slug, 'Print') ? 'Print' : 'a button with no name'}, then ${slug === 'good-widgets' ? `"${LEAVING_GROUP}"` : 'the note after the toolbar'}, one a move`);
  }
  const buttons = moves.filter((m) => !heard16(m).every(readsAfter)).length;
  if (buttons !== 3) return wrong(`${buttons} moves after the note's texts, not 3 (Print, Share, Copy)`);
  return right('the note, then Print, Share and Copy as buttons, one a move');
}

/**
 * The walk back in bad-no-keyboard judged as the spec ends it: when its
 * move limit came with no clean Copy read (backWalkStep) and no capture
 * taken as the move back from Copy (`back`, isBackFromCopy), the walk did
 * not settle, and no further step is judged as the move back. Then a wrong
 * verdict from a move no notification spoiled stands; anything else ends
 * the attempt incomplete-notification, to record again (Codex, round 8 of
 * C16). Every other walk is judgeWalk's.
 */
export function judgeWalkAtLimit(slug, moves, back) {
  const walk = judgeWalk(slug, moves);
  if (slug !== 'bad-no-keyboard' || back !== null || backWalkStep(slug, moves) === 'done') return walk;
  const clean = moves.map((m, i) => judgeMove(slug, i, m, moves.slice(0, i))).find((j) => j.verdict === 'wrong' && !j.notification);
  if (clean) return walk;
  return { verdict: 'wrong', notification: true, reason: `the walk back did not settle on Copy in ${moves.length} moves, record again` };
}

/** Whether the spec takes a move back from Copy after the walk: not when the walk back did not settle. */
export const walkSettled = (slug, moves, back) =>
  slug !== 'bad-no-keyboard' || back !== null || backWalkStep(slug, moves) === 'done';

/** The verdict on the move back where none was taken, the walk not settled. */
export const unsettledBack = () =>
  ({ verdict: 'wrong', notification: true, reason: 'no move back was taken: the walk back did not settle on Copy, record again' });

/**
 * Judges the move back from Copy (`back`), to what comes before the
 * buttons: the toolbar's name in the named examples (NAMED), and nothing
 * else; the note's title in bad-no-keyboard, which has no name, and
 * nothing else.
 */
export function judgeBack(slug, back) {
  { const spoilt = spoiled(back); if (spoilt) return spoilt; }
  const heard = heard16(back);
  if (heard.length === 0) return wrong('the move back from Copy said nothing');
  const c = contradiction(heard);
  if (c) return wrong(c);
  const button = heard.find((p) => buttonsIn(p).length > 0 || BUTTON.test(p));
  if (button) return wrong(`the move back from Copy read a button: "${button}"`);
  const behind = heard.find(readsScreen);
  if (behind) return wrong(`the move back from Copy read the screen around the note: "${behind}"`);
  if (NAMED.includes(slug)) {
    const other = heard.find((p) => !readsName(p, slug));
    return other
      ? wrong(`something other than the toolbar's name was read: "${other}"`)
      : right(`the toolbar's name, ${TOOLBAR}`);
  }
  const other = heard.find((p) => !isOneOf(p, [BEFORE]));
  return other
    ? wrong(`something other than the note's title was read: "${other}"`)
    : right('the note\'s title, the toolbar having no name');
}

/**
 * The phrases an action caused, from `observations`, the successive reads of
 * VoiceOver's last phrase after the action, given `before`, the read just
 * before it. Only speech left unchanged from before the action is dropped:
 * once something else has been heard, a return to the before-action phrase
 * is new speech and is kept. A read equal to the one just before it is the
 * same speech still showing, and is dropped; an empty read changes nothing.
 * As C08's and C11's.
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
 * capture spoiled by a notification read with page speech (mixedVerdict).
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
 * One row's log record, `C16VO <browser> <key> [verdict <status>] | <what
 * was heard> (<verdict>: <reason>)`: the status is a field before the
 * separator, so the speech after it cannot change how the tool classes the
 * row. Printed as soon as the row's capture is judged, before the walk's
 * next step, which may fail (Codex, round 3 of C16).
 */
export const record = (browser, key, shown, judged) =>
  `C16VO ${browser} ${key} [verdict ${status(judged)}] | ${shown} (${judged.verdict}: ${judged.reason})`;

/**
 * The record of where the walk starts, with the phrase said before focus,
 * when the capture kept it: "<phrases>; before: <phrase>".
 */
export const startRecord = (browser, slug, start, onStart, before) =>
  record(browser, `${slug}-start`, `${shownOf(start)}${typeof before === 'string' ? `; before: ${before || '(nothing)'}` : ''}`, onStart);

/** The record of the moves, each move's phrases kept apart. */
export const movesRecord = (browser, slug, moves, walk) =>
  record(browser, `${slug}-moves`, moves.map((m, i) => `move ${i + 1}: ${shownOf(m)}`).join('; ') || '(no moves)', walk);

/** The record of the move back from Copy. */
export const backRecord = (browser, slug, back, onBack) => record(browser, `${slug}-back`, shownOf(back), onBack);

/**
 * The record of an attempt that stopped before its walk was done, under
 * the walk's own key, with the error's first line: tool/voiceover_web.py
 * lists it as incomplete.
 */
export const abortedRecord = (browser, slug, error) =>
  `C16VO ${browser} ${slug} [aborted] | ${String(error?.message ?? error).split('\n')[0]}`;

/**
 * The log records of one example's VoiceOver run, one per row of the
 * transcript, each with a key of its own (`<slug>-start`, `<slug>-moves`,
 * `<slug>-back`), as startRecord, movesRecord and backRecord write them.
 * The spec prints each as soon as its row is judged; this is their order.
 */
export function records(browser, slug, { start, onStart, before, moves, walk, back, onBack }) {
  return [
    startRecord(browser, slug, start, onStart, before),
    movesRecord(browser, slug, moves, walk),
    backRecord(browser, slug, back, onBack),
  ];
}

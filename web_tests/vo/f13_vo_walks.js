// What VoiceOver on macOS must say at each row of F13's web walks, and the
// log records the spec prints. Shared by f13_select_picker_listbox_vo.spec.js
// and nothing else; no VoiceOver here, so it can be read on its own.
//
// Every row is judged by whole utterances: the new phrases VoiceOver was
// given after the row's action, in order, must be exactly one of the row's
// expected lists. A word match would let extra speech pass: "Card" is both
// the value and a word of the status line.

export const ALL = ['good-form-field', 'good-picker', 'good-popup-picker', 'bad-no-label', 'bad-select-only-menu'];

/** The examples whose control is a DropdownButton. */
export const DROPDOWNS = ['good-form-field', 'bad-no-label'];

/**
 * slug -> row -> the lists of phrases that are right, each list exactly as
 * heard in the recordings, VoiceOver's hints taken out (speech); for the
 * `chosen` row, the control's new name, judged by judgeChosen. A row
 * missing from an example is not walked for it.
 *
 * - `control`: VoiceOver's cursor moved back onto the control from Pay; on
 *   `good-picker`, DOM focus given to its slider, which the cursor follows
 *   (one move back from Pay reaches only the end of the label's group).
 * - `opened`: VoiceOver's activation (VO-Space) on the control.
 * - `moved`: Down, passed to the page, in a DropdownButton's open menu.
 * - `chosen`: Enter on Transfer: the menu closes, focus back on the control.
 * - `picker`: Tab in the open popup, which Flutter leaves to the browser
 *   and the browser takes to the slider (FL-644).
 *
 * The menu's items are read with the wrong places, "2 of 4" for the first
 * of three: the menu owns its three items, and Chromium counts the empty
 * group they leave as its first child (FL-776). Nothing says which item is
 * chosen (FL-641), and the control says no role of a select (FL-640).
 */
export const EXPECTED = {
  'good-form-field': {
    control: [['Payment type Card collapsed button']],
    opened: [['Card menu item (2 of 4) menu Popup menu']],
    moved: [['Transfer menu item (3 of 4)']],
    chosen: 'Payment type Transfer',
  },
  'bad-no-label': {
    control: [['Card collapsed button']],
    opened: [['Card menu item (2 of 4) menu Popup menu']],
    moved: [['Transfer menu item (3 of 4)']],
    chosen: 'Transfer',
  },
  // The slider is read with the label of the group round it (FL-028). Once
  // VoiceOver's cursor is on it, DOM focus is on no element, and Up passed
  // to the page did not step it in any attempt of the second recording;
  // that is recorded in the spec, not walked (no native control compared).
  'good-picker': {
    control: [['Card slider Payment type group']],
  },
  'good-popup-picker': {
    control: [['Payment type Card button']],
    opened: [['Payment type'], ['Payment type group']],
    picker: [['Card slider Payment type group']],
  },
  // The defect: no name and no value, "collapsed button" (FL-642). Its
  // activation opens the list, read as a group of three buttons with no
  // state (FL-641).
  'bad-select-only-menu': {
    control: [['collapsed button']],
    opened: [['Card button Transfer button Voucher button expanded button, group']],
  },
};

// From here to isHint: copied whole from web_tests/vo/c14_vo_walks.js,
// itself a copy of C11's; keep them the same.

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
 * VoiceOver's hint in a menu that the copied helpers do not take out,
 * since it names no Control-Option command: "To close this menu, press
 * Escape." Matched whole, as theirs are.
 */
const MENU_HINT = /\bTo close this menu, press Escape\.?/g;

/** The page's speech in `phrases`, every hint taken out. */
const pageSpeech = (phrases) => heardOf(phrases).map((p) => p.replace(MENU_HINT, ' ').replace(/\s+/g, ' ').trim()).filter((p) => p !== '');

/** The rows walked for `slug`, in order. */
export const rowsOf = (slug) => Object.keys(EXPECTED[slug]);

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * The judgement of what was heard at `row` of `slug`: right when the page's
 * speech (hints taken out) is exactly one of the expected lists; wrong
 * otherwise, with the lists that would have been right. A capture in which
 * a notification was read with page speech is wrong, to be recorded again.
 */
export function judge(slug, row, heard) {
  const mixed = mixedNotification(heard);
  if (mixed) return { verdict: 'wrong', reason: `a notification was read together with page speech, record again: "${mixed}"` };
  const lists = EXPECTED[slug]?.[row];
  if (!lists) return { verdict: 'wrong', reason: `no expected speech for ${slug} ${row}` };
  const page = pageSpeech(heard);
  if (typeof lists === 'string') return judgeChosen(lists, page);
  if (lists.some((l) => same(l, page))) return { verdict: 'right', reason: 'as expected' };
  return { verdict: 'wrong', reason: `expected ${lists.map((l) => JSON.stringify(l)).join(' or ')}` };
}

/**
 * The `chosen` row of a DropdownButton, whose control's new name is
 * `name`: each phrase compared whole against the forms it may take, in
 * order. As the menu closes VoiceOver may read its barrier, "Dismiss" or
 * "Dismiss group", once; then either the control, its name, "collapsed
 * button", and "group" or not, or the app bar's Back, where its cursor went
 * in some attempts with DOM focus back on the control, as TalkBack's focus
 * does (FL-777). Which of these, and whether "group" is said, varied
 * between attempts of the same walk; each form was heard. Nothing else may
 * be said, and nothing may come after the control or Back.
 */
function judgeChosen(name, page) {
  const barrier = ['Dismiss', 'Dismiss group'];
  const landing = [`${name} collapsed button`, `${name} collapsed button group`, 'Back'];
  const rest = barrier.includes(page[0]) ? page.slice(1) : page;
  if (rest.length === 1 && landing.includes(rest[0])) return { verdict: 'right', reason: 'as expected' };
  return {
    verdict: 'wrong',
    reason: `expected one of ${JSON.stringify(barrier)} or nothing, then one of ${JSON.stringify(landing)}`,
  };
}

/**
 * The new phrases in `observations`, the last phrase read every 50 ms
 * after an action: each change from the one before, `before` (the phrase
 * before the action) and empty phrases left out.
 */
export function newPhrases(before, observations) {
  const out = [];
  let last = before;
  for (const now of observations) {
    if (now && now !== last && now !== out[out.length - 1]) out.push(now);
    last = now;
  }
  return out;
}

const shownOf = (phrases) => phrases.join(' / ') || '(nothing new)';

/**
 * One row's record: `F13VO <browser> <slug>-<row> [verdict <status>] |
 * <heard> [<state>] (<verdict>: <reason>)`. The status is a field before
 * the separator, which tool/voiceover_web.py reads; the speech after it
 * cannot change how the row is classed.
 */
export const rowRecord = (browser, slug, row, heard, state, judged) =>
  `F13VO ${browser} ${slug}-${row} [verdict ${judged.verdict}] | ${shownOf(heard)}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;

/** The record of an attempt that stopped before it was done. */
export const abortedRecord = (browser, slug, error) =>
  `F13VO ${browser} ${slug} [aborted] | ${String(error?.message ?? error).split('\n')[0]}`;

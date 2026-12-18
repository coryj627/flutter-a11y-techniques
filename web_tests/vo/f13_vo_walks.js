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
 * heard. A row missing from an example is not walked for it.
 *
 * - `control`: VoiceOver's cursor moved back onto the control from Pay.
 * - `opened`: VoiceOver's activation (VO-Space) on the control.
 * - `moved`: Down, passed to the page, in a DropdownButton's open menu.
 * - `chosen`: Enter on Transfer: the menu closes, focus back on the control.
 * - `picker`: VoiceOver's next move in the open popup.
 * - `adjusted`: Up, passed to the page, on a picker's slider.
 * - `closed`: Escape in the popup.
 */
export const EXPECTED = {
  'good-form-field': {
    control: [['Payment type Card collapsed button']],
    opened: [['Card menu item 1 of 3']],
    moved: [['Transfer menu item 2 of 3']],
    chosen: [['Payment type Transfer collapsed button']],
  },
  'bad-no-label': {
    control: [['Card collapsed button']],
    opened: [['Card menu item 1 of 3']],
    moved: [['Transfer menu item 2 of 3']],
    chosen: [['Transfer collapsed button']],
  },
  'good-picker': {
    control: [['Card slider']],
    adjusted: [['Transfer']],
  },
  'good-popup-picker': {
    control: [['Payment type Card button']],
    opened: [[]],
    picker: [['Card slider']],
    adjusted: [['Transfer']],
    closed: [['Payment type Transfer button']],
  },
  'bad-select-only-menu': {
    control: [['collapsed button']],
    opened: [[]],
  },
};

/** The rows walked for `slug`, in order. */
export const rowsOf = (slug) => Object.keys(EXPECTED[slug]);

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * The judgement of what was heard at `row` of `slug`: right when the
 * phrases are exactly one of the expected lists; wrong otherwise, with the
 * lists that would have been right.
 */
export function judge(slug, row, heard) {
  const lists = EXPECTED[slug]?.[row];
  if (!lists) return { verdict: 'wrong', reason: `no expected speech for ${slug} ${row}` };
  if (lists.some((l) => same(l, heard))) return { verdict: 'right', reason: 'as expected' };
  return { verdict: 'wrong', reason: `expected ${lists.map((l) => JSON.stringify(l)).join(' or ')}` };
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

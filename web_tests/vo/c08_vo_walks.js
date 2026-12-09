// How web_tests/vo/c08_modal_dialog_vo.spec.js judges what VoiceOver says
// as each example's dialog opens. Kept apart from the spec, with no
// VoiceOver and no browser, so that web_tests/c08_modal_dialog.spec.js can
// test it on made-up phrases in CI.
//
// What is judged is the dialog's announcement: the phrases VoiceOver is
// given after its activation of Share trip and before any move of its own.
// Each phrase is judged alone, never the phrases joined, so a heading in one
// phrase and "dialog" in another cannot pass for a named dialog. The title
// is also the dialog's heading, which VoiceOver may read in the same
// phrase, so the heading's own reading is taken out of a phrase before the
// phrase is judged.

export const TITLE = 'Share Ridge loop';

/** The examples whose dialog element is named by its title (FL-700). */
export const NAMED = ['good-material', 'bad-focus-left-behind'];

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The title read as the level-2 heading it is, in either order VoiceOver
// may put it, with or without a comma.
const HEADING = new RegExp(
  `heading level 2,? ${escape(TITLE)}|${escape(TITLE)},? heading level 2`,
  'gi',
);

/** `phrase` without the title's reading as a heading. */
export const withoutHeading = (phrase) => phrase.replace(HEADING, ' ').replace(/\s+/g, ' ').trim();

/**
 * Whether `phrase`, its heading reading taken out, names a dialog by the
 * title: the title and the word "dialog" in the same phrase.
 */
export function namesDialog(phrase) {
  const rest = withoutHeading(phrase);
  return rest.includes(TITLE) && /\bdialog\b/i.test(rest);
}

export const MESSAGE = 'Anyone with the link can see the route and the campsites.';

/**
 * The dialog's parts, each as a test of one phrase: the title read as its
 * heading, the message (its full stop aside), and the two buttons, each
 * read with its role in the same phrase.
 */
export const PARTS = {
  title: (p) => p.includes(TITLE) && /\bheading\b/i.test(p),
  message: (p) => p.includes(MESSAGE.replace(/\.$/, '')),
  cancel: (p) => /\bCancel\b/.test(p) && /\bbutton\b/i.test(p),
  copy: (p) => /\bCopy link\b/.test(p) && /\bbutton\b/i.test(p),
};

/** Whether `phrase` reads a part of the dialog. */
export const fromDialog = (phrase) => Object.values(PARTS).some((is) => is(phrase)) || namesDialog(phrase);

/**
 * The screen behind the dialog, which VoiceOver must not read while it is
 * open, in any example. While a dialog is open the screen behind it is out
 * of the page's tree in all four (the tree spec,
 * web_tests/c08_modal_dialog.spec.js, checks Share trip and Edit trip are
 * gone in each). That includes `bad-focus-left-behind`: its defect is that
 * Flutter's keyboard focus stays on Share trip, which a keyboard user meets
 * on the next Tab or Space; VoiceOver's cursor cannot stay on an element
 * that is no longer in the page, so it is not expected to read Share trip
 * there either.
 */
export const BEHIND = /\bShare trip\b|\bEdit trip\b/;

/**
 * Judges the announcement as `slug`'s dialog opens: `opened`, the phrases
 * VoiceOver was given after its activation and before any move. Returns
 * `{ verdict, reason }`, the verdict "right" or "wrong":
 *
 * - something must have been said, and at least one phrase must come from
 *   inside the dialog (a phrase naming it, or reading one of its parts), so
 *   that a stray phrase, such as a usage hint, cannot pass for it;
 * - no phrase may read the screen behind (BEHIND);
 * - in the named examples, one phrase must name the dialog by its title;
 * - in the others, no phrase may: `bad-unnamed`'s dialog has no name, and
 *   `bad-overlay` has no dialog. Written so that it fails if Flutter starts
 *   naming the dialog, with `good-material` as the positive control.
 */
export function judgeOpening(slug, opened) {
  if (opened.length === 0) return { verdict: 'wrong', reason: 'nothing was said as the dialog opened' };
  const behind = opened.find((p) => BEHIND.test(p));
  if (behind) return { verdict: 'wrong', reason: `the screen behind the dialog was read as it opened: "${behind}"` };
  if (!opened.some(fromDialog)) {
    return { verdict: 'wrong', reason: `nothing said as it opened came from the dialog: ${opened.join(' / ')}` };
  }
  const naming = opened.filter(namesDialog);
  if (NAMED.includes(slug)) {
    return naming.length > 0
      ? { verdict: 'right', reason: `the dialog was named: "${naming[0]}"` }
      : { verdict: 'wrong', reason: `no phrase named the dialog "${TITLE}": ${opened.join(' / ')}` };
  }
  return naming.length === 0
    ? { verdict: 'right', reason: 'no phrase named a dialog by the title' }
    : { verdict: 'wrong', reason: `a phrase named the dialog, which has no name: "${naming[0]}"` };
}

/**
 * Judges VoiceOver's walk through the open dialog: `opened`, as above, and
 * `moves`, the phrases heard after VoiceOver's own moves forward. Returns
 * `{ verdict, reason }`, the verdict "right" or "wrong":
 *
 * - the moves must have said something;
 * - no phrase, as it opened or after a move, may read the screen behind
 *   (BEHIND);
 * - between them the opening and the moves must read every part of the
 *   dialog, each in a phrase of its own kind: the title as a heading, the
 *   message, Cancel and Copy link, each with its role. The opening counts,
 *   since VoiceOver may land on the title as the dialog opens and not read
 *   it again on the way forward.
 */
export function judgeWalk(opened, moves) {
  if (moves.length === 0) return { verdict: 'wrong', reason: 'the moves through the dialog said nothing' };
  const all = [...opened, ...moves];
  const behind = all.find((p) => BEHIND.test(p));
  if (behind) return { verdict: 'wrong', reason: `the screen behind the dialog was read: "${behind}"` };
  const missing = Object.entries(PARTS).filter(([, is]) => !all.some(is)).map(([part]) => part);
  return missing.length === 0
    ? { verdict: 'right', reason: 'the title as a heading, the message, Cancel and Copy link were read' }
    : { verdict: 'wrong', reason: `never read: ${missing.join(', ')}; heard: ${all.join(' / ')}` };
}

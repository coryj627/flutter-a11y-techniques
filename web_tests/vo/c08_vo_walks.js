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

// VoiceOver in Chromium announces a dialog in one of two forms, observed in
// the C08 recording (docs/specs/C08-modal-dialog.md, section 6, L4 web):
//
// - named: "<name> dialog with <n> items", as good-material's
//   "Share Ridge loop dialog with 4 items heading level 2 Share Ridge loop";
// - unnamed: a summary of its contents, "<first item> and <n> more items
//   dialog", as bad-unnamed's "Share Ridge loop and 3 more items dialog
//   heading level 2 Share Ridge loop", where "Share Ridge loop" is the first
//   item, the title's text, and not a name.
//
// A bare "dialog" with nothing before it is taken as unnamed too.
const DIALOG = /\b(?:web )?dialog\b/i;

/**
 * Whether `phrase` is one of VoiceOver's own hints, which it reads after a
 * pause on an element: where the cursor is ("You are currently on a heading
 * level 2, inside of a dialog."), and how to act on it ("To exit this
 * group, press Control-Option-Shift-Up Arrow."). A hint is not the
 * element's speech: it is left out of the name judgement, where "inside of
 * a dialog" would read as a dialog named "You are currently on a heading
 * level 2, inside of a" (second recording), and it does not count as
 * coming from inside the dialog. In the second recording the hint said
 * "inside of a dialog" in good-material and bad-focus-left-behind and
 * "inside of web content" in bad-unnamed, whose dialog has no name: from
 * one recording only, so nothing is judged on it.
 */
export const isHint = (phrase) => /^You are currently on\b/.test(phrase) || /\bpress Control-Option\b/.test(phrase);

/**
 * The examples whose contents VoiceOver offers as a group, not a dialog,
 * which its walk interacts with (VO-Shift-Down) before moving: bad-overlay,
 * which has no dialog role. In the second recording VO-Right passed over
 * the group whole ("Share Ridge loop and 3 more items group"), and the
 * hint said to interact with it to reach its items.
 */
export const GROUP = ['bad-overlay'];
const SUMMARY = /\band \d+ more items?$/i;

/**
 * How `phrase`, its heading reading taken out, announces a dialog: null when
 * it does not; `{ named: true, name }` for "<name> dialog ...", the name
 * being everything read before "dialog"; `{ named: false }` for the summary
 * of a dialog with no name, "<first item> and <n> more items dialog", and
 * for a bare "dialog".
 */
export function dialogForm(phrase) {
  if (isHint(phrase)) return null;
  const rest = withoutHeading(phrase);
  const m = rest.match(DIALOG);
  if (!m) return null;
  const before = rest.slice(0, m.index).replace(/^[\s,.]+|[\s,.]+$/g, '');
  if (before === '' || SUMMARY.test(before)) return { named: false };
  return { named: true, name: before };
}

/** Whether `phrase` announces a dialog with a name, whatever the name. */
export const namesDialog = (phrase) => dialogForm(phrase)?.named === true;

/** Whether `phrase` names the dialog by the title, and by nothing else. */
export const namesDialogByTitle = (phrase) => dialogForm(phrase)?.name === TITLE;

/** Whether `phrase` announces a dialog, named or not. */
export const announcesDialog = (phrase) => dialogForm(phrase) !== null;

export const MESSAGE = 'Anyone with the link can see the route and the campsites.';

/**
 * Whether `phrase` is made of the dialog's own texts and nothing else (its
 * title, its message, Cancel, Copy link), as VoiceOver reads a group of
 * them: bad-overlay, which has no dialog, opened with "Share Ridge loop
 * Cancel Copy link" in the recording.
 */
export function partsOnly(phrase) {
  let rest = phrase;
  for (const text of [MESSAGE.replace(/\.$/, ''), TITLE, 'Copy link', 'Cancel']) rest = rest.split(text).join(' ');
  return rest !== phrase && rest.replace(/[\s,.]/g, '') === '';
}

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

/**
 * Whether `phrase` comes from inside the dialog: it reads one of its parts,
 * names it by its title, or is made of its texts alone (partsOnly).
 */
export const fromDialog = (phrase) =>
  !isHint(phrase) && (Object.values(PARTS).some((is) => is(phrase)) || namesDialogByTitle(phrase) || partsOnly(phrase));

/**
 * The texts of the example screen behind the dialog, which VoiceOver must
 * not read while it is open, in any example: the app bar's Back button and
 * the example's title (ExampleScreen in lib/app/screens.dart, with the
 * titles in lib/techniques/c08_modal_dialog/c08_modal_dialog.dart), the line
 * that says whether it is a good or a bad example, a bad example's defect,
 * the "Example" heading, and the example's own texts (_Trip in
 * lib/techniques/c08_modal_dialog/examples.dart): "Ridge loop", "12 km, two
 * campsites.", Share trip, Edit trip, the count and the line of buttons
 * pressed. The dialog's own title, "Share Ridge loop", holds "Ridge loop",
 * so it is taken out of a phrase before the phrase is judged.
 */
export const SCREEN = [
  /\bBack\b/,
  /\bA Material dialog named by its title\b/,
  /\bA Material dialog with no name\b/,
  /\bA Material dialog that leaves focus behind it\b/,
  /\bA dialog drawn in the overlay, with no route\b/,
  /\b(?:Good|Bad) example for Modal dialog\b/i,
  /\bDefect\b/,
  /\bExample\b/,
  /\bRidge loop\b/,
  /\b12 km\b/,
  /\btwo campsites\b/,
  /\bShare trip\b/,
  /\bEdit trip\b/,
  /\bClosed: \d/,
  /\bPressed: /,
];

/**
 * Whether `phrase` reads the screen behind the dialog (SCREEN). While a
 * dialog is open the screen behind it is out of the page's tree in all four
 * examples (the tree spec, web_tests/c08_modal_dialog.spec.js, checks Share
 * trip and Edit trip are gone in each). That includes
 * `bad-focus-left-behind`: its defect is that Flutter's keyboard focus
 * stays on Share trip, which a keyboard user meets on the next Tab or
 * Space; VoiceOver's cursor cannot stay on an element that is no longer in
 * the page, so it is not expected to read Share trip there either.
 */
export function readsBehind(phrase) {
  const rest = phrase.split(TITLE).join(' ');
  return SCREEN.some((re) => re.test(rest));
}

/**
 * Judges the announcement as `slug`'s dialog opens: `opened`, the phrases
 * VoiceOver was given after its activation and before any move. Returns
 * `{ verdict, reason }`, the verdict "right" or "wrong":
 *
 * - something must have been said, and at least one phrase must come from
 *   inside the dialog (fromDialog), so that a stray phrase, such as a usage
 *   hint, cannot pass for it;
 * - no phrase may read the screen behind (readsBehind);
 * - in the named examples, one phrase must name the dialog, and every
 *   phrase that names one must name it by the title, the whole name
 *   ("Share Ridge loop dialog with 4 items");
 * - in `bad-unnamed`, a phrase must announce a dialog and none may name it,
 *   by any name: the dialog is there with no name ("Share Ridge loop and 3
 *   more items dialog"). Written so that it fails if Flutter starts naming
 *   it, with `good-material` as the positive control;
 * - in `bad-overlay`, which has no dialog, no phrase may announce one.
 */
export function judgeOpening(slug, opened) {
  if (opened.length === 0) return { verdict: 'wrong', reason: 'nothing was said as the dialog opened' };
  const behind = opened.find(readsBehind);
  if (behind) return { verdict: 'wrong', reason: `the screen behind the dialog was read as it opened: "${behind}"` };
  if (!opened.some(fromDialog)) {
    return { verdict: 'wrong', reason: `nothing said as it opened came from the dialog: ${opened.join(' / ')}` };
  }
  const naming = opened.filter(namesDialog);
  const announcing = opened.filter(announcesDialog);
  if (NAMED.includes(slug)) {
    const other = naming.find((p) => !namesDialogByTitle(p));
    if (other) {
      return { verdict: 'wrong', reason: `the dialog was named "${dialogForm(other).name}", not "${TITLE}": "${other}"` };
    }
    return naming.length > 0
      ? { verdict: 'right', reason: `the dialog was named: "${naming[0]}"` }
      : { verdict: 'wrong', reason: `no phrase named the dialog "${TITLE}": ${opened.join(' / ')}` };
  }
  if (naming.length > 0) {
    return { verdict: 'wrong', reason: `a phrase named the dialog, which has no name: "${naming[0]}"` };
  }
  if (slug === 'bad-overlay') {
    return announcing.length === 0
      ? { verdict: 'right', reason: 'no phrase announced a dialog' }
      : { verdict: 'wrong', reason: `a phrase announced a dialog, where there is none: "${announcing[0]}"` };
  }
  return announcing.length > 0
    ? { verdict: 'right', reason: `a dialog with no name was announced: "${announcing[0]}"` }
    : { verdict: 'wrong', reason: `no phrase announced the dialog: ${opened.join(' / ')}` };
}

/**
 * Judges VoiceOver's walk through the open dialog: `opened`, as above, and
 * `moves`, the phrases heard after VoiceOver's own moves forward. Returns
 * `{ verdict, reason }`, the verdict "right" or "wrong":
 *
 * - the moves must have said something;
 * - no phrase, as it opened or after a move, may read the screen behind
 *   (readsBehind);
 * - between them the opening and the moves must read every part of the
 *   dialog, each in a phrase of its own kind: the title as a heading, the
 *   message, Cancel and Copy link, each with its role. The opening counts,
 *   since VoiceOver may land on the title as the dialog opens and not read
 *   it again on the way forward.
 */
export function judgeWalk(opened, moves) {
  if (moves.length === 0) return { verdict: 'wrong', reason: 'the moves through the dialog said nothing' };
  const all = [...opened, ...moves];
  const behind = wrongSoFar(opened, moves);
  if (behind) return behind;
  const missing = Object.entries(PARTS).filter(([, is]) => !all.some(is)).map(([part]) => part);
  return missing.length === 0
    ? { verdict: 'right', reason: 'the title as a heading, the message, Cancel and Copy link were read' }
    : { verdict: 'wrong', reason: `never read: ${missing.join(', ')}; heard: ${all.join(' / ')}` };
}

/**
 * What judgeWalk finds wrong in the phrases heard so far, whatever the
 * moves still to come say, or null: the screen behind the dialog, read.
 * judgeWalk uses it, so the two cannot differ. The spec uses it
 * after each move, to keep a wrong walk that a later step's failure would
 * otherwise lose (Codex, round 1 of the attempt records).
 */
export function wrongSoFar(opened, moves) {
  const behind = [...opened, ...moves].find(readsBehind);
  return behind ? { verdict: 'wrong', reason: `the screen behind the dialog was read: "${behind}"` } : null;
}

/**
 * What the spec holds after each move, to be printed if the attempt stops
 * before its walk is done, or null: the verdict judgeWalk would give the
 * walk whatever the moves still to come say. C08's judges single out no
 * notification, so it is wrongSoFar's verdict. (Codex, rounds 1 and 2 of
 * the attempt records.)
 */
export const walkSoFar = (opened, moves) => wrongSoFar(opened, moves);

/**
 * The phrases an action caused, from `observations`, the successive reads of
 * VoiceOver's last phrase after the action, given `before`, the read just
 * before it. Only speech left unchanged from before the action is dropped:
 * once something else has been heard, a return to the before-action phrase
 * is new speech and is kept (VoiceOver read Share trip again, say). A read
 * equal to the one just before it is the same speech still showing, and is
 * dropped; an empty read changes nothing.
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
 * capture spoiled by a notification read with page speech, which C08's
 * judges do not single out. As C16's (STATUSES in c16_vo_walks.js).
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
 * One judged row's log record, `C08VO <browser> <key> [verdict <status>] |
 * <what was heard> [<state>] (<verdict>: <reason>)`: the status is a field
 * before the separator, so the speech after it cannot change how the tool
 * classes the row. `state`, where there is one, is what was read from the
 * page. The spec prints the record, with its attempt (withAttempt), as soon
 * as the row is judged, before the next step, which may fail (as C16's).
 */
const judgedRecord = (browser, key, shown, state, judged) =>
  `C08VO ${browser} ${key} [verdict ${status(judged)}] | ${shown}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;

/**
 * The record of an attempt that stopped before it was done, under the
 * walk's own key, with the error's first line: tool/voiceover_web.py lists
 * it as incomplete. As C16's.
 */
export const abortedRecord = (browser, slug, error) =>
  `C08VO ${browser} ${slug} [aborted] | ${String(error?.message ?? error).split('\n')[0]}`;

/** The record of what was said as the dialog opened, judged by judgeOpening. */
export const openedRecord = (browser, slug, opened, isShown, opening) =>
  judgedRecord(browser, `${slug}-opened`, shownOf(opened), `shown: ${isShown}`, opening);

/**
 * The record of the moves, judged by judgeWalk, with each try at entering
 * a group (`tries`, from enterGroup) after them, where there was one.
 */
export const movesRecord = (browser, slug, moves, walk, tries = []) =>
  judgedRecord(browser, `${slug}-moves`, `${shownOf(moves)}${tries.length ? `; ${triesShown(tries)}` : ''}`, '', walk);

/**
 * The record of what was said after Escape, with what the page then
 * showed. No judge reads this speech, so it carries no status: the spec's
 * own checks of the page decide, and an attempt that fails one prints an
 * aborted record.
 */
export function escapeRecord(browser, slug, escaped, stillShown, after) {
  const state = `shown: ${stillShown}${after ? `; ${after.count}; focus on ${after.focus}` : ''}`;
  return `C08VO ${browser} ${slug}-escape | ${shownOf(escaped)} [${state}]`;
}

/**
 * The log records of one example's VoiceOver run, one per row of the
 * transcript, each with a key of its own (`<slug>-opened`, `<slug>-moves`,
 * `<slug>-escape`), as openedRecord, movesRecord and escapeRecord write
 * them. The spec prints each as soon as its row is complete; this is their
 * order.
 */
export function records(browser, slug, { opened, isShown, opening, moves, walk, escaped, stillShown, after }) {
  return [
    openedRecord(browser, slug, opened, isShown, opening),
    movesRecord(browser, slug, moves, walk),
    escapeRecord(browser, slug, escaped, stillShown, after),
  ];
}

// --- Entering a group ------------------------------------------------------
// VoiceOver's interact (VO-Shift-Down) does not always take: in C08's and
// C10's recordings of 2026-12-11 the walk stayed outside the group on two
// attempts of three, and the moves heard only the group's summary. Whether
// it took is read from where VoiceOver's cursor is, never from the speech:
// what VoiceOver says is what is judged, and the examples' defects (no
// name, no role) could change it, so a speech signal could turn a defect
// into a retried incomplete attempt (the coordinator). The cursor's bounds
// do not depend on a role or a name.

/** The tries at entering a group before an attempt ends incomplete. */
export const GROUP_TRIES = 3;

/**
 * `bounds`, VoiceOver's `bounds of vo cursor` as AppleScript gives it
 * ("left, top, right, bottom"), as four numbers, or null if it is not four
 * numbers.
 */
export function parseBounds(bounds) {
  const n = String(bounds ?? '').match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  return n.length === 4 && n[0] <= n[2] && n[1] <= n[3] ? n : null;
}

/**
 * Whether an interact took: the cursor, `before` and `after` it, moved to a
 * smaller rectangle inside the one it was on, as it does when it goes from
 * a group to an item in it. Unreadable bounds, the same rectangle, or one
 * not inside the old one, did not take.
 */
export function enteredGroup(before, after) {
  const a = parseBounds(before);
  const b = parseBounds(after);
  if (!a || !b) return false;
  const inside = b[0] >= a[0] && b[1] >= a[1] && b[2] <= a[2] && b[3] <= a[3];
  const smaller = (b[2] - b[0]) * (b[3] - b[1]) < (a[2] - a[0]) * (a[3] - a[1]);
  return inside && smaller;
}

/**
 * Interacts with the group under VoiceOver's cursor until the cursor goes
 * inside it, at most GROUP_TRIES times. `interact()` presses VO-Shift-Down
 * and resolves to what was then heard; `bounds()` reads the cursor's
 * bounds. Resolves to `{ entered, tries }`, a try being
 * `{ heard, before, after, entered }`; `onTry(tries)` is called after each.
 */
export async function enterGroup({ interact, bounds, onTry = () => {} }) {
  const tries = [];
  for (let i = 0; i < GROUP_TRIES; i++) {
    const before = await bounds();
    const heard = await interact();
    const after = await bounds();
    const entered = enteredGroup(before, after);
    tries.push({ heard, before, after, entered });
    onTry(tries);
    if (entered) return { entered: true, tries };
  }
  return { entered: false, tries };
}

/**
 * The verdict on a walk whose group VoiceOver never entered: incomplete,
 * never right or wrong, so that the attempt is retried and no judge reads
 * a walk that stayed outside the group. The spec then fails the attempt,
 * so that a run whose every attempt ends so fails.
 */
export const groupNotEntered = () => ({
  verdict: 'incomplete',
  reason: `VoiceOver did not enter the group: its cursor did not move inside the group after ${GROUP_TRIES} interacts (VO-Shift-Down)`,
});

/**
 * The verdict held while the walk is entering a group, printed if the
 * attempt stops before the cursor is inside it: incomplete, since nothing
 * heard then is judged.
 */
export const groupInterrupted = () => ({
  verdict: 'incomplete',
  reason: "the attempt stopped while entering the group, before VoiceOver's cursor went inside it",
});

export const walkInterrupted = () => ({
  verdict: 'incomplete',
  reason: 'the attempt stopped after VoiceOver entered the group, before the walk ended',
});

/** The tries at entering a group, as the moves record shows them. */
export const triesShown = (tries) => tries.map((t, i) =>
  `interact ${i + 1}: ${t.entered ? 'entered' : 'not entered'} (cursor ${t.before} then ${t.after}): ${shownOf(t.heard)}`).join('; ');

/**
 * The walk's moves and its tries at entering a group, held as the spec
 * goes so that an attempt that stops keeps what it judged (vo_attempts.js).
 *
 * - `hear(step)` runs a VoiceOver command and resolves to what was heard;
 * - `bounds()` reads VoiceOver's cursor bounds;
 * - `soFar(moves)` is walkSoFar on the moves so far;
 * - `record(moves, verdict, tries)` is the moves record;
 * - `log` is the attempt's log.
 *
 * `move(step)` makes a move and holds what judgeWalk would say whatever
 * the moves still to come say. `enter(interact)` enters the group under
 * the cursor (enterGroup): while it does, nothing heard is judged, since
 * until the cursor is inside the walk may still be outside the group, and
 * an attempt stopped then is incomplete; of the tries, only the one that
 * entered joins the moves (Codex, on the group retry). A walk
 * that never enters prints its moves record, incomplete (groupNotEntered),
 * or wrong where the moves before it were already wrong whatever came
 * after, and throws, so that the attempt fails.
 */
export function groupWalk({ hear, bounds, soFar, record, log }) {
  const moves = [];
  const tries = [];
  let early = null;
  const judgeSoFar = () => {
    early = soFar(moves);
    if (early) log.hold('moves', record(moves, early, tries));
    // Once the group is entered, a walk stopped before it ends keeps its
    // tries and what it heard, as incomplete (Codex, on the group retry).
    else if (tries.length) log.hold('moves', record(moves, walkInterrupted(), tries));
    else log.drop('moves');
  };
  // While entering, the held record is incomplete, unless the moves before
  // were already wrong, and always shows the tries so far.
  const holdInterrupted = () => {
    log.hold('moves', record(moves, early ?? groupInterrupted(), tries));
  };
  const move = async (step) => {
    const heard = await hear(step);
    moves.push(...heard);
    judgeSoFar();
    return heard;
  };
  const enter = async (interact) => {
    judgeSoFar();
    holdInterrupted();
    // What a try hears is kept in the try only: a try that did not take
    // may have heard anything, and no judge reads it. Only the try that
    // entered, whose speech is the first item's, joins the moves (Codex,
    // on the group retry).
    const entry = await enterGroup({
      interact: () => hear(interact),
      bounds,
      onTry: (t) => {
        tries.splice(0, tries.length, ...t);
        holdInterrupted();
      },
    });
    if (!entry.entered) {
      const verdict = early ?? groupNotEntered();
      log.print(record(moves, verdict, tries), 'moves');
      log.done();
      throw new Error(verdict.reason);
    }
    moves.push(...entry.tries[entry.tries.length - 1].heard);
    judgeSoFar();
  };
  return { moves, tries, move, enter };
}

// How web_tests/vo/c10_bottom_sheet_vo.spec.js judges what VoiceOver says
// as each example's sheet opens and as VoiceOver moves through it. Kept
// apart from the spec, with no VoiceOver and no browser, so that
// web_tests/c10_bottom_sheet.spec.js can test it on made-up phrases in CI.
//
// What is judged first is the sheet's announcement: the phrases VoiceOver
// is given after its activation of Change order and before any move of its
// own. Each phrase is judged alone, never the phrases joined, so a heading
// in one phrase and "dialog" in another cannot pass for a named dialog. The
// title is also the sheet's heading, which VoiceOver may read in the same
// phrase, so the heading's own reading is taken out of a phrase before the
// phrase is judged. C08's judge (c08_vo_walks.js) is the model; what
// VoiceOver says for a sheet has not been recorded yet.

export const TITLE = 'Sort trails';

/** Every example, in the order of the technique. */
export const ALL = ['good-material', 'good-cupertino', 'bad-unnamed', 'bad-not-dismissible', 'bad-persistent'];

/** The examples whose sheet is a dialog named by its title (FL-740). */
export const NAMED = ['good-material', 'good-cupertino', 'bad-not-dismissible'];

/** The examples with Material's drag handle, a button named "Dismiss". */
export const HANDLED = ['good-material', 'bad-unnamed', 'bad-not-dismissible', 'bad-persistent'];

/**
 * The named examples with the drag handle. The custom fill's dialog
 * (aria-modal) holds the sheet's content only; the handle is outside it, so
 * VoiceOver on the web, which keeps to a modal dialog, never reaches it: a
 * measured cost of the fill (FL-740; C10's web test of the tree). Their
 * walks must not read the handle: if VoiceOver ever does, the measurement
 * has changed and the walk is wrong until the entry is updated.
 */
export const HANDLE_OUTSIDE = ['good-material', 'bad-not-dismissible'];

/** The example whose sheet is not modal: the screen behind stays in reach. */
export const PERSISTENT = 'bad-persistent';

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The title read as the level-2 heading it is, in either order VoiceOver
// may put it, with or without a comma.
const HEADING = new RegExp(
  `heading level 2,? ${escape(TITLE)}|${escape(TITLE)},? heading level 2`,
  'gi',
);

/** `phrase` without the title's reading as a heading. */
export const withoutHeading = (phrase) => phrase.replace(HEADING, ' ').replace(/\s+/g, ' ').trim();

// VoiceOver in Chromium announced C08's dialogs in one of two forms (C08's
// spec, section 6, L4 web): named, "<name> dialog with <n> items"; and with
// no name, a summary of the contents, "<first item> and <n> more items
// dialog", whose first item is not a name. A bare "dialog" with nothing
// before it is taken as unnamed too.
const DIALOG = /\b(?:web )?dialog\b/gi;

/**
 * Whether `phrase` is one of VoiceOver's own hints, which it reads after a
 * pause on an element: where the cursor is ("You are currently on a heading
 * level 2, inside of a dialog."), and how to act on it ("To exit this
 * group, press Control-Option-Shift-Up Arrow."). A hint is not the
 * element's speech: it is left out of the name judgement, where "inside of
 * a dialog" would read as a dialog named "You are currently on a heading
 * level 2, inside of a" (C08's second recording), and it does not count as
 * coming from inside the sheet or from the screen behind it.
 */
export const isHint = (phrase) => speech(phrase) === '';

// VoiceOver's hint sentences, each matched whole, so that only the hint is
// taken out of a phrase and any speech around it is still judged (as C11's
// judge; Codex, review round 1 of C10).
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

/** The page's speech in `phrase`: its hint sentences taken out, '' for a hint alone or a notification. */
export function speech(phrase) {
  if (isNotification(phrase)) return '';
  let out = phrase;
  for (const re of HINT_SENTENCES) out = out.replace(re, ' ');
  return out.replace(/\s+/g, ' ').trim();
}

/** The page's speech in `phrases`, phrases with none dropped. */
export const heardOf = (phrases) => phrases.map(speech).filter((p) => p !== '');

/**
 * Whether VoiceOver says it is on a group whose items a VO-Right passes over
 * whole: the summary "<first item> and <n> more items group", or the hint
 * that tells its user to interact with the group ("To interact with items
 * in this group, press Control-Option-Shift-Down Arrow."). C08's bad-overlay
 * opened on such a group; the C10 walk interacts with one (VO-Shift-Down)
 * whenever VoiceOver says it is on one, as a VoiceOver user told so would.
 */
export const offersGroup = (phrases) => phrases.some(
  (p) => /\band \d+ more items? group\b/i.test(p) || /\binteract with items in this group\b/i.test(p),
);

const SUMMARY = /\band \d+ more items?$/i;

/**
 * How `phrase`, its heading reading taken out, announces a dialog: null when
 * it does not; `{ named: true, name }` for "<name> dialog ...", the name
 * being everything read before "dialog"; `{ named: false }` for the summary
 * of a dialog with no name, "<first item> and <n> more items dialog", and
 * for a bare "dialog".
 */
export function dialogForm(phrase) {
  const rest = withoutHeading(speech(phrase));
  if (rest === '') return null;
  // The last "dialog" is the role: a Material sheet's route is named
  // "Dialog" where Flutter sees Linux (FL-740), "Dialog dialog with 4 items".
  const m = [...rest.matchAll(DIALOG)].pop();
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

/**
 * Whether `phrase` is made of the sheet's own texts and nothing else (its
 * title, its two buttons, the drag handle's "Dismiss" and the scrim's
 * "Scrim"), as VoiceOver reads a group of them.
 */
export function partsOnly(raw) {
  const phrase = speech(raw);
  let rest = phrase;
  for (const text of [TITLE, 'By distance', 'By length', 'Dismiss', 'Scrim']) rest = rest.split(text).join(' ');
  return rest !== phrase && rest.replace(/[\s,.]/g, '') === '';
}

/** The sheet's own labels: its title, its buttons, the handle and the scrim. */
const LABELS = [TITLE, 'By distance', 'By length', 'Dismiss', 'Scrim'];

/**
 * A test of one phrase for the button `name`: the label followed by its own
 * role ("By distance button", "By distance, button"), and no other label of
 * the sheet in the phrase, so that a merged reading ("Dismiss By distance
 * By length button") or a role borrowed from another control ("By distance
 * text, By length button") reaches no button but its own (Codex, review
 * round 1 of C10).
 */
const button = (name) => (raw) => {
  const p = speech(raw);
  if (!new RegExp(`(?:^|[,.]\\s*)${escape(name)},? button\\b`, 'i').test(p)) return false;
  return !LABELS.some((other) => other !== name && p.includes(other));
};

/**
 * The sheet's parts in `slug`, each as a test of one phrase: the title read
 * as its heading, the two buttons and, in the examples with Material's drag
 * handle, the handle, a button named "Dismiss", each read with its role in
 * the same phrase. The scrim, a button named "Scrim" behind the sheet, is
 * not required: VoiceOver's moves forward from the sheet need not reach it.
 */
export function partsFor(slug) {
  return {
    // The title's own heading announcement, in either order (HEADING), not
    // the title beside another element's heading (Codex, review round 2).
    title: (raw) => new RegExp(HEADING.source, 'i').test(speech(raw)),
    distance: button('By distance'),
    length: button('By length'),
    ...(HANDLED.includes(slug) && !HANDLE_OUTSIDE.includes(slug) ? { handle: button('Dismiss') } : {}),
  };
}

/**
 * Whether `phrase` comes from inside the sheet: it reads one of its parts
 * or its scrim, names it by its title, or is made of its texts alone
 * (partsOnly).
 */
export const fromSheet = (phrase) =>
  !isHint(phrase) && (Object.values(partsFor('bad-unnamed')).some((is) => is(phrase)) || button('Scrim')(phrase)
    || namesDialogByTitle(phrase) || partsOnly(phrase));

/**
 * The texts of the example screen behind the sheet, which VoiceOver must
 * not read while a modal sheet is open: the app bar's Back button and the
 * example's title (ExampleScreen in lib/app/screens.dart, with the titles in
 * lib/techniques/c10_bottom_sheet/c10_bottom_sheet.dart), the line that says
 * whether it is a good or a bad example, a bad example's defect, the
 * "Example" heading, and the example's own texts (_Trails in
 * lib/techniques/c10_bottom_sheet/examples.dart): "Ridge camp trails", the
 * line "Sorted by ...", Change order, Filter, the count and the line of
 * buttons pressed. None of them holds the sheet's title, "Sort trails".
 */
export const SCREEN = [
  /\bBack\b/,
  /\bA Material bottom sheet named by its title\b/,
  /\bA Cupertino popup named by its title\b/,
  /\bA Material bottom sheet as it comes\b/,
  /\bA Material bottom sheet that cannot be dismissed\b/,
  /\bA choice in a persistent bottom sheet\b/,
  /\b(?:Good|Bad) example for Bottom sheet\b/i,
  /\bDefect\b/,
  /\bExample\b/,
  /\bRidge camp trails\b/,
  /\bSorted by\b/,
  /\bChange order\b/,
  /\bFilter\b/,
  /\bClosed: \d/,
  /\bPressed: /,
  // The custom-solution note on the good examples' screens
  // (CustomSolutionNote in lib/app/widgets.dart).
  /\bCustom solution\b/i,
  /\bWhy it is flagged\b/,
];

/** Whether `phrase` reads the screen behind the sheet (SCREEN). */
export const readsBehind = (raw) => { const p = speech(raw); return p !== '' && SCREEN.some((re) => re.test(p)); };

/**
 * Judges the announcement as `slug`'s sheet opens: `opened`, the phrases
 * VoiceOver was given after its activation and before any move. Returns
 * `{ verdict, reason }`, the verdict "right" or "wrong":
 *
 * - in the named examples, something must have been said, at least one
 *   phrase must come from inside the sheet (fromSheet), so that a stray
 *   phrase, such as a usage hint, cannot pass for it; no phrase may read the
 *   screen behind (readsBehind); one phrase must name the dialog, and every
 *   phrase that names one must name it by the title, the whole name;
 * - in `bad-unnamed`, no phrase may read the screen behind and none may
 *   announce a dialog, named or not: the sheet has no dialog role, and the
 *   browser's focus is not moved into it (FL-740, FL-741), so VoiceOver may
 *   say nothing at all. Written so that it fails if Flutter starts giving
 *   the sheet a dialog role, with `good-material` as the positive control;
 * - in `bad-persistent`, which is not modal, no phrase may announce a
 *   dialog; the screen behind is still there, and may be read.
 */
export function judgeOpening(slug, raw) {
  { const mixed = mixedNotification(raw); if (mixed) return mixedVerdict(mixed); }
  const opened = heardOf(raw);
  const announcing = opened.filter(announcesDialog);
  if (slug === PERSISTENT) {
    return announcing.length === 0
      ? { verdict: 'right', reason: `no phrase announced a dialog: ${opened.join(' / ') || '(nothing)'}` }
      : { verdict: 'wrong', reason: `a phrase announced a dialog, where there is none: "${announcing[0]}"` };
  }
  const behind = opened.find(readsBehind);
  if (behind) return { verdict: 'wrong', reason: `the screen behind the sheet was read as it opened: "${behind}"` };
  if (!NAMED.includes(slug)) {
    return announcing.length === 0
      ? { verdict: 'right', reason: `no phrase announced a dialog: ${opened.join(' / ') || '(nothing)'}` }
      : { verdict: 'wrong', reason: `a phrase announced a dialog, where there is none: "${announcing[0]}"` };
  }
  if (opened.length === 0) return { verdict: 'wrong', reason: 'nothing was said as the sheet opened' };
  if (!opened.some(fromSheet)) {
    return { verdict: 'wrong', reason: `nothing said as it opened came from the sheet: ${opened.join(' / ')}` };
  }
  const naming = opened.filter(namesDialog);
  // Every announcement of a dialog is checked, not only the named ones: an
  // unnamed summary beside a named one is a name lost or late (Codex,
  // review round 1 of C09).
  const unnamed = opened.find((p) => announcesDialog(p) && !namesDialog(p));
  if (unnamed) return { verdict: 'wrong', reason: `a phrase announced the dialog with no name: "${unnamed}"` };
  const other = naming.find((p) => !namesDialogByTitle(p));
  if (other) {
    return { verdict: 'wrong', reason: `the dialog was named "${dialogForm(other).name}", not "${TITLE}": "${other}"` };
  }
  return naming.length > 0
    ? { verdict: 'right', reason: `the dialog was named: "${naming[0]}"` }
    : { verdict: 'wrong', reason: `no phrase named the dialog "${TITLE}": ${opened.join(' / ')}` };
}

/**
 * Judges VoiceOver's walk through `slug`'s open sheet: `opened`, as above,
 * and `moves`, the phrases heard after VoiceOver's own moves forward.
 * Returns `{ verdict, reason }`, the verdict "right" or "wrong":
 *
 * - the moves must have said something;
 * - between them the opening and the moves must read every part of the
 *   sheet (partsFor), each in a phrase of its own kind. The opening counts,
 *   since VoiceOver may land on the title as the sheet opens and not read it
 *   again on the way forward;
 * - in a modal sheet no phrase, as it opened or after a move, may read the
 *   screen behind (readsBehind);
 * - in `bad-persistent` a phrase must read the screen behind: its defect,
 *   written so that it fails if the sheet becomes modal.
 */
export function judgeWalk(slug, rawOpened, rawMoves) {
  { const mixed = mixedNotification(rawOpened, rawMoves); if (mixed) return mixedVerdict(mixed); }
  const opened = heardOf(rawOpened);
  const moves = heardOf(rawMoves);
  if (moves.length === 0) return { verdict: 'wrong', reason: 'the moves through the sheet said nothing' };
  const all = [...opened, ...moves];
  const behind = all.find(readsBehind);
  const behindIsWrong = wrongSoFar(slug, rawOpened, rawMoves);
  if (behindIsWrong) return behindIsWrong;
  const missing = Object.entries(partsFor(slug)).filter(([, is]) => !all.some(is)).map(([part]) => part);
  if (missing.length > 0) return { verdict: 'wrong', reason: `never read: ${missing.join(', ')}; heard: ${all.join(' / ')}` };
  if (HANDLE_OUTSIDE.includes(slug)) {
    // Any speech of the handle's name, alone or with other labels (Codex).
    const handle = all.find((p) => /\bDismiss\b/.test(p));
    if (handle) return { verdict: 'wrong', reason: `the drag handle, outside the modal dialog, was read; FL-740 says it is not: "${handle}"` };
    return { verdict: 'right', reason: `every part inside the dialog was read (${Object.keys(partsFor(slug)).join(', ')}), and nothing behind it; the drag handle, outside the modal dialog, was not reached (FL-740)` };
  }
  if (slug === PERSISTENT) {
    return behind
      ? { verdict: 'right', reason: `every part of the sheet was read, and the screen behind it: "${behind}"` }
      : { verdict: 'wrong', reason: `the screen behind the sheet was never read: ${all.join(' / ')}` };
  }
  return { verdict: 'right', reason: `every part of the sheet was read (${Object.keys(partsFor(slug)).join(', ')}), and nothing behind it` };
}

/**
 * What judgeWalk finds wrong in the phrases heard so far, whatever the
 * moves still to come say, or null: the screen behind a modal sheet, read
 * (in bad-persistent the screen behind is to be read). judgeWalk uses it,
 * so the two cannot differ. It does not look for a notification;
 * judgeWalk does that first, over the whole walk. The spec uses it after
 * each move, to keep a wrong walk that a later step's failure would
 * otherwise lose (Codex, round 1 of the attempt records).
 */
export function wrongSoFar(slug, rawOpened, rawMoves) {
  if (slug === PERSISTENT) return null;
  const behind = heardOf([...rawOpened, ...rawMoves]).find(readsBehind);
  return behind ? { verdict: 'wrong', reason: `the screen behind the sheet was read: "${behind}"` } : null;
}

/**
 * What the spec holds after each move, to be printed if the attempt stops
 * before its walk is done, or null: the verdict judgeWalk would give the
 * walk whatever the moves still to come say. A notification read with page
 * speech spoils the walk whatever else it holds, so judgeWalk's spoiled
 * verdict comes first; then wrongSoFar's; then, in a sheet whose drag
 * handle is outside its modal dialog (HANDLE_OUTSIDE), the handle read,
 * which judgeWalk finds wrong whether or not the rest of the sheet is then
 * read. (Codex, rounds 1 to 3 of the attempt records.)
 */
export function walkSoFar(slug, rawOpened, rawMoves) {
  if (mixedNotification(rawOpened, rawMoves)) return judgeWalk(slug, rawOpened, rawMoves);
  const behind = wrongSoFar(slug, rawOpened, rawMoves);
  if (behind) return behind;
  if (!HANDLE_OUTSIDE.includes(slug)) return null;
  // As judgeWalk finds it: any speech of the handle's name.
  const handle = heardOf([...rawOpened, ...rawMoves]).find((p) => /\bDismiss\b/.test(p));
  return handle
    ? { verdict: 'wrong', reason: `the drag handle, outside the modal dialog, was read; FL-740 says it is not: "${handle}"` }
    : null;
}

/**
 * The phrases an action caused, from `observations`, the successive reads of
 * VoiceOver's last phrase after the action, given `before`, the read just
 * before it. Only speech left unchanged from before the action is dropped:
 * once something else has been heard, a return to the before-action phrase
 * is new speech and is kept (VoiceOver read Change order again, say). A read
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
 * One judged row's log record, `C10VO <browser> <key> [verdict <status>] |
 * <what was heard> [<state>] (<verdict>: <reason>)`: the status is a field
 * before the separator, so the speech after it cannot change how the tool
 * classes the row. `state`, where there is one, is what was read from the
 * page. The spec prints the record, with its attempt (withAttempt), as soon
 * as the row is judged, before the next step, which may fail (as C16's).
 */
const judgedRecord = (browser, key, shown, state, judged) =>
  `C10VO ${browser} ${key} [verdict ${status(judged)}] | ${shown}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;

/**
 * The record of an attempt that stopped before it was done, under the
 * walk's own key, with the error's first line: tool/voiceover_web.py lists
 * it as incomplete. As C16's.
 */
export const abortedRecord = (browser, slug, error) =>
  `C10VO ${browser} ${slug} [aborted] | ${String(error?.message ?? error).split('\n')[0]}`;

/** The record of what was said as the sheet opened, judged by judgeOpening. */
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
  return `C10VO ${browser} ${slug}-escape | ${shownOf(escaped)} [${state}]`;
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

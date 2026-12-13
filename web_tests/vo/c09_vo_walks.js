// How web_tests/vo/c09_alert_dialog_vo.spec.js judges what VoiceOver says
// as each example's alert opens, and on the walk through it. Kept apart
// from the spec, with no VoiceOver and no browser, so that
// web_tests/c09_alert_dialog.spec.js can test it on made-up phrases in CI.
//
// Written from C08's judge (web_tests/vo/c08_vo_walks.js), with what its
// six review rounds added: each phrase is judged alone, never the phrases
// joined; the title's reading as a heading is taken out of a phrase before
// the phrase is judged, since the title is also the alert's name;
// VoiceOver's own hints are left out; nothing of the screen behind may be
// read; and every record is one transcript row with its own key.
//
// What differs from C08: the alert puts keyboard focus on a button as it
// opens (Cancel, or Delete in bad-focus-on-delete), so VoiceOver may read
// that button in the same phrase as the alert's name; and the role is
// judged too: an alert dialog, or a plain dialog in bad-dialog-role. How
// VoiceOver says the alert dialog role in Chromium has not been recorded
// yet (the first recording is the principal's): "alert dialog", "web alert
// dialog" or "alert" are each taken as it, and "dialog" alone as the dialog
// role.

export const TITLE = 'Delete 3 photos?';
export const MESSAGE = 'They will be removed from Ridge loop and cannot be restored.';

export const ALL = ['good-material', 'bad-unnamed', 'bad-focus-on-delete', 'bad-dialog-role', 'bad-cupertino'];

/** The examples whose alert's element is named by its title on the web. */
export const NAMED = ['bad-dialog-role'];

/**
 * The examples whose alert is an AlertDialog with its semanticLabel, the
 * title: on the web that names a node with no role inside the alert, not
 * the alert, so the alert element has no accessible name (FL-721).
 * VoiceOver on macOS names the alert from that node, its only child, and
 * then reads the node again as a group.
 */
export const GROUPED = ['good-material', 'bad-focus-on-delete'];

/** The examples whose node has the alert dialog role; bad-dialog-role's has the dialog role. */
export const ALERT = ['good-material', 'bad-unnamed', 'bad-focus-on-delete', 'bad-cupertino'];

/** The button keyboard focus is put on as the alert opens; none in bad-cupertino (FL-440). */
export const FIRST = {
  'good-material': 'Cancel',
  'bad-unnamed': 'Cancel',
  'bad-focus-on-delete': 'Delete',
  'bad-dialog-role': 'Cancel',
  'bad-cupertino': null,
};

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The title read as the level-2 heading it is, in either order.
const HEADING = new RegExp(
  `heading level 2,? ${escape(TITLE)}|${escape(TITLE)},? heading level 2`,
  'gi',
);

/** `phrase` without the title's reading as a heading. */
export const withoutHeading = (phrase) => phrase.replace(HEADING, ' ').replace(/\s+/g, ' ').trim();

/**
 * Whether `phrase` is one of VoiceOver's own hints, read after a pause:
 * where the cursor is ("You are currently on a button, inside of a
 * dialog."), and how to act on it ("To click this button, press
 * Control-Option-Space."). Not the element's speech (C08, second
 * recording).
 */
export const isHint = (phrase) => speech(phrase) === '';

// VoiceOver's hint sentences, each matched whole, so that only the hint is
// taken out of a phrase and any speech around it is still judged (Codex,
// review round 1 of C09; as C11's judge).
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
// bundled with it, so such a phrase is not dropped but kept whole and
// judged, and the hint sentence alone is taken out (Codex, review round 4).


/** The page's speech in `phrase`: its hint sentences taken out, '' for a hint alone or a notification. */
export function speech(phrase) {
  if (isNotification(phrase)) return '';
  let out = phrase;
  for (const re of HINT_SENTENCES) out = out.replace(re, ' ');
  return out.replace(/\s+/g, ' ').trim();
}

/** The page's speech in `phrases`, phrases with none dropped. */
export const heardOf = (phrases) => phrases.map(speech).filter((p) => p !== '');

// A button read with its role: "Cancel button", "Cancel, button". The
// title, "Delete 3 photos?", holds "Delete", so the button is "Delete"
// followed straight by "button".
const button = (name) => new RegExp(`(?:^|[\\s,.?])${escape(name)},? button\\b`, 'i');

/** Whether `phrase` reads the button `name` with its role. */
export const readsButton = (phrase, name) => button(name).test(speech(phrase));

// The role as VoiceOver may say it, with the summary of an unnamed one
// ("<first item> and <n> more items") before it, as C08 recorded for a
// dialog.
const ROLE = /\b(?:web )?(alert dialog|alertdialog|dialog|alert)\b/i;
const SUMMARY = /\band \d+ more items?$/i;

/**
 * How `phrase`, its heading reading and any button reading at its start
 * taken out, announces a dialog: null when it does not;
 * `{ alert, named: true, name }` for "<name> <role> ...", the name being
 * everything read before the role; `{ alert, named: false }` for the
 * summary of one with no name, "<first item> and <n> more items <role>",
 * and for the role alone. `alert` says whether the role was the alert
 * dialog's.
 *
 * "Alert" with nothing after it counts as the role only when it is not the
 * whole name of a Cupertino alert: "Alert alert dialog" is the name
 * "Alert" and the role.
 */
export function dialogForm(phrase) {
  let rest = withoutHeading(speech(phrase));
  if (rest === '') return null;
  for (const name of ['Cancel', 'Delete']) rest = rest.replace(new RegExp(`^${name},? button[,.]?\\s*`, 'i'), '');
  const m = rest.match(ROLE);
  if (!m) return null;
  // "Alert" said first as a name, then the role: "Alert alert dialog".
  let index = m.index;
  let end = m.index + m[0].length;
  let role = m[1].toLowerCase();
  if (role === 'alert' && index === 0) {
    // Only a role straight after it makes "Alert" a name ("Alert alert
    // dialog"); a role further on is a second announcement (Codex, review
    // round 3 of C09).
    const again = rest.slice(m[0].length).match(/^[\s,.]*(?:web )?(alert dialog|alertdialog|dialog|alert)\b/i);
    if (!again) {
      const extra = ROLE.test(rest.slice(end).replace(/^[\s,.]*with \d+ items?/i, ''));
      return { alert: true, named: false, ...(extra ? { extra } : {}) };
    }
    index = m[0].length + again[0].length - again[1].length;
    end = m[0].length + again[0].length;
    role = again[1].toLowerCase();
  }
  const alert = role !== 'dialog';
  // A second role after this one, past its "with <n> items", is a second
  // announcement bundled into the phrase: it is not judged as one, so the
  // phrase is marked and refused (Codex, review round 2 of C09).
  const extra = ROLE.test(rest.slice(end).replace(/^[\s,.]*with \d+ items?/i, ''));
  const before = rest.slice(0, index).replace(/^[\s,.]+|[\s,.]+$/g, '');
  if (before === '' || SUMMARY.test(before)) return { alert, named: false, ...(extra ? { extra } : {}) };
  return { alert, named: true, name: before, ...(extra ? { extra } : {}) };
}

export const announcesDialog = (phrase) => dialogForm(phrase) !== null;
export const namesDialog = (phrase) => dialogForm(phrase)?.named === true;

/**
 * Whether `phrase` is made of the alert's own texts and nothing else (its
 * title, its message, Cancel, Delete), as VoiceOver reads a group of them.
 */
export function partsOnly(raw) {
  const phrase = speech(raw);
  let rest = phrase;
  for (const text of [MESSAGE.replace(/\.$/, ''), TITLE, 'button', 'Delete', 'Cancel']) rest = rest.split(text).join(' ');
  return rest !== phrase && rest.replace(/[\s,.?]/g, '') === '';
}

/**
 * The alert's parts, each as a test of one phrase: the title read as its
 * heading, the message (its full stop aside), and the two buttons, each
 * read with its role.
 */
export const PARTS = {
  title: (raw) => { const p = speech(raw); return p.includes(TITLE) && /\bheading\b/i.test(p); },
  message: (raw) => speech(raw).includes(MESSAGE.replace(/\.$/, '')),
  cancel: (p) => readsButton(p, 'Cancel'),
  delete: (p) => readsButton(p, 'Delete'),
};

/**
 * The texts of the example screen behind the alert, which VoiceOver must
 * not read while it is open: the app bar's Back button and the example's
 * title (ExampleScreen in lib/app/screens.dart, the titles in
 * lib/techniques/c09_alert_dialog/c09_alert_dialog.dart), the good or bad
 * line, a bad example's defect, the "Example" heading, and the example's
 * own texts (_Photos in lib/techniques/c09_alert_dialog/examples.dart):
 * "Ridge loop photos", "3 photos selected.", Delete photos, and the two
 * counts. The alert's message holds "Ridge loop", so the message is taken
 * out of a phrase before the phrase is judged.
 */
export const SCREEN = [
  /\bBack\b/,
  /\bA Material alert named by its title, focus on Cancel\b/,
  /\bA Material alert with its own name\b/,
  /\bA Material alert with focus on Delete\b/,
  /\bAn alert shown as a plain dialog\b/,
  /\bA Cupertino alert\b/,
  /\b(?:Good|Bad) example for Alert and confirmation dialog\b/i,
  /\bDefect\b/,
  /\bExample\b/,
  /\bRidge loop photos\b/,
  /\bphotos selected\b/,
  /\bDelete photos\b/,
  /\bCancelled: \d/,
  /\bDeleted: \d/,
];

/** Whether `phrase` reads the screen behind the alert (SCREEN). */
export function readsBehind(phrase) {
  const rest = speech(phrase).split(MESSAGE.replace(/\.$/, '')).join(' ');
  return SCREEN.some((re) => re.test(rest));
}

/**
 * Whether `phrase` comes from inside the alert: it reads one of its
 * parts, announces it, or is made of its texts alone.
 */
export const fromDialog = (phrase) =>
  !isHint(phrase) && (Object.values(PARTS).some((is) => is(phrase)) || announcesDialog(phrase) || partsOnly(phrase));

const right = (reason) => ({ verdict: 'right', reason });
const wrong = (reason) => ({ verdict: 'wrong', reason });

/**
 * Judges the announcement as `slug`'s alert opens: `opened`, the phrases
 * VoiceOver was given after its activation of Delete photos and before any
 * move. Returns `{ verdict, reason }`:
 *
 * - something must have been said, at least one phrase from inside the
 *   alert, and nothing of the screen behind;
 * - in good-material and bad-focus-on-delete, the measured opening and
 *   nothing else (FL-721): one phrase, "<the title> alert dialog <the
 *   focused button> button <the title> group", the unnamed alert named by
 *   VoiceOver from its content and AlertDialog's own node read again as a
 *   group. Written to fail on any other opening, as when Flutter names the
 *   alert itself and the group goes, so that FL-721 cannot go stale;
 * - the role: in the alert examples every phrase that announces a dialog
 *   announces an alert dialog; in bad-dialog-role one announces a dialog
 *   and none an alert dialog. Written to fail if Flutter gives a Material
 *   `Dialog` the alert role, with good-material as the positive control;
 * - the name: in the named examples a phrase names it, and every phrase
 *   that names it names it by the title; in bad-unnamed a phrase announces
 *   it and none names it, by any name; in bad-cupertino none names it by
 *   the title (it is "Alert", FL-700);
 * - the focus: the button keyboard focus is put on is read, with its role,
 *   in good-material, bad-unnamed and bad-dialog-role (Cancel) and in
 *   bad-focus-on-delete (Delete), and the other one is not. bad-cupertino
 *   puts focus on no button, and neither is read; what VoiceOver reads
 *   there may be "empty group" alone, the element with DOM focus, which
 *   is no element of the alert (FL-440): the defect, measured.
 */
export function judgeOpening(slug, opened) {
  { const mixed = mixedNotification(opened); if (mixed) return mixedVerdict(mixed); }
  const said = heardOf(opened);
  if (said.length === 0) return wrong('nothing was said as the alert opened');
  const behind = said.find(readsBehind);
  if (behind) return wrong(`the screen behind the alert was read as it opened: "${behind}"`);
  if (!said.some(fromDialog)) {
    // bad-cupertino's defect, as the first recording measured it: keyboard
    // focus goes to no element of the alert, and in Chromium DOM focus is
    // on flutter-view, which VoiceOver reads as "empty group" (FL-440;
    // docs/evidence/probes/c09/web_tree.txt). Only that phrase is taken as
    // it, in bad-cupertino alone; anything else read instead is wrong.
    if (slug === 'bad-cupertino' && said.every((p) => /^empty group$/i.test(p))) {
      return right(`read no element of the alert as it opened, where focus is on none: ${said.join(' / ')}`);
    }
    return wrong(`nothing said as it opened came from the alert: ${said.join(' / ')}`);
  }
  const forms = said.map(dialogForm).filter(Boolean);
  const bundled = said.find((p) => dialogForm(p)?.extra);
  if (bundled) return wrong(`more than one announcement in one phrase: "${bundled}"`);
  if (GROUPED.includes(slug)) {
    // FL-721, as the second recording measured it: the alert element has
    // no accessible name in Chromium, VoiceOver names it from its only
    // child, the node AlertDialog's semanticLabel names, and then reads
    // that node again as a group. Only that phrase, whole, is right.
    const first = FIRST[slug];
    const measured = `${TITLE} alert dialog ${first} button ${TITLE} group`;
    // Its own punctuation aside: a hint taken out after it leaves its full stop.
    const form = new RegExp(
      `^${escape(TITLE)},? alert dialog,? ${escape(first)},? button,? ${escape(TITLE)},? group[.,]?$`, 'i');
    if (said.length === 1 && form.test(said[0])) {
      return right(`the unnamed alert named by VoiceOver from its content, then AlertDialog's own node read as a group (FL-721): ${said[0]}`);
    }
    return wrong(`not the measured opening, "${measured}"; check FL-721: ${said.join(' / ')}`);
  }
  if (ALERT.includes(slug)) {
    const plain = forms.find((f) => !f.alert);
    if (plain) return wrong(`it was announced as a dialog, not an alert dialog: ${said.join(' / ')}`);
  } else {
    if (forms.length === 0) return wrong(`no phrase announced the dialog: ${said.join(' / ')}`);
    if (forms.some((f) => f.alert)) return wrong(`it was announced as an alert dialog: ${said.join(' / ')}`);
  }
  const named = forms.filter((f) => f.named);
  if (NAMED.includes(slug)) {
    // Every announcement is checked, not only the named ones: an unnamed
    // summary beside a named one is a name lost or late (Codex, round 1).
    if (forms.some((f) => !f.named)) return wrong(`a phrase announced it with no name: ${said.join(' / ')}`);
    const other = named.find((f) => f.name !== TITLE);
    if (other) return wrong(`it was named "${other.name}", not "${TITLE}"`);
    if (named.length === 0) return wrong(`no phrase named it "${TITLE}": ${said.join(' / ')}`);
  } else if (slug === 'bad-unnamed') {
    if (forms.length === 0) return wrong(`no phrase announced the alert: ${said.join(' / ')}`);
    if (named.length > 0) return wrong(`a phrase named the alert, which has no name: "${named[0].name}"`);
  } else if (named.some((f) => f.name === TITLE)) {
    return wrong(`the Cupertino alert was named by its title: ${said.join(' / ')}`);
  }
  const first = FIRST[slug];
  if (first) {
    const other = first === 'Cancel' ? 'Delete' : 'Cancel';
    if (!said.some((p) => readsButton(p, first))) return wrong(`${first} was not read as it opened: ${said.join(' / ')}`);
    if (said.some((p) => readsButton(p, other))) return wrong(`${other} was read as it opened: ${said.join(' / ')}`);
  } else {
    // bad-cupertino puts focus on no button: neither is read as it opens.
    // Written to fail when a Cupertino action takes focus (FL-440).
    const read = ['Cancel', 'Delete'].find((b) => said.some((p) => readsButton(p, b)));
    if (read) return wrong(`${read} was read as it opened, where focus is on no button: ${said.join(' / ')}`);
  }
  return right(`${forms.length ? 'announced' : 'read'}${first ? `, on ${first}` : ''}: ${said.join(' / ')}`);
}

/**
 * Judges VoiceOver's walk through the open alert: `opened`, as above, and
 * `moves`, the phrases heard after VoiceOver's own moves, back and then
 * forward. The moves must say something; nothing of the screen behind may
 * be read; and between them the opening and the moves must read every part
 * of the alert: the title as a heading, the message, Cancel and Delete,
 * each with its role.
 */
export function judgeWalk(opened, moves) {
  { const mixed = mixedNotification(opened, moves); if (mixed) return mixedVerdict(mixed); }
  const said = heardOf(moves);
  if (said.length === 0) return wrong('the moves through the alert said nothing');
  const all = heardOf([...opened, ...moves]);
  const behind = wrongSoFar(opened, moves);
  if (behind) return behind;
  const missing = Object.entries(PARTS).filter(([, is]) => !all.some(is)).map(([part]) => part);
  return missing.length === 0
    ? right('the title as a heading, the message, Cancel and Delete were read')
    : wrong(`never read: ${missing.join(', ')}; heard: ${all.join(' / ')}`);
}

/**
 * What judgeWalk finds wrong in the phrases heard so far, whatever the
 * moves still to come say, or null: the screen behind the alert, read.
 * judgeWalk uses it, so the two cannot differ. It does not look for a
 * notification; judgeWalk does that first, over the whole walk. The spec uses it
 * after each move, to keep a wrong walk that a later step's failure would
 * otherwise lose (Codex, round 1 of the attempt records).
 */
export function wrongSoFar(opened, moves) {
  const behind = heardOf([...opened, ...moves]).find(readsBehind);
  return behind ? wrong(`the screen behind the alert was read: "${behind}"`) : null;
}

/**
 * What the spec holds after each move, to be printed if the attempt stops
 * before its walk is done, or null: the verdict judgeWalk would give the
 * walk whatever the moves still to come say. A notification read with page
 * speech spoils the walk whatever else it holds, so judgeWalk's spoiled
 * verdict comes first; otherwise wrongSoFar's. (Codex, rounds 1 and 2 of
 * the attempt records.)
 */
export const walkSoFar = (opened, moves) =>
  (mixedNotification(opened, moves) ? judgeWalk(opened, moves) : wrongSoFar(opened, moves));

/**
 * The phrases an action caused, from `observations`, the successive reads
 * of VoiceOver's last phrase after it, given `before`, the read just before
 * it. Only speech left unchanged from before the action is dropped; once
 * something else has been heard, a return to the before-action phrase is
 * kept (C08, review round 4).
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
 * One judged row's log record, `C09VO <browser> <key> [verdict <status>] |
 * <what was heard> [<state>] (<verdict>: <reason>)`: the status is a field
 * before the separator, so the speech after it cannot change how the tool
 * classes the row. `state`, where there is one, is what was read from the
 * page. The spec prints the record, with its attempt (withAttempt), as soon
 * as the row is judged, before the next step, which may fail (as C16's).
 */
const judgedRecord = (browser, key, shown, state, judged) =>
  `C09VO ${browser} ${key} [verdict ${status(judged)}] | ${shown}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;

/**
 * The record of an attempt that stopped before it was done, under the
 * walk's own key, with the error's first line: tool/voiceover_web.py lists
 * it as incomplete. As C16's.
 */
export const abortedRecord = (browser, slug, error) =>
  `C09VO ${browser} ${slug} [aborted] | ${String(error?.message ?? error).split('\n')[0]}`;

/** The record of what was said as the alert opened, judged by judgeOpening. */
export const openedRecord = (browser, slug, opened, isShown, opening) =>
  judgedRecord(browser, `${slug}-opened`, shownOf(opened), `shown: ${isShown}`, opening);

/** The record of the moves, judged by judgeWalk. */
export const movesRecord = (browser, slug, moves, walk) =>
  judgedRecord(browser, `${slug}-moves`, shownOf(moves), '', walk);

/**
 * The record of what was said after Escape, with what the page then
 * showed. No judge reads this speech, so it carries no status: the spec's
 * own checks of the page decide, and an attempt that fails one prints an
 * aborted record.
 */
export function escapeRecord(browser, slug, escaped, stillShown, after) {
  const state = `shown: ${stillShown}${after ? `; ${after.counts}; focus on ${after.focus}` : ''}`;
  return `C09VO ${browser} ${slug}-escape | ${shownOf(escaped)} [${state}]`;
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

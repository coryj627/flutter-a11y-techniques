// How web_tests/vo/c07_tabs_vo.spec.js walks each example of C07 Tabs with
// VoiceOver on macOS, and judges what it says. Kept apart from the spec,
// with every call it awaits passed in, so that web_tests/c07_tabs.spec.js
// can test the judges on made-up phrases in CI and
// tool/test_voiceover_web_c07.py can run the same walk with stand-ins that
// fail at each await.
//
// Each phrase is judged alone, never the phrases joined, and each must be,
// whole (VoiceOver's hint sentences taken out, commas and a final full stop
// dropped), one of the announcements its place permits: words matched
// anywhere in a phrase would let another element's name or role lend
// itself.
//
// NOT MEASURED YET: no web recording of C07 has been made. The forms below
// (tabForm, startForms, backForms, panelParts, changeForms) are written
// from Chromium's accessibility tree and from what F17's and C05's
// recordings heard for like roles. The first recording says what they
// really are; until then a recording is expected to need them corrected.
//
// The helpers that take VoiceOver's hints and macOS notifications out, and
// `capture`, are copied from F17's f17_vo_walks.js.

export const ALL = ['good-material', 'good-scrollable-icons', 'bad-no-selected-state', 'bad-panel-merged', 'bad-cupertino-tab-bar'];

const TAB_BARS = ['good-material', 'good-scrollable-icons', 'bad-panel-merged'];
const CUPERTINO = 'bad-cupertino-tab-bar';

/** The tabs' names, in order. */
export const tabs = (slug) => (slug === 'good-scrollable-icons'
  ? ['Overview', 'Messages, 3 new', 'Activity', 'Files', 'People'] : ['Overview', 'Activity', 'Files']);

/** The last tab, which the walk opens: its section's name, and its panel's heading, two texts. */
export const last = (slug) => (slug === 'good-scrollable-icons'
  ? { name: 'People', heading: 'Members', first: 'Six people garden here.', second: 'Robin keeps the keys.' }
  : { name: 'Files', heading: 'Shared files', first: 'Garden plan, 2 pages.', second: 'Seed list, 1 page.' });

/** The rows of `slug`: the tab bar of bad-cupertino-tab-bar is below its panel and in no group, so it has no back and no panel row. */
export const rows = (slug) => (slug === CUPERTINO ? ['start', 'tabs', 'change'] : ['start', 'back', 'tabs', 'change', 'panel']);

/**
 * Tab `i` of `slug`, open (`on`) or not: role tab and aria-selected in a
 * TabBar; a button in bad-no-selected-state, whose state nothing gives (its
 * defect); a button with aria-current in the CupertinoTabBar (FL-854).
 */
export function tabForm(slug, i, on) {
  const name = tabs(slug)[i];
  if (slug === 'bad-no-selected-state') return `${name} button`;
  if (slug === CUPERTINO) return `${name}${on ? ' current item' : ''} button`;
  return `${name}${on ? ' selected' : ''} tab ${i + 1} of ${tabs(slug).length}`;
}

/**
 * What is given focus first: the open tab, with the groups VoiceOver
 * enters; in bad-cupertino-tab-bar, whose tabs take no focus, the panel's
 * button, just before them.
 */
export function startForms(slug) {
  if (slug === CUPERTINO) return ['Follow Fern button', 'Follow Fern button Overview group'];
  const tab = tabForm(slug, 0, true);
  if (!TAB_BARS.includes(slug)) return [`${tab} Project Fern group`];
  return [`${tab} tab group Project Fern group`, `${tab} tab group`];
}

/** The move back from the first tab: the tab list, which has no name (FL-851); the named group round the buttons. */
export const backForms = (slug) => (TAB_BARS.includes(slug) ? ['tab group'] : ['Project Fern group']);

/** Move `i` forward reads tab `i`, the first one open. */
export const moveForms = (slug, i) => [tabForm(slug, i, i === 0)];

/** What may be said when the last tab is opened with VoiceOver's cursor on it: "selected" for aria-selected, else nothing. */
export const changeForms = (slug) => (TAB_BARS.includes(slug) ? ['selected', tabForm(slug, tabs(slug).length - 1, true)] : []);

/** The move back after the change, which shows its capture was live: the tab before the last, not open. */
export const liveForms = (slug) => [tabForm(slug, tabs(slug).length - 2, false)];

/**
 * The parts the moves forward after the change must read, in order: the
 * last tab, now open; the panel, by its tab's name; its heading; its first
 * text. In bad-panel-merged (its defect) the heading and the texts are the
 * panel's own name, and there is no heading.
 */
export function panelParts(slug) {
  const { name, heading, first, second } = last(slug);
  const tab = tabForm(slug, tabs(slug).length - 1, true);
  if (slug === 'bad-panel-merged') return [tab, `${heading} ${first} ${second} tab panel`];
  return [tab, TAB_BARS.includes(slug) ? `${name} tab panel` : `${name} group`, `heading level 3 ${heading}`, first];
}

/** A stop the panel's moves may also make, which never stands in for a part: the unnamed group of its scroll view. */
export const PANEL_EXTRA = 'group';

/** The most moves the panel row makes. */
export const PANEL_MOVES = 7;

/**
 * VoiceOver's own hints, which it reads after a pause on an element. Each
 * is matched as a whole sentence, so that only the hint is removed from a
 * phrase. Copied from C16.
 */
const HINT_SENTENCES = [
  /You are currently (?:on|in) (?:a|an) (?:heading level \d|(?:radio|pop up|menu|toggle|disclosure triangle|tab) button|(?:secure )?text field|search (?:field|text field)|check ?box|combo box|list box|menu (?:item|bar)|tab group|web (?:area|content)|alert dialog|selectable text|[a-z]+)(?:, inside of (?:a |an )?(?:web content|web area|dialog|alert dialog|group|[a-z]+))?\.?/g,
  /\bTo [^.,]+, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?\.?/g,
];

/** A macOS notification as VoiceOver reads it, whole. Copied from C16. */
export const isNotification = (phrase) => /^Claude, (?:(?!To open the notifications menu|Claude, )[^])*\bgroup,? To open the notifications menu, press Control-Option-N\.?\s*$/.test(phrase);

/** The first phrase that holds a notification's hint or sender but is not one alone. Copied from C16. */
export function mixedNotification(...lists) {
  return lists.flat(Infinity).find(
    (p) => typeof p === 'string' && /To open the notifications menu, press Control-Option-N|\bClaude, /.test(p) && !isNotification(p),
  ) ?? null;
}

/** The page's speech in `phrase`: hints taken out, or '' for a hint alone or a notification. */
export function speech(phrase) {
  if (isNotification(phrase)) return '';
  let out = phrase;
  for (const re of HINT_SENTENCES) out = out.replace(re, ' ');
  return out.replace(/\s+/g, ' ').trim();
}

/** The page's speech in `phrases`, phrases with none dropped. */
export const heardOf = (phrases) => phrases.map(speech).filter((p) => p !== '');

const whole = (raw) => speech(raw).replace(/\.$/, '').replace(/,/g, '');

/** Whether `raw` is, whole, one of `forms` (commas ignored, as VoiceOver's pauses). */
export const isOneOf = (raw, forms) => forms.map((f) => f.replace(/\.$/, '').replace(/,/g, '')).includes(whole(raw));

/** The verdict when a notification spoiled `phrases`, or null. */
function spoiled(phrases) {
  const mixed = mixedNotification(phrases);
  if (mixed) return { verdict: 'wrong', notification: true, reason: `a notification was read together with page speech, record again: "${mixed}"` };
  if (phrases.some((p) => isNotification(p)) && heardOf(phrases).length === 0) {
    return { verdict: 'wrong', notification: true, reason: 'only a notification was read, record again' };
  }
  return null;
}

const wrong = (reason) => ({ verdict: 'wrong', reason });
const incomplete = (reason) => ({ verdict: 'incomplete', reason });
const isWrong = (j) => j.verdict === 'wrong' && !j.notification;
const formsOf = (forms) => forms.map((f) => `"${f}"`).join(', ');
const cleanOf = (phrases) => phrases.filter((p) => mixedNotification([p]) === null);

/**
 * What is already final in `phrases`, however the capture goes on: wrong
 * for a phrase read clean (no notification in it) that is none of `forms`,
 * a state or a role the page does not have included; else the notification's verdict if one
 * spoiled the capture; else null. More phrases never turn a wrong verdict
 * into another.
 */
function faults(phrases, forms, what) {
  const clean = cleanOf(phrases);
  for (const p of clean) {
    if (speech(p) === '' || isOneOf(p, forms)) continue;
    return forms.length === 0 ? wrong(`${what} was announced: "${speech(p)}"`) : wrong(`${what}: "${speech(p)}" is none of ${formsOf(forms)}`);
  }
  return spoiled(phrases);
}

/** Judges one capture against `forms`; with `open` it is still running, and missing speech is not judged. */
export function judgeAgainst(phrases, forms, what, { open = false } = {}) {
  const f = faults(phrases, forms, what);
  if (f) return f;
  if (open) return incomplete(`${what}: the capture did not end: ${shownOf(phrases)}`);
  if (heardOf(phrases).length === 0) return wrong(`${what}: nothing was said`);
  return { verdict: 'right', reason: `${what}: ${heardOf(phrases).map((p) => `"${p}"`).join(', ')}` };
}

export const judgeStart = (slug, phrases, o) => judgeAgainst(phrases, startForms(slug), 'the first stop', o);
export const judgeBack = (slug, phrases, o) => judgeAgainst(phrases, backForms(slug), 'the move back', o);

/** Judges the moves to the tabs, one capture each, in order. With `open`, the last is still running. */
export function judgeTabs(slug, moves, { open = false } = {}) {
  const n = tabs(slug).length;
  const judged = moves.map((move, k) => (k >= n ? wrong(`move ${k + 1}: more moves than tabs`)
    : judgeAgainst(move, moveForms(slug, k), `move ${k + 1}`, { open: open && k === moves.length - 1 })));
  const bad = judged.find(isWrong) ?? judged.find((j) => j.notification);
  if (bad) return bad;
  if (open || moves.length < n) return incomplete(`${moves.length} moves${open ? ', the last not ended' : ''}`);
  return { verdict: 'right', reason: 'each move read the next tab' };
}

/** Whether the panel's moves have read every part. */
export const panelDone = (slug, moves) => partsRead(slug, moves).read === panelParts(slug).length;

/**
 * How many of the panel's parts `moves` read, in order, and the first phrase
 * that is neither the next part nor PANEL_EXTRA inside the panel. A part may
 * be passed over only after a move that a notification spoiled, which may
 * have hidden it; the row is then never right (judgePanel).
 */
function partsRead(slug, moves) {
  const parts = panelParts(slug);
  let read = 0;
  let lost = false;
  for (const move of moves) {
    for (const p of cleanOf(move)) {
      if (speech(p) === '') continue;
      const at = parts.findIndex((part, i) => (lost ? i >= read : i === read) && isOneOf(p, [part]));
      if (at >= 0) { read = at + 1; lost = false; }
      else if (!((read > 1 || lost) && isOneOf(p, [PANEL_EXTRA]))) return { read, fault: speech(p), next: parts[read] };
    }
    if (spoiled(move)) lost = true;
  }
  return { read, fault: null, next: parts[read] };
}

/** Judges the moves from the last tab, now open, into its panel. With `open`, the last is still running. */
export function judgePanel(slug, moves, { open = false } = {}) {
  const { read, fault, next } = partsRead(slug, moves);
  if (fault !== null) return wrong(`the panel: "${fault}" is not ${next === undefined ? 'part of it' : `"${next}"`}`);
  const silent = moves.findIndex((m, k) => !(open && k === moves.length - 1) && heardOf(m).length === 0 && !spoiled(m));
  if (silent >= 0) return wrong(`the panel: move ${silent + 1} read nothing`);
  const s = moves.map((m) => spoiled(m)).find((j) => j !== null);
  if (s) return s;
  if (read === panelParts(slug).length) return { verdict: 'right', reason: 'the moves read the open tab, then the panel and its parts in order' };
  if (open || moves.length < PANEL_MOVES) return incomplete(`the panel: ${read} of ${panelParts(slug).length} parts so far`);
  return wrong(`the panel: "${next}" was not read in ${PANEL_MOVES} moves`);
}

export const judgeLive = (slug, phrases, { open = false } = {}) => {
  const what = 'the move after the change';
  const f = faults(phrases, liveForms(slug), what);
  if (f) return f;
  if (open || heardOf(phrases).length === 0) return incomplete(`${what} read no page speech: the capture may not have been live, record again`);
  return { verdict: 'right', reason: `${what}: ${shownOf(heardOf(phrases))}` };
};

/**
 * Judges the change: what VoiceOver said when the last tab was opened with
 * its cursor on it, given the line "Showing:" read afterwards (null before)
 * and the judgement of the move after it (`live`, null before), which shows
 * the capture was working. Wrong speech comes first and is final. A line
 * that does not name the last section is incomplete: VoiceOver's press may
 * not have reached the page, and the tree tests prove the tab opens.
 */
export function judgeChange(slug, phrases, showing, live) {
  const forms = changeForms(slug);
  const f = faults(phrases, forms, 'the change');
  if (f && isWrong(f)) return f;
  if (live && isWrong(live)) return live;
  if (f) return f;
  if (live?.notification) return live;
  if (showing === null) return incomplete('the change: the line "Showing:" was not read');
  if (showing !== `Showing: ${last(slug).name}`) return incomplete(`the tab was not opened: "${showing}", record again`);
  if (live === null) return incomplete(`${showing}; the capture after the change did not end`);
  if (live.verdict !== 'right') return incomplete(live.reason);
  if (forms.length === 0) return { verdict: 'right', reason: 'nothing was said for the change, and the move after it was heard' };
  return judgeAgainst(phrases, forms, 'the change');
}

/** What is held for an attempt that stops: a wrong or spoiled verdict as it is, anything else incomplete. */
const heldOf = (judged) => (judged.verdict === 'wrong' ? judged : incomplete(`the walk did not end: ${judged.reason}`));

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * Reads the last phrase with `readPhrase()` (before), runs `action`, then
 * reads it and awaits `wait()` in turn until `ms` have passed (by `now`).
 * Returns the phrase from before and each new phrase after the action: a
 * phrase that differs from the one read before it, so that only the
 * unchanged phrase from before is left out, and speech that moves on and
 * comes back to it is kept (Codex, F11 round 2). `onPhrase(phrases)` is
 * called on every new phrase, synchronously, before the next wait or read,
 * so that the walk's hold sees it even if the polling then throws.
 */
export async function capture({ readPhrase, wait, action, ms, onPhrase = () => {}, now = Date.now }) {
  const before = tidy(await readPhrase());
  await action();
  const phrases = [];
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
 * The walk of one example: the first tab given focus (start); one VO-Left
 * (back); VO-Right to each tab in turn (tabs); VO-Space on the last, the
 * line "Showing:" read, and one VO-Left, judged, to show the change's
 * capture was live (change); VO-Right from there: the last tab again, now
 * open, then its panel and its parts (panel). In bad-cupertino-tab-bar the
 * panel's button, which is just before the tabs, is given focus, and there
 * is no back or panel row.
 *
 * Every observation is judged and held before the next await: each capture
 * on every new phrase and again when it ends, the line as soon as it is
 * read; each row is printed whole, in place of what is held, as soon as it
 * can be judged whole. Returns the judgements by row.
 */
export async function walk({
  browser, slug, log, readPhrase, wait, now = Date.now, quiet, focusFirst, previous, next, act, readShowing,
}) {
  const cap = (action, ms, onPhrase) => capture({ readPhrase, wait, action, ms, onPhrase, now });
  const judged = {};
  const single = async (key, action, ms, judge) => {
    const hold = (open) => (phrases) => log.hold(key, record(browser, `${slug}-${key}`, phrases, heldOf(judge(slug, phrases, { open }))));
    const { phrases } = await cap(action, ms, hold(true));
    judged[key] = judge(slug, phrases);
    log.print(record(browser, `${slug}-${key}`, phrases, judged[key]), key);
  };
  const many = async (key, judge, enough) => {
    const moves = [];
    const hold = (all, open) => log.hold(key, movesRecord(browser, `${slug}-${key}`, all, heldOf(judge(slug, all, { open }))));
    while (!enough(moves)) {
      const { phrases } = await cap(next, 2000, (sofar) => hold([...moves, sofar], true));
      moves.push(phrases);
      hold(moves, false);
    }
    judged[key] = judge(slug, moves);
    log.print(movesRecord(browser, `${slug}-${key}`, moves, judged[key]), key);
  };

  await single('start', focusFirst, 3000, judgeStart);
  await quiet();
  if (rows(slug).includes('back')) await single('back', previous, 2000, judgeBack);
  await many('tabs', judgeTabs, (moves) => moves.length === tabs(slug).length);

  let showing = null;
  const changeRecord = (change, j, after) => record(browser, `${slug}-change`, change, j,
    `; then ${showing ?? '(not read)'}${after ? `; a move after: ${after.join(' / ') || '(nothing)'}` : ''}`);
  const holdChange = (change, after, live) => log.hold('change', changeRecord(change, heldOf(judgeChange(slug, change, showing, live)), after));
  const { phrases: change } = await cap(act, 3000, (sofar) => holdChange(sofar, null, null));
  holdChange(change, null, null);
  showing = tidy((await readShowing()) ?? '');
  holdChange(change, null, null);
  const { phrases: after } = await cap(previous, 2000, (sofar) => holdChange(change, sofar, judgeLive(slug, sofar, { open: true })));
  judged.change = judgeChange(slug, change, showing, judgeLive(slug, after));
  log.print(changeRecord(change, judged.change, after), 'change');

  if (rows(slug).includes('panel')) {
    await many('panel', judgePanel, (moves) => moves.length === PANEL_MOVES || panelDone(slug, moves) || isWrong(judgePanel(slug, moves)));
  }
  log.done();
  return judged;
}

export const STATUSES = ['right', 'wrong', 'incomplete', 'incomplete-notification'];

export function status(judged) {
  const s = judged.notification ? 'incomplete-notification' : judged.verdict;
  if (!STATUSES.includes(s)) throw new Error(`not a verdict: ${s}`);
  return s;
}

const shownOf = (phrases) => phrases.join(' / ') || '(nothing new)';

/**
 * One row's log record, `C07VO <browser> <key> [verdict <status>] | <what
 * was heard> (<verdict>: <reason>)`.
 */
export const record = (browser, key, phrases, judged, extra = '') =>
  `C07VO ${browser} ${key} [verdict ${status(judged)}] | ${shownOf(phrases)}${extra} (${judged.verdict}: ${judged.reason})`;

export const movesRecord = (browser, key, moves, judged) =>
  `C07VO ${browser} ${key} [verdict ${status(judged)}] | ${moves.map((m, i) => `move ${i + 1}: ${shownOf(m)}`).join('; ') || '(no moves)'} (${judged.verdict}: ${judged.reason})`;

/**
 * Why an attempt stopped, in fixed words only: no part of the error's text
 * is copied, except the method name and numbers of a Playwright timeout,
 * since an error may quote what VoiceOver said (assertCaptureIsLive and
 * waitUntilQuiet quote its last phrase, a failed AppleScript read its
 * output), and a quote cannot be cut out of free text safely: the phrase
 * may hold quotes or line breaks itself (Codex, F12 rounds 4 and 5).
 */
const ABORTS = [
  [/^VoiceOver capture is not live\b/, () => 'VoiceOver capture is not live (speech not recorded)'],
  [/^VoiceOver did not go quiet\b/, () => 'VoiceOver did not go quiet (speech not recorded)'],
  [/^AppleScript failed\b/, () => 'AppleScript failed (its output not recorded)'],
  [/^(\w+(?:\.\w+)*): Timeout (\d+)ms exceeded\b/, (m) => `${m[1]}: Timeout ${m[2]}ms exceeded`],
  [/^Test timeout of (\d+)ms exceeded\b/, (m) => `Test timeout of ${m[1]}ms exceeded`],
  [/^the test (failed|timedOut|interrupted|passed)$/, (m) => `the test ${m[1]}`],
];

/** Why an attempt stopped, from its error message, as ABORTS words it. */
export function abortReason(error) {
  // Playwright colours its messages: the codes are taken out before matching.
  const message = String(error?.message ?? error).replace(/\u001b\[[0-9;]*m/g, '');
  for (const [pattern, words] of ABORTS) {
    const m = message.match(pattern);
    if (m) return words(m);
  }
  return 'stopped on an error not recorded here (it may quote speech; see the run log)';
}

/** The record of an attempt that stopped, with why in fixed words (abortReason). */
export const abortedRecord = (browser, slug, error) =>
  `C07VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

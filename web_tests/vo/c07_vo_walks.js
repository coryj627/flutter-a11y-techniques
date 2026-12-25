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
// What is said between two captures belongs to the row before: while the
// walk waits for quiet or for VoiceOver's hint, at the read before the next
// action, and at one more read after the last move. It is judged and held
// before the next action, and can make its row worse, never supply what the
// row missed.
//
// Only VoiceOver's last phrase can be read, so what it says and replaces
// between two reads is lost. A Guidepup command reads that phrase itself
// before it returns, for as long as the item's text is empty
// (VoiceOverClient.js, enqueueAndTap): the spec tells it not to
// (`{ capture: false }`), and `capture` reads from the moment the command is
// called, not from its return.
//
// A change that says nothing (which bad-no-selected-state's must, and a
// TabBar's may) cannot be told from the tab's words said again while those
// words are the last phrase. So the walk waits for VoiceOver's hint on the
// tab before VO-Space: after the hint, or after an empty read, the tab's
// words are a new phrase. After any other phrase such a row is incomplete.
//
// NOT MEASURED YET: no web recording of C07 has been made. The forms below
// are written from Chromium's accessibility tree, which
// web_tests/c07_tabs.spec.js asserts, and from the committed recordings of
// like parts:
//   a tab, and a selected one: V06, "Home selected tab, 1 of 3";
//   no stop on the tab list itself, which has no name, on the way by: V06;
//   a tab bar's item that is a button with a description: V06's rail,
//     "Home Tab 1 of 3 current item button";
//   a named group: read after a control that is given focus in it ("Day
//     button Calendar view group", F17), a stop of its own on the way back
//     ("Rating group", F18), and "end of Rating group" on the way out
//     (F18, C16, S09).
// Not heard anywhere yet: what focus reads of the two groups with no name
// between a tab and "Project Fern", and of the one between the panel's
// button and "Overview" in bad-cupertino-tab-bar (startForms accepts each
// read or left out, and always asks for the name); what a change of tab says, if anything (changeForms); and where the
// move back after the change starts in bad-cupertino-tab-bar, whose opened
// tab is a new element, so that VoiceOver's cursor may not be on it. What is
// said at that example's change, and on the move after it, is therefore
// recorded and not judged, as S06's opening is. The first recording says
// what they really are, and the forms are then cut to it.
//
// The helpers that take VoiceOver's hints and macOS notifications out are
// copied from F17's f17_vo_walks.js; speech between captures is handled as
// in I07's walk.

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
 * defect); a button with aria-current in the CupertinoTabBar (FL-854),
 * its place the button's description, read between name and state.
 */
export function tabForm(slug, i, on) {
  const name = tabs(slug)[i];
  if (slug === 'bad-no-selected-state') return `${name} button`;
  if (slug === CUPERTINO) return `${name} Tab ${i + 1} of ${tabs(slug).length}${on ? ' current item' : ''} button`;
  return `${name}${on ? ' selected' : ''} tab ${i + 1} of ${tabs(slug).length}`;
}

/**
 * What is given focus first: the open tab, with the groups VoiceOver
 * enters, "Project Fern" always among them; in bad-cupertino-tab-bar, whose
 * tabs take no focus, the panel's button, the last thing in the panel
 * before them. Between a TabBar's tab and "Project Fern" are the tab list
 * and its scroll view's group, neither with a name, and between that button
 * and "Overview" the panel's scroll view's group. Whether focus reads such
 * a group is not known, so each may be read or not: F17's good-cupertino has
 * the same nesting, and its recording leaves the unnamed radio group out
 * ("Day button Calendar view group").
 */
export function startForms(slug) {
  if (slug === CUPERTINO) return ['Follow Fern button Overview group', 'Follow Fern button group Overview group'];
  const tab = tabForm(slug, 0, true);
  if (!TAB_BARS.includes(slug)) return [`${tab} Project Fern group`];
  return ['tab group ', 'tab group group ', '', 'group '].map((unnamed) => `${tab} ${unnamed}Project Fern group`);
}

/** The move back from the first tab: the named group round the tabs. The tab list has no name (FL-851) and is no stop. */
export const backForms = () => ['Project Fern group'];

/** How many moves the tabs row makes: one to each tab, and in bad-cupertino-tab-bar one out of the panel first. */
export const tabMoves = (slug) => tabs(slug).length + (slug === CUPERTINO ? 1 : 0);

/** What move `k` of the tabs row reads: the next tab, the first one open; in bad-cupertino-tab-bar first the end of the panel, a named group. */
export function moveForms(slug, k) {
  const i = slug === CUPERTINO ? k - 1 : k;
  return [i < 0 ? 'end of Overview group' : tabForm(slug, i, i === 0)];
}

/**
 * What may be said when the last tab is opened with VoiceOver's cursor on
 * it: "selected" for aria-selected, or nothing, since whether VoiceOver
 * says a change of tab is not known; in bad-no-selected-state nothing.
 * bad-cupertino-tab-bar's change is not judged.
 */
export const changeForms = (slug) => (TAB_BARS.includes(slug) ? ['selected', tabForm(slug, tabs(slug).length - 1, true)] : []);

/** The move back after the change, which shows its capture was live: the tab before the last, not open; none in bad-cupertino-tab-bar, where it is not judged. */
export const liveForms = (slug) => (slug === CUPERTINO ? [] : [tabForm(slug, tabs(slug).length - 2, false)]);

/**
 * The parts the moves forward after the change must read, in order: the
 * last tab, now open; the end of the group round the tabs; the panel, by
 * its tab's name; its heading; its first text. In bad-panel-merged (its
 * defect) the heading and the texts are the panel's own name, and there is
 * no heading.
 */
export function panelParts(slug) {
  const { name, heading, first, second } = last(slug);
  const tab = tabForm(slug, tabs(slug).length - 1, true);
  const out = 'end of Project Fern group';
  if (slug === 'bad-panel-merged') return [tab, out, `${heading} ${first} ${second} tab panel`];
  return [tab, out, `${name} tab panel`, `heading level 3 ${heading}`, first];
}

/** How many of the parts have been read once the panel itself has. */
const PANEL_READ = 3;

/** A stop the panel's moves may also make, which never stands in for a part: the unnamed group of its scroll view. */
export const PANEL_EXTRA = 'group';

/** The most moves the panel row makes. */
export const PANEL_MOVES = 7;

/**
 * VoiceOver's own hints, which it reads after a pause on an element. Each
 * is matched as a whole sentence, so that only the hint is removed from a
 * phrase. Copied from C16, but for three things F18's recording heard in
 * the help for a radio button and a tab may have too: "selected" before the
 * role, the place after it (", 3 of 5"), and the sentence on the more
 * content menu; and for "tab panel" and "tab group", which no recording
 * holds: the help names the role in every like case.
 */
const HINT_SENTENCES = [
  /You are currently (?:on|in) (?:a|an) (?:selected )?(?:heading level \d|(?:radio|pop up|menu|toggle|disclosure triangle|tab) button|(?:secure )?text field|search (?:field|text field)|check ?box|combo box|list box|menu (?:item|bar)|tab (?:group|panel)|web (?:area|content)|alert dialog|selectable text|[a-z]+)(?:, \d+ of \d+)?(?:, inside of (?:a |an )?(?:web content|web area|dialog|alert dialog|tab (?:group|panel)|group|[a-z]+))?\.?/g,
  /\bTo [^.,]+, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?\.?/g,
  /\bPress Control-Option-Command-Slash to bring up the more content menu\.?/g,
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

/** Whether `phrase` is VoiceOver's own hint and nothing else. */
export const isHint = (phrase) => tidy(phrase) !== '' && !isNotification(phrase) && speech(phrase) === '';

/**
 * What was heard of one action: `phrases`, in its capture; `late`, after
 * the capture ended and before the next action. A list of phrases alone is
 * taken as heard in the capture.
 */
const of = (heard) => (Array.isArray(heard) ? { phrases: heard, late: [] } : heard);

/** What was heard in the capture alone, as it ended. */
const endedOf = (heard) => ({ phrases: of(heard).phrases, late: [] });

/**
 * `judge(heards)`, except that nothing said after a capture ended weakens a
 * wrong verdict: the captures are judged as they ended first, and a wrong
 * verdict on them stands, whatever came later, a notification included.
 */
function endedFirst(heards, judge) {
  if (heards.some((h) => of(h).late.length > 0)) {
    const ended = judge(heards.map(endedOf));
    if (isWrong(ended)) return ended;
  }
  return judge(heards);
}

const whole = (raw) => speech(raw).replace(/\.$/, '').replace(/,/g, '');

/** Whether `raw` is, whole, one of `forms` (commas ignored, as VoiceOver's pauses). */
export const isOneOf = (raw, forms) => forms.map((f) => f.replace(/\.$/, '').replace(/,/g, '')).includes(whole(raw));

/** The verdict when a notification spoiled `heard`, or null. One read alone after the capture spoils nothing. */
function spoiled(heard) {
  const { phrases, late } = of(heard);
  const mixed = mixedNotification(phrases, late);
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
 * What is already final in `heard`, however the capture goes on: wrong for
 * a phrase read clean (no notification in it), late speech included, that
 * is none of `forms`, so for a state or a role the page does not have; else
 * the notification's verdict if one spoiled the capture; else null. More
 * phrases never turn a wrong verdict into another.
 */
function faults(heard, forms, what) {
  const { phrases, late } = of(heard);
  for (const p of cleanOf([...phrases, ...late])) {
    if (speech(p) === '' || isOneOf(p, forms)) continue;
    return forms.length === 0 ? wrong(`${what} was announced: "${speech(p)}"`) : wrong(`${what}: "${speech(p)}" is none of ${formsOf(forms)}`);
  }
  return spoiled(heard);
}

/**
 * Judges one capture against `forms`; with `open` it is still running, and
 * missing speech is not judged. One that heard only VoiceOver's hint is
 * incomplete, since the reader missed the words before it (F11, F18); one
 * that heard nothing at all is wrong, whatever is said later.
 */
export const judgeAgainst = (heard, forms, what, o) => endedFirst([heard], ([h]) => judgeOne(h, forms, what, o));

function judgeOne(heard, forms, what, { open = false } = {}) {
  const { phrases } = of(heard);
  const f = faults(heard, forms, what);
  if (f) return f;
  if (open) return incomplete(`${what}: the capture did not end: ${shownOf(heard)}`);
  if (phrases.length === 0) return wrong(`${what}: nothing was said`);
  if (heardOf(phrases).length === 0) return incomplete(`${what}: only VoiceOver's hint was heard, record again`);
  return { verdict: 'right', reason: `${what}: ${heardOf(phrases).map((p) => `"${p}"`).join(', ')}` };
}

export const judgeStart = (slug, heard, o) => judgeAgainst(heard, startForms(slug), 'the first stop', o);
export const judgeBack = (slug, heard, o) => judgeAgainst(heard, backForms(slug), 'the move back', o);

/** Judges the moves to the tabs, one capture each, in order. With `open`, the last is still running. */
export function judgeTabs(slug, moves, { open = false } = {}) {
  const n = tabMoves(slug);
  const judged = moves.map((move, k) => (k >= n ? wrong(`move ${k + 1}: more moves than measured`)
    : judgeAgainst(move, moveForms(slug, k), `move ${k + 1}`, { open: open && k === moves.length - 1 })));
  const bad = judged.find(isWrong) ?? judged.find((j) => j.notification) ?? judged.find((j) => j.verdict !== 'right');
  if (bad) return bad;
  if (moves.length < n) return incomplete(`${moves.length} moves`);
  return { verdict: 'right', reason: 'each move read the next tab' };
}

/** Whether the panel's moves have read every part. */
export const panelDone = (slug, moves) => partsRead(slug, moves).read === panelParts(slug).length;

/** Whether a move heard a hint and none of the page's words. */
const hintOnly = (move) => of(move).phrases.length > 0 && heardOf(of(move).phrases).length === 0;

/** Whether a move may have missed what it read: a notification spoiled it, or it heard only a hint. */
const missed = (move) => spoiled(move) !== null || hintOnly(move);

/**
 * How many of the panel's parts `moves` read, in order, and the first phrase
 * that is neither the next part nor PANEL_EXTRA inside the panel. A part may
 * be passed over only after a move that may have missed it, because a
 * notification spoiled it or it heard only a hint; the row is then never
 * right (judgePanel). The words of a part said again in the same move, or
 * after it, are still that part; late speech never counts as a part read.
 */
function partsRead(slug, moves) {
  const parts = panelParts(slug);
  let read = 0;
  let lost = false;
  for (const move of moves) {
    const { phrases, late } = of(move);
    let here = null;
    const extra = (p) => (read >= PANEL_READ || lost) && isOneOf(p, [PANEL_EXTRA]);
    for (const p of cleanOf(phrases)) {
      if (speech(p) === '') continue;
      const at = parts.findIndex((part, i) => (lost ? i >= read : i === read) && isOneOf(p, [part]));
      if (at >= 0) { read = at + 1; here = parts[at]; lost = false; }
      else if (!extra(p) && !(here && isOneOf(p, [here]))) return { read, fault: speech(p), next: parts[read] };
    }
    if (missed(move)) lost = true;
    for (const p of cleanOf(late)) {
      if (speech(p) === '' || extra(p) || (here && isOneOf(p, [here]))) continue;
      if (!(lost && isOneOf(p, parts.slice(read)))) return { read, fault: speech(p), next: parts[read] };
    }
  }
  return { read, fault: null, next: parts[read] };
}

/** Judges the moves from the last tab, now open, into its panel. With `open`, the last is still running. */
export const judgePanel = (slug, moves, o) => endedFirst(moves, (all) => judgeParts(slug, all, o));

function judgeParts(slug, moves, { open = false } = {}) {
  const { read, fault, next } = partsRead(slug, moves);
  if (fault !== null) return wrong(`the panel: "${fault}" is not ${next === undefined ? 'part of it' : `"${next}"`}`);
  const silent = moves.findIndex((m, k) => !(open && k === moves.length - 1) && of(m).phrases.length === 0);
  if (silent >= 0) return wrong(`the panel: move ${silent + 1} read nothing`);
  const s = moves.map((m) => spoiled(m)).find((j) => j !== null);
  if (s) return s;
  const hinted = moves.findIndex(hintOnly);
  if (hinted >= 0) return incomplete(`the panel: move ${hinted + 1} heard only VoiceOver's hint, record again`);
  if (read === panelParts(slug).length) return { verdict: 'right', reason: 'the moves read the open tab, then the panel and its parts in order' };
  if (open || moves.length < PANEL_MOVES) return incomplete(`the panel: ${read} of ${panelParts(slug).length} parts so far`);
  return wrong(`the panel: "${next}" was not read in ${PANEL_MOVES} moves`);
}

/** Judges the move back after the change. In bad-cupertino-tab-bar any page speech will do: which is recorded, not judged. */
export const judgeLive = (slug, heard, { open = false } = {}) => {
  const what = 'the move after the change';
  const said = heardOf(of(heard).phrases);
  const f = slug === CUPERTINO ? spoiled(heard) : faults(heard, liveForms(slug), what);
  if (f) return f;
  if (open || said.length === 0) return incomplete(`${what} read no page speech: the capture may not have been live, record again`);
  return { verdict: 'right', reason: `${what}: ${shownOf(said)}` };
};

/** Whether a phrase said again after `baseline`, the last read before the action, would be heard: it is VoiceOver's own hint, or an empty read ('', not null: no read). */
const tellsRepeats = (baseline) => baseline === '' || isHint(baseline);

/** What is wrong with the line "Showing:" read after the change, or null: a tab that VoiceOver was not on was opened, or a change was announced that did not happen. */
function lineFault(slug, heard, showing) {
  if (!showing || showing === `Showing: ${last(slug).name}`) return null;
  if (showing !== 'Showing: Overview') return wrong(`the change: "${showing}", not ${last(slug).name}`);
  const { phrases, late } = of(heard);
  const said = cleanOf([...phrases, ...late]).find((p) => isOneOf(p, changeForms(slug)));
  return said === undefined ? null : wrong(`the change: "${speech(said)}" was said, and nothing opened: "${showing}"`);
}

/**
 * Judges the change: what VoiceOver said when the last tab was opened with
 * its cursor on it, given the line "Showing:" read afterwards (null before,
 * '' if it could not be read), the judgement of the move after it (`live`,
 * null before), which shows the capture was working, and `baseline`, the
 * last read before VO-Space, the hint waited for if it was not empty (null:
 * none). What was observed wrong comes first and is final: speech that is
 * none of the forms, a line that names another section, "selected" with
 * nothing opened. Nothing said and nothing opened is incomplete:
 * VoiceOver's press may not have reached the page, and the tree tests prove
 * the tab opens. Silence counts only after VoiceOver's own hint or an empty
 * read: after any other phrase the same words said again would read as
 * nothing new. In bad-cupertino-tab-bar what is said is recorded, not
 * judged. What is said after the two captures ended is the walk's to add
 * (endedFirst there).
 */
export function judgeChange(slug, heard, showing, live, { baseline = null } = {}) {
  const forms = changeForms(slug);
  const recorded = slug === CUPERTINO;
  const f = recorded ? spoiled(heard) : faults(heard, forms, 'the change');
  if (f && isWrong(f)) return f;
  const line = lineFault(slug, heard, showing);
  if (line) return line;
  if (live && isWrong(live)) return live;
  if (f) return f;
  if (live?.notification) return live;
  if (!showing) return incomplete('the change: the line "Showing:" was not read');
  if (showing !== `Showing: ${last(slug).name}`) return incomplete(`the tab was not opened: "${showing}", record again`);
  if (live === null) return incomplete(`${showing}; the capture after the change did not end`);
  if (live.verdict !== 'right') return incomplete(live.reason);
  const { phrases, late } = of(heard);
  const said = heardOf([...phrases, ...late]);
  if (recorded) return { verdict: 'right', reason: `the change, recorded, not judged: ${said.length > 0 ? said.map((p) => `"${p}"`).join(', ') : 'nothing new was read'}; ${live.reason}` };
  if (said.length > 0) return { verdict: 'right', reason: `the change: ${said.map((p) => `"${p}"`).join(', ')}` };
  if (!tellsRepeats(baseline)) return incomplete('the change: neither VoiceOver\'s hint nor an empty read came before it, so a repeat could not be told from silence, record again');
  return { verdict: 'right', reason: 'nothing was said for the change, and the move after it was heard' };
}

/** What is held for an attempt that stops: a wrong or spoiled verdict as it is, anything else incomplete. */
const heldOf = (judged) => (judged.verdict === 'wrong' ? judged : incomplete(`the walk did not end: ${judged.reason}`));

/** A phrase as read from VoiceOver, its runs of white space as one. */
const tidy = (phrase) => (phrase ?? '').replace(/\s+/g, ' ').trim();

/**
 * Reads the last phrase with `readPhrase()`, which `onBefore` is told of
 * before anything else is awaited; then calls `action` and, without
 * awaiting it first, reads the phrase and awaits `wait()` in turn until `ms`
 * have passed (by `now`) since the action ended. Returns the phrases said
 * since the action was called, and `end`, the last read: a phrase counts
 * when it differs from the read before it, so that only an unchanged phrase
 * is left out; speech that moves on and comes back is kept (Codex, F11
 * round 2), and so are the same words after an empty read.
 * `onPhrase(phrases)` is called on every new phrase, synchronously, before
 * the next wait or read, so that the walk's hold sees it even if the polling
 * then throws. If the action fails, the phrase is read once more, and the
 * failure thrown; if a read or a wait fails, the action ends first.
 */
export async function capture({ readPhrase, wait, action, ms, onBefore = () => {}, onPhrase = () => {}, now = Date.now }) {
  let end = tidy(await readPhrase());
  onBefore(end);
  const phrases = [];
  const listen = async () => {
    const phrase = tidy(await readPhrase());
    if (phrase !== '' && phrase !== end) {
      phrases.push(phrase);
      onPhrase([...phrases]);
    }
    end = phrase;
  };
  let until = Infinity;
  let failed = false;
  const acting = (async () => action())().then(() => { until = now() + ms; }, (error) => {
    failed = true;
    until = now();
    throw error;
  });
  // Awaited below; until then its failure is not an unhandled one.
  acting.catch(() => {});
  try {
    while (now() < until) {
      await listen();
      await wait();
    }
    if (failed) await listen();
  } finally {
    await acting;
  }
  return { phrases, end };
}

/** How long the walk waits for VoiceOver's hint on the last tab before it opens it. */
export const HINT_MS = 10000;

/**
 * The walk of one example: the first tab given focus (start), then quiet;
 * one VO-Left (back); VO-Right to each tab in turn (tabs), and a wait, of
 * HINT_MS at most, for VoiceOver's hint on the last; VO-Space on it, the
 * line "Showing:" read, and one VO-Left, judged, to show the change's
 * capture was live (change); VO-Right from there: the last tab again, now
 * open, then its panel and its parts (panel); one more read. In
 * bad-cupertino-tab-bar the panel's button, which is just before the tabs,
 * is given focus, and there is no back or panel row.
 *
 * Every observation is judged and held before the next await: each capture
 * on every new phrase and again when it ends; the line as soon as it is
 * read; and each phrase read between two captures, `quiet(onPhrase)`'s
 * included, with the row before. A row is printed, in place of what is
 * held, once the read before the next action has been judged with it.
 * Returns the judgements by row.
 */
export async function walk({
  browser, slug, log, readPhrase, wait, now = Date.now, quiet, focusFirst, previous, next, act, readShowing,
}) {
  const judged = {};
  // The last read, and the last phrase that was not empty; and the row
  // whose capture ended last: `onLate` takes what is said since, `settle`
  // prints it.
  let end = '';
  let said = '';
  let onLate = () => {};
  let settle = () => {};
  const hear = (raw) => {
    const phrase = tidy(raw);
    if (phrase !== '' && phrase !== end) onLate(phrase);
    if (phrase !== '') said = phrase;
    end = phrase;
  };
  const cap = async (action, ms, onPhrase, onBefore = () => {}) => {
    const got = await capture({
      readPhrase, wait, action, ms, onPhrase, now,
      onBefore: (phrase) => {
        hear(phrase);
        settle();
        onLate = () => {};
        settle = () => {};
        onBefore();
      },
    });
    end = got.end;
    said = got.phrases.at(-1) ?? said;
    return { phrases: got.phrases, late: [] };
  };

  const single = async (key, action, ms, judge) => {
    const hold = (heard, open) => log.hold(key, record(browser, `${slug}-${key}`, heard, heldOf(judge(slug, heard, { open }))));
    const heard = await cap(action, ms, (phrases) => hold(phrases, true));
    hold(heard, false);
    onLate = (phrase) => {
      heard.late.push(phrase);
      hold(heard, false);
    };
    settle = () => {
      judged[key] = judge(slug, heard);
      log.print(record(browser, `${slug}-${key}`, heard, judged[key]), key);
    };
  };
  const many = async (key, judge, enough) => {
    const moves = [];
    const hold = (all, open) => log.hold(key, movesRecord(browser, `${slug}-${key}`, all, heldOf(judge(slug, all, { open }))));
    while (!enough(moves)) {
      const move = await cap(next, 2000, (phrases) => hold([...moves, phrases], true));
      moves.push(move);
      hold(moves, false);
      onLate = (phrase) => {
        move.late.push(phrase);
        hold(moves, false);
      };
    }
    settle = () => {
      judged[key] = judge(slug, moves);
      log.print(movesRecord(browser, `${slug}-${key}`, moves, judged[key]), key);
    };
  };

  await single('start', focusFirst, 3000, judgeStart);
  await quiet(hear);
  if (rows(slug).includes('back')) await single('back', previous, 2000, judgeBack);
  await many('tabs', judgeTabs, (moves) => moves.length === tabMoves(slug));
  for (const until = now() + HINT_MS; !isHint(said) && now() < until;) {
    hear(await readPhrase());
    if (!isHint(said)) await wait();
  }

  let baseline = null;
  let change = { phrases: [], late: [] };
  let showing = null;
  let after = null;
  let open = true;
  // Both captures as they ended first: nothing said later weakens a wrong.
  const judgeNow = () => endedFirst([change, ...(after ? [after] : [])],
    ([c, a]) => judgeChange(slug, c, showing, a ? judgeLive(slug, a, { open }) : null, { baseline }));
  const changeRecord = (j) => record(browser, `${slug}-change`, change, j,
    `; then ${showing === null ? '(not read)' : showing || '(the line was empty)'}${after ? `; a move after: ${shownOf(after)}` : ''}`);
  const holdChange = () => log.hold('change', changeRecord(heldOf(judgeNow())));
  change = await cap(act, 3000, (phrases) => {
    change = { phrases, late: [] };
    holdChange();
  }, () => { baseline = end === '' ? '' : said; });
  holdChange();
  onLate = (phrase) => {
    change.late.push(phrase);
    holdChange();
  };
  showing = tidy(await readShowing());
  holdChange();
  after = await cap(previous, 2000, (phrases) => {
    after = { phrases, late: [] };
    holdChange();
  });
  open = false;
  holdChange();
  onLate = (phrase) => {
    after.late.push(phrase);
    holdChange();
  };
  settle = () => {
    judged.change = judgeNow();
    log.print(changeRecord(judged.change), 'change');
  };

  if (rows(slug).includes('panel')) {
    // A move that missed something ends the row: it can no longer be right,
    // and the moves after it may go on past the parts.
    await many('panel', judgePanel, (moves) => moves.length === PANEL_MOVES || panelDone(slug, moves) || moves.some((m) => missed(m))
      || isWrong(judgePanel(slug, moves)));
  }
  hear(await readPhrase());
  settle();
  log.done();
  return judged;
}

export const STATUSES = ['right', 'wrong', 'incomplete', 'incomplete-notification'];

export function status(judged) {
  const s = judged.notification ? 'incomplete-notification' : judged.verdict;
  if (!STATUSES.includes(s)) throw new Error(`not a verdict: ${s}`);
  return s;
}

/** How what was heard of one action is shown; a phrase said after its capture ended says so. */
const shownOf = (heard) => {
  const { phrases, late } = of(heard);
  return [...phrases, ...late.map((p) => `later: ${p}`)].join(' / ') || '(nothing new)';
};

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

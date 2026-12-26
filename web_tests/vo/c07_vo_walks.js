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
// listener.js hears VoiceOver from the first action to the end of the walk,
// whatever the walk awaits. What is heard from a row's action to its closing
// read is its capture. What is heard after that, until the next action, is
// late: it is judged and held with that row, can make it worse, and never
// supplies what it missed.
//
// A change that says nothing (which bad-no-selected-state's must) cannot be
// told from the tab's words said again while those words are the last
// phrase. So the walk waits for VoiceOver's hint on the tab before VO-Space:
// after the hint, or after an empty read, the tab's words are a new phrase.
// After any other phrase such a row is incomplete.
//
// The forms are what docs/evidence/C07/voiceover-web.md heard (2026-12-25,
// Chromium), and nothing else. In bad-cupertino-tab-bar the opened tab is a
// new element: VoiceOver said "no action available button" at the press, and
// one move back read the page's title, not the tab before (FL-854).
//
// The helpers for macOS notifications are copied from F17's
// f17_vo_walks.js; the walk is built as I07's.

import { withListener } from './listener.js';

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
  return `${name}${on ? ' selected' : ''} tab, ${i + 1} of ${tabs(slug).length}`;
}

/**
 * What is given focus first: the open tab, with the named group round the
 * tabs; in bad-cupertino-tab-bar, whose tabs take no focus, the panel's
 * button, the last thing in the panel before them, with the panel's group.
 * Nothing is said of the tab list or of a scroll view, which have no name.
 */
export const startForms = (slug) => [slug === CUPERTINO ? 'Follow Fern button Overview group' : `${tabForm(slug, 0, true)} Project Fern group`];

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
 * What is said when the last tab is opened with VoiceOver's cursor on it:
 * in a TabBar "selected", without the tab's name or the panel's; in
 * bad-no-selected-state nothing.
 */
export function changeForms(slug) {
  if (slug === CUPERTINO) return ['no action available button'];
  return TAB_BARS.includes(slug) ? ['selected'] : [];
}

/**
 * The move back after the change, which shows its capture was live: the tab
 * before the last, not open; in bad-cupertino-tab-bar, where VoiceOver's
 * cursor is no longer on the bar, the page's title.
 */
export const liveForms = (slug) => [slug === CUPERTINO ? 'heading level 1 CupertinoTabBar and the keyboard' : tabForm(slug, tabs(slug).length - 2, false)];

/**
 * What the moves forward after the change must read, one each, in order: the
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

/**
 * VoiceOver's own hints, which it reads after a pause on an element, each a
 * whole sentence whatever role it names, so that none is cut in two: where
 * the cursor is, with a place (", 3 of 5") and what it is inside of; how to
 * act, with a second key command on a list
 * (docs/evidence/probes/s08/voiceover-web-round4-fail.log.txt); and the more
 * content menu.
 */
const HINT_SENTENCES = [
  /You are currently (?:on|in) an? ([^.,]+(?:, group)?)(?:, \d+ of \d+)?(?:, inside of (?:an? )?([^.,]+))?\.?/g,
  /\bTo [^.,]*?(?:(?:this|the) ([^.,]+))?, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?(?: or Control-Option(?:-[A-Za-z]+)+(?: Arrow)?)?\.?/g,
  /\bPress Control-Option-Command-Slash to bring up the more content menu\.?/g,
];

/**
 * The roles a hint may name in `slug`: those of the walk's stops, as the
 * recording has them. The last two of bad-cupertino-tab-bar are the page's
 * title, where the walk's last move goes, and its texts, near which
 * VoiceOver's cursor then is (F05's recording has the first hint, F18's
 * the second).
 */
export function hintRoles(slug) {
  if (slug === CUPERTINO) return ['button', 'group', 'heading level 1', 'selectable text'];
  const tab = TAB_BARS.includes(slug) ? ['tab', 'selected tab'] : ['button'];
  return [...tab, 'group', 'tab panel', ...(slug === 'bad-panel-merged' ? [] : ['heading level 3', 'selectable text'])];
}

/** The first hint in `phrase` that names something no stop of `slug` is, or null. */
export function hintFault(slug, phrase) {
  const roles = hintRoles(slug);
  const [where, how] = HINT_SENTENCES;
  for (const [sentence, role, inside] of phrase.matchAll(where)) {
    if (!roles.includes(role) || !['web content', undefined].includes(inside)) return sentence;
  }
  for (const [sentence, what] of phrase.matchAll(how)) {
    // "To select this option" is said of a tab.
    if (!['web area', undefined, ...roles, ...(roles.includes('tab') ? ['option'] : [])].includes(what)) return sentence;
  }
  return null;
}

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
 * its closing read and before the next action. A list of phrases alone is
 * taken as heard in the capture.
 */
const of = (heard) => (Array.isArray(heard) ? { phrases: heard, late: [] } : heard);

const heardNothing = () => ({ phrases: [], late: [] });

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
 * is none of `forms`, so for a state or a role the page does not have, or
 * that holds a hint naming such a role; else the notification's verdict if
 * one spoiled the capture; else null. More phrases never turn a wrong
 * verdict into another. With `first`, the walk's first row, a hint heard
 * before any page speech may be of where VoiceOver was before the walk, and
 * is not judged.
 */
function faults(slug, heard, forms, what, { first = false } = {}) {
  const { phrases, late } = of(heard);
  let ours = !first;
  for (const p of cleanOf([...phrases, ...late])) {
    ours ||= speech(p) !== '';
    if (speech(p) !== '' && !isOneOf(p, forms)) {
      return forms.length === 0 ? wrong(`${what} was announced: "${speech(p)}"`) : wrong(`${what}: "${speech(p)}" is none of ${formsOf(forms)}`);
    }
    const hint = ours && !isNotification(p) ? hintFault(slug, p) : null;
    if (hint) return wrong(`${what}: "${hint}" names what is not here`);
  }
  return spoiled(heard);
}

/**
 * Judges one capture against `forms`; with `open` it is still running, and
 * missing speech is not judged. One that heard only VoiceOver's hint is
 * incomplete, since the reader missed the words before it (F11, F18); one
 * that heard nothing at all is wrong, whatever is said later.
 */
const judgeAgainst = (slug, heard, forms, what, o) => endedFirst([heard], ([h]) => judgeOne(slug, h, forms, what, o));

function judgeOne(slug, heard, forms, what, { open = false, first = false } = {}) {
  const f = faults(slug, heard, forms, what, { first });
  if (f) return f;
  if (open) return incomplete(`${what}: the capture did not end: ${shownOf(heard)}`);
  return missing(heard, what) ?? { verdict: 'right', reason: `${what}: ${heardOf(of(heard).phrases).map((p) => `"${p}"`).join(', ')}` };
}

/** The verdict on a capture that has ended without page speech, or null. */
function missing(heard, what) {
  const { phrases } = of(heard);
  if (phrases.length === 0) return wrong(`${what}: nothing was said`);
  return heardOf(phrases).length === 0 ? incomplete(`${what}: only VoiceOver's hint was heard, record again`) : null;
}

export const judgeStart = (slug, heard, o) => judgeAgainst(slug, heard, startForms(slug), 'the first stop', { ...o, first: true });
export const judgeBack = (slug, heard, o) => judgeAgainst(slug, heard, backForms(slug), 'the move back', o);

/** Judges moves, one capture each, in order, against `forms`, one list each. With `open`, the last is still running. */
function judgeMoves(slug, moves, forms, reason, { open = false } = {}) {
  const judged = moves.map((move, k) => (k >= forms.length ? wrong(`move ${k + 1}: more moves than measured`)
    : judgeAgainst(slug, move, forms[k], `move ${k + 1}`, { open: open && k === moves.length - 1 })));
  const bad = judged.find(isWrong) ?? judged.find((j) => j.notification) ?? judged.find((j) => j.verdict !== 'right');
  if (bad) return bad;
  if (moves.length < forms.length) return incomplete(`${moves.length} moves`);
  return { verdict: 'right', reason };
}

/** Judges the moves to the tabs. */
export const judgeTabs = (slug, moves, o) => judgeMoves(slug, moves, Array.from({ length: tabMoves(slug) }, (_, k) => moveForms(slug, k)),
  'each move read the next tab', o);

/** Judges the moves from the last tab, now open, into its panel. */
export const judgePanel = (slug, moves, o) => judgeMoves(slug, moves, panelParts(slug).map((part) => [part]),
  'the moves read the open tab, then the panel and its parts in order', o);

/**
 * Whether the panel's row has ended: every part is read, or a move was not
 * right. The row can then no longer be right, and where the moves after a
 * missed one would go is not known.
 */
export const panelEnded = (slug, moves) => moves.length === panelParts(slug).length
  || moves.some((move, k) => judgeAgainst(slug, move, [panelParts(slug)[k]], '').verdict !== 'right');

/** Judges the move back after the change. */
export const judgeLive = (slug, heard, { open = false } = {}) => {
  const what = 'the move after the change';
  const said = heardOf(of(heard).phrases);
  const f = faults(slug, heard, liveForms(slug), what);
  if (f) return f;
  if (open || said.length === 0) return incomplete(`${what} read no page speech: the capture may not have been live, record again`);
  return { verdict: 'right', reason: `${what}: ${shownOf(said)}` };
};

/** Whether a phrase said again after `baseline`, the last read before the action, would be heard: it is VoiceOver's own hint, or an empty read ('', not null: no read). */
const tellsRepeats = (baseline) => baseline === '' || isHint(baseline);

/** What is wrong with the line "Showing:" read after the change, or null: a tab that VoiceOver was not on was opened, or "selected" was said and nothing opened. */
function lineFault(slug, heard, showing) {
  if (!showing || showing === `Showing: ${last(slug).name}`) return null;
  if (showing !== 'Showing: Overview') return wrong(`the change: "${showing}", not ${last(slug).name}`);
  if (!TAB_BARS.includes(slug)) return null;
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
 * the tab opens. Where something is said, silence is wrong once the tab has
 * opened and the move after it was heard, and a hint alone is incomplete, as
 * in any row. Where nothing is, silence counts only after VoiceOver's own
 * hint or an empty read: after any other phrase the same words said again
 * would read as nothing new. What is said after the two captures ended is
 * the walk's to add (endedFirst there).
 */
export function judgeChange(slug, heard, showing, live, { baseline = null } = {}) {
  const forms = changeForms(slug);
  const f = faults(slug, heard, forms, 'the change');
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
  if (forms.length > 0) {
    return missing(heard, 'the change') ?? { verdict: 'right', reason: `the change: ${heardOf(of(heard).phrases).map((p) => `"${p}"`).join(', ')}` };
  }
  if (!tellsRepeats(baseline)) return incomplete('the change: neither VoiceOver\'s hint nor an empty read came before it, so a repeat could not be told from silence, record again');
  return { verdict: 'right', reason: 'nothing was said for the change, and the move after it was heard' };
}

/** What is held for an attempt that stops: a wrong or spoiled verdict as it is, anything else incomplete. */
const heldOf = (judged) => (judged.verdict === 'wrong' ? judged : incomplete(`the walk did not end: ${judged.reason}`));

/** A phrase as read from VoiceOver, its runs of white space as one. */
const tidy = (phrase) => (phrase ?? '').replace(/\s+/g, ' ').trim();

/** How long the walk waits for VoiceOver's hint on the last tab before it opens it. */
export const HINT_MS = 10000;

/**
 * The walk of one example: the first tab given focus (start), then quiet;
 * one VO-Left (back); VO-Right to each tab in turn (tabs), and a wait, of
 * HINT_MS at most, for VoiceOver's hint on the last; VO-Space on it, the
 * line "Showing:" read, and one VO-Left, judged, to show the change's
 * capture was live (change); VO-Right from there: the last tab again, now
 * open, then its panel and its parts (panel). In bad-cupertino-tab-bar the
 * panel's button, which is just before the tabs, is given focus, and there
 * is no back or panel row. `readPhrase`, `wait` and `now` are listener.js's.
 *
 * Every observation is judged and held at once: each phrase, late or not,
 * as it is heard; each row again when it has closed; the line as soon as it
 * is read. A row is printed, in place of what is held, when nothing more can
 * be heard of it: as the next row begins, before its command, or once the
 * listener has stopped. A row cut off by a failure is never judged as if it
 * had closed. Returns the judgements by row.
 */
export async function walk({
  browser, slug, log, readPhrase, wait, now = Date.now, focusFirst, previous, next, act, readShowing,
}) {
  const judged = {};
  // The last read, and the last phrase that was not empty.
  let end = '';
  let said = '';
  const readAndKeep = async () => {
    end = tidy(await readPhrase());
    if (end !== '') said = end;
    return end;
  };
  // Prints the row before.
  let settle = () => {};
  /** One row of the listener's: what is heard goes into `heard`, and `hold` is called on each phrase. */
  const listen = (ear, { heard, hold, action, ms }) => ear.row((phrase, late) => {
    (late ? heard.late : heard.phrases).push(phrase);
    hold();
  }, () => {
    settle();
    settle = () => {};
    return action();
  }, ms);

  const single = async (ear, key, action, ms, judge) => {
    const heard = heardNothing();
    let open = true;
    const hold = () => log.hold(key, record(browser, `${slug}-${key}`, heard, heldOf(judge(slug, heard, { open }))));
    await listen(ear, { heard, hold, action, ms });
    open = false;
    hold();
    settle = () => {
      judged[key] = judge(slug, heard);
      log.print(record(browser, `${slug}-${key}`, heard, judged[key]), key);
    };
  };
  const many = async (ear, key, judge, enough) => {
    const moves = [];
    let open = false;
    const hold = () => log.hold(key, movesRecord(browser, `${slug}-${key}`, moves, heldOf(judge(slug, moves, { open }))));
    while (!enough(moves)) {
      const heard = heardNothing();
      const action = () => {
        moves.push(heard);
        open = true;
        return next();
      };
      await listen(ear, { heard, hold, action, ms: 2000 });
      open = false;
      hold();
    }
    settle = () => {
      judged[key] = judge(slug, moves);
      log.print(movesRecord(browser, `${slug}-${key}`, moves, judged[key]), key);
    };
  };

  const change = async (ear) => {
    const heard = heardNothing();
    const back = heardNothing();
    let baseline = null;
    let showing = null;
    let after = null;
    let open = true;
    // Both captures as they ended first: nothing said later weakens a wrong.
    const judgeNow = () => endedFirst([heard, ...(after ? [after] : [])],
      ([c, a]) => judgeChange(slug, c, showing, a ? judgeLive(slug, a, { open }) : null, { baseline }));
    const changeRecord = (j) => record(browser, `${slug}-change`, heard, j,
      `; then ${showing === null ? '(not read)' : showing || '(the line was empty)'}${after ? `; a move after: ${shownOf(after)}` : ''}`);
    const hold = () => log.hold('change', changeRecord(heldOf(judgeNow())));
    await listen(ear, {
      heard, hold, ms: 3000,
      action: () => {
        baseline = end === '' ? '' : said;
        return act();
      },
    });
    hold();
    showing = tidy(await readShowing());
    hold();
    await listen(ear, {
      heard: back, hold, ms: 2000,
      action: () => {
        after = back;
        return previous();
      },
    });
    open = false;
    hold();
    settle = () => {
      judged.change = judgeNow();
      log.print(changeRecord(judged.change), 'change');
    };
  };

  await withListener({ readPhrase: readAndKeep, wait, now }, async (ear) => {
    await single(ear, 'start', focusFirst, 3000, judgeStart);
    await ear.quiet(2000, 10000);
    if (rows(slug).includes('back')) await single(ear, 'back', previous, 2000, judgeBack);
    await many(ear, 'tabs', judgeTabs, (moves) => moves.length === tabMoves(slug));
    for (const until = now() + HINT_MS; !isHint(said) && now() < until;) await wait();
    await change(ear);
    if (rows(slug).includes('panel')) {
      await many(ear, 'panel', judgePanel, (moves) => panelEnded(slug, moves));
    }
  });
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

// The walk of web_tests/vo/i15_navigation_structure_vo.spec.js and how it
// judges what VoiceOver says in each example's app: every stop of the Home
// screen; Orders given DOM focus, which VoiceOver's cursor follows; Orders
// opened with VoiceOver's own activation; the stop after it; and back to it.
// Kept apart from the spec, with no VoiceOver and no browser: every call the walk
// awaits is passed in, so that tool/test_voiceover_web_i15.py can run it on
// made-up phrases and make each call fail in turn.
//
// EXPECTED was written before the first recording, from phrases VoiceOver
// said of the same roles in committed recordings (V06's tabs, S06's heading
// and button), with several forms where there was none, and then cut to what
// the first two recordings heard, one form for each row
// (docs/evidence/probes/i15/web-voiceover-first-recording.md, which failed on
// two forms not listed, and web-voiceover-second-recording.md). A form that
// was not heard is wrong until a recording shows it.
//
// listener.js listens throughout, beside whatever the walk awaits. A row is a
// command, a time listened for from its end, and a closing read; then the
// page is read. Every command but the first, the click that opens the app,
// waits for VoiceOver's hint on what the command before made it say, or for a
// limit (speech_end.js); the focus on Back and Orders' are commands too. The
// last row is waited for in the same way before it is settled. A row's
// phrases are those read from its command on; those after its closing read,
// until the next row's command or the end of the walk, are late: they can
// make their row worse and never supply what it missed. So a row is printed
// only as the next one's command is given.
//
// Words said again with nothing read between look like no speech. No row can
// hide behind that: a row's required phrase is never the one of the row
// before it (a test holds this), so a cursor that did not move is a row with
// its phrase missing. Only `opened` in bad-no-current requires nothing:
// VoiceOver said nothing there. That silence is right only if a word said
// again would have been heard as new, so that nothing can have been said
// unheard: if the last read before the command gave nothing (listener.js
// counts the same words after an empty read as new), or gave VoiceOver's hint
// and the reads were close enough together (WORDS_STAND_MS). Were they not,
// the words and the same hint again could have come between two of them.
// Otherwise, and where that was not measured, the row is incomplete; its
// verdict gives the time, so that a transcript can be judged again
// (judgeAgain). Recordings heard a hint late, or none, on
// some controls (F18, F14, F05, and one row of the second recording here), so
// after `focused` the walk waits up to five seconds more for a hint or an
// empty read. What the opened destination says of itself is required whole
// in `back`.
//
// A row in which only hints or notifications were heard, in time, late or
// both, is incomplete, also where nothing is required: the reader may have
// missed the stop's own speech. So is a row in which nothing was heard after
// a hint that its own stop would give too: that hint can have come again,
// unseen. In every other row that must speak, hearing nothing is wrong, once
// the wait after the row is over: a hint that comes in that wait makes the
// row incomplete. And a hint after the row's own speech, or late, is about the
// row's own stop: if it names a role which that has not, the row is wrong
// (hintFault).
//
// The navigation landmark is a stop of its own: `home` hears it alone, and
// one more move is made, as the row `entered`, which must hear Home itself. If
// Home was heard at `home` already, that row is wrong, and the cursor is on
// Home, so the move is not made. That is decided inside the next row's
// action, from all that `home` heard, its late speech too, after the wait that
// comes before every command. Where a notification or a hint took the place of the
// words, the walk does not know where the cursor is: the attempt stops there,
// incomplete.

import { withListener } from './listener.js';
import { speechEnd } from './speech_end.js';

export const ALL = ['good-navigation-bar', 'bad-order-changes', 'bad-no-current', 'bad-no-bypass'];

const NAMES = ['Home', 'Orders', 'Account'];

const PAGE = {
  title: 'heading level 1 Home',
  text: 'Two parcels are on their way.',
  action: 'Track parcels button',
  count: 'Activations: 0',
};

/** A NavigationBar's destination: a tab, and whether it is the selected one. */
const tab = (name, place, selected = false) => `${name}${selected ? ' selected' : ''} tab, ${place} of 3`;

/**
 * Home as the cursor goes on to it from the navigation landmark: no other row
 * of a tab was heard with "group" in the tab's own words.
 */
const HOME_ENTERED = 'Home selected tab, group, 1 of 3';

const TABS = { home: tab('Home', 1, true), orders: tab('Orders', 2), account: tab('Account', 3) };

const one = (rows) => Object.fromEntries(Object.entries(rows).map(([row, phrase]) => [row, [[phrase]]]));

/**
 * slug -> row -> the lists of phrases the row may have, each the row's whole
 * speech: here one each, empty where nothing is said. The rows are walked in
 * this order; `entered` only where `home` heard the landmark alone (walkAll).
 * `focused` is Orders given DOM focus; `opened` is Orders pressed; `after` is one move on from it, and
 * shows that the capture was live; `back` is one move back, to the
 * destination that was opened, or to what is in its place.
 */
export const EXPECTED = {
  'good-navigation-bar': {
    ...one({ ...PAGE, home: 'navigation', entered: HOME_ENTERED, orders: TABS.orders, account: TABS.account }),
    focused: [[tab('Orders', 2)]],
    opened: [['selected']],
    after: [[tab('Account', 3)]],
    back: [[tab('Orders', 2, true)]],
  },
  'bad-order-changes': {
    ...one({ ...PAGE, home: 'navigation', entered: HOME_ENTERED, orders: TABS.orders, account: TABS.account }),
    focused: [[tab('Orders', 2)]],
    opened: [['Home']], // Orders is not here any more
    after: [[tab('Account', 3)]],
    // The defect: the place that held Orders now holds Home.
    back: [[tab('Home', 2)]],
  },
  // The defect: no destination says it is the current one, before it is
  // opened or, in `back`, after.
  'bad-no-current': {
    ...one({ ...PAGE, home: 'navigation', entered: 'Home button', orders: 'Orders button', account: 'Account button' }),
    focused: [['Orders button']],
    opened: [[]],
    after: [['Account button']],
    back: [['Orders button']],
  },
  // The defect: the destinations before the page, whose title is plain text.
  'bad-no-bypass': {
    ...one({ ...TABS, ...PAGE, title: 'Home' }),
    focused: [[tab('Orders', 2)]],
    opened: [['selected']],
    after: [[tab('Account', 3)]],
    back: [[tab('Orders', 2, true)]],
  },
};

/** The rows walked for `slug`, in order, but for `entered`. */
export const rowsOf = (slug) => Object.keys(EXPECTED[slug]).filter((row) => row !== 'entered');

/**
 * Where the cursor is after `row` heard `phrases`, late ones too. After
 * `home`: 'landmark', one move before Home, if "navigation" was a phrase of
 * its own and nothing else said Home, nor any notification that could have
 * taken Home's place; 'stop', if Home's own phrase is in one of them, also
 * in one that a notification was read into; and otherwise null, not known.
 * After any other row, and where there is no landmark, 'stop'. Home is known
 * by either form of its words here, though `entered` requires the one heard.
 */
export function placeAfter(slug, row, phrases) {
  if (row !== 'home' || !('entered' in EXPECTED[slug])) return 'stop';
  if (phrases.some((p) => [EXPECTED[slug].entered[0][0], TABS.home].some((home) => p.includes(home)))) return 'stop';
  const notified = phrases.some(isNotification) || mixedNotification(phrases) !== null;
  return !notified && heardOf(phrases).includes('navigation') ? 'landmark' : null;
}

/**
 * Puts DOM focus on Back, where the walk starts. While Back's tooltip is
 * open, Chromium names the button "Back Back", and a lookup by the exact name
 * finds nothing: I16's first recording lost three attempts to that, each
 * waiting for Back until the test's time was up. (The pointer seems to follow
 * VoiceOver's cursor.) So the pointer is moved away first, Back is found with
 * its tooltip open too, and a Back that is not found fails the attempt after
 * ten seconds. Copied from web_tests/vo/i16_vo_walks.js.
 */
export async function focusBack(page) {
  await page.mouse.move(500, 600);
  await page.getByRole('button', { name: 'Back' }).focus({ timeout: 10000 });
}

/**
 * Puts DOM focus on Orders in the bar: a tab, or in bad-no-current a button.
 * A tab has a tooltip too, but its name is an aria-label, which stays the
 * same while the tooltip is open; the button has none.
 */
export const focusOrders = (page) => page.getByRole('tab', { name: 'Orders', exact: true })
  .or(page.getByRole('button', { name: 'Orders', exact: true })).focus({ timeout: 10000 });

/**
 * What starts `row`: a move, Orders given DOM focus by `focusOrders()`, or
 * VoiceOver's own activation. Without the option Guidepup reads VoiceOver
 * itself before a command returns.
 */
export function commandOf(row, voiceOver, focusOrders) {
  if (row === 'focused') return focusOrders;
  if (row === 'opened') return () => voiceOver.act({ capture: false });
  if (row === 'back') return () => voiceOver.previous({ capture: false });
  return () => voiceOver.next({ capture: false });
}

/**
 * What the page must show after a row: the page's text and the document's
 * title; and, once Orders is given it, the element with DOM focus, which
 * stays there when Orders is opened: in bad-order-changes that place then
 * holds Home. Orders on the page and in the title shows that the activation
 * arrived.
 */
export function stateOf(slug, row) {
  const opened = ['opened', 'after', 'back'].includes(row);
  const state = { page: opened ? 'Orders' : 'Home', title: opened ? 'Orders' : 'Home' };
  if (row === 'focused') state.focus = 'Orders';
  if (row === 'opened') state.focus = slug === 'bad-order-changes' ? 'Home' : 'Orders';
  return state;
}

// From here to heardOf: copied from web_tests/vo/f13_vo_walks.js, itself a
// copy of C14's, with more forms of the hints that committed recordings
// hold: "a selectable text", ", group" after the role (S06), a place after
// it (", 3 of 5"), "selected" before it (F18: "a selected radio button, 4 of
// 5"), and "Press ... to bring up the more content menu.". And, as in C07's,
// "a tab group" and "a tab panel" whole, also after "inside of"; and a tab's
// hint as the first recording of this walk heard it (TAB).

/**
 * A role as a hint names it, whole: the word that may stand before it
 * ("selected", "selectable" and "empty" are recorded: "a selectable list
 * item", I16; "clickable" is in VoiceOver's own strings), then a role of
 * more than one word, or a heading's level, or one word. A role that is cut
 * in two leaves its second word as if it were the page's speech.
 */
const ROLE = '(?:(?:selected|selectable|clickable|empty) )?(?:heading level \\d' +
  '|(?:radio|pop up|menu|toggle|disclosure triangle|tab) button|(?:secure )?text (?:field|area|element)' +
  '|search (?:field|text field)|check ?box|list item|combo box|list box|menu (?:item|bar)' +
  '|(?:tab|radio) group|tab panel|[a-z]+ landmark|web (?:area|content)|alert dialog|[a-z]+)';

/** A tab as a hint names it, whole: "group" stands before its place, not after (I15). */
const TAB = '(?:selected )?tab, group, \\d+ of \\d+';

/**
 * VoiceOver's own hints, which it reads after a pause on an element: where
 * the cursor is ("You are currently on a button, inside of web content.",
 * "You are currently in a group."), and how to act on it ("To click this
 * button, press Control-Option-Space."). Each is matched as a whole
 * sentence, so that only the hint is removed from a phrase and any speech
 * before or after it in the same phrase is still judged (Codex, round 4).
 */
const HINT_SENTENCES = [
  // Where the cursor is, in its exact shape: the role VoiceOver names
  // (ROLE), and where it is ("inside of web content"),
  // with or without its full stop. Bounded, so that page speech after a hint
  // with no full stop is kept, and the hint's role word never lends a role
  // to it (Codex, review round 5 of C09, and the C11 check after it).
  new RegExp(`You are currently (?:on|in) (?:a|an) (?:${TAB}|${ROLE}(?:, \\d+ of \\d+)?(?:, group)?)(?:, inside of (?:a |an )?${ROLE})?\\.?`, 'g'),
  // How to act, up to the exact key command, or two (a list's: S08), so that speech after a
  // command with no full stop is kept (Codex, review round 5 of C09).
  /\bTo [^.,]+, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?(?: or Control-Option(?:-[A-Za-z]+)+(?: Arrow)?)?\.?/g,
  /\bPress Control-Option-Command-Slash to bring up the more content menu\.?/g,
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
 * The roles VoiceOver's hint may name at `row` of `slug`: a button's and a
 * heading's as recorded (S06); a tab's as the first recording heard it on
 * every tab, with the tab's own place: "a tab, group, 2 of 3" and "To select
 * this option" where it is not the selected one, and "a selected tab, group,
 * 1 of 3" alone where it is; and the landmark's, "a navigation". `opened` is
 * the stop that `back` returns to. No stop of these examples is a text in a
 * list item, so "selectable list item" (I16) is wrong at each.
 */
function rolesOf(slug, row) {
  const [[own]] = EXPECTED[slug][row === 'opened' ? 'back' : row];
  const heading = /^heading level \d/.exec(own);
  if (heading) return [heading[0]];
  if (own === 'navigation') return [own];
  const isTab = /( selected)? tab(?:, group)?, (\d of \d)$/.exec(own);
  if (isTab?.[1]) return [`selected tab, group, ${isTab[2]}`];
  if (isTab) return [`tab, group, ${isTab[2]}`, 'option'];
  return / button$/.test(own) ? ['button'] : ['selectable text'];
}

const IS_TAB = new RegExp(`^${TAB}$`);

/** Hints on how to act that name what is round a stop, not the stop. */
const NEUTRAL = /^To (?:exit this (?:web area|group)|interact with items in this group),/;

/**
 * The role that `hint`, a match of either of the first two HINT_SENTENCES,
 * names: "button" in "You are currently on a button, 2 of 3, inside of web
 * content." and in "To click this button, press Control-Option-Space."; a
 * tab's with its place ("tab, group, 2 of 3");
 * null for a neutral one, and the hint itself if it names none that is known.
 */
function roleIn(hint) {
  const on = /^You are currently (?:on|in) (?:a|an) (.*?)\.?$/.exec(hint);
  if (on) {
    const role = on[1].replace(/, inside of .*$/, '');
    return IS_TAB.test(role) ? role : role.replace(/, \d+ of \d+/, '');
  }
  if (NEUTRAL.test(hint)) return null;
  return /.*\b(?:this|the) ([^,]+), press /.exec(hint)?.[1] ?? hint;
}

/**
 * Wrong at the first hint in `heard` after the row's own speech began, or
 * anywhere in `late`, that names a role the row does not have, or null. A
 * hint before the row's speech may be the one of the row before, read late;
 * where only hints or notifications were heard in time, that holds in `late`
 * too, until page speech comes.
 * A phrase in which a notification was read together with page speech is set
 * aside, as in finalWrong.
 */
function hintFault(slug, row, heard, late) {
  const own = rolesOf(slug, row);
  let spoken = false;
  const clean = (phrases) => phrases.filter((p) => !isNotification(p) && mixedNotification([p]) === null);
  for (const [i, phrase] of [...clean(heard), ...clean(late)].entries()) {
    if (i >= clean(heard).length && !onlyHints(heard)) spoken = true;
    let at = 0;
    const hints = HINT_SENTENCES.slice(0, 2).flatMap((re) => [...phrase.matchAll(re)]).sort((a, b) => a.index - b.index);
    for (const m of hints) {
      if (speech(phrase.slice(at, m.index)) !== '') spoken = true;
      at = m.index + m[0].length;
      const role = roleIn(m[0]);
      if (spoken && role !== null && !own.includes(role)) return wrong(`a hint for "${role}" where the stop is ${own.map((r) => `"${r}"`).join(' or ')}`);
    }
    if (speech(phrase.slice(at)) !== '') spoken = true;
  }
  return null;
}

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const isPrefix = (a, b) => a.length <= b.length && a.every((x, i) => x === b[i]);
/** Whether every phrase of `a` is in `b`, in the order of `a`. */
const isPartOf = (a, b) => {
  let i = 0;
  for (const p of b) if (i < a.length && p === a[i]) i += 1;
  return i === a.length;
};
const wrong = (reason) => ({ verdict: 'wrong', reason });
const shownLists = (lists) => lists.map((l) => JSON.stringify(l)).join(' or ');
const shownOf = (phrases) => phrases.join(' / ') || '(nothing new)';

/**
 * What is already final in the phrases of a capture at `row` of `slug`, and
 * in those said `late`, after it, however it goes on: wrong, with its reason, or null. A phrase in which a
 * notification was read together with page speech cannot be judged, so it is
 * set aside, and it may have held some of the row's speech. The clean page
 * speech is wrong if a phrase of it is in none of the row's lists; if all of
 * it is not, in its order, a part of one of them, so that a phrase too many
 * or out of order is wrong after a notification too; or if the clean speech
 * before the first such phrase is the start of none of them. So is a hint
 * for another role (hintFault). Phrases added later change none of the four.
 */
function finalWrong(slug, row, heard, late = []) {
  const phrases = [...heard, ...late];
  const lists = EXPECTED[slug]?.[row];
  if (!lists) return wrong(`no expected speech for ${slug} ${row}`);
  const mixed = (p) => mixedNotification([p]) !== null;
  const clean = heardOf(phrases.filter((p) => !mixed(p)));
  const stray = clean.find((p) => !lists.some((l) => l.includes(p)));
  if (stray !== undefined) return wrong(`"${stray}" is in none of ${shownLists(lists)}`);
  if (!lists.some((l) => isPartOf(clean, l))) return wrong(`${JSON.stringify(clean)} is no part of ${shownLists(lists)}`);
  const first = phrases.findIndex(mixed);
  const before = heardOf(first === -1 ? phrases : phrases.slice(0, first));
  if (!lists.some((l) => isPrefix(before, l))) return wrong(`expected ${shownLists(lists)}`);
  return hintFault(slug, row, heard, late);
}

/**
 * The verdict on a capture that has not ended: wrong where finalWrong says
 * so, and otherwise incomplete, since missing speech is judged only when the
 * capture ends (judge).
 */
export function judgeSoFar(slug, row, phrases) {
  return finalWrong(slug, row, phrases)
    ?? { verdict: 'incomplete', reason: `the capture did not end: ${shownOf(phrases)}` };
}

const incomplete = (reason) => ({ verdict: 'incomplete', reason });

/** Whether `phrase` holds something said and none of the page's speech. */
const onlyHint = (phrase) => phrase !== '' && speech(phrase) === '';

/**
 * Whether the same words said again after `before`, what the last read gave
 * (null: none was made), would be heard as new: a hint, or an empty read.
 */
const againIsNew = (before) => before !== null && speech(before) === '';

/**
 * Whether `before` is a hint that the stop of `row` would give too. If that
 * came again, the row's own words and the empty phrase can have fallen
 * between two reads.
 */
const givesToo = (slug, row, before) => /^You are currently /.test(before ?? '') && speech(before) === ''
  && hintFault(slug, row, [], [before]) === null;

/**
 * How long a stop's words stand before its hint takes their place, at least,
 * with room to spare. As speech_end.js has it from the probe of the lost words
 * (docs/evidence/probes/c27/README.md): the hint came 1.7 s after the shortest
 * words, of 4 characters, and as a rule 1.6 s and 37 ms a character after
 * them: 2.1 s for "Orders button". There a read took 138 ms at most within a
 * row; the slowest of all, 1.3 s, was one alone after a click, and from its
 * neighbour's beginning to its end were 1446 ms. So one such read is no reason
 * to record again, and two on end are.
 */
export const WORDS_STAND_MS = 1500;

// The reasons for silence where silence is expected. With a time in them they
// are read back by unreadIn, word for word.
const AFTER_NOTHING = 'as expected, after a read that gave nothing';
const NOT_MEASURED = 'nothing new was heard, but how far apart the reads were was not measured, record again';
const closeReads = (ms) => `as expected, with at most ${ms} ms unread`;
const farReads = (ms) => `nothing new was heard, but the reads were so far apart, with up to ${ms} ms unread, that words and the same hint again may have been missed, record again`;

/** The time unread that a row's recorded reason gives, in ms, or null if it gives none in the walk's own words. */
export function unreadIn(reason) {
  const ms = Number(/ (\d+) ms unread\b/.exec(reason)?.[1]);
  return [closeReads(ms), farReads(ms)].includes(reason) ? ms : null;
}

/** Whether something was said in `phrases`, and none of it was the page's. */
const onlyHints = (phrases) => phrases.some(onlyHint) && heardOf(phrases).length === 0;
const HINT_ALONE = incomplete('only a hint or a notification was heard, record again');

/**
 * The verdict on what was heard at `row` of `slug`, once the capture has
 * ended; `before` is what the last read before the row's command gave, and
 * `unread` the longest time, in ms, for which something could have been said
 * unread since then (walkAll), or null if that was not measured. Silence after
 * a hint is never right without it.
 */
export function judge(slug, row, heard, before = null, unread = null) {
  const final = finalWrong(slug, row, heard);
  if (final) return final;
  if (mixedNotification(heard)) {
    return { verdict: 'incomplete-notification', reason: 'a notification was read together with page speech, record again' };
  }
  if (onlyHints(heard)) return HINT_ALONE;
  const lists = EXPECTED[slug][row];
  if (lists.some((l) => same(l, heardOf(heard)))) {
    if (heardOf(heard).length > 0) return { verdict: 'right', reason: 'as expected' };
    if (before === '') return { verdict: 'right', reason: AFTER_NOTHING };
    if (againIsNew(before)) {
      if (!Number.isInteger(unread) || unread <= 0) return incomplete(NOT_MEASURED);
      return unread < WORDS_STAND_MS ? { verdict: 'right', reason: closeReads(unread) } : incomplete(farReads(unread));
    }
    return incomplete('nothing new was heard, but the last words from before the command may have been said again, record again');
  }
  if (heard.length === 0 && givesToo(slug, row, before)) {
    return incomplete('nothing new was heard after a hint that this stop gives too, record again');
  }
  return wrong(`${heardOf(heard).length === 0 ? 'nothing was heard; ' : ''}expected ${shownLists(lists)}`);
}

/** Wrong at the first of the readings `seen` that is not the one stateOf gives, or null. */
export function judgeState(slug, row, seen) {
  const expected = stateOf(slug, row);
  for (const [name, value] of Object.entries(seen)) {
    if (value !== expected[name]) return wrong(`${name}: ${JSON.stringify(value)}, expected ${JSON.stringify(expected[name])}`);
  }
  return null;
}

/**
 * A row's verdict from its speech's and its readings so far: wrong if either
 * is wrong; and while readings are missing (`done` false) nothing better
 * than incomplete.
 */
export function rowVerdict(slug, row, judged, seen, done) {
  if (judged.verdict === 'wrong') return judged;
  const state = judgeState(slug, row, seen);
  if (state) return state;
  if (done || judged.verdict === 'incomplete-notification') return judged;
  return { verdict: 'incomplete', reason: `the row did not end: speech ${judged.verdict}, ${Object.keys(seen).length} readings done` };
}

/** The name of judgeAgain's mode for the recordings made before the walk measured the time unread. */
export const BEFORE_READS_WERE_TIMED = 'recorded before the reads were timed';

/**
 * The verdict on a row of a transcript, judged again from what is recorded of
 * it: what was `heard`, what was said `late`, the last phrase `before` its
 * command, the readings `seen`, and the `reason` its verdict had, which alone
 * says how long nothing was read. In `mode`, which must be given by name and
 * is for old recordings only, silence that is right but for a time that was
 * not measured gets a verdict of its own, which is not "right".
 */
export function judgeAgain({ slug, row, heard, late, before, seen, reason }, mode = null) {
  if (mode !== null && mode !== BEFORE_READS_WERE_TIMED) throw new Error(`no such mode: ${mode}`);
  const judged = judge(slug, row, heard, reason === AFTER_NOTHING ? '' : before, unreadIn(reason));
  const verdict = rowVerdict(slug, row, lateVerdict(slug, row, heard, judged, late), seen, true);
  if (mode !== null && verdict.reason === NOT_MEASURED && reason === 'as expected') {
    return { verdict: 'not measured', reason: 'as expected, but how far apart the reads were was not measured' };
  }
  return verdict;
}

const stateText = (seen) => Object.entries(seen).map(([k, v]) => `${k}: ${v}`).join('; ');

/**
 * The verdict on a row whose capture ended with `heard` and `judged`, after
 * which `late` was said; `over` is whether the wait after the row is. A wrong
 * phrase stays wrong whatever comes later. Late speech can only make a row
 * worse: wrong where the two together are, and otherwise, for a right row,
 * incomplete where a notification was read together with page speech. But
 * where something was said and none of it, in time or late, is the page's
 * speech, the row is incomplete, whatever role a hint names. And silence is
 * not final until the wait is over; the row's own words are too late then,
 * and it stays wrong.
 */
export function lateVerdict(slug, row, heard, judged, late, over = true) {
  if (onlyHints([...heard, ...late])) return HINT_ALONE;
  if (heard.length === 0 && late.length === 0 && !over && judged.verdict === 'wrong') {
    return incomplete('nothing was heard, and the wait after the row was not over');
  }
  if (late.length === 0 || judged.verdict === 'wrong') return judged;
  const final = finalWrong(slug, row, heard, late);
  if (final) return { ...final, reason: `said after the capture: ${final.reason}` };
  if (judged.verdict === 'right' && mixedNotification(late)) {
    return { verdict: 'incomplete-notification', reason: 'a notification was read together with page speech, record again' };
  }
  return judged;
}

/** The error of a walk that does not know where VoiceOver's cursor is. */
const LOST = 'VoiceOver\'s place after home is not known';

/** How long `row` is listened for from the end of its command. */
export const listenMs = (row) => (row === 'opened' || row === 'focused' ? 5000 : 3000);

/** How a phrase said after its row's capture is shown in a record. */
const LATE = '[late] ';

/**
 * The walk of one example, as the spec runs it: `open()` opens the app and
 * `back()` puts DOM focus on Back; `command(row)` gives what starts a row,
 * `observe` the readings of the page (observeOf); `readPhrase`, `wait` and
 * `now` are listener.js's, and `note` is told of each wait that ended at its
 * limit. `end` is speech_end.js: every read and every command goes through
 * it, and before each command but the first, and at the end, the walk waits
 * until VoiceOver has finished with the one before. What is said meanwhile is
 * late, and the row's before.
 *
 * Each row is judged and held at once on every phrase, late or not, as it
 * closes, and after each reading. If its command, or a read, fails, it keeps
 * the verdict it had so far. It is printed, which forgets the held record,
 * once nothing more can be heard of it: in the next row's action, before the
 * command, or when the listener has stopped. So whatever throws after
 * something wrong, the attempt's afterEach prints it (vo_attempts.js), and a
 * passing retry cannot hide it. What follows `home` is decided there too
 * (placeAfter): `entered`, the next row, or, if the cursor's place is not
 * known and `home` was not wrong, an error that ends the attempt. Returns [row, verdict] pairs.
 */
export async function walkAll({
  browser, slug, log, open, back, command, readPhrase, wait, observe, now = Date.now, note,
  end = speechEnd({ readPhrase, now, note }),
}) {
  const verdicts = [];
  let waited = () => {}; // told when the wait after the row before is over
  let settle = () => 'stop'; // prints the row before; gives where it left the cursor
  let last = null; // what the last read gave, '' too; null before the first
  let reads = 0;
  // A read looks at VoiceOver at some time between its beginning and its end.
  // So what is said can go unread from the beginning of one that gave a phrase
  // to the end of the next that does.
  let looked = null; // when the latest that gave a phrase began
  let longest = 0; // the longest such time since the row's command
  const unread = () => Math.max(longest, now() - (looked ?? now()));
  const read = async () => {
    reads += 1;
    const began = now();
    const phrase = await end.readPhrase();
    longest = unread();
    looked = began;
    last = String(phrase ?? '').replace(/\s+/g, ' ').trim();
    return phrase;
  };
  await withListener({ readPhrase: read, wait, now }, async (ear) => {
    // One more read. Not quiet(1, 1): that makes none if the clock ticks as it begins.
    const oneRead = () => ear.quiet(20, 20);
    const finished = async () => {
      await end.finished(oneRead);
      waited();
    };
    await end.command(open)();
    await finished();
    await end.command(back)();
    const rows = rowsOf(slug);
    while (rows.length > 0) {
      await finished();
      let row = rows[0]; // or `entered`, as its action finds
      let lost = false; // whether its action found the cursor's place not known
      const heard = [];
      const late = [];
      const seen = {};
      let before = null;
      let closed = false;
      let over = false; // whether the wait after the row is
      const names = () => Object.keys(stateOf(slug, row));
      const recordOf = () => {
        // Judged anew each time: how long nothing was read can grow until the row is settled.
        const judged = closed ? judge(slug, row, heard, before, unread()) : judgeSoFar(slug, row, heard);
        const speech = lateVerdict(slug, row, heard, judged, late, over);
        const verdict = rowVerdict(slug, row, speech, seen, closed && names().every((name) => name in seen));
        return { verdict, line: rowRecord(browser, slug, row, [...heard, ...late.map((p) => LATE + p)], stateText(seen), verdict) };
      };
      const hold = () => log.hold(row, recordOf().line);
      await ear.row((phrase, isLate) => {
        if (lost) return;
        (isLate ? late : heard).push(phrase);
        hold();
      }, end.command(() => {
        before = last;
        const place = settle();
        if (place === null) {
          lost = true;
          throw new Error(LOST);
        }
        longest = 0;
        waited = () => {
          over = true;
          hold();
        };
        if (place === 'landmark') row = 'entered';
        else rows.shift();
        settle = () => {
          const { verdict, line } = recordOf();
          log.print(line, row);
          verdicts.push([row, verdict]);
          return placeAfter(slug, row, [...heard, ...late]) ?? (verdict.verdict === 'wrong' ? 'stop' : null);
        };
        return command(row)();
      }), listenMs(row));
      closed = true;
      hold();
      for (const name of names()) {
        seen[name] = await observe[name]();
        hold();
      }
      if (row === 'focused') {
        // Read by read, until one gives a hint or nothing. No read is begun
        // any more once the listener has given up.
        for (let end = now() + 5000, n = -1; now() < end && n !== reads && !againIsNew(last);) {
          n = reads;
          await oneRead();
        }
      }
    }
    // The last row's hint, or its limit, before that row is settled.
    await finished();
  });
  settle();
  return verdicts;
}

/** Each reading of the page, for Playwright's `page`: one browser call each. */
export const observeOf = (page) => ({
  page: () => page.evaluate((texts) => {
    const shown = Object.keys(texts).filter((name) =>
      [...document.querySelectorAll('flt-semantics')].some((e) => e.textContent.trim() === texts[name]));
    return shown.join(' and ') || '(none)';
  }, { Home: 'Two parcels are on their way.', Orders: 'Three orders in the last 30 days.', Account: 'Signed in as Sam Fern.' }),
  title: () => page.evaluate(() => document.title),
  focus: () => page.evaluate((names) => {
    const e = document.activeElement;
    const name = (e?.getAttribute('aria-label') ?? e?.textContent ?? '').trim();
    return names.includes(name) ? name : 'elsewhere';
  }, NAMES),
});

/**
 * One row's record: `I15VO <browser> <slug>-<row> [verdict <status>] |
 * <heard> [<state>] (<verdict>: <reason>)`. The status is a field before the
 * separator, which tool/voiceover_web.py reads.
 */
export const rowRecord = (browser, slug, row, heard, state, judged) =>
  `I15VO ${browser} ${slug}-${row} [verdict ${judged.verdict}] | ${shownOf(heard)}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;

/**
 * Why an attempt stopped, in fixed words only: no part of the error's text
 * is copied, except the method name and numbers of a Playwright timeout,
 * since an error may quote what VoiceOver said (assertCaptureIsLive and
 * waitUntilQuiet quote its last phrase, a failed AppleScript read its
 * output), and a quote cannot be cut out of free text safely: the phrase
 * may hold quotes or line breaks itself (Codex, F12 rounds 4 and 5).
 * Copied from web_tests/vo/f12_vo_walks.js.
 */
const ABORTS = [
  [/^VoiceOver capture is not live\b/, () => 'VoiceOver capture is not live (speech not recorded)'],
  [/^VoiceOver did not go quiet\b/, () => 'VoiceOver did not go quiet (speech not recorded)'],
  [/^VoiceOver's place after home is not known$/, () => 'after home the place of VoiceOver\'s cursor was not known, since a notification or a hint stood for its words'],
  [/^AppleScript failed\b/, () => 'AppleScript failed (its output not recorded)'],
  [/^(\w+(?:\.\w+)*): Timeout (\d+)ms exceeded\b/, (m) => `${m[1]}: Timeout ${m[2]}ms exceeded`],
  [/^Test timeout of (\d+)ms exceeded\b/, (m) => `Test timeout of ${m[1]}ms exceeded`],
  [/^the test (failed|timedOut|interrupted|passed)$/, (m) => `the test ${m[1]}`],
];

/** Why an attempt stopped, from its error message, as ABORTS words it. */
export function abortReason(error) {
  // Playwright colours its messages, and puts the error's name before them
  // ("TimeoutError: locator.focus: ..."): both are taken out before matching.
  const message = String(error?.message ?? error).replace(/\u001b\[[0-9;]*m/g, '').replace(/^\w*Error: /, '');
  // The spec's own check of a row, which begins "<slug> <row>: ".
  const judged = ALL.flatMap((slug) => Object.keys(EXPECTED[slug]).map((row) => [slug, row])).find(([slug, row]) => message.startsWith(`${slug} ${row}: `));
  if (judged) return `the row ${judged.join('-')} was not right: it says why`;
  for (const [pattern, words] of ABORTS) {
    const m = message.match(pattern);
    if (m) return words(m);
  }
  return 'stopped on an error not recorded here (it may quote speech; see the run log)';
}

/** The record of an attempt that stopped, with why in fixed words (abortReason). */
export const abortedRecord = (browser, slug, error) =>
  `I15VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

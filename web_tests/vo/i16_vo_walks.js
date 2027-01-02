// The walk of web_tests/vo/i16_breadcrumb_vo.spec.js and how it judges what
// VoiceOver says of the shop's deepest page in each example: from the title,
// from stop to stop, one move a row, to the page's line of text. Kept apart
// from the spec, with no VoiceOver and no browser: every call the walk awaits
// is passed in, so that tool/test_voiceover_web_i16.py can run it on made-up
// phrases and make each call fail in turn. The judge and the hints are I15's
// (web_tests/vo/i15_vo_walks.js), without its silent row and its activation.
//
// Every phrase of EXPECTED was heard in the first recording (2026-12-25,
// docs/evidence/probes/i16/web-voiceover-first-recording.md), in all six
// walks that were made. It failed for two other things: a hint nobody had
// recorded, "You are currently on a selectable list item.", and Back's
// tooltip (focusBack). The forms that were only guessed are gone.
//
// listener.js reads VoiceOver from before the shop opens until after the last
// reading of the page, beside whatever the walk awaits. A row is one move,
// three seconds listened for from its end, a closing read, and then the
// reading of the page. Before each command after the first (the click that
// opens the shop), and before the walk ends, the walk waits for VoiceOver's
// hint on the stop before, or for a limit (speech_end.js). What is said after
// a row's closing read, until the next move or the walk's end, is the row's
// too, marked late: it can make the row worse, never better, and a row that
// closed wrong stays wrong, but for the one below. What is said before the
// first move is no row's. Every phrase and every reading is judged and held
// as it comes.
//
// The same words said again with nothing read between are heard once. No row
// can hide behind that: a row's required phrase is never the one of the row
// before it (a test holds this), so a cursor that did not move is a row with
// its phrase missing.
//
// A row in which only a hint or a notification was heard is incomplete: the
// reader missed the stop's own speech. That hint can be the one of the row
// before, read late: it is shown, and never stands for this row's speech. So
// is a row that had heard nothing when it closed, and then only a hint. A
// hint after the row's own words, late or not, is the row's: one that is not
// true of it is wrong (fits).
//
// A row that heard nothing at all is wrong, unless its move failed, or unless
// the last phrase read before its move is a hint that its own stop would give
// too (Home's, before Garden): if the stop's words and the empty phrase after
// them fall between two reads, its hint looks like no change. Such a row is
// incomplete (Codex, round 9). A silent row's record shows what was read last
// before its move, as "[before]", and judge takes it again from there.

import { withListener } from './listener.js';
import { speechEnd } from './speech_end.js';

export const ALL = ['good-material', 'good-cupertino', 'bad-current-looks-only', 'bad-no-landmark'];

/** The shop's pages, from the top down, and the line of text of each. */
export const TEXTS = {
  Home: 'Everything for a small garden.',
  Garden: 'Tools, pots and seeds.',
  'Watering cans': 'Three cans are in stock.',
};

/**
 * The page `name` of `slug` in reading order, as "<role> <name>", two spaces
 * deeper than what it is in. The web spec holds Chromium's tree to these
 * lines (i16_breadcrumb.spec.js), and the judge takes from them what each
 * stop is and what it is in, so that the two cannot disagree.
 */
export function treeOf(slug, name) {
  const names = Object.keys(TEXTS);
  const parents = names.slice(0, names.indexOf(name));
  const current = slug === 'bad-current-looks-only' ? 'button' : 'text';
  const items = [...parents.map((p) => `button ${p}`), `${current} ${name}`];
  const list = ['list', ...items.flatMap((i) => ['  listitem', `    ${i}`])];
  // The defect of bad-no-landmark: the list alone. The top page has no trail.
  const trail = slug === 'bad-no-landmark' ? list : ['navigation Breadcrumb', ...list.map((l) => `  ${l}`)];
  const body = [...(parents.length ? trail : []), `text ${TEXTS[name]}`];
  // The scroll view the body is in is a group with no name.
  return ['button Back', `heading ${name}`, 'group', ...body.map((l) => `  ${l}`)];
}

const TITLE = { title: 'heading level 1 Watering cans' };
const LIST = {
  list: 'list 3 items',
  home: 'Home button 1 of 3',
  garden: 'Garden button 2 of 3',
};
// Text with its place in the list. Never "group" or "empty group": that is
// FL-315, which the item's explicitChildNodes avoids.
const CURRENT = { current: 'Watering cans 3 of 3' };
const LIST_END = { 'list-end': 'end of list' };
const TEXT = { text: 'Three cans are in stock.' };
const LANDMARK = { landmark: 'Breadcrumb navigation' };
const LANDMARK_END = { 'landmark-end': 'end of Breadcrumb navigation' };

const GOOD = { ...TITLE, ...LANDMARK, ...LIST, ...CURRENT, ...LIST_END, ...LANDMARK_END, ...TEXT };

/** Each row's lists: one, of its one phrase. */
const one = (rows) => Object.fromEntries(Object.entries(rows).map(([row, phrase]) => [row, [[phrase]]]));

/**
 * slug -> row -> the lists of phrases the row may have, each the row's whole
 * speech. The rows are walked in this order, one move each.
 */
export const EXPECTED = {
  'good-material': one(GOOD),
  'good-cupertino': one(GOOD),
  // The defect: the current page is one more button.
  'bad-current-looks-only': one({ ...GOOD, current: 'Watering cans button 3 of 3' }),
  // The defect: no landmark and no name, going in or coming out.
  'bad-no-landmark': one({ ...TITLE, ...LIST, ...CURRENT, ...LIST_END, ...TEXT }),
};

/** The rows walked for `slug`, in order. */
export const rowsOf = (slug) => Object.keys(EXPECTED[slug]);

/** What the page must show after a row: the shop's deepest page, which no move leaves. */
export const stateOf = () => ({ page: 'Watering cans' });

// From here to heardOf: copied from web_tests/vo/f13_vo_walks.js, itself a
// copy of C14's, with more forms of the hints that committed recordings
// hold: "a selectable text", "a selectable list item" (I16's first recording),
// ", group" after the role (S06), a place after it (", 3 of 5"), and "Press
// ... to bring up the more content menu.".

/**
 * VoiceOver's own hints, which it reads after a pause on an element: where
 * the cursor is ("You are currently on a button, inside of web content.",
 * "You are currently in a group."), and how to act on it ("To click this
 * button, press Control-Option-Space."). Each is matched as a whole
 * sentence, so that only the hint is removed from a phrase and any speech
 * before or after it in the same phrase is still judged (Codex, round 4).
 */
export const HINT_SENTENCES = [
  // Where the cursor is, in its exact shape: the role VoiceOver names (its
  // multi-word roles first, then one word, or a heading's level), and where it is ("inside of web content"),
  // with or without its full stop. Bounded, so that page speech after a hint
  // with no full stop is kept, and the hint's role word never lends a role
  // to it (Codex, review round 5 of C09, and the C11 check after it).
  /You are currently (?:on|in) (?:a|an) (?:heading level \d|(?:radio|pop up|menu|toggle|disclosure triangle|tab) button|(?:secure )?text field|search (?:field|text field)|check ?box|selectable (?:text|list item)|combo box|list box|menu (?:item|bar)|tab group|web (?:area|content)|alert dialog|[a-z]+)(?:, \d+ of \d+)?(?:, group)?(?:, inside of (?:a |an )?(?:web content|web area|dialog|alert dialog|group|[a-z]+))?\.?/g,
  // How to act, up to the exact key command, so that speech after a
  // command with no full stop is kept (Codex, review round 5 of C09).
  // A list's hint has two commands (S08, docs/evidence/probes/s08/voiceover-web-round4-fail.log.txt).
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

// What a hint may say after the row's own words. A hint sentence makes up to
// four claims: the role under the cursor, its place in a set, what it is
// inside of, and what can be done. Each is held to what is true of that row of
// that example (LESSONS 63 of the wave), so that one nobody thought of is
// wrong. Not judged: the keys a hint names, and the sentence "Press ... to
// bring up the more content menu.", which makes none of the four claims (F06
// and F18 recorded it on controls that have a description).

/** The line of treeOf that each row's stop is. */
const LINES = {
  title: /^heading /,
  landmark: /^navigation /,
  list: /^list$/,
  home: /^button Home$/,
  garden: /^button Garden$/,
  current: /^(?:button|text) Watering cans$/,
  'list-end': /^list$/,
  'landmark-end': /^navigation /,
  text: new RegExp(`^text ${TEXTS['Watering cans'].replace('.', '\\.')}$`),
};

/** What the stop of `row` is, the group, landmark and list it is in, and its place in the list, from treeOf. */
function stopOf(slug, row) {
  const lines = treeOf(slug, 'Watering cans').map((line) => ({ depth: line.search(/\S/), text: line.trim() }));
  const at = lines.findIndex(({ text }) => LINES[row].test(text));
  const around = [];
  let place = null;
  for (let i = at - 1, depth = lines[at].depth; i >= 0; i--) {
    if (lines[i].depth >= depth) continue;
    ({ depth } = lines[i]);
    if (lines[i].text === 'listitem') {
      const items = lines.filter(({ text }) => text === 'listitem');
      place = `${items.indexOf(lines[i]) + 1} of ${items.length}`;
    } else around.push(lines[i].text.split(' ')[0]);
  }
  return { is: lines[at].text.split(' ')[0], around, place };
}

// The roles a hint may name on each kind of stop, each of them recorded. In
// I16's first recording: "heading level 1", "button", "selectable text",
// "navigation" and "list". Of a button in others: "button, group" (S06) and
// "group" (C11). "group" on the text in a list is not here: it would be
// FL-315, as "empty group" would, which the pattern above leaves as speech.
const ROLES = {
  heading: ['heading level 1'],
  button: ['button', 'button, group', 'group'],
  text: ['selectable text'],
  navigation: ['navigation'],
  list: ['list'],
};
// Of a text in a list I16's first recording has the first in all five walks
// that came to one. The second is what VoiceOver says of any other text (this
// technique's own last row, and F17's and F18's), kept since its forms change
// from one attempt to the next.
const TEXT_IN_LIST = ['selectable list item', 'selectable text'];

/** Whether the hint `sentence` is true of `row` of `slug`. */
function fits(slug, row, sentence) {
  const { is, around, place } = stopOf(slug, row);
  const roles = is === 'text' && around.includes('list') ? TEXT_IN_LIST : ROLES[is];
  const at = /^You are currently (?:on|in) an? (.+?)\.?$/.exec(sentence)?.[1];
  if (at !== undefined) {
    const [stop, inside] = at.split(', inside of ');
    const said = /, (\d+ of \d+)/.exec(stop)?.[1];
    return roles.includes(stop.replace(/, \d+ of \d+/, ''))
      && (said === undefined || said === place)
      && (inside === undefined || ['web content', 'web area', ...around].includes(inside.replace(/^an? /, '')));
  }
  const action = /^To (.+?), press /.exec(sentence)?.[1];
  if (action === undefined) return true; // the "more content" sentence
  if (action === 'click this button') return is === 'button';
  // What the stop is in, and the landmark or the list on its own stops.
  const targets = ['navigation', 'list'].includes(is) ? [...around, is] : around;
  const [, verb, target] = /^(exit|interact with items in|move between items in) this (.+)$/.exec(action) ?? [];
  if (verb === 'exit') return target === 'web area' || targets.includes(target);
  if (verb === 'interact with items in') return targets.includes(target);
  // Recorded on a list's end only (S08, probes/s08/voiceover-web-round4-fail.log.txt),
  // and never on a button in a list (F14's bad-selected-tiles).
  return verb === 'move between items in' && target === 'list' && targets.includes('list') && is !== 'button';
}

/**
 * The first hint sentence in `phrases` that comes after the row's own words,
 * in an earlier phrase or in the same one, and does not fit the row, or
 * null. A hint before them can be the row before's.
 */
function strayHint(slug, row, phrases) {
  let own = false;
  for (const phrase of phrases.filter((p) => !isNotification(p))) {
    for (const { 0: sentence, index } of HINT_SENTENCES.flatMap((re) => [...phrase.matchAll(re)])) {
      if (!fits(slug, row, sentence) && (own || speech(phrase.slice(0, index)) !== '')) return sentence;
    }
    own ||= speech(phrase) !== '';
  }
  return null;
}

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const isPrefix = (a, b) => a.length <= b.length && a.every((x, i) => x === b[i]);
/** Whether `a` is, in order, part of `b`, each phrase of `b` used once. */
const isPart = (a, b) => { let at = 0; return a.every((x) => { at = b.indexOf(x, at) + 1; return at > 0; }); };
const wrong = (reason) => ({ verdict: 'wrong', reason });
const shownLists = (lists) => lists.map((l) => JSON.stringify(l)).join(' or ');
const shownOf = (phrases) => phrases.join(' / ') || '(nothing new)';

/**
 * What is already final in the phrases heard at `row` of `slug`,
 * however it goes on: wrong, with its reason, or null. A phrase in which a
 * notification was read together with page speech cannot be judged, so it is
 * set aside; the clean page speech is wrong if a phrase of it is in none of
 * the row's lists, if it is not in order part of one of them (said twice,
 * say, also after a notification), if the clean speech before the first
 * such phrase is the start of none of them, or if a hint after the row's own
 * words is not true of it. Phrases added later change none of
 * these.
 */
function finalWrong(slug, row, phrases) {
  const lists = EXPECTED[slug]?.[row];
  if (!lists) return wrong(`no expected speech for ${slug} ${row}`);
  const mixed = (p) => mixedNotification([p]) !== null;
  const unmixed = phrases.filter((p) => !mixed(p));
  const clean = heardOf(unmixed);
  const stray = clean.find((p) => !lists.some((l) => l.includes(p)));
  if (stray !== undefined) return wrong(`"${stray}" is in none of ${shownLists(lists)}`);
  if (!lists.some((l) => isPart(clean, l))) return wrong(`expected ${shownLists(lists)}`);
  const first = phrases.findIndex(mixed);
  const before = heardOf(first === -1 ? phrases : phrases.slice(0, first));
  if (!lists.some((l) => isPrefix(before, l))) return wrong(`expected ${shownLists(lists)}`);
  const hint = strayHint(slug, row, unmixed);
  if (hint) return wrong(`after the row's own words, a hint that is not true of it: "${hint}"`);
  return null;
}

/**
 * The verdict on a row that has not closed: wrong where finalWrong says so,
 * and otherwise incomplete, since missing speech is judged only when the row
 * closes (judge).
 */
export function judgeSoFar(slug, row, phrases) {
  return finalWrong(slug, row, phrases)
    ?? { verdict: 'incomplete', reason: `the row did not close: ${shownOf(phrases)}` };
}

const incomplete = (reason) => ({ verdict: 'incomplete', reason });

/** Whether `phrase` holds something said and none of the page's speech. */
const onlyHint = (phrase) => phrase !== '' && speech(phrase) === '';
/** Whether `phrase` holds VoiceOver's hint on a stop: a notification can hold one of its own. */
const holdsHint = (phrase) => !isNotification(phrase) && HINT_SENTENCES.some((re) => phrase.search(re) >= 0);

/** Whether `phrase` is a hint alone, and each of its sentences one that the stop of `row` would give too. */
const couldBeItsHint = (slug, row, phrase) => holdsHint(phrase) && onlyHint(phrase)
  && HINT_SENTENCES.flatMap((re) => phrase.match(re) ?? []).every((sentence) => fits(slug, row, sentence));

/**
 * The verdict on what was heard at `row` of `slug`, once the row has closed.
 * `before` is the last phrase read before its move.
 */
export function judge(slug, row, heard, before = '') {
  const final = finalWrong(slug, row, heard);
  if (final) return final;
  if (mixedNotification(heard)) {
    return { verdict: 'incomplete-notification', reason: 'a notification was read together with page speech, record again' };
  }
  const lists = EXPECTED[slug][row];
  if (lists.some((l) => same(l, heardOf(heard)))) return { verdict: 'right', reason: 'as expected' };
  if (heard.length > 0 && heard.every(onlyHint)) {
    return incomplete('only a hint or a notification was heard, record again');
  }
  if (heard.length === 0 && couldBeItsHint(slug, row, before)) {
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

const stateText = (seen) => Object.entries(seen).map(([k, v]) => `${k}: ${v}`).join('; ');

/**
 * The verdict on a row that closed with `heard` and `judged`, after which
 * `late` was said. Late speech can only make it worse: wrong where the
 * two together are, and otherwise, for a right row, incomplete where a
 * notification was read together with page speech. A row that closed in
 * silence and then heard VoiceOver's hint without the stop's words is what it
 * would have been had the hint come in time: incomplete.
 */
export function lateVerdict(slug, row, heard, judged, late) {
  if (heard.length === 0 && late.every(onlyHint) && late.some(holdsHint)) return judge(slug, row, late);
  if (late.length === 0 || judged.verdict === 'wrong') return judged;
  const final = finalWrong(slug, row, [...heard, ...late]);
  if (final) return { ...final, reason: `said after the row closed: ${final.reason}` };
  if (judged.verdict === 'right' && mixedNotification(late)) {
    return { verdict: 'incomplete-notification', reason: 'a notification was read together with page speech, record again' };
  }
  return judged;
}

/** How a phrase said after its row's closing read is shown in a record, and the one that stood before a silent row's move. */
const LATE = '[late] ';
const BEFORE = '[before] ';

/** What is held for a row until it is printed: a wrong or spoiled verdict as it is, anything else incomplete. */
const heldOf = (judged) => (judged.verdict === 'wrong' || judged.verdict === 'incomplete-notification'
  ? judged
  : incomplete(`the walk did not end: ${judged.reason}`));

/**
 * The walk of one example. First each of `start`, called with `command`,
 * which wraps what it sends (openShop, focusBack); then one row a stop:
 * `move()`, listened to by listener.js for three seconds from its end, then
 * each reading of the page (stateOf's names, in order). After each command
 * comes speech_end.js's wait. The row's verdict so far is held before its
 * move, on every phrase, late ones too, when the row closes and after each
 * reading. A row is printed inside the next row's action, before its move, or
 * once the listener has stopped: only then can nothing more be heard of it.
 * So whatever throws after something wrong, the attempt's afterEach prints it
 * (vo_attempts.js), and a passing retry cannot hide it. Returns [row, verdict]
 * pairs. `readPhrase`, `wait` and `now` are listener.js's, `note` is
 * speech_end.js's.
 */
export async function walk({ browser, slug, log, start, readPhrase, wait, now = Date.now, note, move, observe }) {
  const verdicts = [];
  let settle = () => {};
  let last = ''; // the last phrase read
  const end = speechEnd({ now, note, readPhrase: async () => {
    const phrase = await readPhrase();
    last = String(phrase ?? '').replace(/\s+/g, ' ').trim();
    return phrase;
  } });
  await withListener({ readPhrase: end.readPhrase, wait, now }, async (ear) => {
    const finished = () => end.finished(() => ear.quiet(1, 1));
    for (const step of start) {
      await step(end.command);
      await finished();
    }
    for (const row of rowsOf(slug)) {
      const heard = [];
      const late = [];
      const seen = {};
      const names = Object.keys(stateOf(slug, row));
      let before = ''; // the last phrase read before the move
      let closed = null; // the verdict on the row's speech as it closed
      const verdict = () => {
        const judged = closed ? lateVerdict(slug, row, heard, closed, late) : judgeSoFar(slug, row, [...heard, ...late]);
        return rowVerdict(slug, row, judged, seen, names.every((name) => name in seen));
      };
      const recordOf = (judged) => {
        const silent = heard.length === 0 && before !== '' ? [BEFORE + before, ...(late.length === 0 ? [shownOf([])] : [])] : [];
        return rowRecord(browser, slug, row, [...silent, ...heard, ...late.map((p) => LATE + p)], stateText(seen), judged);
      };
      const hold = () => log.hold(row, recordOf(heldOf(verdict())));
      await ear.row((phrase, isLate) => {
        (isLate ? late : heard).push(phrase);
        hold();
      }, end.command(() => {
        before = last;
        settle();
        settle = () => {};
        hold();
        return move();
      }), LISTEN_MS);
      closed = judge(slug, row, heard, before);
      hold();
      for (const name of names) {
        seen[name] = await observe[name]();
        hold();
      }
      settle = () => {
        const judged = verdict();
        log.print(recordOf(judged), row);
        verdicts.push([row, judged]);
      };
      await finished();
    }
  });
  settle();
  return verdicts;
}

/** How long a row is listened for from the end of its move. */
const LISTEN_MS = 3000;

/** How long a lookup of the start may take: a control that is not found ends the attempt then. */
const LOOKUP = { timeout: 10000 };

/** Opens the shop of `slug`: a real click, which also puts keyboard focus in the page. */
export async function openShop(page, slug, command) {
  const button = page.locator(`[flt-semantics-identifier="i16-${slug}-open"]`);
  await command(() => button.click(LOOKUP))();
  await page.getByText(TEXTS['Watering cans'], { exact: true }).waitFor(LOOKUP);
}

/**
 * Puts DOM focus on Back, where the walk starts. While Back's tooltip is
 * open, Chromium names the button "Back" twice. The first recording looked
 * for a button named exactly "Back", and in three attempts, with the tooltip
 * open, waited for it until the test's time was up. (What had brought the
 * pointer to Back was not seen; the page opens with focus there, and the
 * pointer seems to follow VoiceOver's cursor.) So the pointer is moved away
 * first, Back is found with its tooltip open too, and a Back that is not
 * found fails the attempt after ten seconds and not after three minutes. It
 * is found before the command, so that the command is sent when it is noted.
 */
export async function focusBack(page, command) {
  await page.mouse.move(500, 600);
  const button = page.getByRole('button', { name: 'Back' });
  await button.waitFor(LOOKUP);
  await command(() => button.focus(LOOKUP))();
}

/** One move of VoiceOver's cursor, which returns as soon as the key is sent (see the top of this file). */
export const moveNext = (voiceOver) => voiceOver.next({ capture: false });

/**
 * Each reading of the page, for Playwright's `page`: one browser call each.
 * `page` says which of the shop's pages have their line of text in Flutter's
 * semantics elements, and nothing of what else is there: the web spec's tree
 * check (i16_breadcrumb.spec.js) is for that.
 */
export const observeOf = (page) => ({
  page: () => page.evaluate((texts) => {
    const shown = Object.keys(texts).filter((name) =>
      [...document.querySelectorAll('flt-semantics')].some((e) => e.textContent.trim() === texts[name]));
    return shown.join(' and ') || '(none)';
  }, TEXTS),
});

/**
 * One row's record: `I16VO <browser> <slug>-<row> [verdict <status>] |
 * <heard> [<state>] (<verdict>: <reason>)`. The status is a field before the
 * separator, which tool/voiceover_web.py reads.
 */
export const rowRecord = (browser, slug, row, heard, state, judged) =>
  `I16VO ${browser} ${slug}-${row} [verdict ${judged.verdict}] | ${shownOf(heard)}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;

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
  `I16VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

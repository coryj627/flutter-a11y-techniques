// The walk of web_tests/vo/c19_data_table_vo.spec.js and how it judges what
// VoiceOver says of each example: from the screen's title, from stop to stop,
// one move a row, over every heading and cell, to the end of the named group
// round the table. Kept apart from the spec, with no VoiceOver and no
// browser: every call the walk awaits is passed in, so that
// tool/test_voiceover_web_c19.py can run it on made-up phrases and make each
// call fail in turn. The judge, the hints and the walk are I16's
// (web_tests/vo/i16_vo_walks.js, whose head says why each rule is there).
//
// NOT YET HEARD. No phrase of EXPECTED has been recorded for C19: VoiceOver
// was not run when this was written (2027-01-02). Each form is taken from a
// committed recording of the same roles in Chromium:
// - the table, its headings, its cells and its end: V06's `DataTable`
//   (docs/evidence/V06/voiceover-web.md);
// - the named group and its end: S09's good-named-group;
// - a checkbox and its state: F07;
// - a button in a heading, a checkbox in a cell, and a plain `Table` whose
//   first row is no heading are recorded nowhere. They are put together from
//   the forms above, and are the likeliest to be wrong.
// Correct them from the first recording, and say there what was heard.

import { withListener } from './listener.js';
import { speechEnd } from './speech_end.js';

/** Each example: its title, the title of its table, and its variant. */
const ABOUT = {
  'good-data-table': ['DataTable with headings in words', 'Fruit in stock', 'Material'],
  'good-table': ['Plain Table with marked headings', 'Fruit in stock', 'Widgets layer'],
  'good-sort-buttons': ['Headings with sort buttons', 'Fruit prices', 'Material'],
  'good-checkboxes': ['Checkboxes named by their row', 'Fruit to buy', 'Material'],
  'bad-values-alone': ['Values without their headings', 'Fruit in stock', 'Material'],
  'bad-no-headings': ['Headings that are only bold', 'Fruit in stock', 'Widgets layer'],
  'bad-sort-arrow-only': ['Sort shown by an arrow alone', 'Fruit prices', 'Material'],
  'bad-sort-not-a-button': ['Sort heading that is not a button', 'Fruit prices', 'Material'],
  'bad-checkboxes-no-name': ['Checkboxes with no name', 'Fruit to buy', 'Material'],
};

/** The defect each bad example states on its screen (lib/techniques/c19_data_table/c19_data_table.dart). */
const DEFECTS = {
  'bad-values-alone': 'A screen reader says only the value, "$2.00", and not what it is the price of. On Android and iOS it does not say that it is a price either.',
  'bad-no-headings': 'On the web nothing says that the bold words are column headings, so a screen reader has none to read with the values.',
  'bad-sort-arrow-only': 'Only the arrow shows which column the table is sorted by, and which way. A screen reader says neither.',
  'bad-sort-not-a-button': 'Nothing says that a heading can be pressed to sort the table: it is not a button.',
  'bad-checkboxes-no-name': 'The checkboxes have no name, so all three sound the same and nothing says which fruit each is for.',
};

/** Why an example is flagged as a custom solution: its `customSolution` there. */
const FLAGGED = {
  'good-checkboxes': 'A focus ring drawn by hand round each Checkbox, from a Focus listener and a DecoratedBox, as a checked Checkbox shows keyboard focus only with a faint tint (FL-430).',
};

/** The note such an example shows above its "Example" heading (CustomSolutionNote in lib/app/widgets.dart). */
const noteOf = (slug) => 'Custom solution: not vetted by a real-world example. '
  + 'It is tested here in isolation, with screen-reader transcripts, but has not been built into a real app '
  + `and tested in a user journey. Do not treat it as a vetted technique. Why it is flagged: ${FLAGGED[slug]}`;

export const ALL = Object.keys(ABOUT);

const PRICES = { Apples: '$2.00', Plums: '$10.00', Pears: '$0.75' };
const LEFT = { Apples: '12', Plums: '40', Pears: '3' };
const isSort = (slug) => slug.includes('sort');
const isCheckboxes = (slug) => slug.includes('checkboxes');

/** The fruits in the order of the table's rows: the sorted ones open by name. */
export const fruitsOf = (slug) => (isSort(slug) ? ['Apples', 'Pears', 'Plums'] : ['Apples', 'Plums', 'Pears']);

/**
 * The table of `slug` as rows of cells, each { role, name, inside }: what the
 * cell is, its words, and the control in it, if any. The web spec holds
 * Chromium's tree to this (c19_data_table.spec.js, through treeOf).
 */
export function tableOf(slug) {
  const sorted = slug === 'bad-sort-arrow-only' ? 'Fruit' : 'Fruit sorted ascending';
  const names = isSort(slug) ? [sorted, 'Price'] : ['Fruit', 'Price', isCheckboxes(slug) ? 'Buy' : 'Left'];
  const heading = slug === 'bad-no-headings' ? 'cell' : 'columnheader';
  const button = isSort(slug) && slug !== 'bad-sort-not-a-button';
  const words = (fruit, value) => (slug === 'bad-values-alone' ? value : `${fruit}, ${value}`);
  const third = (fruit) => {
    if (!isCheckboxes(slug)) return { role: 'cell', name: words(fruit, LEFT[fruit]) };
    const name = slug === 'good-checkboxes' ? `Buy ${fruit}` : '';
    return { role: 'cell', name, inside: 'checkbox' };
  };
  return [
    names.map((name) => ({ role: heading, name, ...(button ? { inside: 'button' } : {}) })),
    ...fruitsOf(slug).map((fruit) => [
      { role: 'cell', name: fruit },
      { role: 'cell', name: words(fruit, PRICES[fruit]) },
      ...(isSort(slug) ? [] : [third(fruit)]),
    ]),
  ];
}

const kindOf = (slug) => (slug.startsWith('good') ? 'Good' : 'Bad');

/**
 * The screen of `slug` in reading order, as "<role> <name>", two spaces
 * deeper than what it is in, with a checkbox's state after its name. The web
 * spec holds Chromium's tree to these lines, and the judge takes from them
 * what each stop is and what it is in, so that the two cannot disagree.
 */
export function treeOf(slug) {
  const [title, name, variant] = ABOUT[slug];
  return [
    'button Back',
    `heading ${title}`,
    // The scroll view the body is in is a group with no name.
    'group',
    `  text ${kindOf(slug)} example for Data table. ${variant}.`,
    ...(FLAGGED[slug] ? [`  text ${noteOf(slug)}`] : []),
    ...(DEFECTS[slug] ? [`  text Defect: ${DEFECTS[slug]}`] : []),
    '  heading Example',
    `  group ${name}`,
    '    table',
    ...tableOf(slug).flatMap((row) => [
      '      row',
      ...row.flatMap((cell) => [
        `        ${cell.role} ${cell.name}`.trimEnd(),
        ...(cell.inside ? [`          ${cell.inside} ${cell.name}`.trimEnd() + (cell.inside === 'checkbox' ? ' checked=false' : '')] : []),
      ]),
    ]),
  ];
}

/** What VoiceOver is expected to say of the cell in column `c` of row `r` (both from 0). */
function cellSpeech(slug, rows, r, c) {
  const cell = rows[r][c];
  const column = `column ${c + 1} of ${rows[0].length}`;
  const state = { button: 'button', checkbox: 'unchecked checkbox' }[cell.inside];
  // A heading is read before each value under it, where there is one. Row 1
  // is not counted aloud: V06 heard "Item column 1 of 4".
  const heading = r > 0 && rows[0][c].role === 'columnheader' ? rows[0][c].name : null;
  const place = r > 0 && c === 0 ? `row ${r + 1} of ${rows.length}` : null;
  return [place, heading, cell.name || null, state, column].filter(Boolean).join(' ');
}

/** slug -> row -> the phrase it is expected to have, in the order of the moves. */
function phrasesOf(slug) {
  const [title, name, variant] = ABOUT[slug];
  const rows = tableOf(slug);
  return {
    title: `heading level 1 ${title}`,
    about: `${kindOf(slug)} example for Data table. ${variant}.`,
    ...(FLAGGED[slug] ? { note: noteOf(slug) } : {}),
    ...(DEFECTS[slug] ? { defect: `Defect: ${DEFECTS[slug]}` } : {}),
    example: 'heading level 2 Example',
    group: `${name} group`,
    table: `table ${rows[0].length} columns, ${rows.length} rows`,
    ...Object.fromEntries(rows.flatMap((row, r) => row.map((_, c) => [`r${r + 1}c${c + 1}`, cellSpeech(slug, rows, r, c)]))),
    'table-end': 'end of table',
    'group-end': `end of ${name} group`,
  };
}

/** Each row's lists: one, of its one phrase. */
const one = (rows) => Object.fromEntries(Object.entries(rows).map(([row, phrase]) => [row, [[phrase]]]));

/**
 * slug -> row -> the lists of phrases the row may have, each the row's whole
 * speech. The rows are walked in this order, one move each.
 */
export const EXPECTED = Object.fromEntries(ALL.map((slug) => [slug, one(phrasesOf(slug))]));

/** The rows walked for `slug`, in order. */
export const rowsOf = (slug) => Object.keys(EXPECTED[slug]);

/** What the page must show after a row: the table's rows in the order they opened in, which no move changes. */
export const stateOf = (slug) => ({ rows: fruitsOf(slug).join(', ') });

// From here to heardOf: copied from web_tests/vo/i16_vo_walks.js, and there from
// f13_vo_walks.js, itself a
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
const TABLE_HELP = /To navigate the cells within this table press @VOModifier\(\), and then Up Arrow, Down Arrow, Left Arrow, or Right Arrow\./g;
const HINT_SENTENCES = [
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
  // The help for a table, with its placeholder as it was said (V06).
  TABLE_HELP,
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

/** What the stop of `row` is, the control in it, and the named things it is in, from treeOf. */
function stopOf(slug, row) {
  const cell = /^r(\d)c(\d)$/.exec(row);
  if (cell) {
    const { role, inside } = tableOf(slug)[cell[1] - 1][cell[2] - 1];
    return { is: inside ?? role, around: ['table', 'group'] };
  }
  return {
    title: { is: 'heading level 1', around: [] },
    about: { is: 'text', around: ['group'] },
    note: { is: 'text', around: ['group'] },
    defect: { is: 'text', around: ['group'] },
    example: { is: 'heading level 2', around: ['group'] },
    group: { is: 'group', around: ['group'] },
    table: { is: 'table', around: ['group'] },
    'table-end': { is: 'table', around: ['group'] },
    'group-end': { is: 'group', around: ['group'] },
  }[row];
}

// The roles a hint may name on each kind of stop. Those of a heading, a
// button, a text, a group and a checkbox are recorded in other techniques.
// V06's walk heard no "You are currently on" hint on a table or a cell, only
// TABLE_HELP: the two names here are guesses.
const ROLES = {
  'heading level 1': ['heading level 1'],
  'heading level 2': ['heading level 2'],
  button: ['button', 'button, group', 'group'],
  checkbox: ['check box', 'checkbox'],
  text: ['selectable text'],
  group: ['group'],
  table: ['table'],
  cell: ['cell', 'selectable text'],
  columnheader: ['cell', 'selectable text'],
};

/** Whether the hint `sentence` is true of `row` of `slug`. */
function fits(slug, row, sentence) {
  const { is, around } = stopOf(slug, row);
  if (sentence.startsWith('To navigate the cells within this table')) return is === 'table';
  const at = /^You are currently (?:on|in) an? (.+?)\.?$/.exec(sentence)?.[1];
  if (at !== undefined) {
    const [stop, inside] = at.split(', inside of ');
    return ROLES[is].includes(stop)
      && (inside === undefined || ['web content', 'web area', ...around].includes(inside.replace(/^an? /, '')));
  }
  const action = /^To (.+?), press /.exec(sentence)?.[1];
  if (action === undefined) return true; // the "more content" sentence
  if (action === 'click this button') return is === 'button';
  if (action === 'select or deselect this checkbox') return is === 'checkbox';
  const targets = ['group', 'table'].includes(is) ? [...around, is] : around;
  const [, verb, target] = /^(exit|interact with items in) this (.+)$/.exec(action) ?? [];
  if (verb === 'exit') return target === 'web area' || targets.includes(target);
  return verb === 'interact with items in' && targets.includes(target);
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
 * which wraps what it sends (focusBack); then one row a stop:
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

/**
 * Puts DOM focus on Back, where the walk starts. The pointer is moved away
 * first, and Back is found with its tooltip open too, as in I16's walk: with
 * the tooltip open Chromium names the button "Back" twice.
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
 * `rows` is the first cell of every row under the headings, in the page's
 * order.
 */
export const observeOf = (page) => ({
  rows: () => page.evaluate(() => [...document.querySelectorAll('[role="table"] [role="row"]')].slice(1)
    .map((row) => row.querySelector('[role="cell"]')?.textContent.trim() ?? '(no cell)').join(', ') || '(none)'),
});

/**
 * One row's record: `C19VO <browser> <slug>-<row> [verdict <status>] |
 * <heard> [<state>] (<verdict>: <reason>)`. The status is a field before the
 * separator, which tool/voiceover_web.py reads.
 */
export const rowRecord = (browser, slug, row, heard, state, judged) =>
  `C19VO ${browser} ${slug}-${row} [verdict ${judged.verdict}] | ${shownOf(heard)}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;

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
  `C19VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

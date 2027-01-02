// The walk of web_tests/vo/s07_landmarks_regions_vo.spec.js and how it judges
// what VoiceOver says of the page each example opens: from the title, from
// stop to stop, one move a row, to the page's last line of text. Kept apart
// from the spec, with no VoiceOver and no browser: every call the walk awaits
// is passed in, so that tool/test_voiceover_web_s07.py can run it on made-up
// phrases. The walk, the judge and the hints are I16's
// (web_tests/vo/i16_vo_walks.js, which says how a row is listened to, closed
// and judged), with S07's pages, rows and roles.
//
// NOT RECORDED YET. No walk of S07 has been made with VoiceOver, and there is
// no transcript. Only some of the phrases of EXPECTED were heard on other
// pages: a heading, a text, a button and a field, and "navigation" and "end
// of ... navigation" (I15, I16). Those of the other landmarks, listed in
// NOT_HEARD, are guesses in the same form. The first recording shows what
// VoiceOver does say: where a guess was wrong, the phrase it did say goes in
// its place, after someone has looked at whether it is right, and NOT_HEARD
// goes.

import { withListener } from './listener.js';
import { speechEnd } from './speech_end.js';

export const ALL = ['good-page', 'good-named-regions', 'good-form',
  'bad-no-landmarks', 'bad-main-round-all', 'bad-same-name', 'bad-form-no-name'];

/** The title of the page each example opens. */
export const TITLES = {
  'good-page': 'Fern Library',
  'good-named-regions': 'Visit us',
  'good-form': 'Suggestions',
  'bad-no-landmarks': 'Fern Library',
  'bad-main-round-all': 'Fern Library',
  'bad-same-name': 'Visit us',
  'bad-form-no-name': 'Suggestions',
};

/** A line of text that only the page with this title has. */
export const TEXTS = {
  'Fern Library': 'Three new books came in this week.',
  'Visit us': 'Bus 12 stops at the door.',
  Suggestions: 'Sent: 0',
};

const inside = (landmark, lines) => [landmark, ...lines.map((l) => `  ${l}`)];
const NAVIGATION = ['button Events', 'button Contact'];
const BOOKS = ['heading New books', `text ${TEXTS['Fern Library']}`, 'button Reserve a book', 'text Reserved: 0'];
const HOURS = ['heading Opening hours', 'text Monday to Friday, 9 to 5.'];
const WAY = ['heading Getting here', `text ${TEXTS['Visit us']}`];
const FOOTER = ['text Fern Library, founded in 1921.'];
const FORM = ['heading Suggest a book', 'textbox Title', 'textbox Author', 'button Send', `text ${TEXTS.Suggestions}`];

/** What is under the app bar in `slug`. */
const bodyOf = (slug) => ({
  'good-page': [...inside('navigation', NAVIGATION), ...inside('main', BOOKS), ...inside('complementary', HOURS), ...inside('contentinfo', FOOTER)],
  // The defect: the same, in no landmark.
  'bad-no-landmarks': [...NAVIGATION, ...BOOKS, ...HOURS, ...FOOTER],
  'bad-main-round-all': [...inside('navigation', NAVIGATION), ...BOOKS],
  'good-named-regions': inside('main', [...inside('region Opening hours', HOURS), ...inside('region Getting here', WAY)]),
  // The defect: one name for both.
  'bad-same-name': inside('main', [...inside('region Details', HOURS), ...inside('region Details', WAY)]),
  'good-form': inside('main', inside('form Suggest a book', FORM)),
  // The defect: no name. Chromium's own tree still says "form"; the web spec
  // has what that is worth.
  'bad-form-no-name': inside('main', inside('form', FORM)),
}[slug]);

/**
 * The page of `slug` in reading order, as "<role> <name>", two spaces deeper
 * than what it is in. The web spec holds Chromium's tree to these lines
 * (s07_landmarks_regions.spec.js), and the judge takes from them what each
 * stop is and what it is in, so that the two cannot disagree.
 */
export function treeOf(slug) {
  const bar = ['button Back', `heading ${TITLES[slug]}`];
  // The scroll view the body is in is a group with no name.
  const body = inside('group', bodyOf(slug));
  // The defect of bad-no-landmarks: no banner either.
  if (slug === 'bad-no-landmarks') return [...bar, ...body];
  // The defect of bad-main-round-all: the app bar is in the main landmark too,
  // and a header in that one is no banner. Chromium calls it "sectionheader".
  if (slug === 'bad-main-round-all') return inside('main', [...inside('sectionheader', bar), ...body]);
  return [...inside('banner', bar), ...body];
}

// The rows of each page: row -> [its phrase, the line of treeOf its stop is,
// which of the lines that are the same]. An `-end` row is the way out of a
// landmark.
const NAV_ROWS = { nav: ['navigation', 'navigation'], events: ['Events button', 'button Events'],
  contact: ['Contact button', 'button Contact'], 'nav-end': ['end of navigation', 'navigation'] };
const BOOK_ROWS = { books: ['heading level 2 New books', 'heading New books'], news: [TEXTS['Fern Library'], `text ${TEXTS['Fern Library']}`],
  reserve: ['Reserve a book button', 'button Reserve a book'], count: ['Reserved: 0', 'text Reserved: 0'] };
const HOUR_ROWS = { hours: ['heading level 2 Opening hours', 'heading Opening hours'],
  'hours-text': ['Monday to Friday, 9 to 5.', 'text Monday to Friday, 9 to 5.'] };
const WAY_ROWS = { way: ['heading level 2 Getting here', 'heading Getting here'], 'way-text': [TEXTS['Visit us'], `text ${TEXTS['Visit us']}`] };
const FORM_ROWS = { heading: ['heading level 2 Suggest a book', 'heading Suggest a book'], title: ['Title edit text', 'textbox Title'],
  author: ['Author edit text', 'textbox Author'], send: ['Send button', 'button Send'], count: [TEXTS.Suggestions, `text ${TEXTS.Suggestions}`] };
const FOOTER_ROWS = { 'footer-text': ['Fern Library, founded in 1921.', FOOTER[0]] };
// The walk starts on Back, in the banner, so only the way out of it is a row.
const BANNER_END = { 'banner-end': ['end of banner', 'banner'] };
const MAIN = { main: ['main', 'main'] };
const MAIN_END = { 'main-end': ['end of main', 'main'] };
const regions = (hours, way) => ({
  ...MAIN,
  'hours-region': [`${hours} region`, `region ${hours}`], ...HOUR_ROWS, 'hours-end': [`end of ${hours} region`, `region ${hours}`],
  'way-region': [`${way} region`, `region ${way}`, hours === way ? 1 : 0], ...WAY_ROWS,
});

const ROWS = {
  'good-page': { ...NAV_ROWS, ...MAIN, ...BOOK_ROWS, ...MAIN_END,
    aside: ['complementary', 'complementary'], ...HOUR_ROWS, 'aside-end': ['end of complementary', 'complementary'],
    footer: ['content information', 'contentinfo'], ...FOOTER_ROWS },
  'good-named-regions': regions('Opening hours', 'Getting here'),
  'good-form': { ...MAIN, form: ['Suggest a book form', 'form Suggest a book'], ...FORM_ROWS },
  // The defect: no landmark, going in or coming out.
  'bad-no-landmarks': { events: NAV_ROWS.events, contact: NAV_ROWS.contact, ...BOOK_ROWS, ...HOUR_ROWS, ...FOOTER_ROWS },
  // The defect: no "main" between the navigation and the content. The walk
  // starts on Back, inside the landmark, so its own stop is before the start.
  'bad-main-round-all': { ...NAV_ROWS, ...BOOK_ROWS },
  // The defect: the same name twice.
  'bad-same-name': regions('Details', 'Details'),
  // The defect: the form is no stop. Its heading comes straight after "main".
  'bad-form-no-name': { ...MAIN, ...FORM_ROWS },
};
// Two have no banner: bad-no-landmarks, and bad-main-round-all, where the way
// out of the header is guessed to be no stop.
const NO_BANNER = ['bad-no-landmarks', 'bad-main-round-all'];
for (const slug of ALL) {
  ROWS[slug] = { 'page-title': [`heading level 1 ${TITLES[slug]}`, `heading ${TITLES[slug]}`],
    ...(NO_BANNER.includes(slug) ? {} : BANNER_END), ...ROWS[slug] };
}

/** The phrases that no recording of any technique holds on a Flutter page: guesses, until S07 is recorded. */
export const NOT_HEARD = ['end of banner', 'main', 'end of main', 'complementary', 'end of complementary', 'content information', 'end of navigation',
  'Opening hours region', 'end of Opening hours region', 'Getting here region', 'Details region', 'end of Details region', 'Suggest a book form'];

/**
 * slug -> row -> the lists of phrases the row may have, each the row's whole
 * speech. The rows are walked in this order, one move each.
 */
export const EXPECTED = Object.fromEntries(ALL.map((slug) =>
  [slug, Object.fromEntries(Object.entries(ROWS[slug]).map(([row, [phrase]]) => [row, [[phrase]]]))]));

/** The rows walked for `slug`, in order. */
export const rowsOf = (slug) => Object.keys(EXPECTED[slug]);

/** What the page must show after a row: the example's page, which no move leaves. */
export const stateOf = (slug) => ({ page: TITLES[slug] });

// From here to heardOf: copied from web_tests/vo/i16_vo_walks.js, with one more
// hint, that of a text field: "To enter text in this field, type."

/**
 * VoiceOver's own hints, which it reads after a pause on an element: where
 * the cursor is ("You are currently on a button, inside of web content.",
 * "You are currently in a group."), and how to act on it ("To click this
 * button, press Control-Option-Space."). Each is matched as a whole
 * sentence, so that only the hint is removed from a phrase and any speech
 * before or after it in the same phrase is still judged (Codex, round 4).
 */
const HINT_SENTENCES = [
  // Where the cursor is, in its exact shape: the role VoiceOver names (its
  // multi-word roles first, then one word, or a heading's level), and where it is ("inside of web content"),
  // with or without its full stop. Bounded, so that page speech after a hint
  // with no full stop is kept, and the hint's role word never lends a role
  // to it (Codex, review round 5 of C09, and the C11 check after it).
  /You are currently (?:on|in) (?:a|an) (?:heading level \d|(?:radio|pop up|menu|toggle|disclosure triangle|tab) button|(?:secure )?text field|search (?:field|text field)|check ?box|selectable (?:text|list item)|content information|combo box|list box|menu (?:item|bar)|tab group|web (?:area|content)|alert dialog|[a-z]+)(?:, \d+ of \d+)?(?:, group)?(?:, inside of (?:a |an )?(?:web content|web area|dialog|alert dialog|group|[a-z]+))?\.?/g,
  // How to act, up to the exact key command, so that speech after a
  // command with no full stop is kept (Codex, review round 5 of C09).
  // A list's hint has two commands (S08, docs/evidence/probes/s08/voiceover-web-round4-fail.log.txt).
  /\bTo [^.,]+, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?(?: or Control-Option(?:-[A-Za-z]+)+(?: Arrow)?)?\.?/g,
  /\bTo enter text in this field, type\.?/g,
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

/** What the stop of `row` is and the landmarks and group it is in, from treeOf. */
function stopOf(slug, row) {
  const [, line, nth = 0] = ROWS[slug][row];
  const lines = treeOf(slug).map((l) => ({ depth: l.search(/\S/), text: l.trim() }));
  const at = lines.map(({ text }, i) => (text === line ? i : -1)).filter((i) => i >= 0)[nth];
  const around = [];
  for (let i = at - 1, { depth } = lines[at]; i >= 0; i--) {
    if (lines[i].depth >= depth) continue;
    ({ depth } = lines[i]);
    around.push(lines[i].text.split(' ')[0]);
  }
  return { is: lines[at].text.split(' ')[0], level: line === `heading ${TITLES[slug]}` ? 1 : 2, around };
}

// The roles a hint may name on each kind of stop. Recorded elsewhere: those of
// a heading, a button, a text, a field and the navigation. Of the other
// landmarks no hint was recorded: a hint is held to name the landmark's own
// role, in VoiceOver's words.
const LANDMARKS = { banner: 'banner', navigation: 'navigation', main: 'main', complementary: 'complementary', contentinfo: 'content information', region: 'region', form: 'form' };
const ROLES = {
  button: ['button', 'button, group', 'group'],
  text: ['selectable text'],
  textbox: ['text field'],
  ...Object.fromEntries(Object.entries(LANDMARKS).map(([role, said]) => [role, [said]])),
};

/** Whether the hint `sentence` is true of `row` of `slug`. */
function fits(slug, row, sentence) {
  const { is, level, around } = stopOf(slug, row);
  const named = (role) => LANDMARKS[role] ?? role;
  const at = /^You are currently (?:on|in) an? (.+?)\.?$/.exec(sentence)?.[1];
  if (at !== undefined) {
    const [stop, within] = at.split(', inside of ');
    return (is === 'heading' ? [`heading level ${level}`] : ROLES[is]).includes(stop)
      && (within === undefined || ['web content', 'web area', ...around.map(named)].includes(within.replace(/^an? /, '')));
  }
  if (/^To enter text in this field/.test(sentence)) return is === 'textbox';
  const action = /^To (.+?), press /.exec(sentence)?.[1];
  if (action === undefined) return true; // the "more content" sentence
  if (action === 'click this button') return is === 'button';
  // What the stop is in, and a landmark on its own stops.
  const targets = [...around, ...(is in LANDMARKS ? [is] : [])].map(named);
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
 * which wraps what it sends (openPage, focusBack); then one row a stop:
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
    // One more read. Not quiet(1, 1): that makes none if the clock ticks as it begins (wave 8's notes).
    const finished = () => end.finished(() => ear.quiet(20, 20));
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

/** Opens the page of `slug`: a real click, which also puts keyboard focus in the page. */
export async function openPage(page, slug, command) {
  const button = page.locator(`[flt-semantics-identifier="s07-${slug}-open"]`);
  await command(() => button.click(LOOKUP))();
  await page.getByText(TEXTS[TITLES[slug]], { exact: true }).waitFor(LOOKUP);
}

/**
 * Puts DOM focus on Back, where the walk starts. While Back's tooltip is open
 * Chromium names the button "Back" twice (I16's first recording lost three
 * attempts to that), so the pointer is moved away first, and Back is found
 * with its tooltip open too. It is found before the command, so that the
 * command is sent when it is noted.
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
 * `page` says which of the pages has its line of text in Flutter's semantics
 * elements, and nothing of what else is there: the web spec's tree check
 * (s07_landmarks_regions.spec.js) is for that.
 */
export const observeOf = (page) => ({
  page: () => page.evaluate((texts) => {
    const shown = Object.keys(texts).filter((name) =>
      [...document.querySelectorAll('flt-semantics')].some((e) => e.textContent.trim() === texts[name]));
    return shown.join(' and ') || '(none)';
  }, TEXTS),
});

/**
 * One row's record: `S07VO <browser> <slug>-<row> [verdict <status>] |
 * <heard> [<state>] (<verdict>: <reason>)`. The status is a field before the
 * separator, which tool/voiceover_web.py reads.
 */
export const rowRecord = (browser, slug, row, heard, state, judged) =>
  `S07VO ${browser} ${slug}-${row} [verdict ${judged.verdict}] | ${shownOf(heard)}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;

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
  `S07VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

// The walk of web_tests/vo/c15_menubar_vo.spec.js and how it judges what
// VoiceOver says of a menu bar. Kept apart from the spec, with no VoiceOver
// and no browser: every call the walk awaits is passed in, so that
// tool/test_voiceover_web_c15.py can run it on made-up phrases and make each
// call fail in turn. The judge and the walk are I16's
// (web_tests/vo/i16_vo_walks.js, whose head says why each rule is there).
//
// NOT YET RECORDED. No phrase of EXPECTED has been heard. Each is a forecast
// from the web tree and from what VoiceOver says of the same roles and
// states in other recordings ("Shipping expanded button", C05; "Date
// button", C14). The first recording decides them: a form that was not heard
// is to be taken out, and one that was heard and is right put in.
//
// The walk starts with DOM focus on Share. In the good examples F10 opens
// File, the Down arrow goes to New and Export, and Escape closes the menus
// and goes back to Share. In the bad ones F10 must do nothing and VoiceOver
// say nothing. Then, in every example, DOM focus is put on File and
// VoiceOver's own command (VO-Space) opens it, as a VoiceOver user does.
//
// What differs from I16's:
// - A row can have more than one list, and a list two phrases. What was heard
//   is surely wrong once it is the beginning of no list.
// - F10's list in the bad examples is empty: any page speech is wrong at
//   once, and silence is right. That VoiceOver was being read is shown by the
//   rows after it, which must be heard for the run to pass.
// - What the page shows is read in one call and has two parts, the control
//   with DOM focus and the open menus. Either can be wrong.
// - Every stop is a button, in a group, so a hint is held to the same few
//   claims in every row (fits).
import { withListener } from './listener.js';
import { speechEnd } from './speech_end.js';
import { HINT_SENTENCES, abortReason, heardOf, isNotification, mixedNotification, speech } from './i16_vo_walks.js';

export const GOOD = ['good-shortcut', 'good-accelerators'];
export const ALL = [...GOOD, 'bad-no-shortcut', 'bad-accelerators-only'];

const both = (words) => [[`Plan menus group ${words}`], [words], ['Plan menus group', words]];

const SCREEN_READER = {
  // DOM focus goes into the named group: VoiceOver may say the group first.
  file: both('File collapsed button'),
  opened: [['File expanded button']],
};
const KEYBOARD = {
  f10: both('File expanded button'),
  new: [['New button']],
  // Focus on Export opens its menu: the state can be read before or after.
  export: [['Export expanded button'], ['Export collapsed button'], ['Export collapsed button', 'Export expanded button']],
  escape: [['Share button']],
};

/** slug -> row -> the lists of phrases the row may have, each the row's whole speech. */
export const EXPECTED = {
  ...Object.fromEntries(GOOD.map((slug) => [slug, { ...KEYBOARD, ...SCREEN_READER }])),
  // The defect, with the browser reporting the Mac it runs on: F10 is
  // nothing, so nothing is said.
  'bad-no-shortcut': { f10: [[]], ...SCREEN_READER },
  'bad-accelerators-only': { f10: [[]], ...SCREEN_READER },
};

/** The rows walked for `slug`, in order. */
export const rowsOf = (slug) => Object.keys(EXPECTED[slug]);

/** What the page must show after each row: the control with DOM focus, and the open menus. */
export const STOPS = {
  f10: { focus: 'file', menus: 'file' },
  new: { focus: 'new', menus: 'file' },
  export: { focus: 'export', menus: 'file, export' },
  escape: { focus: 'next', menus: 'none' },
  file: { focus: 'file', menus: 'none' },
  opened: { focus: 'file', menus: 'file' },
};
export const stateOf = (slug, row) => (row === 'f10' && !GOOD.includes(slug) ? { focus: 'next', menus: 'none' } : STOPS[row]);

/**
 * Whether the hint `sentence` is true of the walk's stops. Each is a button
 * in Flutter's own group: Share and File in the scroll view's, New and Export
 * in the menu's. None is a menu item or a pop-up button (FL-023, FL-775) and
 * none has a place in a set, so a hint that says so is wrong: the page is not
 * what this technique says it is. The forms are those recorded on buttons
 * ("button, group", S06; "group", C11). The keys a hint names are not judged.
 */
function fits(sentence) {
  const at = /^You are currently (?:on|in) an? (.+?)\.?$/.exec(sentence)?.[1];
  if (at !== undefined) {
    const [stop, inside] = at.split(', inside of ');
    return ['button', 'button, group', 'group'].includes(stop)
      && (inside === undefined || ['web content', 'web area', 'group'].includes(inside.replace(/^an? /, '')));
  }
  const action = /^To (.+?), press /.exec(sentence)?.[1];
  // No action: "Press ... to bring up the more content menu.", which says nothing of the stop.
  return action === undefined || ['click this button', 'exit this web area', 'exit this group', 'interact with items in this group'].includes(action);
}

/**
 * The first hint sentence in `phrases` that is not true of the row, or null.
 * One before the row's own words can be the row before's and is let be, but
 * not in a row with no words of its own, where the cursor must stay on Share.
 */
function strayHint(lists, phrases) {
  let own = lists.every((l) => l.length === 0);
  for (const phrase of phrases.filter((p) => !isNotification(p))) {
    for (const { 0: sentence, index } of HINT_SENTENCES.flatMap((re) => [...phrase.matchAll(re)])) {
      if (!fits(sentence) && (own || speech(phrase.slice(0, index)) !== '')) return sentence;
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
const incomplete = (reason) => ({ verdict: 'incomplete', reason });
const SPOILED = { verdict: 'incomplete-notification', reason: 'a notification was read together with page speech, record again' };
const shownLists = (lists) => lists.map((l) => JSON.stringify(l)).join(' or ');
const shownOf = (phrases) => phrases.join(' / ') || '(nothing new)';

/**
 * What is already final in the phrases heard at `row` of `slug`, however it
 * goes on: wrong, with its reason, or null. A phrase in which a notification
 * was read together with page speech cannot be judged, so it is set aside,
 * and the clean page speech before and after it is judged all the same: wrong
 * if there is no list that it is, in order, part of and that what came before
 * the first such phrase is the beginning of, or if a hint is not true of the
 * row (strayHint). Phrases added later change none of these.
 */
function finalWrong(slug, row, phrases) {
  const lists = EXPECTED[slug]?.[row];
  if (!lists) return wrong(`no expected speech for ${slug} ${row}`);
  const mixed = (p) => mixedNotification([p]) !== null;
  const unmixed = phrases.filter((p) => !mixed(p));
  const clean = heardOf(unmixed);
  const stray = clean.find((p) => !lists.some((l) => l.includes(p)));
  if (stray !== undefined) return wrong(`"${stray}" is in none of ${shownLists(lists)}`);
  const first = phrases.findIndex(mixed);
  const before = heardOf(first === -1 ? phrases : phrases.slice(0, first));
  if (!lists.some((l) => isPart(clean, l) && isPrefix(before, l))) return wrong(`expected ${shownLists(lists)}`);
  const hint = strayHint(lists, unmixed);
  return hint ? wrong(`a hint that is not true of the row: "${hint}"`) : null;
}

/**
 * The verdict on a row that has not closed: wrong where finalWrong says so,
 * and otherwise incomplete, since missing speech is judged only when the row
 * closes (judge).
 */
export function judgeSoFar(slug, row, phrases) {
  return finalWrong(slug, row, phrases) ?? incomplete(`the row did not close: ${shownOf(phrases)}`);
}

/** Whether `phrase` holds something said and none of the page's speech. */
const onlyHint = (phrase) => phrase !== '' && speech(phrase) === '';
/** The hint sentences in `phrase`: a notification can hold one of its own. */
const hintsIn = (phrase) => (isNotification(phrase) ? [] : HINT_SENTENCES.flatMap((re) => phrase.match(re) ?? []));

/**
 * The verdict on what was heard at `row` of `slug`, once the row has closed.
 * `before` is the last phrase read before its action: where it is a hint that
 * this stop gives too, the stop's words can have been said and lost between
 * two reads, and the same hint after them looks like no change.
 */
export function judge(slug, row, heard, before = '') {
  const final = finalWrong(slug, row, heard);
  if (final) return final;
  if (mixedNotification(heard)) return SPOILED;
  const lists = EXPECTED[slug][row];
  if (lists.some((l) => same(l, heardOf(heard)))) return { verdict: 'right', reason: 'as expected' };
  if (heard.length > 0 && heard.every(onlyHint)) return incomplete('only a hint or a notification was heard, record again');
  if (heard.length === 0 && onlyHint(before) && hintsIn(before).length > 0 && hintsIn(before).every(fits)) {
    return incomplete('nothing new was heard after a hint that this stop gives too, record again');
  }
  return wrong(`${heardOf(heard).length === 0 ? 'nothing was heard; ' : ''}expected ${shownLists(lists)}`);
}

/** Wrong at the first part of what the page showed, `seen`, that is not the one stateOf gives, or null. */
export function judgeState(slug, row, seen) {
  const expected = stateOf(slug, row);
  for (const [name, value] of Object.entries(seen)) {
    if (value !== expected[name]) return wrong(`${name}: ${JSON.stringify(value)}, expected ${JSON.stringify(expected[name])}`);
  }
  return null;
}

/**
 * A row's verdict from its speech's and what the page showed, `seen`: wrong
 * if either is wrong; and while a part has not been read nothing better than
 * incomplete.
 */
export function rowVerdict(slug, row, judged, seen) {
  if (judged.verdict === 'wrong') return judged;
  const state = judgeState(slug, row, seen);
  if (state) return state;
  if (judged.verdict === 'incomplete-notification' || Object.keys(stateOf(slug, row)).every((name) => name in seen)) return judged;
  return incomplete(`the row did not end: speech ${judged.verdict}, the page not read`);
}

/**
 * The verdict on a row that closed with `heard` and `judged`, after which
 * `late` was said. Late speech can only make it worse: wrong where the two
 * together are, and otherwise, for a right row, incomplete where a
 * notification was read together with page speech. A row that closed in
 * silence and then heard a hint without the stop's words is what it would
 * have been had the hint come in time.
 */
export function lateVerdict(slug, row, heard, judged, late) {
  if (heard.length === 0 && late.every(onlyHint) && late.some((p) => hintsIn(p).length > 0)) return judge(slug, row, late);
  if (late.length === 0 || judged.verdict === 'wrong') return judged;
  const final = finalWrong(slug, row, [...heard, ...late]);
  if (final) return { ...final, reason: `said after the row closed: ${final.reason}` };
  return judged.verdict === 'right' && mixedNotification(late) ? SPOILED : judged;
}

/** How a phrase said after its row's closing read is shown in a record, and the one that stood before a silent row's action. */
const LATE = '[late] ';
const BEFORE = '[before] ';

/** What is held for a row until it is printed: a wrong or spoiled verdict as it is, anything else incomplete. */
const heldOf = (judged) => (judged.verdict === 'wrong' || judged.verdict === 'incomplete-notification'
  ? judged
  : incomplete(`the walk did not end: ${judged.reason}`));

/** How long a row is listened for from the end of its action. */
const LISTEN_MS = 3000;

/**
 * The walk of one example: `start` puts DOM focus on Share, then one row an
 * action of `actions`, by the row's name, listened to by listener.js for
 * three seconds from its end, and then `observe()`, which gives what the page
 * shows (stateOf's parts). After each command comes speech_end.js's wait. The
 * row's verdict so far is held before its action, on every phrase, late ones
 * too, when the row closes and when the page has been read. A row is printed
 * inside the next row's action, before it is sent, or once the listener has
 * stopped: only then can nothing more be heard of it. So whatever throws
 * after something wrong, the attempt's afterEach prints it (vo_attempts.js),
 * and a passing retry cannot hide it. Returns [row, verdict] pairs.
 * `readPhrase`, `wait` and `now` are listener.js's, `note` is speech_end.js's.
 */
export async function walk({ browser, slug, log, start, actions, observe, readPhrase, wait, now = Date.now, note }) {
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
    await end.command(start)();
    await finished();
    for (const row of rowsOf(slug)) {
      const heard = [];
      const late = [];
      let seen = {};
      let before = ''; // the last phrase read before the action
      let closed = null; // the verdict on the row's speech as it closed
      const verdict = () => rowVerdict(slug, row, closed ? lateVerdict(slug, row, heard, closed, late) : judgeSoFar(slug, row, [...heard, ...late]), seen);
      const recordOf = (judged) => {
        const silent = heard.length === 0 && before !== '' ? [BEFORE + before, ...(late.length === 0 ? [shownOf([])] : [])] : [];
        return rowRecord(browser, slug, row, [...silent, ...heard, ...late.map((p) => LATE + p)], seen, judged);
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
        return actions[row]();
      }), LISTEN_MS);
      closed = judge(slug, row, heard, before);
      hold();
      seen = await observe();
      hold();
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

/** One row's record, as tool/voiceover_web.py reads it. */
export const rowRecord = (browser, slug, row, heard, seen, judged) =>
  `C15VO ${browser} ${slug}-${row} [verdict ${judged.verdict}] | ${shownOf(heard)} [${Object.entries(seen).map(([k, v]) => `${k}: ${v}`).join('; ')}] (${judged.verdict}: ${judged.reason})`;

/** The record of an attempt that stopped, with why in fixed words. */
export const abortedRecord = (browser, slug, error) => `C15VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

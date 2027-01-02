// The walk of web_tests/vo/s18_pronunciation_vo.spec.js and how it judges what
// VoiceOver says of each example: from the Back button, one move a row, to the
// example's text, the last thing on the screen. Kept apart from the spec, with
// no VoiceOver and no browser: every call the walk awaits is passed in, so
// that tool/test_voiceover_web_s18.py can run it on made-up phrases and make
// each call fail in turn. The judge and the walk are I16's
// (web_tests/vo/i16_vo_walks.js, whose head says why each rule is there), as
// C15 has them, for rows of one phrase each.
//
// NOT YET RECORDED. No phrase of EXPECTED has been heard. Each is the page's
// own words, with the roles that other recordings have on headings and plain
// texts. The least certain is the tile's, whose element has two lines. A
// phrase that the first recording hears otherwise is to be looked at, and put
// here if it is right.
//
// The walk judges words, and a marked code has the same words as an unmarked
// one (FL-020), so good-spelled-code and bad-unmarked must read alike. How
// they sound is not in VoiceOver's last phrase.
import { withListener } from './listener.js';
import { speechEnd } from './speech_end.js';
import { HINT_SENTENCES, abortReason, isNotification, mixedNotification, speech } from './i16_vo_walks.js';

/** The screen above the example: its title, what it is, its defect, and the "Example" heading. */
const above = (good, title, variant, defect) => ({
  title: `heading level 1 ${title}`,
  about: `${good ? 'Good' : 'Bad'} example for Pronunciation. ${variant}.`,
  ...(defect ? { defect: `Defect: ${defect}` } : {}),
  example: 'heading level 2 Example',
});

/** slug -> row -> the one phrase that is right there, in the order of the moves, VoiceOver's hints left out. */
export const EXPECTED = {
  'good-spelled-code': { ...above(true, 'Code read by character', 'Widgets layer'), text: 'Your code is 2525.' },
  'good-card-tile': { ...above(true, 'Card number in a list tile', 'Material'), text: 'Payment card Ending in 2525' },
  'good-pronunciation': {
    ...above(true, 'Pronunciation after the word', 'Widgets layer'),
    text: 'Bass (pronounced “base”) workshop',
  },
  // The same words as the good example's: the defect is not in them.
  'bad-unmarked': {
    ...above(false, 'Code not marked', 'Widgets layer', 'A screen reader is not told to read the code character by character.'),
    text: 'Your code is 2525.',
  },
  // The defect: the respelling, and not "JSON".
  'bad-respelled': {
    ...above(false, 'Word respelled for speech', 'Widgets layer', 'Assistive technology is given “Jason”, not the word shown.'),
    text: 'The file is in Jason format.',
  },
  // The defect: no pronunciation.
  'bad-ambiguous': {
    ...above(false, 'Pronunciation not given', 'Widgets layer', 'Nothing says which “bass” is meant, the fish or the low sound.'),
    text: 'Bass workshop',
  },
};

export const ALL = Object.keys(EXPECTED);

/** The rows walked for `slug`, in order. */
export const rowsOf = (slug) => Object.keys(EXPECTED[slug]);

/** What the page's one level 1 heading must say after every row: no move leaves the page. */
export const titleOf = (slug) => EXPECTED[slug].title.replace('heading level 1 ', '');

/**
 * Whether the hint `sentence` is true of the stop of `row`: a heading or a
 * plain text, the title in the web page and the rest in the scroll view's
 * group, which has no name. The keys a hint names are not judged.
 */
function fits(row, sentence) {
  const role = { title: 'heading level 1', example: 'heading level 2' }[row] ?? 'selectable text';
  const around = ['web content', 'web area', ...(row === 'title' ? [] : ['group'])];
  const at = /^You are currently (?:on|in) an? (.+?)\.?$/.exec(sentence)?.[1];
  if (at !== undefined) {
    const [stop, inside] = at.split(', inside of ');
    return stop === role && (inside === undefined || around.includes(inside.replace(/^an? /, '')));
  }
  const action = /^To (.+?), press /.exec(sentence)?.[1];
  // No action: "Press ... to bring up the more content menu.", which says nothing of the stop.
  if (action === undefined) return true;
  const [, target] = /^(?:exit|interact with items in) this (.+)$/.exec(action) ?? [];
  return around.includes(target);
}

/**
 * The first hint sentence in `phrases` that is not true of the row, or null:
 * in the phrase that has the row's own words, before them or after, and in any
 * later one. One in an earlier phrase can be the row before's.
 */
function strayHint(row, phrases) {
  let own = false;
  for (const phrase of phrases.filter((p) => !isNotification(p))) {
    own ||= speech(phrase) !== '';
    const stray = own && HINT_SENTENCES.flatMap((re) => phrase.match(re) ?? []).find((sentence) => !fits(row, sentence));
    if (stray) return stray;
  }
  return null;
}

const wrong = (reason) => ({ verdict: 'wrong', reason });
const incomplete = (reason) => ({ verdict: 'incomplete', reason });
const SPOILED = { verdict: 'incomplete-notification', reason: 'a notification was read together with page speech, record again' };
const shownOf = (phrases) => phrases.join(' / ') || '(nothing new)';

/**
 * The page's speech in `phrases`, hints taken out, phrases with none dropped.
 * A full stop that joins a hint to `own`, the row's words, is not the page's.
 */
const said = (own, phrases) => phrases.map((phrase) => {
  const words = speech(phrase);
  return words !== phrase && words === `${own}.` ? own : words;
}).filter((p) => p !== '');

/**
 * What is already final in the phrases heard at `row` of `slug`, however it
 * goes on: wrong, with its reason, or null. A phrase in which a notification
 * was read together with page speech cannot be judged, so it is set aside,
 * and the rest is judged all the same: wrong if it has anything but the row's
 * one phrase, if it has that twice, or if a hint is not true of the row
 * (strayHint). Phrases added later change none of these.
 */
function finalWrong(slug, row, phrases) {
  const own = EXPECTED[slug]?.[row];
  if (own === undefined) return wrong(`no expected speech for ${slug} ${row}`);
  const unmixed = phrases.filter((p) => mixedNotification([p]) === null);
  const clean = said(own, unmixed);
  if (clean.length > 1 || clean.some((p) => p !== own)) return wrong(`expected "${own}" once and nothing else`);
  const hint = strayHint(row, unmixed);
  return hint ? wrong(`a hint that is not true of the row: "${hint}"`) : null;
}

/**
 * The verdict on a row that has not closed: wrong where finalWrong says so,
 * and otherwise incomplete, since missing speech is judged only when the row
 * closes (judge).
 */
export const judgeSoFar = (slug, row, phrases) => finalWrong(slug, row, phrases)
  ?? incomplete(`the row did not close: ${shownOf(phrases)}`);

/** Whether `phrase` holds something said and none of the page's speech. */
const onlyHint = (phrase) => phrase !== '' && speech(phrase) === '';
/** The hint sentences in `phrase`: a notification can hold one of its own. */
const hintsIn = (phrase) => (isNotification(phrase) ? [] : HINT_SENTENCES.flatMap((re) => phrase.match(re) ?? []));

/**
 * The verdict on what was heard at `row` of `slug`, once the row has closed.
 * `before` is the last phrase read before its move: where it is a hint that
 * this stop gives too, the stop's words can have been said and lost between
 * two reads, and the same hint after them looks like no change.
 */
export function judge(slug, row, heard, before = '') {
  const final = finalWrong(slug, row, heard);
  if (final) return final;
  if (mixedNotification(heard)) return SPOILED;
  if (said(EXPECTED[slug][row], heard).length === 1) return { verdict: 'right', reason: 'as expected' };
  if (heard.length > 0) return incomplete('only a hint or a notification was heard, record again');
  if (onlyHint(before) && hintsIn(before).length > 0 && hintsIn(before).every((hint) => fits(row, hint))) {
    return incomplete('nothing new was heard after a hint that this stop gives too, record again');
  }
  return wrong(`nothing was heard; expected "${EXPECTED[slug][row]}"`);
}

/**
 * A row's verdict from its speech's and `title`, the page's title read after
 * it: wrong if either is wrong; and while the title has not been read (null)
 * nothing better than incomplete.
 */
export function rowVerdict(slug, judged, title) {
  if (judged.verdict === 'wrong') return judged;
  if (title !== null && title !== titleOf(slug)) return wrong(`title: ${JSON.stringify(title)}, expected ${JSON.stringify(titleOf(slug))}`);
  if (title !== null || judged.verdict === 'incomplete-notification') return judged;
  return incomplete(`the row did not end: speech ${judged.verdict}, the title not read`);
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

/** How a phrase said after its row's closing read is shown in a record, and the one that stood before a silent row's move. */
const LATE = '[late] ';
const BEFORE = '[before] ';

/** What is held for a row until it is printed: a wrong or spoiled verdict as it is, anything else incomplete. */
const heldOf = (judged) => (judged.verdict === 'wrong' || judged.verdict === 'incomplete-notification'
  ? judged
  : incomplete(`the walk did not end: ${judged.reason}`));

/** How long a row is listened for from the end of its move. */
const LISTEN_MS = 3000;

/**
 * The walk of one example: each of `start`, called with `command`, which wraps
 * what it sends, and the last of which puts DOM focus on Back, whose speech is
 * no row's (i16_vo_walks.js's focusBack); then one row a stop: `move()`,
 * listened to by listener.js for three seconds from its end, and then
 * `readTitle()`. After each command comes speech_end.js's wait. The row's
 * verdict so far is held before its move, on every phrase, late ones too,
 * when the row closes, silence included and before anything else is awaited,
 * and when the title has been read. A row is printed inside the next row's
 * action, before its move, or once the listener has stopped: only then can
 * nothing more be heard of it. So whatever throws after something wrong, the
 * attempt's afterEach prints it (vo_attempts.js), and a passing retry cannot
 * hide it. Returns [row, verdict] pairs. `readPhrase`, `wait` and `now` are
 * listener.js's, `note` is speech_end.js's.
 */
export async function walk({ browser, slug, log, start, move, readTitle, readPhrase, wait, now = Date.now, note }) {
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
      let title = null;
      let before = ''; // the last phrase read before the move
      let closed = null; // the verdict on the row's speech as it closed
      const verdict = () => rowVerdict(slug, closed ? lateVerdict(slug, row, heard, closed, late) : judgeSoFar(slug, row, [...heard, ...late]), title);
      const recordOf = (judged) => {
        const silent = heard.length === 0 && before !== '' ? [BEFORE + before, ...(late.length === 0 ? [shownOf([])] : [])] : [];
        return rowRecord(browser, slug, row, [...silent, ...heard, ...late.map((p) => LATE + p)], title, judged);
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
      title = await readTitle();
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
export const rowRecord = (browser, slug, row, heard, title, judged) =>
  `S18VO ${browser} ${slug}-${row} [verdict ${judged.verdict}] | ${shownOf(heard)}${title === null ? '' : ` [title: ${title}]`} (${judged.verdict}: ${judged.reason})`;

/** The record of an attempt that stopped, with why in fixed words. */
export const abortedRecord = (browser, slug, error) => `S18VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

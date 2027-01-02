// The walk of web_tests/vo/s19_inline_text_semantics_vo.spec.js and how it
// judges what VoiceOver says of each example: from Back, one move a row, to the
// example's last text. No VoiceOver and no browser here: every call the walk
// awaits is passed in, so that tool/test_voiceover_web_s19.py can run it on
// made-up phrases and make each call fail in turn. The judge and the walk are
// I16's (web_tests/vo/i16_vo_walks.js, whose head says why each rule is
// there), and so are the helpers that clean a phrase of hints and
// notifications, and that place and move the cursor.
//
// NOT RUN WITH VOICEOVER YET. Every phrase of EXPECTED is a guess: the forms
// of the headings and the texts are those recorded for S02 and V03
// (docs/evidence/S02/voiceover-web.md, docs/evidence/V03/voiceover-web.md),
// and the words are those of the tree (s19_inline_text_semantics.spec.js). The
// first recording has to confirm each.
//
// What differs from I16's:
// - Each row has one phrase, so what was heard is wrong once it is anything
//   else, or that phrase twice.
// - The page is not read after a row: no move changes it.
// - No stop can be acted on, so a hint that says how to click one is wrong.
import { HINT_SENTENCES, abortReason, focusBack, heardOf, isNotification, mixedNotification, moveNext, speech } from './i16_vo_walks.js';
import { withListener } from './listener.js';
import { speechEnd } from './speech_end.js';

export { focusBack, moveNext };

const INGREDIENTS = 'Ingredients: wheat flour, sugar, milk, salt.';
const screen = (title, kind, defect, ...texts) => ({
  title: `heading level 1 ${title}`,
  description: `${kind} example for Inline text semantics. Widgets layer.`,
  ...(defect && { defect: `Defect: ${defect}` }),
  example: 'heading level 2 Example',
  ...Object.fromEntries(texts.map((text, i) => [i ? 'second' : 'text', text])),
});
const good = (title, ...texts) => screen(title, 'Good', null, ...texts);
const bad = (title, defect, ...texts) => screen(title, 'Bad', defect, ...texts);

/** slug -> row -> the row's whole speech. The rows are walked in this order. */
export const EXPECTED = {
  'good-words': good('Prices with words', 'Was $20, now $15'),
  'good-label': good('Prices with a label', 'Was $20, now $15'),
  'good-span-label': good('Power with a label', 'The sample held 10 to the power of 6 cells.'),
  'good-allergens': good('Allergens named', INGREDIENTS, 'Allergens: wheat and milk.'),
  // The defects (FL-021): the letters, and nothing of the style.
  'bad-line-through': bad('Old price by a line only', 'Nothing but the line says which price is the old one.', '$20 $15'),
  'bad-bold': bad('Allergens by bold only', 'Nothing but the bold says which are the allergens.', INGREDIENTS, 'Allergens are in bold.'),
  'bad-raised': bad('Power by its place only', 'Nothing but its place says that the 6 is a power.', 'The sample held 10 6 cells.'),
};

export const ALL = Object.keys(EXPECTED);
export const rowsOf = (slug) => Object.keys(EXPECTED[slug]);

/** What VoiceOver says of Back, where the cursor is before the first row. */
const BACK = 'Back button';

/**
 * Whether the hint `sentence` is true of a stop: its whole speech `phrase`,
 * and the kinds of element `around` it. What the stop is comes from its
 * phrase: a heading, Back, or a text. No row is a button or has a place in a
 * set. The roles are those recorded on such stops: "heading level 1" and
 * "selectable text" (I16). The keys a hint names are not judged, nor the
 * sentence "Press ... to bring up the more content menu.", which says nothing
 * of the stop.
 */
function fitsStop([phrase, around], sentence) {
  const role = /^heading level \d/.exec(phrase)?.[0] ?? (phrase === BACK ? 'button' : 'selectable text');
  const at = /^You are currently (?:on|in) an? (.+?)\.?$/.exec(sentence)?.[1];
  if (at !== undefined) {
    const [stop, inside] = at.split(', inside of ');
    return stop === role && (inside === undefined || ['web content', 'web area', ...around].includes(inside.replace(/^an? /, '')));
  }
  const action = /^To (.+?), press /.exec(sentence)?.[1];
  if (action === undefined) return true;
  if (action === 'click this button') return phrase === BACK;
  const [, verb, target] = /^(exit|interact with items in) this (.+)$/.exec(action) ?? [];
  return (verb === 'exit' && target === 'web area') || (verb !== undefined && around.includes(target));
}

/** A row's stop. The page below its title is in a group with no name (the web spec checks that). */
const stopOf = (slug, row) => [EXPECTED[slug][row], row === 'title' ? [] : ['group']];
const fits = (slug, row, sentence) => fitsStop(stopOf(slug, row), sentence);

/** Whether `sentence` is true of the stop before `row`, whose hint can come late. */
function fitsBefore(slug, row, sentence) {
  const rows = rowsOf(slug);
  const at = rows.indexOf(row);
  return fitsStop(at === 0 ? [BACK, []] : stopOf(slug, rows[at - 1]), sentence);
}

/**
 * The first hint sentence in `phrases` that cannot be right, or null. In the
 * phrase that has the row's own words, before them or after, and in any later
 * one, a hint must be true of the row. One in an earlier phrase can be the
 * stop before's, so it must be true of the row or of that stop (Codex, round 1
 * of S19; no recording has had a hint there).
 */
function strayHint(slug, row, phrases) {
  let own = false;
  for (const phrase of phrases.filter((p) => !isNotification(p))) {
    own ||= speech(phrase) !== '';
    const stray = HINT_SENTENCES.flatMap((re) => phrase.match(re) ?? [])
      .find((sentence) => !fits(slug, row, sentence) && (own || !fitsBefore(slug, row, sentence)));
    if (stray) return stray;
  }
  return null;
}

const wrong = (reason) => ({ verdict: 'wrong', reason });
const incomplete = (reason) => ({ verdict: 'incomplete', reason });
const SPOILED = { verdict: 'incomplete-notification', reason: 'a notification was read together with page speech, record again' };
const shownOf = (phrases) => phrases.join(' / ') || '(nothing new)';

/**
 * What is already final in the phrases heard at `row` of `slug`, however it
 * goes on: wrong, with its reason, or null. A phrase in which a notification
 * was read together with page speech cannot be judged, so it is set aside,
 * and the clean page speech before and after it is judged all the same.
 * Phrases added later change none of this.
 */
function finalWrong(slug, row, phrases) {
  const expected = EXPECTED[slug]?.[row];
  if (expected === undefined) return wrong(`no expected speech for ${slug} ${row}`);
  const unmixed = phrases.filter((p) => mixedNotification([p]) === null);
  const clean = heardOf(unmixed);
  if (clean.length > 1 || clean.some((p) => p !== expected)) return wrong(`expected "${expected}"`);
  const hint = strayHint(slug, row, unmixed);
  return hint ? wrong(`a hint that is not true of this stop, nor one said late of the stop before: "${hint}"`) : null;
}

/** The verdict on a row that has not closed: what is missing may still come. */
export function judgeSoFar(slug, row, phrases) {
  return finalWrong(slug, row, phrases) ?? incomplete(`the row did not close: ${shownOf(phrases)}`);
}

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
  if (heardOf(heard).length === 1) return { verdict: 'right', reason: 'as expected' };
  if (heard.length > 0 && heard.every(onlyHint)) return incomplete('only a hint or a notification was heard, record again');
  if (heard.length === 0 && onlyHint(before) && hintsIn(before).length > 0 && hintsIn(before).every((h) => fits(slug, row, h))) {
    return incomplete('nothing new was heard after a hint that this stop gives too, record again');
  }
  return wrong(`nothing was heard; expected "${EXPECTED[slug][row]}"`);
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

/** How a phrase said after its row closed is shown in a record, and the one that stood before a silent row's move. */
const LATE = '[late] ';
const BEFORE = '[before] ';

/** What is held for a row until it is printed: a wrong or spoiled verdict as it is, anything else incomplete. */
const heldOf = (judged) => (judged.verdict === 'wrong' || judged.verdict === 'incomplete-notification'
  ? judged
  : incomplete(`the walk did not end: ${judged.reason}`));

/** One row's record, as tool/voiceover_web.py reads it. */
export const rowRecord = (browser, slug, row, heard, { verdict, reason }) =>
  `S19VO ${browser} ${slug}-${row} [verdict ${verdict}] | ${shownOf(heard)} (${verdict}: ${reason})`;

/** The record of an attempt that stopped, with why in fixed words. */
export const abortedRecord = (browser, slug, error) => `S19VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

/** How long a row is listened for from the end of its move. */
const LISTEN_MS = 3000;

/**
 * The walk of one example: `start(command)` puts the focus on Back, and then
 * one `move()` a row, listened to by listener.js for three seconds from its
 * end. After each command comes speech_end.js's wait. The row's verdict so
 * far is held before its move, on every phrase, late ones too, and when the
 * row closes. A row is printed inside the next row's command, before its
 * move, or once the listener has stopped: only then can nothing more be heard
 * of it. So whatever throws after something wrong, the attempt's afterEach
 * prints it (vo_attempts.js), and a passing retry cannot hide it. Returns
 * [row, verdict] pairs. `readPhrase`, `wait` and `now` are listener.js's,
 * `note` is speech_end.js's.
 */
export async function walk({ browser, slug, log, start, move, readPhrase, wait, now = Date.now, note }) {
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
    await start(end.command);
    await finished();
    for (const row of rowsOf(slug)) {
      const heard = [];
      const late = [];
      let before = ''; // the last phrase read before the move
      let closed = null; // the verdict on the row's speech as it closed
      const verdict = () => (closed ? lateVerdict(slug, row, heard, closed, late) : judgeSoFar(slug, row, [...heard, ...late]));
      const recordOf = (judged) => {
        const silent = heard.length === 0 && before !== '' ? [BEFORE + before, ...(late.length === 0 ? [shownOf([])] : [])] : [];
        return rowRecord(browser, slug, row, [...silent, ...heard, ...late.map((p) => LATE + p)], judged);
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

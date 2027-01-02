// The walk of web_tests/vo/v04_inverted_colours_vo.spec.js and how it judges
// what VoiceOver says of each example: from Back, one move a row, to the line
// about the setting. No VoiceOver and no browser here: every call the walk
// awaits is passed in, so that tool/test_voiceover_web_v04.py can run it on
// made-up phrases.
//
// NOT RUN WITH VOICEOVER YET. Every phrase of EXPECTED is a guess: the forms
// of the headings, the image and the texts are those recorded for S02 and V03
// (docs/evidence/S02/voiceover-web.md, docs/evidence/V03/voiceover-web.md),
// and that an ImageIcon is read as its name alone follows from the tree
// (v04_inverted_colours.spec.js). The first recording has to confirm each.
//
// listener.js reads VoiceOver beside the whole walk. A row is one move and
// three seconds from its end. Then the walk waits for VoiceOver's hint on the
// stop, or for a limit (speech_end.js). What is said before the next move is
// the row's too, and can only make it worse. How a phrase is cleaned of hints
// and notifications, and the two helpers that place and move the cursor, are
// I16's (i16_vo_walks.js).
import { abortReason, focusBack, heardOf, mixedNotification, moveNext } from './i16_vo_walks.js';
import { withListener } from './listener.js';
import { speechEnd } from './speech_end.js';

export { focusBack, moveNext };

const good = (title, picture, text) => ({
  title: `heading level 1 ${title}`,
  description: 'Good example for Inverted colours. Widgets layer.',
  example: 'heading level 2 Example',
  picture,
  text,
  setting: 'Inverted colours: off',
});
const bad = (title, defect, picture, text) => {
  const { title: heading, description, ...rest } = good(title, picture, text);
  return { title: heading, description: description.replace('Good', 'Bad'), defect: `Defect: ${defect}`, ...rest };
};
const PHOTO = ['Sunrise over two hills image', 'The view from the hut at six.'];
const ICON = ['Uploaded', 'holiday.zip'];

/** slug -> row -> the row's whole speech. The rows are walked in this order. */
export const EXPECTED = {
  'good-photo': good('Photo in an Image', ...PHOTO),
  'good-background': good('Photo as a background', ...PHOTO),
  'good-one-colour': good('One-colour icon', ...ICON),
  'bad-background': bad('Background not told', 'With inverted colours on, the photo is a negative: its light and dark are swapped.', ...PHOTO),
  'bad-one-colour': bad('Icon inverted twice', 'With inverted colours on, the icon is drawn in nearly the page\'s own colour.', ...ICON),
};

export const ALL = Object.keys(EXPECTED);
export const rowsOf = (slug) => Object.keys(EXPECTED[slug]);

/**
 * The verdict on what was heard at `row` of `slug`. While the row is `open`
 * only speech that is not the row's is judged; what is missing may still come.
 */
export function judge(slug, row, phrases, { open = false } = {}) {
  const expected = EXPECTED[slug][row];
  const heard = heardOf(phrases.filter((p) => mixedNotification([p]) === null));
  if (heard.some((p) => p !== expected) || heard.length > 1) return { verdict: 'wrong', reason: `expected "${expected}"` };
  if (mixedNotification(phrases)) {
    return { verdict: 'incomplete-notification', reason: 'a notification was read together with page speech, record again' };
  }
  if (heard.length === 1) return open ? { verdict: 'incomplete', reason: 'the row did not close' } : { verdict: 'right', reason: 'as expected' };
  if (open || phrases.length > 0) return { verdict: 'incomplete', reason: 'only a hint, a notification or nothing was heard, record again' };
  return { verdict: 'wrong', reason: `nothing was heard; expected "${expected}"` };
}

/** One row's record, as tool/voiceover_web.py reads it. */
export const rowRecord = (browser, slug, row, phrases, { verdict, reason }) =>
  `V04VO ${browser} ${slug}-${row} [verdict ${verdict}] | ${phrases.join(' / ') || '(nothing new)'} (${verdict}: ${reason})`;

export const abortedRecord = (browser, slug, error) => `V04VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

const LISTEN_MS = 3000;

/**
 * The walk of one example: `start(command)` puts the focus on Back, and then
 * one `move()` a row. What a row has so far is held in `log` as it comes, so
 * that a walk that stops prints it (vo_attempts.js); it is printed for good
 * inside the next row's command, or at the end. Returns [row, verdict] pairs.
 */
export async function walk({ browser, slug, log, start, move, readPhrase, wait, now = Date.now, note }) {
  const verdicts = [];
  let settle = () => {};
  const end = speechEnd({ now, note, readPhrase });
  await withListener({ readPhrase: end.readPhrase, wait, now }, async (ear) => {
    const finished = () => end.finished(() => ear.quiet(1, 1));
    await start(end.command);
    await finished();
    for (const row of rowsOf(slug)) {
      const phrases = [];
      const hold = () => log.hold(row, rowRecord(browser, slug, row, phrases, judge(slug, row, phrases, { open: true })));
      await ear.row((phrase) => {
        phrases.push(phrase);
        hold();
      }, end.command(() => {
        settle();
        settle = () => {};
        hold();
        return move();
      }), LISTEN_MS);
      settle = () => {
        const judged = judge(slug, row, phrases);
        log.print(rowRecord(browser, slug, row, phrases, judged), row);
        verdicts.push([row, judged]);
      };
      await finished();
    }
  });
  settle();
  return verdicts;
}

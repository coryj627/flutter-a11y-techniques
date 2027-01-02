// The walk of web_tests/vo/c15_menubar_vo.spec.js and how it judges what
// VoiceOver says of a menu bar. Kept apart from the spec, with no VoiceOver
// and no browser, so that web_tests/c15_menubar.spec.js can run the judge on
// made-up phrases.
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
import { withListener } from './listener.js';
import { speechEnd } from './speech_end.js';
import { abortReason, heardOf, isNotification, mixedNotification, speech } from './i16_vo_walks.js';

export const GOOD = ['good-shortcut', 'good-accelerators'];
export const ALL = [...GOOD, 'bad-no-shortcut', 'bad-accelerators-only'];

/** Whether `phrase` is a hint or a notification alone. */
export const isHint = (phrase) => phrase !== '' && (isNotification(phrase) || speech(phrase) === '');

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

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * The verdict on the phrases heard at `row` of `slug`, with what the page
 * showed after it. Phrases are compared whole, VoiceOver's hints taken out.
 */
export function judge(slug, row, heard, seen = stateOf(slug, row)) {
  const lists = EXPECTED[slug]?.[row];
  if (!lists) return { verdict: 'wrong', reason: `no expected speech for ${slug} ${row}` };
  const expected = stateOf(slug, row);
  for (const name of Object.keys(expected)) {
    if (seen[name] !== expected[name]) return { verdict: 'wrong', reason: `${name}: ${seen[name]}, expected ${expected[name]}` };
  }
  if (mixedNotification(heard)) return { verdict: 'incomplete-notification', reason: 'a notification was read together with page speech, record again' };
  const words = heardOf(heard);
  if (lists.some((l) => same(l, words))) return { verdict: 'right', reason: 'as expected' };
  if (heard.length > 0 && heard.every(isHint)) return { verdict: 'incomplete', reason: 'only a hint or a notification was heard, record again' };
  return { verdict: 'wrong', reason: `expected ${lists.map((l) => JSON.stringify(l)).join(' or ')}` };
}

/** How long a row is listened for from the end of its action. */
const LISTEN_MS = 3000;

/**
 * The walk of one example: `start` puts DOM focus on Share, then one row an
 * action of `actions`, by the row's name, listened to for three seconds, and
 * then `observe()`, which gives what the page shows. A row is held as
 * incomplete from its start, so that an attempt that stops prints it
 * (vo_attempts.js). What is said after a row closed is the row's too, shown
 * as "[late]", and makes it wrong where it is page speech. Returns [row,
 * verdict] pairs.
 */
export async function walk({ browser, slug, log, start, actions, observe, readPhrase, wait, now = Date.now, note }) {
  const verdicts = [];
  let settle = () => {};
  const end = speechEnd({ now, note, readPhrase });
  await withListener({ readPhrase: end.readPhrase, wait, now }, async (ear) => {
    const finished = () => end.finished(() => ear.quiet(1, 1));
    await end.command(start)();
    await finished();
    for (const row of rowsOf(slug)) {
      const heard = [];
      const late = [];
      const record = (seen, judged) => rowRecord(browser, slug, row, [...heard, ...late.map((p) => `[late] ${p}`)], seen, judged);
      const open = { verdict: 'incomplete', reason: 'the row did not end' };
      await ear.row((phrase, isLate) => {
        (isLate ? late : heard).push(phrase);
        log.hold(row, record({}, open));
      }, end.command(() => {
        settle();
        settle = () => {};
        log.hold(row, record({}, open));
        return actions[row]();
      }), LISTEN_MS);
      const seen = await observe();
      settle = () => {
        const closed = judge(slug, row, heard, seen);
        const stray = heardOf(late);
        const judged = closed.verdict !== 'wrong' && stray.length ? { verdict: 'wrong', reason: `said after the row closed: ${stray.join(' / ')}` } : closed;
        log.print(record(seen, judged), row);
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
  `C15VO ${browser} ${slug}-${row} [verdict ${judged.verdict}] | ${heard.join(' / ') || '(nothing new)'} [${Object.entries(seen).map(([k, v]) => `${k}: ${v}`).join('; ')}] (${judged.verdict}: ${judged.reason})`;

/** The record of an attempt that stopped, with why in fixed words. */
export const abortedRecord = (browser, slug, error) => `C15VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

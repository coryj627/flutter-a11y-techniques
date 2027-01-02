// The walk of web_tests/vo/i06_action_labels_vo.spec.js and how it judges
// what VoiceOver says: each example's control, given DOM focus, and then the
// stops after it to the count of actions. Kept apart from the spec, with no
// VoiceOver and no browser: every call the walk awaits is passed in, so that
// tool/test_voiceover_web_i06.py can run it on made-up phrases.
//
// NOT RECORDED YET (2027-01-02). The phrases of EXPECTED are worked out from
// Chromium's tree and from other techniques' recordings (I07 for the start
// and for the two lines of text). The first recording may show a form that
// is not here; it is then looked at before it is allowed.
//
// What it is to show: on the web nothing of onTapHint or onLongPressHint is
// said (FL-911). VoiceOver says the control's name and "button", and its own
// hint for any button. So every stop is judged whole: a label's words, or
// any other speech, make it wrong.
//
// listener.js reads VoiceOver from before the first command until after the
// last; speech_end.js waits before each command for VoiceOver's hint on the
// stop before, or for a limit. The judging of a phrase (hints taken out,
// notifications set aside) is I16's, in i16_vo_walks.js.

import { withListener } from './listener.js';
import { speechEnd } from './speech_end.js';
import { abortReason, heardOf, isNotification, mixedNotification, speech } from './i16_vo_walks.js';

const ROW = 'Ana Ruiz Lunch on Friday?';
/** slug -> the names of its buttons, in order; the walk starts on the first. */
const NAMES = {
  'good-button': ['Order 1042'],
  'good-long-press': [ROW, 'Pin message'],
  'good-state': ['Downloads Paused'],
  'good-cupertino': ['Visa ending 4242'],
  'bad-label-lost': ['Order 1042'],
  'bad-gesture-in-label': ['Order 1042'],
  'bad-sentence-label': ['Order 1042'],
  'bad-stale-label': ['Downloads'],
  'bad-long-press-unlabelled': [ROW, 'Pin message'],
};

export const ALL = Object.keys(NAMES);

/** The accessible name of the control the walk of `slug` starts on. */
export const nameOf = (slug) => NAMES[slug][0];

/**
 * slug -> row -> the phrases the row may have, one of them its whole speech.
 * On arriving from outside, VoiceOver can add the group the control is in,
 * the screen's own, which has no name (I07's recording).
 */
export const EXPECTED = Object.fromEntries(Object.entries(NAMES).map(([slug, [name, pin]]) => [slug, {
  control: [`${name} button`, `${name} button group`],
  ...(pin ? { pin: [`${pin} button`] } : {}),
  last: ['Last action: none'],
  count: ['Actions: 0'],
}]));

export const rowsOf = (slug) => Object.keys(EXPECTED[slug]);

// VoiceOver's hint names the role under the cursor. After a row's own words
// one that names another role is wrong.
const ROLE = { control: /\bbutton\b/, pin: /\bbutton\b/, last: /\btext\b/, count: /\btext\b/ };
const strayHint = (row, phrases) => {
  let own = false;
  for (const phrase of phrases.filter((p) => !isNotification(p))) {
    own ||= speech(phrase) !== '';
    const at = /You are currently (?:on|in) an? [^.]*/.exec(phrase)?.[0];
    if (own && at && !ROLE[row].test(at)) return at;
  }
  return null;
};

const wrong = (reason) => ({ verdict: 'wrong', reason });
const incomplete = (reason) => ({ verdict: 'incomplete', reason });

/**
 * The verdict on all that was heard at `row` of `slug`: `heard` until its
 * closing read, and `late` from then until the next command. `closed` is
 * whether that read has come. A late phrase can make a row worse and never
 * supplies its words.
 */
export function judge(slug, row, heard, late = [], closed = true) {
  const allowed = EXPECTED[slug][row];
  const all = [...heard, ...late];
  const clean = heardOf(all.filter((p) => mixedNotification([p]) === null));
  const stray = clean.find((p) => !allowed.includes(p));
  if (stray !== undefined) return wrong(`"${stray}" is none of ${JSON.stringify(allowed)}`);
  if (clean.length > 1) return wrong(`said more than once: ${JSON.stringify(clean)}`);
  const hint = strayHint(row, all);
  if (hint) return wrong(`after the row's own words, a hint for something else: "${hint}"`);
  if (!closed) return incomplete('the row did not close');
  if (mixedNotification(all)) {
    return { verdict: 'incomplete-notification', reason: 'a notification was read together with page speech, record again' };
  }
  if (heardOf(heard).length === 1) return { verdict: 'right', reason: 'as expected' };
  if (clean.length === 1) return wrong('its words came only after the row had closed');
  if (all.length > 0) return incomplete('only a hint or a notification was heard, record again');
  return wrong(`nothing was heard; expected one of ${JSON.stringify(allowed)}`);
}

const shownOf = (heard, late) => [...heard, ...late.map((p) => `[late] ${p}`)].join(' / ') || '(nothing new)';

/** One row's record; the status is a field before the separator, which tool/voiceover_web.py reads. */
export const rowRecord = (browser, slug, row, heard, late, judged) =>
  `I06VO ${browser} ${slug}-${row} [verdict ${judged.verdict}] | ${shownOf(heard, late)} (${judged.verdict}: ${judged.reason})`;

/** The record of an attempt that stopped, with why in fixed words, which quote no speech. */
export const abortedRecord = (browser, slug, error) => `I06VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

/** How long a row is listened for from the end of its command. */
export const LISTEN_MS = 3000;

/**
 * The walk of one example: `focusStart()` gives the control DOM focus, which
 * VoiceOver's cursor follows; then one `next()` for each stop after it. Each
 * row's verdict so far is held before its command and on every phrase, and
 * printed once nothing more can be heard of it: inside the next row's action,
 * or when the listener has stopped. Whatever throws after something wrong,
 * the attempt's afterEach prints what is held (vo_attempts.js), so a passing
 * retry cannot hide it. Returns [row, verdict] pairs.
 */
export async function walk({ browser, slug, log, readPhrase, wait, now = Date.now, note, focusStart, next }) {
  const verdicts = [];
  let settle = () => {};
  const end = speechEnd({ readPhrase, now, note });
  await withListener({ readPhrase: end.readPhrase, wait, now }, async (ear) => {
    const finished = () => end.finished(() => ear.quiet(20, 20));
    for (const row of rowsOf(slug)) {
      const heard = [];
      const late = [];
      let closed = false;
      const hold = () => {
        const judged = judge(slug, row, heard, late, closed);
        const held = judged.verdict === 'right' ? incomplete('the walk did not end: as expected so far') : judged;
        log.hold(row, rowRecord(browser, slug, row, heard, late, held));
      };
      await finished();
      await ear.row((phrase, isLate) => {
        (isLate ? late : heard).push(phrase);
        hold();
      }, end.command(() => {
        settle();
        hold();
        return row === 'control' ? focusStart() : next();
      }), LISTEN_MS);
      closed = true;
      hold();
      settle = () => {
        const judged = judge(slug, row, heard, late);
        log.print(rowRecord(browser, slug, row, heard, late, judged), row);
        verdicts.push([row, judged]);
      };
    }
    await finished();
  });
  settle();
  return verdicts;
}

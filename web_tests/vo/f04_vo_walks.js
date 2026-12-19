// How web_tests/vo/f04_autofill_input_purpose_vo.spec.js judges what
// VoiceOver says on each example. Kept apart from the spec, with no
// VoiceOver and no browser, so that web_tests/f04_autofill_input_purpose.spec.js
// can test it on made-up phrases in CI, as C16's c16_vo_walks.js is.
//
// The walk starts on the Back button and moves VoiceOver forward to the end
// of the screen. After each move Guidepup's record of the move is read, then
// VoiceOver's last phrase every 50 ms for a second and a half (the spec), so
// a short phrase replaced by the next one is still heard
// (docs/waves/wave-7.md); each new phrase is kept. A
// stop's phrases, VoiceOver's own help sentences taken out, must be exactly
// one phrase, the whole announcement expected for that place, compared
// whole: a name inside another phrase, or a name and a role in two phrases,
// does not pass. Every stop between the "Example" heading and the change
// count is listed, so a stop with no speech, or with the speech of the stop
// before it, fails: an empty or stale capture cannot pass. After the count,
// the last element, only a repeat of the count, VoiceOver's help, or "end
// of group" may come.
//
// The purpose of a field is not expected to be heard: a field with the
// wrong hint, or none, is expected to read as a good one does. That is a
// measurement, not a requirement.
import { END_OF_GROUP } from './vo_logic.js';

/** VoiceOver's heading for the example, which every walk passes. */
export const EXAMPLE = 'heading level 2 Example';

/** A text field as VoiceOver on the web reads it (F03's recordings). */
const field = (name) => `${name} edit text`;
/** A password input, which VoiceOver reads as a secure text field (F03). */
const secure = (name) => `${name} secure text field`;

/**
 * slug -> what VoiceOver says at each stop after the "Example" heading, in
 * order, up to and including the change count. One entry per stop, the
 * same in Chromium and WebKit until a recording says otherwise.
 */
export const EXPECTED = {
  'good-address': [field('Full name'), field('Street address'), field('City'), field('State or region'),
    field('Postal code'), 'Changes: 0'],
  'good-new-account': [field('Email'), secure('New password'), 'Create account button', 'Accounts created: 0',
    'Changes: 0'],
  'good-one-time-code': [field('Verification code'), 'Changes: 0'],
  'good-cupertino': [field('Given name'), field('Family name'), 'Changes: 0'],
  // The bad examples read as the good ones do: the purpose is not heard.
  'bad-autofill-off': [field('Postal code'), 'Changes: 0'],
  'bad-wrong-hint': [field('Family name'), 'Changes: 0'],
  'bad-no-group': [field('Email'), secure('New password'), 'Changes: 0'],
};

export const SLUGS = Object.keys(EXPECTED);

/**
 * VoiceOver's help sentences, which it says after a control on its own:
 * "You are currently on a text field, inside of web content. To enter text
 * in this field, type. …", and on a password input also "This is a secure
 * text field. Text typed into this field will not be displayed and will not
 * be spoken by VoiceOver." (F04's first recording). A phrase made only of
 * these is a hint, not the page's speech, and is taken out.
 */
const HINT_SENTENCE = new RegExp('^(?:You are currently (?:on|in) [^.]*\\.|To [^.]*\\.|This is a secure text field\\.'
  + '|Text typed into this field will not be displayed and will not be spoken by VoiceOver\\.)$');

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/** Whether `phrase` is only VoiceOver's help sentences. */
export function isHint(phrase) {
  const sentences = tidy(phrase).match(/[^.]+\.?/g);
  return sentences !== null && sentences.every((s) => HINT_SENTENCE.test(s.trim()));
}

/**
 * A macOS notification read out while the walk ran, as C16's recordings
 * heard ("Claude, … group, To open the notifications menu, press
 * Control-Option-N."). A stop with one is spoiled, and its walk incomplete.
 */
export const isNotification = (phrase) => /To open the notifications menu, press Control-Option-N\.?\s*$/.test(tidy(phrase));

/** The page's speech at one stop: its new phrases, hints taken out. */
export const heardOf = (phrases) => phrases.map(tidy).filter((p) => p !== '' && !isHint(p));

/**
 * The new phrases among reads of VoiceOver's last phrase, `before` being
 * the phrase before the move: each change is kept, an empty read skipped.
 */
export function newPhrases(before, observations) {
  const out = [];
  let last = before;
  for (const now of observations) {
    if (!now) continue;
    if (now !== last) out.push(now);
    last = now;
  }
  return out;
}

/**
 * Judges one walk of `slug`: `stops` is the phrases heard at each stop, in
 * order, from the first move after Back; `reachedEnd` whether the walk came
 * to the end of the screen. Returns { verdict, reason }: right, wrong,
 * incomplete (the walk did not reach the end, or never reached the
 * example), or incomplete-notification.
 */
export function judgeWalk(slug, stops, reachedEnd) {
  const expected = EXPECTED[slug];
  if (!expected) return { verdict: 'wrong', reason: `no expected speech for ${slug}` };
  if (stops.some((phrases) => phrases.some(isNotification))) {
    return { verdict: 'incomplete-notification', reason: 'a macOS notification was read during the walk' };
  }
  if (!reachedEnd) return { verdict: 'incomplete', reason: 'the walk did not reach the end of the screen' };
  const heard = stops.map(heardOf);
  const start = heard.findIndex((h) => h.length === 1 && h[0] === EXAMPLE);
  if (start < 0) return { verdict: 'incomplete', reason: 'the walk never read the "Example" heading alone' };
  const walked = heard.slice(start + 1);
  // The change count is the last element: after it VoiceOver can only stay
  // there, saying nothing new, its help, the count again, or "end of group"
  // (vo_logic.js, END_OF_GROUP). Those stops are recorded and not judged;
  // anything else after the count is wrong.
  const count = expected[expected.length - 1];
  const at = walked.findIndex((h) => h.length === 1 && h[0] === count);
  const after = at < 0 ? walked : walked.slice(0, at + 1);
  if (at >= 0) {
    const extra = walked.slice(at + 1).find((h) => h.some((p) => p !== count && p !== END_OF_GROUP));
    if (extra) return { verdict: 'wrong', reason: `after the count VoiceOver said ${JSON.stringify(extra)}` };
  }
  // A stop where only VoiceOver's help was caught: VoiceOver was on an
  // element (it says help only after the element's own speech), but the
  // capture missed that speech (F04's third recording, once, on "Accounts
  // created: 0"). Such a stop is not judged; every other stop still is, so
  // a plainly wrong stop elsewhere makes the walk wrong. If none is, the
  // walk is incomplete, to record again: a defect that silences an element
  // every time is incomplete on every attempt, and the run still fails.
  const walkedRaw = stops.slice(start + 1);
  const helpOnly = (i) => after[i] !== undefined && after[i].length === 0
    && walkedRaw[i].some((p) => tidy(p) !== '' && isHint(tidy(p)));
  let missed = null;
  for (let i = 0; i < Math.max(after.length, expected.length); i++) {
    const want = expected[i];
    const got = after[i];
    if (want === undefined) return { verdict: 'wrong', reason: `stop ${i + 1} after the heading was not expected: ${JSON.stringify(got)}` };
    if (got === undefined) return { verdict: 'wrong', reason: `stop ${i + 1} after the heading, "${want}", was never reached` };
    if (helpOnly(i)) {
      missed ??= i;
      continue;
    }
    if (got.length !== 1 || got[0] !== want) {
      return { verdict: 'wrong', reason: `stop ${i + 1} after the heading: expected exactly "${want}", heard ${JSON.stringify(got)}` };
    }
  }
  if (missed !== null) {
    return { verdict: 'incomplete', reason: `at stop ${missed + 1} after the heading, "${expected[missed]}", only VoiceOver's help was caught; record again` };
  }
  return { verdict: 'right', reason: 'every stop was its whole expected announcement' };
}

/** What a record shows of a walk: each stop's phrases, " + " within a stop. */
export const shownOf = (stops) => stops.map((phrases) => phrases.map(tidy).join(' + ') || '(nothing)').join(' / ');

/**
 * One record for tool/voiceover_web.py: `F04VO <browser> <slug>
 * [verdict <status>] | <stops>`, to which the spec adds the attempt
 * (withAttempt in vo_logic.js).
 */
export const record = (browser, slug, stops, judged) =>
  `F04VO ${browser} ${slug} [verdict ${judged.verdict}] | ${shownOf(stops)}`;

/** The record of an attempt that stopped before its walk was judged. */
export const abortedRecord = (browser, slug, why) =>
  `F04VO ${browser} ${slug} [aborted] | ${tidy(String(why)).slice(0, 300)}`;

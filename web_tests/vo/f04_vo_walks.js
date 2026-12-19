// How web_tests/vo/f04_autofill_input_purpose_vo.spec.js judges what
// VoiceOver says on each example. Kept apart from the spec, with no
// VoiceOver and no browser, so that web_tests/f04_autofill_input_purpose.spec.js
// can test it on made-up phrases in CI, and
// tool/test_voiceover_web_f04.py can run it through tool/voiceover_web.py
// with failures injected, as F11's are.
//
// The walk starts on the Back button and moves VoiceOver forward to the end
// of the screen (walkToEnd). After each move Guidepup's record of the move
// is read, then VoiceOver's last phrase every 50 ms for a second and a half
// (the spec), so a short phrase replaced by the next one is still heard
// (docs/waves/wave-7.md); each new phrase is kept. A stop's phrases, the
// help VoiceOver was heard to give for that kind of stop taken out, must be
// exactly one phrase, the whole announcement expected for that place,
// compared whole: a name inside another phrase, or a name and a role in two
// phrases, does not pass. Every stop between the "Example" heading and the
// change count is listed, so a stop with no speech, or with the speech of
// the stop before it, fails: an empty or stale capture cannot pass. After
// the count, the last element, only what was heard there may come: the
// count again, its help, and one "end of group" with a group's help.
//
// A wrong verdict is final. The spec holds it (holdWalk, through
// keepAttempts' log.hold) as soon as the phrase that makes it arrives,
// before anything else is awaited, so a later failure (the next read, the
// next move, the cursor's position) cannot lose it: the attempt then prints
// the held wrong record before its aborted one, and tool/voiceover_web.py
// fails the run even if a retry passes. Missing speech is judged only once
// the walk is over. A notification, or a stop where only help was caught,
// never turns a wrong walk into an incomplete one.
//
// The purpose of a field is not expected to be heard: a field with the
// wrong hint, or none, is expected to read as a good one does. That is a
// measurement, not a requirement.
import { END_OF_GROUP } from './vo_logic.js';

/** VoiceOver's heading for the example, which every walk passes. */
export const EXAMPLE = 'heading level 2 Example';

// VoiceOver's help, exactly as F04's recordings heard it, by the kind of
// stop it was heard on (build/evidence/F04/voiceover-web.log of the third
// and fourth recordings; the group's in the second). Help is taken out only
// on the kind of stop it was heard on: anywhere else it is speech, and
// wrong.
/** On a text field, in two forms, the longer one in both browsers. */
export const FIELD_HELP = [
  'You are currently on a text field, inside of web content. To enter text in this field, type. '
    + 'To exit this web area, press Control-Option-Shift-Up Arrow.',
  'You are currently on a text field. To enter text in this field, type.',
];
/** On a password input, in two forms. */
export const SECURE_HELP = [
  'You are currently on a text field, inside of web content. To enter text in this field, type. '
    + 'This is a secure text field. Text typed into this field will not be displayed and will not be '
    + 'spoken by VoiceOver. To exit this web area, press Control-Option-Shift-Up Arrow.',
  'You are currently on a text field. To enter text in this field, type. This is a secure text field. '
    + 'Text typed into this field will not be displayed and will not be spoken by VoiceOver.',
];
/** On text, such as "Accounts created: 0" and the change count. */
export const TEXT_HELP = [
  'You are currently on a selectable text, inside of web content. To exit this web area, press '
    + 'Control-Option-Shift-Up Arrow.',
];
/** With "end of group", after the count (bad-autofill-off, Chromium). */
export const GROUP_HELP = [
  'You are currently on a group, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow.',
];

/**
 * One expected stop: its whole announcement, the help that may follow it,
 * and whether a capture of that help alone is taken for a capture that
 * missed the speech (`helpAlone`). That was heard once, on "Accounts
 * created: 0", in the third recording; so it is allowed on text only.
 */
const stop = (speech, help, helpAlone = false) => ({ speech, help, helpAlone });
/** A text field as VoiceOver on the web reads it (F03's recordings). */
const field = (name) => stop(`${name} edit text`, FIELD_HELP);
/** A password input, which VoiceOver reads as a secure text field (F03). */
const secure = (name) => stop(`${name} secure text field`, SECURE_HELP);
/** A button: no help was heard on one. */
const button = (name) => stop(`${name} button`, []);
/** Text. */
const text = (words) => stop(words, TEXT_HELP, true);

/**
 * slug -> what VoiceOver says at each stop after the "Example" heading, in
 * order, up to and including the change count. One entry per stop, the
 * same in Chromium and WebKit until a recording says otherwise.
 */
export const EXPECTED_STOPS = {
  'good-address': [field('Full name'), field('Street address'), field('City'), field('State or region'),
    field('Postal code'), text('Changes: 0')],
  'good-new-account': [field('Email'), secure('New password'), button('Create account'),
    text('Accounts created: 0'), text('Changes: 0')],
  'good-one-time-code': [field('Verification code'), text('Changes: 0')],
  'good-cupertino': [field('Given name'), field('Family name'), text('Changes: 0')],
  // The bad examples read as the good ones do: the purpose is not heard.
  'bad-autofill-off': [field('Postal code'), text('Changes: 0')],
  'bad-wrong-hint': [field('Family name'), text('Changes: 0')],
  'bad-no-group': [field('Email'), secure('New password'), text('Changes: 0')],
};

/** slug -> the announcements alone, in order. */
export const EXPECTED = Object.fromEntries(
  Object.entries(EXPECTED_STOPS).map(([slug, stops]) => [slug, stops.map((s) => s.speech)]));

export const SLUGS = Object.keys(EXPECTED);

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * A macOS notification read out while the walk ran, as C16's recordings
 * heard ("Claude, … group, To open the notifications menu, press
 * Control-Option-N."). A walk with one is incomplete-notification, unless
 * it is wrong.
 */
export const isNotification = (phrase) => /To open the notifications menu, press Control-Option-N\.?\s*$/.test(tidy(phrase));

/** The page's speech at one stop: its phrases, the help in `help` and notifications taken out. */
export const speechOf = (phrases, help) =>
  phrases.map(tidy).filter((p) => p !== '' && !help.includes(p) && !isNotification(p));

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

const wrong = (reason) => ({ verdict: 'wrong', reason });

/**
 * Judges `stops`, the phrases heard at each stop from the first move after
 * Back. With `live` true the walk is still going and its last stop may
 * still grow: only a fault that no later phrase or stop can undo is wrong,
 * and anything else is `pending`. With `live` false the walk is over, and
 * `reachedEnd` says whether it came to the end of the screen.
 */
function judge(slug, stops, live, reachedEnd) {
  const expected = EXPECTED_STOPS[slug];
  if (!expected) return wrong(`no expected speech for ${slug}`);
  const notified = stops.some((phrases) => phrases.some(isNotification));
  const start = stops.findIndex((phrases) => {
    const heard = speechOf(phrases, []);
    return heard.length === 1 && heard[0] === EXAMPLE;
  });
  const unfinished = (reason) => {
    if (live) return { verdict: 'pending', reason };
    if (notified) return { verdict: 'incomplete-notification', reason: 'a macOS notification was read during the walk' };
    return { verdict: 'incomplete', reason };
  };
  if (start < 0) return unfinished('the walk never read the "Example" heading alone');
  const walked = stops.slice(start + 1);
  const count = expected[expected.length - 1].speech;
  let counted = false; // the count's stop has passed
  let groupEnds = 0;
  let missed = null;
  for (let i = 0; i < walked.length; i++) {
    const phrases = walked[i];
    const growing = live && i === walked.length - 1;
    const at = `stop ${i + 1} after the heading`;
    if (!counted) {
      const want = expected[i];
      const heard = speechOf(phrases, want.help);
      if (heard.length > 1) return wrong(`${at}: expected exactly "${want.speech}", heard ${JSON.stringify(heard)}`);
      if (heard.length === 1 && heard[0] !== want.speech) {
        return wrong(`${at}: expected exactly "${want.speech}", heard ${JSON.stringify(heard)}`);
      }
      if (heard.length === 0) {
        if (growing) continue;
        const helpAlone = want.helpAlone && phrases.some((p) => want.help.includes(tidy(p)));
        const spoiled = phrases.some(isNotification);
        if (!helpAlone && !spoiled) {
          return wrong(`${at}: expected exactly "${want.speech}", heard ${JSON.stringify(phrases.map(tidy))}`);
        }
        if (helpAlone) missed ??= i;
      }
      if (i === expected.length - 1 && !growing) counted = true;
      continue;
    }
    // After the count: the count again, its help, or one "end of group"
    // with a group's help.
    const heard = speechOf(phrases, [...TEXT_HELP, ...GROUP_HELP]);
    if (heard.length > 1) return wrong(`${at}, after the count: ${JSON.stringify(heard)}`);
    if (heard.length === 1) {
      if (heard[0] === END_OF_GROUP) {
        groupEnds += 1;
        if (groupEnds > 1) return wrong(`${at}, after the count: "${END_OF_GROUP}" a second time`);
      } else if (heard[0] !== count) {
        return wrong(`${at}, after the count: ${JSON.stringify(heard)}`);
      }
      const helps = phrases.map(tidy).filter((p) => TEXT_HELP.includes(p) || GROUP_HELP.includes(p));
      const fits = heard[0] === END_OF_GROUP ? GROUP_HELP : TEXT_HELP;
      if (helps.some((p) => !fits.includes(p))) return wrong(`${at}, after the count: help of another kind with "${heard[0]}"`);
    } else if (!growing && !phrases.some(isNotification) && !phrases.some((p) => TEXT_HELP.includes(tidy(p)))) {
      return wrong(`${at}, after the count: ${JSON.stringify(phrases.map(tidy))}`);
    }
  }
  if (live) return { verdict: 'pending', reason: 'the walk is not over' };
  if (!counted) {
    const next = expected[walked.length];
    if (!reachedEnd) return unfinished('the walk did not reach the end of the screen');
    return wrong(`stop ${walked.length + 1} after the heading, "${next.speech}", was never reached`);
  }
  if (notified) return { verdict: 'incomplete-notification', reason: 'a macOS notification was read during the walk' };
  if (missed !== null) {
    return { verdict: 'incomplete', reason: `at stop ${missed + 1} after the heading, "${expected[missed].speech}", only VoiceOver's help was caught; record again` };
  }
  if (!reachedEnd) return { verdict: 'incomplete', reason: 'the walk did not reach the end of the screen' };
  return { verdict: 'right', reason: 'every stop was its whole expected announcement' };
}

/**
 * Judges one whole walk of `slug`: `stops` is the phrases heard at each
 * stop, in order, from the first move after Back; `reachedEnd` whether the
 * walk came to the end of the screen. Returns { verdict, reason }: right,
 * wrong, incomplete (the walk did not reach the end, or never reached the
 * example, or a stop on text caught only its help), or
 * incomplete-notification.
 */
export const judgeWalk = (slug, stops, reachedEnd) => judge(slug, stops, false, reachedEnd);

/**
 * Judges a walk still going, its last stop still growing: wrong if a fault
 * already shows that nothing later can undo, otherwise pending.
 */
export const judgeSoFar = (slug, stops) => judge(slug, stops, true, false);

/**
 * stopsToEnd (vo_logic.js), with the phrases of each stop kept as an array
 * and every new phrase passed on as it arrives. `move(onPhrase)` moves
 * VoiceOver once, calls `onPhrase(phrases)` with the move's phrases so far
 * on every new one, and resolves to `{ phrases, position }`. A move is a
 * new stop, as in stopsToEnd, if the cursor moved or it said something new;
 * the walk ends after two moves in a row that do neither. `onStops(stops)`
 * is called with the walk so far, the growing move last, whenever a new
 * phrase arrives that can only belong to a new stop (one that does not
 * begin the stop before: a move that only says that stop again is not one),
 * and with the stops alone after each move.
 */
export async function walkToEnd({ move, start, max = 30, onStops = () => {} }) {
  const stops = [];
  let position = start;
  let unmoved = 0;
  const begins = (phrases, last) => phrases.every((p, i) => last[i] === p);
  for (let i = 0; i < max; i++) {
    const { phrases, position: now } = await move((sofar) => {
      const last = stops[stops.length - 1];
      if (last && sofar.length > 0 && !begins(sofar, last)) onStops([...stops, [...sofar]]);
    });
    const last = stops[stops.length - 1];
    const spokeAnew = phrases.length > 0 && stops.length > 0 && JSON.stringify(phrases) !== JSON.stringify(last);
    if (now === position && !spokeAnew) {
      unmoved++;
      if (unmoved === 2) return { stops, reachedEnd: true };
      continue;
    }
    unmoved = 0;
    position = now;
    stops.push(phrases);
    onStops([...stops]);
  }
  return { stops, reachedEnd: false };
}

/**
 * Holds the walk's record with keepAttempts' `log.hold`, under 'walk', when
 * the walk so far is already wrong; does nothing otherwise. Synchronous, so
 * the spec calls it as each phrase arrives, before any further await.
 */
export function holdWalk({ browser, slug, stops, log }) {
  const judged = judgeSoFar(slug, stops);
  if (judged.verdict === 'wrong') log.hold('walk', record(browser, slug, stops, judged));
  return judged;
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

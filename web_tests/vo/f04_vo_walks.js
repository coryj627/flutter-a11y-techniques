// The web VoiceOver walk of F04 Autofill and input purpose, and how it is
// judged. web_tests/vo/f04_autofill_input_purpose_vo.spec.js runs walk()
// with the page, VoiceOver and Guidepup; web_tests/f04_autofill_input_purpose.spec.js
// tests the judge on made-up phrases in CI; and tool/test_voiceover_web_f04.py
// runs walk() against a stand-in for VoiceOver, failing each of its awaits
// in turn, and feeds the records to tool/voiceover_web.py, as F11's are.
//
// The walk starts on the Back button and moves VoiceOver forward with
// VO-Right to the end of the screen. After each move Guidepup's record of
// the move is read, then VoiceOver's last phrase every 50 ms for a second
// and a half, so a short phrase replaced by the next one is still heard
// (docs/waves/wave-7.md); each new phrase is kept. Every observation is
// recorded and judged: VoiceOver's last phrase is also read before each
// move, and a phrase that is new there came after the last move's window
// closed; it is kept with the stop VoiceOver is on, marked late, and is
// allowed only if it is that stop's help (Codex, F04 round 1).
//
// Every stop from the first move is listed, from the page's heading to the
// change count, the last element, and each must be exactly one phrase, the
// whole announcement expected there, compared whole: a name inside another
// phrase, or a name and a role in two phrases, does not pass, and a stop
// with no speech, or with the speech of the stop before it, fails. The help
// VoiceOver was heard to give is taken out only on the kind of stop it was
// heard on. After the count only what was heard there may come: the count
// again, its help, and one "end of group" with a group's help.
//
// A wrong verdict is final. walk() holds it (holdWalk, through
// keepAttempts' log.hold) as soon as the observation that makes it wrong is
// made, before anything else is awaited: a phrase as it arrives, and a stop
// once the cursor's position shows its move is done. So a later failure
// cannot lose it: the attempt prints the held wrong record before its
// aborted one, and tool/voiceover_web.py fails the run even if a retry
// passes. Missing stops are judged only once the walk is over. A
// notification, or a stop on text that caught only its help, never turns a
// wrong walk into an incomplete one.
//
// The purpose of a field is not expected to be heard: a field with the
// wrong hint, or none, is expected to read as a good one does. That is a
// measurement, not a requirement.
import { END_OF_GROUP } from './vo_logic.js';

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
/**
 * On a button, heard once, late, on good-new-account's Create account in
 * WebKit in the fifth recording
 * (docs/evidence/probes/f04/voiceover_web_button_help.log.txt).
 */
export const BUTTON_HELP = [
  'You are currently on a button, inside of web content. To click this button, press Control-Option-Space. '
    + 'To exit this web area, press Control-Option-Shift-Up Arrow.',
];
/** With "end of group", after the count (bad-autofill-off, Chromium). */
export const GROUP_HELP = [
  'You are currently on a group, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow.',
];

/**
 * One expected stop: its whole announcement, the help that may follow it,
 * and whether a capture of that help alone is taken for a capture that
 * missed the speech (`helpAlone`). That was heard once, on "Accounts
 * created: 0", in the third recording; so it is allowed on text after the
 * page's heading only.
 */
const stop = (speech, help = [], helpAlone = false) => ({ speech, help, helpAlone });
/** A text field as VoiceOver on the web reads it (F03's recordings). */
const field = (name) => stop(`${name} edit text`, FIELD_HELP);
/** A password input, which VoiceOver reads as a secure text field (F03). */
const secure = (name) => stop(`${name} secure text field`, SECURE_HELP);
/** A button, with a button's help. */
const button = (name) => stop(`${name} button`, BUTTON_HELP);
/** Text in the example. */
const text = (words) => stop(words, TEXT_HELP, true);

/** The page's opening, as every recording read it from Back: no help was heard on it. */
const opening = (title, kind, variant, defect) => [
  stop(`heading level 1 ${title}`),
  stop(`${kind} example for Autofill and input purpose. ${variant}.`),
  ...(defect ? [stop(`Defect: ${defect}`)] : []),
  stop('heading level 2 Example'),
];

/**
 * slug -> what VoiceOver says at each stop from the first move after Back,
 * in order, up to and including the change count. One entry per stop, the
 * same in Chromium and WebKit, as every recording heard them.
 */
export const EXPECTED_STOPS = {
  'good-address': [...opening('Address fields with their purposes, in one autofill group', 'Good', 'Material'),
    field('Full name'), field('Street address'), field('City'), field('State or region'), field('Postal code'),
    text('Changes: 0')],
  'good-new-account': [...opening('New account: email and new password, saved together', 'Good', 'Material'),
    field('Email'), secure('New password'), button('Create account'), text('Accounts created: 0'), text('Changes: 0')],
  'good-one-time-code': [...opening('One-time code', 'Good', 'Material'), field('Verification code'), text('Changes: 0')],
  'good-cupertino': [...opening('Cupertino name fields with their purposes', 'Good', 'Cupertino'),
    field('Given name'), field('Family name'), text('Changes: 0')],
  // The bad examples read as the good ones do: the purpose is not heard.
  'bad-autofill-off': [...opening('Postal code with autofill turned off', 'Bad', 'Material',
    'Nothing says that the field holds the user\'s postal code, and the platform cannot offer to fill it in.'),
  field('Postal code'), text('Changes: 0')],
  'bad-wrong-hint': [...opening('Family name with the full name hint', 'Bad', 'Material',
    'The field says it holds the user\'s full name, so the platform offers the whole name for a family name.'),
  field('Family name'), text('Changes: 0')],
  'bad-no-group': [...opening('New account fields with no autofill group', 'Bad', 'Material',
    'The platform is told about one field at a time, so it cannot offer to fill or save the email and the new password together.'),
  field('Email'), secure('New password'), text('Changes: 0')],
};

/** slug -> the announcements alone, in order. */
export const EXPECTED = Object.fromEntries(
  Object.entries(EXPECTED_STOPS).map(([slug, stops]) => [slug, stops.map((s) => s.speech)]));

export const SLUGS = Object.keys(EXPECTED);

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/** How a phrase heard after its move's window closed is kept. */
export const LATE = '[late] ';
const isLate = (phrase) => phrase.startsWith(LATE);
const unmarked = (phrase) => (isLate(phrase) ? phrase.slice(LATE.length) : phrase);
/** A stop's phrases heard within its move's window. */
export const onTime = (phrases) => phrases.filter((p) => !isLate(p));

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
 * The fault in one stop before the count, judged on its phrases within the
 * window (`phrases`), or null; with `growing`, the stop may still grow, so
 * no speech yet is no fault.
 */
function stopFault(want, phrases, growing) {
  const heard = speechOf(phrases, want.help);
  if (heard.length > 1 || (heard.length === 1 && heard[0] !== want.speech)) {
    return `expected exactly "${want.speech}", heard ${JSON.stringify(heard)}`;
  }
  if (heard.length === 1 || growing) return null;
  const helpAlone = want.helpAlone && phrases.some((p) => want.help.includes(tidy(p)));
  if (helpAlone || phrases.some(isNotification)) return null;
  return `expected exactly "${want.speech}", heard ${JSON.stringify(phrases.map(tidy))}`;
}

/**
 * The fault in one stop after the count, or null: the count again with its
 * help, its help alone, or one "end of group" with a group's help; with
 * `growing`, no speech yet, or a group's help with no speech yet, is no
 * fault.
 */
function tailFault(count, phrases, growing) {
  const all = phrases.map(tidy).filter((p) => p !== '' && !isNotification(p));
  const heard = all.filter((p) => !TEXT_HELP.includes(p) && !GROUP_HELP.includes(p));
  const helps = all.filter((p) => TEXT_HELP.includes(p) || GROUP_HELP.includes(p));
  if (heard.length > 1) return JSON.stringify(heard);
  if (heard.length === 1 && heard[0] !== count && heard[0] !== END_OF_GROUP) return JSON.stringify(heard);
  // A group's help only with "end of group"; text's help with the count,
  // or alone. While the stop grows, a group's help with no speech yet may
  // still be followed by "end of group", so it is no fault yet: a held
  // wrong must be one that nothing later in the stop can mend.
  if (growing && heard.length === 0 && helps.every((p) => GROUP_HELP.includes(p))) return null;
  const fits = heard[0] === END_OF_GROUP ? GROUP_HELP : TEXT_HELP;
  const misfit = helps.find((p) => !fits.includes(p));
  if (misfit) return `help of another kind${heard.length ? ` with "${heard[0]}"` : ' alone'}: ${JSON.stringify(misfit)}`;
  if (heard.length === 0 && helps.length === 0 && !growing && !phrases.some(isNotification)) {
    return JSON.stringify(phrases.map(tidy));
  }
  return null;
}

/**
 * Judges `stops`, the phrases heard at each stop from the first move after
 * Back, late phrases marked (LATE). With `live` the walk is still going:
 * only a fault that no later observation can undo is wrong, and anything
 * else is `pending`; `growing` says the last stop's move is still being
 * listened to. Otherwise the walk is over and `reachedEnd` says whether it
 * came to the end of the screen. Each stop is judged on what was heard in
 * its move's window, which is fixed once the move is done; a late phrase
 * can only add a fault: anything but the stop's own help (or a
 * notification) is wrong.
 */
function judge(slug, stops, { live = false, growing = false, reachedEnd = false } = {}) {
  const expected = EXPECTED_STOPS[slug];
  if (!expected) return wrong(`no expected speech for ${slug}`);
  const notified = stops.some((phrases) => phrases.some((p) => isNotification(unmarked(p))));
  const count = expected[expected.length - 1].speech;
  let counted = false; // the count's stop has passed
  let groupEnds = 0;
  let missed = null;
  for (let i = 0; i < stops.length; i++) {
    const phrases = onTime(stops[i]);
    const late = stops[i].filter(isLate).map(unmarked);
    const still = growing && i === stops.length - 1;
    const at = `stop ${i + 1}`;
    if (!counted) {
      const want = expected[i];
      const fault = stopFault(want, phrases, still);
      if (fault) return wrong(`${at}: ${fault}`);
      const stray = late.find((p) => !want.help.includes(tidy(p)) && !isNotification(p));
      if (stray !== undefined) return wrong(`${at}, "${want.speech}": then, late, ${JSON.stringify(stray)}`);
      if (speechOf(phrases, want.help).length === 0 && !still && phrases.some((p) => want.help.includes(tidy(p)))) {
        missed ??= i;
      }
      if (i === expected.length - 1 && !still) counted = true;
      continue;
    }
    const fault = tailFault(count, phrases, still);
    if (fault) return wrong(`${at}, after the count: ${fault}`);
    if (speechOf(phrases, []).includes(END_OF_GROUP)) {
      groupEnds += 1;
      if (groupEnds > 1) return wrong(`${at}, after the count: "${END_OF_GROUP}" a second time`);
    }
    const heard = speechOf(phrases, [...TEXT_HELP, ...GROUP_HELP]);
    const fits = heard[0] === END_OF_GROUP ? GROUP_HELP : TEXT_HELP;
    const stray = late.find((p) => !fits.includes(tidy(p)) && !isNotification(p));
    if (stray !== undefined) return wrong(`${at}, after the count: then, late, ${JSON.stringify(stray)}`);
  }
  if (live) return { verdict: 'pending', reason: 'the walk is not over' };
  if (!counted) {
    if (!reachedEnd) {
      if (notified) return { verdict: 'incomplete-notification', reason: 'a macOS notification was read during the walk' };
      return { verdict: 'incomplete', reason: 'the walk did not reach the end of the screen' };
    }
    return wrong(`stop ${stops.length + 1}, "${expected[stops.length].speech}", was never reached`);
  }
  if (notified) return { verdict: 'incomplete-notification', reason: 'a macOS notification was read during the walk' };
  if (missed !== null) {
    return { verdict: 'incomplete', reason: `at stop ${missed + 1}, "${expected[missed].speech}", only VoiceOver's help was caught; record again` };
  }
  if (!reachedEnd) return { verdict: 'incomplete', reason: 'the walk did not reach the end of the screen' };
  return { verdict: 'right', reason: 'every stop was its whole expected announcement' };
}

/**
 * Judges one whole walk of `slug`: `stops` is the phrases heard at each
 * stop, in order, from the first move after Back; `reachedEnd` whether the
 * walk came to the end of the screen. Returns { verdict, reason }: right,
 * wrong, incomplete (the walk did not reach the end, or a stop on text
 * caught only its help), or incomplete-notification.
 */
export const judgeWalk = (slug, stops, reachedEnd) => judge(slug, stops, { reachedEnd });

/**
 * Judges a walk still going: wrong if a fault already shows that nothing
 * later can undo, otherwise pending. `growing`: the last stop's move is
 * still being listened to.
 */
export const judgeSoFar = (slug, stops, growing = true) => judge(slug, stops, { live: true, growing });

/** What a record shows of a walk: each stop's phrases, " + " within a stop. */
export const shownOf = (stops) => stops.map((phrases) => phrases.map(tidy).join(' + ') || '(nothing)').join(' / ');

/**
 * One record for tool/voiceover_web.py: `F04VO <browser> <slug>
 * [verdict <status>] | <stops>`, to which keepAttempts adds the attempt
 * (withAttempt in vo_logic.js).
 */
export const record = (browser, slug, stops, judged) =>
  `F04VO ${browser} ${slug} [verdict ${judged.verdict}] | ${shownOf(stops)}`;

/** The record of an attempt that stopped before its walk was judged. */
export const abortedRecord = (browser, slug, why) =>
  `F04VO ${browser} ${slug} [aborted] | ${tidy(String(why)).slice(0, 300)}`;

/**
 * Holds the walk's record with keepAttempts' `log.hold`, under 'walk', when
 * the walk so far is already wrong; does nothing otherwise. Synchronous, so
 * walk() calls it on each observation, before any further await.
 */
export function holdWalk({ browser, slug, stops, log, growing = true }) {
  const judged = judgeSoFar(slug, stops, growing);
  if (judged.verdict === 'wrong') log.hold('walk', record(browser, slug, stops, judged));
  return judged;
}

/**
 * The walk, on `slug`, from Back to the end of the screen. Every call it
 * awaits is passed in: `readPhrase()` VoiceOver's last phrase,
 * `readLogged()` Guidepup's record of the last move, `next()` one VO-Right,
 * `wait()` the 50 ms between reads, `position()` where VoiceOver's cursor
 * is; `now()` the clock. Each move is listened to for `listenMs`. A move
 * is a new stop, as in stopsToEnd (vo_logic.js), if the cursor moved or it
 * said something new (on the first move, anything); a new phrase that does
 * not begin the stop before is judged as part of a new stop as it arrives,
 * and one that does waits for the cursor's position. The walk ends after two moves in a row that do
 * neither. Every observation is judged and, if the walk is then wrong,
 * held before the next await; the walk's record is printed under 'walk'
 * at the end. Returns the verdict.
 */
export async function walk({ browser, slug, log, readPhrase, readLogged, next, wait, position, now = Date.now,
  listenMs = 1500, max = 30 }) {
  const stops = [];
  let last = tidy(await readPhrase());
  let where = await position();
  let unmoved = 0;
  let reachedEnd = false;
  const begins = (phrases, done) => phrases.every((p, i) => done[i] === p);
  for (let i = 0; i < max && !reachedEnd; i++) {
    // A phrase new since the last read came after the last window closed:
    // it is the stop VoiceOver is on (the last one; a move that made no new
    // stop left the cursor where it was).
    const before = tidy(await readPhrase());
    if (before && before !== last) {
      if (stops.length > 0) {
        stops[stops.length - 1].push(LATE + before);
        holdWalk({ browser, slug, stops, log, growing: false });
      }
      last = before;
    }
    await next();
    // Guidepup's record of the move first, if it is new; then each change
    // of VoiceOver's last phrase from the phrase before the move, so a read
    // that still has that phrase is not taken for a new one.
    const logged = tidy(await readLogged());
    const reads = [];
    const movePhrases = () => {
      const phrases = logged && logged !== last ? [logged] : [];
      for (const p of newPhrases(last, reads)) if (p !== phrases[phrases.length - 1]) phrases.push(p);
      return phrases;
    };
    let kept = 0;
    const heard = () => {
      const phrases = movePhrases();
      if (phrases.length > kept) {
        kept = phrases.length;
        const done = stops.length ? onTime(stops[stops.length - 1]) : null;
        if (!done || !begins(phrases, done)) holdWalk({ browser, slug, stops: [...stops, phrases], log });
      }
    };
    heard();
    const end = now() + listenMs;
    let lastRead = last;
    while (now() < end) {
      const read = tidy(await readPhrase());
      reads.push(read);
      if (read) lastRead = read;
      heard();
      await wait();
    }
    const phrases = movePhrases();
    last = lastRead;
    const at = await position();
    const done = stops.length ? onTime(stops[stops.length - 1]) : null;
    // Unlike stopsToEnd, a first move that says anything is a stop even if
    // the cursor did not move, as its phrases were judged as they came.
    const spokeAnew = phrases.length > 0 && (done === null || JSON.stringify(phrases) !== JSON.stringify(done));
    if (at === where && !spokeAnew) {
      unmoved += 1;
      if (unmoved === 2) reachedEnd = true;
      continue;
    }
    unmoved = 0;
    where = at;
    stops.push(phrases);
    holdWalk({ browser, slug, stops, log, growing: false });
  }
  const judged = judgeWalk(slug, stops, reachedEnd);
  log.print(record(browser, slug, stops, judged), 'walk');
  log.done();
  return judged;
}

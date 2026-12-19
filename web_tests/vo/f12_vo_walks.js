// How web_tests/vo/f12_stepper_spinbutton_vo.spec.js judges what VoiceOver
// says in each example: on Decrease and on Increase, each given DOM focus,
// and after VoiceOver's own activation of Increase, which takes the value
// to its maximum. Kept apart from the spec, with no VoiceOver and no
// browser, so that web_tests/f12_stepper_spinbutton.spec.js can test it on
// made-up phrases in CI, as C14's c14_vo_walks.js is.
//
// Each phrase is judged alone and whole: it must be one of the forms of an
// element the row allows (buttonForm, nameForm, VALUE_FORM), so a name
// in one phrase and a role in another cannot pass. VoiceOver's hints and
// macOS notifications are handled by exact copies of C14's helpers
// (HINT_SENTENCES to isHint), and every judge refuses a capture that mixes
// a notification with page speech first.

export const ALL = ['good-material', 'good-cupertino', 'good-live-value', 'bad-unnamed-buttons', 'bad-silent-value'];

/**
 * The examples whose step buttons are IconButtons with a tooltip, which
 * Flutter announces by itself as the button gets focus (`RawTooltip` calls
 * `SemanticsService.tooltip`): only for these may a button's name be heard
 * alone (FL-008). good-cupertino's CupertinoButtons have no tooltip, and
 * their names were never heard alone; bad-unnamed-buttons' have none.
 */
export const TOOLTIPS = ['good-material', 'good-live-value', 'bad-silent-value'];

/** The examples with a number field; the others show a value text. */
export const FIELDS = ['good-material', 'good-cupertino', 'bad-unnamed-buttons'];

/** The step buttons' names. bad-unnamed-buttons' have none (its defect). */
export const NAMES = {
  'good-material': ['Decrease quantity', 'Increase quantity'],
  'good-cupertino': ['Decrease quantity', 'Increase quantity'],
  'good-live-value': ['Decrease tickets', 'Increase tickets'],
  'bad-unnamed-buttons': [null, null],
  'bad-silent-value': ['Decrease tickets', 'Increase tickets'],
};

// From here to isHint: copied whole from web_tests/vo/c14_vo_walks.js;
// keep the two the same.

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
  /You are currently (?:on|in) (?:a|an) (?:heading level \d|(?:radio|pop up|menu|toggle|disclosure triangle|tab) button|(?:secure )?text field|search (?:field|text field)|check ?box|combo box|list box|menu (?:item|bar)|tab group|web (?:area|content)|alert dialog|[a-z]+)(?:, inside of (?:a |an )?(?:web content|web area|dialog|alert dialog|group|[a-z]+))?\.?/g,
  // How to act, up to the exact key command, so that speech after a
  // command with no full stop is kept (Codex, review round 5 of C09).
  /\bTo [^.,]+, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?\.?/g,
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
// `notification` marks the capture as spoiled, not a reading of the page:
// its record says so in a field of its own (status), which no speech can
// fake. The verdict is unchanged. As C16's.
const mixedVerdict = (p) => ({ verdict: 'wrong', notification: true, reason: `a notification was read together with page speech, record again: "${p}"` });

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

/**
 * Each phrase with page speech in `phrases`: `p`, its speech, hints taken
 * out, and `mixed`, whether the raw phrase holds a notification read with
 * page speech (mixedNotification), which no judge can read safely. Phrases
 * with no page speech (a hint alone, a notification alone) are dropped.
 */
const pageItems = (phrases) => phrases
  .map((raw) => ({ p: speech(raw), mixed: mixedNotification([raw]) !== null }))
  .filter(({ p }) => p !== '');

/** The page's speech in `phrases`, hints taken out, phrases with none dropped. */
export const heardOf = (phrases) => phrases.map(speech).filter((p) => p !== '');

/**
 * Whether `phrase` is nothing but VoiceOver's hints (or a notification):
 * its "button" never counts as Difficulty's or Close's role.
 */
export const isHint = (phrase) => speech(phrase) === '';

/**
 * The page's speech in `phrase` as one announcement to compare whole: its
 * hints taken out (speech), commas and full stops as spaces, white space
 * as one space. VoiceOver's last phrase comes with or without commas. As
 * C14's.
 */
export const announcement = (raw) => speech(raw).replace(/[,.]/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * A step button, read whole: "<name> button", or "button" alone for
 * bad-unnamed-buttons' (its defect, FL-008's second item aside).
 */
export const buttonForm = (name) => new RegExp(`^${name === null ? '' : `${name} `}button$`);

/**
 * Decrease read as its cursor first comes to it from the heading: its
 * button form, and after it " group" where VoiceOver also names the
 * unnamed role="group" element it enters (every example's Decrease has
 * one around it, the screen's column; heard on the first attempt of
 * good-material and good-cupertino in the second recording), as C14's
 * BARRIER_FORM allows.
 */
const enteringForm = (name) => new RegExp(`^${name === null ? '' : `${name} `}button(?: group)?$`);

/**
 * The button's name said again as a phrase of its own right after its
 * announcement: an IconButton's tooltip, which VoiceOver in Chromium reads
 * as a second item (FL-008).
 */
const nameForm = (name) => (name === null ? null : new RegExp(`^${name}$`));

/** good-live-value's live region after the step, read whole. */
export const VALUE_FORM = /^Tickets: 5$/;

const isOne = (raw, form) => form !== null && form.test(announcement(raw));

/**
 * The newly heard phrases of a capture: each read that differs from the
 * one before it, the first compared with `before`, what VoiceOver had said
 * before the action; empty reads left out. As C14's.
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

const said = (phrases) => phrases.join(' / ') || '(nothing new)';
const wrong = (reason) => ({ verdict: 'wrong', reason });
const right = (reason) => ({ verdict: 'right', reason });
const incomplete = (reason) => ({ verdict: 'incomplete', reason });

/** A capture spoiled by a notification read with page speech, or null. */
function spoiled(phrases) {
  const p = mixedNotification(phrases);
  return p === null ? null : mixedVerdict(p);
}

/**
 * Judges what VoiceOver says when a step button, `which` ('down' or 'up'),
 * is given DOM focus: at least one phrase, every phrase the button's
 * announcement or, right after one, its name alone (FL-008), and at least
 * one announcement. In bad-unnamed-buttons the announcement is "button"
 * alone, its defect: written to fail when the buttons get a name.
 */
export function judgeButton(slug, which, phrases) {
  const name = NAMES[slug][which === 'down' ? 0 : 1];
  const items = pageItems(phrases);
  const form = which === 'down' ? enteringForm(name) : buttonForm(name);
  // Wrong is final: every clean phrase is judged first, so one that may not
  // be heard is wrong even beside a phrase mixed with a notification, which
  // cannot be judged (Codex, F12 round 4). A name alone right after a mixed
  // phrase is not judged either: what came before it is not known.
  for (const [i, { p, mixed }] of items.entries()) {
    if (mixed || isOne(p, form)) continue;
    if (TOOLTIPS.includes(slug) && i > 0 && isOne(p, nameForm(name))
      && (items[i - 1].mixed || isOne(items[i - 1].p, form))) continue;
    return wrong(`"${p}" is not ${name ?? 'a button with no name'} read as a button`);
  }
  { const s = spoiled(phrases); if (s) return s; }
  if (items.length === 0) return incomplete('nothing was said');
  return right(`read as ${name === null ? 'a button with no name' : `"${name} button"`}`);
}

/**
 * What may be heard after the activation, Decrease's readings apart:
 * VoiceOver follows DOM focus to Decrease, the control focused before
 * Increase in this walk (FL-633), and reads it as on its own, or, for an
 * IconButton (TOOLTIPS), by its name alone, the tooltip Flutter announces
 * as the button gets focus, the only reading of it heard in the first
 * recording. good-live-value's value (VALUE_FORM) is the only other
 * phrase let pass.
 */
const downForms = (slug) => {
  const down = NAMES[slug][0];
  return [buttonForm(down), ...(TOOLTIPS.includes(slug) ? [nameForm(down)] : [])];
};

/**
 * Judges what VoiceOver says after its own activation of Increase from the
 * speech alone, before anything is read from the page, so that the verdict
 * stands whatever a read after it does (Codex, F12 round 1): every phrase
 * must be Decrease (downForms) or, in good-live-value, the new value; in
 * good-live-value the value must be heard; bad-silent-value's value must
 * not be, its defect, nor the fields' (R4). Nothing heard is incomplete.
 * Decrease not heard is left to judgeStep, which knows where focus went.
 * With `complete: false`, during the capture, speech still to come (the
 * live value) is not asked for: only what was heard is judged.
 */
export function judgeStepSpeech(slug, phrases, { complete = true } = {}) {
  const items = pageItems(phrases);
  const allowed = [...downForms(slug), ...(slug === 'good-live-value' ? [VALUE_FORM] : [])];
  // Wrong is final: the clean phrases first, a mixed one left unjudged.
  for (const { p, mixed } of items) {
    if (mixed || allowed.some((f) => isOne(p, f))) continue;
    return wrong(`"${p}" was said, which is not Decrease${slug === 'good-live-value' ? ' or the value' : ''}`);
  }
  { const s = spoiled(phrases); if (s) return s; }
  const heard = items.map(({ p }) => p);
  if (heard.length === 0) return incomplete('nothing was said: no proof the capture was live');
  if (complete && slug === 'good-live-value' && !heard.some((p) => isOne(p, VALUE_FORM))) return wrong('the new value, "Tickets: 5", was not said');
  return right('the speech is Decrease and the value as allowed');
}

/**
 * Judges what VoiceOver says after its own activation of Increase, with
 * what was read from the page then: `value`, the example's value, which
 * must be the maximum, 5, and `focus`, the part of the example with DOM
 * focus, which must be the control focused before Increase (FL-633). In
 * this walk that is Decrease in every example, the field ones included:
 * the walk gives Decrease DOM focus just before Increase (first
 * recording). VoiceOver follows DOM focus, so it must read Decrease
 * (downForms), which is also the proof that the capture was live. The
 * speech is judged first, by judgeStepSpeech.
 */
export function judgeStep(slug, phrases, { value, focus }) {
  // Wrong is final, and a printed verdict is never weaker than one held:
  // a clean wrong phrase, then the value and focus, observed apart from the
  // speech, before an incomplete or spoiled speech verdict (Codex, F12
  // round 4).
  const speech = judgeStepSpeech(slug, phrases);
  if (speech.verdict === 'wrong' && !speech.notification) return speech;
  if (value !== '5') return wrong(`the activation did not step to the maximum: the value is ${value}`);
  if (focus !== 'down') return wrong(`DOM focus went to ${focus}, not Decrease (FL-633)`);
  if (speech.verdict !== 'right') return speech;
  if (!heardOf(phrases).some((p) => downForms(slug).some((f) => isOne(p, f)))) {
    return incomplete('Decrease, where DOM focus went, was not read: no proof the capture was live');
  }
  return right(slug === 'good-live-value'
    ? 'the new value was said, and VoiceOver followed focus to Decrease (FL-633)'
    : 'the new value was not said; VoiceOver followed focus to Decrease (FL-633)');
}

/**
 * The step row so far, once DOM focus has been read and before the value
 * is: the speech's verdict if it is wrong or spoiled, wrong if focus is
 * not on Decrease (FL-633), and otherwise incomplete, the value not read.
 */
export function judgeStepFocus(slug, phrases, focus) {
  const speech = judgeStepSpeech(slug, phrases);
  if (speech.verdict === 'wrong' && !speech.notification) return speech;
  if (focus !== 'down') return wrong(`DOM focus went to ${focus}, not Decrease (FL-633)`);
  if (speech.notification) return speech;
  return incomplete('the value was not read');
}

/**
 * The step row, as the spec records it, each observation held before the
 * next await (Codex, F12 rounds 1 and 3):
 *
 * 1. the speech, judged alone (judgeStepSpeech) and held under 'step' as
 *    wrong, as spoiled, or else as incomplete, the page not read;
 * 2. `readFocus()`, then judged with the speech (judgeStepFocus) and held
 *    again, a wrong focus as wrong, before the value is read;
 * 3. `readValue()`, then the full verdict (judgeStep) printed in place of
 *    the held record.
 *
 * If a read throws, the attempt stops and its afterEach prints the record
 * held last: whatever was already wrong stays wrong, and a passing retry
 * cannot hide it.
 */
export async function recordStep({ browser, slug, phrases, readFocus, readValue, log }) {
  const speech = judgeStepSpeech(slug, phrases);
  const held = speech.verdict === 'wrong' || speech.notification
    ? speech
    : incomplete('the page was not read after the capture');
  log.hold('step', stepRecord(browser, slug, phrases, { value: 'not read', focus: 'not read' }, held));
  const focus = await readFocus();
  log.hold('step', stepRecord(browser, slug, phrases, { value: 'not read', focus }, judgeStepFocus(slug, phrases, focus)));
  const value = await readValue();
  const step = judgeStep(slug, phrases, { value, focus });
  log.print(stepRecord(browser, slug, phrases, { value, focus }, step), 'step');
  return step;
}

/** A phrase as read from VoiceOver, its runs of white space as one. */
export const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * What a row's capture so far is held as: its judge's verdict when that is
 * final whatever comes later, a phrase that may not be heard (wrong) or a
 * notification read with page speech (spoiled), and otherwise incomplete,
 * the capture not done. Missing speech is judged only when it is done.
 */
const soFar = (judged) => (judged.verdict === 'wrong' || judged.notification
  ? judged
  : incomplete('the capture did not finish'));

/** The onPhrases of a button row's capture: holds its verdict so far under `which`. */
export const holdButton = (log, browser, slug, which) => (phrases) =>
  log.hold(which, buttonRecord(browser, slug, which, phrases, soFar(judgeButton(slug, which, phrases))));

/** The onPhrases of the step's capture: holds its speech-only verdict so far under 'step'. */
export const holdStep = (log, browser, slug) => (phrases) =>
  log.hold('step', stepRecord(browser, slug, phrases, { value: 'not read', focus: 'not read' },
    soFar(judgeStepSpeech(slug, phrases, { complete: false }))));

/**
 * One capture: `act()`, then VoiceOver's last phrase read with `read()`
 * every `every` ms for `ms`, and the new phrases since `before` returned.
 * After each read, and before anything else is awaited, `onPhrases` gets
 * the phrases so far, synchronously, so the row's verdict so far is held
 * (holdButton, holdStep) before a wait or a read that may throw (Codex,
 * F12 round 2: "Tickets: 5" heard in bad-silent-value, then the wait threw
 * and the attempt left only an aborted record). `now` is for the tests.
 */
export async function captureHeld({ before, act, read, wait, ms, every, onPhrases, now = Date.now }) {
  const first = tidy(before);
  await act();
  const observations = [];
  const end = now() + ms;
  while (now() < end) {
    observations.push(tidy(await read()));
    onPhrases(newPhrases(first, observations));
    await wait(every);
  }
  return newPhrases(first, observations);
}

/**
 * The statuses a record may carry in its `[verdict …]` field, which
 * tool/voiceover_web.py reads instead of the text after " | ". As C14's.
 */
export const STATUSES = ['right', 'wrong', 'incomplete', 'incomplete-notification'];

/** The status of a judgement, for its record's `[verdict …]` field. */
export function status(judged) {
  const s = judged.notification ? 'incomplete-notification' : judged.verdict;
  if (!STATUSES.includes(s)) throw new Error(`not a verdict: ${s}`);
  return s;
}

/**
 * One judged row's log record, `F12VO <browser> <key> [verdict <status>] |
 * <what was heard> [<state>] (<verdict>: <reason>)`, as C14's.
 */
const judgedRecord = (browser, key, phrases, state, judged) =>
  `F12VO ${browser} ${key} [verdict ${status(judged)}] | ${said(phrases)}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;

/** The record of an attempt that stopped before it was done. As C14's. */
/**
 * Why an attempt stopped, in fixed words only: no part of the error's text
 * is copied, except the method name and numbers of a Playwright timeout,
 * since an error may quote what VoiceOver said (assertCaptureIsLive and
 * waitUntilQuiet quote its last phrase, a failed AppleScript read its
 * output), and a quote cannot be cut out of free text safely: the phrase
 * may hold quotes or line breaks itself (Codex, F12 rounds 4 and 5).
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
  `F12VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

/** The record of what was said on a step button, judged by judgeButton. */
export const buttonRecord = (browser, slug, which, phrases, judged) =>
  judgedRecord(browser, `${slug}-${which}`, phrases, '', judged);

/** The record of what was said after the activation, judged by judgeStep. */
export const stepRecord = (browser, slug, phrases, { value, focus }, judged) =>
  judgedRecord(browser, `${slug}-step`, phrases, `value ${value}; focus on ${focus}`, judged);

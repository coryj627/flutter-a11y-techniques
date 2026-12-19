// How web_tests/vo/f16_date_time_pickers_vo.spec.js judges what VoiceOver
// on macOS says in F16's pickers. Kept apart from the spec, with no
// VoiceOver and no browser, so that web_tests/f16_date_time_pickers.spec.js
// can test the judges on made-up phrases in CI.
//
// Every judge reads whole phrases: a phrase is compared whole with what is
// expected (trimmed, runs of white space made one), never searched for a
// word, so a name found inside another phrase cannot pass for it. Each
// phrase is judged alone, never the phrases joined. VoiceOver's own hints
// ("You are currently on ...", "To ... press Control-Option-...") are left
// out before judging: they are VoiceOver's, not the page's.

export const DATE_TITLE = 'Select departure date';
export const TIME_TITLE = 'Select departure time';

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/** Whether `phrase` is one of VoiceOver's own hints. */
export const isHint = (phrase) => /^You are currently on\b/.test(phrase) || /\bpress Control-Option\b/.test(phrase);

/** The phrases with VoiceOver's hints and empty phrases left out, each tidied. */
export const pagePhrases = (phrases) => phrases.map(tidy).filter((p) => p !== '' && !isHint(p));

/**
 * The texts of an example's screen, which VoiceOver must not read while a
 * picker is open: the app bar's Back button, the "Example" heading, the
 * screen's title line, and the button that opened the picker.
 */
const BEHIND = [/^Back\b/, /\bExample\b/, /\bFerry to Brier Island\b/, /\bDeparture (?:date|time): /];

/** Whether `phrase` reads the screen behind an open picker. */
export const readsBehind = (phrase) => BEHIND.some((re) => re.test(phrase));

/**
 * How `phrase` announces a dialog: null when it does not; `{ named: true,
 * name }` for "<name> dialog ...", the name being everything before
 * "dialog"; `{ named: false }` for a bare "dialog" or VoiceOver's summary
 * of a dialog with no name, "<first item> and <n> more items dialog" (C08).
 */
export function dialogForm(phrase) {
  if (isHint(phrase)) return null;
  const m = phrase.match(/\b(?:web )?dialog\b/i);
  if (!m) return null;
  const before = phrase.slice(0, m.index).replace(/^[\s,.]+|[\s,.]+$/g, '');
  if (before === '' || /\band \d+ more items?$/i.test(before)) return { named: false };
  return { named: true, name: before };
}

/**
 * What each row must hear, measured in the first recording
 * (docs/evidence/F16/voiceover-web.md, and the spec's section 7): for a
 * row read where VoiceOver's cursor is put, `first`, the whole phrases one
 * of which must be the first the page gives; for a walk, `all`, whole
 * phrases each of which must be heard, in any order.
 */
/**
 * The first control read on an example screen, `phrase`, with and without
 * VoiceOver's "group" after it. Each such control is a child of the
 * screen's unnamed group (role="group", no label;
 * docs/evidence/probes/f16/web_opener_group.txt), and VoiceOver adds
 * "group" when its cursor comes into that group from outside it, which
 * some recordings did and others did not, row by row. Both are whole
 * utterances; nothing else is. Rows read inside a picker never take it.
 */
const enteringScreen = (phrase) => [phrase, `${phrase} group`];

export const EXPECT = {
  // VoiceOver reads a name and its role with no comma between them.
  'good-date-open': { first: enteringScreen('Departure date: Friday, January 15, 2027 button') },
  // The chosen day's state is aria-current, which VoiceOver reads as
  // "current item", not "selected" (FL-201).
  'good-date-chosen': { first: ['15, Friday, January 15, 2027 current item button'] },
  'good-date-today': { first: ['12, Tuesday, January 12, 2027, Today button'] },
  // From Switch to input, where VoiceOver is as the picker opens, six
  // moves reach the month buttons and the first days. Each month button is
  // read twice, its name and its tooltip, then its name alone. The year
  // button, between the header and Previous month in the DOM, is passed
  // over (FL-678): no phrase may name it, so the row fails once VoiceOver
  // reaches it.
  'good-date-moves': {
    all: ['Previous month', 'Next month', '1, Friday, January 1, 2027 button'],
    never: 'Select year',
  },
  // The positive control in the same launch: with VoiceOver's cursor put
  // on it, the year button is read, so it is in what VoiceOver sees.
  'good-date-year': { first: ['Select year January 2027 button'] },
  // FL-678 the other way: from Previous month, one move back reads the
  // header group's end, the next Switch to input; the year is passed over.
  'good-date-back': {
    all: ['end of Select departure date Fri, Jan 15 group', 'Switch to input Switch to input'],
    never: 'Select year',
  },
  'good-time-open': { first: enteringScreen('Departure time: 9:30 AM button') },
  // The hour, with VoiceOver's cursor put on it: the dialog's name, then
  // the slider, named by nothing but its value text (FL-028), then the
  // header's group.
  'good-time-hour': { first: ['Select departure time dialog Select hours 9 slider 9:30 AM Select departure time group'] },
  // The read-only field: its value, "contents selected", its label, and
  // "clickable text", not an edit field.
  'bad-read-only-field-field': {
    first: enteringScreen('Friday, January 15, 2027 contents selected Departure date clickable text'),
  },
  // A wheel: a slider named by nothing but its value (FL-673).
  'bad-cupertino-wheel-month': { first: enteringScreen('January slider') },
};

/**
 * Judges a row read where VoiceOver's cursor was put: the first phrase the
 * page gave must be, whole, one of the row's `first`. Returns `{ verdict,
 * reason }`, the verdict "right" or "wrong".
 */
export function judgeFirst(key, phrases) {
  const want = EXPECT[key]?.first;
  if (!want) throw new Error(`no expectation for ${key}`);
  const page = pagePhrases(phrases);
  if (page.length === 0) return { verdict: 'wrong', reason: 'nothing was said' };
  return want.includes(page[0])
    ? { verdict: 'right', reason: `read "${page[0]}"` }
    : { verdict: 'wrong', reason: `read "${page[0]}", not ${want.map((w) => `"${w}"`).join(' or ')}` };
}

/**
 * Judges what was said as a picker opened, with VoiceOver's activation of
 * its button: something from the page, nothing of the screen behind, and
 * a phrase that names the dialog by `title`, whole; any phrase that names a
 * dialog must name it by `title`.
 */
export function judgeOpening(title, phrases) {
  const page = pagePhrases(phrases);
  if (page.length === 0) return { verdict: 'wrong', reason: 'nothing was said as the picker opened' };
  const behind = page.find(readsBehind);
  if (behind) return { verdict: 'wrong', reason: `the screen behind was read: "${behind}"` };
  const naming = page.map(dialogForm).filter((f) => f?.named);
  const other = naming.find((f) => f.name !== title);
  if (other) return { verdict: 'wrong', reason: `the dialog was named "${other.name}", not "${title}"` };
  return naming.length > 0
    ? { verdict: 'right', reason: `the dialog was named "${title}"` }
    : { verdict: 'wrong', reason: `no phrase named the dialog "${title}": ${page.join(' / ')}` };
}

/**
 * Judges what was said as the time picker opened (FL-676): the browser's
 * focus goes to no element of it, and VoiceOver went to the barrier,
 * "Dismiss" (once "Dismiss group"), the first phrase, whole; no phrase
 * announces a dialog, named or not; nothing of the screen behind. Written
 * to fail once the picker is announced.
 */
export const UNANNOUNCED_FIRST = ['Dismiss', 'Dismiss group'];

export function judgeUnannounced(phrases) {
  const page = pagePhrases(phrases);
  if (page.length === 0) return { verdict: 'wrong', reason: 'nothing was said as the picker opened' };
  const behind = page.find(readsBehind);
  if (behind) return { verdict: 'wrong', reason: `the screen behind was read: "${behind}"` };
  const announced = page.find((p) => dialogForm(p));
  if (announced) return { verdict: 'wrong', reason: `a dialog was announced: "${announced}" (FL-676 fixed?)` };
  return UNANNOUNCED_FIRST.includes(page[0])
    ? { verdict: 'right', reason: `no dialog announced; VoiceOver went to "${page[0]}" (FL-676)` }
    : { verdict: 'wrong', reason: `read "${page[0]}", not ${UNANNOUNCED_FIRST.map((w) => `"${w}"`).join(' or ')}` };
}

/**
 * Judges a walk with VoiceOver's moves: something said, nothing of the
 * screen behind, and every one of the row's `all` heard, each whole.
 */
export function judgeWalk(key, phrases) {
  const want = EXPECT[key]?.all;
  if (!want) throw new Error(`no expectation for ${key}`);
  const page = pagePhrases(phrases);
  if (page.length === 0) return { verdict: 'wrong', reason: 'the moves said nothing' };
  const behind = page.find(readsBehind);
  if (behind) return { verdict: 'wrong', reason: `the screen behind was read: "${behind}"` };
  const never = EXPECT[key].never;
  const reached = never && page.find((p) => p.includes(never));
  if (reached) return { verdict: 'wrong', reason: `read "${reached}", which the row must pass over` };
  const missing = want.filter((w) => !page.includes(w));
  return missing.length === 0
    ? { verdict: 'right', reason: `read ${want.map((w) => `"${w}"`).join(', ')}` }
    : { verdict: 'wrong', reason: `never read: ${missing.map((w) => `"${w}"`).join(', ')}` };
}

/**
 * The phrases an action caused, from `observations`, the successive reads
 * of VoiceOver's last phrase after it, given `before`, the read just before
 * it: speech left unchanged from before is dropped; once something else
 * has been heard, a return to it is kept (as C08's newPhrases).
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

const shownOf = (phrases) => phrases.join(' / ') || '(nothing new)';

/**
 * A judged row's record, `F16VO <browser> <key> [verdict <status>] | <what
 * was heard> [<state>] (<verdict>: <reason>)`: the status is a field before
 * the separator, so the speech cannot change how tool/voiceover_web.py
 * classes the row.
 */
export function judgedRecord(browser, key, phrases, state, judged) {
  if (!['right', 'wrong'].includes(judged.verdict)) throw new Error(`not a verdict: ${judged.verdict}`);
  return `F16VO ${browser} ${key} [verdict ${judged.verdict}] | ${shownOf(phrases)}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;
}

/** A row that is recorded, not judged: what was heard and what the page showed. */
export const plainRecord = (browser, key, phrases, state) =>
  `F16VO ${browser} ${key} | ${shownOf(phrases)}${state ? ` [${state}]` : ''}`;

/** The record of an attempt that stopped before it was done. */
export const abortedRecord = (browser, slug, error) =>
  `F16VO ${browser} ${slug} [aborted] | ${String(error?.message ?? error).split('\n')[0]}`;

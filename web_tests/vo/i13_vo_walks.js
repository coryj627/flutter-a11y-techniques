// How web_tests/vo/i13_drag_and_drop_alternatives_vo.spec.js judges what
// VoiceOver says in each example. Kept apart from the spec, with no
// VoiceOver and no browser, so that
// web_tests/i13_drag_and_drop_alternatives.spec.js can test it on made-up
// phrases in CI, as F12's f12_vo_walks.js is.
//
// The rows of an example (ROWS), in order:
// - `radio`, `button`: the chosen trail's radio button and a move button,
//   each given DOM focus;
// - `step`: VoiceOver's own activation (VO-Space) of that button: what the
//   status line says, and where DOM focus went, which VoiceOver follows;
// - `walk`, in the two examples that have no control: VO-Right from the
//   heading Example to the status line.
//
// Each phrase is judged whole, VoiceOver's hints left out: the row's page
// speech must be, in order and each once, part of one of the row's lists,
// and must hold every phrase the row requires. A hint is shown in the record
// and never judged, nor taken for the row's speech: the first one heard may
// belong to the row before.
//
// What is wrong is final. A capture that has ended is judged alone first,
// silence included, and nothing heard after it, a notification either, can
// weaken a wrong verdict: it can only make a right one worse.
import { abortReason, isNotification, mixedNotification, newPhrases, tidy } from './f12_vo_walks.js';

export const GOOD = ['good-material', 'good-cupertino', 'good-widgets'];
const WALKED = ['bad-actions-only', 'bad-drag-only'];
export const ALL = [...GOOD, ...WALKED, 'bad-focus-lost'];

/**
 * VoiceOver's own hints, whole sentences: where the cursor is, with a place
 * ("3 of 5") and "inside of web content" or without them; how to act; and
 * the "more content" sentence.
 */
const HINTS = [
  /You are currently (?:on|in) (?:a|an) (?:heading level \d|selectable text|radio button|text element|web (?:area|content)|[a-z]+)(?:, \d+ of \d+)?(?:, inside of (?:a |an )?(?:web content|web area|radio group|group|[a-z]+))?\.?/g,
  /\bTo [^.,]+, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?\.?/g,
  /\bPress Control-Option-Command-Slash to bring up the more content menu\.?/g,
];

/** The page's speech in `phrase`: its hints taken out, commas and full stops as spaces; '' for a hint or a notification alone. */
export function speech(phrase) {
  if (isNotification(phrase)) return '';
  let out = phrase;
  for (const re of HINTS) out = out.replace(re, ' ');
  return out.replace(/[,.]/g, ' ').replace(/\s+/g, ' ').trim();
}

const GROUP = 'Trail to move radio group';
// The chosen radio button given focus: VoiceOver names the group it enters
// after it, as F18's "3 stars selected radio button, 3 of 5 Rating radio
// group". Never without the trail's name.
const RADIO = new RegExp(`^(?:${GROUP} )?Lake loop selected radio button(?: 1 of 4)?(?: ${GROUP})?$`);
// Leaving a named group is a phrase of its own in every recording of one.
const LEFT = new RegExp(`^end of ${GROUP}$`);
// A button; " group" where VoiceOver also names the unnamed group around it.
const button = (name) => new RegExp(`^${name} button(?: group)?$`);
// An IconButton's tooltip, which Flutter announces as the button gets focus
// (FL-008).
const tooltip = (name) => new RegExp(`^${name}$`);
const line = (text) => new RegExp(`^${text}(?: group)?$`);

/** An item of a row's list: the form of one phrase, and whether the row requires it. */
const must = (form) => ({ form, required: true });
const may = (form) => ({ form, required: false });

// Leaving or entering the unnamed group around a row of bad-focus-lost.
const IN_ROW = /^(?:end of )?(?:Lake loop|Fern walk) group$/;

const radio = { lists: [[may(new RegExp(`^${GROUP}$`)), must(RADIO)], [must(RADIO), may(new RegExp(`^${GROUP}$`))]] };
const moveButton = (name) => ({ name, lists: [[may(LEFT), must(button(name))], [must(button(name)), may(LEFT)]] });
/** A button in a row: its tooltip is announced before or after it is read. */
const rowButton = (name) => ({ name, lists: [
  [may(IN_ROW), may(IN_ROW), may(tooltip(name)), must(button(name))],
  [may(IN_ROW), may(IN_ROW), must(button(name)), may(tooltip(name))],
] });
/** The status line said, and a button VoiceOver may read again before or after it. */
const step = (status, focus, again) => ({
  status, focus,
  lists: [[...again, must(line(status))], [must(line(status)), ...again]],
});
const oneList = {
  radio,
  button: moveButton('Move Lake loop down'),
  step: step('Lake loop is now 2 of 4', 'Move Lake loop down', [may(button('Move Lake loop down'))]),
};
const TRAIL = '(?:Lake loop|Mill path|Fern walk|Ridge way)';
const LEAVING = may(new RegExp(`^end of (?:${TRAIL} )?group$`));
const heading = (name) => may(new RegExp(`^heading level 3 ${name}$`));
// Each trail read, with no control: the defect.
const read = (trail) => [must(line(trail)), LEAVING];
const walk = (instruction, ...items) => ({ walk: { lists: [[may(line(instruction)), ...items.flat(), must(line('Nothing moved yet'))]] } });

/** The lists each row of each example is judged by, and for a step the status line and DOM focus after it. */
export const ROWS = {
  'good-material': oneList,
  'good-cupertino': oneList,
  'good-widgets': {
    radio,
    button: moveButton('Move Lake loop to Saturday'),
    // The same button, which now has the name of the other list.
    step: step('Lake loop is now in Saturday', 'Move Lake loop to Ideas', [may(button('Move Lake loop to Ideas'))]),
  },
  'bad-actions-only': walk('Put the trails in the order you will walk them Drag a trail to move it',
    read('Lake loop'), read('Mill path'), read('Fern walk'), read('Ridge way')),
  'bad-drag-only': walk('Plan your Saturday Drag a trail to the other list by its handle',
    heading('Ideas'), read('Lake loop'), read('Mill path'), read('Fern walk'), heading('Saturday'), read('Ridge way')),
  'bad-focus-lost': {
    // Lake loop's Move down first, so that it is the control focused before.
    before: rowButton('Move Lake loop down'),
    button: rowButton('Move Fern walk up'),
    // The defect: DOM focus, and VoiceOver with it, is on another trail's
    // button. Written to fail when focus stays.
    step: step('Fern walk is now 2 of 4', 'Move Lake loop down',
      [may(IN_ROW), may(IN_ROW), may(tooltip('Move Lake loop down')), may(button('Move Lake loop down')), may(tooltip('Move Lake loop down'))]),
  },
};

const wrong = (reason) => ({ verdict: 'wrong', reason });
const incomplete = (reason) => ({ verdict: 'incomplete', reason });

/**
 * Holds `said`, phrases of page speech, against `list`: `stray`, the first
 * that is not the list's next item or a later one, and `missing`, the first
 * required item that was not said. An item is said once: said again, or out
 * of order, a phrase is a stray.
 */
function against(said, list) {
  let at = 0;
  const met = new Set();
  for (const p of said) {
    const i = list.findIndex(({ form }, k) => k >= at && form.test(p));
    if (i < 0) return { stray: p, missing: null };
    met.add(i);
    at = i + 1;
  }
  return { stray: null, missing: list.find(({ required }, k) => required && !met.has(k)) ?? null };
}

/** The best of the row's lists for `said`: one with no stray and nothing missing, else one with no stray, else the first. */
const best = (row, said) => {
  const all = row.lists.map((list) => against(said, list));
  return all.find((r) => r.stray === null && r.missing === null) ?? all.find((r) => r.stray === null) ?? all[0];
};

const isSpoiled = (raw) => isNotification(raw) || mixedNotification([raw]) !== null;
/** The page speech in `phrases` that no notification was read together with. */
const cleanOf = (phrases) => phrases.filter((raw) => mixedNotification([raw]) === null).map(speech).filter((p) => p !== '');
const spoiled = { ...incomplete('a notification was heard, record again'), notification: true };

/** What the page's state after a step shows to be wrong, or null. What a command that never arrived also leaves is no evidence. */
function stateFault(slug, row, state, said) {
  const moved = state.arrived || state.status !== 'Nothing moved yet';
  if (!moved) {
    if (state.focus !== ROWS[slug].button.name) return wrong(`DOM focus is on "${state.focus}"`);
    const claimed = said.find((p) => / is now /.test(p));
    return claimed === undefined ? null : wrong(`"${claimed}" was said, and nothing moved`);
  }
  if (state.status !== row.status) return wrong(`the status line is "${state.status}"`);
  return state.focus === row.focus ? null : wrong(`DOM focus is on "${state.focus}"`);
}

/** The capture by itself. With `complete: false` it is still running, or its state is not read yet: only what is already final is wrong. */
function judgeCapture(slug, key, phrases, state, complete) {
  const row = ROWS[slug][key];
  const said = cleanOf(phrases);
  const { stray, missing } = best(row, said);
  if (stray !== null) return wrong(`"${stray}" may not be heard here`);
  const fault = state && stateFault(slug, row, state, said);
  if (fault) return fault;
  if (!complete) return phrases.some((raw) => mixedNotification([raw]) !== null) ? spoiled : incomplete('the capture did not finish');
  if (state !== null && !state.arrived) return incomplete('the button did not get the activation');
  if (phrases.some((raw) => mixedNotification([raw]) !== null)) return spoiled;
  if (missing === null) return { verdict: 'right', reason: 'as expected' };
  // A notification inside the capture may have taken the place of what is missing.
  if (phrases.some(isSpoiled)) return spoiled;
  // A hint alone is no proof that this row was captured: it may be the row
  // before's. After a move that arrived, it is proof that VoiceOver spoke,
  // and did not say the new place.
  if (said.length === 0 && phrases.length > 0 && state === null) return incomplete('nothing was said but a hint: no proof the capture was live');
  return wrong(said.length === 0 && phrases.length === 0 ? 'nothing was said' : `not heard: ${missing.form.source}`);
}

/**
 * Judges the row `key` of `slug` on `phrases`, the new phrases of its
 * capture. `state` is what was read from the page after a step, in one
 * browser call: `arrived`, whether the button got the click VO-Space makes,
 * `status`, and `focus`, the name of the element with DOM focus. `late`
 * holds what VoiceOver said after the capture ended and before the next
 * began: it is judged after the capture, can make the row worse, and never
 * supplies what is missing. With `complete: false` the capture, or a step's
 * state, is not finished, and only what is already final is judged.
 */
export function judge(slug, key, phrases, { late = [], state = null, complete = true } = {}) {
  const alone = judgeCapture(slug, key, phrases, state, complete);
  if (alone.verdict === 'wrong') return alone;
  const { stray } = best(ROWS[slug][key], [...cleanOf(phrases), ...cleanOf(late)]);
  if (stray !== null) return wrong(`"${stray}" may not be heard here, after the capture`);
  if (alone.verdict !== 'right') return alone;
  return late.some((raw) => mixedNotification([raw]) !== null) ? spoiled : alone;
}

/** What is held for a row that may yet be stopped: a wrong or spoiled verdict as it is, anything else incomplete. */
const heldOf = (judged) => (judged.verdict === 'wrong' || judged.notification ? judged : incomplete(`the row did not end: ${judged.reason}`));

/**
 * The options every Guidepup command is given. Without them a command
 * returns only once Guidepup has read an item's text and a phrase itself,
 * which is time added to every capture; with them it returns once the key
 * is sent. recordRow's own reads start with the command either way, and
 * Guidepup's log, which holds one phrase a command, is not used.
 */
const COMMAND = { capture: false };
/** The two VoiceOver commands of the walks: VO-Space, and VO-Right. */
export const commands = (voiceOver) => ({ activate: () => voiceOver.act(COMMAND), next: () => voiceOver.next(COMMAND) });

/** The record of one judged row, its status in a field that no speech can fake. */
export function record(browser, slug, key, phrases, judged, { late = [], state = null } = {}) {
  const status = judged.notification ? 'incomplete-notification' : judged.verdict;
  // A notification's text is not the app's, and is never written down.
  const written = (p) => (isNotification(p) || mixedNotification([p]) !== null ? '(a notification, left out)' : p);
  const said = [...phrases.map(written), ...late.map((p) => `later: ${written(p)}`)].join(' / ') || '(nothing new)';
  const page = state === null ? '' : ` [${state.status}; focus on ${state.focus}]`;
  return `I13VO ${browser} ${slug}-${key} [verdict ${status}] | ${said}${page} (${judged.verdict}: ${judged.reason})`;
}

/** The record of an attempt that stopped, with why in fixed words (abortReason). */
export const abortedRecord = (browser, slug, error) => `I13VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

/**
 * One row, from its action to its printed record. Whatever is already wrong
 * is held (`log.hold`) before every await that may throw, so that a passing
 * retry cannot hide it:
 *
 * 1. `act()` is called and not awaited: VoiceOver's last phrase is read with
 *    `read()` beside it, every `every` ms, until `ms` have passed since it
 *    ended, so that what is said and replaced while it runs is seen. The
 *    verdict so far is held after each read. If `act()` fails, one more
 *    read is held, and then its error is thrown. A walk does this up to
 *    `moves` times, until the status line is heard;
 * 2. `readState()`, for a step; the capture is then finished, and is judged
 *    and held as such, silence included, before anything later is read;
 * 3. reads until nothing new has come for `quietMs`, 10 seconds at most:
 *    speech that came after the capture is judged with this row (`late`),
 *    and the last of it is the next row's baseline, so none goes unseen;
 * 4. the record is printed.
 *
 * Returns the verdict and `last`, the next row's `before`.
 */
export async function recordRow({ browser, slug, key, before, act, read, wait, readState, log, ms, moves = 1, every = 50, quietMs = 2000, now = Date.now }) {
  const observations = [];
  const late = [];
  let phrases = [];
  let state = null;
  let last = before;
  let complete = false;
  const hold = () => log.hold(key, record(browser, slug, key, phrases, heldOf(judge(slug, key, phrases, { late, state, complete })), { late, state }));
  hold();
  for (let move = 0; move < moves; move++) {
    let ended = null;
    let failed = null;
    // Called now, with its failure kept for after the next read.
    (async () => act())().then(() => { ended = now(); }, (error) => { failed = { error }; });
    while (ended === null || now() < ended + ms) {
      const over = failed;
      observations.push(tidy(await read()));
      phrases = newPhrases(before, observations);
      last = observations.at(-1) || last;
      hold();
      if (over) throw over.error;
      await wait(every);
    }
    if (phrases.some((p) => speech(p) === 'Nothing moved yet')) break;
  }
  if (readState) state = await readState();
  complete = true;
  hold();
  const limit = now() + 10000;
  for (let quietFrom = now(); now() - quietFrom < quietMs && now() < limit;) {
    const phrase = tidy(await read());
    if (phrase && phrase !== last) {
      late.push(phrase);
      last = phrase;
      quietFrom = now();
      hold();
    }
    await wait(every);
  }
  const judged = judge(slug, key, phrases, { late, state });
  log.print(record(browser, slug, key, phrases, judged, { late, state }), key);
  return { ...judged, last };
}

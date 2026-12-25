// How web_tests/vo/c17_carousel_vo.spec.js judges what VoiceOver says in
// each example. Kept apart from the spec, with no VoiceOver and no browser,
// so that web_tests/c17_carousel.spec.js can test it on made-up phrases in
// CI, as F12's f12_vo_walks.js is.
//
// The rows of an example (ROWS), in order:
// - `next`: the button Next slide, given DOM focus from outside the
//   carousel, whose group VoiceOver then names;
// - `step`: VoiceOver's own activation (VO-Space) of that button: the new
//   position said, and in the page the new slide, with DOM focus still on
//   the button;
// - `walk`: VO-Right from there (or, in the example with no buttons, from
//   the heading Example) to the end of the example: what the slide is read
//   as, and that no other slide is read;
// - `turn`, in bad-no-stop: five seconds in which nothing is done. The page
//   is read before and after; of the speech only what may not be heard is
//   judged, so nothing is claimed of a silence.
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

/**
 * VoiceOver's own hints, whole sentences: where the cursor is, with a place
 * ("3 of 5") and "inside of web content" or without them; how to act; and
 * the "more content" sentence.
 */
const HINTS = [
  /You are currently (?:on|in) (?:a|an) (?:heading level \d|selectable text|text element|web (?:area|content)|[a-z]+)(?:, \d+ of \d+)?(?:, inside of (?:a |an )?(?:web content|web area|[a-z]+))?\.?/g,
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

const CAROUSEL = 'Recipes of the week group';
const whole = (text) => new RegExp(`^${text}$`);

/** An item of a row's list: the form of one phrase, and whether the row requires it. */
const must = (text) => ({ form: whole(text), required: true });
const may = (text) => ({ form: whole(text), required: false });

// The groups round the slides' scroll views have no name: "group", and the
// phrase on leaving one.
const UNNAMED = [may('group'), may('end of group')];

// A control given focus in a named group: VoiceOver names the group with it,
// as F17's "Day button Calendar view group", or in a phrase of its own.
// Never without the group's name.
const next = { lists: [
  [must(`Next slide button ${CAROUSEL}`)],
  [must(CAROUSEL), must('Next slide button')],
  [must('Next slide button'), must(CAROUSEL)],
] };
const AGAIN = may('Next slide button');
const step = { lists: [[AGAIN, must('Slide 2 of 5')], [must('Slide 2 of 5'), AGAIN]] };

/** A slide read as a group named by its title, with its text and its Save, and left again. */
const slide = (name, text) => [...UNNAMED, ...UNNAMED, must(`${name} group`), must(text), must(`Save ${name} button`), may(`end of ${name} group`), ...UNNAMED, ...UNNAMED];
const END = [may(`end of ${CAROUSEL}`), must('Saved: none')];
const SOUP = slide('Lentil soup', 'Red lentils and cumin Ready in 30 minutes');
const walk = (...items) => ({ lists: [items.flat()], until: whole('Saved: none') });

const good = {
  next,
  step,
  walk: walk(must('Slide 2 of 5'), slide('Herb omelette', 'Three eggs and chives Ready in 10 minutes'), END),
};

/** The rows of each example, and the lists each is judged by. A walk ends at its `until`. */
export const ROWS = {
  'good-widgets': good,
  'good-material': good,
  // Its defect is in the page, not in the speech: `turned`.
  'bad-no-stop': { next, turn: { lists: [[AGAIN]] } },
  // The defect: no button before the slide.
  'bad-swipe-only': { walk: walk(must(CAROUSEL), must('Slide 1 of 5'), SOUP, END) },
  // The defect: nothing says which slide this is.
  'bad-dots-only': { next, walk: walk(SOUP, END) },
  // The defect: the slide is a button, which does nothing.
  'bad-tappable-slides': {
    next,
    walk: {
      lists: [[must('Slide 1 of 5'), ...UNNAMED, ...UNNAMED, must('Lentil soup Red lentils and cumin Ready in 30 minutes button')]],
      until: /^Lentil soup .* button$/,
    },
  },
};
export const ALL = Object.keys(ROWS);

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

const isMixed = (raw) => mixedNotification([raw]) !== null;
/** The page speech in `phrases` that no notification was read together with. */
const cleanOf = (phrases) => phrases.filter((raw) => !isMixed(raw)).map(speech).filter((p) => p !== '');
const spoiled = { ...incomplete('a notification was heard, record again'), notification: true };

const FOCUS = 'Next slide';
/** What the page's state shows to be wrong, or null. What a command that never arrived also leaves is no evidence. */
function stateFault(key, state, said) {
  if (state.focus !== FOCUS) return wrong(`DOM focus is on "${state.focus}"`);
  if (key === 'turn') return state.from === state.position ? wrong(`the slide did not change: "${state.position}"`) : null;
  if (!state.arrived && state.position === 'Slide 1 of 5' && state.slide === 'Lentil soup') {
    return said.includes('Slide 2 of 5') ? wrong('"Slide 2 of 5" was said, and nothing moved') : null;
  }
  if (state.position !== 'Slide 2 of 5') return wrong(`the position is "${state.position}"`);
  return state.slide === 'Herb omelette' ? null : wrong(`the slide in the page is "${state.slide}"`);
}

/** The capture by itself. With `complete: false` it is still running, or its state is not read yet: only what is already final is wrong. */
function judgeCapture(slug, key, phrases, state, complete) {
  const said = cleanOf(phrases);
  const { stray, missing } = best(ROWS[slug][key], said);
  if (stray !== null) return wrong(`"${stray}" may not be heard here`);
  const fault = state && stateFault(key, state, said);
  if (fault) return fault;
  const mixed = phrases.some(isMixed);
  if (!complete) return mixed ? spoiled : incomplete('the capture did not finish');
  if (state !== null && !state.arrived) return incomplete('the button did not get the activation');
  if (mixed) return spoiled;
  if (missing === null) return { verdict: 'right', reason: key === 'turn' ? 'the slide changed with nothing done' : 'as expected' };
  // A notification inside the capture may have taken the place of what is missing.
  if (phrases.some(isNotification)) return spoiled;
  // A hint alone is no proof that this row was captured: it may be the row
  // before's. After a step that arrived, it is proof that VoiceOver spoke,
  // and did not say the new position.
  if (said.length === 0 && phrases.length > 0 && state === null) return incomplete('nothing was said but a hint: no proof the capture was live');
  return wrong(said.length === 0 && phrases.length === 0 ? 'nothing was said' : `not heard: ${missing.form.source}`);
}

/**
 * Judges the row `key` of `slug` on `phrases`, the new phrases of its
 * capture. `state` is what was read from the page after a step or a turn,
 * in one browser call: `arrived`, whether the button got the click VO-Space
 * makes; `position`, the text that says which slide it is; `slide`, the
 * name of the slide that is in the page; `focus`, the name of the element
 * with DOM focus; and for a turn `from`, the position before. `late` holds
 * what VoiceOver said after the capture ended and before the next began: it
 * is judged after the capture, can make the row worse, and never supplies
 * what is missing. With `complete: false` the capture, or its state, is not
 * finished, and only what is already final is judged.
 */
export function judge(slug, key, phrases, { late = [], state = null, complete = true } = {}) {
  const alone = judgeCapture(slug, key, phrases, state, complete);
  if (alone.verdict === 'wrong') return alone;
  const { stray } = best(ROWS[slug][key], [...cleanOf(phrases), ...cleanOf(late)]);
  if (stray !== null) return wrong(`"${stray}" may not be heard here, after the capture`);
  if (alone.verdict !== 'right') return alone;
  return late.some(isMixed) ? spoiled : alone;
}

/** What is held for a row that may yet be stopped: a wrong or spoiled verdict as it is, anything else incomplete. */
const heldOf = (judged) => (judged.verdict === 'wrong' || judged.notification ? judged : incomplete(`the row did not end: ${judged.reason}`));

/**
 * The options every Guidepup command is given: it then returns once the key
 * is sent. Without them it first reads an item's text and a phrase itself.
 * recordRow's own reads start with the command, and Guidepup's log, which
 * holds one phrase a command, is not used.
 */
const COMMAND = { capture: false };
/** The two VoiceOver commands of the walks: VO-Space, and VO-Right. */
export const commands = (voiceOver) => ({ activate: () => voiceOver.act(COMMAND), next: () => voiceOver.next(COMMAND) });

/** The record of one judged row, its status in a field that no speech can fake. */
export function record(browser, slug, key, phrases, judged, { late = [], state = null } = {}) {
  const status = judged.notification ? 'incomplete-notification' : judged.verdict;
  // A notification's text is not the app's, and is never written down.
  const written = (p) => (isNotification(p) || isMixed(p) ? '(a notification, left out)' : p);
  const said = [...phrases.map(written), ...late.map((p) => `later: ${written(p)}`)].join(' / ') || '(nothing new)';
  const from = state?.from === undefined ? '' : `${state.from}, then `;
  const page = state === null ? '' : ` [${from}${state.position}: ${state.slide}; focus on ${state.focus}]`;
  return `C17VO ${browser} ${slug}-${key} [verdict ${status}] | ${said}${page} (${judged.verdict}: ${judged.reason})`;
}

/** The record of an attempt that stopped, with why in fixed words (abortReason). */
export const abortedRecord = (browser, slug, error) => `C17VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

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
 *    `moves` times, until its last phrase is heard;
 * 2. `readState()`, for a step or a turn; the capture is then finished, and
 *    is judged and held as such, silence included, before anything later is
 *    read;
 * 3. reads until nothing new has come for `quietMs`, 10 seconds at most:
 *    speech that came after the capture is judged with this row (`late`),
 *    and the last of it is the next row's baseline, so none goes unseen;
 * 4. the record is printed.
 *
 * Returns the verdict and `last`, the next row's `before`.
 */
export async function recordRow({ browser, slug, key, before, act, read, wait, readState, log, ms, moves = 1, every = 50, quietMs = 2000, now = Date.now }) {
  const { until } = ROWS[slug][key];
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
    if (until && phrases.some((p) => until.test(speech(p)))) break;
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

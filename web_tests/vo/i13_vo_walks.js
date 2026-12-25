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
// Each phrase is judged alone and whole, VoiceOver's hints left out: it must
// be one of the forms its row allows. What is wrong is found first, and is
// final: then a capture that cannot be judged (spoiled by a notification,
// nothing heard, a command that did not arrive) is incomplete.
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

const oneList = {
  radio: { allowed: [RADIO, new RegExp(`^${GROUP}$`)], required: [RADIO] },
  button: { name: 'Move Lake loop down', allowed: [button('Move Lake loop down'), LEFT], required: [button('Move Lake loop down')] },
  step: {
    allowed: [line('Lake loop is now 2 of 4'), button('Move Lake loop down')],
    required: [line('Lake loop is now 2 of 4')],
    status: 'Lake loop is now 2 of 4', focus: 'Move Lake loop down',
  },
};
const TRAIL = '(?:Lake loop|Mill path|Fern walk|Ridge way)';
const walk = (instruction, headings) => ({
  walk: {
    allowed: [line(instruction), ...headings.map((h) => new RegExp(`^heading level 3 ${h}$`)), new RegExp(`^${TRAIL}(?: group)?$`),
      new RegExp(`^end of (?:${TRAIL} )?group$`), line('Nothing moved yet')],
    // Each trail read, with no control: the defect.
    required: [...['Lake loop', 'Mill path', 'Fern walk', 'Ridge way'].map(line), line('Nothing moved yet')],
  },
});

/** What each row of each example allows and requires, and for a step the status line and DOM focus after it. */
export const ROWS = {
  'good-material': oneList,
  'good-cupertino': oneList,
  'good-widgets': {
    radio: oneList.radio,
    button: { name: 'Move Lake loop to Saturday', allowed: [button('Move Lake loop to Saturday'), LEFT], required: [button('Move Lake loop to Saturday')] },
    step: {
      allowed: [line('Lake loop is now in Saturday'), button('Move Lake loop to Saturday'), button('Move Lake loop to Ideas')],
      required: [line('Lake loop is now in Saturday')],
      status: 'Lake loop is now in Saturday', focus: 'Move Lake loop to Ideas',
    },
  },
  'bad-actions-only': walk('Put the trails in the order you will walk them Drag a trail to move it', []),
  'bad-drag-only': walk('Plan your Saturday Drag a trail to the other list by its handle', ['Ideas', 'Saturday']),
  'bad-focus-lost': {
    // Lake loop's Move down first, so that it is the control focused before.
    before: { name: 'Move Lake loop down', allowed: [button('Move Lake loop down'), tooltip('Move Lake loop down')], required: [button('Move Lake loop down')] },
    button: { name: 'Move Fern walk up', allowed: [button('Move Fern walk up'), tooltip('Move Fern walk up'), /^(?:end of )?(?:Lake loop|Fern walk) group$/], required: [button('Move Fern walk up')] },
    // The defect: DOM focus, and VoiceOver with it, is on another trail's
    // button. Written to fail when focus stays.
    step: {
      allowed: [line('Fern walk is now 2 of 4'), button('Move Lake loop down'), tooltip('Move Lake loop down'), /^(?:end of )?(?:Lake loop|Fern walk) group$/],
      required: [line('Fern walk is now 2 of 4')],
      status: 'Fern walk is now 2 of 4', focus: 'Move Lake loop down',
    },
  },
};

const wrong = (reason) => ({ verdict: 'wrong', reason });
const incomplete = (reason) => ({ verdict: 'incomplete', reason });

/**
 * Judges the row `key` of `slug` on `phrases`, the new phrases of its
 * capture. `late` holds what VoiceOver said after the capture ended and
 * before the next began: it can make the row wrong, never supply what is
 * missing. `state` is what was read from the page after a step, in one
 * browser call: `arrived`, whether the button got the click VO-Space
 * makes, `status`, and `focus`, the name of the element with DOM focus.
 * With `complete: false`, during a capture, only what was heard is judged.
 */
export function judge(slug, key, phrases, { late = [], state = null, complete = true } = {}) {
  const row = ROWS[slug][key];
  const clean = (list) => list.filter((raw) => mixedNotification([raw]) === null).map(speech).filter((p) => p !== '');
  const heard = clean(phrases);
  const bad = [...heard, ...clean(late)].find((p) => !row.allowed.some((form) => form.test(p)));
  if (bad !== undefined) return wrong(`"${bad}" may not be heard here`);
  if (state !== null) {
    // What a command that never arrived also leaves is no evidence.
    const moved = state.arrived || state.status !== 'Nothing moved yet';
    if (moved && state.status !== row.status) return wrong(`the status line is "${state.status}"`);
    if (moved && state.focus !== row.focus) return wrong(`DOM focus is on "${state.focus}"`);
    if (!moved && state.focus !== ROWS[slug].button.name) return wrong(`DOM focus is on "${state.focus}"`);
  }
  const mixed = mixedNotification([...phrases, ...late]);
  if (mixed !== null) return { ...incomplete('a notification was read together with page speech, record again'), notification: true };
  if (state !== null && !state.arrived) return incomplete('the button did not get the activation');
  if (heard.length === 0) return incomplete('nothing was said but a hint: no proof the capture was live');
  if (!complete) return incomplete('the capture did not finish');
  const missing = row.required.find((form) => !heard.some((p) => form.test(p)));
  if (missing && clean(late).some((p) => missing.test(p))) return incomplete(`heard only after the capture ended: ${missing.source}`);
  if (missing) return wrong(`not heard: ${missing.source}`);
  return { verdict: 'right', reason: 'as expected' };
}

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
 * 1. `act()`, then VoiceOver's last phrase read with `read()` every `every`
 *    ms for `ms`; the verdict so far is held after each read. A walk does
 *    this up to `moves` times, until the status line is heard;
 * 2. `readState()`, for a step; held with it;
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
  const hold = () => log.hold(key, record(browser, slug, key, phrases, judge(slug, key, phrases, { late, state, complete: false }), { late, state }));
  hold();
  for (let move = 0; move < moves; move++) {
    await act();
    const end = now() + ms;
    while (now() < end) {
      observations.push(tidy(await read()));
      phrases = newPhrases(before, observations);
      last = observations.at(-1) || last;
      hold();
      await wait(every);
    }
    if (phrases.some((p) => speech(p) === 'Nothing moved yet')) break;
  }
  if (readState) {
    state = await readState();
    hold();
  }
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

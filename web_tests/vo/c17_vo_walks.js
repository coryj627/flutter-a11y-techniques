// How web_tests/vo/c17_carousel_vo.spec.js runs and judges what VoiceOver
// says in each example. Kept apart from the spec, with no VoiceOver and no
// browser, so that tool/test_voiceover_web_c17.py can run the same walk with
// stand-ins, and web_tests/c17_carousel.spec.js the judge on made-up phrases.
//
// The rows of an example (ROWS), in order:
// - `next`: the button Next slide, given DOM focus from outside the
//   carousel, whose group VoiceOver then names;
// - `step`: VoiceOver's own activation (VO-Space) of that button: the new
//   position said, and in the page the new slide, with DOM focus still on
//   the button;
// - `walk`: in the good examples one VO-Left, to Previous slide, and VO-Right
//   from there, so that the position is never the phrase heard last before
//   it; else VO-Right alone, from Next slide or, in the example with no
//   buttons, from Back. To the end of the example: what the slide is read
//   as, and that no other slide is read;
// - `turn`, in bad-no-stop: five seconds in which nothing is done. The page
//   is read before and after, and of the page nothing may be heard. This is
//   the one row that is right on silence (UNREAD_MS). So its `walk` comes
//   after it, one VO-Left, to Previous slide, which must be heard: that shows
//   that what VoiceOver says still reached the walk after the silence.
//
// After a step whose activation was lost there is no walk: the page still
// shows the first slide, and the attempt is made again. And once a move of a
// walk has brought a notification, or nothing but a hint, no further move is
// made: that may have taken the place of a stop's words, the last stop's too,
// and where the cursor is is no longer known. The row is then incomplete,
// unless its last stop was heard as well or something in it is wrong. So is a
// walk that ends after three moves in a row on which nothing was heard, and
// bad-no-stop's after its one: from a stop that was not heard a move on could
// read what is not in its list, and that would be wrong for good.
//
// Each command, the click that starts the page included, waits until VoiceOver
// has given its hint for the stop before, or for a limit made from the length
// of what it said (speech_end.js). What is said in that wait is the row
// before's, and after the last row the walk waits once more.
//
// listener.js listens throughout, beside whatever the walk awaits. What is
// said from a row's action on is the row's; what is said once it has been
// listened to, until the next row's action, is late: it can make its row
// worse, and never supplies what is missing. But silence is final only once
// the wait after the row is over. And a row of which only hints or notifications
// were heard is incomplete, whether they came in time or late.
//
// Each phrase is judged whole, VoiceOver's hints left out: the row's page
// speech must be, in order and each once, part of the row's list, and must
// hold every phrase the row requires. The lists hold what the recording heard
// (docs/evidence/C17/voiceover-web.md), one form for each stop; any other is
// wrong until a recording shows it.
//
// Silence is right in a turn only if words could not have come unseen.
// listener.js hands on only what differs from the phrase before. So the last
// read before the row must have given a hint or nothing: words that stood then
// could be said again unheard. From that read until the row is settled the
// reads must have been close together (UNREAD_MS): else words, and the same
// hint again after them, could have come between two of them. And no
// notification may have been heard from that read on, in time or late: one can
// take the place of words at any moment. Otherwise the turn is incomplete.
//
// A record holds all that its verdict rests on (record), so that a transcript
// can be judged again from its own words (judgeAgain).
//
// A hint is never taken for the row's speech. Before any, it may belong to
// the row before, and is only shown; after it, or late, it is wrong if it
// names a role that the stop just read does not have. A row in which only a
// hint was heard is incomplete, whatever the hint names.
//
// What is wrong is final. A row that was wrong when it closed stays wrong
// whatever is said later, a notification too. So is a
// required phrase that a later one of the list has passed over, from then on:
// it can no longer come in order. Two things excuse one. A notification may
// have taken its place. And a stop whose words are lost and whose hint is the
// same as the phrase before it is not heard at all, since listener.js hands on
// only what differs: so a stop in a walk is only missing, and the row
// incomplete, where the last phrase before the gap is a hint alone that names
// its role. For the same reason a step of which nothing at all was heard, after
// the button's hint, is incomplete. A control that is really silent there is so
// in all three attempts, and fails the recording.
import { abortReason, isNotification, mixedNotification } from './f12_vo_walks.js';
import { withListener } from './listener.js';
import { longestWait, speechEnd } from './speech_end.js';

/**
 * VoiceOver's own hints, whole sentences: where the cursor is, with a place ("3 of 5") and "inside of web
 * content" or without them; how to act; and the "more content" sentence.
 */
const HINTS = [
  /You are currently (?:on|in) (?:a|an) (?:heading level \d|(?:(?:selected )?radio|pop up|menu|toggle|disclosure triangle|tab) button|button, group|(?:empty|tab) group|selectable (?:text|list item)|text element|(?:secure )?text field|search (?:text )?field|check ?box|combo box|list box|menu (?:item|bar)|web (?:area|content)|alert dialog|[a-z]+)(?:, \d+ of \d+)?(?:, inside of (?:a |an )?(?:web content|web area|alert dialog|[a-z]+))?(?:, \d+ of \d+)?\.?/g,
  /\bTo [^.,]+, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?(?: or Control-Option(?:-[A-Za-z]+)+(?: Arrow)?)?\.?/g,
  /\bPress Control-Option-Command-Slash to bring up the more content menu\.?/g,
];

/**
 * The roles VoiceOver's hints name on each kind of stop; every one has been
 * recorded on such a stop. None of C17's is a text in a list item, on which
 * I16's recording has "selectable list item", or a radio button, on which
 * I13's has "selected radio button": both are read whole, and are wrong here.
 */
const BUTTON = ['button', 'button, group', 'group'];
const GROUP = ['group'];
const TEXT = ['selectable text'];
/** What a hint can name round the stop: "To exit this web area", "To exit this group". */
const ROUND = ['web area', 'group'];

/** The first sentence of the hints in `phrase` that names a role not in `roles`, or null. */
function hintFault(phrase, roles) {
  for (const re of HINTS) {
    for (const [sentence] of phrase.matchAll(re)) {
      const at = /^You are currently (?:on|in) an? ([a-z\d ]+(?:, group)?)/.exec(sentence)?.[1];
      const act = /\b(?:this|the) ([a-z ]+), press/.exec(sentence)?.[1];
      if (at && !roles.includes(at)) return sentence;
      if (act && !roles.includes(act) && !ROUND.includes(act)) return sentence;
    }
  }
  return null;
}

/** The role that says where the cursor is in `phrase`, a hint alone; else undefined. */
const roleOfHint = (phrase) => (speech(phrase) === '' ? /^You are currently (?:on|in) an? ([a-z\d ]+(?:, group)?)/.exec(phrase)?.[1] : undefined);

/** The page's speech in `phrase`: its hints taken out, commas and full stops as spaces; '' for a hint or a notification alone. */
export function speech(phrase) {
  if (isNotification(phrase)) return '';
  let out = phrase;
  for (const re of HINTS) out = out.replace(re, ' ');
  return out.replace(/[,.]/g, ' ').replace(/\s+/g, ' ').trim();
}

const CAROUSEL = 'Recipes of the week group';
const whole = (text) => new RegExp(`^${text}$`);

/** An item of a row's list: the form of one phrase, the roles a hint after it may name, and whether the row requires it. */
const must = (text, roles) => ({ form: whole(text), roles, required: true });
const may = (text, roles) => ({ form: whole(text), roles, required: false });

// Given focus in a named group: VoiceOver names the group with it.
const next = { list: [must(`Next slide button ${CAROUSEL}`, BUTTON)] };
// Announced, with the cursor still on the button.
const step = { list: [must('Slide 2 of 5', BUTTON)] };

/** A slide read as a group named by its title, with its text and its Save, and left again. */
const slide = (name, text) => [must(`${name} group`, GROUP), must(text, TEXT), must(`Save ${name} button`, BUTTON), may(`end of ${name} group`, GROUP)];
const END = [may(`end of ${CAROUSEL}`, GROUP), must('Saved: none', TEXT)];
const SOUP = slide('Lentil soup', 'Red lentils and cumin Ready in 30 minutes');
const reading = (...items) => ({ list: items.flat(), until: whole('Saved: none') });

const good = {
  next,
  step,
  // `back`: the first move is VO-Left.
  walk: { back: true, ...reading(must('Previous slide button', BUTTON), must('Next slide button', BUTTON), must('Slide 2 of 5', TEXT), slide('Herb omelette', 'Three eggs and chives Ready in 10 minutes'), END) },
};

/** The page's head, from Back to the example: what S09's and V06's walks read there, with C17's own words. */
const HEAD = [
  may('heading level 1 Slides that only a swipe changes', ['heading level 1']),
  may('Bad example for Carousel Widgets layer', TEXT),
  may('Defect: No key and no single tap changes the slide: only a swipe does', TEXT),
  may('heading level 2 Example', ['heading level 2']),
];

/** The rows of each example, and the list each is judged by. A walk ends at its `until`. */
export const ROWS = {
  'good-widgets': good,
  'good-material': good,
  // Its defect is in the page: the slide changes by itself, and nothing says so.
  // `silent`: its walk ends after one move on which nothing was heard (SILENT).
  'bad-no-stop': { next, turn: { list: [] }, walk: { back: true, silent: 1, list: [must('Previous slide button', BUTTON)], until: whole('Previous slide button') } },
  // The defect: no button before the slide.
  'bad-swipe-only': { walk: reading(HEAD, must(CAROUSEL, GROUP), must('Slide 1 of 5', TEXT), SOUP, END) },
  // The defect: nothing says which slide this is.
  'bad-dots-only': { next, walk: reading(SOUP, END) },
  // The defect: the slide is a button, which does nothing.
  'bad-tappable-slides': {
    next,
    walk: {
      list: [must('Slide 1 of 5', TEXT), must('Lentil soup Red lentils and cumin Ready in 30 minutes button', BUTTON)],
      until: /^Lentil soup .* button$/,
    },
  },
};
export const ALL = Object.keys(ROWS);

/** A walk ends after so many moves in a row on which nothing was heard, unless its row says after how many. */
export const SILENT = 3;
const silentMoves = (slug, key) => ROWS[slug][key].silent ?? SILENT;

const wrong = (reason) => ({ verdict: 'wrong', reason });
const incomplete = (reason) => ({ verdict: 'incomplete', reason });

const isMixed = (raw) => mixedNotification([raw]) !== null;
/** The page speech in `phrases` that no notification was read together with. */
const cleanOf = (phrases) => phrases.filter((raw) => !isMixed(raw)).map(speech).filter((p) => p !== '');

/**
 * Holds the page speech of `phrases` against `list`: `stray`, the first that
 * is not the list's next item or a later one; `passed`, the first required
 * item that a later one was heard in place of, which can no longer come in
 * order; and `missing`, the first required item that was not said. An item
 * is said once: said again, or out of order, a phrase is a stray. A
 * notification may have taken the place of an item, but only of one between
 * the last item met before it and the next met after it: that one is not
 * passed over, only missing. With `before`, the phrase heard before the row's
 * first ('' for none), so may a hint alone that is the last phrase before the
 * gap, of each item with the role it names: `unheard` is the first of them,
 * and none is `missing`. `at`: the place in the list after the last met.
 */
function against(phrases, list, before = null) {
  let at = 0;
  let last = before;
  let unheard = null;
  let notified = false;
  let passed = null;
  const met = new Set();
  for (const raw of phrases) {
    notified ||= isMixed(raw) || isNotification(raw);
    const role = before === null || last === null ? undefined : roleOfHint(last);
    last = raw;
    const [p] = cleanOf([raw]);
    if (p === undefined) continue;
    const i = list.findIndex(({ form }, k) => k >= at && form.test(p));
    if (i < 0) return { stray: p, passed: null, missing: null, unheard: null, at };
    for (let k = at; k < i && !notified; k += 1) {
      if (!list[k].required) continue;
      if (list[k].roles.includes(role)) {
        unheard ??= list[k];
        met.add(k);
      } else {
        passed ??= list[k];
      }
    }
    met.add(i);
    at = i + 1;
    notified = false;
  }
  return { stray: null, passed, missing: list.find(({ required }, k) => required && !met.has(k)) ?? null, unheard, at };
}

/** `phrases` against the row's list. Only a walk, which has an `until`, goes from stop to stop. */
const held = (row, phrases, before) => against(phrases, row.list, row.until ? before : null);
/** What `held` shows to be wrong, or null; `when` says after what. */
const orderFault = ({ stray, passed }, when = '') => {
  if (stray !== null) return wrong(`"${stray}" may not be heard here${when}`);
  return passed && wrong(`passed over: ${passed.form.source}${when}`);
};

const spoiled = { ...incomplete('a notification was heard, record again'), notification: true };

const FOCUS = 'Next slide';
export const SLIDES = ['Lentil soup', 'Herb omelette', 'Bean chilli', 'Tomato pasta', 'Apple crumble'];
/**
 * Whether the page, in the reading `state`, holds one slide and not the one
 * its position names. A right page does so too, for some 11 ms as a turn
 * begins, with the slide before (docs/evidence/probes/c17/web_turn.txt: at 8
 * of 11 turns). So one such reading proves nothing, and the page is read
 * again, half a second later or more. Two slides in the page are a move
 * under way.
 */
const oneSlide = ({ slide }) => slide !== '' && !slide.includes(' and ');
const unpaired = (state) => oneSlide(state) && state.position !== `Slide ${SLIDES.indexOf(state.slide) + 1} of 5`;
/**
 * Whether two such readings, one after the other, are of a page that is
 * wrong. The position still the same: its slide has not come. The slide
 * still the same, at another position, as a slow browser may read it: that
 * slide is not the one before. Else the second can be of a later turn's
 * first 11 ms, and the page is read again, AGAINS times at most.
 */
const stuck = (one, two) => unpaired(one) && unpaired(two) && (one.position === two.position || one.slide === two.slide);
/** The readings of a turn after the five seconds, in order. */
const readingsOf = (state) => [state, ...(state.again ?? [])];
const PLACE = /^Slide [1-5] of 5$/;
/** What a right row must have of the page and `state` does not hold, or null. A walk and `next` rest on speech alone. */
function unreadPage(key, state) {
  if (key !== 'step' && key !== 'turn') return null;
  if (state === null) return 'the page was not read';
  if (key === 'step') return null; // Both its readings are in stateFault.
  if (state.from === undefined) return 'the page was not read before the row';
  const whole = [state.from, ...readingsOf(state)].every(({ position, slide }) => PLACE.test(position) && slide !== '');
  return whole ? null : 'a reading of the page has no position or no slide';
}
/** What the page's state shows to be wrong, or null. What a command that never arrived also leaves is no evidence. */
function stateFault(key, state, said) {
  if (state.focus !== FOCUS) return wrong(`DOM focus is on "${state.focus}"`);
  if (key === 'turn') {
    const { from = {} } = state;
    if (from.position === state.position) return wrong(`the position did not change: "${state.position}"`);
    if (state.slide === '') return wrong('no slide is in the page');
    if (from.slide === state.slide) return wrong(`the slide in the page did not change: "${state.slide}"`);
    const still = readingsOf(state).find((r, i, all) => i > 0 && stuck(all[i - 1], r));
    return still ? wrong(`twice the slide in the page was not its position's: "${still.position}", "${still.slide}"`) : null;
  }
  if (!state.arrived && state.position === 'Slide 1 of 5' && state.slide === 'Lentil soup') {
    return said.includes('Slide 2 of 5') ? wrong('"Slide 2 of 5" was said, and nothing moved') : null;
  }
  if (state.position !== 'Slide 2 of 5') return wrong(`the position is "${state.position}"`);
  return state.slide === 'Herb omelette' ? null : wrong(`the slide in the page is "${state.slide}"`);
}

/**
 * Wrong at the first hint in `phrases` that names a role which the stop read
 * before it, in the same phrase or an earlier one, does not have; or null.
 * From `lostAt` on, the phrases of a move that brought only hints, a hint may
 * also be of the stop whose words were lost: one of the list's items from
 * there to the next it requires.
 */
function roleFault(row, phrases, lostAt) {
  const { list } = row;
  let roles = null; // of the stop read last
  let lost = [];
  for (const [i, raw] of phrases.entries()) {
    if (i === lostAt) {
      const rest = list.slice(against(phrases.slice(0, i), list).at);
      lost = rest.slice(0, rest.findIndex(({ required }) => required) + 1).flatMap((item) => item.roles);
    }
    if (isMixed(raw) || isNotification(raw)) continue;
    const said = speech(raw);
    // A hint in one phrase with page speech is VoiceOver's after it.
    if (said !== '') {
      // Items of one form have the same roles.
      const item = list.find(({ form }) => form.test(said));
      if (!item) return null;
      ({ roles } = item);
      lost = [];
    }
    const hint = roles && hintFault(raw, [...roles, ...lost]);
    if (hint) return wrong(`"${hint}" names a role that is not here`);
  }
  return null;
}

/**
 * How long, in ms, something could have been said unread in a turn that is
 * right: less than this. I15's figure (web_tests/vo/i15_vo_walks.js), from the
 * probe of the lost words (docs/evidence/probes/c27/README.md): a stop's words
 * stood 1.7 s at least before its hint took their place, those of 4
 * characters, and longer words longer. Within a row a read took 138 ms at most
 * there; one alone after a click took 1.3 s.
 */
export const UNREAD_MS = 1500;
const hasNotification = (phrase) => isNotification(phrase) || isMixed(phrase);
/** What the last read before a turn gave, as its record says it, each with a phrase that is judged the same. */
const STOOD = {
  'a read that gave nothing': '',
  'a hint': 'You are currently on a button.',
  'a notification': 'Claude, group To open the notifications menu, press Control-Option-N.',
  words: 'words',
};
const stoodAs = (phrase) => {
  if (phrase === '') return 'a read that gave nothing';
  if (hasNotification(phrase)) return 'a notification';
  return speech(phrase) === '' ? 'a hint' : 'words';
};
/** Why a turn in which nothing of the page was heard may not have been silent, or null. */
function unheardIn({ stood, unread }) {
  if (stood === null || !(unread > 0)) return 'how far apart the reads were was not measured';
  const kind = stoodAs(stood);
  if (kind === 'a notification') return 'a notification stood before the row, and may have hidden words';
  if (kind === 'words') return 'the last words from before the row may have been said again';
  if (unread >= UNREAD_MS) return 'the reads were so far apart that words and the same hint again may have been missed';
  return null;
}

/** The row as it closed. With `complete: false` it is still being listened to, or its state is not read yet: only what is already final is wrong. */
function judgeClosed(slug, key, phrases, { state, lostAt, before, silent, over, complete, stood, unread }) {
  const said = cleanOf(phrases);
  const found = held(ROWS[slug][key], phrases, before);
  const { missing, unheard } = found;
  const fault = orderFault(found) ?? (state && stateFault(key, state, said));
  if (fault) return fault;
  const mixed = phrases.some(isMixed);
  if (!complete) return mixed ? spoiled : incomplete('the row was not listened to its end');
  if (state !== null && !state.arrived) return incomplete('the button did not get the activation');
  if (mixed) return spoiled;
  if (missing === null && unheard !== null) return incomplete(`not heard, after a hint that may be its own: ${unheard.form.source}`);
  if (missing === null) {
    const unseen = unreadPage(key, state);
    if (unseen) return incomplete(unseen);
    if (key === 'turn') {
      // The row rests on silence, and a notification may have taken the place
      // of words, now or in the wait after it (judge).
      if (phrases.some(isNotification)) return spoiled;
      // A hint of the button's may stay, late too: it comes 1.7 s or more after
      // words, which the time unread rules out. One that names
      // something else is not understood.
      if (said.length === 0 && phrases.some((p) => hintFault(p, BUTTON))) return incomplete('only a hint was heard, and not the button\'s');
      if (unpaired(state)) {
        const last = readingsOf(state).at(-1);
        if (!oneSlide(last) || unpaired(last)) return incomplete('the slide in the page was not its position\'s, and no later reading settled it');
      }
      const unsure = unheardIn({ stood, unread });
      if (unsure) return incomplete(`no page speech was heard, but ${unsure}`);
      return { verdict: 'right', reason: 'the slide changed with nothing done' };
    }
    return { verdict: 'right', reason: 'as expected' };
  }
  // A notification within the row may have taken the place of what is missing.
  if (phrases.some(isNotification)) return spoiled;
  if (lostAt !== null) return incomplete('the last move brought nothing but a hint');
  if (silent) return incomplete(`nothing was heard on ${silentMoves(slug, key) === 1 ? 'its one move' : `${silentMoves(slug, key)} moves in a row`}`);
  if (phrases.length === 0 && missing.roles.includes(roleOfHint(before))) return incomplete('nothing was heard, after a hint that this stop would give too');
  // A hint alone is no proof that this row was heard: it may be the row
  // before's.
  if (said.length === 0 && phrases.length > 0) return incomplete('nothing was said but a hint, which may be the row before\'s');
  if (phrases.length === 0 && !over) return incomplete('nothing was said, and the wait after the row is not over');
  return wrong(said.length === 0 && phrases.length === 0 ? 'nothing was said' : `not heard: ${missing.form.source}`);
}

/** What a row's verdict rests on beside its phrases, as `judge` takes it. */
const FACTS = { late: [], state: null, lostAt: null, before: '', silent: false, over: true, complete: true, stood: null, unread: null };

/**
 * Judges the row `key` of `slug` on `phrases`, what was said until it
 * closed, and `late`, what was said after. `state` is what was read from the
 * page after a step or a turn, in one browser call: `arrived`, whether the
 * button got the click VO-Space makes; `position`, the text that says which
 * slide it is; `slide`, the name of the slide that is in the page; `focus`,
 * the name of the element with DOM focus; and for a turn `from`, the same as
 * read before, and `again`, the readings after it (see `stuck`). `lostAt`:
 * where in `phrases` the last move begins, if it brought only hints.
 * `before`: the phrase heard last before the row's first ('' for none).
 * `silent`: whether a walk ended since nothing was heard on its last moves.
 * `over`: whether the wait after the row is over. For a turn, `stood`: what
 * the last read before the row gave, a hint and '' too, and `unread`: the
 * longest time, in ms, for which something could have been said unread since
 * then; without either silence is not right. With
 * `complete: false` the row, or its state, is not finished, and only what is
 * already final is judged.
 */
export function judge(slug, key, phrases, facts = {}) {
  const { late, state, lostAt, before, silent, over, complete, stood, unread } = { ...FACTS, ...facts };
  // Nothing but hints and notifications, in a row that requires speech: where
  // the closing read fell among them says nothing.
  const all = [...phrases, ...late];
  if (late.length > 0 && cleanOf(all).length === 0 && ROWS[slug][key].list.some(({ required }) => required)) {
    return judge(slug, key, all, { state, lostAt, before, silent, over, complete });
  }
  const alone = judgeClosed(slug, key, phrases, { state, lostAt, before, silent, over: over || late.length > 0, complete, stood, unread });
  if (alone.verdict === 'wrong') return alone;
  const order = orderFault(held(ROWS[slug][key], all, before), ', after the row');
  if (order) return order;
  const role = roleFault(ROWS[slug][key], all, lostAt);
  if (role) return role;
  if (alone.verdict !== 'right') return alone;
  if (key === 'turn' && late.some(hasNotification)) return spoiled;
  // Of a turn nothing need be said, so nothing gave the hint its stop.
  if (key === 'turn' && late.some((p) => hintFault(p, BUTTON))) {
    return incomplete('a hint was heard after the row, and not the button\'s');
  }
  return late.some(isMixed) ? spoiled : alone;
}

/**
 * Gives Back DOM focus. While Back's tooltip is open Chromium names the
 * button "Back Back", and a lookup for exactly "Back" waits until the test's
 * time is up (I16's first recording). So the pointer is moved away, Back is
 * found by either name, and a Back that is not found fails after ten seconds.
 */
export async function focusBack(page) {
  await page.mouse.move(500, 600);
  const back = page.getByRole('button', { name: /^Back( Back)?$/ });
  await back.focus({ timeout: 10000 });
  return back;
}

/** What is held for a row that may yet be stopped: a wrong or spoiled verdict as it is, anything else incomplete. */
const heldOf = (judged) => (judged.verdict === 'wrong' || judged.notification ? judged : incomplete(`the row did not end: ${judged.reason}`));

/** The options every Guidepup command is given: it then returns once the key is sent, and reads nothing itself. */
const COMMAND = { capture: false };
/** The VoiceOver commands of the walks: VO-Space, VO-Right and VO-Left. */
export const commands = (voiceOver) => ({
  activate: () => voiceOver.act(COMMAND),
  next: () => voiceOver.next(COMMAND),
  previous: () => voiceOver.previous(COMMAND),
});

// A notification's text is not the app's, and is never written down.
const ALONE = '(a notification, left out)';
const MIXED = '(a notification read together with page speech, left out)';
const LATER = 'later: ';
const BEFORE_ITS_END = 'stopped before its end';
const IN_THE_WAIT = 'stopped in the wait after it';

/** What the verdict on a row rests on beside what its record shows: of a turn always, of another row unless it is right. */
function restsOn(slug, key, phrases, judged, { lostAt, before, silent, over, complete, stood, unread }) {
  const told = [];
  if (key === 'turn' && stood !== null) told.push(`before it ${stoodAs(stood)}, and then at most ${unread} ms unread`);
  if (judged.verdict !== 'right') {
    const role = roleOfHint(before);
    if (key !== 'turn' && role) told.push(`before it a hint of "${role}"`);
    if (lostAt !== null) told.push(`its last move brought no words, only the last ${phrases.length - lostAt} here`);
    if (silent) told.push(`its last ${silentMoves(slug, key) === 1 ? 'move' : `${silentMoves(slug, key)} moves`} brought nothing`);
    if (!complete) told.push(BEFORE_ITS_END);
    else if (!over) told.push(IN_THE_WAIT);
  }
  return told.map((t) => `; ${t}`).join('');
}

/** A judged row as a transcript shows it; `facts` as `judge` took them. */
function shownRow(slug, key, phrases, judged, facts) {
  const { late, state } = facts;
  const written = (p) => (isNotification(p) ? ALONE : isMixed(p) ? MIXED : p);
  const said = [...phrases.map(written), ...late.map((p) => LATER + written(p))].join(' / ') || '(nothing new)';
  const seen = (r) => `${r.position}: ${r.slide}`;
  const from = state?.from === undefined ? '' : `${seen(state.from)}, then `;
  // Of the readings after, only the slide and the position are judged.
  const again = (state?.again ?? []).map((r) => `; read again, ${seen(r)}`).join('');
  const page = state === null ? '' : ` [${from}${seen(state)}; focus on ${state.focus}${again}${state.arrived ? '' : '; no click came'}]`;
  return `${said}${page} (${judged.verdict}: ${judged.reason}${restsOn(slug, key, phrases, judged, facts)})`;
}

const statusOf = (judged) => (judged.notification ? 'incomplete-notification' : judged.verdict);
/** The record of one judged row, its status in a field that no speech can fake. */
export const record = (browser, slug, key, phrases, judged, facts = {}) =>
  `C17VO ${browser} ${slug}-${key} [verdict ${statusOf(judged)}] | ${shownRow(slug, key, phrases, judged, { ...FACTS, ...facts })}`;

/** A row as `shownRow` wrote it, read back: its `phrases`, and the `facts` that `judge` takes; null if a part is not as it writes one. */
export function readBack(shown) {
  const row = /^(.*?)(?: \[([^\]]*)\])? \((right|wrong|incomplete): (.*)\)$/s.exec(shown);
  if (row === null) return null;
  const [, said, page, , reason] = row;
  const all = said === '(nothing new)' ? [] : said.split(' / ');
  const phrase = (p) => ({ [ALONE]: STOOD['a notification'], [MIXED]: `words ${STOOD['a notification']}` })[p] ?? p;
  const phrases = all.filter((p) => !p.startsWith(LATER)).map(phrase);
  const late = all.filter((p) => p.startsWith(LATER)).map((p) => phrase(p.slice(LATER.length)));
  let state = null;
  if (page !== undefined) {
    const read = /^(?:(.*?), then )?(.*?); focus on (.*?)((?:; read again, .*?)*)(; no click came)?$/.exec(page);
    if (read === null) return null;
    const [, then, now, focus, again, lost] = read;
    const seen = (text) => ({ position: text.split(': ')[0], slide: text.split(': ').slice(1).join(': ') });
    state = { ...seen(now), focus, arrived: lost === undefined };
    if (then !== undefined) state.from = seen(then);
    if (again !== '') state.again = again.split('; read again, ').slice(1).map((text) => ({ ...seen(text), focus }));
  }
  const [, stood, unread, role, lone, silent, stopped] = TOLD.exec(reason);
  return { phrases, facts: { ...FACTS, late, state, ...(stood && { stood: STOOD[stood], unread: Number(unread) }),
    before: role ? `You are currently on a ${role}.` : '', lostAt: lone ? phrases.length - Number(lone) : null,
    silent: silent !== undefined, complete: stopped !== BEFORE_ITS_END, over: stopped === undefined } };
}
/** What restsOn adds to a reason, in its order. */
const TOLD = new RegExp(`^.*?(?:; before it (${Object.keys(STOOD).join('|')}), and then at most (\\d+) ms unread)?`
  + '(?:; before it a hint of "([^"]*)")?(?:; its last move brought no words, only the last (\\d+) here)?'
  + `(; its last (?:\\d+ moves|move) brought nothing)?(?:; (${BEFORE_ITS_END}|${IN_THE_WAIT}))?$`, 's');

/**
 * A row of a transcript judged again from its own words and nothing else: its
 * `status`, "unreadable" if a part is missing, and how it is then shown. Unless both are as they were, the row's
 * verdict, its reason or what it is said to rest on is not the walk's.
 */
export function judgeAgain(slug, key, shown) {
  const row = readBack(shown);
  if (row === null) return { status: 'unreadable', shown: null };
  const { phrases, facts } = row;
  const judged = judge(slug, key, phrases, facts);
  const again = facts.over ? judged : heldOf(judged);
  return { status: statusOf(again), shown: shownRow(slug, key, phrases, again, facts) };
}

/** The record of an attempt that stopped, with why in fixed words (abortReason). */
export const abortedRecord = (browser, slug, error) => `C17VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

/** How long each row is listened to after its action. */
const MS = { next: 3000, step: 5000, walk: 1200, turn: 5000 };
/**
 * How often a walk moves at most: the longest list, and three to spare. That
 * is bad-swipe-only's 12, as many as the recording has.
 */
export const MOVES = 15;
/**
 * How long a test may take, in ms, 256 s: 166 s, the most that the commands
 * of the longest walk and the waits after them can take, with no hint
 * anywhere and every read as slow as the slowest known; 30 s for listening on
 * after up to three rows; and 60 s for the page, VoiceOver's start and the
 * lookups, 10 s each at most. The longest walk is bad-swipe-only's: its two
 * commands before the first row, its 12 stops, and three moves on which
 * nothing was heard, for which the words before them count again. The good
 * examples' has shorter texts, and one command more, the press.
 */
const LONGEST = [
  'heading level 2 Example', 'Back button', 'heading level 1 Slides that only a swipe changes', 'Bad example for Carousel. Widgets layer',
  'Defect: No key and no single tap changes the slide: only a swipe does.', 'heading level 2 Example', CAROUSEL, 'Slide 1 of 5',
  'Lentil soup group', 'Red lentils and cumin. Ready in 30 minutes.', 'Save Lentil soup button',
  'end of Lentil soup group', `end of ${CAROUSEL}`, 'Saved: none',
  ...Array(SILENT).fill('Defect: No key and no single tap changes the slide: only a swipe does.'),
];
export const TIME_LIMIT = longestWait(LONGEST) + 3 * 10000 + 60000;
/** How long after a reading in which slide and position do not go together the page is read again, and how often at most. */
const AGAIN_MS = 500;
const AGAINS = 3;

/**
 * The walk of one example, as the spec runs it with VoiceOver and the page
 * (passed in, so that tool/test_voiceover_web_c17.py can run the same walk
 * with stand-ins that are slow or fail at any step): `click`, on inert text,
 * which starts the page; `startOnBack`, for a walk with no button to begin on;
 * `focusNext` (next);
 * `arm`, which has the page note the click, and `activate` (step); `moveNext`
 * and `movePrevious`, one for each phrase of the walk; `readState`, one browser call.
 * `readPhrase`, `wait` and `now` are listener.js's, `note` speech_end.js's.
 *
 * Every phrase is judged and held as it comes, and the row again when it has
 * closed and when the page has been read. A row is printed in the next row's
 * action, before its command, or once the listener has stopped: only then
 * can nothing more be heard of it. So a printed verdict is never weaker than
 * the one held. Returns the judgements, by row.
 */
export async function walk({
  browser, slug, log, readPhrase, wait, now = Date.now, note, click, startOnBack, focusNext, arm, activate, moveNext, movePrevious, readState,
}) {
  const end = speechEnd({ readPhrase, now, note });
  let last = null; // what the last read gave, '' too; null before the first
  // A read looks at VoiceOver at some time between its beginning and its end.
  // So what is said can go unread from the beginning of one that ended well to
  // the end of the next that does.
  let looked = now(); // when the latest that ended well began
  let longest = 0; // the longest such time since the row began
  const unread = () => Math.max(longest, now() - looked);
  const read = async () => {
    const began = now();
    const phrase = await end.readPhrase();
    longest = unread();
    looked = began;
    last = String(phrase ?? '').replace(/\s+/g, ' ').trim();
    return phrase;
  };
  const results = {};
  let settle = () => {}; // prints the row before
  let heard = ''; // the last phrase of any row

  /** One row. Gives whether the next can follow: not after a lost activation. */
  const row = async (ear, ready, key) => {
    const { until } = ROWS[slug][key];
    const phrases = [];
    const late = [];
    let state = null;
    let from = null;
    let complete = false;
    let over = false; // whether the wait after the row is over
    let moves = 0;
    let before = ''; // the phrase heard before the row's first
    let stood = null; // what the last read before the row gave
    let silent = 0; // how many moves in a row, up to the last, brought nothing
    let mark = 0; // where the phrases of the last move begin
    // Whether the last move brought phrases, and no page speech in them.
    const lost = () => moves > 0 && phrases.length > mark && phrases.slice(mark).every((p) => speech(p) === '');
    // `verdict` is judge's on the row as it is now, and `line` its record.
    const judgedNow = (final) => {
      const facts = { late, state, lostAt: lost() ? mark : null, before, silent: silent === silentMoves(slug, key), over, complete, stood, unread: unread() };
      const judged = judge(slug, key, phrases, facts);
      const verdict = final ? judged : heldOf(judged);
      return { verdict, line: record(browser, slug, key, phrases, verdict, facts) };
    };
    const hold = () => log.hold(key, judgedNow(false).line);
    // Whether no further move comes: what is late then is the row's end.
    const ended = () => key !== 'walk' || moves === MOVES || silent === silentMoves(slug, key) || lost()
      || phrases.some((p) => until.test(speech(p)) || isNotification(p) || isMixed(p));
    const commands = {
      next: end.command(focusNext),
      step: async () => {
        await arm();
        await end.command(activate)();
      },
      // The end may be heard in the read just before a move.
      walk: async () => {
        if (!ended()) silent = moves > 0 && phrases.length === mark ? silent + 1 : 0;
        if (ended()) return;
        moves += 1;
        mark = phrases.length;
        await end.command(moves === 1 && ROWS[slug][key].back ? movePrevious : moveNext)();
      },
      turn: async () => { from = await readState(); },
    };
    let begun = false;
    const begin = () => {
      if (begun) return;
      begun = true;
      before = heard;
      stood = last;
      settle();
      longest = 0;
      settle = () => {};
      hold();
    };
    do {
      await ready();
      await ear.row((phrase, isLate) => {
        heard = phrase;
        (isLate && ended() ? late : phrases).push(phrase);
        hold();
      }, () => {
        begin();
        return commands[key]();
      }, MS[key]);
    } while (!ended());
    // Nothing had to arrive for a turn: nothing was pressed.
    if (key === 'step') state = await readState();
    if (key === 'turn') state = { ...(await readState()), arrived: true, from };
    complete = true;
    hold();
    if (key === 'turn') {
      let first = null;
      let last = state;
      for (let n = 0; n < AGAINS && unpaired(last) && !(first && stuck(first, last)); n += 1) {
        const since = now();
        await ear.quiet(AGAIN_MS, AGAIN_MS);
        // A listener that gave up does not wait, and fails the attempt.
        if (now() - since < AGAIN_MS) break;
        first = last;
        last = await readState();
        state = { ...state, again: [...(state.again ?? []), last] };
        hold();
      }
    }
    settle = () => {
      over = true;
      const { verdict, line } = judgedNow(true);
      results[key] = verdict;
      log.print(line, key);
    };
    await ear.quiet(2000, 10000);
    return state?.arrived !== false;
  };

  await withListener({ readPhrase: read, wait, now }, async (ear) => {
    // Before every command: until VoiceOver has finished with the one before.
    // (20 ms, for one read: with 1, `quiet` makes none if the clock ticks as it begins.)
    const ready = () => end.finished(() => ear.quiet(20, 20));
    // One read first: else the phrase from before the click, read once it has
    // been sent, is taken for the click's own.
    await ear.quiet(20, 20);
    await end.command(click)();
    if (!ROWS[slug].next) {
      await ready();
      await end.command(startOnBack)();
    }
    for (const key of Object.keys(ROWS[slug])) {
      if (!(await row(ear, ready, key))) break;
    }
    // The last stop's hint can come after its row has been listened to.
    await ready();
  });
  settle();
  log.done();
  return results;
}

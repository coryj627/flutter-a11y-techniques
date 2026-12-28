// The walk of each example of I13, and how it judges what VoiceOver says.
// Kept apart from web_tests/vo/i13_drag_and_drop_alternatives_vo.spec.js,
// with no VoiceOver and no browser, so that `judge` can be tested on made-up
// phrases (web_tests/i13_drag_and_drop_alternatives.spec.js) and the whole
// `walk` with stand-ins (tool/test_voiceover_web_i13.py), in CI.
//
// The rows of an example (ROWS), in order:
// - `radio`, `button`: the chosen trail's radio button and a move button,
//   each given DOM focus;
// - `step`: VoiceOver's own activation (VO-Space) of that button: what the
//   status line says, and in the page the trails' order and DOM focus;
// - `walk`, in the two examples that have no control: VO-Right from Back,
//   which has DOM focus, to the status line.
//
// Each phrase is judged whole, VoiceOver's hints left out: the row's page
// speech must be, in order and each once, part of one of the row's lists,
// and must hold every phrase the row requires. A hint is never taken for the
// row's speech, and before that speech it is not judged: it may belong to
// the row before. After it, or late, a hint that names a role the row does
// not have is wrong (hintFault). The spec's table says where each allowed
// form was recorded. "Not in I13's recordings" means that I13's first two
// recordings, which both failed (2026-12-25, Chromium;
// docs/evidence/probes/i13/web-voiceover-first-recording.md and
// web-voiceover-second-recording.md), did not have it.
//
// A required phrase that a later one has passed over is wrong at once, and
// does not wait for the row's end; only a notification heard between the
// last phrase met and that later one excuses it (against).
//
// What is wrong is final. A capture that has ended is judged alone first, and
// nothing heard after it, a notification either, can weaken a wrong verdict:
// it can only make a right one worse. A row on which only a hint was heard,
// late or not, is incomplete: VoiceOver's words can be lost before it, as in
// the second recording. So silence is wrong only when nothing more can be
// heard of the row.
import { abortReason, isNotification, mixedNotification } from './f12_vo_walks.js';
import { withListener } from './listener.js';

export const GOOD = ['good-material', 'good-cupertino', 'good-widgets'];
const WALKED = ['bad-actions-only', 'bad-drag-only'];
export const ALL = [...GOOD, ...WALKED, 'bad-focus-lost'];

/**
 * VoiceOver's own hints, whole sentences: where the cursor is, with its role
 * (the group in the pattern; "button, group" is S06's, "selected radio
 * button" the first recording's, on the chosen one), with a place ("3 of
 * 5") and "inside of web content" or without them; how to act, with one key
 * command or two; and the "more content" sentence.
 */
const PLACE = /You are currently (?:on|in) (?:a|an) ((?:heading level \d|selectable text|selected radio button|radio button|radio group|text element|text field|menu item|alert dialog|web (?:area|content)|[a-z]+)(?:, group)?)(?:, \d+ of \d+)?(?:, inside of (?:a |an )?(?:web content|web area|radio group|alert dialog|group|[a-z]+))?\.?/g;
const HINTS = [
  PLACE,
  /\bTo [^.,]+, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?(?: or Control-Option(?:-[A-Za-z]+)+(?: Arrow)?)?\.?/g,
  /\bPress Control-Option-Command-Slash to bring up the more content menu\.?/g,
];

/** Commas and full stops as spaces: a phrase and a text are compared so. */
const plain = (text) => text.replace(/[,.]/g, ' ').replace(/\s+/g, ' ').trim();

/** The page's speech in `phrase`: its hints taken out, plain; '' for a hint or a notification alone. */
export function speech(phrase) {
  if (isNotification(phrase)) return '';
  let out = phrase;
  for (const re of HINTS) out = out.replace(re, ' ');
  return plain(out);
}

/**
 * What a sentence on how to act calls the element it is on: the words after
 * the last "this" or "the" ("To toggle this switch"). Any word counts, and
 * is held against the row's roles; "option" is a radio button's (F18). Only
 * what is round the element says nothing of it: the web area and the group.
 */
const ACT = /\bTo [^.,]*\b(?:this|the) ([^.,]+?), press Control-Option/g;
const ROUND_IT = ['web area', 'group'];

/** The roles that the hints in `phrase` name, each with where in the phrase it begins. */
const rolesNamed = (phrase) => [
  ...[...phrase.matchAll(PLACE)].map((m) => ({ at: m.index, role: m[1] })),
  ...[...phrase.matchAll(ACT)].filter((m) => !ROUND_IT.includes(m[1])).map((m) => ({ at: m.index, role: m[1] === 'option' ? 'radio button' : m[1] })),
].sort((a, b) => a.at - b.at);

const GROUP = 'Trail to move radio group';
// The chosen radio button given focus: VoiceOver names the group it enters
// after it, as F18's "3 stars selected radio button, 3 of 5 Rating radio
// group". Never without the trail's name. As in F18 the radio buttons are
// directly inside the group, so there is no bare " group" to say: the web
// spec holds the page to that.
const RADIO = new RegExp(`^(?:${GROUP} )?Lake loop selected radio button(?: 1 of 4)?(?: ${GROUP})?$`);
/**
 * A button; `group`, what VoiceOver may add in the same phrase. A move
 * button of a good example is directly inside the page's own unnamed group,
 * as F12's are ("Decrease quantity button group"): " group".
 */
const button = (name, group = 'group') => new RegExp(`^${name} button(?: ${group})?$`);
/** Leaving a named group: a phrase of its own on a move with VO-Right (F18). On a change of focus not in I13's recordings. */
const leaving = (group) => new RegExp(`^end of ${group}$`);
/** `text`, whole and alone. */
const line = (text) => new RegExp(`^${plain(text).replace(/[$()*+?[\\\]^{|}]/g, '\\$&')}$`);

/** An item of a row's list: the form of one phrase, and whether the row requires it. */
const must = (form) => ({ form, required: true });
const may = (form) => ({ form, required: false });

const NOTHING = 'Nothing moved yet';
const ONE_LIST = 'Lake loop, Mill path, Fern walk, Ridge way';
/** The title of bad-focus-lost's page; the web spec holds it to the page. */
export const LOST_TITLE = 'Move buttons in the rows that move';
const TWO_LISTS = 'Lake loop, Mill path, Fern walk | Ridge way';

// The roles a hint may name after the row's own words (hintFault): a walk's
// are a text's and the heading levels it has.
const RADIO_ROLES = ['selected radio button', 'radio button', 'radio button, group', 'radio group', 'group'];
const BUTTON_ROLES = ['button', 'button, group', 'group'];
const TEXT_ROLES = ['selectable text', 'text element'];

const radio = { roles: RADIO_ROLES, lists: [[may(line(GROUP)), must(RADIO)], [must(RADIO), may(line(GROUP))]] };
const moveButton = (name) => ({ name, roles: BUTTON_ROLES, lists: [[may(leaving(GROUP)), must(button(name))], [must(button(name)), may(leaving(GROUP))]] });

// bad-focus-lost: each row is a group with the trail's name, which VoiceOver
// may say in the button's own phrase (F17's "Day button Calendar view
// group") or before it, by itself: so with VO-Right (F18's "Rating group"),
// on a change of focus not in I13's recordings. An IconButton's tooltip is the
// button's name again. Flutter announces it when it is SHOWN, by the
// pointer, and not as the button gets focus (FL-248): that F12 and C16 heard
// it after a change of focus suggests that the pointer follows VoiceOver's
// cursor (as FL-249 does). So the pointer is taken off the rows before the press (`activate`
// in the spec): else the move brings another trail's button under it, and
// that name goes into the same live element as the status line. No list
// below allows it.
/** What may be read of the button `way` of `trail`: its tooltip, itself. */
const inRow = (trail, way) => {
  const name = `Move ${trail} ${way}`;
  return { name, tooltip: line(name), read: button(name, `${trail} group`), into: line(`${trail} group`) };
};
/** Such a button given focus, from the row of `left`, if from one. */
const rowButton = (trail, way, left) => {
  const it = inRow(trail, way);
  const out = [...(left ? [may(leaving(`${left} group`))] : []), may(it.into)];
  return { name: it.name, roles: BUTTON_ROLES, tooltip: it.tooltip, lists: [
    [...out, may(it.tooltip), must(it.read)],
    [...out, must(it.read), may(it.tooltip)],
  ] };
};

/**
 * A step: the status line said, and the button VoiceOver may read again
 * before or after it; `state`, what the page then shows. `renamed`: the
 * move changes the button's own name. That may be said by itself, as F18's
 * radio button said only "selected" when activated. Heard in each attempt
 * of good-widgets, before the status line. The button read again, with its
 * role, is not in I13's recordings.
 */
const step = (from, state, { renamed = false } = {}) => {
  const [said, again] = [must(line(state.status)), may(button(state.focus))];
  const lists = [[again, said], [said, again]];
  if (renamed) lists.push([may(line(state.focus)), said], [said, may(line(state.focus))]);
  // `hint: false`: an announcement has none, and VoiceOver's cursor stays.
  return { from, state, roles: BUTTON_ROLES, lists, hint: false };
};
const oneList = {
  radio,
  button: moveButton('Move Lake loop down'),
  step: step(ONE_LIST, {
    status: 'Lake loop is now 2 of 4', order: 'Mill path, Lake loop, Fern walk, Ridge way', focus: 'Move Lake loop down',
  }),
};

/**
 * bad-focus-lost's step. The move takes the pressed button's element out of
 * the page. Just before that Flutter's engine gives DOM focus to
 * `flutter-view`, the element round the page (safeRemoveSync), and some
 * milliseconds later it goes to the other trail's button: the web spec holds
 * both. VoiceOver may read that element, as a lone "group", and its cursor
 * can fall to the top of the page: so in six of the recordings' nine
 * attempts, and in four of the six the status line was not heard. That is
 * the defect too, and nothing wrong with the page. But lost words look the
 * same, so an attempt without the new place is incomplete, never right.
 * The row is judged by the page's state, by the new place said, and by where
 * VoiceOver ends: at that button or at the top.
 * `free`: all that may be heard, each once and in any order; but `before`
 * is not heard once one of `landed` was. "Back" and "Move Lake loop down"
 * with no role look like tooltips, opened by the pointer as it follows
 * VoiceOver's cursor. The pressed button is not among them, nor another
 * trail's.
 */
const lostStep = () => {
  const { name, tooltip, read, into } = inRow('Lake loop', 'down');
  const state = { status: 'Fern walk is now 2 of 4', order: 'Lake loop, Fern walk, Mill path, Ridge way', focus: name };
  const top = [
    line('Back'), line(`Back ${LOST_TITLE}`),
    // Not heard in those recordings: C16 heard the first, before its rows
    // ("Back Back An AppBar whose ..."); F05 the second.
    line(`Back Back ${LOST_TITLE}`), line('Back button'),
    // The top read as one stop, Back and what is round it: in the third
    // recording and the fourth. In these words only.
    line('Back and 1 more item and 1 more item group'),
  ];
  const ends = [tooltip, read, ...top];
  const before = line('group');
  return {
    from: ONE_LIST, state, roles: BUTTON_ROLES, ends, before, landed: [into, tooltip, read],
    free: [before, line(state.status), leaving('Fern walk group'), into, ...ends],
  };
};

/**
 * A walk from Back: the page's head, which may be read (these screens not heard
 * yet), then each trail, with no control: the defect.
 */
const walkOver = ({ title, variant, defect, instruction }, levels, ...items) => ({ walk: { roles: [...TEXT_ROLES, ...levels.map((n) => `heading level ${n}`)], lists: [[
  may(line(`heading level 1 ${title}`)),
  may(line(`Bad example for Drag and drop alternatives. ${variant}.`)),
  may(line(`Defect: ${defect}`)),
  may(line('heading level 2 Example')),
  may(line(instruction)), ...items, must(line(NOTHING)),
]] } });
const heading = (name) => may(line(`heading level 3 ${name}`));
const trail = (name) => must(line(name));

/** What the walked examples' pages say above the trails; the web spec holds it to the page. */
export const HEADS = {
  'bad-actions-only': {
    title: 'Reorderable list as it comes',
    variant: 'Material',
    defect: 'Someone who cannot drag finds no button and no key that moves a trail. On Android and iOS a screen reader is offered the list\'s own actions; on the web nothing is, so there this is the same as the two lists with a drag handle and nothing else.',
    instruction: 'Put the trails in the order you will walk them. On a phone, hold a trail and then drag it; on a computer, drag it by its handle.',
  },
  'bad-drag-only': {
    title: 'Two lists with a drag handle and nothing else',
    variant: 'Widgets layer',
    defect: 'Nobody can move a trail to the other list without dragging it: there is no button, no key, and nothing for a screen reader. On the web the reorderable list as it comes is the same.',
    instruction: 'Plan your Saturday. Drag a trail to the other list by its handle.',
  },
};

/** The lists each row of each example is judged by, and for a step the order before it (`from`) and what the page shows after it (`state`). */
export const ROWS = {
  'good-material': oneList,
  'good-cupertino': oneList,
  'good-widgets': {
    radio,
    button: moveButton('Move Lake loop to Saturday'),
    // The same button, which now has the name of the other list.
    step: step(TWO_LISTS, {
      status: 'Lake loop is now in Saturday', order: 'Mill path, Fern walk | Ridge way, Lake loop', focus: 'Move Lake loop to Ideas',
    }, { renamed: true }),
  },
  'bad-actions-only': walkOver(HEADS['bad-actions-only'], [1, 2],
    trail('Lake loop'), trail('Mill path'), trail('Fern walk'), trail('Ridge way')),
  'bad-drag-only': walkOver(HEADS['bad-drag-only'], [1, 2, 3],
    heading('Ideas'), trail('Lake loop'), trail('Mill path'), trail('Fern walk'), heading('Saturday'), trail('Ridge way')),
  'bad-focus-lost': {
    // Lake loop's Move down first, so that it is the control focused before.
    before: rowButton('Lake loop', 'down'),
    button: rowButton('Fern walk', 'up', 'Lake loop'),
    // The defect: DOM focus is on another trail's button. Written to fail
    // when focus stays.
    step: lostStep(),
  },
};

const wrong = (reason) => ({ verdict: 'wrong', reason });
const incomplete = (reason) => ({ verdict: 'incomplete', reason });

const isMixed = (raw) => mixedNotification([raw]) !== null;
const isSpoiled = (raw) => isNotification(raw) || isMixed(raw);
/** Stands in a walk's phrases for a move that gave no words, though a stop's hint was heard or would be the same as the last. */
const GAP = '(a stop with no words heard)';
/** The page speech in `phrases` that no notification was read together with. */
const cleanOf = (phrases) => phrases.filter((raw) => !isMixed(raw) && raw !== GAP).map(speech).filter((p) => p !== '');

/**
 * Holds `phrases`, as heard and in order, against `list`. An item is said
 * once: said again, or out of order, a phrase is a stray. A required item
 * that a later phrase has passed over can no longer come in order. Only a
 * notification, alone or mixed, that stood between the last item met and
 * that phrase excuses it: nothing else can have taken its place.
 * - `fault`: why the phrases are wrong already, whatever comes: a stray, or
 *   a required item passed over and not excused. Or null.
 * - `missing`: the first required item after the last one met, or null.
 * - `excused`: whether a notification was heard since the last item met.
 * - `lost`: whether an item was passed over and excused.
 */
function against(phrases, list) {
  let [at, excused, lost] = [0, false, false];
  for (const raw of phrases) {
    if (isSpoiled(raw) || raw === GAP) excused = true;
    for (const p of cleanOf([raw])) {
      const i = list.findIndex(({ form }, k) => k >= at && form.test(p));
      if (i < 0) return { fault: `"${p}" may not be heard here` };
      const passed = list.slice(at, i).find(({ required }) => required);
      if (passed && !excused) return { fault: `"${p}" was heard, and not before it: ${passed.form.source}` };
      lost ||= passed !== undefined;
      [at, excused] = [i + 1, false];
    }
  }
  return { fault: null, missing: list.slice(at).find(({ required }) => required) ?? null, excused, lost };
}

/** Holds `phrases` against a row's `free`, forms that may each be heard once, in any order, but `before` not after `landed`: a `fault` as in `against`. */
function freely(phrases, { free, before, landed }) {
  let left = [...free];
  for (const p of cleanOf(phrases)) {
    const i = left.findIndex((form) => form.test(p));
    if (i < 0) return { fault: `"${p}" may not be heard here` };
    left.splice(i, 1);
    if (landed.some((form) => form.test(p))) left = left.filter((form) => form !== before);
  }
  return { fault: null, missing: null, excused: false, lost: false };
}

/** The best of the row's lists for `phrases`: whole; or lacking only what a notification excuses; or with no fault yet; else the first. */
const best = (row, phrases) => {
  if (row.free) return freely(phrases, row);
  const all = row.lists.map((list) => against(phrases, list));
  const open = all.filter(({ fault }) => fault === null);
  return open.find(({ missing, lost }) => missing === null && !lost)
    ?? open.find(({ missing, excused }) => missing === null || excused) ?? open[0] ?? all[0];
};

/**
 * The first role a hint names in `phrases` that the row does not have, as a
 * wrong verdict, or null. Only once the row's own words were heard, in an
 * earlier phrase or earlier in the same: until then a hint may be the one
 * of the row before.
 */
function hintFault(row, phrases) {
  let own = null; // the page speech last heard
  for (const raw of phrases.filter((p) => !isSpoiled(p) && p !== GAP)) {
    for (const { at, role } of rolesNamed(raw)) {
      const after = speech(raw.slice(0, at)) || own;
      if (after === null) continue;
      if (!row.roles.includes(role)) return wrong(`a hint named the role "${role}" after "${after}"`);
    }
    own = speech(raw) || own;
  }
  return null;
}

const spoiled = { ...incomplete('a notification was heard, record again'), notification: true };
/** The verdict on `phrases` that lack what a notification, or a stop with no words heard, excuses. */
const excusedBy = (phrases) => (phrases.some(isSpoiled) ? spoiled : incomplete('a stop gave no words, and what is missing may be its: words may be lost'));

/** Whether anything shows that the activation arrived: the click, or what it changes. */
const hasMoved = (row, state) => state.arrived || state.status !== NOTHING || state.order !== row.from;

/** What the page's state after a step shows to be wrong, or null. What a command that never arrived also leaves is no evidence. */
function stateFault(slug, row, state, said) {
  if (!hasMoved(row, state)) {
    if (state.focus !== ROWS[slug].button.name) return wrong(`DOM focus is on "${state.focus}"`);
    const claimed = said.find((p) => / is now /.test(p));
    return claimed === undefined ? null : wrong(`"${claimed}" was said, and nothing moved`);
  }
  if (state.status !== row.state.status) return wrong(`the status line is "${state.status}"`);
  if (state.order !== row.state.order) return wrong(`the order is "${state.order}"`);
  return state.focus === row.state.focus ? null : wrong(`DOM focus is on "${state.focus}"`);
}

/**
 * A finished step with nothing wrong in it, by the new place, which must be
 * heard, and by where VoiceOver ended: the last thing said but that.
 */
function judgeEnd(row, phrases, said) {
  const end = said.filter((p) => p !== row.state.status).at(-1);
  const ended = end !== undefined && row.ends.some((form) => form.test(end));
  if (ended && said.includes(row.state.status)) {
    return { verdict: 'right', reason: `focus is on another trail's button; VoiceOver said the new place, and ended on "${end}"` };
  }
  if (phrases.some(isSpoiled)) return spoiled;
  return incomplete(ended ? `VoiceOver ended on "${end}", and the new place was not heard` : 'where VoiceOver ended was not heard');
}

/** Whether `phrases` hold a hint, and no page speech. */
const onlyHint = (phrases) => cleanOf(phrases).length === 0 && phrases.some((p) => !isSpoiled(p) && p !== GAP);
/**
 * Whether `before`, VoiceOver's last phrase as a command was sent, is a hint
 * and no more, that the row's own stop would give too. If that stop's words
 * fell between two reads its hint looks like no speech (listener.js).
 */
const equalHint = (row, before) => {
  if (before === null || row.hint === false || !onlyHint([before])) return false;
  const roles = rolesNamed(before);
  return roles.length > 0 && roles.every(({ role }) => row.roles.includes(role));
};
const HINT_ALONE = 'nothing was said but a hint: no proof the capture was live';
/**
 * Whether a hint that names a button came after the row's tooltip in
 * `phrases`. The tooltip is said after the button's own words, so both show
 * that VoiceOver was on the button. A hint before it may be the row
 * before's.
 */
const hintAfterTooltip = (row, phrases) => {
  let shown = false;
  for (const raw of phrases.filter((p) => !isSpoiled(p))) {
    for (const { at, role } of rolesNamed(raw)) {
      if ((shown || row.tooltip.test(speech(raw.slice(0, at)))) && /^button\b/.test(role)) return true;
    }
    shown ||= row.tooltip.test(speech(raw));
  }
  return false;
};

/** The capture by itself. With `complete: false` it is still running, or its state is not read yet: only what is already final is wrong. */
function judgeCapture(slug, key, phrases, state, complete, unfinished) {
  const row = ROWS[slug][key];
  const said = cleanOf(phrases);
  const { fault: heard, missing, excused, lost } = best(row, phrases);
  if (heard) return wrong(heard);
  const named = hintFault(row, phrases);
  if (named) return named;
  const fault = state && stateFault(slug, row, state, said);
  if (fault) return fault;
  if (!complete) return phrases.some(isMixed) ? spoiled : incomplete(unfinished);
  if (state !== null && !hasMoved(row, state)) return incomplete('the button did not get the activation');
  if (phrases.length === 0) return { ...wrong('nothing was said'), silent: true };
  if (missing === null) {
    if (lost || phrases.some(isMixed)) return excusedBy(phrases);
    return row.free ? judgeEnd(row, phrases, said) : { verdict: 'right', reason: 'as expected' };
  }
  // A notification since the last item met may have taken the place of the next.
  if (excused) return excusedBy(phrases);
  // A hint alone is no proof that this row was captured: it may be the row
  // before's, or the words before it may be lost.
  if (onlyHint(phrases)) return incomplete(HINT_ALONE);
  return { ...wrong(`not heard: ${missing.form.source}`), nameOnly: said.some((p) => row.tooltip?.test(p)) };
}

/**
 * Judges the row `key` of `slug` on `phrases`, the new phrases of its
 * capture. `state` is what pageReaders' readState gave after a step. `late`
 * holds what VoiceOver said after the capture ended and before the next
 * began: it is judged after the capture, can make the row worse, and never
 * supplies what is missing. With `complete: false` the capture, or a step's
 * state, is not finished, and only what is already final is judged. With
 * `settled: false` more may still come in `late`, and silence is not final.
 * `cut` is why a walk was ended before its end was heard, if it was: the
 * capture is not finished either, and never will be. `before` is
 * VoiceOver's last phrase as the row's command was sent.
 */
export function judge(slug, key, phrases, { late = [], state = null, complete = true, settled = true, cut = null, before = null } = {}) {
  const { silent, nameOnly, ...alone } = judgeCapture(slug, key, phrases, state, complete && cut === null, cut ?? 'the capture did not finish');
  if (silent && onlyHint(late)) return incomplete(HINT_ALONE);
  if (silent && late.every(isNotification) && equalHint(ROWS[slug][key], before)) {
    return incomplete('nothing new was said after a hint that this stop gives too: its words may be lost');
  }
  if (silent && !settled && cleanOf(late).length === 0) return incomplete('nothing was said yet');
  if (alone.verdict === 'wrong' && !nameOnly) return alone;
  const [row, all] = [ROWS[slug][key], [...phrases, ...late]];
  const { fault } = best(row, all);
  if (fault) return wrong(`${fault}, after the capture`);
  const named = hintFault(row, all);
  if (named) return named;
  // The button's own words are still required: this row is never right. A
  // button that lost its role is told by its hint, and one whose words never
  // come is incomplete in every attempt, so the run fails.
  if (nameOnly && hintAfterTooltip(row, all)) {
    return incomplete('only the button\'s tooltip and the hint for a button were heard: it was reached, and its own words may be lost');
  }
  if (nameOnly && !settled) return incomplete('only the button\'s tooltip was heard yet');
  if (alone.verdict !== 'right') return alone;
  if (late.some(isMixed)) return spoiled;
  // Where VoiceOver ended is where it was after all it said: never better
  // than the capture, which is right by itself here.
  return row.free ? judgeEnd(row, all, cleanOf(all)) : alone;
}

/** What is held for a row until it is printed: a wrong or spoiled verdict as it is, anything else incomplete. */
const heldOf = (judged) => (judged.verdict === 'wrong' || judged.notification ? judged : incomplete(`the walk did not end: ${judged.reason}`));

/** The two VoiceOver commands of the walks, VO-Space and VO-Right, without Guidepup's own reads (listener.js says why). */
const COMMAND = { capture: false };
export const commands = (voiceOver) => ({ activate: () => voiceOver.act(COMMAND), next: () => voiceOver.next(COMMAND) });

/** The record of one judged row, its status in a field that no speech can fake. */
export function record(browser, slug, key, phrases, judged, { late = [], state = null, from = null } = {}) {
  const status = judged.notification ? 'incomplete-notification' : judged.verdict;
  // A notification's text is not the app's, and is never written down.
  const written = (p) => (isNotification(p) || mixedNotification([p]) !== null ? '(a notification, left out)' : p);
  const said = [...phrases.map(written), ...late.map((p) => `later: ${written(p)}`)].join(' / ') || '(nothing new)';
  const page = state === null ? '' : ` [${state.status}; order ${state.order}; focus on ${state.focus}]`;
  const start = from === null ? '' : `from ${from}: `;
  return `I13VO ${browser} ${slug}-${key} [verdict ${status}] | ${start}${said}${page} (${judged.verdict}: ${judged.reason})`;
}

/**
 * Why an attempt stopped, by the class of its error, in fixed words: of the
 * error's own text only a row's name or a check's is kept. Playwright puts
 * the error's name before its message ("TimeoutError: locator.focus: ..."),
 * which abortReason does not look past; the rest is abortReason's.
 */
const STOPS = [
  [/^VoiceOver cannot be started\b/, () => 'VoiceOver could not be started'],
  [/^VoiceOver (already|not) running\b/, (m) => `VoiceOver was ${m[1]} running`],
  [/^VoiceOver unable to (?:move|click|perform (?:action|command))\b/, () => 'VoiceOver did not take a command'],
  [/^Command failed: \/usr\/bin\/osascript\b/, () => 'the browser could not be brought to the front'],
  [/^(?:\w+(?:\.\w+)*: )?(?:Target page, context or browser has been closed|Target crashed|Page crashed)/, () => 'the page or the browser was closed'],
  [/^page\.goto: net::/, () => 'the page could not be opened'],
  [/^expect\(\w+\)\.(?:not\.)?(to[A-Z][A-Za-z]*)\(/, (m) => `a check of the page failed: ${m[1]}`],
];
function stopReason(error) {
  const message = String(error?.message ?? error).replace(/\u001b\[[0-9;]*m/g, '').replace(/^\w*Error: /, '');
  const [name] = message.split(':');
  const isRow = Object.entries(ROWS).some(([slug, rows]) => Object.keys(rows).some((key) => name === `${slug}-${key}`));
  if (isRow) return `the row ${name} was not right: it says why`;
  for (const [pattern, words] of STOPS) {
    const m = message.match(pattern);
    if (m) return words(m);
  }
  return abortReason(message);
}
/** The record of an attempt that stopped, with why in fixed words. */
export const abortedRecord = (browser, slug, error) => `I13VO ${browser} ${slug} [aborted] | ${stopReason(error)}`;

/** How long a row is listened to after its action, at least. */
const MS = { step: 5000, walk: 1200 };
/** How often VO-Right is given at most, and on how many moves in a row nothing may be heard. */
const MOVES = { most: 18, silent: 3 };
/**
 * A test's time limit: more than the longest walk can take with no hint at
 * all. That is bad-actions-only's if it uses up its moves, two silent ones
 * after each of its longest texts: the waits after 12 commands with words and
 * eight silent moves, 256 s (longestWait); the rows 23 s; listening on 10 s;
 * the click and Back 25 s; VoiceOver's start 60 s: 374 s.
 * tool/test_voiceover_web_i13.py holds the limit to that sum.
 */
export const TIME_LIMIT = 7 * 60 * 1000;

/**
 * The walk of one example. `click()` puts keyboard focus in the page,
 * `focus(key)` gives DOM focus to the row's control, or to 'back',
 * `activate()` and `next()` are the commands, `readState()` reads the page
 * after a step; `end` is speech_end.js's, `wait` and `now` are listener.js's,
 * which listens from before the click to the end.
 *
 * Before each command but the click the walk waits until VoiceOver has given
 * its hint for the stop before, or for a limit made from that stop's length
 * (speech_end.js). It waits so once more after the last row. What is said
 * meanwhile is the row's before, late. An announcement has no hint, so the
 * wait after a step lasts to its limit. A walk ends, incomplete, after three
 * moves in a row on which nothing was heard, and if its end was not heard
 * once its last move's wait is over: a page that stops VoiceOver does so in
 * every attempt, and the run fails.
 *
 * Every phrase is judged and held as it is heard, late or not, with its
 * row; the row again when its listening has ended and, for a step, its
 * state has been read. A row is printed once nothing more can be heard of
 * it: before the next row's action, and the last when the listener has
 * stopped. So a row that is wrong stays wrong if anything after it fails,
 * and one that is stopped before its end is never called silent. Returns
 * the judgements by row.
 */
export async function walk({ browser, slug, log, end, wait, now = Date.now, click, focus, activate, next, readState }) {
  const results = {};
  let settle = () => {};
  let last = null; // VoiceOver's last phrase, as read
  let emptied = false; // whether it was empty since the last command: the same hint would then be new
  const readPhrase = async () => {
    const gave = await end.readPhrase();
    last = String(gave ?? '').replace(/\s+/g, ' ').trim();
    if (last === '') emptied = true;
    return gave;
  };
  await withListener({ readPhrase, wait, now }, async (ear) => {
    const finished = () => end.finished(() => ear.quiet(1, 1));
    // One read first: what was said before the click is not the click's.
    await ear.quiet(1, 1);
    await end.command(click)();
    if (ROWS[slug].walk) {
      // Where VoiceOver's cursor is after that click is not known. It
      // follows DOM focus, so the walk begins at Back.
      await finished();
      await end.command(focus)('back');
    }
    for (const key of Object.keys(ROWS[slug])) {
      const [phrases, late] = [[], []];
      let [state, complete, settled, cut] = [null, false, false, null];
      let [heard, silent] = [true, 0]; // on the last move; the silent moves in a row before now
      let [before, since] = [null, 0]; // the last phrase as the command was sent; how many of `phrases` there were
      const from = key === 'walk' ? 'Back, which has DOM focus' : null;
      const judged = () => judge(slug, key, phrases, { late, state, complete, settled, cut, before: emptied ? null : before });
      const recordOf = (verdict) => record(browser, slug, key, phrases, verdict, { late, state, from });
      const hold = () => log.hold(key, recordOf(heldOf(judged())));
      const atEnd = () => phrases.some((p) => speech(p) === NOTHING);
      const command = end.command({ step: activate, walk: next }[key] ?? (() => focus(key)));
      const moves = key === 'walk' ? MOVES.most : 1;
      for (let move = 1; move <= moves && !atEnd() && cut === null; move++) {
        await finished();
        await ear.row((phrase, isLate) => {
          // A walk is one capture until its last move's wait is over.
          (isLate && (key !== 'walk' || atEnd() || cut !== null) ? late : phrases).push(phrase);
          heard = true;
          hold();
        }, () => {
          settle();
          settle = () => {};
          hold();
          silent = heard ? 0 : silent + 1;
          // The move before gave no words, and its stop's hint was heard, or
          // would be the same as the last.
          const equal = !heard && !emptied && equalHint(ROWS[slug][key], before);
          if (move > 1 && (equal || onlyHint(phrases.slice(since)))) phrases.push(GAP);
          [heard, emptied, before, since] = [false, false, last, phrases.length];
          if (silent === MOVES.silent && !atEnd()) cut = `nothing was heard on ${MOVES.silent} moves in a row`;
          // Heard since the last move closed: no move past the end.
          return atEnd() || cut !== null ? undefined : command();
        }, MS[key] ?? 3000);
      }
      if (key === 'walk' && !atEnd() && cut === null) {
        await finished();
        if (!atEnd()) cut = `the end was not reached in ${MOVES.most} moves`;
      }
      if (key === 'step') state = await readState();
      complete = true;
      hold();
      settle = () => {
        settled = true;
        results[key] = judged();
        log.print(recordOf(results[key]), key);
      };
      // No proof that VoiceOver has finished: for a hint that comes late in
      // a row that was silent, or speech that comes after the hint.
      await ear.quiet(2000, 10000);
    }
    // The last row's hint, or what is said in its place, is waited for too.
    await finished();
  });
  settle();
  return results;
}

/**
 * The control that a row, or 'back', gives DOM focus. While Back's tooltip is
 * shown Back's name is not "Back" alone but "Back Back".
 */
export const controlOf = (page, slug, key) => {
  if (key === 'radio') return page.getByRole('radio', { name: 'Lake loop', exact: true });
  if (key === 'back') return page.getByRole('button', { name: /^Back(?: Back)?$/ });
  return page.getByRole('button', { name: ROWS[slug][key].name, exact: true });
};

/**
 * The walk's reading of the page after a step, for Playwright's `page`.
 * `listenForClick()` is called before the activation. `readState()` gives,
 * in one browser call, `arrived`, whether a click came since; `status`, the
 * status line; `order`, the trails from top to bottom as they are on the
 * screen, with "|" where the heading Saturday comes; and `focus`, the name
 * of the element with DOM focus, "outside" if that is none of the page's.
 * Tested without VoiceOver in the web spec.
 */
export const pageReaders = (page, slug) => ({
  listenForClick: () => page.evaluate(() => {
    window.i13Clicked = false;
    window.addEventListener('click', () => { window.i13Clicked = true; }, { capture: true, once: true });
  }),
  readState: () => page.evaluate(({ id, trails }) => {
    const name = (e) => (e.getAttribute('aria-label') ?? e.textContent).trim();
    const all = [...document.querySelectorAll('flt-semantics, flt-semantics *')].filter((e) => e.getAttribute('role') !== 'button');
    const places = [...trails, 'Saturday']
      .map((text) => [text, all.findLast((e) => name(e) === text)?.getBoundingClientRect().top])
      .filter(([, top]) => top !== undefined).sort((a, b) => a[1] - b[1]).map(([text]) => text);
    const e = document.activeElement;
    const outside = !e || e === document.body || e.tagName === 'FLUTTER-VIEW';
    return {
      arrived: window.i13Clicked === true,
      status: name(document.querySelector(`[flt-semantics-identifier="${id}"]`)),
      order: places.join(', ').replace(', Saturday, ', ' | '),
      focus: outside ? 'outside' : name(e),
    };
  }, { id: `i13-${slug}-status`, trails: ONE_LIST.split(', ') }),
});

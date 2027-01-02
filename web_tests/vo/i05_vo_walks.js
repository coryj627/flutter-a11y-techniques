// The walk of each example of I05, and how it judges what VoiceOver says.
// Kept apart from web_tests/vo/i05_custom_accessibility_actions_vo.spec.js,
// with no VoiceOver and no browser, so that `judge` can be tested on made-up
// phrases (web_tests/i05_custom_accessibility_actions.spec.js) and the whole
// `walk` with stand-ins (tool/test_voiceover_web_i05.py), in CI.
//
// NOT RECORDED YET: no form below was heard in I05. Each is taken from the
// nearest stop of another technique's recording, which its comment names. The
// first recording decides, and may need forms that are not here.
//
// The rows of an example (ROWS), in order:
// - `button`: the first trail's first button, given DOM focus;
// - `step`: VoiceOver's own activation (VO-Space) of that button: what the
//   status line says, and in the page the trail's own text and DOM focus;
// - `walk`, in the two examples that have no control: VO-Right from Back,
//   which has DOM focus, to the status line.
// Nothing here looks for the named actions: they are not in the page
// (FL-022), and the web spec asserts that.
//
// The judging is I13's (i13_vo_walks.js), without the parts that only its
// bad-focus-lost needs. Each phrase is judged whole, VoiceOver's hints left
// out: the row's page speech must be, in order and each once, part of one of
// the row's lists, and must hold every phrase the row requires. A hint is
// never taken for the row's speech, and before that speech it is not judged:
// it may belong to the row before. After it, or late, a hint that names a
// role the row does not have is wrong (hintFault).
//
// A required phrase that a later one has passed over is wrong at once, and
// does not wait for the row's end; only a notification heard between the
// last phrase met and that later one excuses it (against).
//
// What is wrong is final. A capture that has ended is judged alone first, and
// nothing heard after it, a notification either, can weaken a wrong verdict:
// it can only make a right one worse. A row on which only a hint was heard,
// late or not, is incomplete: VoiceOver's words can be lost before it. So
// silence is wrong only when nothing more can be heard of the row.
import { abortReason, isNotification, mixedNotification } from './f12_vo_walks.js';
import { speech } from './i13_vo_walks.js';
import { withListener } from './listener.js';

export const GOOD = ['good-material', 'good-cupertino'];
const WALKED = ['bad-swipe-only', 'bad-actions-only'];
export const ALL = [...GOOD, ...WALKED, 'bad-unnamed-stop'];

/** VoiceOver's own hint on where its cursor is, with the role; I13's, whose `speech` leaves the hints out. */
const PLACE = /You are currently (?:on|in) (?:a|an) ((?:heading level \d|selectable text|text element|text field|menu item|alert dialog|web (?:area|content)|[a-z]+)(?:, group)?)(?:, \d+ of \d+)?(?:, inside of (?:a |an )?(?:web content|web area|alert dialog|group|[a-z]+))?\.?/g;

/** Commas and full stops as spaces: a phrase and a text are compared so. */
const plain = (text) => text.replace(/[,.]/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * What a sentence on how to act calls the element it is on: the words after
 * the last "this" or "the" ("To toggle this switch"). Any word counts, and
 * is held against the row's roles. Only what is round the element says
 * nothing of it: the web area and the group.
 */
const ACT = /\bTo [^.,]*\b(?:this|the) ([^.,]+?), press Control-Option/g;
const ROUND_IT = ['web area', 'group'];

/** The roles that the hints in `phrase` name, each with where in the phrase it begins. */
const rolesNamed = (phrase) => [
  ...[...phrase.matchAll(PLACE)].map((m) => ({ at: m.index, role: m[1] })),
  ...[...phrase.matchAll(ACT)].filter((m) => !ROUND_IT.includes(m[1])).map((m) => ({ at: m.index, role: m[1] })),
].sort((a, b) => a.at - b.at);

/** `text`, whole and alone. */
const line = (text) => new RegExp(`^${plain(text).replace(/[$()*+?[\\\]^{|}]/g, '\\$&')}$`);

/** An item of a row's list: the form of one phrase, and whether the row requires it. */
const must = (form) => ({ form, required: true });
const may = (form) => ({ form, required: false });

export const NOTHING = 'Nothing changed yet';
const TRAILS = ['Lake loop', 'Mill path', 'Fern walk'];
/** The line below a trail's name before anything has changed. */
const DETAILS = 'Not walked, not saved';
const PRESSED = 'Mark Lake loop as walked';
const ROW = `Lake loop ${DETAILS}`;

// The roles a hint may name after the row's own words (hintFault): a walk's
// are a text's and the heading levels it has.
const BUTTON_ROLES = ['button', 'button, group', 'group'];
const TEXT_ROLES = ['selectable text', 'text element'];

/**
 * The button `name`, in the trail's row: a group named with all of the row's
 * text. VoiceOver may say that group in the button's own phrase (F17's "Day
 * button Calendar view group") or before it, by itself (F18's "Rating
 * group"). An IconButton's tooltip is the button's name again (I13's
 * bad-focus-lost).
 */
const button = (name, row) => new RegExp(`^${name} button(?: ${plain(row)} group| group)?$`);
const press = (() => {
  const into = may(line(`${ROW} group`));
  const tooltip = line(PRESSED);
  const read = must(button(PRESSED, ROW));
  return { name: PRESSED, tooltip, roles: BUTTON_ROLES, lists: [[into, may(tooltip), read], [into, read, may(tooltip)]] };
})();

/**
 * The step: the status line said. The press changes the button's own name,
 * which may be said by itself before or after it, as I13's good-widgets did
 * in each attempt, or as a button again. `hint: false`: an announcement has
 * none, and VoiceOver's cursor stays. `state`: what the page then shows.
 */
const step = (() => {
  const state = { status: 'Lake loop is now walked', row: 'Lake loop Walked, not saved', focus: 'Mark Lake loop as not walked' };
  const said = must(line(state.status));
  const again = [may(line(state.focus)), may(button(state.focus, state.row))];
  return { state, roles: BUTTON_ROLES, lists: again.flatMap((a) => [[a, said], [said, a]]), hint: false };
})();

/** What the walked examples' pages say above the trails; the web spec holds it to the page. */
export const HEADS = {
  'bad-swipe-only': {
    title: 'Dismissible as it comes',
    variant: 'Material',
    defect: 'Someone who cannot swipe cannot remove a trail: there is no button and no key, and no screen reader is told that a trail can be removed.',
    instruction: 'Swipe a trail to remove it.',
    trails: TRAILS,
  },
  'bad-actions-only': {
    title: 'Named actions with no visible control',
    variant: 'Material',
    defect: 'Someone who cannot swipe and uses no screen reader cannot mark a trail as walked, and nobody else learns that it can be saved: there is no button and no key. On the web a screen reader is not offered the actions either.',
    instruction: 'Swipe a trail to mark it as walked.',
    trails: TRAILS.map((t) => `${t} ${DETAILS}`),
  },
};

/**
 * A walk from Back: the page's head, which may be read, then each trail as
 * text, with no control: the defect.
 */
const walkOver = ({ title, variant, defect, instruction, trails }) => ({ walk: { roles: [...TEXT_ROLES, 'heading level 1', 'heading level 2'], lists: [[
  may(line(`heading level 1 ${title}`)),
  may(line(`Bad example for Custom accessibility actions. ${variant}.`)),
  may(line(`Defect: ${defect}`)),
  may(line('heading level 2 Example')),
  may(line(instruction)), ...trails.map((t) => must(line(t))), must(line(NOTHING)),
]] } });

/** The lists each row of each example is judged by, and for a step what the page shows after it (`state`). */
export const ROWS = {
  ...Object.fromEntries([...GOOD, 'bad-unnamed-stop'].map((slug) => [slug, { button: press, step }])),
  ...Object.fromEntries(WALKED.map((slug) => [slug, walkOver(HEADS[slug])])),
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

/** The best of the row's lists for `phrases`: whole; or lacking only what a notification excuses; or with no fault yet; else the first. */
const best = (row, phrases) => {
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
const hasMoved = (state) => state.arrived || state.status !== NOTHING || state.row !== ROW;

/** What the page's state after a step shows to be wrong, or null. What a command that never arrived also leaves is no evidence. */
function stateFault(slug, row, state, said) {
  if (!hasMoved(state)) {
    if (state.focus !== ROWS[slug].button.name) return wrong(`DOM focus is on "${state.focus}"`);
    const claimed = said.find((p) => / is now /.test(p));
    return claimed === undefined ? null : wrong(`"${claimed}" was said, and nothing changed`);
  }
  if (state.status !== row.state.status) return wrong(`the status line is "${state.status}"`);
  if (state.row !== row.state.row) return wrong(`the trail says "${state.row}"`);
  return state.focus === row.state.focus ? null : wrong(`DOM focus is on "${state.focus}"`);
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
  if (state !== null && !hasMoved(state)) return incomplete('the button did not get the activation');
  if (phrases.length === 0) return { ...wrong('nothing was said'), silent: true };
  if (missing === null) {
    if (lost || phrases.some(isMixed)) return excusedBy(phrases);
    return { verdict: 'right', reason: 'as expected' };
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
  return alone;
}

/** What is held for a row until it is printed: a wrong or spoiled verdict as it is, anything else incomplete. */
const heldOf = (judged) => (judged.verdict === 'wrong' || judged.notification ? judged : incomplete(`the walk did not end: ${judged.reason}`));

/** The record of one judged row, its status in a field that no speech can fake. */
export function record(browser, slug, key, phrases, judged, { late = [], state = null, from = null } = {}) {
  const status = judged.notification ? 'incomplete-notification' : judged.verdict;
  // A notification's text is not the app's, and is never written down.
  const written = (p) => (isNotification(p) || mixedNotification([p]) !== null ? '(a notification, left out)' : p);
  const said = [...phrases.map(written), ...late.map((p) => `later: ${written(p)}`)].join(' / ') || '(nothing new)';
  const page = state === null ? '' : ` [${state.status}; the trail says ${state.row}; focus on ${state.focus}]`;
  const start = from === null ? '' : `from ${from}: `;
  return `I05VO ${browser} ${slug}-${key} [verdict ${status}] | ${start}${said}${page} (${judged.verdict}: ${judged.reason})`;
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
export const abortedRecord = (browser, slug, error) => `I05VO ${browser} ${slug} [aborted] | ${stopReason(error)}`;

/** How long a row is listened to after its action, at least. */
const MS = { step: 5000, walk: 1200 };
/** How often VO-Right is given at most, and on how many moves in a row nothing may be heard. */
const MOVES = { most: 16, silent: 3 };
/**
 * A test's time limit, as I13's, whose longest walk has one stop more:
 * tool/test_voiceover_web_i05.py holds the limit to the longest walk here.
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
  if (key === 'back') return page.getByRole('button', { name: /^Back(?: Back)?$/ });
  return page.getByRole('button', { name: ROWS[slug][key].name, exact: true });
};

/**
 * The walk's reading of the page after a step, for Playwright's `page`.
 * `listenForClick()` is called before the activation. `readState()` gives,
 * in one browser call, `arrived`, whether a click came since; `status`, the
 * status line; `row`, the name of the group that is the first trail's row;
 * and `focus`, the name of the element with DOM focus, "outside" if that is
 * none of the page's. Tested without VoiceOver in the web spec.
 */
export const pageReaders = (page, slug) => ({
  listenForClick: () => page.evaluate(() => {
    window.i05Clicked = false;
    window.addEventListener('click', () => { window.i05Clicked = true; }, { capture: true, once: true });
  }),
  readState: () => page.evaluate((id) => {
    const name = (e) => (e?.getAttribute('aria-label') ?? e?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const row = [...document.querySelectorAll('[role="group"][aria-label]')].find((e) => name(e).startsWith('Lake loop '));
    const e = document.activeElement;
    const outside = !e || e === document.body || e.tagName === 'FLUTTER-VIEW';
    return {
      arrived: window.i05Clicked === true,
      status: name(document.querySelector(`[flt-semantics-identifier="${id}"]`)),
      row: name(row),
      focus: outside ? 'outside' : name(e),
    };
  }, `i05-${slug}-status`),
});

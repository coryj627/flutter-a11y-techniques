// What VoiceOver on macOS must say at each row of F13's web walks, and the
// log records the spec prints. Shared by f13_select_picker_listbox_vo.spec.js
// and nothing else; no VoiceOver here, so it can be read on its own.
//
// Every row is judged by whole utterances: the new phrases VoiceOver was
// given after the row's action, in order, must be exactly one of the row's
// expected lists. A word match would let extra speech pass: "Card" is both
// the value and a word of the status line.
//
// Wrong is final. The spec holds each row's verdict so far (judgeSoFar) on
// every new phrase, before anything else is awaited, and the row's whole
// verdict as soon as its capture ends, so that a wrong phrase is printed,
// and fails the run, even when a later read of the page or a later row
// throws and a retry then passes (Codex, F11 rounds 1 and 2, F12, F17).
// tool/test_voiceover_web_f13.py tests that through tool/voiceover_web.py.
//
// The page is judged with the speech: after each row, what the status line
// says, whether a menu, a list and a slider are shown, and what has DOM
// focus are read one at a time, each compared with what the row must leave
// (STATE), and a wrong reading is held before the next read. A row is
// right only when its speech and every reading are right. Every capture
// is judged: there is no liveness capture, since no row may be silent, and
// a silent row is wrong.

export const ALL = ['good-form-field', 'good-picker', 'good-popup-picker', 'bad-no-label', 'bad-select-only-menu'];

/**
 * The plain HTML control (PLAIN_HTML in the spec), not Flutter: a native
 * range input in a group named "Payment type", after a button, Open, and
 * before Pay. Walked to compare DOM focus under VoiceOver with the Flutter
 * pickers', whose slider does not keep it (STATE).
 */
export const PLAIN = ['plain-range'];

/** The examples whose control is a DropdownButton. */
export const DROPDOWNS = ['good-form-field', 'bad-no-label'];

/**
 * slug -> row -> the lists of phrases that are right, each list exactly as
 * heard in the recordings of that example and row, VoiceOver's hints taken
 * out (speech). A row missing from an example is not walked for it. Every
 * list is one heard on the example and row it is written under, in a
 * recording committed in docs/evidence/F13/voiceover-web.md (or, for the
 * first recording, docs/evidence/probes/f13/), and on no other. A form
 * heard only in a recording that was not committed is not allowed.
 *
 * - `control`: VoiceOver's cursor moved back onto the control from Pay; on
 *   `good-picker`, DOM focus given to its slider, which the cursor follows
 *   (one move back from Pay reaches only the end of the label's group).
 * - `opened`: VoiceOver's activation (VO-Space) on the control.
 * - `moved`: Down, passed to the page, in a DropdownButton's open menu.
 * - `chosen`: Enter on Transfer: the menu closes, focus back on the control.
 * - `picker`: Tab in the open popup, which Flutter leaves to the browser
 *   and the browser takes to the slider (FL-644).
 *
 * The menu's items are read with the wrong places, "2 of 4" for the first
 * of three: the menu owns its three items, and Chromium counts the empty
 * group they leave as its first child (FL-776). Nothing says which item is
 * chosen (FL-641), and the control says no role of a select (FL-640).
 */
export const EXPECTED = {
  'good-form-field': {
    control: [['Payment type Card collapsed button']],
    opened: [['Card menu item (2 of 4) menu Popup menu']],
    moved: [['Transfer menu item (3 of 4)']],
    // As the menu closes VoiceOver reads its barrier, then the control with
    // its new value.
    chosen: [['Dismiss group', 'Payment type Transfer collapsed button group']],
  },
  'bad-no-label': {
    control: [['Card collapsed button']],
    opened: [['Card menu item (2 of 4) menu Popup menu']],
    moved: [['Transfer menu item (3 of 4)']],
    // The barrier, then the control, with or without "group": both were
    // heard, in different attempts of the same walk.
    chosen: [
      ['Dismiss group', 'Transfer collapsed button group'],
      ['Dismiss group', 'Transfer collapsed button'],
    ],
  },
  // The slider is read with the label of the group round it (FL-028). The
  // pickers are read, not stepped (see the spec's "Not done yet").
  'good-picker': {
    control: [['Card slider Payment type group']],
  },
  'good-popup-picker': {
    control: [['Payment type Card button']],
    opened: [['Payment type']],
    picker: [['Card slider Payment type group']],
  },
  // As good-picker's slider, given DOM focus (`control`), and reached by Tab
  // from Open (`picker`), as the popup's is.
  'plain-range': {
    control: [['Card slider Payment type group']],
    picker: [['Card slider Payment type group']],
  },
  // The defect: no name and no value, "collapsed button" (FL-642). Its
  // activation opens the list, read as a group of three buttons with no
  // state (FL-641).
  'bad-select-only-menu': {
    control: [['collapsed button']],
    opened: [['Card button Transfer button Voucher button expanded button, group']],
  },
};

/**
 * slug -> row -> what the page must show once the row's speech is
 * captured, as the spec reads it (OBSERVED, in order): the status line
 * ("(no status)" where the screen under an open menu or popup has left the
 * tree), the number of menus, of list entries named Voucher (a menu item
 * or a button), of sliders, and what has DOM focus (a part of the example,
 * an item's name, 'slider', or 'outside' for no element). Each is the
 * reading of the committed recordings for that example and row.
 *
 * Under VoiceOver the Flutter pickers' slider does not keep DOM focus: on
 * good-picker focus given to it is 'outside' by the time it is read, and in
 * the popup Tab leaves it 'outside', where the keyboard suite, without
 * VoiceOver, finds it on the slider (web_tests/f13_select_picker_listbox.spec.js).
 * plain-range is the control: a native range input, read the same way.
 */
export const OBSERVED = ['status', 'menu', 'list', 'slider', 'focus'];
const closed = (status, focus, slider = 0) => ({ status, menu: 0, list: 0, slider, focus });
export const STATE = {
  'good-form-field': {
    control: closed('Paying by: Card', 'control'),
    opened: { status: '(no status)', menu: 1, list: 1, slider: 0, focus: 'Card' },
    moved: { status: '(no status)', menu: 1, list: 1, slider: 0, focus: 'Transfer' },
    chosen: closed('Paying by: Transfer', 'control'),
  },
  'bad-no-label': {
    control: closed('Paying by: Card', 'control'),
    opened: { status: '(no status)', menu: 1, list: 1, slider: 0, focus: 'Card' },
    moved: { status: '(no status)', menu: 1, list: 1, slider: 0, focus: 'Transfer' },
    chosen: closed('Paying by: Transfer', 'control'),
  },
  'good-picker': {
    control: closed('Paying by: Card', 'outside', 1),
  },
  'good-popup-picker': {
    control: closed('Paying by: Card', 'control'),
    opened: closed('(no status)', 'outside', 1),
    picker: closed('(no status)', 'outside', 1),
  },
  // DOM focus stays on Pay: the field has no element the browser can
  // focus (FL-642). The open list is three buttons, no menu.
  'bad-select-only-menu': {
    control: closed('Paying by: Card', 'next'),
    opened: { status: 'Paying by: Card', menu: 0, list: 1, slider: 0, focus: 'next' },
  },
  'plain-range': {
    control: closed('(no status)', 'slider', 1),
    picker: closed('(no status)', 'slider', 1),
  },
};

// From here to isHint: copied whole from web_tests/vo/c14_vo_walks.js,
// itself a copy of C11's; keep them the same.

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

/** The page's speech in `phrases`, hints taken out, phrases with none dropped. */
export const heardOf = (phrases) => phrases.map(speech).filter((p) => p !== '');

/**
 * Whether `phrase` is nothing but VoiceOver's hints (or a notification):
 * its "button" never counts as Difficulty's or Close's role.
 */
export const isHint = (phrase) => speech(phrase) === '';

/**
 * VoiceOver's hint in a menu that the copied helpers do not take out,
 * since it names no Control-Option command: "To close this menu, press
 * Escape." Matched whole, as theirs are, and taken out only on the rows
 * where it was heard: in a DropdownButton's open menu (MENU_HINT_ROWS).
 * Anywhere else it stays in the phrase, which is then wrong.
 */
const MENU_HINT = /\bTo close this menu, press Escape\.?/g;
const MENU_HINT_ROWS = { 'good-form-field': ['opened', 'moved'], 'bad-no-label': ['opened', 'moved'] };
const menuHintAllowed = (slug, row) => MENU_HINT_ROWS[slug]?.includes(row) ?? false;

/** The page's speech in `phrases` at `row` of `slug`, every hint allowed there taken out. */
export function pageSpeech(slug, row, phrases) {
  const out = heardOf(phrases);
  if (!menuHintAllowed(slug, row)) return out;
  return out.map((p) => p.replace(MENU_HINT, ' ').replace(/\s+/g, ' ').trim()).filter((p) => p !== '');
}

/** The rows walked for `slug`, in order. */
export const rowsOf = (slug) => Object.keys(EXPECTED[slug]);

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const isPrefix = (a, b) => a.length <= b.length && a.every((x, i) => x === b[i]);
const wrong = (reason) => ({ verdict: 'wrong', reason });

/**
 * What is already final in the phrases of a capture at `row` of `slug`,
 * however it goes on: wrong, with its reason, or null. A phrase with a
 * notification read together with page speech (mixedNotification) cannot
 * be judged, so it is set aside; the clean page speech is wrong if a phrase
 * of it is in none of the row's lists, or if the clean page speech before
 * the first such phrase is the start of none of them. Either stays true as
 * phrases are added, so a wrong verdict never turns into anything else.
 */
function finalWrong(slug, row, phrases) {
  const lists = EXPECTED[slug]?.[row];
  if (!lists) return wrong(`no expected speech for ${slug} ${row}`);
  const firstMixed = phrases.findIndex((p) => mixedNotification([p]) !== null);
  const clean = pageSpeech(slug, row, phrases.filter((p) => mixedNotification([p]) === null));
  const stray = clean.find((p) => !lists.some((l) => l.includes(p)));
  if (stray !== undefined) return wrong(`"${stray}" is in none of ${shownLists(lists)}`);
  const before = pageSpeech(slug, row, firstMixed === -1 ? phrases : phrases.slice(0, firstMixed));
  if (!lists.some((l) => isPrefix(before, l))) return wrong(`expected ${shownLists(lists)}`);
  return null;
}

const shownLists = (lists) => lists.map((l) => JSON.stringify(l)).join(' or ');

/**
 * The verdict on a capture at `row` of `slug` that has not ended, for the
 * record the spec holds on every new phrase: wrong where finalWrong says
 * so, and otherwise incomplete, since speech still missing is judged only
 * when the capture ends (judge).
 */
export function judgeSoFar(slug, row, phrases) {
  return finalWrong(slug, row, phrases)
    ?? { verdict: 'incomplete', reason: `the capture did not end: ${shownOf(phrases)}` };
}

/**
 * The judgement of what was heard at `row` of `slug`, once the capture has
 * ended: wrong where finalWrong says so; incomplete-notification where a
 * notification was read together with page speech, to be recorded again;
 * right when the page's speech is exactly one of the expected lists; wrong
 * otherwise (speech missing, or nothing heard).
 */
export function judge(slug, row, heard) {
  const final = finalWrong(slug, row, heard);
  if (final) return final;
  const mixed = mixedNotification(heard);
  if (mixed) return { verdict: 'incomplete-notification', reason: `a notification was read together with page speech, record again: "${mixed}"` };
  const lists = EXPECTED[slug][row];
  if (lists.some((l) => same(l, pageSpeech(slug, row, heard)))) return { verdict: 'right', reason: 'as expected' };
  return wrong(heard.length === 0 ? `nothing was heard; expected ${shownLists(lists)}` : `expected ${shownLists(lists)}`);
}

/**
 * The page's readings so far at `row` of `slug` (`seen`, name -> value, in
 * the order of OBSERVED), judged: wrong at the first reading that is not
 * the one STATE gives, or that STATE does not give at all; otherwise null.
 * A wrong reading stays wrong whatever is read after it.
 */
export function judgeState(slug, row, seen) {
  const expected = STATE[slug]?.[row];
  for (const [name, value] of Object.entries(seen)) {
    if (!expected || !(name in expected)) return wrong(`no expected ${name} for ${slug} ${row}, read ${JSON.stringify(value)}`);
    if (value !== expected[name]) return wrong(`${name}: ${JSON.stringify(value)}, expected ${JSON.stringify(expected[name])}`);
  }
  return null;
}

/**
 * A row's verdict from its speech's judgement and its readings so far:
 * wrong if the speech is wrong, then wrong if a reading is wrong, and
 * otherwise the speech's verdict. When the readings are not all done
 * (`done` false), a verdict that is not wrong is held as incomplete: right
 * speech then a failure may be rescued by a retry.
 */
export function rowVerdict(slug, row, judged, seen, done) {
  if (judged.verdict === 'wrong') return judged;
  const state = judgeState(slug, row, seen);
  if (state) return state;
  if (done || judged.verdict === 'incomplete-notification') return judged;
  return { verdict: 'incomplete', reason: `the row did not end: speech ${judged.verdict}, ${Object.keys(seen).length} of ${OBSERVED.length} readings done` };
}

/** The readings for a record: `status; menu: n; list: n; slider: n; focus: x`. */
export const stateText = (seen) => Object.entries(seen).map(([k, v]) => (k === 'status' ? v : `${k}: ${v}`)).join('; ');

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * Runs `action`, then reads VoiceOver's last phrase with `readPhrase()` and
 * awaits `wait()` in turn until `ms` have passed, and returns the new
 * phrases: each change from the phrase read before it (the first compared
 * with the phrase from before the action), empty phrases and a phrase
 * repeated straight after itself left out. `onPhrase(phrases)` is called on every new
 * phrase, synchronously, before the next wait or read: the spec holds the
 * row's verdict there, so that a wrong phrase is kept even if the polling
 * or a later read throws. Kept here, VoiceOver and the page passed in, so
 * that tool/test_voiceover_web_f13.py can make the polling fail.
 */
export async function capture({ readPhrase, wait, action, ms, onPhrase = () => {}, now = Date.now }) {
  const before = tidy(await readPhrase());
  await action();
  const out = [];
  let last = before;
  const end = now() + ms;
  while (now() < end) {
    const phrase = tidy(await readPhrase());
    if (phrase && phrase !== last && phrase !== out[out.length - 1]) {
      out.push(phrase);
      onPhrase([...out]);
    }
    last = phrase;
    await wait();
  }
  return out;
}

const shownOf = (phrases) => phrases.join(' / ') || '(nothing new)';

/**
 * One row of a walk, as the spec runs it: `action`, then the capture
 * (capture), the row's verdict so far held under the row's name on every
 * new phrase (judgeSoFar), its verdict held as soon as the capture ends
 * (rowVerdict), then each of the page's readings (`observe`, name -> read
 * function, in the order of OBSERVED) read in turn and the verdict held
 * again after each, before the next read; then the record printed, which
 * forgets the held one. Returns the row's verdict. Whatever throws after a
 * wrong phrase or a wrong reading, the attempt's afterEach prints the held
 * wrong record (vo_attempts.js). VoiceOver and the page are passed in, so
 * that tool/test_voiceover_web_f13.py can make each step fail.
 */
export async function walkRow({
  browser, slug, row, log, readPhrase, wait, action, ms, observe, now = Date.now,
}) {
  const heard = await capture({
    readPhrase,
    wait,
    action,
    ms,
    now,
    onPhrase: (sofar) => log.hold(row, rowRecord(browser, slug, row, sofar, '', judgeSoFar(slug, row, sofar))),
  });
  const judged = judge(slug, row, heard);
  const seen = {};
  const hold = () => log.hold(row, rowRecord(browser, slug, row, heard, stateText(seen), rowVerdict(slug, row, judged, seen, false)));
  hold();
  for (const name of OBSERVED) {
    seen[name] = await observe[name]();
    hold();
  }
  const verdict = rowVerdict(slug, row, judged, seen, true);
  log.print(rowRecord(browser, slug, row, heard, stateText(seen), verdict), row);
  return verdict;
}

/**
 * The walk of one example: for each of its rows, `prepare(row)` (which
 * puts the page where the row starts and returns the row's action), then
 * the row (walkRow). Returns [row, verdict] pairs. Every call the walk
 * awaits is one of the functions passed in, so that
 * tool/test_voiceover_web_f13.py can fail each in turn (EveryAwaitOfTheWalkFails).
 */
export async function walkAll({ browser, slug, log, prepare, readPhrase, wait, observe, now = Date.now }) {
  const verdicts = [];
  for (const row of rowsOf(slug)) {
    const action = await prepare(row);
    const ms = row === 'opened' ? 6000 : 3000;
    verdicts.push([row, await walkRow({ browser, slug, row, log, readPhrase, wait, action, ms, observe, now })]);
  }
  return verdicts;
}

/**
 * Each reading of the page after a row (OBSERVED), for Playwright's
 * `page`. Each is one browser call, so that no reading has an answer that
 * a second call could lose (Codex, F13 round 2): the status line and DOM
 * focus are read in one `evaluate`, the list entries named Voucher, menu
 * items and buttons, in one count of one locator.
 */
export const observeOf = (page, slug) => ({
  status: () => page.evaluate((id) => {
    const found = document.querySelectorAll(`[flt-semantics-identifier="${id}"]`);
    if (found.length === 0) return '(no status)';
    if (found.length > 1) return `(${found.length} status lines)`;
    return found[0].textContent.replace(/\s+/g, ' ').trim();
  }, `f13-${slug}-status`),
  menu: () => page.locator('[role=menu]').count(),
  list: () => page.getByRole('menuitem', { name: 'Voucher', exact: true })
    .or(page.getByRole('button', { name: 'Voucher', exact: true })).count(),
  slider: () => page.getByRole('slider').count(),
  focus: () => page.evaluate((prefix) => {
    const e = document.activeElement;
    if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
    if (e.tagName === 'INPUT' && e.type === 'range') return 'slider';
    const id = e.closest('[flt-semantics-identifier]')?.getAttribute('flt-semantics-identifier');
    if (id?.startsWith(prefix)) return id.slice(prefix.length);
    return (e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 30) || e.tagName;
  }, `f13-${slug}-`),
});

/**
 * One row's record: `F13VO <browser> <slug>-<row> [verdict <status>] |
 * <heard> [<state>] (<verdict>: <reason>)`. The status is a field before
 * the separator, which tool/voiceover_web.py reads; the speech after it
 * cannot change how the row is classed.
 */
export const rowRecord = (browser, slug, row, heard, state, judged) =>
  `F13VO ${browser} ${slug}-${row} [verdict ${judged.verdict}] | ${shownOf(heard)}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;

/** The record of an attempt that stopped before it was done. */
export const abortedRecord = (browser, slug, error) =>
  `F13VO ${browser} ${slug} [aborted] | ${String(error?.message ?? error).split('\n')[0]}`;

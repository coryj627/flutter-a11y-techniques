// The walk of web_tests/vo/i15_navigation_structure_vo.spec.js and how it
// judges what VoiceOver says in each example's app: every stop of the Home
// screen; Orders given DOM focus, which VoiceOver's cursor follows; Orders
// opened with VoiceOver's own activation; and the stop after it. Kept
// apart from the spec, with no VoiceOver and no browser: every call the walk
// awaits is passed in, so that tool/test_voiceover_web_i15.py can run it on
// made-up phrases and make each call fail in turn.
//
// EXPECTED is written before the first recording, from phrases VoiceOver
// said of the same roles in committed recordings (V06's tabs, S06's heading
// and button). The rows with no such recording are marked "not heard yet".
// The first recording decides them; until then nothing here is evidence.
//
// VoiceOver's last phrase is polled, so a phrase said twice running, with no
// other or empty phrase read between, is read once. No row can hide behind
// that: a row's required phrase is never the one of the row before it (a
// test holds this), so a cursor that did not move is a row with its phrase
// missing. `opened` in bad-no-current requires nothing, and permits "Orders
// button" said again, since neither says that Orders is the current one.
// There nothing new is right only if the last phrase before the action was
// VoiceOver's hint or empty, so that a phrase said again would have been
// read as new; otherwise the row is incomplete. `focused`, the row before
// it, listens long enough for the hint.
//
// A row in which only a hint or a notification was heard is incomplete: the
// reader missed the stop's own speech. A row that heard nothing is wrong.
//
// VoiceOver's commands are sent with `{ capture: false }` (commandOf): without
// it Guidepup returns only when it has read the item's text and one phrase,
// and what was said and replaced in that time would be lost. The reading
// starts with the action and not after it (capture).
//
// What VoiceOver says after a row's capture has ended belongs to that row:
// it is read before the next row's action, and once after the last row. It
// can make its row worse and never supplies what the row missed. So a row
// is printed only then.

export const ALL = ['good-navigation-bar', 'bad-order-changes', 'bad-no-current', 'bad-no-bypass'];

const NAMES = ['Home', 'Orders', 'Account'];

const PAGE = {
  title: 'heading level 1 Home',
  text: 'Two parcels are on their way.',
  action: 'Track parcels button',
  count: 'Activations: 0',
};

/** A NavigationBar's destination: a tab, and whether it is the selected one. */
const tab = (name, place, selected = false) => `${name}${selected ? ' selected' : ''} tab, ${place} of 3`;

const TABS = { home: tab('Home', 1, true), orders: tab('Orders', 2), account: tab('Account', 3) };

const one = (rows) => Object.fromEntries(Object.entries(rows).map(([row, phrase]) => [row, [[phrase]]]));

/**
 * slug -> row -> the lists of phrases the row may have, each the row's whole
 * speech. The rows are walked in this order. `focused` is Orders given DOM
 * focus; `opened` is Orders pressed; `after` is one move on from it, and
 * shows that the capture was live.
 */
export const EXPECTED = {
  'good-navigation-bar': {
    ...one({ ...PAGE, ...TABS }),
    focused: [[tab('Orders', 2)]], // not heard yet
    opened: [[tab('Orders', 2, true)]], // not heard yet
    after: [[tab('Account', 3)]],
  },
  'bad-order-changes': {
    ...one({ ...PAGE, ...TABS }),
    focused: [[tab('Orders', 2)]], // not heard yet
    // The defect: the place that held Orders now holds Home.
    opened: [[tab('Home', 2)]], // not heard yet
    after: [[tab('Account', 3)]],
  },
  // The defect: no destination says it is the current one, before or after
  // it is opened.
  'bad-no-current': {
    ...one({ ...PAGE, home: 'Home button', orders: 'Orders button', account: 'Account button' }),
    focused: [['Orders button']], // not heard yet
    // Not heard yet. Silent, or the button said again; `after` must be right.
    opened: [[], ['Orders button']],
    after: [['Account button']],
  },
  // The defect: the destinations before the page, whose title is plain text.
  'bad-no-bypass': {
    ...one({ ...TABS, ...PAGE, title: 'Home' }),
    focused: [[tab('Orders', 2)]], // not heard yet
    opened: [[tab('Orders', 2, true)]], // not heard yet
    after: [[tab('Account', 3)]],
  },
};

/** The rows walked for `slug`, in order. */
export const rowsOf = (slug) => Object.keys(EXPECTED[slug]);

/**
 * What starts `row`: a move, Orders given DOM focus by `focusOrders()`, or
 * VoiceOver's own activation. A command returns as soon as its key is sent.
 */
export function commandOf(row, voiceOver, focusOrders) {
  if (row === 'focused') return focusOrders;
  if (row === 'opened') return () => voiceOver.act({ capture: false });
  return () => voiceOver.next({ capture: false });
}

/**
 * What the page must show after a row: the page's text and the document's
 * title; and, once Orders is given it, the element with DOM focus, which
 * stays there when Orders is opened: in bad-order-changes that place then
 * holds Home. Orders on the page and in the title shows that the activation
 * arrived.
 */
export function stateOf(slug, row) {
  const opened = row === 'opened' || row === 'after';
  const state = { page: opened ? 'Orders' : 'Home', title: opened ? 'Orders' : 'Home' };
  if (row === 'focused') state.focus = 'Orders';
  if (row === 'opened') state.focus = slug === 'bad-order-changes' ? 'Home' : 'Orders';
  return state;
}

// From here to heardOf: copied from web_tests/vo/f13_vo_walks.js, itself a
// copy of C14's, with more forms of the hints that committed recordings
// hold: "a selectable text", ", group" after the role (S06), a place after
// it (", 3 of 5"), and "Press ... to bring up the more content menu.".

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
  /You are currently (?:on|in) (?:a|an) (?:heading level \d|(?:radio|pop up|menu|toggle|disclosure triangle|tab) button|(?:secure )?text field|search (?:field|text field)|check ?box|selectable text|combo box|list box|menu (?:item|bar)|tab group|web (?:area|content)|alert dialog|[a-z]+)(?:, \d+ of \d+)?(?:, group)?(?:, inside of (?:a |an )?(?:web content|web area|dialog|alert dialog|group|[a-z]+))?\.?/g,
  // How to act, up to the exact key command, so that speech after a
  // command with no full stop is kept (Codex, review round 5 of C09).
  /\bTo [^.,]+, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?\.?/g,
  /\bPress Control-Option-Command-Slash to bring up the more content menu\.?/g,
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


const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const isPrefix = (a, b) => a.length <= b.length && a.every((x, i) => x === b[i]);
/** Whether every phrase of `a` is in `b`, in the order of `a`. */
const isPartOf = (a, b) => {
  let i = 0;
  for (const p of b) if (i < a.length && p === a[i]) i += 1;
  return i === a.length;
};
const wrong = (reason) => ({ verdict: 'wrong', reason });
const shownLists = (lists) => lists.map((l) => JSON.stringify(l)).join(' or ');
const shownOf = (phrases) => phrases.join(' / ') || '(nothing new)';

/**
 * What is already final in the phrases of a capture at `row` of `slug`,
 * however it goes on: wrong, with its reason, or null. A phrase in which a
 * notification was read together with page speech cannot be judged, so it is
 * set aside, and it may have held some of the row's speech. The clean page
 * speech is wrong if a phrase of it is in none of the row's lists; if all of
 * it is not, in its order, a part of one of them, so that a phrase too many
 * or out of order is wrong after a notification too; or if the clean speech
 * before the first such phrase is the start of none of them. Phrases added
 * later change none of the three.
 */
function finalWrong(slug, row, phrases) {
  const lists = EXPECTED[slug]?.[row];
  if (!lists) return wrong(`no expected speech for ${slug} ${row}`);
  const mixed = (p) => mixedNotification([p]) !== null;
  const clean = heardOf(phrases.filter((p) => !mixed(p)));
  const stray = clean.find((p) => !lists.some((l) => l.includes(p)));
  if (stray !== undefined) return wrong(`"${stray}" is in none of ${shownLists(lists)}`);
  if (!lists.some((l) => isPartOf(clean, l))) return wrong(`${JSON.stringify(clean)} is no part of ${shownLists(lists)}`);
  const first = phrases.findIndex(mixed);
  const before = heardOf(first === -1 ? phrases : phrases.slice(0, first));
  if (!lists.some((l) => isPrefix(before, l))) return wrong(`expected ${shownLists(lists)}`);
  return null;
}

/**
 * The verdict on a capture that has not ended: wrong where finalWrong says
 * so, and otherwise incomplete, since missing speech is judged only when the
 * capture ends (judge).
 */
export function judgeSoFar(slug, row, phrases) {
  return finalWrong(slug, row, phrases)
    ?? { verdict: 'incomplete', reason: `the capture did not end: ${shownOf(phrases)}` };
}

const incomplete = (reason) => ({ verdict: 'incomplete', reason });

/** Whether `phrase` holds something said and none of the page's speech. */
const onlyHint = (phrase) => phrase !== '' && speech(phrase) === '';

/**
 * The verdict on what was heard at `row` of `slug`, once the capture has
 * ended; `before` is the last phrase from before the action.
 */
export function judge(slug, row, heard, before = '') {
  const final = finalWrong(slug, row, heard);
  if (final) return final;
  if (mixedNotification(heard)) {
    return { verdict: 'incomplete-notification', reason: 'a notification was read together with page speech, record again' };
  }
  const lists = EXPECTED[slug][row];
  if (lists.some((l) => same(l, heardOf(heard)))) {
    if (heardOf(heard).length > 0 || before === '' || onlyHint(before)) return { verdict: 'right', reason: 'as expected' };
    return incomplete(`nothing new was read, but "${before}" from before the action may have been said again, record again`);
  }
  if (heard.length > 0 && heard.every(onlyHint)) {
    return incomplete('only a hint or a notification was heard, record again');
  }
  return wrong(`${heardOf(heard).length === 0 ? 'nothing was heard; ' : ''}expected ${shownLists(lists)}`);
}

/** Wrong at the first of the readings `seen` that is not the one stateOf gives, or null. */
export function judgeState(slug, row, seen) {
  const expected = stateOf(slug, row);
  for (const [name, value] of Object.entries(seen)) {
    if (value !== expected[name]) return wrong(`${name}: ${JSON.stringify(value)}, expected ${JSON.stringify(expected[name])}`);
  }
  return null;
}

/**
 * A row's verdict from its speech's and its readings so far: wrong if either
 * is wrong; and while readings are missing (`done` false) nothing better
 * than incomplete.
 */
export function rowVerdict(slug, row, judged, seen, done) {
  if (judged.verdict === 'wrong') return judged;
  const state = judgeState(slug, row, seen);
  if (state) return state;
  if (done || judged.verdict === 'incomplete-notification') return judged;
  return { verdict: 'incomplete', reason: `the row did not end: speech ${judged.verdict}, ${Object.keys(seen).length} readings done` };
}

const stateText = (seen) => Object.entries(seen).map(([k, v]) => `${k}: ${v}`).join('; ');

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * Starts `action` and, beside it, reads VoiceOver's last phrase with
 * `readPhrase()` and awaits `wait()` in turn, until `ms` have passed since
 * the action ended. If the action fails, the reading stops and its error is
 * thrown, with what was heard already held by `onPhrase`. Returns the new phrases and
 * the last read: a phrase is new when it is not the one read just before it,
 * the first compared with `before`, the phrase from before the action. So
 * only unchanged reads are left out, and speech that goes on, or goes
 * quiet, and comes back to a phrase is kept. `onPhrase(phrases)` is called on
 * every new phrase, synchronously, before the next wait or read: the walk
 * holds the row's verdict there, so that a wrong phrase is kept even if the
 * polling or a later read throws.
 */
export async function capture({ before, readPhrase, wait, action, ms, onPhrase = () => {}, now = Date.now }) {
  let end = null;
  let failure = null;
  (async () => action())().then(() => { end = now() + ms; }, (error) => { failure = { error }; });
  const heard = [];
  let last = before;
  while (failure === null && (end === null || now() < end)) {
    const phrase = tidy(await readPhrase());
    if (phrase && phrase !== last) {
      heard.push(phrase);
      onPhrase([...heard]);
    }
    last = phrase;
    await wait();
  }
  if (failure !== null) throw failure.error;
  return { heard, last };
}

/**
 * The verdict on a row whose capture ended with `heard` and `judged`, after
 * which `late` was said. A capture that ended wrong, silence included, stays
 * wrong whatever comes later. Late speech can only make a row worse: wrong where the
 * two together are, and otherwise, for a right row, incomplete where a
 * notification was read together with page speech.
 */
export function lateVerdict(slug, row, heard, judged, late) {
  if (late.length === 0 || judged.verdict === 'wrong') return judged;
  const final = finalWrong(slug, row, [...heard, ...late]);
  if (final) return { ...final, reason: `said after the capture: ${final.reason}` };
  if (judged.verdict === 'right' && mixedNotification(late)) {
    return { verdict: 'incomplete-notification', reason: 'a notification was read together with page speech, record again' };
  }
  return judged;
}

/** How a phrase said after its row's capture is shown in a record. */
const LATE = '[late] ';

/**
 * One row, from `before`: the capture, which starts with `action`, the
 * verdict so far held on every new phrase; the verdict held as soon as the capture ends; then
 * each reading of the page (stateOf's names, in order), the verdict held
 * again after each, before the next. Returns `settle(phrase)`, which closes
 * the row with the phrase read after it, late speech if it is not the last
 * one of the capture: it prints the record, which forgets the held one, and
 * gives the verdict. So whatever throws after something wrong, the
 * attempt's afterEach prints it (vo_attempts.js), and a passing retry cannot
 * hide it.
 */
export async function walkRow({
  browser, slug, row, log, before, readPhrase, wait, action, ms, observe, now = Date.now,
}) {
  const { heard, last } = await capture({
    before,
    readPhrase,
    wait,
    action,
    ms,
    now,
    onPhrase: (sofar) => log.hold(row, rowRecord(browser, slug, row, sofar, '', judgeSoFar(slug, row, sofar))),
  });
  const judged = judge(slug, row, heard, before);
  const seen = {};
  const late = [];
  const recordOf = (done) => {
    const verdict = rowVerdict(slug, row, lateVerdict(slug, row, heard, judged, late), seen, done);
    return { verdict, line: rowRecord(browser, slug, row, [...heard, ...late.map((p) => LATE + p)], stateText(seen), verdict) };
  };
  const hold = (done = false) => log.hold(row, recordOf(done).line);
  hold();
  const names = Object.keys(stateOf(slug, row));
  for (const [i, name] of names.entries()) {
    seen[name] = await observe[name]();
    hold(i === names.length - 1);
  }
  return {
    settle: (phrase) => {
      if (phrase && phrase !== last) late.push(phrase);
      const { verdict, line } = recordOf(true);
      log.print(line, row);
      return verdict;
    },
  };
}

/**
 * The walk of one example: for each row, `prepare(row)`, which returns the
 * row's action; the phrase from before it, which is late speech of the row
 * before if it changed since; then the row. One more read closes the last
 * row. Returns [row, verdict] pairs.
 */
export async function walkAll({ browser, slug, log, prepare, readPhrase, wait, observe, now = Date.now }) {
  const verdicts = [];
  let open = null;
  const close = async () => {
    const phrase = tidy(await readPhrase());
    if (open) verdicts.push([open.row, open.settle(phrase)]);
    return phrase;
  };
  for (const row of rowsOf(slug)) {
    const action = await prepare(row);
    const before = await close();
    const ms = row === 'opened' || row === 'focused' ? 5000 : 3000;
    open = { row, ...await walkRow({ browser, slug, row, log, before, readPhrase, wait, action, ms, observe, now }) };
  }
  await close();
  return verdicts;
}

/** Each reading of the page, for Playwright's `page`: one browser call each. */
export const observeOf = (page) => ({
  page: () => page.evaluate((texts) => {
    const shown = Object.keys(texts).filter((name) =>
      [...document.querySelectorAll('flt-semantics')].some((e) => e.textContent.trim() === texts[name]));
    return shown.join(' and ') || '(none)';
  }, { Home: 'Two parcels are on their way.', Orders: 'Three orders in the last 30 days.', Account: 'Signed in as Sam Fern.' }),
  title: () => page.evaluate(() => document.title),
  focus: () => page.evaluate((names) => {
    const e = document.activeElement;
    const name = (e?.getAttribute('aria-label') ?? e?.textContent ?? '').trim();
    return names.includes(name) ? name : 'elsewhere';
  }, NAMES),
});

/**
 * One row's record: `I15VO <browser> <slug>-<row> [verdict <status>] |
 * <heard> [<state>] (<verdict>: <reason>)`. The status is a field before the
 * separator, which tool/voiceover_web.py reads.
 */
export const rowRecord = (browser, slug, row, heard, state, judged) =>
  `I15VO ${browser} ${slug}-${row} [verdict ${judged.verdict}] | ${shownOf(heard)}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;

/**
 * Why an attempt stopped, in fixed words only: no part of the error's text
 * is copied, except the method name and numbers of a Playwright timeout,
 * since an error may quote what VoiceOver said (assertCaptureIsLive and
 * waitUntilQuiet quote its last phrase, a failed AppleScript read its
 * output), and a quote cannot be cut out of free text safely: the phrase
 * may hold quotes or line breaks itself (Codex, F12 rounds 4 and 5).
 * Copied from web_tests/vo/f12_vo_walks.js.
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
  `I15VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

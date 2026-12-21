// What VoiceOver on macOS must say at each row of F15's web walks, what the
// page must show after it, and the log records the spec prints. Shared by
// f15_combobox_autocomplete_vo.spec.js and nothing else; no VoiceOver here,
// so it can be read, and tested, on its own
// (tool/test_voiceover_web_f15.py).
//
// Every row is judged by whole utterances: the new phrases VoiceOver was
// given after the row's action, its own hints taken out, must be exactly
// one of the row's expected lists. A word match would let extra speech
// pass: "London" is a suggestion, the field's value and a word of the
// status line.
//
// Wrong is final. On every new phrase the row's verdict so far
// (judgeSoFar) is held with the attempt's log before anything else is
// awaited; when the capture ends its whole verdict is held; after each
// reading of the page it is held again. So a wrong phrase or reading is
// printed, and fails the run, even when a later await throws and a retry
// then passes (Codex, F11 to F13). Speech that VoiceOver gives after a
// row's capture has ended, while the page is read or before the next
// row's action, is not taken as the next row's starting point: it is
// judged with the row it followed (lateSpeech): a row it makes wrong is
// printed wrong again, and a row it spoils (a notification read together
// with page speech) is printed incomplete-notification, so that the
// attempt is recorded again.
//
// A row whose expected list is empty must be silent: right only when
// nothing at all is heard. Every walk's first row (`field`) must hear the
// field's speech, which shows in the same walk that VoiceOver's speech is
// being read.

export const ALL = ['good-autocomplete', 'good-dropdown-menu', 'bad-no-label'];

/**
 * slug -> row -> the lists of phrases that are right, each exactly as heard
 * in a committed recording of that example and row
 * (docs/evidence/F15/voiceover-web.md), VoiceOver's hints taken out
 * (speech). A list heard only in a recording that was not committed is
 * not allowed. The rows, in order:
 *
 * - `field`: DOM focus given to the field, which VoiceOver follows.
 * - `typed`: "l" typed: three suggestions, Lisbon, London and Lyon.
 * - `narrowed`: "o" typed ("lo"): one suggestion, London.
 * - `emptied`: "x" typed ("lox"): no suggestion.
 * - `refilled`: Backspace ("lo"): London again.
 * - `moved`: Down, passed to the page.
 * - `chosen`: Enter, passed to the page: London is chosen.
 *
 * An empty list is a silent row. Every list is from the recordings of
 * 2026-12-19, each the same in all three attempts of its walk. `emptied`
 * has two: the first recording heard "lox" (VoiceOver reading the field's
 * text, kept as docs/evidence/probes/f15/voiceover-web-first.md), the
 * second nothing, in both good examples; neither says the list emptied.
 */
export const EXPECTED = {
  'good-autocomplete': {
    field: [['Destination edit text']],
    // VoiceOver read neither the letter nor "Search results found", which
    // Flutter writes to its live region (FL-663).
    typed: [[]],
    narrowed: [['lo']],
    // Nor "No results found": the field's text or nothing, as heard.
    emptied: [['lox'], []],
    // Nor "Search results found" again: only the letter deleted.
    refilled: [['x']],
    // The highlight Down moves is said by nothing (FL-662).
    moved: [[]],
    // Enter chooses London; VoiceOver says nothing but its hint.
    chosen: [[]],
  },
  'good-dropdown-menu': {
    field: [['Destination edit text']],
    typed: [[]],
    narrowed: [['lo']],
    emptied: [['lox'], []],
    refilled: [['x']],
    // Down writes London into the field, which VoiceOver reads as text.
    moved: [['London']],
    chosen: [[]],
  },
  'bad-no-label': {
    // No name: "blank".
    field: [['edit text blank']],
    typed: [[]],
  },
};

/**
 * What the page must show once a row's speech is captured, read in this
 * order (observeOf), each with one browser call: the status line, the
 * suggestions shown (their names, joined with ", ", or "(none)"), the
 * field's value, its `aria-expanded` ("(none)" where it has none, FL-665),
 * and what has DOM focus (a part of the example, 'outside' for no
 * element, or a description).
 */
export const OBSERVED = ['status', 'shown', 'value', 'expanded', 'focus'];
const at = (status, shown, value, focus) => ({ status, shown, value, expanded: '(none)', focus });
const NONE = 'Going to: not chosen';
const THREE = 'Lisbon, London, Lyon';
export const STATE = {
  'good-autocomplete': {
    field: at(NONE, '(none)', '', 'field'),
    typed: at(NONE, THREE, 'l', 'field'),
    narrowed: at(NONE, 'London', 'lo', 'field'),
    emptied: at(NONE, '(none)', 'lox', 'field'),
    refilled: at(NONE, 'London', 'lo', 'field'),
    moved: at(NONE, 'London', 'lo', 'field'),
    // Flutter keeps its focus on the field (onEditingComplete), but the
    // browser's focus leaves it (FL-664).
    chosen: at('Going to: London', '(none)', 'London', 'outside'),
  },
  'good-dropdown-menu': {
    field: at(NONE, '(none)', '', 'field'),
    typed: at(NONE, THREE, 'l', 'field'),
    narrowed: at(NONE, 'London', 'lo', 'field'),
    emptied: at(NONE, '(none)', 'lox', 'field'),
    refilled: at(NONE, 'London', 'lo', 'field'),
    // Down puts the entry it reaches in the field.
    moved: at(NONE, 'London', 'London', 'field'),
    // TextField's default for Enter takes focus away (FL-461).
    chosen: at('Going to: London', '(none)', 'London', 'outside'),
  },
  'bad-no-label': {
    field: at(NONE, '(none)', '', 'field'),
    typed: at(NONE, THREE, 'l', 'field'),
  },
};

// From here to isHint: as web_tests/vo/c14_vo_walks.js, itself a copy of
// C11's; keep them the same.

/**
 * VoiceOver's own hints, which it reads after a pause on an element: where
 * the cursor is ("You are currently on a text field, inside of web
 * content."), and how to act on it ("To click this button, press
 * Control-Option-Space."). Each is matched as a whole sentence, so that
 * only the hint is removed from a phrase and any speech before or after it
 * in the same phrase is still judged (Codex, round 4 of C09).
 */
const HINT_SENTENCES = [
  /You are currently (?:on|in) (?:a|an) (?:heading level \d|(?:radio|pop up|menu|toggle|disclosure triangle|tab) button|(?:secure )?text field|search (?:field|text field)|check ?box|combo box|list box|menu (?:item|bar)|tab group|web (?:area|content)|alert dialog|[a-z]+)(?:, inside of (?:a |an )?(?:web content|web area|dialog|alert dialog|group|[a-z]+))?\.?/g,
  /\bTo [^.,]+, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?\.?/g,
  // F15's own, not in C14's copy: the hint on a text field.
  /\bTo enter text in this field, type\./g,
];

/**
 * A macOS notification from Claude, the one app that notifies while a
 * recording runs, as VoiceOver reads it: "Claude, <title>, <text> group To
 * open the notifications menu, press Control-Option-N." Not the page's
 * speech: left out whole, but only in that shape.
 */
export const isNotification = (phrase) => /^Claude, (?:(?!To open the notifications menu|Claude, )[^])*\bgroup,? To open the notifications menu, press Control-Option-N\.?\s*$/.test(phrase);

/**
 * The first phrase in `lists` that holds a notification's hint or its
 * sender but is not a notification alone: page speech and a notification
 * read together, which cannot be told apart safely. Every judge refuses
 * such a capture, and the example is to be recorded again.
 */
export function mixedNotification(...lists) {
  return lists.flat(Infinity).find(
    (p) => typeof p === 'string' && /To open the notifications menu, press Control-Option-N|\bClaude, /.test(p) && !isNotification(p),
  ) ?? null;
}

/** The page's speech in `phrase`: hints taken out and trimmed, '' for a hint alone or a notification. */
export function speech(phrase) {
  if (isNotification(phrase)) return '';
  let out = phrase;
  for (const re of HINT_SENTENCES) out = out.replace(re, ' ');
  return out.replace(/\s+/g, ' ').trim();
}

/** The page's speech in `phrases`, hints taken out, phrases with none dropped. */
export const heardOf = (phrases) => phrases.map(speech).filter((p) => p !== '');

/** Whether `phrase` is nothing but VoiceOver's hints (or a notification). */
export const isHint = (phrase) => speech(phrase) === '';

/** The rows walked for `slug`, in order. */
export const rowsOf = (slug) => Object.keys(EXPECTED[slug]);

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const isPrefix = (a, b) => a.length <= b.length && a.every((x, i) => x === b[i]);
const wrong = (reason) => ({ verdict: 'wrong', reason });
const shownLists = (lists) => lists.map((l) => JSON.stringify(l)).join(' or ');
const shownOf = (phrases) => phrases.join(' / ') || '(nothing new)';

/**
 * What is already final in the phrases of a capture at `row` of `slug`,
 * however it goes on: wrong, with its reason, or null. A phrase with a
 * notification read together with page speech cannot be judged, so it is
 * set aside; the clean page speech is wrong if a phrase of it is in none
 * of the row's lists, or if the clean page speech before the first such
 * phrase is the start of none of them. Either stays true as phrases are
 * added, so a wrong verdict never turns into anything else.
 */
function finalWrong(slug, row, phrases) {
  const lists = EXPECTED[slug]?.[row];
  if (!lists) return wrong(`no expected speech for ${slug} ${row}`);
  const firstMixed = phrases.findIndex((p) => mixedNotification([p]) !== null);
  const clean = heardOf(phrases.filter((p) => mixedNotification([p]) === null));
  const stray = clean.find((p) => !lists.some((l) => l.includes(p)));
  if (stray !== undefined) return wrong(`"${stray}" is in none of ${shownLists(lists)}`);
  const before = heardOf(firstMixed === -1 ? phrases : phrases.slice(0, firstMixed));
  if (!lists.some((l) => isPrefix(before, l))) return wrong(`expected ${shownLists(lists)}`);
  return null;
}

/**
 * The verdict on a capture at `row` of `slug` that has not ended: wrong
 * where finalWrong says so, and otherwise incomplete, since speech still
 * missing is judged only when the capture ends (judge).
 */
export function judgeSoFar(slug, row, phrases) {
  return finalWrong(slug, row, phrases)
    ?? { verdict: 'incomplete', reason: `the capture did not end: ${shownOf(phrases)}` };
}

/**
 * The judgement of what was heard at `row` of `slug`, once the capture has
 * ended: wrong where finalWrong says so; incomplete-notification where a
 * notification was read together with page speech; right when the page's
 * speech is exactly one of the expected lists (for a silent row, nothing
 * at all); wrong otherwise (speech missing, or nothing heard).
 */
export function judge(slug, row, heard) {
  const final = finalWrong(slug, row, heard);
  if (final) return final;
  const mixed = mixedNotification(heard);
  if (mixed) return { verdict: 'incomplete-notification', reason: `a notification was read together with page speech, record again: "${mixed}"` };
  const lists = EXPECTED[slug][row];
  if (lists.some((l) => same(l, heardOf(heard)))) return { verdict: 'right', reason: heard.length ? 'as expected' : 'silent, as expected' };
  return wrong(heardOf(heard).length === 0 ? `nothing was heard; expected ${shownLists(lists)}` : `expected ${shownLists(lists)}`);
}

/**
 * The page's readings so far at `row` of `slug` (`seen`, name -> value, in
 * the order of OBSERVED), judged: wrong at the first reading that is not
 * the one STATE gives, or that STATE does not give; otherwise null.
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
 * otherwise the speech's verdict. Until the readings are all done (`done`),
 * a verdict that is not wrong is held as incomplete.
 */
export function rowVerdict(slug, row, judged, seen, done) {
  if (judged.verdict === 'wrong') return judged;
  const state = judgeState(slug, row, seen);
  if (state) return state;
  if (done || judged.verdict === 'incomplete-notification') return judged;
  return { verdict: 'incomplete', reason: `the row did not end: speech ${judged.verdict}, ${Object.keys(seen).length} of ${OBSERVED.length} readings done` };
}

/** The readings for a record: `status; shown: x; value: x; expanded: x; focus: x`. */
export const stateText = (seen) => Object.entries(seen).map(([k, v]) => (k === 'status' ? v : `${k}: ${v}`)).join('; ');

export const tidy = (phrase) => String(phrase ?? '').replace(/\s+/g, ' ').trim();

/**
 * Runs `action`, then reads VoiceOver's last phrase with `readPhrase()` and
 * awaits `wait()` in turn until `ms` have passed. Returns the new phrases
 * and the last phrase read: a phrase is new when it differs from the one
 * read before it, the first compared with `before`, the phrase VoiceOver
 * had last said before the action. Only that leading, unchanged phrase is
 * left out: a later return to it, after other speech, is new. Empty reads
 * are left out. `onPhrase(phrases)` is called on every new phrase,
 * synchronously, before the next wait or read.
 */
export async function capture({ before, readPhrase, wait, action, ms, onPhrase = () => {}, now = Date.now }) {
  await action();
  const out = [];
  let last = tidy(before);
  const end = now() + ms;
  while (now() < end) {
    const phrase = tidy(await readPhrase());
    if (phrase && phrase !== last) {
      out.push(phrase);
      onPhrase([...out]);
    }
    if (phrase) last = phrase;
    await wait();
  }
  return { heard: out, last };
}

/**
 * One row of a walk: `action`, the capture from `before`, the row's
 * verdict so far held under the row's name on every new phrase, its
 * verdict held as soon as the capture ends, then each reading of the page
 * (`observe`, name -> read function, in the order of OBSERVED) read in
 * turn with the verdict held again after each, before the next read; then
 * the record printed. Returns { verdict, heard, seen, last }.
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
  return { verdict, heard, seen, last };
}

/**
 * Speech that came after a row's capture ended: `phrase`, read before the
 * next row's action (or after the last row), when it differs from the last
 * phrase of the row's capture. It is judged with that row (`done`, as
 * walkRow returned it), and the row printed again, at once, before the
 * walk's next await, when that makes its verdict worse: wrong if the row's
 * speech with it is wrong; incomplete-notification if it is a notification
 * read together with page speech, which cannot be judged, so that the
 * attempt is recorded again (Codex, F15 round 1). A row already wrong
 * stays as it is, and a row already spoiled is printed again only if the
 * late speech makes it wrong. A hint alone changes nothing. Returns the
 * row's verdict.
 */
export function lateSpeech({ browser, slug, row, done, phrase, log }) {
  const p = tidy(phrase);
  if (!p || p === done.last) return done.verdict;
  // A hint alone changes nothing, but only once it is known not to hold a
  // notification's words: isHint strips the notification hint's sentence
  // too, so it is asked second (Codex, F15 round 2).
  if (mixedNotification([p]) === null && isHint(p)) return done.verdict;
  if (done.verdict.verdict === 'wrong') return done.verdict;
  const heard = [...done.heard, p];
  const judged = judge(slug, row, heard);
  let verdict;
  if (judged.verdict === 'wrong') {
    verdict = { verdict: 'wrong', reason: `heard after the capture ended: ${judged.reason}` };
  } else if (judged.verdict === 'incomplete-notification' && done.verdict.verdict !== 'incomplete-notification') {
    verdict = { verdict: 'incomplete-notification', reason: `heard after the capture ended: ${judged.reason}` };
  } else {
    return done.verdict;
  }
  log.print(rowRecord(browser, slug, row, heard, stateText(done.seen), verdict));
  return verdict;
}

/** How long each row's capture lasts, in ms. */
export const CAPTURE_MS = 4000;

/**
 * The walk of one example: `start()` (which puts the page and VoiceOver
 * where the walk starts), then for each row its action (`act(row)`, which
 * does nothing until it is called) and walkRow, the starting point of each
 * capture read just before its action and any speech since the row before
 * judged with that row (lateSpeech); after the last row one more read,
 * judged the same way. Returns [row, verdict] pairs. Every call the walk
 * awaits is one of the functions passed in, so that
 * tool/test_voiceover_web_f15.py can fail each in turn.
 */
export async function walkAll({ browser, slug, log, start, act, readPhrase, wait, observe, now = Date.now }) {
  const verdicts = [];
  await start();
  let previous = null;
  const judgeLate = async () => {
    const phrase = await readPhrase();
    if (previous) {
      const [row, done] = previous;
      done.verdict = lateSpeech({ browser, slug, row, done, phrase, log });
      verdicts[verdicts.length - 1][1] = done.verdict;
    }
    return phrase;
  };
  for (const row of rowsOf(slug)) {
    const before = await judgeLate();
    const done = await walkRow({
      browser, slug, row, log, before, readPhrase, wait, action: act(row), ms: CAPTURE_MS, observe, now,
    });
    verdicts.push([row, done.verdict]);
    previous = [row, done];
  }
  await judgeLate();
  return verdicts;
}

/**
 * Each reading of the page after a row (OBSERVED), for Playwright's
 * `page`. Each is one browser call (one `evaluate`), so that no reading
 * has an answer that a second call could lose (Codex, F13 round 2).
 */
export const observeOf = (page, slug) => ({
  status: () => page.evaluate((id) => {
    const found = document.querySelectorAll(`[flt-semantics-identifier="${id}"]`);
    if (found.length === 0) return '(no status)';
    if (found.length > 1) return `(${found.length} status lines)`;
    return found[0].textContent.replace(/\s+/g, ' ').trim();
  }, `f15-${slug}-status`),
  shown: () => page.evaluate((places) => {
    const names = [...document.querySelectorAll('flt-semantics')]
      .filter((e) => places.includes(e.textContent.trim()) && !e.querySelector('flt-semantics'))
      .map((e) => e.textContent.trim());
    return names.length ? names.join(', ') : '(none)';
  }, ['Lisbon', 'London', 'Lyon', 'Madrid', 'Paris', 'Prague', 'Rome', 'Vienna']),
  value: () => page.evaluate((id) => {
    const found = document.querySelectorAll(`[flt-semantics-identifier="${id}"] input`);
    if (found.length !== 1) return `(${found.length} fields)`;
    return found[0].value;
  }, `f15-${slug}-field`),
  expanded: () => page.evaluate((id) => {
    const found = document.querySelectorAll(`[flt-semantics-identifier="${id}"] input`);
    if (found.length !== 1) return `(${found.length} fields)`;
    return found[0].getAttribute('aria-expanded') ?? '(none)';
  }, `f15-${slug}-field`),
  focus: () => page.evaluate((prefix) => {
    const e = document.activeElement;
    if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
    const id = e.closest('[flt-semantics-identifier]')?.getAttribute('flt-semantics-identifier');
    if (id?.startsWith(prefix)) return id.slice(prefix.length);
    return `${e.tagName.toLowerCase()} ${e.getAttribute('role') ?? ''}`.trim();
  }, `f15-${slug}-`),
});

/**
 * One row's record: `F15VO <browser> <slug>-<row> [verdict <status>] |
 * <heard> [<state>] (<verdict>: <reason>)`. The status is a field before
 * the separator, which tool/voiceover_web.py reads; the speech after it
 * cannot change how the row is classed. A notification read with page
 * speech is classed incomplete-notification.
 */
export const rowRecord = (browser, slug, row, heard, state, judged) =>
  `F15VO ${browser} ${slug}-${row} [verdict ${judged.verdict}] | ${shownOf(heard)}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;

/**
 * Why an attempt stopped, in fixed words only: no part of the error's text
 * is copied, except the method name and numbers of a Playwright timeout,
 * since an error may quote what VoiceOver said. As F12's.
 */
const ABORTS = [
  [/^VoiceOver capture is not live\b/, () => 'VoiceOver capture is not live (speech not recorded)'],
  [/^VoiceOver did not go quiet\b/, () => 'VoiceOver did not go quiet (speech not recorded)'],
  [/^AppleScript failed\b/, () => 'AppleScript failed (its output not recorded)'],
  [/^(\w+(?:\.\w+)*): Timeout (\d+)ms exceeded\b/, (m) => `${m[1]}: Timeout ${m[2]}ms exceeded`],
  [/^Test timeout of (\d+)ms exceeded\b/, (m) => `Test timeout of ${m[1]}ms exceeded`],
  [/^the test (failed|timedOut|interrupted|passed)$/, (m) => `the test ${m[1]}`],
  [/^a row was not right$/, () => 'a row was not right (each row is printed with its verdict)'],
];

/** Why an attempt stopped, from its error message, as ABORTS words it. */
export function abortReason(error) {
  const message = String(error?.message ?? error).replace(/\u001b\[[0-9;]*m/g, '');
  for (const [pattern, words] of ABORTS) {
    const m = message.match(pattern);
    if (m) return words(m);
  }
  return 'stopped on an error not recorded here (it may quote speech; see the run log)';
}

/** The record of an attempt that stopped, with why in fixed words (abortReason). */
export const abortedRecord = (browser, slug, error) =>
  `F15VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

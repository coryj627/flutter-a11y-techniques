// What VoiceOver on macOS must say at each row of F14's web walks, and the
// log records the spec prints. Shared by f14_multi_selection_list_vo.spec.js
// and nothing else; no VoiceOver here, so it can be read on its own.
//
// Every row is judged by whole utterances: the new phrases VoiceOver was
// given after the row's action, in order, must be exactly one of the row's
// expected lists. A word match would let extra speech pass: "Olives" is
// both an item and a word of the status line.
//
// Wrong is final. The walk holds each row's verdict so far (judgeSoFar) on
// every new phrase, before anything else is awaited, and the row's whole
// verdict as soon as its capture ends, so that a wrong phrase is printed,
// and fails the run, even when a later read of the page or a later row
// throws and a retry then passes (Codex, F11 to F13).
// tool/test_voiceover_web_f14.py tests that through tool/voiceover_web.py.
//
// The page is judged with the speech: after each row, the status line,
// the state of the three items and what has DOM focus are read, one
// browser call each, each compared with what the row must leave (STATE),
// and a wrong reading is held before the next read. A row is right only
// when its speech and every reading are right.
//
// Every capture is judged. A row whose measured speech is silence (an
// item chosen with no state to announce) is right only once the next row's
// speech, the expected page speech, shows the capture was live: until
// then it is held as incomplete, and if the next row is not right it is
// printed incomplete (the next row's own verdict fails the run).

export const ALL = ['good-checkbox-list', 'bad-selected-tiles', 'bad-check-mark-only'];

/** The items, in order, and the one chosen at the start. */
export const TOPPINGS = ['Cheese', 'Olives', 'Peppers'];

/**
 * The rows of every walk, in order. DOM focus is put on the app bar's Back
 * before `first`.
 *
 * - `first`: Tab, passed to the page: DOM focus to Cheese, the first item,
 *   and VoiceOver's cursor with it, into the list.
 * - `next`: Tab: to Olives.
 * - `toggled`: Space: Olives is chosen.
 * - `back`: Shift+Tab, by the page's keyboard (through VoiceOver its
 *   Shift was lost in the first recording): to Cheese.
 * - `again`: Tab: to Olives, read with its new state.
 */
export const ROWS = ['first', 'next', 'toggled', 'back', 'again'];

/**
 * slug -> row -> the lists of phrases that are right, each list exactly as
 * heard in a committed recording of that example and row
 * (docs/evidence/F14/voiceover-web.md, or for the first recording
 * docs/evidence/probes/f14/), VoiceOver's hints taken out (speech). An
 * empty list is silence, right only with the next row's speech (see the
 * top of this file). A form heard only in a recording that was not
 * committed is not allowed.
 */
export const EXPECTED = {
  // A list of checkboxes: on entering, the item, then the list's name and
  // its number of items; nothing says that several can be chosen (FL-650).
  'good-checkbox-list': {
    first: [['Cheese checked checkbox list Toppings, choose any 3 items']],
    next: [['Olives unchecked checkbox']],
    toggled: [['checked Olives checkbox']],
    back: [['Cheese checked checkbox']],
    again: [['Olives checked checkbox']],
  },
  // ListTile's selected is aria-current: a chosen item is a "current item"
  // (FL-201); an unchosen one has "Not selected" in its name, from the value.
  // After Space only the name is said.
  'bad-selected-tiles': {
    first: [['Cheese current item button list Toppings, choose any 3 items']],
    next: [['Olives Not selected button']],
    toggled: [['Olives']],
    back: [['Cheese current item button']],
    again: [['Olives current item button']],
  },
  // Buttons that say nothing of the choice; after Space nothing at all.
  'bad-check-mark-only': {
    first: [['Cheese button list Toppings, choose any 3 items']],
    next: [['Olives button']],
    toggled: [[]],
    back: [['Cheese button']],
    again: [['Olives button']],
  },
};

/**
 * What the page must show once a row's speech is captured, in the order
 * read (OBSERVED): the status line, the items' state (itemsOf), and what
 * has DOM focus (a part of the example, or 'outside' for no element).
 */
export const OBSERVED = ['status', 'items', 'focus'];

/**
 * The items' state as the page reads it (observeOf's `items`): for each
 * item its part, its role, and its aria-checked and aria-current where it
 * has them, in order, joined with "; ".
 */
export const itemsOf = (slug, chosen) =>
  TOPPINGS.map((name) => {
    const on = chosen.includes(name);
    const part = name.toLowerCase();
    if (slug === 'good-checkbox-list') return `${part} checkbox checked=${on}`;
    // ListTile's selected, written as aria-current (FL-201); with no
    // selected, false for every item.
    if (slug === 'bad-selected-tiles') return `${part} button current=${on}`;
    return `${part} button current=false`;
  }).join('; ');

const page = (slug, chosen, focus) => ({
  status: `Chosen: ${chosen.length ? chosen.join(', ') : 'none'}`,
  items: itemsOf(slug, chosen),
  focus,
});

export const STATE = Object.fromEntries(ALL.map((slug) => [slug, {
  first: page(slug, ['Cheese'], 'cheese'),
  next: page(slug, ['Cheese'], 'olives'),
  toggled: page(slug, ['Cheese', 'Olives'], 'olives'),
  back: page(slug, ['Cheese', 'Olives'], 'cheese'),
  again: page(slug, ['Cheese', 'Olives'], 'olives'),
}]));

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

/** Whether `phrase` is nothing but VoiceOver's hints (or a notification). */
export const isHint = (phrase) => speech(phrase) === '';

/** The page's speech in `phrases` at `row` of `slug`. No other hint is taken out on any row. */
export const pageSpeech = (slug, row, phrases) => heardOf(phrases);

/** The rows walked for `slug`, in order. */
export const rowsOf = (slug) => (EXPECTED[slug] ? ROWS : []);

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const wrong = (reason) => ({ verdict: 'wrong', reason });
const shownLists = (lists) => (lists.length ? lists.map((l) => JSON.stringify(l)).join(' or ') : '(no form recorded yet)');

/** Whether silence is one of the right forms of `row` of `slug`. */
export const silenceAllowed = (slug, row) => (EXPECTED[slug]?.[row] ?? []).some((l) => l.length === 0);

/**
 * Whether the clean page speech of a capture, split at each phrase that
 * holds a notification read together with page speech (`segments`, in
 * order), can still be part of `form`: the first segment at the form's
 * start, each segment a contiguous run of the form, in order, each after
 * the one before; a notification phrase may hide any number of the form's
 * phrases, none included. Adding phrases only lengthens the last segment or
 * adds segments, so once no form fits, none ever will (Codex, F14 round 1).
 */
export function fits(form, segments) {
  const at = (start, seg) => seg.every((p, k) => form[start + k] === p);
  const place = (i, from) => {
    if (i === segments.length) return true;
    const seg = segments[i];
    if (i === 0) return at(0, seg) && place(1, seg.length);
    for (let start = from; start + seg.length <= form.length; start++) {
      if (at(start, seg) && place(i + 1, start + seg.length)) return true;
    }
    return false;
  };
  return place(0, 0);
}

/**
 * What is already final in the phrases of a capture at `row` of `slug`,
 * however it goes on: wrong, with its reason, or null. A phrase with a
 * notification read together with page speech (mixedNotification) cannot
 * be judged, so it splits the clean page speech into segments, every one of
 * them still judged: the capture is wrong when a clean phrase is in none of
 * the row's lists, or when the segments, in order and with every repeat,
 * fit none of them (fits). A notification never weakens a wrong verdict
 * and never hides the clean speech on either side of it; and either test,
 * once failed, stays failed as phrases are added, so a wrong verdict never
 * turns into anything else.
 */
function finalWrong(slug, row, phrases) {
  const lists = EXPECTED[slug]?.[row];
  if (!lists) return wrong(`no expected speech for ${slug} ${row}`);
  const segments = [[]];
  for (const p of phrases) {
    if (mixedNotification([p]) !== null) segments.push([]);
    else segments[segments.length - 1].push(...pageSpeech(slug, row, [p]));
  }
  const stray = segments.flat().find((p) => !lists.some((l) => l.includes(p)));
  if (stray !== undefined) return wrong(`"${stray}" is in none of ${shownLists(lists)}`);
  if (!lists.some((l) => fits(l, segments))) {
    const shown = segments.map((seg) => JSON.stringify(seg)).join(' then, after a notification, ');
    return wrong(`${shown} fits none of ${shownLists(lists)}`);
  }
  return null;
}

/**
 * The verdict on a capture at `row` of `slug` that has not ended, for the
 * record the walk holds on every new phrase: wrong where finalWrong says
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
 * silent where no page speech was heard and silence is a right form (to be
 * made right or incomplete by the next row, walkAll); right when the page's
 * speech is exactly one of the expected lists; wrong otherwise (speech
 * missing, or nothing heard).
 */
export function judge(slug, row, heard) {
  const final = finalWrong(slug, row, heard);
  if (final) return final;
  const mixed = mixedNotification(heard);
  if (mixed) return { verdict: 'incomplete-notification', reason: `a notification was read together with page speech, record again: "${mixed}"` };
  const lists = EXPECTED[slug][row];
  const said = pageSpeech(slug, row, heard);
  if (said.length === 0 && silenceAllowed(slug, row)) {
    return { verdict: 'silent', reason: 'no page speech, as recorded; right only once the next row is heard' };
  }
  if (lists.some((l) => same(l, said))) return { verdict: 'right', reason: 'as expected' };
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
 * wrong if the speech is wrong, then wrong if a reading is wrong. When the
 * readings are not all done (`done` false), a verdict that is not wrong is
 * incomplete. Silence, every reading done and right, is still incomplete:
 * walkAll makes it right once the next row is right. Otherwise the speech's
 * verdict.
 */
export function rowVerdict(slug, row, judged, seen, done) {
  if (judged.verdict === 'wrong') return judged;
  const state = judgeState(slug, row, seen);
  if (state) return state;
  if (judged.verdict === 'incomplete-notification') return judged;
  if (!done) {
    return { verdict: 'incomplete', reason: `the row did not end: speech ${judged.verdict}, ${Object.keys(seen).length} of ${OBSERVED.length} readings done` };
  }
  if (judged.verdict === 'silent') return { verdict: 'incomplete', reason: 'silent, as recorded; waits on the next row' };
  return judged;
}

/** The readings for a record: `<status>; items: <items>; focus: <focus>`. */
export const stateText = (seen) => Object.entries(seen).map(([k, v]) => (k === 'status' ? v : `${k}: ${v}`)).join('; ');

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * Runs `action`, then reads VoiceOver's last phrase with `readPhrase()` and
 * awaits `wait()` in turn until `ms` have passed, and returns the new
 * phrases. Only the leading phrase unchanged from before the action is left
 * out: once VoiceOver has said anything else, a return to that phrase is
 * kept, as are a phrase said again after another. Empty reads and a phrase
 * read again with nothing between are not new phrases. `onPhrase(phrases)`
 * is called on every new phrase, synchronously, before the next wait or
 * read, so that the row's verdict is held even if the polling or a later
 * read throws.
 */
export async function capture({ readPhrase, wait, action, ms, onPhrase = () => {}, now = Date.now }) {
  const before = tidy(await readPhrase());
  await action();
  const out = [];
  let last = before;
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
  return out;
}

const shownOf = (phrases) => phrases.join(' / ') || '(nothing new)';

/**
 * One row of a walk: `action`, then the capture, the row's verdict so far
 * held under the row's name on every new phrase (judgeSoFar), its verdict
 * held as soon as the capture ends (rowVerdict), then each of the page's
 * readings (`observe`, name -> read function, in the order of OBSERVED)
 * read in turn and the verdict held again after each, before the next
 * read. A row that is not silent is then printed, which forgets the held
 * record; a silent one stays held for walkAll. Returns { verdict, silent,
 * record }, `record(verdict)` making the row's record with another verdict.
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
  const record = (verdict) => rowRecord(browser, slug, row, heard, stateText(seen), verdict);
  log.hold(row, record(rowVerdict(slug, row, judged, seen, false)));
  for (const name of OBSERVED) {
    seen[name] = await observe[name]();
    log.hold(row, record(rowVerdict(slug, row, judged, seen, false)));
  }
  const verdict = rowVerdict(slug, row, judged, seen, true);
  const silent = judged.verdict === 'silent' && verdict.verdict === 'incomplete';
  if (silent) log.hold(row, record(verdict));
  else log.print(record(verdict), row);
  return { verdict, silent, record };
}

/**
 * The walk of one example: for each of its rows, `prepare(row)` (which
 * puts the page where the row starts and returns the row's action), then
 * the row (walkRow). A silent row is printed after the next row: right if
 * that row is right, and otherwise incomplete. Returns [row, verdict]
 * pairs. Every call the walk awaits is one of the functions passed in, so
 * that tool/test_voiceover_web_f14.py can fail each in turn
 * (EveryAwaitOfTheWalkFails).
 */
export async function walkAll({ browser, slug, log, prepare, readPhrase, wait, observe, now = Date.now }) {
  const verdicts = [];
  let pending = null;
  for (const row of rowsOf(slug)) {
    const action = await prepare(row);
    const got = await walkRow({ browser, slug, row, log, readPhrase, wait, action, ms: 3000, observe, now });
    if (pending) {
      const live = got.verdict.verdict === 'right';
      const settled = live
        ? { verdict: 'right', reason: `silent, as recorded, and the capture was live: ${row} was heard right` }
        : { verdict: 'incomplete', reason: `silent, and ${row} after it was not right, so the capture is not shown to be live` };
      log.print(pending.record(settled), pending.row);
      verdicts[pending.index][1] = settled;
      pending = null;
    }
    verdicts.push([row, got.verdict]);
    if (got.silent) {
      pending = { row, index: verdicts.length - 1, record: got.record };
    }
  }
  // A silent last row: nothing after it shows the capture was live.
  if (pending) log.print(pending.record(verdicts[pending.index][1]), pending.row);
  return verdicts;
}

/**
 * Each reading of the page after a row (OBSERVED), for Playwright's
 * `page`. Each is one browser call, so that no reading has an answer that
 * a second call could lose.
 */
export const observeOf = (page, slug) => ({
  status: () => page.evaluate((id) => {
    const found = document.querySelectorAll(`[flt-semantics-identifier="${id}"]`);
    if (found.length === 0) return '(no status)';
    if (found.length > 1) return `(${found.length} status lines)`;
    return found[0].textContent.replace(/\s+/g, ' ').trim();
  }, `f14-${slug}-status`),
  items: () => page.evaluate(({ prefix, parts }) => parts.map((part) => {
    const found = document.querySelectorAll(`[flt-semantics-identifier="${prefix}${part}"]`);
    if (found.length !== 1) return `${part} (${found.length} found)`;
    const e = found[0];
    const out = [part, e.getAttribute('role') ?? '(no role)'];
    for (const [attr, word] of [['aria-checked', 'checked'], ['aria-selected', 'selected'], ['aria-current', 'current'], ['aria-pressed', 'pressed']]) {
      if (e.hasAttribute(attr)) out.push(`${word}=${e.getAttribute(attr)}`);
    }
    return out.join(' ');
  }).join('; '), { prefix: `f14-${slug}-`, parts: TOPPINGS.map((t) => t.toLowerCase()) }),
  focus: () => page.evaluate((prefix) => {
    const e = document.activeElement;
    if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
    const id = e.closest('[flt-semantics-identifier]')?.getAttribute('flt-semantics-identifier');
    if (id?.startsWith(prefix)) return id.slice(prefix.length);
    // Fixed words only: no page text is copied into a record.
    return e.getAttribute('aria-label') === 'Back' ? 'back' : `another element (${e.tagName.toLowerCase()})`;
  }, `f14-${slug}-`),
});

/**
 * One row's record: `F14VO <browser> <slug>-<row> [verdict <status>] |
 * <heard> [<state>] (<verdict>: <reason>)`. The status is a field before
 * the separator, which tool/voiceover_web.py reads; the speech after it
 * cannot change how the row is classed.
 */
export const rowRecord = (browser, slug, row, heard, state, judged) =>
  `F14VO ${browser} ${slug}-${row} [verdict ${judged.verdict}] | ${shownOf(heard)}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;

/**
 * Why an attempt stopped, in fixed words only: no part of the error's text
 * is copied, except the method name and numbers of a Playwright timeout,
 * since an error may quote what VoiceOver said (waitUntilQuiet quotes its
 * last phrase, a failed AppleScript read its output), and a quote cannot
 * be cut out of free text safely. As F12's.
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
  `F14VO ${browser} ${slug} [aborted] | ${abortReason(error)}`;

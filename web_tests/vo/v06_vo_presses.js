// How web_tests/vo/v06_reflow_adaptive_layout_vo.spec.js presses the two
// buttons of good-scrolling-table with VoiceOver's own activation
// (VO-Space), and judges what the page and VoiceOver then did. The walk
// (v06_vo_walks.js) only passes over the buttons: one whose accessibility
// action does nothing reads the same there (Codex, 2026-12-25). Kept apart
// from the spec, with no VoiceOver and no browser, every awaited call passed
// in, so that tool/test_voiceover_web_v06.py runs this code on made-up
// pages, and web_tests/v06_reflow_adaptive_layout.spec.js runs it on the real
// page in headless Chromium.
//
// One try is a fresh load (VoiceOver's cursor moving over the table's cells
// scrolls the table, so the walk leaves it at its right end), then two rows:
//
//   right   DOM focus put on "Scroll right", which VoiceOver's cursor follows
//           (F12's way); then VO-Space;
//   left    VoiceOver's own move back, onto "Scroll left"; then VO-Space.
//           Made only when the row before it is right.
//
// Each row keeps what VoiceOver said on arriving at the button and after the
// press, where the table was before and after, how long after the press the
// page was read, and every click the page got between the two, by the control
// it landed on. The clicks tell a press that
// was lost (none came: incomplete) from a button that does nothing (the
// click came, the table did not move: wrong).
//
// VoiceOver's last phrase is read every 50 ms from the moment a command
// starts, not from its end, and the last phrase of one capture is the
// baseline of the next, so what is said between two captures is judged in
// the second. A capture ends once VoiceOver has finished (`hearOut`, the wait
// of speech_end.js) as well, so that what it says late of one button is in
// that button's row and not in the next. A command, a read, or a reading of the
// page that fails ends the row, and is recorded in it in fixed words: whatever
// was wrong before it stays wrong, a table that had its five seconds to move
// and did not included, and a wrong row is never tried again.

import { isNotification, parted, withheld } from './v06_vo_notifications.js';
import { Stopped } from './v06_vo_session.js';

/** The example these rows are made on, and the prefix of its identifiers. */
export const PRESS_EXAMPLE = 'good-scrolling-table';
const ID_PREFIX = `v06-${PRESS_EXAMPLE}-`;

/** The rows of a try, in order, each with its button: its identifier's last part and its name. */
export const PRESSES = [
  { side: 'right', button: 'scroll-right', name: 'Scroll right' },
  { side: 'left', button: 'scroll-left', name: 'Scroll left' },
];

/** The page's controls, as VoiceOver names them, looked for in a phrase that holds a notification (`parted`). */
const CONTROLS = ['Back button', ...PRESSES.map(({ name }) => `${name} button`)];

/** The tries of one recording: only an incomplete one is followed by another. */
export const PRESS_TRIES = 3;

/** How long after a press, in ms, the table has had its time to move: the least a press's capture listens. */
const TIME_TO_MOVE = 5000;

/** A `DataTable`'s default horizontalMargin, outside its first and last headers. */
const MARGIN = 24;

/** Two positions, in CSS pixels, are the same to half a pixel. */
const SAME = 0.5;

// --- The page -------------------------------------------------------------

/**
 * Reads the page, in one browser call (`page.evaluate(readTable, { arm })`):
 * the part of the table in view, `from` and `to` in CSS pixels from its left
 * edge, and its `width`, or `table` null when it is not on the page; and
 * `clicks`, the control each click since the last `arm` landed on, or null
 * when nothing listened (the page was loaded again). `arm` starts the list
 * anew. The table is measured as the tree spec's tableView measures it. A
 * press by VoiceOver reaches the page as a click, which is also what
 * Flutter's web engine acts on.
 */
export function readTable({ arm, margin, prefix }) {
  if (arm) {
    if (!window.v06Clicks) {
      window.addEventListener('click', (event) => {
        const at = event.target;
        const own = at.closest?.('[flt-semantics-identifier]');
        const id = own?.getAttribute('flt-semantics-identifier') ?? '';
        const control = at.closest?.('[role]');
        const words = (e) => (e?.getAttribute('aria-label') ?? e?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
        window.v06Clicks.push(id.startsWith(prefix) ? id.slice(prefix.length)
          : `other: ${control?.getAttribute('role') ?? at.tagName.toLowerCase()} ${words(control)}`.trim().replace(/[,;\]|]/g, ''));
      }, { capture: true });
    }
    window.v06Clicks = [];
  }
  const clicks = window.v06Clicks ? [...window.v06Clicks] : null;
  const grid = document.querySelector('[role="table"]');
  let e = grid && grid.parentElement;
  while (e && !e.querySelector(':scope > flt-semantics-scroll-overflow')) e = e.parentElement;
  const [h1, h4] = ['h1', 'h4'].map((h) => document.querySelector(`[flt-semantics-identifier="${prefix}${h}"]`));
  if (!e || !h1 || !h4) return { table: null, clicks };
  const view = e.getBoundingClientRect();
  const left = h1.getBoundingClientRect().left - margin;
  const right = h4.getBoundingClientRect().right + margin;
  const tenth = (n) => Math.round(n * 10) / 10 + 0;
  return { table: { from: tenth(view.left - left), to: tenth(view.right - left), width: tenth(right - left) }, clicks };
}

/** readTable's argument. */
export const tableArgs = (arm) => ({ arm, margin: MARGIN, prefix: ID_PREFIX });

// --- What VoiceOver says ----------------------------------------------------

const words = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * `rest`, what is left of `phrase` without VoiceOver's help, as the text it
 * is: help is joined to words that end without a full stop by one, which is
 * left out where the words without it are one of `texts` (a Set). The walk's
 * rule too (wordsOf, v06_vo_walks.js).
 */
export function withoutJoin(phrase, rest, texts) {
  const bare = rest.replace(/\.$/, '');
  return rest !== phrase && texts.has(bare) ? bare : rest;
}

/**
 * VoiceOver's own hint sentences, each with what it names. Only these names
 * are a button's (lesson: name the roles that are allowed). With and
 * without ", inside of web content", both recorded.
 */
const ON = /You are currently (?:on|in) (?:an? )?([^.]*?)(?:, inside of [^.]*)?(?:\.|$)/g;
const TO = /To ([^.,]+), press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?(?:\.|$)/g;
const MENU = /Press Control-Option-Command-Slash to bring up the more content menu\./g;
const ON_ALLOWED = ['button', 'button, group', 'group', 'empty group'];
const TO_ALLOWED = ['click this button', 'exit this web area', 'exit this group', 'interact with items in this group'];

/** What `phrase` says beside VoiceOver's hints, and the first hint in it that a button does not have. */
function split(phrase) {
  let odd = null;
  const allow = (list) => (sentence, name) => {
    if (!list.includes(name)) odd ??= sentence.trim();
    return ' ';
  };
  const speech = words(phrase.replace(ON, allow(ON_ALLOWED)).replace(TO, allow(TO_ALLOWED)).replace(MENU, ' '));
  return { speech, odd };
}

/**
 * Judges the phrases of one capture: every one VoiceOver's hint about a
 * button, or one of the forms recordings have of a button that is reached
 * or pressed. They are: "<name> button", with " group" after it where the
 * group round it is entered (F12, C11), and "group" or "empty group" alone
 * before it (F05, I03). After a press that leaves the focus where it was the
 * recordings have silence (C10's bad-persistent, C14's bad-no-autofocus) or
 * the button read again. Anything else is wrong, but for a notification,
 * which is not the page's and spoils the row. A reason holds no notification's
 * words (`withheld`). Returns `{ wrong, spoiled, named }`.
 */
export function judgeSpeech(name, phrases) {
  const forms = new Set([`${name} button`, `${name} button group`, 'group', 'empty group']);
  let spoiled = false;
  let named = false;
  let wrong = null;
  for (const phrase of phrases.map(withheld)) {
    if (isNotification(phrase)) {
      spoiled = true;
      continue;
    }
    const { speech: rest, odd } = split(phrase);
    const speech = withoutJoin(words(phrase), rest, forms);
    if (odd !== null) wrong ??= `the hint "${odd}" is not about a button`;
    if (speech === '') continue;
    if (!forms.has(speech)) wrong ??= `"${speech}" is not "${name} button"`;
    if (speech.startsWith(`${name} button`)) named = true;
  }
  return { wrong, spoiled, named };
}

// --- The judge --------------------------------------------------------------

const near = (a, b) => Math.abs(a - b) <= SAME;
const atLeft = (t) => near(t.from, 0);
const atRight = (t) => near(t.to, t.width);

/**
 * Judges a row: `{ side, arrived, said, before, after, waited, clicks, failed }`,
 * all but the first two null where the row did not get so far (`failed`:
 * where nothing failed). `waited` is how many ms after the press the page
 * was read. Whatever is wrong is looked for first, so that no lost
 * read, notification or failure hides it:
 *
 * - "wrong": words that are not the button's, on arriving or after the
 *   press; a click that landed on another control; the table gone; the table
 *   moved the wrong way; or the button clicked and the table not moved to
 *   the end the button names, one press being enough at this width. That
 *   last is judged once the table has had its time to move (TIME_TO_MOVE),
 *   whatever failed beside it: read sooner, after a call that failed, it may
 *   only not have moved yet;
 * - "incomplete": a call that failed; a notification; the button not read as
 *   VoiceOver came to it; the table not at the other end before the press;
 *   no click (the press was lost); or a move with no click to explain it;
 * - "right": the button read, VoiceOver's press landed on it and only on it,
 *   and the table went from one end to the other.
 */
export function judgePress({ side, arrived, said, before, after, waited, clicks, failed }) {
  const { button, name } = PRESSES.find((p) => p.side === side);
  const wrong = (reason) => ({ verdict: 'wrong', reason });
  const incomplete = (reason) => ({ verdict: 'incomplete', reason });
  const coming = judgeSpeech(name, arrived);
  if (coming.wrong) return wrong(`on arriving, ${coming.wrong}`);
  const pressed = judgeSpeech(name, said ?? []);
  if (pressed.wrong) return wrong(`after the press, ${pressed.wrong}`);
  const elsewhere = (clicks ?? []).find((c) => c !== button);
  if (elsewhere !== undefined) return wrong(`the press landed on "${elsewhere}", not on ${button}`);
  if (before?.table && after !== null) {
    if (after.table === null) return wrong('the table was gone after the press');
    const moved = after.table.from - before.table.from;
    const ahead = side === 'right' ? moved : -moved;
    if (ahead < -SAME) return wrong(`the table moved the wrong way, by ${Math.abs(moved).toFixed(1)}`);
    if (clicks?.length > 0 && waited >= TIME_TO_MOVE) {
      if (ahead <= SAME) return wrong(`${button} was pressed and the table did not move`);
      if (!(side === 'right' ? atRight : atLeft)(after.table)) return wrong(`the table did not reach its ${side} end`);
    }
  }
  if (failed !== null) return incomplete(failed);
  if (said === null || !before?.table || after === null || !(waited >= TIME_TO_MOVE)) return incomplete('the row was not finished');
  if (coming.spoiled || pressed.spoiled) return incomplete('a notification was read');
  if (!coming.named) return incomplete('the button was not read as VoiceOver came to it');
  if (!(side === 'right' ? atLeft : atRight)(before.table) || near(before.table.width, before.table.to - before.table.from)) {
    return incomplete('the table was not at its other end before the press');
  }
  if (clicks === null) return incomplete('nothing listened for the press');
  if (clicks.length === 0) return incomplete(near(after.table.from, before.table.from) ? 'the press did not reach the page' : 'the table moved and no press reached the page');
  return { verdict: 'right', reason: `VoiceOver's press on "${name}" brought the table to its ${side} end` };
}

// --- The rows ---------------------------------------------------------------

/**
 * Why a call failed, in fixed words: `what` was being done, and never the
 * error's own text, which may quote what VoiceOver said.
 */
const failure = (what) => `${what} failed`;

/**
 * One capture. Starts `action()` and reads VoiceOver's last phrase with
 * `read()` every `every` ms from that moment, until `least` ms after the
 * action has ended and `quiet` ms after the last new phrase, and then on
 * until `hearOut(hear)` resolves, which calls `hear`, a pause and one more
 * read, until VoiceOver has finished with the command. Resolves to
 * `{ phrases, last, ended, failed }`: each new phrase, the last one read (the
 * next capture's baseline), when the action ended, and what failed, or null. Never throws: a failure
 * after a phrase must not lose it.
 */
export async function listen({ action, read, wait, now, last, what, least, hearOut = async () => {}, quiet = 2000, limit = 12000, every = 50 }) {
  const phrases = [];
  let ended = null;
  let failed = null;
  const acting = Promise.resolve().then(action).then(
    () => { ended = now(); }, () => { failed ??= failure(what); ended = now(); });
  let changed = now();
  const hearOne = async () => {
    let phrase;
    try {
      phrase = words(await read());
    } catch {
      failed ??= failure('reading VoiceOver\'s last phrase');
      return;
    }
    if (phrase !== '' && phrase !== last) {
      phrases.push(...parted(phrase, new Set(), CONTROLS));
      last = phrase;
      changed = now();
    }
  };
  const pause = async () => {
    try {
      await wait(every);
    } catch {
      failed ??= failure('the wait between two reads');
    }
  };
  for (;;) {
    await hearOne();
    if (failed !== null) break;
    if (ended !== null) {
      const since = now() - ended;
      if (since >= least && now() - changed >= quiet) break;
      if (since >= limit) {
        failed = failure('waiting for VoiceOver to be quiet');
        break;
      }
    }
    await pause();
    if (failed !== null) break;
  }
  // The command is let end, so that a new try does not run beside it.
  await acting;
  if (failed === null) {
    try {
      await hearOut(async () => {
        await pause();
        if (failed === null) await hearOne();
        if (failed !== null) throw new Stopped(failed);
      });
    } catch {
      failed ??= failure('hearing VoiceOver out');
    }
  }
  return { phrases, last, ended, failed };
}

const emptyRow = (side) => ({ side, arrived: [], said: null, before: null, after: null, waited: null, clicks: null, failed: null });

/**
 * One row: `arrive()` brings VoiceOver's cursor to the button, `act()` is
 * its activation, `look(arm)` reads the page (readTable). Resolves to
 * `{ row, last }`, the row as judgePress takes it. Never throws.
 */
export async function pressRow({ side, arrive, act, look, read, wait, now, last, hearOut }) {
  const row = emptyRow(side);
  const came = await listen({ action: arrive, read, wait, now, last, what: 'moving VoiceOver\'s cursor to the button', least: 3000, hearOut });
  row.arrived = came.phrases;
  row.failed = came.failed;
  if (row.failed !== null || judgePress(row).verdict === 'wrong') return { row, last: came.last };
  try {
    row.before = await look(true);
  } catch {
    row.failed = failure('reading the page before the press');
    return { row, last: came.last };
  }
  if (row.before.table === null) {
    row.failed = 'the table was not on the page before the press';
    return { row, last: came.last };
  }
  const pressed = await listen({ action: act, read, wait, now, last: came.last, what: 'VoiceOver\'s activation', least: TIME_TO_MOVE, hearOut });
  row.said = pressed.phrases;
  row.failed = pressed.failed;
  // The page is read even when the capture failed: what the press did is
  // there to see, and a wrong move is wrong whatever failed beside it.
  const waited = now() - pressed.ended;
  try {
    row.after = await look(false);
    row.waited = waited;
    row.clicks = row.after.clicks;
  } catch {
    row.failed ??= failure('reading the page after the press');
  }
  return { row, last: pressed.last };
}

/**
 * The whole of it: up to PRESS_TRIES tries, each `open()` (a fresh load,
 * VoiceOver quiet on Back), then the rows, each judged and given to
 * `log(try, row, judged)` before anything else is awaited. A wrong row ends
 * it for good; an incomplete one ends the try, and another is made; two
 * right rows end it. A page that does not open, or VoiceOver that cannot be
 * read then, is an incomplete row too, its first. Another page than the
 * example's is no such row: `open`'s error is then not one that ends an attempt
 * (Stopped; openedPage in v06_vo_walks.js), and ends the test. Resolves to `{ verdict, reason, tries }`.
 */
export async function runPresses({ open, focusButton, previous, act, look, read, wait, now = Date.now, log, hearOut }) {
  let judged = { verdict: 'incomplete', reason: 'no press was made' };
  for (let n = 1; n <= PRESS_TRIES; n++) {
    let last;
    try {
      await open();
      last = words(await read());
    } catch (error) {
      if (!(error instanceof Stopped)) throw error;
      const row = { ...emptyRow(PRESSES[0].side), failed: failure('opening the page and coming to Back') };
      judged = judgePress(row);
      log(n, row, judged);
      continue;
    }
    for (const { side, button } of PRESSES) {
      const arrive = side === 'right' ? () => focusButton(button) : previous;
      const made = await pressRow({ side, arrive, act, look, read, wait, now, last, hearOut });
      last = made.last;
      judged = judgePress(made.row);
      log(n, made.row, judged);
      if (judged.verdict !== 'right') break;
    }
    if (judged.verdict !== 'incomplete') return { ...judged, tries: n };
  }
  return { ...judged, tries: PRESS_TRIES };
}

// --- The transcript -----------------------------------------------------------

const NOTHING = '(nothing new)';
const NOT_READ = 'not read';
const phrasesText = (phrases) => (phrases === null ? `(${NOT_READ})`
  : phrases.map((p) => withheld(p).replace(/[\\/]/g, '\\$&')).join(' / ') || NOTHING);
const phrasesOf = (text) => {
  if (text === `(${NOT_READ})`) return null;
  return text === NOTHING ? [] : text.split(' / ').map((p) => p.replace(/\\([\\/])/g, '$1'));
};
const tableText = (look) => {
  if (look === null) return NOT_READ;
  return look.table === null ? 'gone' : `${look.table.from} to ${look.table.to} of ${look.table.width}`;
};
const tableOf = (text) => {
  if (text === NOT_READ) return null;
  if (text === 'gone') return { table: null };
  const [from, to, width] = /^(-?[\d.]+) to (-?[\d.]+) of ([\d.]+)$/.exec(text).slice(1).map(Number);
  return { table: { from, to, width } };
};
const waitedText = (waited) => (waited === null ? NOT_READ : `${Math.floor(waited)} ms after the press`);
const waitedOf = (text) => (text === NOT_READ ? null : Number.parseInt(text, 10));
const clicksText = (clicks) => (clicks === null ? NOT_READ : clicks.join(', ') || 'none');
const clicksOf = (text) => {
  if (text === NOT_READ) return null;
  return text === 'none' ? [] : text.split(', ');
};

/** A row's text, as the VoiceOver spec logs it after `V06VO <browser> good-scrolling-table-press-<n>-<side> | `. */
export const pressText = (row, { verdict, reason }) =>
  `on it: ${phrasesText(row.arrived)} ; pressed: ${phrasesText(row.said)} `
  + `[table ${tableText(row.before)}, then ${tableText(row.after)}; read: ${waitedText(row.waited)}; clicks: ${clicksText(row.clicks)}; failed: ${row.failed ?? 'nothing'}] `
  + `(${verdict}: ${reason})`;

/** The name of a row in the transcript. */
export const pressKey = (n, side) => `${PRESS_EXAMPLE}-press-${n}-${side}`;

/** One transcript row, as tool/voiceover_web.py writes it. */
export const pressLine = (n, row, judged) => `| \`${pressKey(n, row.side)}\` | ${pressText(row, judged)} |`;

const TABLE = '(?:not read|gone|-?[\\d.]+ to -?[\\d.]+ of [\\d.]+)';
const PRESS_ROW = new RegExp(`^\\| \`${PRESS_EXAMPLE}-press-(\\d+)-(right|left)\` \\| on it: (.*) ; pressed: (.*) `
  + `\\[table (${TABLE}), then (${TABLE}); read: (not read|\\d+ ms after the press); clicks: ([^;\\]]*); failed: ([^\\]]*)\\] \\((right|wrong|incomplete): (.*)\\) \\|$`);

/** Whether a transcript's line is a press row, well formed or not. */
export const isPressLine = (line) => line.startsWith(`| \`${PRESS_EXAMPLE}-press-`);

/**
 * Judges the press rows of one browser's section (`lines`) again, from what
 * they record: tries numbered 1, 2, … with no gap, at most PRESS_TRIES, each
 * its rows in order; every row judged as it was recorded; the last try both
 * rows right; every earlier try right up to its last row, and that one
 * incomplete. Returns the problems, empty when it is right.
 */
export function pressProblems(lines) {
  const problems = [];
  const tries = [];
  for (const line of lines) {
    const m = PRESS_ROW.exec(line);
    if (!m) {
      problems.push(`a malformed press row: ${line}`);
      continue;
    }
    const [, n, side, arrived, said, before, after, waited, clicks, failed, was] = m;
    const row = {
      side, arrived: phrasesOf(arrived), said: phrasesOf(said), before: tableOf(before), after: tableOf(after),
      waited: waitedOf(waited), clicks: clicksOf(clicks), failed: failed === 'nothing' ? null : failed,
    };
    const { verdict } = judgePress(row);
    if (verdict !== was) problems.push(`press ${n}-${side} was recorded ${was} and judges ${verdict}`);
    if (Number(n) > tries.length + 1 || Number(n) < tries.length) problems.push(`press ${n}-${side} is out of order`);
    if (Number(n) === tries.length + 1) tries.push([]);
    tries.at(-1)?.push({ side, verdict });
  }
  if (tries.length === 0) return [...problems, 'no press'];
  if (tries.length > PRESS_TRIES) problems.push(`${tries.length} tries, where ${PRESS_TRIES} are the most`);
  tries.forEach((rows, i) => {
    const shown = rows.map((r) => `${r.side} ${r.verdict}`).join(', ');
    const right = PRESSES.map((p) => `${p.side} right`).join(', ');
    const cut = PRESSES.map((_, k) => PRESSES.slice(0, k + 1).map((p, j) => `${p.side} ${j === k ? 'incomplete' : 'right'}`).join(', '));
    if (i === tries.length - 1 ? shown !== right : !cut.includes(shown)) problems.push(`try ${i + 1} reads: ${shown}`);
  });
  return problems;
}

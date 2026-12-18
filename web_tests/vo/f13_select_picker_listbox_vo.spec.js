// L4 on web for F13 Select, picker, and listbox: what VoiceOver on macOS
// says on each example's control, as its list opens with VoiceOver's own
// activation, on a move in a DropdownButton's menu and on a choice, and on
// a picker's slider as it is stepped. Needs Guidepup's setup and macOS
// automation permissions on the machine. Run through
// `python3 tool/voiceover_web.py F13`, which also writes the transcript.
//
// The control is reached from DOM focus on Pay, the button after it, by one
// VoiceOver move back: a DropdownMenu with selectOnly has no element the
// browser can focus (FL-642). On good-picker that move reaches only the end
// of the label's group, so its slider is given DOM focus instead. In the
// popup, Tab reaches the slider (Flutter leaves it to the browser there). Keys that are not
// VoiceOver's commands (Down, Up, Enter, Escape) are passed to the page, as
// a person's are. A row where nothing must be heard is followed by a move
// of VoiceOver's cursor that must give fresh speech, so that a capture that
// stopped cannot pass for silence.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, assertCaptureIsLive, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, DROPDOWNS, abortedRecord, judge, newPhrases, rowRecord, rowsOf } from './f13_vo_walks.js';

const part = (page, slug, name) => page.locator(`[flt-semantics-identifier="f13-${slug}-${name}"]`);

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * Runs `action`, then reads VoiceOver's last phrase every READ_EVERY_MS
 * (50 ms) for `ms` milliseconds, and returns the new phrases. Every read
 * throws if VoiceOver cannot be read.
 */
async function heardAfter(page, action, ms = 4000) {
  const before = tidy(await lastPhrase());
  await action();
  const observations = [];
  const end = Date.now() + ms;
  while (Date.now() < end) {
    observations.push(tidy(await lastPhrase()));
    await page.waitForTimeout(READ_EVERY_MS);
  }
  return newPhrases(before, observations);
}

/** What the status line says, or "(no status)" where it is not on the page. */
const paidBy = async (page, slug) =>
  ((await part(page, slug, 'status').count()) === 1 ? tidy(await part(page, slug, 'status').textContent()) : '(no status)');

/** What has DOM focus: a part of the example, an item's label, 'slider', or 'outside'. */
const focusOn = (page, slug) => page.evaluate((prefix) => {
  const e = document.activeElement;
  if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
  if (e.tagName === 'INPUT' && e.type === 'range') return 'slider';
  const id = e.closest('[flt-semantics-identifier]')?.getAttribute('flt-semantics-identifier');
  if (id?.startsWith(prefix)) return id.slice(prefix.length);
  return (e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 30) || e.tagName;
}, `f13-${slug}-`);

/** The page's state after a row, for its record. */
async function stateOf(page, slug) {
  const menu = await page.locator('[role=menu]').count();
  const slider = await page.getByRole('slider').count();
  return `${await paidBy(page, slug)}; menu: ${menu}; slider: ${slider}; focus on ${await focusOn(page, slug)}`;
}

/** The action of each row. */
const ACTIONS = {
  control: async (page, voiceOver, slug) => {
    await part(page, slug, 'next').focus();
    await waitUntilQuiet(page, 2000, 10000);
    // One move back from Pay reaches only the end of the picker's group, so
    // the slider is given DOM focus, which VoiceOver's cursor follows.
    if (slug === 'good-picker') return () => page.locator('input[type=range]').focus();
    return () => voiceOver.previous();
  },
  opened: async (page, voiceOver) => () => voiceOver.act(),
  moved: async (page, voiceOver) => () => voiceOver.press('ArrowDown'),
  chosen: async (page, voiceOver) => () => voiceOver.press('Enter'),
  picker: async (page, voiceOver) => () => voiceOver.press('Tab'),
  adjusted: async (page, voiceOver) => () => voiceOver.press('ArrowUp'),
  closed: async (page, voiceOver) => () => voiceOver.press('Escape'),
};

// Each attempt's log (vo_attempts.js), as C14's: an attempt that stops
// before it is done prints the records it holds and an aborted record.
const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    const log = begin(browserName, slug);
    await page.goto(`/#/t/F13/${slug}`, { waitUntil: 'load' });
    await expect(part(page, slug, 'status')).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    await waitUntilQuiet(page, 2000, 10000);
    const verdicts = [];
    for (const row of rowsOf(slug)) {
      const action = await ACTIONS[row](page, voiceOver, slug);
      const heard = await heardAfter(page, action, row === 'opened' ? 6000 : 3000);
      const judged = judge(slug, row, heard);
      // Silence is believed only once a move of the cursor is heard.
      let state = await stateOf(page, slug);
      if (heard.length === 0) state += `; capture live: "${await assertCaptureIsLive(page, voiceOver)}"`;
      log.print(rowRecord(browserName, slug, row, heard, state, judged));
      verdicts.push([row, judged]);
    }
    // What the rows did to the page, checked after the speech.
    if (DROPDOWNS.includes(slug)) expect(await paidBy(page, slug), `${slug}: Enter chose Transfer`).toBe('Paying by: Transfer');
    if (slug !== 'bad-select-only-menu' && !DROPDOWNS.includes(slug)) {
      expect(await paidBy(page, slug), `${slug}: Up stepped the picker`).toBe('Paying by: Transfer');
    }
    for (const [row, judged] of verdicts) expect(judged.verdict, `${slug} ${row}: ${judged.reason}`).toBe('right');
    log.done();
  });
}

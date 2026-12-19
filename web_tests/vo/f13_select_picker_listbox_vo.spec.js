// L4 on web for F13 Select, picker, and listbox: what VoiceOver on macOS
// says on each example's control, as its list opens with VoiceOver's own
// activation, on a move in a DropdownButton's menu and on a choice, and on
// a picker's slider. Needs Guidepup's setup and macOS
// automation permissions on the machine. Run through
// `python3 tool/voiceover_web.py F13`, which also writes the transcript.
//
// The control is reached from DOM focus on Pay, the button after it, by one
// VoiceOver move back: a DropdownMenu with selectOnly has no element the
// browser can focus (FL-642). On good-picker that move reaches only the end
// of the label's group, so its slider is given DOM focus instead. In the
// popup, Tab reaches the slider (Flutter leaves it to the browser there).
// The pickers are read, not stepped: in the first recording, Up passed to
// the page in the open popup did not step its picker
// (docs/evidence/probes/f13/web-voiceover-first-recording-popup.md; see the
// spec's "Not done yet"). Keys that are not
// VoiceOver's commands (Down, Up, Enter, Escape) are passed to the page, as
// a person's are. No row may be silent: a row where nothing was heard is
// wrong, so there is no liveness capture.
//
// After each row's speech the page is read, one reading at a time (the
// status line, menus, list entries, sliders, DOM focus), and judged with
// the speech (STATE in f13_vo_walks.js). The row's verdict so far is held
// (vo_attempts.js) on every new phrase and after every reading, before the
// next await: an attempt that stops prints what it heard and read, and a
// wrong phrase or reading fails the run even when a retry passes.
//
// plain-range is a control, not Flutter: a native range input in a group
// named "Payment type", walked as good-picker's slider (`control`) and the
// popup's (`picker`), to compare where DOM focus is under VoiceOver.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, PLAIN, abortedRecord, rowsOf, walkRow } from './f13_vo_walks.js';

const part = (page, slug, name) => page.locator(`[flt-semantics-identifier="f13-${slug}-${name}"]`);

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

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

/** Each reading of the page after a row (OBSERVED in f13_vo_walks.js), one read each. */
const observeOf = (page, slug) => ({
  status: () => paidBy(page, slug),
  menu: () => page.locator('[role=menu]').count(),
  list: async () => (await page.getByRole('menuitem', { name: 'Voucher', exact: true }).count())
    + (await page.getByRole('button', { name: 'Voucher', exact: true }).count()),
  slider: () => page.getByRole('slider').count(),
  focus: () => focusOn(page, slug),
});

/** The plain control (PLAIN in f13_vo_walks.js). */
const PLAIN_HTML = {
  'plain-range':
    '<button>Back</button><h2>Example</h2><button id="open">Open</button>'
    + '<div role="group" aria-label="Payment type">'
    + '<input type="range" min="0" max="2" value="0" aria-valuetext="Card"></div>'
    + '<button>Pay</button>',
};

/** The action of each row. */
const ACTIONS = {
  control: async (page, voiceOver, slug) => {
    // Pay: the example's part, or on the plain control its button.
    const pay = PLAIN.includes(slug) ? page.getByRole('button', { name: 'Pay', exact: true }) : part(page, slug, 'next');
    await pay.focus();
    await waitUntilQuiet(page, 2000, 10000);
    // One move back from Pay reaches only the end of the picker's group, so
    // the slider is given DOM focus, which VoiceOver's cursor follows.
    if (slug === 'good-picker' || slug === 'plain-range') return () => page.locator('input[type=range]').focus();
    return () => voiceOver.previous();
  },
  opened: async (page, voiceOver) => () => voiceOver.act(),
  moved: async (page, voiceOver) => () => voiceOver.press('ArrowDown'),
  chosen: async (page, voiceOver) => () => voiceOver.press('Enter'),
  picker: async (page, voiceOver, slug) => {
    // On the plain control, from Open, as from the popup's opening.
    if (slug === 'plain-range') {
      await page.locator('#open').focus();
      await waitUntilQuiet(page, 2000, 10000);
    }
    return () => voiceOver.press('Tab');
  },
};

// Each attempt's log (vo_attempts.js), as C14's: an attempt that stops
// before it is done prints the records it holds and an aborted record.
const begin = keepAttempts(test, abortedRecord);

for (const slug of [...ALL, ...PLAIN]) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    const log = begin(browserName, slug);
    if (PLAIN.includes(slug)) {
      await page.setContent(PLAIN_HTML[slug]);
    } else {
      await page.goto(`/#/t/F13/${slug}`, { waitUntil: 'load' });
      await expect(part(page, slug, 'status')).toBeVisible();
    }
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    await waitUntilQuiet(page, 2000, 10000);
    const verdicts = [];
    for (const row of rowsOf(slug)) {
      const action = await ACTIONS[row](page, voiceOver, slug);
      const judged = await walkRow({
        browser: browserName,
        slug,
        row,
        log,
        readPhrase: lastPhrase,
        wait: () => page.waitForTimeout(READ_EVERY_MS),
        action,
        ms: row === 'opened' ? 6000 : 3000,
        observe: observeOf(page, slug),
      });
      verdicts.push([row, judged]);
    }
    // Each row's verdict holds its speech and its readings: the chosen
    // value is the `chosen` row's status reading. Done only after every
    // check.
    for (const [row, judged] of verdicts) expect(judged.verdict, `${slug} ${row}: ${judged.reason}`).toBe('right');
    log.done();
  });
}

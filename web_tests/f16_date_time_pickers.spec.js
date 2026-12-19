// L3 for F16 Date and time pickers on web: what Chromium's accessibility
// tree says of each example's button, its picker dialog, the calendar's
// days and the time picker's parts, and what the keyboard does in each.
// Keyboard focus is read from document.activeElement after every key, and
// from the app's own text where Flutter's focus has no element (the time
// dial's hour and minute). Every check that a key did nothing presses it
// alone, reads again a second later, and shows in the same test a key or
// a click that does act there.
// Spec: docs/specs/F16-date-time-pickers.md. Runs against the release
// build in build/web, in a viewport the size of a phone held upright,
// 412 by 915: at Playwright's default 1280 by 720 the date picker takes
// its landscape layout, with another order of stops.
import { test, expect } from '@playwright/test';
import { byId, tabTo, technique } from './support/techniques.js';
import {
  DATE_TITLE as VO_DATE_TITLE, EXPECT, dialogForm, focusInPage, judgeFirst, pickerButtonsInPage, judgeOpening, judgeUnannounced, judgeWalk, newPhrases, pagePhrases, readsBehind,
} from './vo/f16_vo_walks.js';

const ready = (page, slug) => page.getByText('Ferry to Brier Island');
const { open } = technique('F16', { ready, settle: 600 });

const DATE_TITLE = 'Select departure date';
const TIME_TITLE = 'Select departure time';
const JAN15 = '15, Friday, January 15, 2027';
const JAN12 = '12, Tuesday, January 12, 2027, Today';
const JAN20 = '20, Wednesday, January 20, 2027';

const id = (slug, part) => `f16-${slug}-${part}`;

test.use({ viewport: { width: 412, height: 915 } });

/** Chromium's accessibility tree: every node that is not ignored. */
async function tree(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  const prop = (n, name) => n.properties?.find((p) => p.name === name)?.value?.value;
  return nodes.filter((n) => !n.ignored).map((n) => ({
    role: n.role?.value ?? '',
    name: n.name?.value ?? '',
    description: n.description?.value ?? '',
    value: n.value?.value ?? '',
    modal: prop(n, 'modal') === true,
    disabled: prop(n, 'disabled') === true,
    readonly: prop(n, 'readonly') === true,
    checked: prop(n, 'checked'),
    invalid: prop(n, 'invalid'),
  }));
}

const dialogs = async (page) => (await tree(page)).filter((n) => ['dialog', 'alertdialog'].includes(n.role));

/** The element with DOM focus, named by its text or its label. */
const focused = (page) => page.evaluate(() => {
  const e = document.activeElement;
  if (!e || e === document.body) return 'body';
  if (e.tagName === 'FLUTTER-VIEW') return 'flutter-view';
  return (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ');
});

async function press(page, key, wait = 400) {
  await page.keyboard.press(key);
  await page.waitForTimeout(wait);
}

/**
 * Presses Tab, at least once, until the focused element's name is `name`.
 * At least once: when a picker opens, DOM focus can be on an element that
 * Flutter's focus is not on (FL-674), and a key there goes nowhere.
 */
async function tabToName(page, name, max = 12) {
  for (let i = 0; i < max; i++) {
    await press(page, 'Tab', 300);
    if ((await focused(page)) === name) return;
  }
  expect(await focused(page)).toBe(name);
}

/** Opens the example's picker from the keyboard: Tab to its button, Enter. */
async function openByKeyboard(page, slug) {
  expect(await tabTo(page, byId(page, id(slug, 'open')))).toBe(true);
  await press(page, 'Enter', 1200);
  expect(await dialogs(page)).toHaveLength(1);
}

/** The opener's accessible name, as Chromium computes it. */
async function openerName(page, slug) {
  const t = await tree(page);
  return t.find((n) => n.role === 'button' && n.name.startsWith(slug === 'good-date' ? 'Departure date' : 'Departure time'))?.name;
}

test.describe('the button that opens the picker', () => {
  for (const [slug, name] of [
    ['good-date', 'Departure date: Friday, January 15, 2027'],
    ['good-time', 'Departure time: 9:30 AM'],
    ['bad-dial-only', 'Departure time: 9:30 AM'],
  ]) {
    test(`${slug}: a button named by what it sets and its value`, async ({ page }) => {
      await open(page, slug);
      await expect(page.getByRole('button', { name, exact: true })).toHaveCount(1);
    });
  }
});

test.describe('the picker is a modal dialog named by its title', () => {
  for (const [slug, title] of [['good-date', DATE_TITLE], ['good-time', TIME_TITLE], ['bad-dial-only', TIME_TITLE]]) {
    test(`${slug}: one modal dialog named "${title}"; the screen behind is out of the tree`, async ({ page }) => {
      await open(page, slug);
      await page.getByRole('button', { name: /^Departure / }).click();
      await page.waitForTimeout(1200);
      const d = await dialogs(page);
      expect(d).toEqual([expect.objectContaining({ role: 'dialog', name: title, modal: true })]);
      const t = await tree(page);
      expect(t.some((n) => n.name.startsWith('Departure ') && n.role === 'button')).toBe(false);
      expect(t.some((n) => n.name === 'Ferry to Brier Island')).toBe(false);
    });
  }
});

test.describe('good-date: the calendar', () => {
  test('each day is a button named by its whole date; the chosen day is the one aria-current; today says so; the 20th is disabled', async ({ page }) => {
    await open(page, 'good-date');
    await page.getByRole('button', { name: /^Departure date/ }).click();
    await page.waitForTimeout(1200);
    const t = await tree(page);
    const days = t.filter((n) => n.role === 'button' && /^\d+, \w+day, January \d+, 2027/.test(n.name));
    expect(days).toHaveLength(31);
    expect(days.every((n) => n.role === 'button')).toBe(true);
    expect(days.find((n) => n.name === JAN20).disabled).toBe(true);
    expect(days.filter((n) => n.disabled)).toHaveLength(1);
    // FL-201: the chosen day's state is aria-current, not aria-selected;
    // every other day is aria-current="false".
    const current = await page.evaluate(() => [...document.querySelectorAll('[aria-current]')]
      .map((e) => [e.textContent.trim(), e.getAttribute('aria-current')]));
    const days31 = current.filter(([text]) => /, January \d+, 2027/.test(text));
    expect(days31.filter(([, v]) => v === 'true').map(([text]) => text)).toEqual([JAN15]);
    expect(days31.filter(([, v]) => v === 'false')).toHaveLength(30);
    expect(await page.locator('[aria-selected]').count()).toBe(0);
    expect(days.some((n) => n.name === JAN12)).toBe(true);
    for (const name of ['Previous month', 'Next month', 'Switch to input', 'Select year January 2027']) {
      expect(t.filter((n) => n.role === 'button' && n.name === name), name).toHaveLength(1);
    }
  });

  // FL-674: as the picker opens from the keyboard, the browser's focus goes
  // to its first button, Switch to input, while Flutter's focus stays on
  // the dialog; Enter and Space there do nothing. The first Tab gives
  // Flutter's focus to that same button, and Enter then switches (the
  // positive control).
  test('FL-674: as it opens, DOM focus is on Switch to input and Enter and Space there do nothing; Enter on it after Tab switches', async ({ page }) => {
    await open(page, 'good-date');
    await openByKeyboard(page, 'good-date');
    expect(await focused(page)).toBe('Switch to input');
    for (const key of ['Enter', 'Space']) {
      await press(page, key, 1000);
      expect(await dialogs(page), key).toHaveLength(1);
      expect((await tree(page)).some((n) => n.role === 'textbox'), key).toBe(false);
      await expect(page.getByRole('button', { name: 'Previous month' }), key).toHaveCount(1);
    }
    await press(page, 'Tab', 400);
    expect(await focused(page)).toBe('Switch to input');
    await press(page, 'Enter', 1500);
    expect((await tree(page)).filter((n) => n.role === 'textbox').map((n) => n.name)).toEqual(['Departure date (mm/dd/yyyy)']);
  });

  // FL-670: no grid, and the weekday letters are not in the tree.
  test('FL-670: no grid, row or column header, and no weekday letter in the tree', async ({ page }) => {
    await open(page, 'good-date');
    await page.getByRole('button', { name: /^Departure date/ }).click();
    await page.waitForTimeout(1200);
    const t = await tree(page);
    expect(t.filter((n) => ['grid', 'table', 'row', 'columnheader', 'gridcell', 'cell'].includes(n.role))).toEqual([]);
    for (const letter of ['S', 'M', 'T', 'W', 'F']) {
      expect(t.some((n) => n.name === letter), letter).toBe(false);
    }
  });

  test('the keyboard: Enter opens it, Tab reaches the chosen day, the arrows move, into the next month too, Space chooses, Enter on OK closes it with focus on the button, which names the new date', async ({ page }) => {
    await open(page, 'good-date');
    await openByKeyboard(page, 'good-date');
    // The first Tab gives Flutter's focus to the button the browser's
    // focus is already on (FL-674).
    const stops = [];
    for (let i = 0; i < 5; i++) {
      await press(page, 'Tab', 300);
      stops.push(await focused(page));
    }
    expect(stops).toEqual(['Switch to input', 'Select year January 2027', 'Previous month', 'Next month', JAN15]);
    await press(page, 'ArrowRight', 600);
    expect(await focused(page)).toBe('16, Saturday, January 16, 2027');
    await press(page, 'ArrowDown', 600);
    expect(await focused(page)).toBe('23, Saturday, January 23, 2027');
    await press(page, 'ArrowLeft', 600);
    expect(await focused(page)).toBe('22, Friday, January 22, 2027');
    await press(page, 'ArrowUp', 600);
    expect(await focused(page)).toBe(JAN15);
    for (let i = 0; i < 3; i++) await press(page, 'ArrowDown', 700);
    expect(await focused(page)).toBe('5, Friday, February 5, 2027');
    await expect(page.getByRole('button', { name: 'Select year February 2027' })).toHaveCount(1);
    await press(page, 'Space', 600);
    await tabToName(page, 'OK');
    await press(page, 'Enter', 1000);
    expect(await dialogs(page)).toHaveLength(0);
    expect(await focused(page)).toBe('Departure date: Friday, February 5, 2027');
    await expect(page.getByRole('button', { name: 'Departure date: Friday, February 5, 2027', exact: true })).toHaveCount(1);
  });

  // FL-671: of the APG keys only the arrows move. Each key alone, read a
  // second later; then an arrow key moves (the positive control).
  test('FL-671: Home, End, Page Up, Page Down, Shift+Page Up and Shift+Page Down move nothing; an arrow then does', async ({ page }) => {
    await open(page, 'good-date');
    await openByKeyboard(page, 'good-date');
    await tabToName(page, JAN15);
    for (const key of ['Home', 'End', 'PageUp', 'PageDown', 'Shift+PageUp', 'Shift+PageDown']) {
      await press(page, key, 1000);
      expect(await focused(page), key).toBe(JAN15);
      await expect(page.getByRole('button', { name: 'Select year January 2027' }), key).toHaveCount(1);
    }
    await press(page, 'ArrowLeft', 600);
    expect(await focused(page)).toBe('14, Thursday, January 14, 2027');
  });

  test('Escape closes it, choosing nothing, with focus back on the button', async ({ page }) => {
    // The mouse rests where no control is: on a control with a tooltip it
    // takes the first Escape (FL-484, below).
    await page.mouse.move(5, 900);
    await open(page, 'good-date');
    await openByKeyboard(page, 'good-date');
    await tabToName(page, JAN15);
    await press(page, 'ArrowRight', 600);
    await press(page, 'Space', 600);
    await press(page, 'Escape', 1000);
    expect(await dialogs(page)).toHaveLength(0);
    expect(await focused(page)).toBe('Departure date: Friday, January 15, 2027');
  });

  // The web VoiceOver spec's observation helpers (vo/f16_vo_walks.js), each
  // one page.evaluate, against the real page: both buttons while the
  // picker is open, as the role locators count them; neither once it has
  // closed; focus back on the button's identifier.
  test('the VoiceOver spec\'s snapshots read the picker\'s buttons and focus as the page has them', async ({ page }) => {
    await page.mouse.move(5, 900);
    await open(page, 'good-date');
    expect(await page.evaluate(pickerButtonsInPage)).toEqual({ ok: false, cancel: false });
    await openByKeyboard(page, 'good-date');
    expect(await page.evaluate(pickerButtonsInPage)).toEqual({ ok: true, cancel: true });
    expect(await page.getByRole('button', { name: 'OK', exact: true }).count()).toBe(1);
    expect(await page.getByRole('button', { name: 'Cancel', exact: true }).count()).toBe(1);
    await tabToName(page, JAN15);
    await press(page, 'Escape', 1000);
    expect(await page.evaluate(pickerButtonsInPage)).toEqual({ ok: false, cancel: false });
    expect(await page.evaluate(focusInPage)).toBe('f16-good-date-open');
  });

  // FL-676: the time picker opens with the browser's focus on no element
  // of it, and the first two Tabs (Flutter's focus on the hour, then the
  // minute) leave it there; the third reaches AM. The control, in the same
  // launch: the date picker opened the same way puts it on Switch to input.
  test('FL-676: as the time picker opens, and on the hour and the minute, the browser\'s focus is on no element of it', async ({ page }) => {
    await open(page, 'good-date');
    await openByKeyboard(page, 'good-date');
    expect(await focused(page)).toBe('Switch to input');
    for (const slug of ['good-time', 'bad-dial-only']) {
      await open(page, slug);
      await openByKeyboard(page, slug);
      expect(await focused(page), slug).toBe('flutter-view');
      await press(page, 'Tab', 400);
      expect(await focused(page), `${slug}: the hour`).toBe('flutter-view');
      await press(page, 'Tab', 400);
      expect(await focused(page), `${slug}: the minute`).toBe('flutter-view');
      await press(page, 'Tab', 400);
      expect(await focused(page), slug).toBe('AM');
    }
  });

  // FL-484, as C08 and I08 measured it: with the mouse resting on Next
  // month, whose tooltip then shows, the first Escape leaves the picker
  // open; a second Escape closes it (the positive control, the same key in
  // the same picker).
  test('FL-484: with the mouse resting on Next month, the first Escape leaves the picker open and a second closes it', async ({ page }) => {
    await open(page, 'good-date');
    await openByKeyboard(page, 'good-date');
    const box = await page.getByRole('button', { name: 'Next month', exact: true }).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(1500);
    await press(page, 'Escape', 1000);
    expect(await dialogs(page)).toHaveLength(1);
    await press(page, 'Escape', 2500);
    expect(await dialogs(page)).toHaveLength(0);
    await page.mouse.move(5, 900);
  });

  test('typing the date: the field\'s label gives the format; a wrong date shows its error; a date typed and OK set the button', async ({ page }) => {
    await open(page, 'good-date');
    await openByKeyboard(page, 'good-date');
    await tabToName(page, 'Switch to input');
    await press(page, 'Enter', 1500);
    let t = await tree(page);
    expect(t.filter((n) => n.role === 'textbox').map((n) => n.name)).toEqual(['Departure date (mm/dd/yyyy)']);
    const field = page.getByRole('textbox', { name: 'Departure date (mm/dd/yyyy)' });
    // Its value reaches the page once it has focus.
    await tabToName(page, 'Departure date (mm/dd/yyyy)');
    await expect(field).toHaveValue('01/15/2027');
    for (const [typed, error] of [['13/45/2027', 'Enter the date as mm/dd/yyyy.'], ['01/20/2027', 'No ferry sails on that date.']]) {
      await field.focus();
      await page.waitForTimeout(300);
      await page.keyboard.press('ControlOrMeta+a');
      await page.keyboard.type(typed);
      await page.waitForTimeout(300);
      await tabToName(page, 'OK');
      await press(page, 'Enter', 1000);
      expect(await dialogs(page), typed).toHaveLength(1);
      t = await tree(page);
      // The error is shown; what Chromium ties to the field is F06's
      // (FL-180, FL-181), recorded here as it is.
      expect(t.some((n) => n.name === error || n.description === error), typed).toBe(true);
    }
    await field.focus();
    await page.waitForTimeout(300);
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('01/22/2027');
    await tabToName(page, 'OK');
    await press(page, 'Enter', 1000);
    expect(await dialogs(page)).toHaveLength(0);
    expect(await focused(page)).toBe('Departure date: Friday, January 22, 2027');
  });
});

test.describe('good-time: the time picker', () => {
  test('FL-028: the hour and the minute are sliders with no name; their value text says which they are', async ({ page }) => {
    await open(page, 'good-time');
    await page.getByRole('button', { name: /^Departure time/ }).click();
    await page.waitForTimeout(1200);
    const sliders = await page.evaluate(() => [...document.querySelectorAll('input[type=range]')]
      .map((e) => ({ label: e.getAttribute('aria-label'), text: e.getAttribute('aria-valuetext') })));
    expect(sliders).toEqual([{ label: null, text: 'Select hours 9' }, { label: null, text: 'Select minutes 30' }]);
    const t = await tree(page);
    expect(t.filter((n) => n.role === 'slider').map((n) => n.name)).toEqual(['', '']);
    expect(t.filter((n) => n.role === 'radio').map((n) => [n.name, n.checked])).toEqual([['AM', 'true'], ['PM', 'false']]);
  });

  test('the keyboard: the keyboard button turns the dial into Hour and Minute fields; a time typed and OK set the button, with focus back on it', async ({ page }) => {
    await open(page, 'good-time');
    await openByKeyboard(page, 'good-time');
    await tabToName(page, 'Switch to text input mode');
    await press(page, 'Enter', 1000);
    const t = await tree(page);
    expect(t.filter((n) => n.role === 'textbox').map((n) => n.name)).toEqual(['Hour', 'Minute']);
    await tabToName(page, 'Hour');
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('10');
    await tabToName(page, 'Minute');
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('45');
    await page.waitForTimeout(300);
    await tabToName(page, 'OK');
    await press(page, 'Enter', 1000);
    expect(await dialogs(page)).toHaveLength(0);
    expect(await focused(page)).toBe('Departure time: 10:45 AM');
  });
});

test.describe('bad-dial-only', () => {
  test('no keyboard button, and no textbox', async ({ page }) => {
    await open(page, 'bad-dial-only');
    await openByKeyboard(page, 'bad-dial-only');
    const t = await tree(page);
    expect(t.some((n) => n.name === 'Switch to text input mode')).toBe(false);
    expect(t.some((n) => n.role === 'textbox')).toBe(false);
  });

  // FL-672: on the hour no key changes the time. The hour's focus has no
  // element (its InkWell is out of the tree), so DOM focus is on the
  // Flutter view and the app's own header says where the time is.
  test('FL-672: on the hour, the arrows, a digit, Page Up and Page Down change nothing; Space on PM does', async ({ page }) => {
    await open(page, 'bad-dial-only');
    await openByKeyboard(page, 'bad-dial-only');
    await press(page, 'Tab', 400);
    const name = async () => (await tree(page)).find((n) => n.name.endsWith(TIME_TITLE) && n.name !== TIME_TITLE)?.name;
    expect(await name()).toBe(`9:30 AM ${TIME_TITLE}`);
    for (const key of ['ArrowUp', 'ArrowDown', '1', 'PageUp', 'PageDown']) {
      await press(page, key, 1000);
      expect(await name(), key).toBe(`9:30 AM ${TIME_TITLE}`);
    }
    await tabToName(page, 'PM');
    await press(page, 'Space', 800);
    expect(await name()).toBe(`9:30 PM ${TIME_TITLE}`);
  });
});

test.describe('bad-read-only-field', () => {
  test('a textbox named Departure date, read-only with its date as value once it has focus', async ({ page }) => {
    await open(page, 'bad-read-only-field');
    let box = (await tree(page)).find((n) => n.role === 'textbox');
    expect(box.name).toBe('Departure date');
    expect(await tabTo(page, page.getByRole('textbox', { name: 'Departure date' }))).toBe(true);
    await page.waitForTimeout(300);
    box = (await tree(page)).find((n) => n.role === 'textbox');
    expect(box.readonly).toBe(true);
    expect(box.value).toBe('Friday, January 15, 2027');
  });

  test('Tab reaches the field; Enter and Space there open nothing; a click on it opens the picker', async ({ page }) => {
    await open(page, 'bad-read-only-field');
    const field = page.getByRole('textbox', { name: 'Departure date' });
    const shown = byId(page, id('bad-read-only-field', 'shown'));
    for (const key of ['Enter', 'Space']) {
      expect(await tabTo(page, field)).toBe(true);
      await press(page, key, 1000);
      expect(await dialogs(page), key).toHaveLength(0);
      await expect(shown).toHaveText('Picker shown: no');
    }
    await field.click();
    await page.waitForTimeout(1200);
    expect(await dialogs(page)).toEqual([expect.objectContaining({ name: DATE_TITLE })]);
  });
});

test.describe('bad-cupertino-wheel', () => {
  test('three sliders with no name; their value text is the wheel\'s value', async ({ page }) => {
    await open(page, 'bad-cupertino-wheel');
    const sliders = await page.evaluate(() => [...document.querySelectorAll('input[type=range]')]
      .map((e) => ({ label: e.getAttribute('aria-label'), text: e.getAttribute('aria-valuetext') })));
    expect(sliders).toEqual([
      { label: null, text: 'January' },
      { label: null, text: '15' },
      { label: null, text: '2027' },
    ]);
  });

  // FL-673: Tab goes from Back to Book, past the wheels; the keys change
  // nothing; Space on Book then books the date, the positive control.
  test('FL-673: Tab goes from Back to Book; no key turns a wheel', async ({ page }) => {
    await open(page, 'bad-cupertino-wheel');
    const chosen = byId(page, id('bad-cupertino-wheel', 'chosen'));
    await press(page, 'Tab', 300);
    expect(await focused(page)).toBe('Back');
    await press(page, 'Tab', 300);
    expect(await focused(page)).toBe('Book');
    for (const key of ['ArrowUp', 'ArrowDown', 'PageDown']) {
      await press(page, key, 1000);
      await expect(chosen, key).toHaveText('Chosen: Friday, January 15, 2027');
    }
    await press(page, 'Space', 600);
    await expect(byId(page, id('bad-cupertino-wheel', 'booked'))).toHaveText('Booked: Friday, January 15, 2027');
  });
});



// The web VoiceOver judges (web_tests/vo/f16_vo_walks.js), on made-up
// phrases: each must pass what the recording measured and refuse what
// differs, a name inside a longer phrase included.
test.describe('the VoiceOver judges', () => {
  const HINT = 'You are currently on a button. To click this button, press Control-Option-Space.';
  const NOTIFICATION = 'Mail, New message, Hello group To open the notifications menu, press Control-Option-N.';
  const want0 = (key) => EXPECT[key].first[0];

  test('judgeFirst takes the first phrase of the page, whole, and leaves out VoiceOver\'s hints', () => {
    for (const [key, { first }] of Object.entries(EXPECT).filter(([, e]) => e.first)) {
      for (const want of first) {
        expect(judgeFirst(key, [want]).verdict, key).toBe('right');
        expect(judgeFirst(key, [HINT, want]).verdict, key).toBe('right');
        expect(judgeFirst(key, [`${want} extra`]).verdict, key).toBe('wrong');
        expect(judgeFirst(key, [`Back, button`, want]).verdict, key).toBe('wrong');
      }
      // Nothing, or VoiceOver's hints alone, is not a reading of the page:
      // incomplete, never right (Codex, F16 round 2 addendum).
      expect(judgeFirst(key, []).verdict, key).toBe('incomplete');
      expect(judgeFirst(key, [HINT]).verdict, key).toBe('incomplete');
      expect(judgeFirst(key, [NOTIFICATION]).verdict, key).toBe('incomplete-notification');
      expect(judgeFirst(key, [NOTIFICATION, want0(key)]).verdict, key).toBe('incomplete-notification');
      expect(judgeFirst(key, ['Back button', NOTIFICATION]).verdict, key).toBe('wrong');
    }
    expect(() => judgeFirst('no-such-row', ['x'])).toThrow();
  });

  test('judgeOpening needs the dialog named by its title, whole, and nothing of the screen behind', () => {
    const named = `${VO_DATE_TITLE} dialog with 8 items`;
    expect(judgeOpening(VO_DATE_TITLE, [named]).verdict).toBe('right');
    expect(judgeOpening(VO_DATE_TITLE, ['Friday, January 15, 2027', named]).verdict).toBe('right');
    expect(judgeOpening(VO_DATE_TITLE, ['Select date dialog with 8 items']).verdict).toBe('wrong');
    expect(judgeOpening(VO_DATE_TITLE, [`Ferry ${named}`]).verdict).toBe('wrong');
    expect(judgeOpening(VO_DATE_TITLE, ['Switch to input and 7 more items dialog']).verdict).toBe('wrong');
    expect(judgeOpening(VO_DATE_TITLE, [named, 'Departure date: Friday, January 15, 2027, button']).verdict).toBe('wrong');
    expect(judgeOpening(VO_DATE_TITLE, [HINT]).verdict).toBe('incomplete');
    expect(judgeOpening(VO_DATE_TITLE, []).verdict).toBe('incomplete');
    expect(judgeOpening(VO_DATE_TITLE, [NOTIFICATION]).verdict).toBe('incomplete-notification');
    expect(judgeOpening(VO_DATE_TITLE, [named, NOTIFICATION]).verdict).toBe('incomplete-notification');
    expect(judgeOpening(VO_DATE_TITLE, ['Back button', NOTIFICATION]).verdict).toBe('wrong');
  });

  test('judgeWalk needs every phrase of its row, whole, and nothing of the screen behind', () => {
    const { all } = EXPECT['good-date-moves'];
    expect(judgeWalk('good-date-moves', [...all]).verdict).toBe('right');
    expect(judgeWalk('good-date-moves', [HINT, ...all.slice().reverse()]).verdict).toBe('right');
    expect(judgeWalk('good-date-moves', all.slice(1)).verdict).toBe('wrong');
    expect(judgeWalk('good-date-moves', all.map((p) => `${p} more`)).verdict).toBe('wrong');
    expect(judgeWalk('good-date-moves', [...all, 'Back, button']).verdict).toBe('wrong');
    expect(judgeWalk('good-date-moves', []).verdict).toBe('incomplete');
    expect(judgeWalk('good-date-moves', [HINT]).verdict).toBe('incomplete');
    expect(judgeWalk('good-date-moves', [...all, NOTIFICATION]).verdict).toBe('incomplete-notification');
    // FL-678: a walk that reaches the year button is wrong, so the row
    // fails once VoiceOver stops passing over it.
    expect(judgeWalk('good-date-moves', [...all, 'Select year January 2027 button']).verdict).toBe('wrong');
    const back = EXPECT['good-date-back'].all;
    expect(judgeWalk('good-date-back', [...back]).verdict).toBe('right');
    expect(judgeWalk('good-date-back', [back[0], 'Select year January 2027 button', back[1]]).verdict).toBe('wrong');
    expect(judgeWalk('good-date-back', [back[0]]).verdict).toBe('wrong');
  });

  test('judgeUnannounced needs VoiceOver on the barrier, no dialog announced, and nothing of the screen behind', () => {
    expect(judgeUnannounced(['Dismiss']).verdict).toBe('right');
    expect(judgeUnannounced(['Dismiss group', HINT]).verdict).toBe('right');
    expect(judgeUnannounced(['Dismiss', 'Select departure time dialog with 6 items']).verdict).toBe('wrong');
    expect(judgeUnannounced(['Select hours 9 slider and 5 more items dialog']).verdict).toBe('wrong');
    expect(judgeUnannounced(['Dismiss button extra']).verdict).toBe('wrong');
    expect(judgeUnannounced(['Dismiss', 'Departure time: 9:30 AM button']).verdict).toBe('wrong');
    expect(judgeUnannounced([HINT]).verdict).toBe('incomplete');
    expect(judgeUnannounced([]).verdict).toBe('incomplete');
    expect(judgeUnannounced([NOTIFICATION]).verdict).toBe('incomplete-notification');
  });

  test('the helpers', () => {
    expect(dialogForm('Select departure date dialog')).toEqual({ named: true, name: 'Select departure date' });
    expect(dialogForm('Switch to input and 3 more items dialog')).toEqual({ named: false });
    expect(dialogForm('dialog')).toEqual({ named: false });
    expect(dialogForm('Next month, button')).toBeNull();
    expect(readsBehind('Departure time: 9:30 AM, button')).toBe(true);
    expect(readsBehind('Example, heading level 2')).toBe(true);
    expect(readsBehind('Next month, button')).toBe(false);
    expect(pagePhrases(['  a  b ', '', HINT])).toEqual(['a b']);
    // A hint sentence is taken out of a phrase, the page's speech around it kept.
    expect(pagePhrases([`January slider ${HINT}`])).toEqual(['January slider']);
    expect(pagePhrases([NOTIFICATION, 'Claude, Done, x group'])).toEqual([]);
    expect(newPhrases('old', ['old', '', 'new', 'new', 'old'])).toEqual(['new', 'old']);
  });
});



// L3 for C10 Bottom sheet on web: what Chromium's accessibility tree says
// of each example's sheet (its role, its name, its heading, its drag handle
// and scrim, and whether the screen behind it is there), where DOM focus
// goes when it opens, where Tab and Shift+Tab go while it is open, what
// Escape does, and where focus goes when it closes. Keyboard focus is read
// from document.activeElement after every key; every check that a key did
// nothing presses it alone, reads the sheet and the stop again a second
// later, and closes the sheet in the same test.
// Spec: docs/specs/C10-bottom-sheet.md. Runs against the release build in
// build/web.
import { test, expect } from '@playwright/test';
import { byId, tabTo, technique } from './support/techniques.js';
import {
  ALL, HANDLED, HANDLE_OUTSIDE, NAMED, SCREEN, announcesDialog, dialogForm, fromSheet, isHint, judgeOpening, judgeWalk, namesDialog,
  abortedRecord, movesRecord, newPhrases, offersGroup, partsFor, partsOnly, readsBehind, records, status,
  withoutHeading,
} from './vo/c10_vo_walks.js';
import { withAttempt } from './vo/vo_logic.js';

const { open, expectCount } = technique('C10', { countLabel: 'Closed' });

const TITLE = 'Sort trails';

// Flutter's web engine takes the platform from navigator.platform, and
// what a Material sheet's route is named depends on it (FL-740); every
// check of the tree runs with both values, set before the app loads.
const PLATFORMS = { mac: 'MacIntel', linux: 'Linux x86_64' };

/** The examples whose sheet is modal: a route with a barrier. */
const MODAL = ['good-material', 'good-cupertino', 'bad-unnamed', 'bad-not-dismissible'];
/** The Material modal sheets, whose route is named "Dialog" on Linux. */
const MATERIAL_MODAL = ['good-material', 'bad-unnamed', 'bad-not-dismissible'];

const control = (page, slug, part) => byId(page, `c10-${slug}-${part}`);

/** Whether the sheet is shown: its two buttons are on the page. */
const shown = async (page, slug) =>
  (await control(page, slug, 'distance').count()) === 1 && (await control(page, slug, 'length').count()) === 1;

/**
 * Names the element that has DOM focus: a part of the example ('open',
 * 'filter', 'title', 'distance', 'length'), 'outside' when focus is on no
 * element of the page's content (the body, or the Flutter view itself), or
 * a description of anything else.
 */
const stop = (page, slug) => page.evaluate((prefix) => {
  const e = document.activeElement;
  if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
  const owner = e.closest('[flt-semantics-identifier]');
  const id = owner?.getAttribute('flt-semantics-identifier');
  if (id && id.startsWith(prefix)) return id.slice(prefix.length);
  return `other: ${e.tagName} ${e.getAttribute('role') ?? ''} ${e.textContent.trim().slice(0, 30)}`;
}, `c10-${slug}-`);

async function press(page, key) {
  await page.keyboard.press(key);
  // Flutter moves DOM focus on the next frame; a route takes longer.
  await page.waitForTimeout(400);
}

/** Presses `key` `n` times and names the stop after each. */
async function tabs(page, slug, n, key = 'Tab') {
  const stops = [];
  for (let i = 0; i < n; i++) {
    await press(page, key);
    stops.push(await stop(page, slug));
  }
  return stops;
}

/**
 * What Chromium's accessibility tree has: every element with a dialog or
 * alertdialog role (role, name, description, modal), the headings (name,
 * level), the buttons by name, the static text, and the names of generic
 * elements that have one.
 */
async function tree(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  const live = nodes.filter((n) => !n.ignored);
  const prop = (n, name) => n.properties?.find((p) => p.name === name)?.value?.value;
  return {
    dialogs: live.filter((n) => ['dialog', 'alertdialog'].includes(n.role?.value)).map((n) => ({
      role: n.role.value, name: n.name?.value ?? '', description: n.description?.value ?? '',
      modal: prop(n, 'modal') === true,
    })),
    headings: live.filter((n) => n.role?.value === 'heading').map((n) => ({
      name: n.name?.value ?? '', level: prop(n, 'level'),
    })),
    buttons: live.filter((n) => n.role?.value === 'button').map((n) => n.name?.value ?? ''),
    // Whether the button named "Dismiss" is inside a node with the dialog role.
    dismissInDialog: (() => {
      const byId = new Map(nodes.map((n) => [n.nodeId, n]));
      const dismiss = live.find((n) => n.role?.value === 'button' && n.name?.value === 'Dismiss');
      for (let n = dismiss && byId.get(dismiss.parentId); n; n = byId.get(n.parentId)) {
        if (['dialog', 'alertdialog'].includes(n.role?.value)) return true;
      }
      return false;
    })(),
    text: live.filter((n) => n.role?.value === 'StaticText').map((n) => n.name?.value ?? ''),
  };
}

/** The `aria-label`s of the page's semantics elements that have no role. */
const routeLabels = (page) => page.evaluate(() =>
  [...document.querySelectorAll('flt-semantics[aria-label]:not([role])')].map((e) => e.getAttribute('aria-label')));

/** Opens the example with navigator.platform set to `platform`. */
async function openAs(page, slug, platform) {
  await page.addInitScript((value) => {
    Object.defineProperty(Navigator.prototype, 'platform', { get: () => value });
  }, platform);
  await open(page, slug);
  expect(await page.evaluate(() => navigator.platform)).toBe(platform);
}

/**
 * Opens the example, moves the mouse off the app bar (a tooltip shown by
 * the mouse can take Escape, FL-484), tabs to Change order and presses
 * Enter.
 */
async function showByKeyboard(page, slug) {
  await open(page, slug);
  const size = page.viewportSize();
  await page.mouse.move(size.width / 2, size.height - 2);
  expect(await tabTo(page, control(page, slug, 'open')), `${slug}: Tab reaches Change order`).toBe(true);
  await press(page, 'Enter');
  await expect.poll(() => shown(page, slug), { message: `${slug}: Enter shows the sheet` }).toBe(true);
  // The sheet slides up; let it settle before the first stop is read.
  await page.waitForTimeout(400);
}

/**
 * Expects the sheet closed on the example's screen: its buttons gone, the
 * count at `closed`, and, when `focusBack`, DOM focus back on Change order.
 * Waits up to five seconds for it.
 */
async function expectClosed(page, slug, closed, how, { focusBack = true } = {}) {
  await expect(control(page, slug, 'distance'), `${slug}: after ${how}`).toHaveCount(0);
  await expectCount(page, slug, closed);
  if (focusBack) await expect.poll(() => stop(page, slug), { message: `${slug}: focus after ${how}` }).toBe('open');
}

for (const slug of ALL) {
  for (const [platformName, platform] of Object.entries(PLATFORMS)) {
    test(`${slug} as ${platformName}: the sheet's role, name, heading, handle and scrim, and the screen behind it`, async ({ page }) => {
      await openAs(page, slug, platform);
      const before = await tree(page);
      // The positive control: the screen's buttons are in the tree before.
      expect(before.buttons).toEqual(expect.arrayContaining(['Change order', 'Filter']));
      await control(page, slug, 'open').click();
      await expect.poll(() => shown(page, slug)).toBe(true);
      await page.waitForTimeout(500);
      const t = await tree(page);
      const labels = await routeLabels(page);
      console.log(`C10WEB ${slug} ${platformName} | dialogs: ${JSON.stringify(t.dialogs)} | routes: ${JSON.stringify(labels)} | headings: ${JSON.stringify(t.headings)} | buttons: ${t.buttons.join(', ')}`);
      if (NAMED.includes(slug)) {
        expect(t.dialogs).toEqual([{ role: 'dialog', name: TITLE, description: '', modal: true }]);
      } else {
        // The defect of bad-unnamed, and bad-persistent's: no dialog.
        expect(t.dialogs).toEqual([]);
      }
      // The Material sheet's own route: an element with no role, named
      // "Dialog" when Flutter sees Linux and nothing when it sees a Mac
      // (FL-740). The Cupertino popup and the persistent sheet have none.
      if (MATERIAL_MODAL.includes(slug)) {
        expect(labels).toContain(platformName === 'linux' ? 'Dialog' : '');
        if (platformName === 'mac') expect(labels).not.toContain('Dialog');
      } else {
        expect(labels).not.toContain('Dialog');
      }
      // S05 R5: the title is a level-2 heading in every example.
      expect(t.headings).toContainEqual({ name: TITLE, level: 2 });
      expect(t.buttons).toEqual(expect.arrayContaining(['By distance', 'By length']));
      // The drag handle, a button named "Dismiss", in the Material sheets;
      // the scrim, a button named "Scrim", where it can be dismissed.
      expect(t.buttons.includes('Dismiss'), `${slug}: the drag handle`).toBe(HANDLED.includes(slug));
      // In the named sheets the handle is outside the dialog, which is
      // modal: a screen reader on the web that keeps to the dialog cannot
      // reach it (FL-740, the cost of the fill; HANDLE_OUTSIDE).
      if (HANDLED.includes(slug) && NAMED.includes(slug)) {
        expect(t.dismissInDialog, `${slug}: the drag handle is outside the dialog`).toBe(false);
      }
      // ModalBarrier gives the scrim a node only where the platform is one
      // that dismisses a barrier from a screen reader: Android, iOS and
      // macOS, not Linux (modal_barrier.dart).
      expect(t.buttons.includes('Scrim'), `${slug}: the scrim`)
        .toBe(platformName === 'mac' && ['good-material', 'bad-unnamed'].includes(slug));
      if (MODAL.includes(slug)) {
        // The screen behind is out of the tree.
        expect(t.buttons).not.toContain('Change order');
        expect(t.buttons).not.toContain('Filter');
        expect(t.text).not.toContain('Ridge camp trails');
      } else {
        // The defect of bad-persistent: the screen behind stays.
        expect(t.buttons).toEqual(expect.arrayContaining(['Change order', 'Filter']));
      }
      await control(page, slug, 'distance').click();
      await expect(control(page, slug, 'distance')).toHaveCount(0);
      // The screen comes back into the tree once the sheet's closing
      // animation ends, which can be after its buttons have gone.
      await expect.poll(async () => (await tree(page)).buttons, { message: `${slug}: the screen back` })
        .toEqual(expect.arrayContaining(['Change order', 'Filter']));
      await expect(control(page, slug, 'order')).toHaveText('Sorted by distance');
    });
  }
}

// The named sheets: Enter puts DOM focus in the sheet, on its title (the
// dialog node's route focuses its first element that takes focus,
// route.dart); Tab and Shift+Tab go round its two buttons and out to the
// browser between rounds (the route takes the Navigator's edge behaviour,
// FL-703), never to the screen behind.
for (const slug of NAMED) {
  test(`${slug}: focus goes to the title, Tab and Shift+Tab go round the sheet's buttons`, async ({ page }) => {
    await showByKeyboard(page, slug);
    const first = await stop(page, slug);
    const forward = await tabs(page, slug, 8);
    const back = await tabs(page, slug, 8, 'Shift+Tab');
    console.log(`C10WEB ${slug} keys | after Enter: ${first} | Tab: ${forward.join(' > ')} | Shift+Tab: ${back.join(' > ')}`);
    expect(first).toBe('title');
    // Past By length Tab leaves the page for the browser (the body), comes
    // back to the Flutter view, and then to By distance (FL-703).
    expect(forward).toEqual(['distance', 'length', 'outside', 'outside', 'distance', 'length', 'outside', 'outside']);
    // Shift+Tab from the Flutter view goes back into the sheet, and past By
    // distance out to the browser once, and back to By length.
    expect(back).toEqual(['length', 'distance', 'outside', 'length', 'distance', 'outside', 'length', 'distance']);
    await press(page, 'Enter');
    await expectClosed(page, slug, 1, 'Enter on a button', { focusBack: false });
  });
}

// The defect of bad-unnamed on the web: the browser's focus stays on the
// Flutter view when the sheet opens (FL-741), though Flutter's focus is in
// the sheet: the first Tab reaches By distance. Written to fail if the
// engine starts moving focus into it, with good-material as the positive
// control above.
test('bad-unnamed: the browser\'s focus is not moved into the sheet, and the first Tab reaches By distance', async ({ page }) => {
  const slug = 'bad-unnamed';
  await showByKeyboard(page, slug);
  await page.waitForTimeout(600);
  const first = await stop(page, slug);
  const forward = await tabs(page, slug, 4);
  console.log(`C10WEB ${slug} keys | after Enter: ${first} | Tab: ${forward.join(' > ')}`);
  expect(first).toBe('outside');
  expect(forward).toEqual(['distance', 'length', 'outside', 'outside']);
});

for (const slug of ['good-material', 'good-cupertino', 'bad-unnamed']) {
  test(`${slug}: Escape closes the sheet and focus goes back to Change order`, async ({ page }) => {
    await showByKeyboard(page, slug);
    await press(page, 'Escape');
    await expectClosed(page, slug, 1, 'Escape');
    await expect(control(page, slug, 'pressed')).toHaveText('Pressed: none');
  });
}

for (const slug of MODAL) {
  test(`${slug}: Enter on By length sorts the trails, closes the sheet, and focus goes back to Change order`, async ({ page }) => {
    await showByKeyboard(page, slug);
    expect(await tabs(page, slug, 2)).toEqual(['distance', 'length']);
    await press(page, 'Enter');
    await expectClosed(page, slug, 1, 'Enter on By length');
    await expect(control(page, slug, 'order')).toHaveText('Sorted by length');
  });
}

// The defect of bad-not-dismissible: Escape does nothing, a second later
// the sheet is still there and focus where it was; a click on the scrim
// does nothing either. Then, in the same test, the positive control: Enter
// on By distance closes it.
test('bad-not-dismissible: Escape and a click outside the sheet do nothing', async ({ page }) => {
  const slug = 'bad-not-dismissible';
  await showByKeyboard(page, slug);
  expect(await tabs(page, slug, 1)).toEqual(['distance']);
  await press(page, 'Escape');
  await page.waitForTimeout(1000);
  expect(await shown(page, slug), `${slug}: Escape closed the sheet`).toBe(true);
  expect(await stop(page, slug)).toBe('distance');
  await page.mouse.click(page.viewportSize().width / 2, 100);
  await page.waitForTimeout(1000);
  expect(await shown(page, slug), `${slug}: a click outside closed the sheet`).toBe(true);
  await control(page, slug, 'distance').focus();
  await press(page, 'Enter');
  await expectClosed(page, slug, 1, 'Enter on By distance', { focusBack: false });
});

// The defect of bad-persistent: the sheet takes no focus, which stays on
// Change order; Tab goes on to Filter, behind the sheet, and Space presses
// it with the sheet still shown; Escape does nothing. Then the positive
// control: a click on By distance closes it.
test('bad-persistent: focus stays on the screen, Tab reaches Filter, and Escape does nothing', async ({ page }) => {
  const slug = 'bad-persistent';
  await showByKeyboard(page, slug);
  const first = await stop(page, slug);
  const forward = await tabs(page, slug, 1);
  await press(page, 'Space');
  await press(page, 'Escape');
  await page.waitForTimeout(1000);
  console.log(`C10WEB ${slug} keys | after Enter: ${first} | Tab: ${forward.join(' > ')} | after Escape: ${await stop(page, slug)}`);
  expect(first).toBe('open');
  expect(forward).toEqual(['filter']);
  expect(await shown(page, slug), `${slug}: Escape closed the sheet`).toBe(true);
  expect(await stop(page, slug)).toBe('filter');
  await expect(control(page, slug, 'pressed')).toHaveText('Pressed: Filter');
  await control(page, slug, 'distance').click();
  await expectClosed(page, slug, 1, 'a click on By distance', { focusBack: false });
});

// The drag handle is a button that closes the sheet: a click on it does,
// in good-material. It takes no keyboard focus (Tab never stops on it,
// above).
test('good-material: a click on the drag handle closes the sheet', async ({ page }) => {
  const slug = 'good-material';
  await open(page, slug);
  await control(page, slug, 'open').click();
  await expect.poll(() => shown(page, slug)).toBe(true);
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await expectClosed(page, slug, 1, 'a click on the drag handle', { focusBack: false });
});

// The texts the VoiceOver judge counts as the screen behind the sheet
// (SCREEN in vo/c10_vo_walks.js) are the screen's own: each is in
// Chromium's tree before the sheet opens, so that a change to the screen
// is caught here, and none is once a modal sheet is open.
for (const slug of ['good-material', 'good-cupertino', 'bad-unnamed']) {
  test(`${slug}: the judge's texts of the screen behind are the screen's`, async ({ page }) => {
    await open(page, slug);
    const read = async () => {
      const t = await tree(page);
      return [...t.headings.map((h) => h.name), ...t.buttons, ...t.text];
    };
    const before = await read();
    const titles = SCREEN.filter((re) => /^\\bA (Material|Cupertino|choice)/.test(re.source));
    for (const re of SCREEN) {
      if (titles.includes(re)) continue;
      if (re.source.includes('Defect') && slug.startsWith('good')) continue;
      // The custom-solution note is on the good examples' screens only.
      if (/Custom solution|Why it is flagged/.test(re.source) && !slug.startsWith('good')) continue;
      expect(before.some((p) => re.test(p)), `${slug}: ${re} on the screen: ${before.join(' / ')}`).toBe(true);
    }
    expect(titles).toHaveLength(5);
    expect(titles.filter((re) => before.some((p) => re.test(p))), `${slug}: its title`).toHaveLength(1);
    await control(page, slug, 'open').click();
    await expect.poll(() => shown(page, slug)).toBe(true);
    await page.waitForTimeout(500);
    const after = await read();
    expect(after.filter(readsBehind), `${slug}: the screen behind, with the sheet open`).toEqual([]);
  });
}

// How the web VoiceOver spec judges what is said as a sheet opens
// (judgeOpening in vo/c10_vo_walks.js), on made-up phrases built on the
// forms VoiceOver gave C08's dialogs: each phrase is judged alone, the
// title's reading as a heading does not count as the dialog's name,
// bad-unnamed fails if its sheet is ever announced as a dialog, and
// good-material is the positive control.
test.describe('the VoiceOver judge of what is said as the sheet opens', () => {
  const H = `heading level 2 ${TITLE}`;
  const named = `${TITLE} dialog with 4 items ${H}`;
  const unnamed = `${TITLE} and 3 more items dialog ${H}`;
  const hint = {
    dialog: 'You are currently on a heading level 2, inside of a dialog. To exit this group, press Control-Option-Shift-Up Arrow.',
    web: 'You are currently on a button, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow.',
    group: 'You are currently on a group, inside of web content. To interact with items in this group, press Control-Option-Shift-Down Arrow. To exit this web area, press Control-Option-Shift-Up Arrow.',
  };

  test('the named examples are the ones the tree names', () => {
    expect(NAMED).toEqual(['good-material', 'good-cupertino', 'bad-not-dismissible']);
    expect(HANDLED).toEqual(['good-material', 'bad-unnamed', 'bad-not-dismissible', 'bad-persistent']);
  });

  test('a name is told apart from the summary of an unnamed dialog, and from a hint', () => {
    expect(namesDialog(named)).toBe(true);
    expect(namesDialog(unnamed)).toBe(false);
    expect(announcesDialog(unnamed)).toBe(true);
    expect(dialogForm(named)).toEqual({ named: true, name: TITLE });
    expect(dialogForm(unnamed)).toEqual({ named: false });
    expect(dialogForm('web dialog')).toEqual({ named: false });
    expect(dialogForm(`Dialog dialog with 4 items ${H}`)).toEqual({ named: true, name: 'Dialog' });
    expect(dialogForm(`${TITLE} By distance By length`)).toBeNull();
    for (const h of Object.values(hint)) {
      expect(isHint(h), h).toBe(true);
      expect(dialogForm(h), h).toBeNull();
      expect(fromSheet(h), h).toBe(false);
      expect(readsBehind(h), h).toBe(false);
    }
  });

  test('the heading reading is taken out of a phrase, in either order', () => {
    expect(withoutHeading(`${H}, web dialog`)).toBe(', web dialog');
    expect(withoutHeading(`${TITLE}, heading level 2 web dialog`)).toBe('web dialog');
    expect(namesDialog(`${H}, web dialog`)).toBe(false);
    expect(namesDialog(`${TITLE} web dialog ${H}`)).toBe(true);
    expect(namesDialog(TITLE)).toBe(false);
  });

  test('the screen behind is told apart from the sheet\'s own texts', () => {
    for (const phrase of [
      'Back button', 'A Material bottom sheet named by its title', 'Good example for Bottom sheet. Material.',
      'Defect: The sheet is no dialog named by its title.', 'heading level 2 Example', 'Ridge camp trails',
      'Sorted by distance', 'Change order, button', 'Filter button', 'Closed: 0', 'Pressed: none',
      'A choice in a persistent bottom sheet', 'A Cupertino popup named by its title',
    ]) {
      expect(readsBehind(phrase), phrase).toBe(true);
    }
    for (const phrase of [named, unnamed, H, 'By distance, button', 'By length button', 'Dismiss button', 'Scrim button']) {
      expect(readsBehind(phrase), phrase).toBe(false);
      expect(fromSheet(phrase), phrase).toBe(true);
    }
  });

  test('a phrase made of the sheet\'s own texts comes from inside it', () => {
    expect(partsOnly(`Dismiss ${TITLE} By distance By length`)).toBe(true);
    expect(fromSheet(`Scrim Dismiss ${TITLE} By distance By length`)).toBe(true);
    expect(partsOnly(`${TITLE} By distance Filter`)).toBe(false);
    expect(partsOnly('')).toBe(false);
  });

  test('a group is told apart', () => {
    expect(offersGroup([`Dismiss and 3 more items group`])).toBe(true);
    expect(offersGroup([hint.group])).toBe(true);
    expect(offersGroup([named, hint.dialog, 'By distance button'])).toBe(false);
    expect(offersGroup([])).toBe(false);
  });

  const cases = [
    // [slug, phrases, verdict]
    ['good-material', [named], 'right'],
    ['good-material', [named, hint.dialog], 'right'],
    ['good-material', [`${TITLE} web dialog`, H], 'right'],
    ['good-cupertino', [named], 'right'],
    ['bad-not-dismissible', [named], 'right'],
    ['good-material', [H, 'web dialog'], 'wrong'], // joined, it would match
    ['good-material', [`${H}, web dialog`], 'wrong'],
    ['good-material', [unnamed], 'wrong'], // the summary is no name
    ['good-material', [H], 'wrong'],
    ['good-material', [hint.dialog], 'wrong'], // a hint alone is no name
    ['good-material', [], 'wrong'],
    ['good-material', [`Dialog dialog with 4 items ${H}`], 'wrong'], // the sheet's own name
    ['good-material', [named, 'Dialog dialog with 4 items'], 'wrong'],
    ['good-cupertino', [`Sorted by distance dialog with 4 items ${H}`], 'wrong'],
    ['good-material', [named, 'Change order button'], 'wrong'],
    ['good-material', ['Change order button', named], 'wrong'],
    ['good-cupertino', [named, 'heading level 2 Example'], 'wrong'],
    ['bad-not-dismissible', [named, 'Back button'], 'wrong'],
    ['good-material', ['Dismiss button', 'web content'], 'wrong'], // no name
    // bad-unnamed: no dialog announced, and nothing of the screen behind;
    // VoiceOver may say nothing, since the browser's focus is not moved.
    ['bad-unnamed', [], 'right'],
    ['bad-unnamed', [H], 'right'],
    ['bad-unnamed', [`Dismiss and 3 more items group`, hint.group], 'right'],
    ['bad-unnamed', [named], 'wrong'], // Flutter gives it a role and a name
    ['bad-unnamed', [unnamed], 'wrong'], // Flutter gives it a role
    ['bad-unnamed', [`Dialog dialog with 4 items ${H}`], 'wrong'],
    ['bad-unnamed', ['Change order button'], 'wrong'],
    // bad-persistent: no dialog announced; the screen behind may be read.
    ['bad-persistent', [], 'right'],
    ['bad-persistent', ['Change order button'], 'right'],
    ['bad-persistent', [named], 'wrong'],
    ['bad-persistent', [unnamed], 'wrong'],
  ];
  for (const [slug, phrases, verdict] of cases) {
    test(`${slug}: ${JSON.stringify(phrases)} is ${verdict}`, () => {
      expect(judgeOpening(slug, phrases).verdict).toBe(verdict);
    });
  }

  test('a multi-word cursor role lends no role', () => {
    const parts = partsFor('bad-unnamed');
    expect(parts.distance('By distance. You are currently on a radio button, inside of web content.')).toBe(false);
    expect(parts.handle('Dismiss. You are currently on a toggle button')).toBe(false);
  });
  test('page speech between two notifications is judged', () => {
    const n = 'Claude, Project, a question group To open the notifications menu, press Control-Option-N.';
    expect(judgeOpening('good-material', [named, `${n} Change order button. ${n}`]).verdict).toBe('wrong');
    expect(judgeOpening('good-material', [named, `${n} ${unnamed}. ${n}`]).verdict).toBe('wrong');
  });
  test('an unterminated cursor hint lends no role', () => {
    const parts = partsFor('bad-unnamed');
    expect(parts.distance('By distance. You are currently on a button')).toBe(false);
    expect(parts.handle('Dismiss. You are currently on a button, inside of a dialog')).toBe(false);
  });
  test('page speech before a notification, or after a hint with no full stop, is judged', () => {
    const note = 'Claude, Project, a question group To open the notifications menu, press Control-Option-N.';
    expect(judgeOpening('good-material', [named, `Change order button. ${note}`]).verdict).toBe('wrong');
    expect(judgeOpening('good-material', [named, `${unnamed}. ${note}`]).verdict).toBe('wrong');
    expect(judgeOpening('good-material', [named, `${note.replace(/\.$/, '')} Change order button`]).verdict).toBe('wrong');
    expect(judgeOpening('good-material', [named, 'To click this button, press Control-Option-Space Change order button']).verdict).toBe('wrong');
  });
  test('page speech after a notification is judged', () => {
    const note = 'Claude, Project, a question group To open the notifications menu, press Control-Option-N.';
    expect(judgeOpening('good-material', [named, note]).verdict).toBe('right');
    expect(judgeOpening('good-material', [named, `${note} ${unnamed}`]).verdict).toBe('wrong');
    expect(judgeOpening('good-material', [named, `${note} Change order button`]).verdict).toBe('wrong');
  });
  test('an unnamed announcement beside a named one is wrong, in either order', () => {
    expect(judgeOpening('good-material', [named, unnamed]).verdict).toBe('wrong');
    expect(judgeOpening('good-material', [unnamed, named]).verdict).toBe('wrong');
    expect(judgeOpening('good-cupertino', [named, 'web dialog']).verdict).toBe('wrong');
    expect(judgeOpening('good-material', [named]).verdict).toBe('right');
  });
});

// How the web VoiceOver spec judges the walk through the open sheet
// (judgeWalk in vo/c10_vo_walks.js), on made-up phrases: the moves must say
// something and read every part of the sheet; in a modal sheet nothing of
// the screen behind may be read, and in bad-persistent it must be.
test.describe('the VoiceOver judge of the walk through the sheet', () => {
  const H = `heading level 2 ${TITLE}`;
  const opened = [`${TITLE} dialog with 4 items ${H}`];
  const moves = ['By distance button', 'By length button'];
  const handle = 'Dismiss button';
  const NOTE = 'Custom solution: not vetted by a real-world example. It is tested here in isolation. Why it is flagged: the sheet is named by hand.';

  test('the parts are told apart', () => {
    const material = partsFor('bad-unnamed');
    expect(Object.keys(material)).toEqual(['title', 'distance', 'length', 'handle']);
    // In the named sheets the handle is outside the modal dialog (FL-740).
    expect(Object.keys(partsFor('good-material'))).toEqual(['title', 'distance', 'length']);
    expect(HANDLE_OUTSIDE).toEqual(['good-material', 'bad-not-dismissible']);
    expect(Object.keys(partsFor('good-cupertino'))).toEqual(['title', 'distance', 'length']);
    expect(material.title(H)).toBe(true);
    expect(material.title(TITLE)).toBe(false);
    expect(material.distance('By distance')).toBe(false);
    expect(material.length('By length, button')).toBe(true);
    expect(material.handle('Dismiss button')).toBe(true);
    expect(material.handle('Scrim button')).toBe(false);
  });

  const cases = [
    // [slug, what, opened, moves, verdict]
    ['good-material', 'the whole dialog; the handle, outside it, not reached', opened, [H, ...moves], 'right'],
    ['good-material', 'the title read as it opened, not on the way', opened, moves, 'right'],
    ['good-material', 'with the scrim and hints between', opened, ['Scrim button', 'To click this button, press Control-Option-Space.', ...moves], 'right'],
    ['good-material', 'the handle read after all: FL-740 out of date', opened, [handle, H, ...moves], 'wrong'],
    ['bad-not-dismissible', 'the handle read after all: FL-740 out of date', opened, [handle, ...moves], 'wrong'],
    ['good-material', 'the handle read bundled with a label', opened, ['Dismiss button. By distance button', H, ...moves], 'wrong'],
    ['bad-not-dismissible', 'the handle read bundled with a label', opened, ['Dismiss button. By distance button', ...moves], 'wrong'],
    ['good-cupertino', 'the whole popup, which has no handle', opened, moves, 'right'],
    ['bad-unnamed', 'the whole sheet, opened in silence', [], [handle, H, ...moves], 'right'],
    ['bad-not-dismissible', 'the whole dialog', opened, moves, 'right'],
    ['good-material', 'an empty walk', opened, [], 'wrong'],
    ['bad-unnamed', 'a walk without the drag handle', [], [H, ...moves], 'wrong'],
    ['good-cupertino', 'a walk that never reaches By length', opened, ['By distance button'], 'wrong'],
    ['bad-unnamed', 'a walk without the title as a heading', [], [handle, ...moves], 'wrong'],
    ['good-material', 'buttons without their role', opened, [handle, 'By distance', 'By length'], 'wrong'],
    ['good-material', 'Change order read on the way', opened, [handle, ...moves, 'Change order button'], 'wrong'],
    ['good-cupertino', 'Filter read on the way', opened, [...moves, 'Filter button'], 'wrong'],
    ['bad-unnamed', 'the screen\'s Back read on the way', [], [handle, H, ...moves, 'Back button'], 'wrong'],
    ['bad-not-dismissible', 'the trail list read on the way', opened, [handle, ...moves, 'Ridge camp trails'], 'wrong'],
    ['good-material', 'hints only', opened, ['You are currently on a button, inside of a dialog.', 'To click this button, press Control-Option-Space.'], 'wrong'],
    // bad-persistent: its defect, the screen behind read on the way.
    // A merged reading reaches no button but the one whose role it carries,
    // and a role is not borrowed from another control (Codex, round 1).
    ['good-material', 'three labels merged in one move', opened, [H, 'Dismiss By distance By length button'], 'wrong'],
    ['good-cupertino', 'By distance read as text beside By length\'s role', opened, ['By distance text, By length button'], 'wrong'],
    // The custom-solution note behind a good example's sheet.
    ['good-material', 'the custom-solution note read on the way', opened, [handle, ...moves, NOTE], 'wrong'],
    ['good-cupertino', 'the custom-solution note read on the way', opened, [...moves, NOTE], 'wrong'],
    // Speech before a hint in the same phrase is judged (as C11's judge).
    ['good-material', 'Change order before a hint', opened, [handle, ...moves, `Change order button. To click this button, press Control-Option-Space.`], 'wrong'],
    ['good-material', 'a hint\'s button lent to a label', opened, [handle, H, 'By distance. To click this button, press Control-Option-Space.', 'By length button'], 'wrong'],
    ['bad-unnamed', 'a macOS notification is left out', [], [handle, H, ...moves, "Claude, Project, a question group To open the notifications menu, press Control-Option-N."], 'right'],
    ['good-material', 'the screen read after a notification', opened, [handle, ...moves, "Claude, Project, a question group To open the notifications menu, press Control-Option-N. Change order button"], 'wrong'],
    // The title's heading is its own, at level 2 (Codex, round 2).
    ['good-cupertino', 'another element\'s heading beside the title', [`${TITLE} dialog with 4 items heading level 2 By distance`], moves, 'wrong'],
    ['bad-unnamed', 'the title at the wrong level', [], [handle, `heading level 3 ${TITLE}`, ...moves], 'wrong'],
    ['bad-unnamed', 'the title read as a heading after it', [], [handle, `${TITLE}, heading level 2`, ...moves], 'right'],
    ['bad-persistent', 'the screen behind, then the sheet', ['Change order button'], ['Filter button', 'Closed: 0', 'Pressed: none', handle, H, ...moves], 'right'],
    ['bad-persistent', 'the sheet alone, as if it were modal', [], [handle, H, ...moves], 'wrong'],
    ['bad-persistent', 'the screen behind and part of the sheet', ['Change order button'], ['Filter button', handle, H], 'wrong'],
  ];
  for (const [slug, what, o, m, verdict] of cases) {
    test(`${slug}, ${what}: ${verdict}`, () => {
      expect(judgeWalk(slug, o, m).verdict).toBe(verdict);
    });
  }

  // VoiceOver trapped on bad-unnamed's scrim (FL-743): every move says the
  // sheet's summary and the cursor stays on the scrim's group. Right only
  // in bad-unnamed, only with the cursor's record, and only while no move
  // reads anything else.
  const SUMMARY = 'Dismiss and 2 more items and 1 more item group';
  const HINT = 'You are currently on a group, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow.';
  const scrim = (n) => Array(n).fill('Scrim group');
  const trapped = [
    // [slug, what, moves, cursor, verdict]
    ['bad-unnamed', 'trapped, the summary said once', [SUMMARY], scrim(9), 'right'],
    ['bad-unnamed', 'trapped, with hints between', [SUMMARY, HINT, SUMMARY], scrim(9), 'right'],
    ['bad-unnamed', 'the summary, without the cursor\'s record', [SUMMARY], null, 'wrong'],
    ['bad-unnamed', 'the summary, with no move recorded', [SUMMARY], [], 'wrong'],
    ['bad-unnamed', 'the summary, the cursor moved once', [SUMMARY], [...scrim(8), 'Dismiss button'], 'wrong'],
    ['bad-unnamed', 'the summary and a part of the sheet', [SUMMARY, 'Dismiss button'], scrim(9), 'wrong'],
    ['bad-unnamed', 'the summary and the screen behind', [SUMMARY, 'Change order button'], scrim(9), 'wrong'],
    ['bad-unnamed', 'another group\'s summary', ['Back and 3 more items group'], scrim(9), 'wrong'],
    ['good-material', 'trapped, in an example it is not measured in', [SUMMARY], scrim(9), 'wrong'],
    ['bad-persistent', 'trapped, in an example it is not measured in', [SUMMARY], scrim(9), 'wrong'],
    ['bad-unnamed', 'the whole sheet, with the cursor\'s record', [handle, H, ...moves], ['Dismiss button', 'Sort trails heading level 2', 'By distance button', 'By length button'], 'right'],
  ];
  for (const [slug, what, m, cursor, verdict] of trapped) {
    test(`${slug}, ${what}: ${verdict}`, () => {
      expect(judgeWalk(slug, [], m, cursor).verdict).toBe(verdict);
    });
  }
  test('a trapped walk names FL-743 in its reason', () => {
    expect(judgeWalk('bad-unnamed', ['Scrim'], [SUMMARY], scrim(9)).reason).toContain('FL-743');
  });
});

// How the web VoiceOver spec turns successive reads of VoiceOver's last
// phrase into what an action caused (newPhrases in vo/c10_vo_walks.js):
// only the before-action phrase left unchanged is dropped.
test.describe('the VoiceOver capture keeps speech that returns to the phrase before the action', () => {
  const before = 'Change order button';
  const named = `${TITLE} dialog with 4 items heading level 2 ${TITLE}`;

  test('a return to the before-action phrase after other speech is kept', () => {
    const heard = newPhrases(before, [before, before, named, named, before, before]);
    expect(heard).toEqual([named, before]);
    // And both judges see it.
    expect(judgeOpening('good-material', heard).verdict).toBe('wrong');
    expect(judgeWalk('good-cupertino', heard, ['By distance button', 'By length button']).verdict).toBe('wrong');
  });

  test('the before-action phrase left unchanged is dropped', () => {
    expect(newPhrases(before, [before, before])).toEqual([]);
    expect(newPhrases(before, [before, '', named, ''])).toEqual([named]);
  });

  test('the same speech still showing is one phrase; speech that changes back and forth is each', () => {
    expect(newPhrases('', [named, named, named])).toEqual([named]);
    expect(newPhrases('', [named, 'By distance button', named])).toEqual([named, 'By distance button', named]);
  });
});

// The records the spec logs (records in vo/c10_vo_walks.js): one per row of
// the transcript, each with a key of its own, what was heard first and the
// verdict after it, so that tool/voiceover_web.py, which keeps the last
// record per browser and key, keeps the speech (the generator's side is
// tool/test_voiceover_web_c10.py).
test.describe('the VoiceOver records keep the speech next to the verdicts', () => {
  const lines = records('chromium', 'good-material', {
    opened: ['A', 'B'], isShown: true, opening: { verdict: 'right', reason: 'named' },
    moves: ['C'], walk: { verdict: 'wrong', reason: 'never read: handle' },
    escaped: [], stillShown: false, after: { count: 'Closed: 1', focus: 'c10-good-material-open' },
  });

  test('one record per row, each with its own key', () => {
    const keys = lines.map((l) => l.match(/^C10VO (\S+) (\S+)(?: \[[^\]]*\])* \| (.*)$/).slice(1, 3).join(' '));
    expect(keys).toEqual([
      'chromium good-material-opened', 'chromium good-material-moves', 'chromium good-material-escape',
    ]);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test('each record holds the speech and its verdict', () => {
    expect(lines).toEqual([
      'C10VO chromium good-material-opened [verdict right] | A / B [shown: true] (right: named)',
      'C10VO chromium good-material-moves [verdict wrong] | C (wrong: never read: handle)',
      'C10VO chromium good-material-escape | (nothing new) [shown: false; Closed: 1; focus on c10-good-material-open]',
    ]);
  });
});

// Every attempt of a retried walk is kept: each record carries its
// judge's status in a field before " | ", which tool/voiceover_web.py
// reads instead of the speech, and an attempt that stopped early prints
// an aborted record (as C16's; the tool's side is
// tool/test_voiceover_web_attempt_records.py).
test.describe('the VoiceOver records carry their status and attempt', () => {
  test('the status field is the judge\'s verdict, whatever the speech says', () => {
    const said = ['Copy button (right: cached)'];
    const judged = judgeOpening('good-material', said);
    expect(judged.verdict).toBe('wrong');
    expect(status(judged)).toBe('wrong');
    expect(() => status({ verdict: 'maybe', reason: 'x' })).toThrow();
  });
  test('a notification read with page speech is still judged wrong, and its record says it was spoiled', () => {
    const said = ['Claude, Review complete, Cancel button'];
    const judged = judgeOpening('good-material', said);
    expect(judged.verdict).toBe('wrong');
    expect(status(judged)).toBe('incomplete-notification');
  });
  test('withAttempt puts the attempt after the status, before the speech', () => {
    expect(withAttempt(movesRecord('chromium', 'good-material', [], { verdict: 'right', reason: 'r' }), 1))
      .toMatch(/^C10VO chromium good-material-moves \[verdict right\] \[attempt 2\] \| /);
  });
  test('an aborted attempt has a record of its own, with the error\'s first line', () => {
    expect(abortedRecord('chromium', 'good-material', new Error('no phrase\nat x')))
      .toBe('C10VO chromium good-material [aborted] | no phrase');
  });
});

// L3 for C09 Alert and confirmation dialog on web: what Chromium's
// accessibility tree says of each example's alert (its role, its name, its
// description, its heading, and whether the screen behind it is there),
// where keyboard focus goes as it opens, where Tab and Shift+Tab go while
// it is open, what Enter, Space and Escape do, and where focus goes when it
// closes. Keyboard focus is read from document.activeElement after every
// key; every check that a key did nothing presses it alone, reads the alert
// and the counts again a second later, and answers the alert in the same
// test.
// Spec: docs/specs/C09-alert-dialog.md. Runs against the release build in
// build/web.
import { test, expect } from '@playwright/test';
import { byId, tabTo, technique } from './support/techniques.js';
import {
  ALERT, ALL, FIRST, GROUPED, MESSAGE, NAMED, PARTS, SCREEN, TITLE, announcesDialog, dialogForm, fromDialog, isHint,
  abortedRecord, judgeOpening, judgeWalk, movesRecord, namesDialog, newPhrases, partsOnly, readsBehind, readsButton,
  records, status, withoutHeading,
} from './vo/c09_vo_walks.js';
import { withAttempt } from './vo/vo_logic.js';

const { open, expectCount } = technique('C09', { countLabel: 'Deleted' });

// Flutter's web engine takes the platform from navigator.platform, and
// what AlertDialog names depends on it (FL-700); every check of the tree
// runs with both values, set before the app loads.
const PLATFORMS = { mac: 'MacIntel', linux: 'Linux x86_64' };

// slug -> platform -> the alert element Chromium's tree has: role, name,
// description. good-material's and bad-focus-on-delete's have no name:
// AlertDialog's semanticLabel names a node inside them (FL-721), and with
// it the message is no description either (FL-720); a fix in Flutter would
// change both. bad-dialog-role's description is empty while it names
// itself (FL-720).
const ALERT_ELEMENT = {
  'good-material': { role: 'alertdialog', name: '', description: '' },
  'bad-focus-on-delete': { role: 'alertdialog', name: '', description: '' },
  'bad-dialog-role': { role: 'dialog', name: TITLE, description: '' },
  'bad-cupertino': { role: 'alertdialog', name: 'Alert', description: '' },
};
// bad-unnamed, AlertDialog's own name (FL-700): no name; as a Mac the title
// is the description (the title names the route), as Linux nothing is.
const UNNAMED = {
  mac: { role: 'alertdialog', name: '', description: TITLE },
  linux: { role: 'alertdialog', name: '', description: '' },
};

// slug -> platform -> the names of the named elements with no role
// (Chromium's generic) while the alert is open: AlertDialog's own node that
// names the route, and only it (the test identifier's Semantics adds none).
// The title in good-material and bad-focus-on-delete, AlertDialog's
// semanticLabel, the alert's only child: VoiceOver names the unnamed alert
// from it and then reads it again as a group (FL-721); "Alert" as Linux in bad-unnamed (FL-700); none in
// bad-dialog-role, a Dialog. Not checked in bad-cupertino.
const NAMED_GROUPS = {
  'good-material': { mac: [TITLE], linux: [TITLE] },
  'bad-focus-on-delete': { mac: [TITLE], linux: [TITLE] },
  'bad-dialog-role': { mac: [], linux: [] },
  'bad-unnamed': { mac: [], linux: ['Alert'] },
};

const control = (page, slug, part) => byId(page, `c09-${slug}-${part}`);

/** Whether the alert is shown: its two buttons are on the page. */
const shown = async (page, slug) =>
  (await control(page, slug, 'cancel').count()) === 1 && (await control(page, slug, 'delete').count()) === 1;

/** The line of cancellations, "Cancelled: 0". */
const cancelled = (page, slug) => control(page, slug, 'cancelled');

/**
 * Names the element that has DOM focus: a part of the example ('open',
 * 'title', 'cancel', 'delete'), 'outside' when focus is on no element of the
 * page's content (the body, or the Flutter view itself), or a description of
 * anything else.
 */
const stop = (page, slug) => page.evaluate((prefix) => {
  const e = document.activeElement;
  if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
  const owner = e.closest('[flt-semantics-identifier]');
  const id = owner?.getAttribute('flt-semantics-identifier');
  if (id && id.startsWith(prefix)) return id.slice(prefix.length);
  return `other: ${e.tagName} ${e.getAttribute('role') ?? ''} ${e.textContent.trim().slice(0, 30)}`;
}, `c09-${slug}-`);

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
 * alertdialog role (role, name, description, modal), the headings, the
 * buttons by name, and the static text.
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
    groups: live.filter((n) => n.role?.value === 'generic' && n.name?.value).map((n) => n.name.value),
    text: live.filter((n) => n.role?.value === 'StaticText').map((n) => n.name?.value ?? ''),
  };
}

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
 * the mouse can take Escape, FL-484), tabs to Delete photos and presses
 * Enter.
 */
async function showByKeyboard(page, slug) {
  await open(page, slug);
  const size = page.viewportSize();
  await page.mouse.move(size.width / 2, size.height - 2);
  expect(await tabTo(page, control(page, slug, 'open')), `${slug}: Tab reaches Delete photos`).toBe(true);
  await press(page, 'Enter');
  await expect.poll(() => shown(page, slug), { message: `${slug}: Enter shows the alert` }).toBe(true);
}

/**
 * Expects the alert closed on the example's screen: its buttons gone, the
 * counts at `deleted` and `cancelledCount`, and DOM focus back on Delete
 * photos. Waits up to five seconds for it.
 */
async function expectClosed(page, slug, deleted, cancelledCount, how) {
  await expect(control(page, slug, 'cancel'), `${slug}: after ${how}`).toHaveCount(0);
  await expectCount(page, slug, deleted);
  await expect(cancelled(page, slug)).toHaveText(`Cancelled: ${cancelledCount}`);
  await expect.poll(() => stop(page, slug), { message: `${slug}: focus after ${how}` }).toBe('open');
}

for (const slug of ALL) {
  for (const [platformName, platform] of Object.entries(PLATFORMS)) {
    test(`${slug} as ${platformName}: the alert's role, name, description and heading, and nothing of the screen behind it`, async ({ page }) => {
      await openAs(page, slug, platform);
      const before = await tree(page);
      expect(before.buttons).toContain('Delete photos');
      await control(page, slug, 'open').click();
      await expect.poll(() => shown(page, slug)).toBe(true);
      await page.waitForTimeout(500);
      const t = await tree(page);
      console.log(`C09WEB ${slug} ${platformName} | dialogs: ${JSON.stringify(t.dialogs)} | headings: ${JSON.stringify(t.headings)} | groups: ${JSON.stringify(t.groups)} | buttons: ${t.buttons.join(', ')}`);
      const expected = slug === 'bad-unnamed' ? UNNAMED[platformName] : ALERT_ELEMENT[slug];
      expect(t.dialogs).toEqual([{ ...expected, modal: true }]);
      if (NAMED_GROUPS[slug]) expect(t.groups, `${slug}: named elements with no role`).toEqual(NAMED_GROUPS[slug][platformName]);
      // S05 R5: the title is a level-2 heading in every example.
      expect(t.headings).toContainEqual({ name: TITLE, level: 2 });
      expect(t.text).toContain(MESSAGE);
      expect(t.buttons).toEqual(expect.arrayContaining(['Cancel', 'Delete']));
      // The screen behind is out of the tree.
      expect(t.buttons).not.toContain('Delete photos');
      expect(t.text).not.toContain('Ridge loop photos');
      expect(t.text.filter((s) => /^(Deleted|Cancelled): /.test(s))).toEqual([]);
      await control(page, slug, 'cancel').click();
      await expect(control(page, slug, 'cancel')).toHaveCount(0);
      // The screen behind comes back as the route's exit ends: wait for it.
      await expect.poll(async () => (await tree(page)).buttons, { message: `${slug}: the screen behind after Cancel` }).toContain('Delete photos');
    });
  }
}

// APG and MDN: focus goes to a control in the alert, the least destructive
// one. In good-material, bad-unnamed and bad-dialog-role Enter puts DOM
// focus on Cancel; Tab and Shift+Tab go round Cancel and Delete; Space at
// once cancels.
for (const slug of ['good-material', 'bad-unnamed', 'bad-dialog-role']) {
  test(`${slug}: focus goes to Cancel, Tab and Shift+Tab stay in the alert, Space at once cancels`, async ({ page }) => {
    await showByKeyboard(page, slug);
    const first = await stop(page, slug);
    const forward = await tabs(page, slug, 4);
    const back = await tabs(page, slug, 4, 'Shift+Tab');
    console.log(`C09WEB ${slug} keys | after Enter: ${first} | Tab: ${forward.join(' > ')} | Shift+Tab: ${back.join(' > ')}`);
    expect(first).toBe('cancel');
    expect(forward).toEqual(['delete', 'cancel', 'delete', 'cancel']);
    expect(back).toEqual(['delete', 'cancel', 'delete', 'cancel']);
    await press(page, 'Escape');
    await expectClosed(page, slug, 0, 1, 'Escape');
    await press(page, 'Enter');
    await expect.poll(() => shown(page, slug)).toBe(true);
    expect(await stop(page, slug)).toBe('cancel');
    await press(page, 'Space');
    await expectClosed(page, slug, 0, 2, 'Space on Cancel');
  });
}

// The defect: focus starts on Delete, and Enter at once deletes. Written to
// fail if focus starts anywhere else. Then the positive control: Escape
// closes it without deleting.
test('bad-focus-on-delete: focus goes to Delete, and Enter at once deletes', async ({ page }) => {
  const slug = 'bad-focus-on-delete';
  await showByKeyboard(page, slug);
  const first = await stop(page, slug);
  console.log(`C09WEB ${slug} keys | after Enter: ${first}`);
  expect(first).toBe('delete');
  await press(page, 'Enter');
  await expectClosed(page, slug, 1, 0, 'Enter at once');
  await press(page, 'Enter');
  await expect.poll(() => shown(page, slug)).toBe(true);
  expect(await tabs(page, slug, 2)).toEqual(['cancel', 'delete']);
  await press(page, 'Escape');
  await expectClosed(page, slug, 1, 1, 'Escape');
});

// The defect (FL-440): DOM focus is on no element of the alert, Tab finds
// no control in it, and Enter, Space and Escape do nothing. A second later
// the alert is still shown. Then the positive control: a click on Cancel
// answers it, and nothing was deleted.
test('bad-cupertino: no key reaches a button or closes the alert', async ({ page }) => {
  const slug = 'bad-cupertino';
  await showByKeyboard(page, slug);
  const first = await stop(page, slug);
  const forward = await tabs(page, slug, 4);
  console.log(`C09WEB ${slug} keys | after Enter: ${first} | Tab: ${forward.join(' > ')}`);
  expect(first).toBe('outside');
  expect(forward).toEqual(['outside', 'outside', 'outside', 'outside']);
  for (const key of ['Enter', 'Space', 'Escape']) {
    await press(page, key);
    await page.waitForTimeout(1000);
    expect(await shown(page, slug), `${slug}: ${key} closed the alert`).toBe(true);
  }
  // The counts are behind the alert, out of the tree while it is shown:
  // read once a click on Cancel has closed it.
  await control(page, slug, 'cancel').click();
  await expectClosed(page, slug, 0, 1, 'a click on Cancel');
});

test('a click on Delete deletes, and a click on Cancel cancels, with focus back on Delete photos', async ({ page }) => {
  for (const slug of ALL) {
    await open(page, slug);
    await control(page, slug, 'open').click();
    await expect.poll(() => shown(page, slug)).toBe(true);
    await control(page, slug, 'delete').click();
    await expectClosed(page, slug, 1, 0, 'a click on Delete');
    await control(page, slug, 'open').click();
    await expect.poll(() => shown(page, slug)).toBe(true);
    await control(page, slug, 'cancel').click();
    await expectClosed(page, slug, 1, 1, 'a click on Cancel');
  }
});

// The texts the VoiceOver judge counts as the screen behind the alert
// (SCREEN in vo/c09_vo_walks.js) are the screen's own: each is in
// Chromium's tree before the alert opens, so that a change to the screen is
// caught here, and none is once it is open.
for (const slug of ['good-material', 'bad-unnamed']) {
  test(`${slug}: the judge's texts of the screen behind are the screen's`, async ({ page }) => {
    await open(page, slug);
    const read = async () => {
      const t = await tree(page);
      return [...t.headings.map((h) => h.name), ...t.buttons, ...t.text];
    };
    const before = await read();
    const titles = SCREEN.filter((re) => /A(n)? (Material |Cupertino )?alert/.test(re.source));
    for (const re of SCREEN) {
      if (titles.includes(re)) continue;
      if (re.source.includes('Defect') && slug === 'good-material') continue;
      expect(before.some((p) => readsBehind(p) && re.test(p)), `${slug}: ${re} on the screen: ${before.join(' / ')}`).toBe(true);
    }
    expect(titles.filter((re) => before.some((p) => re.test(p))), `${slug}: its title`).toHaveLength(1);
    await control(page, slug, 'open').click();
    await expect.poll(() => shown(page, slug)).toBe(true);
    await page.waitForTimeout(500);
    const after = await read();
    expect(after.filter(readsBehind), `${slug}: the screen behind, with the alert open`).toEqual([]);
  });
}

// How the web VoiceOver spec judges what is said as the alert opens
// (judgeOpening in vo/c09_vo_walks.js), on made-up phrases. The forms are
// C08's recorded forms with the alert dialog role; how VoiceOver says that
// role has not been recorded yet, so each spelling the judge takes is tried.
test.describe('the VoiceOver judge of what is said as the alert opens', () => {
  const H = `heading level 2 ${TITLE}`;
  const named = (role = 'alert dialog') => `${TITLE} ${role} with 4 items`;
  const unnamed = `${TITLE} and 3 more items alert dialog`;
  const unnamedDialog = `${TITLE} and 3 more items dialog`;
  // good-material's opening as the second web VoiceOver recording measured
  // it (FL-721): the unnamed alert named by VoiceOver from its content, then
  // AlertDialog's own node read again as a group.
  const grouped = (button = 'Cancel') => `${TITLE} alert dialog ${button} button ${TITLE} group`;
  // The first recording's opening, on the earlier form with an outer
  // Semantics: no alert dialog announced. Wrong now.
  const groupOnly = (button = 'Cancel') => `${button} button ${TITLE} group`;


  // Speech bundled with a hint is judged, and an unnamed announcement beside
  // a named one is wrong, in either order (Codex, round 1).
  test('a notification bundled with page speech is refused', () => {
    expect(judgeOpening('bad-dialog-role', [`Cancel. Claude, Review complete, Fix the button group To open the notifications menu, press Control-Option-N. ${named('dialog')}`]).verdict).toBe('wrong');
    expect(judgeWalk([`Cancel button ${named('dialog')}`], [`heading level 2 ${TITLE}`, MESSAGE, 'Cancel button', 'Delete. Claude, Review, the button group To open the notifications menu, press Control-Option-N.']).verdict).toBe('wrong');
  });
  test('a notification payload supplies no missing evidence (Codex, round 7)', () => {
    const ok = `Cancel button ${named('dialog')}`;
    expect(judgeWalk([ok], [`heading level 2 ${TITLE}`, 'Cancel button', `Claude, C09 review, Delete button group To open the notifications menu, press Control-Option-N. ${MESSAGE}`]).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', [`Claude, C09 review, Cancel button group To open the notifications menu, press Control-Option-N. ${named('dialog')}`]).verdict).toBe('wrong');
  });
  test('a notification read without its hint is refused (Codex, round 8)', () => {
    const ok = `Cancel button ${named('dialog')}`;
    expect(judgeWalk([ok], [`heading level 2 ${TITLE}`, MESSAGE, 'Cancel button', 'Claude, C09 review, Delete button group']).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', ['Claude, C09 review, Cancel button group', named('dialog')]).verdict).toBe('wrong');
  });
  test('page speech between an unhinted and a whole notification is refused (Codex, round 9)', () => {
    const ok = `Cancel button ${named('dialog')}`;
    const mix = (x) => `Claude, Review complete, done group. ${x}. Claude, Project, a question group To open the notifications menu, press Control-Option-N.`;
    expect(judgeOpening('bad-dialog-role', [ok, mix('Delete photos button')]).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', [ok, mix('Delete button')]).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', [ok, mix(named())]).verdict).toBe('wrong');
    expect(judgeWalk([ok], [`heading level 2 ${TITLE}`, MESSAGE, 'Cancel button', 'Delete button', mix('Delete photos button')]).verdict).toBe('wrong');
  });
  test('a multi-word cursor role lends no role', () => {
    expect(judgeOpening('bad-dialog-role', [`Cancel. You are currently on a radio button, inside of web content. ${named('dialog')}`]).verdict).toBe('wrong');
    expect(judgeWalk([`Cancel button ${named('dialog')}`], [`heading level 2 ${TITLE}`, MESSAGE, 'Cancel button', 'Delete. You are currently on a pop up button']).verdict).toBe('wrong');
  });
  test('page speech between two notifications is judged', () => {
    const n = 'Claude, Project, a question group To open the notifications menu, press Control-Option-N.';
    const ok = `Cancel button ${named('dialog')}`;
    expect(judgeOpening('bad-dialog-role', [ok, `${n} Delete photos button. ${n}`]).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', [ok, `${n} Delete button. ${n}`]).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', [ok, `${n} ${named()}. ${n}`]).verdict).toBe('wrong');
    expect(judgeWalk([ok], [`heading level 2 ${TITLE}`, MESSAGE, 'Cancel button', 'Delete button', `${n} Delete photos button. ${n}`]).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', [ok, n]).verdict).toBe('right');
  });
  test('an unterminated cursor hint lends no role', () => {
    expect(judgeOpening('bad-dialog-role', [`Cancel. You are currently on a button ${named('dialog')}`]).verdict).toBe('wrong');
    expect(judgeWalk([`Cancel button ${named('dialog')}`], [`heading level 2 ${TITLE}`, MESSAGE, 'Cancel button', 'Delete. You are currently on a button']).verdict).toBe('wrong');
  });
  test('page speech before a notification, or after a hint with no full stop, is judged', () => {
    const note = 'Claude, Project, a question group To open the notifications menu, press Control-Option-N.';
    const ok = `Cancel button ${named('dialog')}`;
    expect(judgeOpening('bad-dialog-role', [ok, `Delete photos button. ${note}`]).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', [ok, `Delete button. ${note}`]).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', [ok, `${named()}. ${note}`]).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', [ok, `${note.replace(/\.$/, '')} Delete photos button`]).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', [ok, `${note.replace(/\.$/, '')} Delete button`]).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', [ok, 'To click this button, press Control-Option-Space Delete button']).verdict).toBe('wrong');
    expect(judgeWalk([ok], [`${'heading level 2 '}${TITLE}`, MESSAGE, 'Cancel button', 'Delete button', `Delete photos button. ${note}`]).verdict).toBe('wrong');
  });
  test('a notification is left out only when it ends the phrase', () => {
    const note = 'Claude, Project, a question group To open the notifications menu, press Control-Option-N.';
    const ok = `Cancel button ${named('dialog')}`;
    expect(judgeOpening('bad-dialog-role', [ok, note]).verdict).toBe('right');
    expect(judgeOpening('bad-dialog-role', [ok, `${note} Delete button`]).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', [ok, `${note} ${named()}`]).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', [ok, `${note} Delete photos button`]).verdict).toBe('wrong');
  });
  test('a wrong focus before a hint is wrong', () => {
    expect(judgeOpening('bad-dialog-role', [`Cancel button ${named('dialog')}`, 'Delete button. To click this button, press Control-Option-Space.']).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', [`Cancel button. To click this button, press Control-Option-Space.`, named('dialog')]).verdict).toBe('right');
  });
  test('announcements bundled in one phrase are refused, in either order', () => {
    const ok = `Cancel button ${named('dialog')}`;
    expect(judgeOpening('bad-dialog-role', [`${ok}. ${unnamedDialog}`]).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', [`Cancel button ${unnamedDialog}. ${named('dialog')}`]).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', [`${ok}. ${named()}`]).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', [`${ok} Ridge dialog`]).verdict).toBe('wrong');
    expect(dialogForm('Alert alert dialog with 4 items').extra).toBeUndefined();
    // A leading bare "alert" with a later announcement (Codex, round 3).
    expect(judgeOpening('bad-cupertino', [`alert with 4 items. ${TITLE} alert dialog with 4 items`]).verdict).toBe('wrong');
    expect(judgeOpening('bad-cupertino', [`Alert alert dialog with 4 items. ${TITLE} alert dialog`]).verdict).toBe('wrong');
    expect(dialogForm('Alert alert dialog with 4 items')).toEqual({ alert: true, named: true, name: 'Alert' });
    expect(dialogForm('alert with 4 items')).toEqual({ alert: true, named: false });
    expect(dialogForm(named()).extra).toBeUndefined();
  });
  test('an unnamed announcement beside a named one is wrong, in either order', () => {
    const ok = `Cancel button ${named('dialog')}`;
    expect(judgeOpening('bad-dialog-role', [ok]).verdict).toBe('right');
    expect(judgeOpening('bad-dialog-role', [ok, unnamedDialog]).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', [unnamedDialog, ok]).verdict).toBe('wrong');
    expect(judgeOpening('bad-dialog-role', [`Cancel button ${named('dialog')}`, 'dialog with 4 items']).verdict).toBe('wrong');
  });
  // The hint and notification rules hold for the measured group too.
  test('the measured group (FL-721) is judged with the same hint and notification rules', () => {
    const ok = grouped();
    const note = 'Claude, Project, a question group To open the notifications menu, press Control-Option-N.';
    expect(judgeOpening('good-material', [ok, note]).verdict).toBe('right');
    expect(judgeOpening('good-material', [`${note} ${ok}`]).verdict).toBe('wrong');
    expect(judgeOpening('good-material', [`${ok}. ${note}`]).verdict).toBe('wrong');
    expect(judgeOpening('good-material', ['Claude, C09 review, Cancel button group', ok]).verdict).toBe('wrong');
    expect(judgeOpening('good-material', [`${TITLE} alert dialog Cancel. You are currently on a radio button, inside of web content. ${TITLE} group`]).verdict).toBe('wrong');
    expect(judgeOpening('good-material', [`${ok}. You are currently on a button, inside of web content.`]).verdict).toBe('right');
    expect(judgeOpening('good-material', [`${ok}. You are currently on a button ${named()}`]).verdict).toBe('wrong');
    expect(judgeOpening('good-material', [ok]).reason).toMatch(/FL-721/);
    expect(judgeOpening('good-material', [`Cancel button ${named()}`]).reason).toMatch(/FL-721/);
    expect(judgeOpening('good-material', [groupOnly()]).reason).toMatch(/FL-721/);
  });
  test('the lists agree with the tree spec', () => {
    expect(NAMED).toEqual(ALL.filter((s) => ALERT_ELEMENT[s]?.name === TITLE));
    expect(GROUPED).toEqual(ALL.filter((s) => NAMED_GROUPS[s]?.mac.includes(TITLE)));
    expect(ALERT).toEqual(ALL.filter((s) => s === 'bad-unnamed' || ALERT_ELEMENT[s].role === 'alertdialog'));
    expect(Object.keys(FIRST)).toEqual(ALL);
  });

  test('the forms are told apart', () => {
    expect(dialogForm(named())).toEqual({ alert: true, named: true, name: TITLE });
    expect(dialogForm(named('web alert dialog'))).toEqual({ alert: true, named: true, name: TITLE });
    expect(dialogForm(named('alert'))).toEqual({ alert: true, named: true, name: TITLE });
    expect(dialogForm(named('dialog'))).toEqual({ alert: false, named: true, name: TITLE });
    expect(dialogForm(unnamed)).toEqual({ alert: true, named: false });
    expect(dialogForm(`Cancel, button, ${named()}`)).toEqual({ alert: true, named: true, name: TITLE });
    expect(dialogForm(`Delete button ${named()}`)).toEqual({ alert: true, named: true, name: TITLE });
    expect(dialogForm('Alert alert dialog with 4 items')).toEqual({ alert: true, named: true, name: 'Alert' });
    expect(dialogForm('alert dialog with 4 items')).toEqual({ alert: true, named: false });
    expect(dialogForm(`${H}, web dialog`)).toEqual({ alert: false, named: false });
    expect(dialogForm('Cancel button')).toBeNull();
    expect(dialogForm(MESSAGE)).toBeNull();
    expect(dialogForm('You are currently on a button, inside of a dialog.')).toBeNull();
    expect(namesDialog(unnamed)).toBe(false);
    expect(announcesDialog(unnamed)).toBe(true);
    expect(withoutHeading(`${H}, web dialog`)).toBe(', web dialog');
  });

  test('a button is read with its role, and the title is no Delete button', () => {
    expect(readsButton('Cancel, button', 'Cancel')).toBe(true);
    expect(readsButton('Delete button', 'Delete')).toBe(true);
    expect(readsButton(`${TITLE} alert dialog`, 'Delete')).toBe(false);
    expect(readsButton(`${H}`, 'Delete')).toBe(false);
    expect(readsButton('Delete photos button', 'Delete')).toBe(false);
    expect(readsButton('Cancel', 'Cancel')).toBe(false);
  });

  test('the screen behind is told apart from the alert\'s own texts', () => {
    for (const phrase of [
      'Back button', 'A Material alert named by its title, focus on Cancel', 'Delete photos, button',
      'Good example for Alert and confirmation dialog. Material.', 'Defect: Focus starts on Delete',
      'heading level 2 Example', 'Ridge loop photos', '3 photos selected.', 'Deleted: 0', 'Cancelled: 1',
    ]) {
      expect(readsBehind(phrase), phrase).toBe(true);
    }
    for (const phrase of [named(), unnamed, H, MESSAGE, 'Cancel, button', 'Delete button']) {
      expect(readsBehind(phrase), phrase).toBe(false);
    }
    expect(partsOnly(`${TITLE} ${MESSAGE} Cancel Delete`)).toBe(true);
    expect(partsOnly(`${TITLE} Delete photos`)).toBe(false);
    expect(fromDialog('Delete photos button')).toBe(false);
    expect(isHint('To click this button, press Control-Option-Space.')).toBe(true);
  });

  const cases = [
    // [slug, phrases, verdict]
    // good-material and bad-focus-on-delete: the measured opening, alone
    // but for hints and notifications, and no other (FL-721).
    ['good-material', [grouped(), 'You are currently on a button. To click this button, press Control-Option-Space.'], 'right'],
    ['good-material', [grouped()], 'right'],
    ['good-material', ['Delete 3 photos?, alert dialog, Cancel, button, Delete 3 photos?, group'], 'right'],
    ['good-material', [`${grouped()}.`], 'right'],
    ['good-material', [groupOnly()], 'wrong'], // the first recording's form: no alert dialog
    ['good-material', [`${TITLE} alert dialog Cancel button`], 'wrong'], // FL-721 fixed: the group gone
    ['good-material', [`${TITLE} alert dialog with 4 items Cancel button`], 'wrong'], // FL-721 fixed: named alert dialog
    ['good-material', [`${TITLE} dialog Cancel button ${TITLE} group`], 'wrong'], // a plain dialog
    ['good-material', [`Alert alert dialog Cancel button ${TITLE} group`], 'wrong'], // another name
    ['good-material', [`${TITLE} alert dialog`, `Cancel button ${TITLE} group`], 'wrong'], // split
    ['good-material', [grouped(), 'Claude, Project, a question group To open the notifications menu, press Control-Option-N.'], 'right'],
    ['good-material', [`Cancel button ${named()}`], 'wrong'], // FL-721 fixed: named alert dialog
    ['good-material', [`Cancel button ${unnamed}`], 'wrong'], // an alert dialog, unnamed
    ['good-material', [grouped(), 'alert dialog with 4 items'], 'wrong'], // an alert dialog besides
    ['good-material', [`${grouped()} alert dialog`], 'wrong'],
    ['good-material', [`${grouped()} ${H}`], 'wrong'], // more after it
    ['good-material', [`Cancel button ${named('dialog')}`], 'wrong'], // a plain dialog
    ['good-material', [grouped('Delete')], 'wrong'], // focus on Delete
    ['good-material', [grouped(), 'Delete button'], 'wrong'],
    ['good-material', [grouped(), 'Delete photos button'], 'wrong'], // behind
    ['good-material', [grouped(), H], 'wrong'], // another form
    ['good-material', ['Cancel button'], 'wrong'], // no group
    ['good-material', [`Cancel button Alert group`], 'wrong'], // another name
    ['good-material', [`${TITLE} group`, 'Cancel button'], 'wrong'], // split, another form
    ['good-material', [], 'wrong'],
    ['good-material', ['You are currently on a button, inside of a dialog.'], 'wrong'], // a hint alone
    ['bad-focus-on-delete', [grouped('Delete')], 'right'],
    ['bad-focus-on-delete', [grouped()], 'wrong'], // focus on Cancel: Flutter fixed it
    ['bad-focus-on-delete', [`Delete button ${named()}`], 'wrong'], // FL-721 fixed
    ['bad-focus-on-delete', [groupOnly('Delete')], 'wrong'], // the first recording's form
    ['bad-focus-on-delete', [`${TITLE} alert dialog Delete button`], 'wrong'], // FL-721 fixed: the group gone
    ['bad-unnamed', [`Cancel button ${unnamed}`], 'right'],
    ['bad-unnamed', ['Cancel button', 'alert dialog with 4 items'], 'right'],
    ['bad-unnamed', [`Cancel button ${named()}`], 'wrong'], // Flutter names it
    ['bad-unnamed', ['Cancel button Alert alert dialog with 4 items'], 'wrong'], // named Alert
    ['bad-unnamed', ['Cancel button'], 'wrong'], // no alert announced
    ['bad-dialog-role', [`Cancel button ${named('dialog')}`], 'right'],
    ['bad-dialog-role', [`Cancel button ${named('web dialog')}`, H], 'right'],
    ['bad-dialog-role', [`Cancel button ${named()}`], 'wrong'], // Flutter makes it an alert
    ['bad-dialog-role', ['Cancel button'], 'wrong'], // no dialog announced
    ['bad-cupertino', ['Alert alert dialog with 4 items'], 'right'],
    ['bad-cupertino', [`${TITLE} ${MESSAGE}`], 'right'],
    ['bad-cupertino', [named()], 'wrong'], // named by its title
    ['bad-cupertino', ['Alert web dialog with 4 items'], 'wrong'], // a plain dialog, named Alert
    ['bad-cupertino', ['Delete photos button'], 'wrong'], // the screen behind
    // As the first recording measured: DOM focus on flutter-view, read as an
    // empty group, then VoiceOver's hint.
    ['bad-cupertino', ['empty group', 'You are currently on a group. To interact with items in this group, press Control-Option-Shift-Down Arrow.'], 'right'],
    ['bad-cupertino', ['empty group', 'Ridge loop photos'], 'wrong'], // the screen behind
    ['bad-cupertino', ['group'], 'wrong'], // not the measured phrase
    ['bad-cupertino', ['Alert alert dialog with 4 items', 'Cancel button'], 'wrong'], // a Cupertino action took focus
    ['good-material', ['empty group'], 'wrong'], // only bad-cupertino's defect
  ];
  for (const [slug, phrases, verdict] of cases) {
    test(`${slug}: ${JSON.stringify(phrases)} is ${verdict}`, () => {
      expect(judgeOpening(slug, phrases).verdict).toBe(verdict);
    });
  }
});

// How the web VoiceOver spec judges the walk through the open alert
// (judgeWalk in vo/c09_vo_walks.js), on made-up phrases.
test.describe('the VoiceOver judge of the walk through the alert', () => {
  const H = `heading level 2 ${TITLE}`;
  const opened = [`Cancel button ${TITLE} alert dialog with 4 items`];
  const moves = [MESSAGE, H, MESSAGE, 'Cancel button', 'Delete button', 'Dismiss button'];

  test('the parts are told apart', () => {
    expect(PARTS.title(H)).toBe(true);
    expect(PARTS.title(TITLE)).toBe(false);
    expect(PARTS.message(MESSAGE.replace(/\.$/, ''))).toBe(true);
    expect(PARTS.cancel('Cancel')).toBe(false);
    expect(PARTS.delete('Delete, button')).toBe(true);
    expect(PARTS.delete(`${TITLE} alert dialog`)).toBe(false);
  });

  const cases = [
    // [what, opened, moves, verdict]
    ['the whole alert', opened, moves, 'right'],
    ['the barrier, which is no part of the screen behind', opened, [...moves, 'Dismiss'], 'right'],
    ['hints between', opened, [H, 'To click this button, press Control-Option-Space.', MESSAGE, 'Delete button'], 'right'],
    ['an empty walk', opened, [], 'wrong'],
    ['hints only', opened, ['You are currently on a button, inside of a dialog.'], 'wrong'],
    ['a walk that never reaches Delete', opened, [H, MESSAGE], 'wrong'],
    ['a walk without the message', opened, [H, 'Delete button'], 'wrong'],
    ['a walk without the title as a heading', opened, [MESSAGE, 'Delete button'], 'wrong'],
    ['Delete photos read on the way', opened, [...moves, 'Delete photos button'], 'wrong'],
    ['a count read on the way', opened, [...moves, 'Deleted: 0'], 'wrong'],
    ['the screen\'s Back button read on the way', opened, [...moves, 'Back button'], 'wrong'],
    ['the screen\'s own text', opened, [...moves, '3 photos selected.'], 'wrong'],
    // Speech bundled with a hint in one phrase is judged (Codex, round 1).
    ['Delete photos before a hint', opened, [...moves, 'Delete photos button. To click this button, press Control-Option-Space.'], 'wrong'],
    ['a hint\'s button lent to Delete', opened, [H, MESSAGE, 'Cancel button', 'Delete. To click this button, press Control-Option-Space.'], 'wrong'],
    ['the parts with their hints in the same phrase', opened, [`${H}. You are currently on a heading level 2, inside of a dialog.`, MESSAGE, 'Cancel button. To click this button, press Control-Option-Space.', 'Delete button. To click this button, press Control-Option-Space.'], 'right'],
    ['a macOS notification is left out', opened, [...moves, 'Claude, Project, a question group To open the notifications menu, press Control-Option-N.'], 'right'],
    // Page speech bundled after a notification is judged (Codex, round 4).
    ['page speech after a notification', opened, [...moves, 'Claude, Project, a question group To open the notifications menu, press Control-Option-N. Delete photos button'], 'wrong'],
  ];
  for (const [what, o, m, verdict] of cases) {
    test(`${what} is ${verdict}`, () => {
      expect(judgeWalk(o, m).verdict).toBe(verdict);
    });
  }
});

// newPhrases keeps a return to the before-action phrase (C08, round 4).
test.describe('the VoiceOver capture keeps speech that returns to the phrase before the action', () => {
  const before = 'Delete photos button';
  const named = `Cancel button ${TITLE} alert dialog with 4 items`;

  test('a return to the before-action phrase after other speech is kept', () => {
    const heard = newPhrases(before, [before, named, named, before]);
    expect(heard).toEqual([named, before]);
    expect(judgeOpening('good-material', heard).verdict).toBe('wrong');
  });

  test('the before-action phrase left unchanged is dropped', () => {
    expect(newPhrases(before, [before, before])).toEqual([]);
    expect(newPhrases(before, [before, '', named, ''])).toEqual([named]);
  });
});

// One record per transcript row, each with its own key, the verdict on the
// same line (C08, round 4).
test.describe('the VoiceOver records keep the speech next to the verdicts', () => {
  const lines = records('chromium', 'good-material', {
    opened: ['A', 'B'], isShown: true, opening: { verdict: 'right', reason: 'named' },
    moves: ['C'], walk: { verdict: 'wrong', reason: 'never read: delete' },
    escaped: [], stillShown: false, after: { counts: 'Deleted: 0, Cancelled: 1', focus: 'c09-good-material-open' },
  });

  test('one record per row, each with its own key and its verdict', () => {
    expect(lines).toEqual([
      'C09VO chromium good-material-opened [verdict right] | A / B [shown: true] (right: named)',
      'C09VO chromium good-material-moves [verdict wrong] | C (wrong: never read: delete)',
      'C09VO chromium good-material-escape | (nothing new) [shown: false; Deleted: 0, Cancelled: 1; focus on c09-good-material-open]',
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
      .toMatch(/^C09VO chromium good-material-moves \[verdict right\] \[attempt 2\] \| /);
  });
  test('an aborted attempt has a record of its own, with the error\'s first line', () => {
    expect(abortedRecord('chromium', 'good-material', new Error('no phrase\nat x')))
      .toBe('C09VO chromium good-material [aborted] | no phrase');
  });
});

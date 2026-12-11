// L3 for C08 Modal dialog on web: what Chromium's accessibility tree says
// of each example's dialog (its role, its name, its heading, and whether
// the screen behind it is there), where Tab and Shift+Tab go while it is
// open, what Escape does, and where focus goes when it closes. Keyboard
// focus is read from document.activeElement after every key; every check
// that a key did nothing presses it alone, reads the dialog and the stop
// again a second later, and closes the dialog in the same test.
// Spec: docs/specs/C08-modal-dialog.md. Runs against the release build in
// build/web.
import { test, expect } from '@playwright/test';
import { byId, tabTo, technique } from './support/techniques.js';
import {
  GROUP, NAMED, PARTS, SCREEN, announcesDialog, dialogForm, fromDialog, isHint, judgeOpening, judgeWalk, namesDialog,
  newPhrases,
  abortedRecord, movesRecord, partsOnly, readsBehind, records, status, withoutHeading,
} from './vo/c08_vo_walks.js';
import { withAttempt } from './vo/vo_logic.js';

const { open, expectCount } = technique('C08', { countLabel: 'Closed' });

const TITLE = 'Share Ridge loop';
const MESSAGE = 'Anyone with the link can see the route and the campsites.';
const ALL = ['good-material', 'bad-unnamed', 'bad-focus-left-behind', 'bad-overlay'];

// Flutter's web engine takes the platform from navigator.platform, and
// some of what a dialog says depends on it (FL-700); every check of the
// tree runs with both values, set before the app loads.
const PLATFORMS = { mac: 'MacIntel', linux: 'Linux x86_64' };

// slug -> the dialog element Chromium's tree has for it: its role and its
// name, or null for none.
const DIALOG = {
  'good-material': { role: 'dialog', name: TITLE },
  'bad-unnamed': { role: 'dialog', name: '' },
  'bad-focus-left-behind': { role: 'dialog', name: TITLE },
  'bad-overlay': null,
};

const control = (page, slug, part) => byId(page, `c08-${slug}-${part}`);

/** Whether the dialog is shown: its two buttons are on the page. */
const shown = async (page, slug) =>
  (await control(page, slug, 'cancel').count()) === 1 && (await control(page, slug, 'copy').count()) === 1;

/**
 * Names the element that has DOM focus: a part of the example ('open',
 * 'edit', 'title', 'cancel', 'copy'), 'outside' when focus is on no element
 * of the page's content (the body, or the Flutter view itself), or a
 * description of anything else.
 */
const stop = (page, slug) => page.evaluate((prefix) => {
  const e = document.activeElement;
  if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
  const owner = e.closest('[flt-semantics-identifier]');
  const id = owner?.getAttribute('flt-semantics-identifier');
  if (id && id.startsWith(prefix)) return id.slice(prefix.length);
  return `other: ${e.tagName} ${e.getAttribute('role') ?? ''} ${e.textContent.trim().slice(0, 30)}`;
}, `c08-${slug}-`);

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
 * What Chromium's accessibility tree has while the dialog is open: every
 * element with a dialog or alertdialog role (role, name, description), the
 * headings (name, level), the buttons by name, and the static text.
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
 * the mouse can take Escape, FL-484), tabs to Share trip and presses Enter.
 */
async function showByKeyboard(page, slug) {
  await open(page, slug);
  const size = page.viewportSize();
  await page.mouse.move(size.width / 2, size.height - 2);
  expect(await tabTo(page, control(page, slug, 'open')), `${slug}: Tab reaches Share trip`).toBe(true);
  await press(page, 'Enter');
  await expect.poll(() => shown(page, slug), { message: `${slug}: Enter shows the dialog` }).toBe(true);
}

/**
 * Expects the dialog closed on the example's screen: its buttons gone, the
 * count at `closed`, and DOM focus back on Share trip. Waits up to five
 * seconds for it.
 */
async function expectClosed(page, slug, closed, how) {
  await expect(control(page, slug, 'cancel'), `${slug}: after ${how}`).toHaveCount(0);
  await expectCount(page, slug, closed);
  await expect.poll(() => stop(page, slug), { message: `${slug}: focus after ${how}` }).toBe('open');
}

for (const slug of ALL) {
  for (const [platformName, platform] of Object.entries(PLATFORMS)) {
    test(`${slug} as ${platformName}: the dialog's role, name and heading, and nothing of the screen behind it`, async ({ page }) => {
      await openAs(page, slug, platform);
      const before = await tree(page);
      // The positive control: the screen's buttons are in the tree before.
      expect(before.buttons).toEqual(expect.arrayContaining(['Share trip', 'Edit trip']));
      await control(page, slug, 'open').click();
      await expect.poll(() => shown(page, slug)).toBe(true);
      await page.waitForTimeout(500);
      const t = await tree(page);
      console.log(`C08WEB ${slug} ${platformName} | dialogs: ${JSON.stringify(t.dialogs)} | headings: ${JSON.stringify(t.headings)} | buttons: ${t.buttons.join(', ')}`);
      const dialog = DIALOG[slug];
      if (dialog) {
        expect(t.dialogs).toEqual([{ ...dialog, description: '', modal: true }]);
      } else {
        expect(t.dialogs).toEqual([]);
      }
      // S05 R5: the title is a level-2 heading in every example.
      expect(t.headings).toContainEqual({ name: TITLE, level: 2 });
      expect(t.text).toContain(MESSAGE);
      expect(t.buttons).toEqual(expect.arrayContaining(['Cancel', 'Copy link']));
      // The screen behind is out of the tree.
      expect(t.buttons).not.toContain('Share trip');
      expect(t.buttons).not.toContain('Edit trip');
      expect(t.text).not.toContain('Ridge loop');
      await control(page, slug, 'cancel').click();
      await expect(control(page, slug, 'cancel')).toHaveCount(0);
      // The screen behind comes back as the route's exit ends: wait for it
      // (a single read right after the close found no buttons on CI).
      await expect.poll(async () => (await tree(page)).buttons, { message: `${slug}: the screen behind after Cancel` })
        .toEqual(expect.arrayContaining(['Share trip', 'Edit trip']));
    });
  }
}

// The good example and bad-unnamed: Enter puts DOM focus in the dialog,
// on its title (the engine focuses the route's first element that takes
// focus, route.dart); Tab and Shift+Tab go round its two buttons; Escape
// closes it and focus goes back to Share trip.
for (const slug of ['good-material', 'bad-unnamed']) {
  test(`${slug}: focus goes into the dialog, Tab and Shift+Tab stay in it, Escape closes it`, async ({ page }) => {
    await showByKeyboard(page, slug);
    const first = await stop(page, slug);
    const forward = await tabs(page, slug, 4);
    const back = await tabs(page, slug, 4, 'Shift+Tab');
    console.log(`C08WEB ${slug} keys | after Enter: ${first} | Tab: ${forward.join(' > ')} | Shift+Tab: ${back.join(' > ')}`);
    expect(first).toBe('title');
    expect(forward).toEqual(['cancel', 'copy', 'cancel', 'copy']);
    expect(back).toEqual(['cancel', 'copy', 'cancel', 'copy']);
    await press(page, 'Escape');
    await expectClosed(page, slug, 1, 'Escape');
  });

  test(`${slug}: Enter on Cancel closes the dialog and focus goes back to Share trip`, async ({ page }) => {
    await showByKeyboard(page, slug);
    expect(await tabs(page, slug, 1)).toEqual(['cancel']);
    await press(page, 'Enter');
    await expectClosed(page, slug, 1, 'Enter on Cancel');
  });

  test(`${slug}: a click on Cancel closes the dialog and focus goes back to Share trip`, async ({ page }) => {
    await open(page, slug);
    await control(page, slug, 'open').click();
    await expect.poll(() => shown(page, slug)).toBe(true);
    await control(page, slug, 'cancel').click();
    await expectClosed(page, slug, 1, 'a click on Cancel');
  });
}

// The defects of bad-focus-left-behind and bad-overlay on the web: Escape
// pressed as soon as the dialog is open does nothing, a second later the
// dialog is still there. Then, in the same test, the positive control:
// Cancel closes it.
for (const slug of ['bad-focus-left-behind', 'bad-overlay']) {
  test(`${slug}: Escape at once does nothing`, async ({ page }) => {
    await showByKeyboard(page, slug);
    const first = await stop(page, slug);
    await press(page, 'Escape');
    await page.waitForTimeout(1000);
    const after = await stop(page, slug);
    console.log(`C08WEB ${slug} keys | after Enter: ${first} | after Escape: ${after}, shown: ${await shown(page, slug)}`);
    expect(await shown(page, slug), `${slug}: Escape closed the dialog`).toBe(true);
    await control(page, slug, 'cancel').click();
    await expect(control(page, slug, 'cancel')).toHaveCount(0);
    await expectCount(page, slug, 1);
  });

  test(`${slug}: the first stop after opening, and where Tab goes`, async ({ page }) => {
    await showByKeyboard(page, slug);
    const first = await stop(page, slug);
    const forward = await tabs(page, slug, 8);
    console.log(`C08WEB ${slug} tabs | after Enter: ${first} | Tab: ${forward.join(' > ')}`);
    if (slug === 'bad-focus-left-behind') {
      // The engine puts DOM focus on the dialog's title (route.dart), but
      // Flutter's focus stays on Share trip: the first Tab moves Flutter's
      // focus to Edit trip, behind the dialog, which has no element, and
      // DOM focus does not move; the next goes into the dialog.
      expect(first).toBe('title');
      expect(forward).toEqual(['title', 'cancel', 'copy', 'cancel', 'copy', 'cancel', 'copy', 'cancel']);
    } else {
      // No route: DOM focus is on no element of the dialog when it opens,
      // and Tab leaves the dialog's buttons again: a stop that repeats is a
      // Tab that moved Flutter's focus to a control behind the barrier,
      // which has no element, and 'outside' is focus on no element at all.
      expect(first).toBe('outside');
      expect(forward[0]).toBe('outside');
      expect(forward).toEqual(expect.arrayContaining(['cancel', 'copy']));
      const left = forward.slice(forward.indexOf('copy') + 1);
      expect(left.length > 0 && left.every((s) => s === 'copy' || s === 'outside'),
        `Tab after Copy link: ${left.join(' > ')}`).toBe(true);
      expect(left).toContain('outside');
    }
  });
}

// How the web VoiceOver spec judges what is said as a dialog opens
// (judgeOpening in vo/c08_vo_walks.js), on made-up phrases: each phrase is
// judged alone, the title's reading as a heading does not count as the
// dialog's name, bad-unnamed fails if its dialog is ever named, and
// good-material is the positive control.
// The texts the VoiceOver judge counts as the screen behind the dialog
// (SCREEN in vo/c08_vo_walks.js) are the screen's own: each is in
// Chromium's tree before the dialog opens, so that a change to the screen
// is caught here, and none is once it is open.
for (const slug of ['good-material', 'bad-unnamed']) {
  test(`${slug}: the judge's texts of the screen behind are the screen's`, async ({ page }) => {
    await open(page, slug);
    const read = async () => {
      const t = await tree(page);
      return [...t.headings.map((h) => h.name), ...t.buttons, ...t.text];
    };
    const before = await read();
    const titles = SCREEN.filter((re) => /A (Material )?dialog /.test(re.source));
    for (const re of SCREEN) {
      if (titles.includes(re)) continue;
      if (re.source.includes('Defect') && slug === 'good-material') continue;
      expect(before.some((p) => readsBehind(p) && re.test(p.split(TITLE).join(' '))), `${slug}: ${re} on the screen: ${before.join(' / ')}`).toBe(true);
    }
    expect(titles.filter((re) => before.some((p) => re.test(p))), `${slug}: its title`).toHaveLength(1);
    await control(page, slug, 'open').click();
    await expect.poll(() => shown(page, slug)).toBe(true);
    await page.waitForTimeout(500);
    const after = await read();
    expect(after.filter(readsBehind), `${slug}: the screen behind, with the dialog open`).toEqual([]);
  });
}

test.describe('the VoiceOver judge of what is said as the dialog opens', () => {
  const H = `heading level 2 ${TITLE}`;
  // What VoiceOver said as the dialogs opened in the first recording
  // (Chromium, 2026-12-09): a named dialog, a dialog with no name, and
  // bad-overlay's group of its texts with VoiceOver's hint after it.
  const REAL = {
    named: `${TITLE} dialog with 4 items heading level 2 ${TITLE}`,
    unnamed: `${TITLE} and 3 more items dialog heading level 2 ${TITLE}`,
    overlay: [
      `${TITLE} Cancel Copy link`,
      'You are currently on a group, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow.',
    ],
  };

  test('the named examples are the ones the tree names', () => {
    expect(NAMED).toEqual(ALL.filter((slug) => DIALOG[slug]?.name === TITLE));
  });

  test('a name is told apart from the summary of an unnamed dialog', () => {
    expect(namesDialog(REAL.named)).toBe(true);
    expect(namesDialog(REAL.unnamed)).toBe(false);
    expect(announcesDialog(REAL.unnamed)).toBe(true);
    expect(announcesDialog(REAL.overlay[0])).toBe(false);
    expect(namesDialog(`${TITLE} and 1 more item dialog`)).toBe(false);
    expect(dialogForm(REAL.named)).toEqual({ named: true, name: TITLE });
    expect(dialogForm(REAL.unnamed)).toEqual({ named: false });
    expect(dialogForm('web dialog')).toEqual({ named: false });
    expect(dialogForm(`Alert dialog with 4 items heading level 2 ${TITLE}`)).toEqual({ named: true, name: 'Alert' });
    expect(dialogForm(REAL.overlay[0])).toBeNull();
  });

  test('the screen behind is told apart from the dialog\'s own texts', () => {
    for (const phrase of [
      'Back button', 'A Material dialog named by its title', 'Good example for Modal dialog. Material.',
      'Defect: The dialog has no name of its own.', 'heading level 2 Example', 'Ridge loop',
      '12 km, two campsites.', 'Share trip, button', 'Closed: 0', 'Pressed: none',
    ]) {
      expect(readsBehind(phrase), phrase).toBe(true);
    }
    for (const phrase of [
      REAL.named, REAL.unnamed, ...REAL.overlay, `heading level 2 ${TITLE}`, MESSAGE, 'Cancel, button',
      'Copy link, button',
    ]) {
      expect(readsBehind(phrase), phrase).toBe(false);
    }
  });

  test('a phrase made of the dialog\'s own texts comes from inside it', () => {
    expect(partsOnly(REAL.overlay[0])).toBe(true);
    expect(fromDialog(REAL.overlay[0])).toBe(true);
    expect(partsOnly(`${TITLE}, Cancel, Copy link, Edit trip`)).toBe(false);
    expect(partsOnly(REAL.overlay[1])).toBe(false);
    expect(partsOnly('')).toBe(false);
  });

  test('the heading reading is taken out of a phrase, in either order', () => {
    expect(withoutHeading(`${H}, web dialog`)).toBe(', web dialog');
    expect(withoutHeading(`${TITLE}, heading level 2 web dialog`)).toBe('web dialog');
    expect(namesDialog(`${H}, web dialog`)).toBe(false);
    expect(namesDialog(`${TITLE} web dialog`)).toBe(true);
    expect(namesDialog(`${TITLE} web dialog ${H}`)).toBe(true);
    expect(namesDialog(TITLE)).toBe(false);
  });

  const cases = [
    // [slug, phrases, verdict]
    ['good-material', [`${TITLE} web dialog`, H], 'right'],
    ['good-material', [`${H}, ${TITLE} web dialog`], 'right'],
    ['good-material', [H, 'web dialog'], 'wrong'], // joined, it would match
    ['good-material', [`${H}, web dialog`], 'wrong'],
    ['good-material', [H], 'wrong'],
    ['good-material', [], 'wrong'],
    ['bad-focus-left-behind', [`${TITLE} web dialog`], 'right'],
    ['bad-focus-left-behind', [H, 'web dialog'], 'wrong'],
    ['bad-unnamed', ['web dialog', H], 'right'],
    ['bad-unnamed', [`${H}, web dialog`], 'right'],
    ['bad-unnamed', [`${TITLE} web dialog`], 'wrong'], // Flutter names it
    ['bad-unnamed', [`${TITLE} web dialog, ${H}`], 'wrong'],
    ['bad-unnamed', [], 'wrong'],
    ['bad-overlay', [H], 'right'],
    ['bad-overlay', [`${TITLE} dialog`], 'wrong'],
    // Speech that does not come from inside the dialog (Codex, round 2).
    ['bad-unnamed', ['Share trip Button'], 'wrong'],
    ['bad-unnamed', ['You are currently on a button. To click this button, press Control-Option-Space.'], 'wrong'],
    ['bad-unnamed', ['web dialog'], 'wrong'],
    ['bad-overlay', ['Share trip Button', H], 'wrong'],
    ['good-material', [`${TITLE} web dialog`, 'Share trip Button'], 'wrong'],
    ['bad-focus-left-behind', ['Share trip Button', `${TITLE} web dialog`], 'wrong'],
    // The phrases of the first recording (Chromium, 2026-12-09), each
    // example's own, and each in the place of the others.
    ['good-material', [REAL.named], 'right'],
    ['bad-focus-left-behind', [REAL.named], 'right'],
    ['bad-unnamed', [REAL.unnamed], 'right'],
    ['bad-overlay', REAL.overlay, 'right'],
    ['good-material', [REAL.unnamed], 'wrong'], // the summary is no name
    ['bad-unnamed', [REAL.named], 'wrong'], // Flutter names it
    ['bad-overlay', [REAL.unnamed], 'wrong'], // a dialog where there is none
    ['bad-overlay', [REAL.named], 'wrong'],
    ['good-material', REAL.overlay, 'wrong'],
    ['bad-unnamed', REAL.overlay, 'wrong'], // no dialog announced
    ['bad-unnamed', [H], 'wrong'],
    ['bad-overlay', [REAL.overlay[1]], 'wrong'], // the hint alone
    ['bad-overlay', ['Share Ridge loop Cancel Copy link Edit trip'], 'wrong'],
    // A name other than the title (Codex, round 3).
    ['bad-unnamed', [`Alert dialog with 4 items heading level 2 ${TITLE}`], 'wrong'],
    ['bad-unnamed', [`${TITLE} extra dialog with 4 items`], 'wrong'],
    ['good-material', [`Alert dialog with 4 items heading level 2 ${TITLE}`], 'wrong'],
    ['good-material', [`${TITLE} trip dialog with 4 items heading level 2 ${TITLE}`], 'wrong'],
    ['good-material', [`Ridge loop dialog with 4 items heading level 2 ${TITLE}`], 'wrong'],
    ['good-material', [REAL.named, `Alert dialog with 4 items`], 'wrong'],
    ['bad-focus-left-behind', [`Alert dialog with 4 items heading level 2 ${TITLE}`], 'wrong'],
    // The screen behind read as it opened (Codex, round 3).
    ['good-material', [REAL.named, 'Back button'], 'wrong'],
    ['bad-unnamed', ['Back button', REAL.unnamed], 'wrong'],
    ['bad-overlay', [...REAL.overlay, 'Back button'], 'wrong'],
    ['bad-focus-left-behind', [REAL.named, 'A Material dialog that leaves focus behind it'], 'wrong'],
    ['good-material', [REAL.named, 'heading level 2 Example'], 'wrong'],
  ];
  for (const [slug, phrases, verdict] of cases) {
    test(`${slug}: ${JSON.stringify(phrases)} is ${verdict}`, () => {
      expect(judgeOpening(slug, phrases).verdict).toBe(verdict);
    });
  }
});

// How the web VoiceOver spec judges the walk through the open dialog
// (judgeWalk in vo/c08_vo_walks.js), on made-up phrases: the moves must say
// something, every part of the dialog must be read, and nothing of the
// screen behind it, in any example.
test.describe('the VoiceOver judge of the walk through the dialog', () => {
  const H = `heading level 2 ${TITLE}`;
  const opened = [`${TITLE} web dialog`, H];
  const moves = [MESSAGE, 'Cancel, button', 'Copy link, button'];

  test('the parts are told apart', () => {
    expect(PARTS.title(H)).toBe(true);
    expect(PARTS.title(TITLE)).toBe(false);
    expect(PARTS.message(MESSAGE.replace(/\.$/, ''))).toBe(true);
    expect(PARTS.cancel('Cancel')).toBe(false);
    expect(PARTS.copy('Copy link, button')).toBe(true);
    expect(fromDialog('Share trip, button')).toBe(false);
    expect(readsBehind("Edit trip, button")).toBe(true);
  });

  const cases = [
    // [what, opened, moves, verdict]
    ['the whole dialog', opened, moves, 'right'],
    ['the title read on the way, not as it opened', [`${TITLE} web dialog`], [H, ...moves], 'right'],
    ['with usage hints between', opened, [MESSAGE, 'Cancel, button', 'To click this button, press Control-Option-Space.', 'Copy link, button'], 'right'],
    ['an empty walk', opened, [], 'wrong'],
    ['a walk that never reaches Cancel and Copy link', opened, [MESSAGE, MESSAGE], 'wrong'],
    ['a walk that never reaches Copy link', opened, [MESSAGE, 'Cancel, button'], 'wrong'],
    ['a walk without the message', opened, ['Cancel, button', 'Copy link, button'], 'wrong'],
    ['a walk without the title as a heading', [`${TITLE} web dialog`], moves, 'wrong'],
    ['buttons without their role', opened, [MESSAGE, 'Cancel', 'Copy link'], 'wrong'],
    ['Share trip read on the way', opened, [...moves, 'Share trip, button'], 'wrong'],
    ['Edit trip read on the way', opened, [...moves, 'Edit trip, button'], 'wrong'],
    ['Share trip read as it opened', ['Share trip, button', H], moves, 'wrong'],
    ['the screen\'s Back button read on the way', opened, [...moves, 'Back button'], 'wrong'],
    ['the screen\'s Back button read as it opened', ['Back button', H], moves, 'wrong'],
    ['the screen\'s title read on the way', opened, [...moves, 'A Material dialog named by its title'], 'wrong'],
    ['the example\'s own text read on the way', opened, [...moves, '12 km, two campsites.'], 'wrong'],
  ];
  for (const [what, o, m, verdict] of cases) {
    test(`${what} is ${verdict}`, () => {
      expect(judgeWalk(o, m).verdict).toBe(verdict);
    });
  }
});

// The phrases of the second recording (Chromium, 2026-12-09), with
// VoiceOver's own hints after the speech: a hint is not a name, and does
// not count as coming from inside the dialog; bad-overlay's group is passed
// over whole by VO-Right until the walk interacts with it.
test.describe('the VoiceOver judges on the second recording', () => {
  const H = `heading level 2 ${TITLE}`;
  const named = `${TITLE} dialog with 4 items ${H}`;
  const unnamed = `${TITLE} and 3 more items dialog ${H}`;
  const hint = {
    dialog: 'You are currently on a heading level 2, inside of a dialog. To exit this group, press Control-Option-Shift-Up Arrow.',
    web: 'You are currently on a heading level 2, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow.',
    group: 'You are currently on a group, inside of web content. To interact with items in this group, press Control-Option-Shift-Down Arrow. To exit this web area, press Control-Option-Shift-Up Arrow.',
  };
  const group = `${TITLE} Cancel Copy link`;
  const moves = [MESSAGE, 'Cancel button', 'Copy link button'];

  test('a hint is told apart from speech', () => {
    for (const h of Object.values(hint)) {
      expect(isHint(h), h).toBe(true);
      expect(dialogForm(h), h).toBeNull();
      expect(fromDialog(h), h).toBe(false);
      expect(readsBehind(h), h).toBe(false);
    }
    expect(isHint('To click this button, press Control-Option-Space.')).toBe(true);
    for (const p of [named, unnamed, group, MESSAGE, 'Cancel button']) expect(isHint(p), p).toBe(false);
    expect(GROUP).toEqual(['bad-overlay']);
  });

  const openings = [
    ['good-material', [named, hint.dialog], 'right'],
    ['bad-focus-left-behind', [named, hint.dialog], 'right'],
    ['bad-unnamed', [unnamed, hint.web], 'right'],
    ['bad-overlay', [group, hint.group], 'right'],
    ['good-material', [hint.dialog], 'wrong'], // a hint alone is no name
    ['good-material', [unnamed, hint.dialog], 'wrong'],
    ['bad-unnamed', [hint.dialog], 'wrong'],
    ['bad-unnamed', [named, hint.web], 'wrong'],
    ['bad-overlay', [hint.group], 'wrong'],
    ['bad-overlay', [unnamed, hint.group], 'wrong'],
  ];
  for (const [slug, phrases, verdict] of openings) {
    test(`opening, ${slug}: ${JSON.stringify(phrases)} is ${verdict}`, () => {
      expect(judgeOpening(slug, phrases).verdict).toBe(verdict);
    });
  }

  const walks = [
    ['a route, its moves', [named, hint.dialog], moves, 'right'],
    ['bad-overlay, VO-Right over the group without interacting', [group, hint.group], [`${TITLE} and 3 more items group`], 'wrong'],
    ['bad-overlay, after interacting with the group', [group, hint.group], [H, ...moves], 'right'],
    ['hints only', [named, hint.dialog], [hint.dialog, hint.web], 'wrong'],
  ];
  for (const [what, o, m, verdict] of walks) {
    test(`walk, ${what}: ${verdict}`, () => {
      expect(judgeWalk(o, m).verdict).toBe(verdict);
    });
  }
});

// How the web VoiceOver spec turns successive reads of VoiceOver's last
// phrase into what an action caused (newPhrases in vo/c08_vo_walks.js):
// only the before-action phrase left unchanged is dropped (Codex, round 4).
test.describe('the VoiceOver capture keeps speech that returns to the phrase before the action', () => {
  const before = 'Share trip Button';
  const named = `${TITLE} dialog with 4 items heading level 2 ${TITLE}`;

  test('a return to the before-action phrase after other speech is kept', () => {
    const heard = newPhrases(before, [before, before, named, named, before, before]);
    expect(heard).toEqual([named, before]);
    // And both judges see it.
    expect(judgeOpening('good-material', heard).verdict).toBe('wrong');
    expect(judgeWalk(heard, [MESSAGE, 'Cancel, button', 'Copy link, button']).verdict).toBe('wrong');
  });

  test('the before-action phrase left unchanged is dropped', () => {
    expect(newPhrases(before, [before, before])).toEqual([]);
    expect(newPhrases(before, [before, '', named, ''])).toEqual([named]);
  });

  test('the same speech still showing is one phrase; speech that changes back and forth is each', () => {
    expect(newPhrases('', [named, named, named])).toEqual([named]);
    expect(newPhrases('', [named, 'Cancel, button', named])).toEqual([named, 'Cancel, button', named]);
  });
});

// The records the spec logs (records in vo/c08_vo_walks.js): one per row of
// the transcript, each with a key of its own, what was heard first and the
// verdict after it, so that tool/voiceover_web.py, which keeps the last
// record per browser and key, keeps the speech (Codex, round 4; the
// generator's side is tool/test_voiceover_web_c08.py).
test.describe('the VoiceOver records keep the speech next to the verdicts', () => {
  const lines = records('chromium', 'good-material', {
    opened: ['A', 'B'], isShown: true, opening: { verdict: 'right', reason: 'named' },
    moves: ['C'], walk: { verdict: 'wrong', reason: 'never read: copy' },
    escaped: [], stillShown: false, after: { count: 'Closed: 1', focus: 'c08-good-material-open' },
  });

  test('one record per row, each with its own key', () => {
    const keys = lines.map((l) => l.match(/^C08VO (\S+) (\S+)(?: \[[^\]]*\])* \| (.*)$/).slice(1, 3).join(' '));
    expect(keys).toEqual([
      'chromium good-material-opened', 'chromium good-material-moves', 'chromium good-material-escape',
    ]);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test('each record holds the speech and its verdict', () => {
    expect(lines).toEqual([
      'C08VO chromium good-material-opened [verdict right] | A / B [shown: true] (right: named)',
      'C08VO chromium good-material-moves [verdict wrong] | C (wrong: never read: copy)',
      'C08VO chromium good-material-escape | (nothing new) [shown: false; Closed: 1; focus on c08-good-material-open]',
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
  test('withAttempt puts the attempt after the status, before the speech', () => {
    expect(withAttempt(movesRecord('chromium', 'good-material', [], { verdict: 'right', reason: 'r' }), 1))
      .toMatch(/^C08VO chromium good-material-moves \[verdict right\] \[attempt 2\] \| /);
  });
  test('an aborted attempt has a record of its own, with the error\'s first line', () => {
    expect(abortedRecord('chromium', 'good-material', new Error('no phrase\nat x')))
      .toBe('C08VO chromium good-material [aborted] | no phrase');
  });
});

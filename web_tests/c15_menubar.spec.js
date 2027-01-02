// L3 for C15 Menubar on web: what Chromium's accessibility tree says of the
// bar, its buttons and its items, which keys open it when the browser
// reports a Mac and when it reports Linux (accelerators depend on the
// platform), where keyboard focus goes in the open menus, and what a click
// with no pointer and the browser's Back do. Keyboard focus is read from
// document.activeElement after every key. Every check that a key did nothing
// looks again a second later, and shows in the same test that keys arrive.
// Then the web VoiceOver judge (vo/c15_vo_walks.js), on made-up phrases.
// Spec: docs/specs/C15-menubar.md. Runs against the release build in
// build/web.
import { test, expect } from '@playwright/test';
import { byId, technique } from './support/techniques.js';
import { ALL, EXPECTED, STOPS, isHint, judge, rowsOf } from './vo/c15_vo_walks.js';

const PLATFORMS = { mac: 'MacIntel', linux: 'Linux x86_64' };
const GOOD = ['good-shortcut', 'good-accelerators'];

const control = (page, slug, part) => byId(page, `c15-${slug}-${part}`);
const { open: openPage } = technique('C15', { ready: (page, slug) => control(page, slug, 'status'), settle: 600 });

/** Opens the example in a browser that reports `platform` ('mac' or 'linux'). */
async function open(page, slug, platform = 'mac') {
  await page.addInitScript((p) => Object.defineProperty(navigator, 'platform', { get: () => p }), PLATFORMS[platform]);
  await openPage(page, slug);
}

/** The element with DOM focus: 'back', a part of the example, 'outside', or what else it is. */
const stop = (page, slug) => page.evaluate((prefix) => {
  const e = document.activeElement;
  if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
  const id = e.closest('[flt-semantics-identifier]')?.getAttribute('flt-semantics-identifier');
  if (id && id.startsWith(prefix)) return id.slice(prefix.length);
  if (e.getAttribute('role') === 'button' && e.textContent.trim() === 'Back') return 'back';
  return `other: ${e.tagName} ${e.getAttribute('role') ?? ''} ${e.textContent.trim().slice(0, 30)}`;
}, `c15-${slug}-`);

/**
 * Presses `key`. With Alt the letter comes a little later, as a hand does
 * it: Flutter gives the letters their shortcuts in the frame after Alt goes
 * down, and a letter sent in the same moment was lost.
 */
async function press(page, key) {
  const letter = /^Alt\+(.)$/.exec(key)?.[1];
  if (!letter) return page.keyboard.press(key);
  await page.keyboard.down('Alt');
  await page.waitForTimeout(200);
  await page.keyboard.press(letter);
  await page.keyboard.up('Alt');
}

/** Presses `key` and waits for focus to be on `expected`. */
async function go(page, slug, key, expected) {
  await press(page, key);
  await expect.poll(() => stop(page, slug), { message: `${slug}: focus after ${key}` }).toBe(expected);
}

/** Presses each [key, stop] in turn. */
async function walk(page, slug, steps) {
  for (const [key, expected] of steps) await go(page, slug, key, expected);
}

/** The menus on the page, by an item of each. */
async function openMenus(page, slug) {
  const out = [];
  for (const [menu, item] of [['file', 'new'], ['export', 'pdf'], ['view', 'grid']]) {
    if (await control(page, slug, item).count()) out.push(menu);
  }
  return out;
}
const expectMenus = (page, slug, menus, message) => expect.poll(() => openMenus(page, slug), { message: `${slug}: ${message}` }).toEqual(menus);
const expectLast = (page, slug, command) => expect(control(page, slug, 'status')).toHaveText(`Last command: ${command}`);

/** Opens the example and tabs to Share: Back is the only stop before it. */
async function onShare(page, slug, platform) {
  await open(page, slug, platform);
  await walk(page, slug, [['Tab', 'back'], ['Tab', 'next']]);
}

/** As onShare, then F10: File is open, with focus on File. */
async function byF10(page, slug, platform) {
  await onShare(page, slug, platform);
  await go(page, slug, 'F10', 'file');
  await expectMenus(page, slug, ['file'], 'F10');
}

/** `key` leaves focus on `part` and the menus as they are, also a second later. */
async function nothing(page, slug, key, part, menus) {
  await press(page, key);
  await page.waitForTimeout(1000);
  expect(await stop(page, slug), `${slug}: focus after ${key}`).toBe(part);
  expect(await openMenus(page, slug), `${slug}: menus after ${key}`).toEqual(menus);
}

/**
 * A click opens File and Down goes to New: the keys arrive. The browser puts
 * DOM focus on File as the button goes down, before Flutter has opened the
 * menu, so this waits for the menu and a little more before the key.
 */
async function clickThenDown(page, slug) {
  await control(page, slug, 'file').click();
  await expectMenus(page, slug, ['file'], 'a click on File');
  await page.waitForTimeout(400);
  await go(page, slug, 'ArrowDown', 'new');
}

test.describe('what each example exposes (4.1.2)', () => {
  for (const slug of ALL) {
    test(`${slug}: a group named "Plan menus" of buttons, with no menu role and no aria-haspopup (FL-023, FL-775)`, async ({ page }) => {
      await open(page, slug);
      const noMenuRoles = async () => {
        expect(await page.locator('[role^=menu]').count()).toBe(0);
        expect(await page.locator('[aria-haspopup]').count()).toBe(0);
      };
      const bar = control(page, slug, 'bar');
      await expect(bar).toHaveAttribute('role', 'group');
      await expect(bar).toHaveAccessibleName('Plan menus');
      for (const [part, name] of [['file', 'File'], ['view', 'View']]) {
        const button = control(page, slug, part);
        await expect(button).toHaveRole('button');
        await expect(button).toHaveAccessibleName(name);
        await expect(button).toHaveAttribute('aria-expanded', 'false');
      }
      await noMenuRoles();

      await control(page, slug, 'file').click();
      await expectMenus(page, slug, ['file'], 'a click on File');
      await expect(control(page, slug, 'file')).toHaveAttribute('aria-expanded', 'true');
      for (const [part, name] of [['new', 'New'], ['export', 'Export'], ['print', 'Print'], ['close', 'Close']]) {
        await expect(control(page, slug, part)).toHaveRole('button');
        await expect(control(page, slug, part)).toHaveAccessibleName(name);
      }
      await expect(control(page, slug, 'export')).toHaveAttribute('aria-expanded', 'false');
      await expect(control(page, slug, 'close')).toHaveAttribute('aria-disabled', 'true');
      // A menu is not modal: the page behind it stays in the tree.
      await expect(control(page, slug, 'next')).toHaveCount(1);
      await noMenuRoles();

      // With a menu open the pointer opens the next one by coming to it; a
      // click would then close it.
      await control(page, slug, 'view').hover();
      await expectMenus(page, slug, ['view'], 'the pointer on View');
      await expect(control(page, slug, 'grid')).toHaveRole('checkbox');
      await expect(control(page, slug, 'grid')).toHaveAttribute('aria-checked', 'false');
      for (const [part, checked] of [['small', 'true'], ['large', 'false']]) {
        await expect(control(page, slug, part)).toHaveRole('radio');
        await expect(control(page, slug, part)).toHaveAttribute('aria-checked', checked);
      }
      await noMenuRoles();
    });
  }

  for (const slug of GOOD) {
    test(`${slug}: the page says which key opens the menus`, async ({ page }) => {
      await open(page, slug);
      await expect(control(page, slug, 'hint')).toHaveText('Press F10 to open the menus.');
    });
  }
});

for (const platform of Object.keys(PLATFORMS)) {
  test.describe(`the way in from the keyboard (2.1.1), the browser reporting ${platform}`, () => {
    for (const slug of ALL) {
      // FL-945: written to fail when the closed bar is a Tab stop.
      test(`${slug}: Tab goes past the closed bar (FL-945)`, async ({ page }) => {
        await onShare(page, slug, platform);
        await go(page, slug, 'Shift+Tab', 'back');
        expect(await openMenus(page, slug)).toEqual([]);
        // A whole round, and two stops more: Share, out of the page (twice),
        // and Back and Share again. Nothing else takes focus.
        const round = [];
        for (let i = 0; i < 5; i++) {
          await press(page, 'Tab');
          await page.waitForTimeout(300);
          round.push(await stop(page, slug));
        }
        expect(round).toEqual(['next', 'outside', 'outside', 'back', 'next']);
      });
    }

    for (const slug of GOOD) {
      test(`${slug}: F10 opens File with focus on it; F10 again closes it, and focus goes back to Share`, async ({ page }) => {
        await byF10(page, slug, platform);
        await go(page, slug, 'F10', 'next');
        await expectMenus(page, slug, [], 'F10 again');
      });

      test(`${slug}: F10 works before anything on the page has focus`, async ({ page }) => {
        await open(page, slug, platform);
        await go(page, slug, 'F10', 'file');
        await go(page, slug, 'ArrowDown', 'new');
      });
    }

    test(`good-accelerators: Alt and V ${platform === 'linux' ? 'opens View, and Alt and G chooses Grid' : 'does nothing; F10 does'}`, async ({ page }) => {
      const slug = 'good-accelerators';
      await onShare(page, slug, platform);
      if (platform === 'linux') {
        await go(page, slug, 'Alt+v', 'view');
        await expectMenus(page, slug, ['view'], 'Alt and V');
        await go(page, slug, 'Alt+g', 'next');
        await expectLast(page, slug, 'Grid on');
      } else {
        await nothing(page, slug, 'Alt+v', 'next', []);
        await go(page, slug, 'F10', 'file');
      }
    });

    // The defect: no key opens the bar. A click does.
    test('bad-no-shortcut: no key opens the menus; a click does', async ({ page }) => {
      const slug = 'bad-no-shortcut';
      await onShare(page, slug, platform);
      for (const key of ['F10', 'Alt+f', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) await nothing(page, slug, key, 'next', []);
      await clickThenDown(page, slug);
    });

    // The defect is seen with the browser reporting a Mac. With Linux Alt
    // and F opens the bar, which shows that the keys are the example's own.
    test(`bad-accelerators-only: ${platform === 'mac' ? 'no key opens the menus' : 'Alt and F opens File'}`, async ({ page }) => {
      const slug = 'bad-accelerators-only';
      await onShare(page, slug, platform);
      await nothing(page, slug, 'F10', 'next', []);
      if (platform === 'linux') {
        await go(page, slug, 'Alt+f', 'file');
        await expectMenus(page, slug, ['file'], 'Alt and F');
      } else {
        await nothing(page, slug, 'Alt+f', 'next', []);
        await clickThenDown(page, slug);
      }
    });
  });
}

test.describe('the keyboard in the open menus', () => {
  for (const slug of GOOD) {
    test(`${slug}: Left and Right go along the bar and round, opening each menu`, async ({ page }) => {
      await byF10(page, slug);
      for (const [key, menu] of [['ArrowRight', 'view'], ['ArrowRight', 'file'], ['ArrowLeft', 'view'], ['ArrowLeft', 'file']]) {
        await go(page, slug, key, menu);
        await expectMenus(page, slug, [menu], key);
      }
    });

    test(`${slug}: Down and Up in a menu, past the disabled Close (FL-949); Right into a menu in a menu, Left out of it, and Right to the next menu of the bar`, async ({ page }) => {
      await byF10(page, slug);
      await walk(page, slug, [
        ['ArrowDown', 'new'], ['ArrowDown', 'export'], ['ArrowDown', 'print'], ['ArrowDown', 'print'], ['ArrowUp', 'export'],
        ['ArrowRight', 'pdf'], ['ArrowDown', 'text'], ['ArrowLeft', 'export'], ['ArrowUp', 'new'], ['ArrowRight', 'view'],
      ]);
      await expectMenus(page, slug, ['view'], 'Right from New');
    });

    for (const key of ['Enter', 'Space']) {
      test(`${slug}: ${key} chooses an item, a checkbox item and a radio item, and focus goes back to Share`, async ({ page }) => {
        await byF10(page, slug);
        await walk(page, slug, [['ArrowDown', 'new'], [key, 'next']]);
        await expectLast(page, slug, 'New');
        await walk(page, slug, [['F10', 'file'], ['ArrowRight', 'view'], ['ArrowDown', 'grid'], [key, 'next']]);
        await expectLast(page, slug, 'Grid on');
        await expectMenus(page, slug, [], `${key} on Grid`);
        await walk(page, slug, [['F10', 'file'], ['ArrowRight', 'view'], ['ArrowDown', 'grid'], ['ArrowDown', 'small'], ['ArrowDown', 'large'], [key, 'next']]);
        await expectLast(page, slug, 'Large');
      });
    }

    test(`${slug}: Escape closes every menu, from a menu in a menu too, and focus goes back to Share (FL-948)`, async ({ page }) => {
      await byF10(page, slug);
      await walk(page, slug, [['ArrowDown', 'new'], ['ArrowDown', 'export'], ['ArrowRight', 'pdf'], ['Escape', 'next']]);
      await expectMenus(page, slug, [], 'Escape');
      await expectLast(page, slug, 'none');
    });

    test(`${slug}: Tab stays in the bar and in a menu (FL-781); Home and End do nothing (FL-782)`, async ({ page }) => {
      await byF10(page, slug);
      await walk(page, slug, [['Tab', 'view'], ['Tab', 'file'], ['ArrowDown', 'new'], ['Tab', 'export'], ['Tab', 'print'], ['Tab', 'new']]);
      for (const key of ['End', 'Home']) await nothing(page, slug, key, 'new', ['file']);
      await go(page, slug, 'ArrowDown', 'export');
    });
  }
});

test.describe('a screen reader\'s click, and Back', () => {
  for (const slug of ALL) {
    test(`${slug}: a click with no pointer opens File with focus on it, opens Export, and chooses an item`, async ({ page }) => {
      await open(page, slug);
      const click = (part) => control(page, slug, part).evaluate((e) => e.click());
      await click('file');
      await expect.poll(() => stop(page, slug)).toBe('file');
      await click('export');
      await expectMenus(page, slug, ['file', 'export'], 'a click on Export');
      await click('text');
      await expectLast(page, slug, 'Plain text');
      await expectMenus(page, slug, [], 'a click on Plain text');
    });

    test(`${slug}: the browser's Back leaves the page with a menu open (FL-481)`, async ({ page }) => {
      await open(page, slug);
      await control(page, slug, 'file').click();
      await expectMenus(page, slug, ['file'], 'a click');
      await page.goBack();
      await expect(control(page, slug, 'status')).toHaveCount(0);
    });
  }
});

// The judge of the web VoiceOver walk, on made-up phrases. Nothing here was
// heard: the walk has not been recorded.
test.describe('the web VoiceOver judge', () => {
  test('every row of every example: its own phrases are right, with and without a hint; other speech, and silence, are not', () => {
    for (const slug of ALL) {
      for (const row of rowsOf(slug)) {
        for (const list of EXPECTED[slug][row]) {
          expect(judge(slug, row, list).verdict, `${slug} ${row} ${list}`).toBe('right');
          expect(judge(slug, row, [...list, 'You are currently on a button, inside of web content.']).verdict).toBe('right');
          expect(judge(slug, row, [...list, 'File menu item']).verdict, `${slug} ${row} with a role Flutter does not give`).toBe('wrong');
        }
        if (EXPECTED[slug][row].every((l) => l.length)) expect(judge(slug, row, []).verdict, `${slug} ${row} silent`).toBe('wrong');
      }
    }
  });

  test('right words with the wrong focus or the wrong menus are wrong', () => {
    expect(judge('good-shortcut', 'new', ['New button'], { ...STOPS.new, focus: 'file' }).verdict).toBe('wrong');
    expect(judge('good-shortcut', 'escape', ['Share button'], { ...STOPS.escape, menus: 'file' }).verdict).toBe('wrong');
    expect(judge('bad-no-shortcut', 'f10', [], STOPS.f10).verdict).toBe('wrong');
  });

  test('a hint alone is incomplete where speech is expected; it is no speech', () => {
    const hint = 'To click this button, press Control-Option-Space.';
    expect(isHint(hint)).toBe(true);
    expect(isHint('New button')).toBe(false);
    expect(judge('good-shortcut', 'new', [hint]).verdict).toBe('incomplete');
  });
});

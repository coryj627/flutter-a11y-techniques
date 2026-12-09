// L3 for C14 Menu and menu button on web: what each example's button, menu
// and items are, where keyboard focus goes when the menu opens and while it
// is open, and what Escape, a choice, a click and the browser's Back do.
// Keyboard focus is read from document.activeElement after every key; every
// check that a key did nothing reads the menu and the stop again a second
// later, and shows in the same test that keys arrive.
// Spec: docs/specs/C14-menu-button.md. Runs against the release build in
// build/web.
import { test, expect } from '@playwright/test';
import { byId } from './support/techniques.js';
import { openExample } from './support/techniques.js';
import {
  ITEMS, SCREEN, focusAfterEscape, item, judgeButton, judgeOpening, judgeReturn, judgeWalk, newPhrases, readsScreen, records, sort,
  speech, stateProblem, walkOrder,
} from './vo/c14_vo_walks.js';

const good = ['good-anchor', 'good-popup', 'good-cupertino'];
const all = [...good, 'bad-no-autofocus', 'bad-popup-child'];
// The examples whose menu is a PopupMenuButton's route.
const popups = ['good-popup', 'bad-popup-child'];
// The examples whose menu is an anchor's overlay.
const anchors = ['good-anchor', 'good-cupertino', 'bad-no-autofocus'];

const control = (page, slug, part) => byId(page, `c14-${slug}-${part}`);
const lower = (choice) => choice.toLowerCase();

/** Opens the example, from about:blank, and waits for its status line. */
const open = (page, slug) => openExample(page, 'C14', slug, control(page, slug, 'status'));

/**
 * Names the element that has DOM focus: 'back', a part of the example
 * ('next', 'open', 'name', 'date', 'size'), 'outside' when focus is on no
 * element of the page's content (the body, or the Flutter view itself), or
 * a description of anything else.
 */
const stop = (page, slug) => page.evaluate((prefix) => {
  const e = document.activeElement;
  if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
  const owner = e.closest('[flt-semantics-identifier]');
  const id = owner?.getAttribute('flt-semantics-identifier');
  if (id && id.startsWith(prefix)) return id.slice(prefix.length);
  if (e.getAttribute('role') === 'button' && e.textContent.trim() === 'Back') return 'back';
  return `other: ${e.tagName} ${e.getAttribute('role') ?? ''} ${e.textContent.trim().slice(0, 30)}`;
}, `c14-${slug}-`);

async function press(page, key) {
  await page.keyboard.press(key);
  // Flutter moves DOM focus on the next frame.
  await page.waitForTimeout(400);
}

/** Presses `key` `n` times and names the stop after each. */
async function keys(page, slug, n, key = 'Tab') {
  const stops = [];
  for (let i = 0; i < n; i++) {
    await press(page, key);
    stops.push(await stop(page, slug));
  }
  return stops;
}

/** The menu is on the page (its three items), or gone. */
async function expectShown(page, slug, shown) {
  for (const choice of ITEMS) {
    await expect(control(page, slug, lower(choice)), choice).toHaveCount(shown ? 1 : 0);
  }
}

/** Opens the example and tabs to Sort (Back and Share first). */
async function tabToSort(page, slug) {
  await open(page, slug);
  expect(await keys(page, slug, 3)).toEqual(['back', 'next', 'open']);
}

/** Opens the example, tabs to Sort, and presses `key`: the menu must show. */
async function showByKeyboard(page, slug, key = 'Enter') {
  await tabToSort(page, slug);
  await press(page, key);
  await expectShown(page, slug, true);
}

/** Expects the menu closed on the example's page, the list sorted by `sortedBy`, and DOM focus on Sort. */
async function expectClosed(page, slug, sortedBy = 'Name', { focus = 'open' } = {}) {
  await expectShown(page, slug, false);
  await expect(control(page, slug, 'status')).toHaveText(`Sorted by: ${sortedBy}`);
  if (focus) await expect.poll(() => stop(page, slug)).toBe(focus);
}

/** Expects the menu still shown a second later, with nothing chosen. */
async function expectStillShown(page, slug) {
  await page.waitForTimeout(1000);
  await expectShown(page, slug, true);
}

test.describe('what each example exposes (4.1.2)', () => {
  for (const slug of all) {
    test(`${slug}: Sort, the menu and its items`, async ({ page }) => {
      await open(page, slug);
      const button = control(page, slug, 'open');
      await expect(button).toHaveRole('button');
      await expect(button).toHaveAccessibleName(slug === 'bad-popup-child' ? 'Show menu Sort' : 'Sort');
      // No widget says its button opens a menu (FL-775).
      await expect(button).not.toHaveAttribute('aria-haspopup');
      // A PopupMenuButton's button is collapsed; an anchor's has no state (FL-776).
      if (popups.includes(slug)) await expect(button).toHaveAttribute('aria-expanded', 'false');
      else await expect(button).not.toHaveAttribute('aria-expanded');
      await expectShown(page, slug, false);
      await button.click();
      await expectShown(page, slug, true);
      for (const choice of ITEMS) {
        const it = control(page, slug, lower(choice));
        await expect(it).toHaveAccessibleName(choice);
        await expect(it).not.toHaveAttribute('aria-haspopup');
        // PopupMenuItem is a menu item; MenuItemButton and CupertinoMenuItem are buttons (FL-776).
        await expect(it).toHaveRole(popups.includes(slug) ? 'menuitem' : 'button');
      }
      if (popups.includes(slug)) {
        await expect(page.getByRole('menu')).toHaveCount(1);
        // The menu is a route: the page under it, Sort with it, leaves the
        // tree, so aria-expanded is never true (FL-777).
        await expect(button).toHaveCount(0);
        await expect(control(page, slug, 'status')).toHaveCount(0);
      } else {
        await expect(page.getByRole('menu')).toHaveCount(0);
        await expect(page.getByRole('menuitem')).toHaveCount(0);
        await expect(button).not.toHaveAttribute('aria-expanded');
        await expect(button).not.toHaveAttribute('aria-haspopup');
      }
    });
  }
});

test.describe('the keyboard (2.1.1)', () => {
  // good-anchor: every key of the APG pattern but Home, End and Tab.
  for (const key of ['Enter', 'Space']) {
    test(`good-anchor: ${key} opens the menu on its first item; Down and Up move`, async ({ page }) => {
      const slug = 'good-anchor';
      await showByKeyboard(page, slug, key);
      await expect.poll(() => stop(page, slug)).toBe('name');
      expect(await keys(page, slug, 3, 'ArrowDown')).toEqual(['date', 'size', 'size']);
      expect(await keys(page, slug, 3, 'ArrowUp')).toEqual(['date', 'name', 'name']);
    });
  }

  // good-cupertino: Enter does not press a CupertinoButton on the web
  // (FL-002), so it does not open the menu. Then, on the same page, the
  // positive control: Space opens it on its first item.
  test('good-cupertino: Enter does not open the menu (FL-002); Space opens it on its first item', async ({ page }) => {
    const slug = 'good-cupertino';
    await tabToSort(page, slug);
    await press(page, 'Enter');
    await page.waitForTimeout(1000);
    await expectShown(page, slug, false);
    expect(await stop(page, slug)).toBe('open');
    await press(page, 'Space');
    await expectShown(page, slug, true);
    await expect.poll(() => stop(page, slug)).toBe('name');
    expect(await keys(page, slug, 2, 'ArrowDown')).toEqual(['date', 'size']);
    expect(await keys(page, slug, 2, 'ArrowUp')).toEqual(['date', 'name']);
  });

  for (const slug of ['good-anchor', 'good-cupertino']) {
    test(`${slug}: Enter on an item chooses it, and focus goes back to Sort`, async ({ page }) => {
      await showByKeyboard(page, slug, 'Space');
      expect(await keys(page, slug, 1, 'ArrowDown')).toEqual(['date']);
      await press(page, 'Enter');
      await expectClosed(page, slug, 'Date');
    });

    test(`${slug}: Space on an item chooses it`, async ({ page }) => {
      await showByKeyboard(page, slug, 'Space');
      expect(await keys(page, slug, 2, 'ArrowDown')).toEqual(['date', 'size']);
      await press(page, 'Space');
      await expectClosed(page, slug, 'Size');
    });

    test(`${slug}: Escape closes the menu, and focus goes back to Sort`, async ({ page }) => {
      await showByKeyboard(page, slug, 'Space');
      expect(await keys(page, slug, 1, 'ArrowDown')).toEqual(['date']);
      await press(page, 'Escape');
      await expectClosed(page, slug);
    });

    // APG: Tab leaves the menu and closes it. Here it moves between the
    // items, and the menu stays open (FL-781).
    test(`${slug}: Tab stays in the open menu (FL-781)`, async ({ page }) => {
      await showByKeyboard(page, slug, 'Space');
      await expect.poll(() => stop(page, slug)).toBe('name');
      expect(await keys(page, slug, 2)).toEqual(['date', 'size']);
      await expectStillShown(page, slug);
    });
  }

  // APG: Home and End move to the first and last item. In MenuAnchor's
  // menu they do nothing (FL-782). The positive control: Down still moves.
  test('good-anchor: Home and End do nothing (FL-782)', async ({ page }) => {
    const slug = 'good-anchor';
    await showByKeyboard(page, slug);
    expect(await keys(page, slug, 1, 'ArrowDown')).toEqual(['date']);
    expect(await keys(page, slug, 1, 'End')).toEqual(['date']);
    expect(await keys(page, slug, 1, 'Home')).toEqual(['date']);
    expect(await keys(page, slug, 1, 'ArrowDown')).toEqual(['size']);
  });

  // PopupMenuButton's menu on the web: Enter opens it with DOM focus on no
  // item (FL-780), and the arrow keys do nothing (FL-779): they are the
  // web's scroll keys, and the menu has no shortcuts of its own. Then, on
  // the same page, the positive control: Tab reaches the items.
  for (const slug of popups) {
    test(`${slug}: Enter opens the menu on no item, the arrow keys do nothing (FL-779, FL-780), Tab reaches the items`, async ({ page }) => {
      await showByKeyboard(page, slug);
      expect(await stop(page, slug)).toBe('outside');
      expect(await keys(page, slug, 2, 'ArrowDown')).toEqual(['outside', 'outside']);
      expect(await keys(page, slug, 1, 'ArrowUp')).toEqual(['outside']);
      await expectStillShown(page, slug);
      expect(await keys(page, slug, 2)).toEqual(['name', 'date']);
      expect(await keys(page, slug, 1, 'ArrowDown')).toEqual(['date']);
      // Tab stays in the open menu (FL-781).
      expect(await keys(page, slug, 1)).toEqual(['size']);
      await expectStillShown(page, slug);
    });

    test(`${slug}: Enter on an item chooses it, and focus goes back to Sort`, async ({ page }) => {
      await showByKeyboard(page, slug);
      expect(await keys(page, slug, 2)).toEqual(['name', 'date']);
      await press(page, 'Enter');
      await expectClosed(page, slug, 'Date');
    });

    test(`${slug}: Space on an item chooses it`, async ({ page }) => {
      await showByKeyboard(page, slug, 'Space');
      expect(await keys(page, slug, 3)).toEqual(['name', 'date', 'size']);
      await press(page, 'Space');
      await expectClosed(page, slug, 'Size');
    });

    test(`${slug}: Escape closes the menu, and focus goes back to Sort`, async ({ page }) => {
      await showByKeyboard(page, slug);
      expect(await keys(page, slug, 1)).toEqual(['name']);
      await press(page, 'Escape');
      await expectClosed(page, slug);
    });
  }

  // The defect. Enter and Space open the menu and leave DOM focus on Sort
  // (FL-778); the positive control, in the same test: Escape from Sort
  // closes it. On the web, unlike Android and iOS, keys then reach the
  // items by the page: Down from Sort goes to them, as the menu is what is
  // below Sort on this screen (in the probe, with a button below, Down went
  // to that button), and so does the browser's Tab. Escape from an item
  // closes the menu, but DOM focus is then on nothing of the page.
  for (const key of ['Enter', 'Space']) {
    test(`bad-no-autofocus: ${key} leaves focus on Sort (FL-778); on the web Down then reaches the items below it`, async ({ page }) => {
      const slug = 'bad-no-autofocus';
      await showByKeyboard(page, slug, key);
      expect(await stop(page, slug)).toBe('open');
      await expectStillShown(page, slug);
      expect(await stop(page, slug)).toBe('open');
      await press(page, 'Escape');
      await expectClosed(page, slug);
      await press(page, key);
      await expectShown(page, slug, true);
      expect(await keys(page, slug, 3, 'ArrowDown')).toEqual(['name', 'date', 'size']);
    });
  }

  test('bad-no-autofocus: on the web Tab from Sort reaches the items, and Escape from there loses focus', async ({ page }) => {
    const slug = 'bad-no-autofocus';
    await showByKeyboard(page, slug);
    expect(await keys(page, slug, 3)).toEqual(['name', 'date', 'size']);
    await press(page, 'Escape');
    await expectClosed(page, slug, 'Name', { focus: 'outside' });
  });

  // FL-778: once focus has left Sort, Escape closes nothing.
  test('bad-no-autofocus: Escape from Share leaves the menu open', async ({ page }) => {
    const slug = 'bad-no-autofocus';
    await showByKeyboard(page, slug);
    expect(await keys(page, slug, 1, 'Shift+Tab')).toEqual(['next']);
    await press(page, 'Escape');
    await expectStillShown(page, slug);
  });
});

test.describe('the pointer', () => {
  for (const slug of all) {
    test(`${slug}: a click on an item chooses it and closes the menu`, async ({ page }) => {
      await open(page, slug);
      await control(page, slug, 'open').click();
      await expectShown(page, slug, true);
      await control(page, slug, 'date').click();
      await expectClosed(page, slug, 'Date', { focus: null });
    });
  }
});

// The browser's Back, as the history event it makes (page.goBack()), which
// Flutter's web engine answers with popRoute (I08).
test.describe('the browser\'s Back (the history event)', () => {
  for (const slug of popups) {
    test(`${slug}: history back closes the menu and the screen stays`, async ({ page }) => {
      await showByKeyboard(page, slug);
      await page.goBack({ waitUntil: 'commit' });
      await expectClosed(page, slug);
      expect(page.url()).toMatch(new RegExp(`#/t/C14/${slug}$`));
    });
  }

  // An anchor's menu is not a route: history back leaves the example's
  // screen, with the menu open, for the technique's (FL-481).
  for (const slug of anchors) {
    test(`${slug}: history back leaves the screen with the menu open (FL-481)`, async ({ page }) => {
      await showByKeyboard(page, slug, 'Space');
      await page.goBack({ waitUntil: 'commit' });
      await expect(page.getByRole('heading', { name: 'Menu and menu button', level: 1 })).toBeVisible();
      await expect(control(page, slug, 'status')).toHaveCount(0);
      await expectShown(page, slug, false);
      expect(page.url()).toMatch(/#\/t\/C14$/);
    });
  }
});

// The texts the VoiceOver judge counts as the screen around the menu
// (SCREEN in vo/c14_vo_walks.js) are the screen's own: each is on the page
// of an example, so that a change to the screen is caught here; and none
// of the menu's own texts, nor Sort, is counted as the screen's.
test.describe('the VoiceOver judge\'s texts of the screen are the screen\'s', () => {
  const texts = (page) => page.evaluate(() => [...document.querySelectorAll('body *')]
    .flatMap((e) => [e.getAttribute('aria-label'), e.textContent])
    .filter((t) => t && t.trim()).map((t) => t.replace(/\s+/g, ' ').trim()));
  test('every text of the list is on an example screen', async ({ page }) => {
    const seen = [];
    for (const slug of all) {
      await open(page, slug);
      await expect(page.getByRole('heading', { level: 1 }), `${slug}: its level-1 heading`).toHaveCount(1);
      seen.push(...(await texts(page)));
    }
    const titles = SCREEN.filter((re) => /(?:MenuAnchor|PopupMenuButton) /.test(re.source));
    expect(titles).toHaveLength(all.length);
    for (const re of SCREEN.filter((r) => !/heading level 1/.test(r.source))) {
      expect(seen.some((t) => re.test(t)), `${re} on an example screen`).toBe(true);
    }
  });

  test('the menu\'s texts and Sort are not the screen\'s', () => {
    for (const p of ['Name, button', 'Date, menu item', 'Size', 'Sort, button', 'Sort, collapsed, button', 'Show menu Sort, collapsed, button', 'menu']) {
      expect(readsScreen(p), p).toBe(false);
    }
    expect(readsScreen('Sorted by: Name')).toBe(true);
    expect(readsScreen('Share, button')).toBe(true);
  });
});

// How the web VoiceOver spec judges what VoiceOver says (vo/c14_vo_walks.js),
// on made-up phrases in VoiceOver's forms: each judge must refuse unrelated
// speech, stale speech, a missing return announcement and an empty walk,
// and take the right speech, its positive control.
const HINT = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space.';
const CLICK = 'To click this button, press Control-Option-Space.';

test.describe('the VoiceOver judge on Sort', () => {
  const cases = [
    // The positive controls.
    ['good-anchor', ['Sort, button'], 'right'],
    ['good-anchor', ['Sort, button', HINT], 'right'],
    ['good-cupertino', ['Sort, button'], 'right'],
    ['good-popup', ['Sort, collapsed, button'], 'right'],
    ['bad-popup-child', ['Show menu Sort, collapsed, button'], 'right'],
    // Nothing said, or a hint alone.
    ['good-anchor', [], 'wrong'],
    ['good-anchor', [HINT], 'wrong'],
    // A state where there is none, or the wrong one.
    ['good-anchor', ['Sort, collapsed, button'], 'wrong'],
    ['good-popup', ['Sort, button'], 'wrong'],
    ['good-popup', ['Sort, expanded, button'], 'wrong'],
    ['good-popup', ['Sort, collapsed, button', 'expanded'], 'wrong'],
    // No role, or the name of another example.
    ['good-anchor', ['Sort'], 'wrong'],
    ['bad-popup-child', ['Sort, collapsed, button'], 'wrong'],
    // The screen around it, or the menu.
    ['good-anchor', ['Share, button'], 'wrong'],
    ['good-anchor', ['Back, button', 'Sort, button'], 'wrong'],
    ['good-anchor', ['Sort, button', 'Name, button'], 'wrong'],
    // Said to open a menu, which no widget gives (FL-775): written to fail
    // when Flutter gives it.
    ['good-anchor', ['Sort, menu pop-up button'], 'wrong'],
    ['good-popup', ['Sort, collapsed, pop-up button'], 'wrong'],
  ];
  for (const [slug, phrases, verdict] of cases) {
    test(`${slug}, ${JSON.stringify(phrases)}: ${verdict}`, () => {
      expect(judgeButton(slug, phrases).verdict).toBe(verdict);
    });
  }
});

test.describe('the VoiceOver judge of what is said as the menu opens', () => {
  const cases = [
    // The positive controls.
    ['good-anchor', ['Name, button'], 'right'],
    ['good-cupertino', ['Name, button', HINT], 'right'],
    ['good-popup', ['menu'], 'right'],
    ['good-popup', ['Name, menu item'], 'right'],
    ['bad-popup-child', ['menu', 'Name, menu item'], 'right'],
    ['bad-no-autofocus', [], 'right'],
    ['bad-no-autofocus', ['Sort, button'], 'right'],
    // Nothing said, or a hint alone, where focus moved.
    ['good-anchor', [], 'wrong'],
    ['good-anchor', [HINT], 'wrong'],
    ['good-popup', [], 'wrong'],
    // The item without its role, or with a role it does not have (FL-776).
    ['good-anchor', ['Name'], 'wrong'],
    ['good-anchor', ['Name, menu item'], 'wrong'],
    ['good-popup', ['Name, button'], 'wrong'],
    // Another item, or two in one phrase.
    ['good-anchor', ['Date, button'], 'wrong'],
    ['good-anchor', ['Name, button Date, button'], 'wrong'],
    // The screen around the menu, or Sort, stale.
    ['good-anchor', ['Name, button', 'Share, button'], 'wrong'],
    ['good-anchor', ['Sort, button', 'Name, button'], 'wrong'],
    ['good-popup', ['Sort, collapsed, button', 'menu'], 'wrong'],
    ['good-popup', ['Sorted by: Name'], 'wrong'],
    // A state word, where Sort has none or has left the page.
    ['good-anchor', ['expanded', 'Name, button'], 'wrong'],
    ['good-popup', ['menu', 'expanded'], 'wrong'],
    // bad-no-autofocus: an item read where focus stays on Sort, or speech
    // that is not Sort.
    ['bad-no-autofocus', ['Name, button'], 'wrong'],
    ['bad-no-autofocus', ['Share, button'], 'wrong'],
    ['bad-no-autofocus', ['expanded'], 'wrong'],
  ];
  for (const [slug, phrases, verdict] of cases) {
    test(`${slug}, ${JSON.stringify(phrases)}: ${verdict}`, () => {
      expect(judgeOpening(slug, phrases).verdict).toBe(verdict);
    });
  }
});

test.describe('the VoiceOver judge of the moves through the menu', () => {
  // `moves` holds one array per move, each move's phrases kept apart.
  const cases = [
    // The positive controls.
    ['good-anchor', [['Date, button'], ['Size, button']], 'right'],
    ['good-cupertino', [['Date, button', HINT], ['Size, button']], 'right'],
    ['bad-no-autofocus', [['Name, button'], ['Date, button']], 'right'],
    ['good-popup', [['Name, menu item'], ['Date, menu item']], 'right'],
    ['bad-popup-child', [['Name, menu item, 1 of 3'], ['Date, menu item, 2 of 3']], 'right'],
    // The empty walk, and a move that said nothing.
    ['good-anchor', [], 'wrong'],
    ['good-anchor', [[], []], 'wrong'],
    ['good-anchor', [[HINT], ['Size, button']], 'wrong'],
    ['good-anchor', [['Date, button']], 'wrong'],
    // A stuck, reversed, or merged walk.
    ['good-anchor', [['Date, button'], ['Date, button']], 'wrong'],
    ['good-anchor', [['Size, button'], ['Date, button']], 'wrong'],
    ['good-anchor', [['Date, button Size, button'], ['Size, button']], 'wrong'],
    ['good-anchor', [['Date, button', 'Size, button'], ['Size, button']], 'wrong'],
    // The wrong role (FL-776).
    ['good-anchor', [['Date, menu item'], ['Size, menu item']], 'wrong'],
    ['good-popup', [['Name, button'], ['Date, button']], 'wrong'],
    ['good-anchor', [['Date'], ['Size']], 'wrong'],
    // Off the menu, onto the screen or Sort.
    ['good-anchor', [['Date, button'], ['Size, button', 'Share, button']], 'wrong'],
    ['bad-no-autofocus', [['Sort, button'], ['Name, button']], 'wrong'],
    ['good-popup', [['Name, menu item'], ['Dismiss menu, button', 'Back, button']], 'wrong'],
    // A state word.
    ['good-anchor', [['Date, button', 'collapsed'], ['Size, button']], 'wrong'],
  ];
  for (const [slug, moves, verdict] of cases) {
    test(`${slug}, ${JSON.stringify(moves)}: ${verdict}`, () => {
      expect(judgeWalk(slug, moves).verdict).toBe(verdict);
    });
  }
});

test.describe('the VoiceOver judge of the return after Escape', () => {
  const cases = [
    // The positive controls.
    ['good-anchor', ['Sort, button'], 'right'],
    ['good-popup', ['Sort, collapsed, button'], 'right'],
    ['bad-popup-child', ['Show menu Sort, collapsed, button'], 'right'],
    ['bad-no-autofocus', ['Sort, button', HINT], 'right'],
    // bad-no-autofocus: DOM focus left the page with the menu (FL-778).
    ['bad-no-autofocus', [], 'right'],
    ['bad-no-autofocus', ['Date, button'], 'wrong'],
    ['bad-no-autofocus', ['Share, button'], 'wrong'],
    ['bad-no-autofocus', ['expanded'], 'wrong'],
    // A missing return announcement.
    ['good-anchor', [], 'wrong'],
    ['good-anchor', [HINT], 'wrong'],
    ['good-popup', ['collapsed'], 'wrong'],
    // Stale speech: the menu, gone.
    ['good-anchor', ['Date, button'], 'wrong'],
    ['good-anchor', ['Date, button', 'Sort, button'], 'wrong'],
    // A wrong state.
    ['good-anchor', ['Sort, collapsed, button'], 'wrong'],
    ['good-popup', ['Sort, expanded, button'], 'wrong'],
    ['good-popup', ['Sort, collapsed, button', 'expanded'], 'wrong'],
    // Unrelated speech.
    ['good-anchor', ['Back, button'], 'wrong'],
    ['good-anchor', ['Sort, button', 'Share, button'], 'wrong'],
  ];
  for (const [slug, phrases, verdict] of cases) {
    test(`${slug}, ${JSON.stringify(phrases)}: ${verdict}`, () => {
      expect(judgeReturn(slug, phrases).verdict).toBe(verdict);
    });
  }
});

test.describe('the VoiceOver judges take out only the hint sentences', () => {
  const NOTE = 'Claude, A notification, group To open the notifications menu, press Control-Option-N.';
  test('speech keeps what is around a hint, and drops hints alone and notifications', () => {
    expect(speech(`Sort, button. ${CLICK}`)).toBe('Sort, button.');
    expect(speech(HINT)).toBe('');
    expect(speech('You are currently in a group. To exit this group, press Control-Option-Shift-Up Arrow.')).toBe('');
    expect(speech(NOTE)).toBe('');
  });

  test("a hint's button is not an item's or Sort's role", () => {
    expect(item(`Name. ${CLICK}`, 'good-anchor', 'Name')).toBe(false);
    expect(item(`Name, button. ${CLICK}`, 'good-anchor', 'Name')).toBe(true);
    expect(sort(`Sort. ${CLICK}`, 'good-anchor', null)).toBe(false);
  });

  const cases = [
    ['button: expanded before a hint', () => judgeButton('good-popup', [`Sort, expanded, button. ${CLICK}`]), 'wrong'],
    ['button: a notification is left out', () => judgeButton('good-anchor', ['Sort, button', NOTE]), 'right'],
    ['opening: Name with its hint in the same phrase', () => judgeOpening('good-anchor', [`Name, button. ${CLICK}`]), 'right'],
    ['opening: Sort before a hint', () => judgeOpening('good-anchor', ['Name, button', `Sort, button. ${CLICK}`]), 'wrong'],
    ['walk: the right speech with hints after it', () => judgeWalk('good-anchor', [[`Date, button. ${CLICK}`], ['Size, button', HINT]]), 'right'],
    ['walk: Sort before a hint', () => judgeWalk('good-anchor', [['Date, button', `Sort, button. ${CLICK}`], ['Size, button']]), 'wrong'],
    ['return: the menu before a hint', () => judgeReturn('good-anchor', ['Sort, button', `Date, button. ${CLICK}`]), 'wrong'],
  ];
  for (const [name, judge, verdict] of cases) {
    test(`${name}: ${verdict}`, () => {
      expect(judge().verdict).toBe(verdict);
    });
  }

  test('a state word is found in every phrase, not only on Sort', () => {
    expect(stateProblem(['expanded'], null)).not.toBeNull();
    expect(stateProblem(['collapsed'], 'collapsed')).toBeNull();
    expect(stateProblem(['You are currently on a button, inside of web content.'], null)).toBeNull();
  });

  test('only bad-no-autofocus may end with DOM focus off the page', () => {
    expect(focusAfterEscape('good-anchor')).toEqual(['open']);
    expect(focusAfterEscape('good-popup')).toEqual(['open']);
    expect(focusAfterEscape('bad-no-autofocus')).toEqual(['open', 'outside']);
  });

  test('each example walks the items its menu lets it reach', () => {
    expect(walkOrder('good-anchor')).toEqual(['Date', 'Size']);
    expect(walkOrder('good-popup')).toEqual(['Name', 'Date']);
    expect(walkOrder('bad-no-autofocus')).toEqual(['Name', 'Date']);
  });
});

// How the web VoiceOver spec turns successive reads of VoiceOver's last
// phrase into what an action caused: only the before-action phrase left
// unchanged is dropped.
test.describe('the VoiceOver capture keeps speech that returns to the phrase before the action', () => {
  const before = 'Sort, button';
  test('a return to the before-action phrase after other speech is kept, and judged', () => {
    const heard = newPhrases(before, [before, 'Name, button', 'Name, button', before, before]);
    expect(heard).toEqual(['Name, button', before]);
    expect(judgeOpening('good-anchor', heard).verdict).toBe('wrong');
  });
  test('the before-action phrase left unchanged is dropped', () => {
    expect(newPhrases(before, [before, before])).toEqual([]);
    expect(newPhrases(before, [before, '', 'Name, button', ''])).toEqual(['Name, button']);
    expect(judgeReturn('good-anchor', newPhrases(before, [before])).verdict).toBe('wrong');
  });
});

// The records the spec logs: one per row of the transcript, each with a key
// of its own, what was heard first and the verdict after it.
test.describe('the VoiceOver records keep the speech next to the verdicts', () => {
  const lines = records('chromium', 'good-anchor', {
    button: ['A'], onButton: { verdict: 'right', reason: 'b' },
    opened: ['C'], isShown: true, focus: 'name', opening: { verdict: 'right', reason: 'd' },
    moves: [['M1', 'M2'], []], walk: { verdict: 'wrong', reason: 'e' },
    escaped: ['F'], after: { ok: true, status: 'Sorted by: Name', focus: 'open' }, back: { verdict: 'right', reason: 'h' },
  });
  test('one record per row, in the form tool/voiceover_web.py reads', () => {
    expect(lines).toEqual([
      'C14VO chromium good-anchor-button | A (right: b)',
      'C14VO chromium good-anchor-opened | C [shown: true; focus on name] (right: d)',
      'C14VO chromium good-anchor-moves | move 1: M1 / M2; move 2: (nothing new) (wrong: e)',
      'C14VO chromium good-anchor-escape | F [closed; Sorted by: Name; focus on open] (right: h)',
    ]);
  });
});

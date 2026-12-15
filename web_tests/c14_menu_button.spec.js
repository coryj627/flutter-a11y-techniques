// L3 for C14 Menu and menu button on web: what each example's button, menu
// and items are, where keyboard focus goes when the menu opens and while it
// is open, and what Escape, a choice, a click and the browser's Back do.
// Keyboard focus is read from document.activeElement after every key; every
// check that a key did nothing reads the menu and the stop again a second
// later, and shows in the same test that keys arrive.
// Spec: docs/specs/C14-menu-button.md. Runs against the release build in
// build/web.
import { test, expect } from '@playwright/test';
import { byId, openExample } from './support/techniques.js';
import {
  ITEMS, SCREEN, announcement, focusAfterEscape, isHint, isNotification, itemForm, judgeButton, judgeOpening, judgeReturn,
  abortedRecord, judgeWalk, mixedNotification, movesRecord, newPhrases, placesFromTree, readsScreen, records, sortForm, speech,
  status, walkOrder, walkSoFar,
} from './vo/c14_vo_walks.js';
import { withAttempt } from './vo/vo_logic.js';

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

/**
 * Starts recording, frame batch by frame batch (one MutationObserver
 * callback each), what a PopupMenuButton's menu does as it opens: the menu
 * element appearing ('menu', with its aria-owns), its style rewritten
 * ('menustyle', which the engine does when it updates the menu's own
 * node), each menu item appearing ('item'), and each write of aria-owns
 * ('owns'). Read the records with menuRecords.
 */
const recordMenu = (page) => page.evaluate(() => {
  const log = [];
  window.__c14Menu = log;
  let batch = 0;
  const seen = new Set();
  const consider = (e, b) => {
    if (!(e instanceof Element)) return;
    for (const x of [e, ...e.querySelectorAll('[role]')]) {
      const role = x.getAttribute('role');
      if ((role === 'menu' || role === 'menuitem') && !seen.has(x.id)) {
        seen.add(x.id);
        log.push(role === 'menu'
          ? { batch: b, kind: 'menu', value: x.getAttribute('aria-owns') ?? '' }
          : { batch: b, kind: 'item', id: x.id });
      }
    }
  };
  const roots = [document.documentElement];
  document.querySelectorAll('*').forEach((e) => { if (e.shadowRoot) roots.push(e.shadowRoot); });
  const observer = new MutationObserver((mutations) => {
    batch += 1;
    for (const m of mutations) {
      if (m.type === 'childList') m.addedNodes.forEach((e) => consider(e, batch));
      if (m.type !== 'attributes') continue;
      const e = m.target;
      if (m.attributeName === 'role') consider(e, batch);
      if (e.getAttribute('role') !== 'menu') continue;
      if (m.attributeName === 'aria-owns') log.push({ batch, kind: 'owns', value: e.getAttribute('aria-owns') ?? '' });
      if (m.attributeName === 'style') log.push({ batch, kind: 'menustyle' });
    }
  });
  for (const r of roots) {
    observer.observe(r, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-owns', 'role', 'style'] });
  }
});

const menuRecords = (page) => page.evaluate(() => window.__c14Menu);

/**
 * What is wrong with a menu's records (recordMenu) for the engine as it is
 * (FL-776): aria-owns is set when the menu's own node is updated, and only
 * then. So in every frame batch in which the menu element appeared or its
 * style was rewritten, aria-owns is written, naming exactly the items that
 * have appeared by then (every recorded run, 1x to 40x, did so; a menu
 * that never sets it fails here); and it may grow, to name an item, only
 * in such a batch. Growing in any other batch is a refresh apart from the
 * menu's own update, as a fix might do; and it may lose an item in no
 * other batch either. It
 * cannot tell a fix in two cases: with every item in the menu's first
 * batch (recorded at the CPU throttled 20 and 40 times), where the
 * engine's records and a fix's are the same; and with a fix that updates
 * the menu's own node as each item appears, whose growth comes with a
 * style write, as the engine's does. Returns the problems; none is right.
 */
function ownershipProblems(records) {
  const problems = [];
  const menu = records.find((r) => r.kind === 'menu');
  if (!menu) return ['the menu element was not recorded'];
  if (!records.some((r) => r.kind === 'item')) problems.push('no menu item was recorded');
  const updated = new Set(records.filter((r) => r.kind === 'menu' || r.kind === 'menustyle').map((r) => r.batch));
  const split = (v) => v.split(' ').filter(Boolean);
  for (const batch of [...updated].sort((a, b) => a - b)) {
    const present = records.filter((r) => r.kind === 'item' && r.batch <= batch).map((r) => r.id).sort();
    const writes = records.filter((r) => r.kind === 'owns' && r.batch === batch);
    if (!writes.length) {
      problems.push(`the menu was updated in batch ${batch} and aria-owns was not written there`);
      continue;
    }
    const last = split(writes[writes.length - 1].value).sort();
    if (last.join(' ') !== present.join(' ')) {
      problems.push(`aria-owns written in batch ${batch} names "${last.join(' ')}", not the items there by then, "${present.join(' ')}"`);
    }
  }
  let owned = split(menu.value);
  for (const r of records.filter((x) => x.kind === 'owns')) {
    const now = split(r.value);
    const added = now.filter((id) => !owned.includes(id));
    const removed = owned.filter((id) => !now.includes(id));
    if (added.length && !updated.has(r.batch)) {
      problems.push(`aria-owns grew to name ${added.join(' ')} in batch ${r.batch}, where the menu's own element did not change: a refresh after the item appeared (FL-776 fixed?)`);
    }
    if (removed.length && !updated.has(r.batch)) {
      problems.push(`aria-owns stopped naming ${removed.join(' ')} in batch ${r.batch}, where the menu's own element did not change`);
    }
    owned = now;
  }
  return problems;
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

  // A PopupMenuButton's menu on the web (FL-776): after each update of the
  // menu's own node the engine sets aria-owns on it to the menu items in
  // the tree then, and the items fade in one after another, so it names
  // those shown by the menu's last update, which depends on the frames:
  // only Name on the Mac the recordings are made on, none on CI's runner
  // (run 48424084391, twice), and with the CPU throttled Name and Date (4
  // times) or all three (20 times). Either way the first items, in order,
  // and it is not updated once all three are shown. Chromium moves each
  // owned item out of the items' group to after it, so the menu's
  // children are the group and the owned items, and the group's the
  // rest: with Name alone the places VoiceOver says (POPUP_PLACES in
  // vo/c14_vo_walks.js). And in every frame in which the menu's own
  // element was created or its style written, aria-owns is written, naming
  // the items there by then, and it changes in no other frame
  // (ownershipProblems): a menu that never sets aria-owns, or clears it
  // later, fails. The growth
  // check detects a fix only when the fix makes
  // aria-owns grow in a frame with neither, with the items over several
  // frames (as recorded at 1x, 4x and 10x). Two blind spots, where a fix
  // passes: every item in the menu's first frame (as recorded at 20x and
  // 40x), and a fix that refreshes by updating the menu's own node as
  // each item appears, so with a style write each time.
  for (const slug of popups) {
    test(`${slug}: the menu owns the first items its last update found, which Chromium moves out of the items' group (FL-776)`, async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', "Chromium's accessibility tree");
      await tabToSort(page, slug);
      await recordMenu(page);
      await press(page, 'Enter');
      await expectShown(page, slug, true);
      const ids = [];
      for (const choice of ITEMS) ids.push(await control(page, slug, lower(choice)).getAttribute('id'));
      const menu = page.locator('[role=menu]');
      await page.waitForTimeout(1000);
      const owns = (await menu.getAttribute('aria-owns')) ?? '';
      const owned = owns.split(' ').filter(Boolean);
      expect(owned, `${slug}: aria-owns "${owns}" names the first items, in order`).toEqual(ids.slice(0, owned.length));
      await page.waitForTimeout(1000);
      expect((await menu.getAttribute('aria-owns')) ?? '', `${slug}: aria-owns a second later`).toBe(owns);
      const records = await menuRecords(page);
      expect(ownershipProblems(records), `${slug}: ${JSON.stringify(records)}`).toEqual([]);
      const cdp = await page.context().newCDPSession(page);
      const shape = (n) => `${n.role?.value}${n.name?.value ? ` ${n.name.value}` : ''}`;
      const tree = async () => {
        const { nodes } = await cdp.send('Accessibility.getFullAXTree');
        const byNode = new Map(nodes.map((n) => [n.nodeId, n]));
        const kids = (n) => (n?.childIds ?? []).map((c) => byNode.get(c)).filter((c) => c && !c.ignored);
        const axMenu = nodes.find((n) => n.role?.value === 'menu');
        return { menu: kids(axMenu).map(shape), group: kids(kids(axMenu)[0]).map(shape) };
      };
      const items = (names) => names.map((name) => `menuitem ${name}`);
      await expect.poll(tree, { message: `${slug}: Chromium's tree, aria-owns "${owns}"` }).toEqual({
        menu: ['group', ...items(ITEMS.slice(0, owned.length))],
        group: items(ITEMS.slice(owned.length)),
      });
    });
  }
});

test.describe("the check that a PopupMenuButton's aria-owns is not refreshed after its items appear (FL-776)", () => {
  // Records as measured on the Mac, with the CPU at 1x, 4x and 20x (and as
  // CI's aria-owns="" implies): the engine writes aria-owns only in batches
  // in which the menu's style was rewritten too.
  const N = 'flt-semantic-node-22';
  const D = 'flt-semantic-node-25';
  const S = 'flt-semantic-node-28';
  const menu = (batch, value = '') => ({ batch, kind: 'menu', value });
  const style = (batch) => ({ batch, kind: 'menustyle' });
  const item = (batch, id) => ({ batch, kind: 'item', id });
  const owns = (batch, ...ids) => ({ batch, kind: 'owns', value: ids.join(' ') });
  const at1x = [menu(2), style(2), owns(2), item(3, N), style(3), owns(3, N), item(4, D), item(5, S)];
  const at4x = [menu(2), style(2), owns(2), item(3, N), item(3, D), style(3), owns(3, N, D), item(4, S)];
  const onCi = [menu(2), style(2), owns(2), item(3, N), item(4, D), item(5, S)];
  const at20x = [menu(2, `${N} ${D} ${S}`), item(2, N), item(2, D), item(2, S), style(2), owns(2, N, D, S)];

  for (const [name, records] of [['1x', at1x], ['4x', at4x], ['CI', onCi], ['20x, all three owned', at20x]]) {
    test(`the engine as it is passes: ${name}`, () => {
      expect(ownershipProblems(records)).toEqual([]);
    });
  }

  test('a refresh after each item appears, as a fix would make, fails: 1x', () => {
    const fixed = [...at1x.slice(0, 6), item(4, D), owns(4, N, D), item(5, S), owns(5, N, D, S)];
    expect(ownershipProblems(fixed)).toEqual([
      `aria-owns grew to name ${D} in batch 4, where the menu's own element did not change: a refresh after the item appeared (FL-776 fixed?)`,
      `aria-owns grew to name ${S} in batch 5, where the menu's own element did not change: a refresh after the item appeared (FL-776 fixed?)`,
    ]);
  });

  test('a refresh after the last item appears fails: 4x, and CI', () => {
    expect(ownershipProblems([...at4x, owns(4, N, D, S)])).toHaveLength(1);
    expect(ownershipProblems([...onCi, owns(5, N, D, S)])).toHaveLength(1);
  });

  test('with every item in the menu\'s first batch, a fix makes the same records, and passes: the first blind spot', () => {
    const fixed = [menu(2, `${N} ${D} ${S}`), item(2, N), item(2, D), item(2, S), style(2), owns(2, N, D, S)];
    expect(fixed).toEqual(at20x);
    expect(ownershipProblems(fixed)).toEqual([]);
  });

  test('a fix that updates the menu\'s own node as each item appears grows aria-owns with a style write, and passes: the second blind spot', () => {
    const fixed = [...at1x.slice(0, 6), item(4, D), style(4), owns(4, N, D), item(5, S), style(5), owns(5, N, D, S)];
    expect(ownershipProblems(fixed)).toEqual([]);
  });

  test('records with no menu, or no item, fail', () => {
    expect(ownershipProblems([item(3, N)])).toEqual(['the menu element was not recorded']);
    expect(ownershipProblems([menu(2), style(2), owns(2)])).toEqual(['no menu item was recorded']);
  });

  test('aria-owns cleared, or losing an item, outside an update fails', () => {
    expect(ownershipProblems([...at1x, owns(6)])).toEqual([
      `aria-owns stopped naming ${N} in batch 6, where the menu's own element did not change`,
    ]);
    expect(ownershipProblems([...at4x, owns(5, N)])).toEqual([
      `aria-owns stopped naming ${D} in batch 5, where the menu's own element did not change`,
    ]);
  });

  test('a menu that never sets aria-owns fails', () => {
    const none = [menu(2), style(2), item(3, N), style(3), item(4, D), item(5, S)];
    expect(ownershipProblems(none)).toEqual([
      'the menu was updated in batch 2 and aria-owns was not written there',
      'the menu was updated in batch 3 and aria-owns was not written there',
    ]);
  });

  test('a write in an update that leaves out an item there by then fails', () => {
    const short = [menu(2), style(2), owns(2), item(3, N), item(3, D), style(3), owns(3, N), item(4, S)];
    expect(ownershipProblems(short)).toEqual([
      `aria-owns written in batch 3 names "${N}", not the items there by then, "${[N, D].sort().join(' ')}"`,
    ]);
  });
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

  // CupertinoMenuAnchor's panel does what the APG pattern says: End to the
  // last item, Home to the first. Opened with Space (Enter does not, FL-002).
  test('good-cupertino: End goes to the last item and Home to the first', async ({ page }) => {
    const slug = 'good-cupertino';
    await showByKeyboard(page, slug, 'Space');
    expect(await stop(page, slug)).toBe('name');
    expect(await keys(page, slug, 1, 'End')).toEqual(['size']);
    expect(await keys(page, slug, 1, 'Home')).toEqual(['name']);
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
// on made-up phrases in VoiceOver's forms: each judge must refuse unrelated,
// stale, contradictory and borrowed-role speech, a missing return
// announcement and an empty walk, and take the right speech, its positive
// control. Every phrase is compared whole against the forms of the element
// it must be.
const HINT = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space.';
const CLICK = 'To click this button, press Control-Option-Space.';
const SHARE = ['Share, button'];
/** judgeReturn with focus back on Sort and the capture check heard, unless given. */
const ret = (slug, escaped, focus = 'open', control = SHARE) => judgeReturn(slug, escaped, { focus, control });

test.describe('the VoiceOver judge on Sort', () => {
  const cases = [
    // The positive controls, with and without commas.
    ['good-anchor', ['Sort, button'], 'right'],
    ['good-anchor', ['Sort button', HINT], 'right'],
    ['good-cupertino', ['Sort, button'], 'right'],
    ['good-popup', ['Sort, collapsed, button'], 'right'],
    ['bad-popup-child', ['Show menu Sort, collapsed, button'], 'right'],
    // A PopupMenuButton's Sort, then its text read again, as measured:
    // "Sort" in good-popup; "Show menu" in bad-popup-child, whose name is
    // its FL-401 defect, expected as it is.
    ['good-popup', ['Sort collapsed button', 'Sort'], 'right'],
    ['bad-popup-child', ['Show menu Sort collapsed button', 'Show menu'], 'right'],
    ['bad-popup-child', ['Show menu Sort collapsed button', 'Show menu', HINT], 'right'],
    // Looser forms: the text first, twice, alone, another example's, or
    // after an anchor's Sort, which has none.
    ['good-popup', ['Sort', 'Sort collapsed button'], 'wrong'],
    ['good-popup', ['Sort collapsed button', 'Sort', 'Sort'], 'wrong'],
    ['good-popup', ['Sort'], 'wrong'],
    ['good-popup', ['Sort collapsed button', 'Show menu'], 'wrong'],
    ['bad-popup-child', ['Show menu Sort collapsed button', 'Sort'], 'wrong'],
    ['bad-popup-child', ['Show menu'], 'wrong'],
    ['bad-popup-child', ['Sort Show menu collapsed button'], 'wrong'],
    ['good-anchor', ['Sort button', 'Sort'], 'wrong'],
    // Nothing said, or a hint alone.
    ['good-anchor', [], 'wrong'],
    ['good-anchor', [HINT], 'wrong'],
    // A state where there is none, or the wrong one.
    ['good-anchor', ['Sort, collapsed, button'], 'wrong'],
    ['good-popup', ['Sort, button'], 'wrong'],
    ['good-popup', ['Sort, expanded, button'], 'wrong'],
    ['good-popup', ['Sort, collapsed, button', 'expanded'], 'wrong'],
    ['good-popup', ['Sort, collapsed, expanded, button'], 'wrong'],
    // No role, or the name of another example.
    ['good-anchor', ['Sort'], 'wrong'],
    ['bad-popup-child', ['Sort, collapsed, button'], 'wrong'],
    // The screen around it, or the menu, alone or in Sort's phrase.
    ['good-anchor', ['Share, button'], 'wrong'],
    ['good-anchor', ['Back, button', 'Sort, button'], 'wrong'],
    ['good-anchor', ['Sort, button', 'Name, button'], 'wrong'],
    ['good-anchor', ['Sort, button, Name'], 'wrong'],
    ['good-anchor', ['Trip photos Sort, button'], 'wrong'],
    // A role borrowed from another element.
    ['good-anchor', ['Sort, Share, button'], 'wrong'],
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
    // A PopupMenuButton's menu: VoiceOver lands on its barrier, as
    // measured (FL-780), with or without its role.
    ['good-popup', ['Dismiss menu'], 'right'],
    ['bad-popup-child', ['Dismiss menu group'], 'right'],
    ['good-popup', ['Dismiss menu', HINT], 'right'],
    // The old guesses, never measured: the menu or Name read as it opens.
    // If VoiceOver ever lands on Name, the measurement has changed.
    ['good-popup', ['menu'], 'wrong'],
    ['good-popup', ['Popup menu, menu, 3 items'], 'wrong'],
    ['good-popup', ['Name, menu item'], 'wrong'],
    ['bad-popup-child', ['menu', 'Name, menu item, 1 of 3'], 'wrong'],
    ['good-popup', ['Dismiss menu', 'Name, menu item'], 'wrong'],
    ['good-popup', ['Name, menu item', 'Dismiss menu'], 'wrong'],
    // Looser forms of the barrier.
    ['good-popup', ['Dismiss menu button'], 'wrong'],
    ['good-popup', ['Dismiss'], 'wrong'],
    ['good-popup', ['Dismiss menu group menu'], 'wrong'],
    ['good-popup', ['Dismiss menu, collapsed'], 'wrong'],
    // The barrier is a PopupMenuButton's only.
    ['good-anchor', ['Dismiss menu'], 'wrong'],
    ['bad-no-autofocus', ['Dismiss menu'], 'wrong'],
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
    // A role tied to another element in the same phrase (Codex, round 1).
    ['good-popup', ['menu, Name, button'], 'wrong'],
    ['good-popup', ['Name, button, menu'], 'wrong'],
    ['good-anchor', ['Name, Date, button'], 'wrong'],
    // A contradictory reading next to the right one.
    ['good-anchor', ['Name, button', 'Name, menu item'], 'wrong'],
    ['good-popup', ['menu', 'Name, button'], 'wrong'],
    // Another item, or two in one phrase.
    ['good-anchor', ['Date, button'], 'wrong'],
    ['good-anchor', ['Name, button Date, button'], 'wrong'],
    ['good-popup', ['menu', 'Date, menu item'], 'wrong'],
    // The screen around the menu, or Sort, stale.
    ['good-anchor', ['Name, button', 'Share, button'], 'wrong'],
    ['good-anchor', ['Sort, button', 'Name, button'], 'wrong'],
    ['good-popup', ['Sort, collapsed, button', 'menu'], 'wrong'],
    ['good-popup', ['Sorted by: Name'], 'wrong'],
    // A state word, where Sort has none or has left the page.
    ['good-anchor', ['expanded', 'Name, button'], 'wrong'],
    ['good-popup', ['menu', 'expanded'], 'wrong'],
    ['good-popup', ['menu, expanded'], 'wrong'],
    // A count that is not the menu's, or an item's place that is not its
    // own (Codex, round 2).
    ['good-popup', ['menu with 0 items'], 'wrong'],
    ['good-popup', ['menu, 4 items'], 'wrong'],
    ['good-popup', ['menu with 1 item'], 'wrong'],
    ['good-popup', ['menu with 3 items'], 'wrong'],
    ['good-popup', ['Name, menu item, 3 of 3'], 'wrong'],
    ['good-popup', ['Name, menu item, 1 of 4'], 'wrong'],
    // bad-no-autofocus: an item read where focus stays on Sort, or speech
    // that is not Sort read whole.
    ['bad-no-autofocus', ['Name, button'], 'wrong'],
    ['bad-no-autofocus', ['Share, button'], 'wrong'],
    ['bad-no-autofocus', ['expanded'], 'wrong'],
    ['bad-no-autofocus', ['Sort, button', 'menu'], 'wrong'],
    ['bad-no-autofocus', ['Sort, Name, button'], 'wrong'],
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
    // A PopupMenuButton's items, with the places Chromium's tree gives
    // them, as measured (FL-776): Name 2 of 2, Date 1 of 2, Size 2 of 2.
    ['bad-popup-child', [['Name, menu item, 2 of 2'], ['Date, menu item, 1 of 2']], 'right'],
    ['good-popup', [['Name menu item (2 of 2) menu'], ['Date menu item']], 'right'],
    ['good-popup', [['Name menu item 2 of 2 menu'], ['Date menu item (1 of 2)']], 'right'],
    // The items' own places, which the measured tree (POPUP_PLACES, the
    // judges' default) does not give.
    ['bad-popup-child', [['Name, menu item, 1 of 3'], ['Date, menu item, 2 of 3']], 'wrong'],
    ['good-popup', [['Name menu item (1 of 3) menu'], ['Date menu item']], 'wrong'],
    ['good-popup', [['Name menu item menu'], ['Date menu item (2 of 3)']], 'wrong'],
    // Any other place, or half a bracket.
    ['good-popup', [['Name menu item (2 of 3) menu'], ['Date menu item']], 'wrong'],
    ['good-popup', [['Name menu item (1 of 2) menu'], ['Date menu item']], 'wrong'],
    ['good-popup', [['Name menu item (2 of 2 menu'], ['Date menu item']], 'wrong'],
    ['good-popup', [['Name menu item menu'], ['Date menu item (2 of 2)']], 'wrong'],
    // The first move into a PopupMenuButton's menu names the menu after
    // the item, as measured, with the menu's own count if said.
    ['good-popup', [['Name menu item menu'], ['Date menu item']], 'right'],
    ['bad-popup-child', [['Name menu item menu'], ['Date menu item']], 'right'],
    ['good-popup', [['Name, menu item, 2 of 2, menu, 3 items'], ['Date, menu item']], 'right'],
    // Only there, only "menu", and only the menu's count.
    ['good-popup', [['Name menu item'], ['Date menu item menu']], 'wrong'],
    ['good-popup', [['Name menu item menu with 4 items'], ['Date menu item']], 'wrong'],
    ['good-popup', [['Name menu item menu menu'], ['Date menu item']], 'wrong'],
    ['good-popup', [['Name menu item Popup menu'], ['Date menu item']], 'wrong'],
    ['good-popup', [['Name menu item menu Date'], ['Date menu item']], 'wrong'],
    ['good-popup', [['Name button menu'], ['Date menu item']], 'wrong'],
    ['good-anchor', [['Date button menu'], ['Size button']], 'wrong'],
    ['bad-no-autofocus', [['Name button menu'], ['Date button']], 'wrong'],
    // An item's place that is not its own (Codex, round 2).
    ['good-popup', [['Name, menu item, 3 of 3'], ['Date, menu item, 1 of 1']], 'wrong'],
    ['good-popup', [['Name, menu item, 2 of 2'], ['Date, menu item, 1 of 3']], 'wrong'],
    ['good-popup', [['Name, menu item, 2 of 2'], ['Date, menu item, 2 of 2']], 'wrong'],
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
    // The wrong role (FL-776), or a contradictory reading next to the
    // right one (Codex, round 1).
    ['good-anchor', [['Date, menu item'], ['Size, menu item']], 'wrong'],
    ['good-anchor', [['Date, menu item', 'Date, button'], ['Size, button']], 'wrong'],
    ['good-anchor', [['Date, button', 'Date, menu item'], ['Size, button']], 'wrong'],
    ['good-popup', [['Name, button'], ['Date, button']], 'wrong'],
    ['good-popup', [['Name, menu item', 'Name, button'], ['Date, menu item']], 'wrong'],
    ['good-anchor', [['Date'], ['Size']], 'wrong'],
    // A role borrowed from another element in the same phrase.
    ['good-anchor', [['Date, Share, button'], ['Size, button']], 'wrong'],
    ['good-popup', [['Name, menu, menu item'], ['Date, menu item']], 'wrong'],
    // Off the menu, onto the screen or Sort.
    ['good-anchor', [['Date, button'], ['Size, button', 'Share, button']], 'wrong'],
    ['bad-no-autofocus', [['Sort, button'], ['Name, button']], 'wrong'],
    ['good-popup', [['Name, menu item'], ['Dismiss menu, button', 'Back, button']], 'wrong'],
    // A state word.
    ['good-anchor', [['Date, button', 'collapsed'], ['Size, button']], 'wrong'],
    ['good-anchor', [['Date, collapsed, button'], ['Size, button']], 'wrong'],
  ];
  for (const [slug, moves, verdict] of cases) {
    test(`${slug}, ${JSON.stringify(moves)}: ${verdict}`, () => {
      expect(judgeWalk(slug, moves).verdict).toBe(verdict);
    });
  }
});

test.describe("the VoiceOver judge's places, read from Chromium's tree (FL-776)", () => {
  const mi = (...names) => names.map((n) => `menuitem ${n}`);
  // The tree for each number of items the menu owns, first items first,
  // each moved out of the items' group to after it, as C14's web spec
  // asserts: none, Name (measured on the Mac), Name and Date, all three.
  const trees = {
    none: { menu: ['group'], group: mi('Name', 'Date', 'Size') },
    name: { menu: ['group', ...mi('Name')], group: mi('Date', 'Size') },
    nameDate: { menu: ['group', ...mi('Name', 'Date')], group: mi('Size') },
    all: { menu: ['group', ...mi('Name', 'Date', 'Size')], group: [] },
  };
  test('the places of each tree', () => {
    expect(placesFromTree(trees.none)).toEqual({ Name: '1 of 3', Date: '2 of 3', Size: '3 of 3' });
    expect(placesFromTree(trees.name)).toEqual({ Name: '2 of 2', Date: '1 of 2', Size: '2 of 2' });
    expect(placesFromTree(trees.nameDate)).toEqual({ Name: '2 of 3', Date: '3 of 3', Size: '1 of 1' });
    // All three owned is not measured; the group is kept, empty, as the
    // web spec's tree check expects.
    expect(placesFromTree(trees.all)).toEqual({ Name: '2 of 4', Date: '3 of 4', Size: '4 of 4' });
  });
  test('a tree the items cannot be placed in gives no places', () => {
    expect(placesFromTree({ menu: ['group'], group: mi('Name', 'Date') })).toBeNull();
    expect(placesFromTree({ menu: ['group', ...mi('Name')], group: mi('Name', 'Date', 'Size') })).toBeNull();
    expect(placesFromTree({ menu: [], group: [] })).toBeNull();
    expect(placesFromTree(undefined)).toBeNull();
  });
  // [tree, moves, verdict]: a place said must be the one the walk's own
  // tree gives, whichever that is.
  const cases = [
    ['none', [['Name, menu item, 1 of 3'], ['Date, menu item, 2 of 3']], 'right'],
    ['none', [['Name menu item (1 of 3) menu'], ['Date menu item']], 'right'],
    ['none', [['Name, menu item, 2 of 2'], ['Date, menu item, 1 of 2']], 'wrong'],
    ['name', [['Name, menu item, 2 of 2'], ['Date, menu item, 1 of 2']], 'right'],
    ['name', [['Name, menu item, 1 of 3'], ['Date, menu item, 2 of 3']], 'wrong'],
    ['nameDate', [['Name, menu item, 2 of 3'], ['Date, menu item, 3 of 3']], 'right'],
    ['nameDate', [['Name, menu item, 2 of 2'], ['Date, menu item, 1 of 2']], 'wrong'],
    ['nameDate', [['Name, menu item, 2 of 3'], ['Date, menu item, 2 of 3']], 'wrong'],
    ['all', [['Name, menu item, 2 of 4'], ['Date, menu item, 3 of 4']], 'right'],
    ['all', [['Name, menu item, 1 of 3'], ['Date, menu item, 2 of 3']], 'wrong'],
    // No place said is right with any tree.
    ['nameDate', [['Name, menu item'], ['Date, menu item']], 'right'],
  ];
  for (const [tree, moves, verdict] of cases) {
    test(`${tree}, ${JSON.stringify(moves)}: ${verdict}`, () => {
      const places = placesFromTree(trees[tree]);
      expect(judgeWalk('good-popup', moves, places).verdict).toBe(verdict);
      expect(judgeWalk('bad-popup-child', moves, places).verdict).toBe(verdict);
      expect(walkSoFar('good-popup', moves, places)?.verdict ?? 'right').toBe(verdict);
    });
  }
  test('with no places read, a PopupMenuButton walk is wrong, and an anchor walk does not use them', () => {
    expect(judgeWalk('good-popup', [['Name, menu item'], ['Date, menu item']], null).verdict).toBe('wrong');
    expect(walkSoFar('good-popup', [['Name, menu item']], null).verdict).toBe('wrong');
    expect(judgeWalk('good-anchor', [['Date, button'], ['Size, button']], null).verdict).toBe('right');
  });
  test("the gap names the tree's places only when they are not the items' own", () => {
    const own = judgeWalk('good-popup', [['Name, menu item'], ['Date, menu item']], placesFromTree(trees.none));
    expect(own.reason).not.toContain('measured gap');
    const off = judgeWalk('good-popup', [['Name, menu item'], ['Date, menu item']], placesFromTree(trees.name));
    expect(off.reason).toContain('Name 2 of 2, Date 1 of 2, Size 2 of 2');
  });
  test('the record shows the places and aria-owns read', () => {
    const tree = { places: placesFromTree(trees.name), owns: 'flt-semantic-node-22' };
    const walk = judgeWalk('good-popup', [['Name, menu item'], ['Date, menu item']], tree.places);
    expect(movesRecord('chromium', 'good-popup', [['Name, menu item'], ['Date, menu item']], walk, tree))
      .toContain('[places: Name 2 of 2, Date 1 of 2, Size 2 of 2; aria-owns: "flt-semantic-node-22"]');
  });
});

test.describe('the VoiceOver judge of the return after Escape', () => {
  // [slug, escaped, focus after Escape, what Share's capture check said, verdict]
  const cases = [
    // The positive controls.
    ['good-anchor', ['Sort, button'], 'open', SHARE, 'right'],
    ['good-popup', ['Dismiss menu', 'Sort, collapsed, button'], 'open', SHARE, 'right'],
    ['bad-popup-child', ['Dismiss menu', 'Show menu Sort, collapsed, button'], 'open', SHARE, 'right'],
    ['bad-no-autofocus', ['Sort, button', HINT], 'open', SHARE, 'right'],
    // A PopupMenuButton's, as measured: the barrier on the way out, then
    // Sort as on it before activation.
    ['good-popup', ['Dismiss menu', 'Sort collapsed button', 'Sort'], 'open', SHARE, 'right'],
    ['bad-popup-child', ['Dismiss menu', 'Show menu Sort collapsed button', 'Show menu'], 'open', SHARE, 'right'],
    // Without the barrier first, a PopupMenuButton's return is wrong
    // (FL-780), whole and right as Sort's phrases are.
    ['good-popup', ['Sort collapsed button', 'Sort'], 'open', SHARE, 'wrong'],
    ['good-popup', ['Sort, collapsed, button'], 'open', SHARE, 'wrong'],
    ['bad-popup-child', ['Show menu Sort collapsed button', 'Show menu'], 'open', SHARE, 'wrong'],
    ['bad-popup-child', ['Show menu Sort, collapsed, button'], 'open', SHARE, 'wrong'],
    // Looser: the barrier alone, after Sort, with no Sort, or in an anchor.
    ['good-popup', ['Dismiss menu'], 'open', SHARE, 'wrong'],
    ['good-popup', ['Sort collapsed button', 'Dismiss menu'], 'open', SHARE, 'wrong'],
    ['good-popup', ['Dismiss menu', 'Sort'], 'open', SHARE, 'wrong'],
    ['good-popup', ['Dismiss menu', 'Sort', 'Sort collapsed button'], 'open', SHARE, 'wrong'],
    ['good-popup', ['Dismiss menu', 'Sort collapsed button', 'Show menu'], 'open', SHARE, 'wrong'],
    ['good-popup', ['Dismiss menu', 'Name menu item', 'Sort collapsed button'], 'open', SHARE, 'wrong'],
    ['good-anchor', ['Dismiss menu', 'Sort button'], 'open', SHARE, 'wrong'],
    // bad-no-autofocus with DOM focus off the page (FL-778): silence is the
    // expected result, provisional, and only with the capture check heard.
    ['bad-no-autofocus', [], 'outside', SHARE, 'right'],
    ['bad-no-autofocus', [], 'outside', [], 'wrong'],
    ['bad-no-autofocus', [], 'outside', [HINT], 'wrong'],
    ['bad-no-autofocus', [], 'outside', ['Date, button'], 'wrong'],
    ['bad-no-autofocus', ['Sort, button'], 'outside', SHARE, 'wrong'],
    ['bad-no-autofocus', ['Date, button'], 'outside', SHARE, 'wrong'],
    // Silence with focus back on Sort is a missing announcement, there too.
    ['bad-no-autofocus', [], 'open', SHARE, 'wrong'],
    ['bad-no-autofocus', ['Date, button'], 'open', SHARE, 'wrong'],
    ['bad-no-autofocus', ['expanded'], 'open', SHARE, 'wrong'],
    // Focus anywhere else, or off the page in an example that keeps it.
    ['good-anchor', ['Sort, button'], 'outside', SHARE, 'wrong'],
    ['good-anchor', [], 'outside', SHARE, 'wrong'],
    ['good-anchor', ['Sort, button'], 'name', SHARE, 'wrong'],
    // A missing return announcement.
    ['good-anchor', [], 'open', SHARE, 'wrong'],
    ['good-anchor', [HINT], 'open', SHARE, 'wrong'],
    ['good-popup', ['Dismiss menu', 'collapsed'], 'open', SHARE, 'wrong'],
    // Stale speech: the menu, gone, alone or next to Sort.
    ['good-anchor', ['Date, button'], 'open', SHARE, 'wrong'],
    ['good-anchor', ['Date, button', 'Sort, button'], 'open', SHARE, 'wrong'],
    ['good-anchor', ['Sort, button', 'Date, button'], 'open', SHARE, 'wrong'],
    ['good-anchor', ['Sort, Date, button'], 'open', SHARE, 'wrong'],
    // A wrong state.
    ['good-anchor', ['Sort, collapsed, button'], 'open', SHARE, 'wrong'],
    ['good-popup', ['Dismiss menu', 'Sort, expanded, button'], 'open', SHARE, 'wrong'],
    ['good-popup', ['Dismiss menu', 'Sort, collapsed, button', 'expanded'], 'open', SHARE, 'wrong'],
    // Unrelated speech.
    ['good-anchor', ['Back, button'], 'open', SHARE, 'wrong'],
    ['good-anchor', ['Sort, button', 'Share, button'], 'open', SHARE, 'wrong'],
    // The capture check: missing, or not Share read whole.
    ['good-anchor', ['Sort, button'], 'open', [], 'wrong'],
    ['good-anchor', ['Sort, button'], 'open', ['Sort, button'], 'wrong'],
    ['good-anchor', ['Sort, button'], 'open', ['Share'], 'wrong'],
  ];
  for (const [slug, escaped, focus, control, verdict] of cases) {
    test(`${slug}, ${JSON.stringify(escaped)}, focus on ${focus}, then ${JSON.stringify(control)}: ${verdict}`, () => {
      expect(ret(slug, escaped, focus, control).verdict).toBe(verdict);
    });
  }
  test('the silent result is called provisional', () => {
    expect(ret('bad-no-autofocus', [], 'outside').reason).toMatch(/^provisional:/);
  });
});

// Ported from C11's spec (web_tests/c11_popover.spec.js on origin/c11-popover),
// with C14's names: the hint and notification helpers are C11's, and every
// judge refuses a capture that mixes a notification with page speech.
test.describe('the VoiceOver judges take out only the hint sentences', () => {
  const NOTE = "Claude, Project architecture and open issues, Should C09's web status be a limitation under FL-720? group To open the notifications menu, press Control-Option-N.";
  test('speech keeps what is around a hint, and drops hints alone and notifications', () => {
    expect(speech(`Sort button. ${CLICK}`)).toBe('Sort button.');
    expect(speech(HINT)).toBe('');
    expect(speech('You are currently in a group. To exit this group, press Control-Option-Shift-Up Arrow.')).toBe('');
    expect(speech(NOTE)).toBe('');
    expect(isNotification(NOTE)).toBe(true);
    expect(isHint(HINT)).toBe(true);
    expect(mixedNotification(['Sort button', NOTE])).toBeNull();
    expect(mixedNotification([`${NOTE} Date, button`])).not.toBeNull();
  });
  test("a hint's button is not an item's or Sort's role", () => {
    expect(itemForm('good-anchor', 'Name').test(announcement(`Name. ${CLICK}`))).toBe(false);
    expect(itemForm('good-anchor', 'Name').test(announcement(`Name, button. ${CLICK}`))).toBe(true);
    expect(sortForm('good-anchor').test(announcement(`Sort. ${CLICK}`))).toBe(false);
  });
  const cases = [
    ['walk: Sort before a hint', () => judgeWalk('good-anchor', [[`Date button. ${CLICK}`, `Sort button. ${CLICK}`], ['Size button']]), 'wrong'],
    ['walk: a contradictory state before a hint', () => judgeWalk('good-anchor', [['Date button'], ['Size button', `collapsed. ${CLICK}`]]), 'wrong'],
    ['walk: the right speech with hints after it', () => judgeWalk('good-anchor', [[`Date button ${CLICK}`], ['Size button', HINT]]), 'right'],
    ['opening: stale Sort before a hint', () => judgeOpening('good-anchor', ['Name button', `Sort button. ${CLICK}`]), 'wrong'],
    ['opening: Name with its hint in the same phrase', () => judgeOpening('good-anchor', [`Name button. ${CLICK}`]), 'right'],
    ['opening: a hint\'s button is not Name\'s role', () => judgeOpening('good-anchor', [`Name. ${CLICK}`]), 'wrong'],
    ['button: expanded before a hint', () => judgeButton('good-popup', [`Sort expanded button. ${CLICK}`]), 'wrong'],
    ['button: a notification is left out', () => judgeButton('good-anchor', ['Sort button', NOTE]), 'right'],
    // A multi-word cursor role lends no role either.
    ['opening: Name with a radio button cursor hint', () => judgeOpening('good-anchor', ['Name. You are currently on a radio button, inside of web content.']), 'wrong'],
    ['button: Sort with a pop up button cursor hint', () => judgeButton('good-popup', ['Sort collapsed. You are currently on a pop up button']), 'wrong'],
    // The third recording: " group" on the first phrase after the barrier.
    ['return: Sort ending in group after the barrier', () => ret('good-popup', ['Dismiss menu', 'Sort collapsed button group', 'Sort']), 'right'],
    ['return: bad-popup-child ending in group after the barrier', () => ret('bad-popup-child', ['Dismiss menu group', 'Show menu Sort collapsed button group', 'Show menu']), 'right'],
    ['return: group after the barrier, with punctuation', () => ret('good-popup', ['Dismiss menu', 'Sort, collapsed, button group', 'Sort']), 'right'],
    ['return: bad-popup-child, group after the barrier, with punctuation', () => ret('bad-popup-child', ['Dismiss menu', 'Show menu Sort, collapsed, button group', 'Show menu']), 'right'],
    ['return: group with punctuation, without the barrier', () => ret('good-popup', ['Sort, collapsed, button group', 'Sort']), 'wrong'],
    ['return: group with punctuation, expanded', () => ret('good-popup', ['Dismiss menu', 'Sort, expanded, button group']), 'wrong'],
    ['return: group with punctuation, on an anchor', () => ret('good-anchor', ['Sort, button group']), 'wrong'],
    ['return: group without the barrier', () => ret('good-popup', ['Sort collapsed button group', 'Sort']), 'wrong'],
    ['return: bad-popup-child, group without the barrier (the recording of 2026-12-10)', () => ret('bad-popup-child', ['Show menu Sort collapsed button group', 'Show menu']), 'wrong'],
    ['return: group on a later phrase', () => ret('good-popup', ['Dismiss menu', 'Sort collapsed button', 'Sort collapsed button group']), 'wrong'],
    ['return: group on the wrong element', () => ret('good-popup', ['Dismiss menu', 'Name menu item group']), 'wrong'],
    ['return: expanded and group', () => ret('good-popup', ['Dismiss menu', 'Sort expanded button group']), 'wrong'],
    ['return: two groups', () => ret('good-popup', ['Dismiss menu', 'Sort collapsed button group group']), 'wrong'],
    ['return: Sort with a menu button cursor hint', () => ret('good-popup', ['Dismiss menu', 'Sort collapsed. You are currently on a menu button, inside of web content']), 'wrong'],
    ['button: a state after a radio button cursor hint', () => judgeButton('good-popup', ['Sort collapsed button', 'You are currently on a radio button expanded']), 'wrong'],
    // A notification's own text lends no role: a capture that mixes one
    // with page speech is refused.
    ['opening: a role from a bundled notification', () => judgeOpening('good-anchor', ['Name. Claude, Review complete, Fix the button group To open the notifications menu, press Control-Option-N.']), 'wrong'],
    ['button: a role from a bundled notification', () => judgeButton('good-popup', ['Sort collapsed. Claude, Review complete, Fix the button group To open the notifications menu, press Control-Option-N.']), 'wrong'],
    ['return: a role from a bundled notification', () => ret('good-popup', ['Dismiss menu', 'Sort collapsed. Claude, Review complete, Fix the button group To open the notifications menu, press Control-Option-N.']), 'wrong'],
    ['opening: a notification without its hint', () => judgeOpening('good-anchor', ['Claude, Review complete, Name button group']), 'wrong'],
    ['button: a notification without its hint', () => judgeButton('good-popup', ['Claude, Review, Sort collapsed button group']), 'wrong'],
    ['walk: the screen between an unhinted and a whole notification', () => judgeWalk('good-anchor', [['Date button'], ['Size button', 'Claude, Review complete, done group. Share button. Claude, Project, a question group To open the notifications menu, press Control-Option-N.']]), 'wrong'],
    ['walk: the screen between two notifications', () => judgeWalk('good-anchor', [['Date button'], ['Size button', `${NOTE} Share button. ${NOTE}`]]), 'wrong'],
    ['button: a state between two notifications', () => judgeButton('good-popup', ['Sort collapsed button', `${NOTE} expanded. ${NOTE}`]), 'wrong'],
    // An unterminated cursor hint lends no role.
    ['opening: Name with a cursor hint and no full stop', () => judgeOpening('good-anchor', ['Name. You are currently on a button']), 'wrong'],
    ['button: Sort with a cursor hint and no full stop', () => judgeButton('good-popup', ['Sort collapsed. You are currently on a button']), 'wrong'],
    ['return: Sort with a cursor hint and no full stop', () => ret('good-popup', ['Dismiss menu', 'Sort collapsed. You are currently on a button']), 'wrong'],
    ['button: a state after a cursor hint with no full stop', () => judgeButton('good-popup', ['Sort collapsed button', 'You are currently on a button expanded']), 'wrong'],
    ['button: page speech before a notification', () => judgeButton('good-popup', ['Sort collapsed button', `Sort expanded button. ${NOTE}`]), 'wrong'],
    ['walk: the screen before a notification', () => judgeWalk('good-anchor', [['Date button'], ['Size button', `Share button. ${NOTE}`]]), 'wrong'],
    ['walk: the screen after a hint with no full stop', () => judgeWalk('good-anchor', [['Date button'], ['Size button', 'To click this button, press Control-Option-Space Share button']]), 'wrong'],
    ['opening: a state after a notification hint with no full stop', () => judgeOpening('good-anchor', ['Name button', `${NOTE.replace(/\.$/, '')} collapsed`]), 'wrong'],
    ['button: page speech after a notification', () => judgeButton('good-popup', ['Sort collapsed button', `${NOTE} Sort expanded button`]), 'wrong'],
    ['walk: the screen read after a notification', () => judgeWalk('good-anchor', [['Date button'], ['Size button', `${NOTE} Share button`]]), 'wrong'],
    ['opening: a contradictory state after a notification', () => judgeOpening('good-anchor', ['Name button', `${NOTE} collapsed`]), 'wrong'],
    ['return: the menu before a hint', () => ret('good-anchor', ['Sort button', `Date button. ${CLICK}`]), 'wrong'],
    ['return: expanded before a hint', () => ret('good-popup', ['Dismiss menu', 'Sort collapsed button', `expanded. ${CLICK}`]), 'wrong'],
    // C14's own (Codex, round 1): a stale item behind a notification.
    ['return: a stale item after a notification', () => ret('good-anchor', ['Sort, button', `${NOTE} Date, button`]), 'wrong'],
    ['return: the capture check mixed with a notification', () => ret('good-anchor', ['Sort, button'], 'open', [`${NOTE} Share, button`]), 'wrong'],
    ['return: a notification alone is left out', () => ret('good-anchor', ['Sort, button', NOTE]), 'right'],
  ];
  for (const [name, judge, verdict] of cases) {
    test(`${name}: ${verdict}`, () => {
      expect(judge().verdict).toBe(verdict);
    });
  }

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
    expect(ret('good-anchor', newPhrases(before, [before])).verdict).toBe('wrong');
  });
});

// The records the spec logs: one per row of the transcript, each with a key
// of its own, what was heard first and the verdict after it.
test.describe('the VoiceOver records keep the speech next to the verdicts', () => {
  const lines = records('chromium', 'good-anchor', {
    button: ['A'], onButton: { verdict: 'right', reason: 'b' },
    opened: ['C'], isShown: true, focus: 'name', opening: { verdict: 'right', reason: 'd' },
    moves: [['M1', 'M2'], []], walk: { verdict: 'wrong', reason: 'e' },
    escaped: ['F'], after: { ok: true, status: 'Sorted by: Name', focus: 'open' }, control: ['G'], back: { verdict: 'right', reason: 'h' },
  });
  test('one record per row, in the form tool/voiceover_web.py reads', () => {
    expect(lines).toEqual([
      'C14VO chromium good-anchor-button [verdict right] | A (right: b)',
      'C14VO chromium good-anchor-opened [verdict right] | C [shown: true; focus on name] (right: d)',
      'C14VO chromium good-anchor-moves [verdict wrong] | move 1: M1 / M2; move 2: (nothing new) (wrong: e)',
      'C14VO chromium good-anchor-escape [verdict right] | F [closed; Sorted by: Name; focus on open; then on Share: G] (right: h)',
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
    const judged = judgeButton('good-anchor', said);
    expect(judged.verdict).toBe('wrong');
    expect(status(judged)).toBe('wrong');
    expect(() => status({ verdict: 'maybe', reason: 'x' })).toThrow();
  });
  test('a notification read with page speech is still judged wrong, and its record says it was spoiled', () => {
    const said = ['Claude, Review complete, Cancel button'];
    const judged = judgeButton('good-anchor', said);
    expect(judged.verdict).toBe('wrong');
    expect(status(judged)).toBe('incomplete-notification');
  });
  test('withAttempt puts the attempt after the status, before the speech', () => {
    expect(withAttempt(movesRecord('chromium', 'good-material', [], { verdict: 'right', reason: 'r' }), 1))
      .toMatch(/^C14VO chromium good-material-moves \[verdict right\] \[attempt 2\] \| /);
  });
  test('an aborted attempt has a record of its own, with the error\'s first line', () => {
    expect(abortedRecord('chromium', 'good-material', new Error('no phrase\nat x')))
      .toBe('C14VO chromium good-material [aborted] | no phrase');
  });
});

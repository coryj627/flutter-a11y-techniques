// L3 for F14 Multi-selection list on web: what the browser's accessibility
// tree exposes, and what the keyboard does. Spec:
// docs/specs/F14-multi-selection-list.md. Runs against the release build in
// build/web.
import { test, expect } from '@playwright/test';
import { byId, tabTo, technique } from './support/techniques.js';

const { open } = technique('F14', { ready: (page, slug) => byId(page, `f14-${slug}-status`) });

const all = ['good-checkbox-list', 'bad-selected-tiles', 'bad-check-mark-only'];
const toppings = ['Cheese', 'Olives', 'Peppers'];
const label = 'Toppings, choose any';

const id = (slug, part) => `f14-${slug}-${part}`;
const item = (page, slug, name) => byId(page, id(slug, name.toLowerCase()));
const status = (page, slug) => byId(page, id(slug, 'status'));

/** Chromium's accessibility tree: [role, name, {property: value}] of every node not ignored. */
async function axNodes(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  return nodes
    .filter((n) => !n.ignored)
    .map((n) => [
      n.role?.value ?? '',
      n.name?.value ?? '',
      Object.fromEntries((n.properties ?? []).map((p) => [p.name, p.value?.value])),
    ]);
}

/** The DOM element that has focus: its test identifier, or what else it is. */
const focused = (page) =>
  page.evaluate(() => {
    const e = document.activeElement;
    if (!e || e === document.body) return 'body';
    return e.getAttribute('flt-semantics-identifier') ?? `${e.tagName.toLowerCase()} ${e.getAttribute('aria-label') ?? e.textContent?.trim()}`;
  });

test.describe('the list (1.3.1, 4.1.2)', () => {
  for (const slug of all) {
    test(`${slug}: a list named by its visible label, of three list items, and no listbox (FL-650)`, async ({ page }) => {
      await open(page, slug);
      const list = byId(page, id(slug, 'list'));
      await expect(list).toHaveRole('list');
      await expect(list).toHaveAccessibleName(label);
      await expect(list).not.toHaveAttribute('aria-multiselectable');
      const items = list.locator(':scope > flt-semantics-container > [role="listitem"], :scope [role="listitem"]');
      await expect(items).toHaveCount(3);
      // Each item is inside its own list item.
      for (const [i, name] of toppings.entries()) {
        await expect(items.nth(i).locator(`[flt-semantics-identifier="${id(slug, name.toLowerCase())}"]`)).toHaveCount(1);
      }
      // Pinned so that this fails when Flutter gives a listbox: Chromium
      // has a list of list items, and no listbox, option or multiselectable
      // anywhere on the page.
      const ax = await axNodes(page);
      expect(ax.filter(([role]) => role === 'list').map(([, name]) => name)).toEqual([label]);
      expect(ax.filter(([role]) => role === 'listitem')).toHaveLength(3);
      expect(ax.filter(([role]) => ['listbox', 'option', 'grid', 'gridcell'].includes(role))).toEqual([]);
      expect(ax.filter(([, , props]) => 'multiselectable' in props)).toEqual([]);
      // The visible label is read once, as the list's name.
      await expect(page.locator('flt-semantics-host').getByText(label, { exact: true })).toHaveCount(0);
    });
  }
});

test.describe('each item and its state (4.1.2)', () => {
  test('good-checkbox-list: each item a checkbox, checked or not, that a click changes', async ({ page }) => {
    const slug = 'good-checkbox-list';
    await open(page, slug);
    const expectChecked = async (want) => {
      for (const [name, on] of Object.entries(want)) {
        const e = item(page, slug, name);
        await expect(e).toHaveRole('checkbox');
        await expect(e).toHaveAccessibleName(name);
        await expect(e).toHaveAttribute('aria-checked', on ? 'true' : 'false');
        await expect(e).not.toHaveAttribute('aria-selected');
        await expect(e).not.toHaveAttribute('aria-current');
      }
    };
    await expectChecked({ Cheese: true, Olives: false, Peppers: false });
    await item(page, slug, 'Olives').click();
    await expect(status(page, slug)).toHaveText('Chosen: Cheese, Olives');
    await expectChecked({ Cheese: true, Olives: true, Peppers: false });
    const ax = await axNodes(page);
    expect(ax.filter(([role]) => role === 'checkbox').map(([, name, p]) => [name, p.checked])).toEqual([
      ['Cheese', 'true'],
      ['Olives', 'true'],
      ['Peppers', 'false'],
    ]);
  });

  test('bad-selected-tiles: a chosen item is a "current item", not selected (FL-201); the others "Not selected" in their name', async ({ page }) => {
    const slug = 'bad-selected-tiles';
    await open(page, slug);
    const expectState = async (want) => {
      for (const [name, on] of Object.entries(want)) {
        const e = item(page, slug, name);
        await expect(e).toHaveRole('button');
        // The defect, written to fail when Flutter fixes it: the selected
        // state is aria-current, and there is no aria-selected.
        await expect(e).toHaveAttribute('aria-current', on ? 'true' : 'false');
        await expect(e).not.toHaveAttribute('aria-selected');
        await expect(e).not.toHaveAttribute('aria-checked');
        await expect(e).not.toHaveAttribute('aria-pressed');
        // The value "Not selected" joins the name of an item not chosen.
        await expect(e).toHaveAccessibleName(on ? name : `${name} Not selected`);
      }
    };
    await expectState({ Cheese: true, Olives: false, Peppers: false });
    await item(page, slug, 'Olives').click();
    await expect(status(page, slug)).toHaveText('Chosen: Cheese, Olives');
    await expectState({ Cheese: true, Olives: true, Peppers: false });
    // Chromium's tree has no selected state for them.
    const ax = await axNodes(page);
    const buttons = ax.filter(([role, name]) => role === 'button' && toppings.some((t) => name.startsWith(t)));
    expect(buttons.map(([, name]) => name)).toEqual(['Cheese', 'Olives', 'Peppers Not selected']);
    for (const [, , props] of buttons) expect('selected' in props).toBe(false);
  });

  test('bad-check-mark-only: no item says it is chosen; every item is "not current"', async ({ page }) => {
    const slug = 'bad-check-mark-only';
    await open(page, slug);
    const expectNoState = async () => {
      for (const name of toppings) {
        const e = item(page, slug, name);
        await expect(e).toHaveRole('button');
        await expect(e).toHaveAccessibleName(name);
        await expect(e).not.toHaveAttribute('aria-checked');
        await expect(e).not.toHaveAttribute('aria-selected');
        await expect(e).not.toHaveAttribute('aria-pressed');
        // ListTile's selected false, the same for a chosen item.
        await expect(e).toHaveAttribute('aria-current', 'false');
      }
    };
    await expectNoState();
    await expect(status(page, slug)).toHaveText('Chosen: Cheese');
    await item(page, slug, 'Olives').click();
    await expect(status(page, slug)).toHaveText('Chosen: Cheese, Olives');
    await expectNoState();
  });
});

test.describe('the keyboard', () => {
  for (const slug of all) {
    test(`${slug}: each item is a Tab stop; Space and Enter choose and unchoose the item with focus`, async ({ page }) => {
      await open(page, slug);
      await page.waitForTimeout(600);
      expect(await tabTo(page, item(page, slug, 'Cheese'), 10), 'Tab reaches Cheese').toBe(true);
      await page.keyboard.press('Space');
      await expect(status(page, slug)).toHaveText('Chosen: none');
      const stops = [];
      for (let i = 0; i < 3; i++) {
        await page.keyboard.press('Tab');
        await page.waitForTimeout(150);
        stops.push(await focused(page));
      }
      // Each item is a stop of its own, then Order (FL-791).
      expect(stops).toEqual([id(slug, 'olives'), id(slug, 'peppers'), id(slug, 'next')]);
      await page.keyboard.press('Shift+Tab');
      await page.waitForTimeout(150);
      expect(await focused(page)).toBe(id(slug, 'peppers'));
      await page.keyboard.press('Enter');
      await expect(status(page, slug)).toHaveText('Chosen: Peppers');
      await page.keyboard.press('Space');
      await expect(status(page, slug)).toHaveText('Chosen: none');
    });

    test(`${slug}: the arrow keys, Home, End and Control+A do not move or choose (FL-791)`, async ({ page }) => {
      await open(page, slug);
      await page.waitForTimeout(600);
      expect(await tabTo(page, item(page, slug, 'Cheese'), 10)).toBe(true);
      for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'End', 'Home', 'Control+a', 'Shift+ArrowDown']) {
        await page.keyboard.press(key);
        await page.waitForTimeout(1000);
        expect(await focused(page), key).toBe(id(slug, 'cheese'));
        await expect(status(page, slug), key).toHaveText('Chosen: Cheese');
      }
      // The keys reach the page: Tab moves on, and Space then chooses.
      await page.keyboard.press('Tab');
      await page.waitForTimeout(150);
      expect(await focused(page)).toBe(id(slug, 'olives'));
      await page.keyboard.press('Space');
      await expect(status(page, slug)).toHaveText('Chosen: Cheese, Olives');
    });
  }
});

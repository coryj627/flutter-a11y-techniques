// L3 for F13 Select, picker, and listbox on web: what each example's
// control and its list are in the browser's accessibility tree, where DOM
// focus goes from the keyboard, and what Escape, a choice, and the
// browser's Back do. Keyboard focus is read from document.activeElement
// after every key; every check that a key did nothing reads the value and
// the stop again a second later, and shows in the same test that keys
// arrive.
// Spec: docs/specs/F13-select-picker-listbox.md. Runs against the release
// build in build/web.
import { test, expect } from '@playwright/test';
import { byId, openExample } from './support/techniques.js';

const VALUES = ['Card', 'Transfer', 'Voucher'];

const part = (page, slug, name) => byId(page, `f13-${slug}-${name}`);

/** Opens the example, from about:blank, and waits for its status line. */
const open = (page, slug) => openExample(page, 'F13', slug, part(page, slug, 'status'), { settle: 300 });

/** Expects the status line to say that `value` is chosen. */
const expectPaidBy = (page, slug, value) => expect(part(page, slug, 'status')).toHaveText(`Paying by: ${value}`);

/**
 * Names the element that has DOM focus: 'back', a part of the example
 * ('control', 'next'), the label of a list item ('Card', ...), 'slider'
 * for a picker's range input, 'outside'
 * when focus is on no element of the page's content, or a description of
 * anything else.
 */
const stop = (page, slug) => page.evaluate(([prefix, values]) => {
  const e = document.activeElement;
  if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
  if (e.tagName === 'INPUT' && e.type === 'range') return 'slider';
  const owner = e.closest('[flt-semantics-identifier]');
  const id = owner?.getAttribute('flt-semantics-identifier');
  if (id && id.startsWith(prefix)) return id.slice(prefix.length);
  const name = (e.getAttribute('aria-label') ?? e.textContent).trim();
  if (values.includes(name)) return name;
  if (e.getAttribute('role') === 'button' && name === 'Back') return 'back';
  return `other: ${e.tagName} ${e.getAttribute('role') ?? ''} ${name.slice(0, 30)}`;
}, [`f13-${slug}-`, VALUES]);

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

/**
 * Chromium's accessibility tree: every node with a role among `roles`, as
 * [role, name, {property: value}] with the properties a select or a list
 * would carry.
 */
async function axNodes(page, roles) {
  const client = await page.context().newCDPSession(page);
  const { nodes } = await client.send('Accessibility.getFullAXTree');
  await client.detach();
  return nodes
    .filter((n) => !n.ignored && roles.includes(n.role?.value))
    .map((n) => {
      const props = {};
      for (const p of n.properties ?? []) {
        if (['expanded', 'selected', 'checked', 'valuetext', 'focusable', 'hasPopup'].includes(p.name)) {
          props[p.name] = p.value.value;
        }
      }
      return [n.role.value, n.name?.value ?? '', props];
    });
}

/** The roles a select, a list, or their items would have. (Chromium puts
 * a group of its own in every page, so an option group is not looked for.) */
const SELECT_ROLES = ['combobox', 'listbox', 'option', 'PopUpButton', 'MenuListPopup', 'MenuListOption'];

const DROPDOWNS = { 'good-form-field': 'Payment type Card', 'bad-no-label': 'Card' };

test.describe('a DropdownButton', () => {
  for (const [slug, name] of Object.entries(DROPDOWNS)) {
    test(`${slug}: a button whose name holds the value, not a combobox (FL-640)`, async ({ page }) => {
      await open(page, slug);
      const control = part(page, slug, 'control');
      await expect(control).toHaveAttribute('role', 'button');
      await expect(control).toHaveAttribute('aria-expanded', 'false');
      await expect(page.getByRole('button', { name, exact: true })).toHaveCount(1);
      expect(await axNodes(page, SELECT_ROLES)).toEqual([]);
      // bad-no-label: the label is text of its own, outside the button.
      await expect(page.getByRole('button', { name: /Payment type/ })).toHaveCount(slug === 'bad-no-label' ? 0 : 1);
      if (slug === 'bad-no-label') await expect(page.getByText('Payment type', { exact: true })).toHaveCount(1);
    });

    test(`${slug}: Enter opens a menu on the chosen item; no item says it is chosen (FL-641)`, async ({ page }) => {
      await open(page, slug);
      expect(await keys(page, slug, 2)).toEqual(['back', 'control']);
      await press(page, 'Enter');
      const menu = page.getByRole('menu', { name: 'Popup menu' });
      await expect(menu).toHaveCount(1);
      const items = page.locator('[role=menuitem]');
      await expect(items).toHaveCount(3);
      for (const [i, value] of VALUES.entries()) {
        await expect(items.nth(i)).toHaveAttribute('aria-label', value);
        for (const attribute of ['aria-selected', 'aria-checked', 'aria-current']) {
          expect(await items.nth(i).getAttribute(attribute), `${value} ${attribute}`).toBeNull();
        }
      }
      expect(await stop(page, slug)).toBe('Card');
      expect(await axNodes(page, SELECT_ROLES)).toEqual([]);
      for (const [role, , props] of await axNodes(page, ['menuitem'])) {
        expect(props.selected, role).toBeUndefined();
        expect(props.checked, role).toBeUndefined();
      }
    });

    test(`${slug}: Down and Enter choose the next value, and focus goes back to the control`, async ({ page }) => {
      await open(page, slug);
      await keys(page, slug, 2);
      await press(page, 'Enter');
      expect(await keys(page, slug, 3, 'ArrowDown')).toEqual(['Transfer', 'Voucher', 'Voucher']);
      expect(await keys(page, slug, 1, 'ArrowUp')).toEqual(['Transfer']);
      await press(page, 'Enter');
      await expect(page.getByRole('menu')).toHaveCount(0);
      await expectPaidBy(page, slug, 'Transfer');
      expect(await stop(page, slug)).toBe('control');
      await expect(part(page, slug, 'control')).toHaveAttribute('aria-expanded', 'false');
      const chosen = slug === 'bad-no-label' ? 'Transfer' : 'Payment type Transfer';
      await expect(page.getByRole('button', { name: chosen, exact: true })).toHaveCount(1);
    });

    test(`${slug}: Escape closes the menu with nothing chosen; Home, End and a letter do nothing (FL-782, FL-645)`, async ({ page }) => {
      await open(page, slug);
      await keys(page, slug, 2);
      await press(page, 'Enter');
      for (const key of ['End', 'v', 't']) {
        await press(page, key);
        await page.waitForTimeout(1000);
        expect(await stop(page, slug), key).toBe('Card');
      }
      // Keys arrive: Down moves, and Home then does not move back.
      await press(page, 'ArrowDown');
      expect(await stop(page, slug)).toBe('Transfer');
      await press(page, 'Home');
      await page.waitForTimeout(1000);
      expect(await stop(page, slug)).toBe('Transfer');
      await press(page, 'Escape');
      await expect(page.getByRole('menu')).toHaveCount(0);
      await expectPaidBy(page, slug, 'Card');
      expect(await stop(page, slug)).toBe('control');
    });

    test(`${slug}: Tab stays in the open menu (FL-781)`, async ({ page }) => {
      await open(page, slug);
      await keys(page, slug, 2);
      await press(page, 'Enter');
      expect(await keys(page, slug, 2)).toEqual(['Transfer', 'Voucher']);
      await expect(page.getByRole('menu')).toHaveCount(1);
    });

    test(`${slug}: a click chooses, and the browser's Back closes the menu and the screen stays`, async ({ page }) => {
      await open(page, slug);
      await part(page, slug, 'control').click();
      await page.locator('[role=menuitem][aria-label=Voucher]').click();
      await expectPaidBy(page, slug, 'Voucher');
      await part(page, slug, 'control').click();
      await expect(page.getByRole('menu')).toHaveCount(1);
      await page.goBack();
      await expect(page.getByRole('menu')).toHaveCount(0);
      await expectPaidBy(page, slug, 'Voucher');
      expect(page.url()).toContain(`/t/F13/${slug}`);
    });
  }
});

/** The slider of the picker shown on the page. */
const slider = (page) => page.getByRole('slider');

/**
 * Turns the picker shown on by one row with the mouse wheel. (A mouse
 * drag does not scroll on the web: Flutter's scroll behaviour leaves the
 * mouse out of drags.)
 */
async function wheelOn(page) {
  const box = await page.locator('flt-semantics:has(> input[type=range])').last().boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 40);
  await page.mouse.wheel(0, 40);
  await page.waitForTimeout(1000);
}

test.describe('a CupertinoPicker', () => {
  test('good-picker: a slider with the value and no name; the label is on the element around it (FL-028, FL-640)', async ({ page }) => {
    await open(page, 'good-picker');
    const control = part(page, 'good-picker', 'control');
    await expect(control).toHaveAttribute('aria-label', /^Payment type/);
    await expect(slider(page)).toHaveCount(1);
    await expect(control.getByRole('slider')).toHaveAttribute('aria-valuetext', 'Card');
    await expect(page.getByRole('slider', { name: /Payment type/ })).toHaveCount(0);
    const sliders = await axNodes(page, ['slider']);
    expect(sliders.map(([, name]) => name)).toEqual(['']);
    expect(await axNodes(page, SELECT_ROLES)).toEqual([]);
    await wheelOn(page);
    await expectPaidBy(page, 'good-picker', 'Transfer');
    await expect(control.getByRole('slider')).toHaveAttribute('aria-valuetext', 'Transfer');
  });

  test('good-picker: Tab goes past the picker, both ways (FL-644)', async ({ page }) => {
    await open(page, 'good-picker');
    // Flutter handles Tab on the page, and the picker has no focus node.
    expect(await keys(page, 'good-picker', 2)).toEqual(['back', 'next']);
    expect(await keys(page, 'good-picker', 1, 'Shift+Tab')).toEqual(['back']);
  });

  test("good-picker: with the browser's focus put on the slider, as a screen reader's cursor does, the arrow keys move it", async ({ page }) => {
    await open(page, 'good-picker');
    await slider(page).focus();
    await page.waitForTimeout(400);
    expect(await stop(page, 'good-picker')).toBe('slider');
    await press(page, 'ArrowUp');
    await expectPaidBy(page, 'good-picker', 'Transfer');
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Transfer');
  });

  test('good-popup-picker: a button named by its label and value; Space opens the popup and Enter does not (FL-002)', async ({ page }) => {
    await open(page, 'good-popup-picker');
    const control = part(page, 'good-popup-picker', 'control');
    await expect(control).toHaveAttribute('role', 'button');
    expect(await control.getAttribute('aria-expanded')).toBeNull();
    await expect(page.getByRole('button', { name: 'Payment type Card', exact: true })).toHaveCount(1);
    expect(await keys(page, 'good-popup-picker', 2)).toEqual(['back', 'control']);
    await press(page, 'Enter');
    await page.waitForTimeout(1000);
    await expect(slider(page)).toHaveCount(0);
    // Keys arrive: Space opens it.
    await press(page, 'Space');
    await expect(slider(page)).toHaveCount(1);
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Card');
    const sliders = await axNodes(page, ['slider']);
    expect(sliders.map(([, name]) => name)).toEqual(['']);
  });

  test("good-popup-picker: in the popup, Down does nothing; the browser's own Tab reaches the slider, where the arrow keys move it; Escape closes the popup (FL-644)", async ({ page }) => {
    await open(page, 'good-popup-picker');
    await keys(page, 'good-popup-picker', 2);
    await press(page, 'Space');
    await expect(slider(page)).toHaveCount(1);
    // Flutter's focus is on the popup's route, which has no element.
    expect(await stop(page, 'good-popup-picker')).toBe('outside');
    await press(page, 'ArrowDown');
    await page.waitForTimeout(1000);
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Card');
    // The popup has nothing Flutter can focus, so Flutter leaves Tab to
    // the browser, which moves to the slider's range input. There the
    // arrow keys step the input, and the engine passes each step on.
    expect(await keys(page, 'good-popup-picker', 1)).toEqual(['slider']);
    await press(page, 'ArrowUp');
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Transfer');
    await press(page, 'ArrowDown');
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Card');
    await press(page, 'ArrowRight');
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Transfer');
    await press(page, 'Escape');
    await expect(slider(page)).toHaveCount(0);
    await expectPaidBy(page, 'good-popup-picker', 'Transfer');
    await expect(page.getByRole('button', { name: 'Payment type Transfer', exact: true })).toHaveCount(1);
  });

  test('good-popup-picker: the mouse wheel turns the picker in the popup', async ({ page }) => {
    await open(page, 'good-popup-picker');
    await part(page, 'good-popup-picker', 'control').click();
    await expect(slider(page)).toHaveCount(1);
    // The popup slides up for a moment.
    await page.waitForTimeout(1000);
    await wheelOn(page);
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Transfer');
  });

  test("good-popup-picker: the browser's Back closes the popup and the screen stays", async ({ page }) => {
    await open(page, 'good-popup-picker');
    await part(page, 'good-popup-picker', 'control').click();
    await expect(slider(page)).toHaveCount(1);
    await page.goBack();
    await expect(slider(page)).toHaveCount(0);
    await expect(part(page, 'good-popup-picker', 'status')).toHaveCount(1);
  });
});

test.describe('a DropdownMenu with selectOnly', () => {
  /** The element the engine makes for the field: a button with an expanded state. */
  const field = (page) => part(page, 'bad-select-only-menu', 'control').locator('[role=button][aria-expanded]');

  test('bad-select-only-menu: a button with no name and no value (FL-642)', async ({ page }) => {
    await open(page, 'bad-select-only-menu');
    await expect(field(page)).toHaveCount(1);
    await expect(field(page)).toHaveAttribute('aria-expanded', 'false');
    expect(await field(page).getAttribute('aria-label')).toBeNull();
    expect((await field(page).textContent()).trim()).toBe('');
    expect(await field(page).getAttribute('tabindex')).toBeNull();
    const buttons = await axNodes(page, ['button']);
    expect(buttons.filter(([, , props]) => 'expanded' in props)).toEqual([['button', '', { expanded: false }]]);
    // Neither the label nor the value is anywhere on the page but the
    // status line.
    await expect(page.getByText('Payment type')).toHaveCount(0);
    await expect(page.getByLabel('Payment type')).toHaveCount(0);
    await expect(page.getByText('Card', { exact: true })).toHaveCount(0);
    expect(await axNodes(page, SELECT_ROLES)).toEqual([]);
  });

  test('bad-select-only-menu: a click opens a list of plain buttons that marks no item chosen (FL-641)', async ({ page }) => {
    await open(page, 'bad-select-only-menu');
    await part(page, 'bad-select-only-menu', 'control').click();
    await expect(field(page)).toHaveAttribute('aria-expanded', 'true');
    for (const value of VALUES) {
      const item = page.getByRole('button', { name: value, exact: true });
      await expect(item).toHaveCount(1);
      for (const attribute of ['aria-selected', 'aria-checked', 'aria-current']) {
        expect(await item.getAttribute(attribute), `${value} ${attribute}`).toBeNull();
      }
    }
    expect(await axNodes(page, [...SELECT_ROLES, 'menu', 'menuitem'])).toEqual([]);
    await page.getByRole('button', { name: 'Voucher', exact: true }).click();
    await expectPaidBy(page, 'bad-select-only-menu', 'Voucher');
  });

  test("bad-select-only-menu: Tab moves Flutter's focus to the field, where the browser's focus cannot follow (FL-642)", async ({ page }) => {
    await open(page, 'bad-select-only-menu');
    expect(await keys(page, 'bad-select-only-menu', 1)).toEqual(['back']);
    // The next Tab goes to the field's trailing icon, which has no
    // element: the browser's focus stays on Back.
    await press(page, 'Tab');
    expect(await stop(page, 'bad-select-only-menu')).toBe('back');
    // Keys still reach the field: Enter opens it, Down and Enter choose.
    await press(page, 'Enter');
    await expect(field(page)).toHaveAttribute('aria-expanded', 'true');
    await press(page, 'ArrowDown');
    await press(page, 'Enter');
    await expectPaidBy(page, 'bad-select-only-menu', 'Transfer');
  });

  test("bad-select-only-menu: the browser's Back leaves the screen with the list open (FL-481)", async ({ page }) => {
    await open(page, 'bad-select-only-menu');
    await part(page, 'bad-select-only-menu', 'control').click();
    await expect(field(page)).toHaveAttribute('aria-expanded', 'true');
    await page.goBack();
    await expect(part(page, 'bad-select-only-menu', 'status')).toHaveCount(0);
  });
});

// L3 for F15 Combobox and autocomplete on web: what each example's field
// and its suggestions are, what Flutter writes to its announcement element
// as the suggestions change, and what the arrow keys, Enter, Escape, a
// click and the browser's Back do. Keyboard focus is read from
// document.activeElement after every key; every check that a key did
// nothing reads again later, and shows in the same test that keys arrive.
// Spec: docs/specs/F15-combobox-autocomplete.md. Runs against the release
// build in build/web.
import { test, expect } from '@playwright/test';
import { byId, openExample } from './support/techniques.js';

const all = ['good-autocomplete', 'good-dropdown-menu', 'bad-no-label'];
// The examples whose field is an Autocomplete.
const autocompletes = ['good-autocomplete', 'bad-no-label'];
const SUGGESTED = ['Lisbon', 'London', 'Lyon'];
const PLACES = ['Lisbon', 'London', 'Lyon', 'Madrid', 'Paris', 'Prague', 'Rome', 'Vienna'];

const part = (page, slug, name) => byId(page, `f15-${slug}-${name}`);
/** The field's <input>. */
const input = (page, slug) => part(page, slug, 'field').locator('input');
const status = (page, slug) => part(page, slug, 'status');

/**
 * Opens the example from about:blank, waits for its status line and for
 * Flutter to attach its text editing, and starts recording everything
 * Flutter writes to its announcement elements, which it empties again
 * after 300 ms (FL-012).
 */
async function open(page, slug) {
  await openExample(page, 'F15', slug, status(page, slug), { settle: 600 });
  await page.evaluate(() => {
    window.announced = [];
    for (const politeness of ['polite', 'assertive']) {
      const element = document.querySelector(`flt-announcement-${politeness}`);
      new MutationObserver(() => {
        const text = element.textContent.replace(/ /g, ' ').trim();
        if (text) window.announced.push(`${politeness}: ${text}`);
      }).observe(element, { childList: true, characterData: true, subtree: true });
    }
  });
}

const announced = (page) => page.evaluate(() => window.announced);

/**
 * Names the element that has DOM focus: 'field', 'next' (Search), 'back',
 * 'outside' when focus is on no element of the page's content (the body,
 * or the Flutter view itself), or a description of anything else.
 */
const stop = (page, slug) => page.evaluate((prefix) => {
  const e = document.activeElement;
  if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
  const owner = e.closest('[flt-semantics-identifier]');
  const id = owner?.getAttribute('flt-semantics-identifier');
  if (id && id.startsWith(prefix)) return id.slice(prefix.length);
  if (e.getAttribute('role') === 'button' && e.textContent.trim() === 'Back') return 'back';
  return `other: ${e.tagName} ${e.getAttribute('role') ?? ''} ${e.textContent.trim().slice(0, 30)}`;
}, `f15-${slug}-`);

async function press(page, key) {
  await page.keyboard.press(key);
  // Flutter moves DOM focus, and rebuilds the list, on the next frames.
  await page.waitForTimeout(500);
}

/** The suggestions on the page, by their text, in order. */
const shown = (page) => page.evaluate((places) => [...document.querySelectorAll('flt-semantics')]
  .filter((e) => places.includes(e.textContent.trim()) && !e.querySelector('flt-semantics'))
  .map((e) => e.textContent.trim()), PLACES);

/** Every element of a suggestion, with its role and its ARIA states. */
const suggestionElements = (page) => page.evaluate((places) => [...document.querySelectorAll('flt-semantics')]
  .filter((e) => places.includes(e.textContent.trim()) && !e.querySelector('flt-semantics'))
  .map((e) => ({
    text: e.textContent.trim(),
    role: e.getAttribute('role'),
    selected: e.getAttribute('aria-selected'),
    current: e.getAttribute('aria-current'),
    focused: e === document.activeElement,
  })), PLACES);

/** Tabs from the top of the screen to the field: Back, then the field. */
async function tabToField(page, slug) {
  for (const expected of ['back', 'field']) {
    await press(page, 'Tab');
    expect(await stop(page, slug)).toBe(expected);
  }
}

/** Opens the example, tabs to the field and types `text` into it. */
async function typeIn(page, slug, text) {
  await open(page, slug);
  await tabToField(page, slug);
  await page.keyboard.type(text, { delay: 60 });
  await page.waitForTimeout(600);
  await expect(input(page, slug)).toHaveValue(text);
}

test.describe('the field', () => {
  for (const slug of all) {
    test(`${slug}: a text box, with no combo box role, no popup, no open state and no active option`, async ({ page }) => {
      await open(page, slug);
      const box = input(page, slug);
      await expect(box).toHaveRole('textbox');
      if (slug === 'bad-no-label') {
        await expect(box).toHaveAccessibleName('');
      } else {
        await expect(box).toHaveAccessibleName('Destination');
        await expect(box).toHaveAttribute('aria-label', 'Destination');
      }
      await typeIn(page, slug, 'l');
      expect(await shown(page)).toEqual(SUGGESTED);
      // FL-660, FL-661, FL-665, FL-775: none of what a combo box has.
      for (const attribute of ['role', 'aria-expanded', 'aria-haspopup', 'aria-controls', 'aria-activedescendant', 'aria-autocomplete']) {
        await expect(box, attribute).not.toHaveAttribute(attribute);
      }
      await expect(page.getByRole('combobox')).toHaveCount(0);
      await expect(page.getByRole('listbox')).toHaveCount(0);
      await expect(page.getByRole('option')).toHaveCount(0);
    });
  }

  test('bad-no-label: "Destination" is text of its own, outside the field', async ({ page }) => {
    await open(page, 'bad-no-label');
    await expect(page.getByText('Destination', { exact: true })).toHaveCount(1);
    await expect(page.getByRole('textbox', { name: 'Destination' })).toHaveCount(0);
  });

  test('good-dropdown-menu: Tab goes from Back to the field to Search, with no unnamed stop', async ({ page }) => {
    await open(page, 'good-dropdown-menu');
    const stops = [];
    for (let i = 0; i < 3; i++) {
      await press(page, 'Tab');
      stops.push(await stop(page, 'good-dropdown-menu'));
    }
    expect(stops).toEqual(['back', 'field', 'next']);
  });
});

test.describe('Autocomplete', () => {
  for (const slug of autocompletes) {
    test(`${slug}: its suggestions are buttons with no state`, async ({ page }) => {
      await typeIn(page, slug, 'l');
      const elements = await suggestionElements(page);
      expect(elements.map((e) => e.text)).toEqual(SUGGESTED);
      for (const e of elements) {
        expect(e.role, e.text).toBe('button');
        expect(e.selected, e.text).toBeNull();
      }
    });

    test(`${slug}: "Search results found" when the list appears, "No results found" when it empties, never a count`, async ({ page }) => {
      await typeIn(page, slug, 'l');
      await expect.poll(() => announced(page)).toEqual(['polite: Search results found']);
      // FL-663: three suggestions becoming one is not announced.
      await page.keyboard.type('o');
      await expect.poll(() => shown(page)).toEqual(['London']);
      await page.waitForTimeout(800);
      expect(await announced(page)).toEqual(['polite: Search results found']);
      await press(page, 'Backspace');
      await page.keyboard.type('x');
      await expect.poll(() => shown(page)).toEqual([]);
      await expect.poll(() => announced(page)).toEqual(['polite: Search results found', 'polite: No results found']);
    });

    test(`${slug}: Down moves a highlight no element reports; DOM focus stays on the field (FL-662)`, async ({ page }) => {
      await typeIn(page, slug, 'l');
      await press(page, 'ArrowDown');
      expect(await stop(page, slug)).toBe('field');
      await expect(input(page, slug)).toHaveValue('l');
      await expect(input(page, slug)).not.toHaveAttribute('aria-activedescendant');
      for (const e of await suggestionElements(page)) {
        expect(e.focused, e.text).toBe(false);
        expect(e.selected, e.text).toBeNull();
      }
      await page.waitForTimeout(1000);
      expect(await stop(page, slug)).toBe('field');
      // The highlight was on London: Enter chooses it.
      await press(page, 'Enter');
      await expect(status(page, slug)).toHaveText('Going to: London');
      await expect(input(page, slug)).toHaveValue('London');
      expect(await shown(page)).toEqual([]);
    });
  }

  test('good-autocomplete: after Enter, DOM focus is on no element, though Flutter keeps focus on the field (FL-664)', async ({ page }) => {
    const slug = 'good-autocomplete';
    await typeIn(page, slug, 'l');
    await press(page, 'ArrowDown');
    await press(page, 'Enter');
    await expect(status(page, slug)).toHaveText('Going to: London');
    expect(await stop(page, slug)).toBe('outside');
    await page.waitForTimeout(1000);
    expect(await stop(page, slug)).toBe('outside');
    // A letter typed now goes nowhere.
    await page.keyboard.type('x');
    await page.waitForTimeout(500);
    await expect(input(page, slug)).toHaveValue('London');
    // Flutter's focus is still on the field: Tab goes on to Search, the
    // control after it (good-dropdown-menu, which cannot keep focus, goes
    // back to Back).
    await press(page, 'Tab');
    expect(await stop(page, slug)).toBe('next');
  });

  test('good-autocomplete: Escape closes the list, with nothing chosen and DOM focus on the field', async ({ page }) => {
    const slug = 'good-autocomplete';
    await typeIn(page, slug, 'l');
    await press(page, 'Escape');
    await expect.poll(() => shown(page)).toEqual([]);
    expect(await stop(page, slug)).toBe('field');
    await expect(status(page, slug)).toHaveText('Going to: not chosen');
    // The field still takes typing.
    await page.keyboard.type('o');
    await expect(input(page, slug)).toHaveValue('lo');
  });

  test('good-autocomplete: a click on a suggestion chooses it', async ({ page }) => {
    const slug = 'good-autocomplete';
    await typeIn(page, slug, 'l');
    await page.locator('flt-semantics').filter({ hasText: /^London$/ }).last().click();
    await expect(status(page, slug)).toHaveText('Going to: London');
    await expect(input(page, slug)).toHaveValue('London');
  });

  test("good-autocomplete: the browser's Back with the list open leaves the screen (FL-481)", async ({ page }) => {
    const slug = 'good-autocomplete';
    await typeIn(page, slug, 'l');
    await page.goBack();
    await expect(status(page, slug)).toHaveCount(0);
  });
});

test.describe('DropdownMenu', () => {
  const slug = 'good-dropdown-menu';

  test(`${slug}: its entries are buttons with no state, and nothing is announced`, async ({ page }) => {
    await typeIn(page, slug, 'l');
    expect(await shown(page)).toEqual(SUGGESTED);
    for (const e of await suggestionElements(page)) {
      expect(e.selected, e.text).toBeNull();
      expect(e.role, e.text).toBe('button');
    }
    await page.keyboard.type('x');
    await expect.poll(() => shown(page)).toEqual([]);
    await page.waitForTimeout(800);
    expect(await announced(page)).toEqual([]);
  });

  test(`${slug}: Down puts the suggestion in the field, Enter chooses it, and DOM focus is then on no element (FL-461)`, async ({ page }) => {
    await typeIn(page, slug, 'l');
    await press(page, 'ArrowDown');
    expect(await stop(page, slug)).toBe('field');
    await expect(input(page, slug)).toHaveValue('London');
    await press(page, 'Enter');
    await expect(status(page, slug)).toHaveText('Going to: London');
    expect(await stop(page, slug)).toBe('outside');
    // Flutter's focus went with it: Tab starts again from Back.
    await press(page, 'Tab');
    expect(await stop(page, slug)).toBe('back');
  });

  test(`${slug}: Escape closes the list, with nothing chosen and DOM focus on the field`, async ({ page }) => {
    await typeIn(page, slug, 'l');
    await press(page, 'Escape');
    await expect.poll(() => shown(page)).toEqual([]);
    expect(await stop(page, slug)).toBe('field');
    await expect(status(page, slug)).toHaveText('Going to: not chosen');
    await page.keyboard.type('o');
    await expect(input(page, slug)).toHaveValue('lo');
  });

  test(`${slug}: the browser's Back with the list open leaves the screen (FL-481)`, async ({ page }) => {
    await typeIn(page, slug, 'l');
    await page.goBack();
    await expect(status(page, slug)).toHaveCount(0);
  });
});

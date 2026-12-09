// L3 for C11 Popover on web: what each example's button and popover are,
// where keyboard focus goes when the popover opens and while it is shown,
// and what Escape, a click outside, and the browser's Back do. Keyboard
// focus is read from document.activeElement after every key; every check
// that a key did nothing reads the popover and the stop again a second
// later, and shows in the same test that keys arrive.
// Spec: docs/specs/C11-popover.md. Runs against the release build in
// build/web.
import { test, expect } from '@playwright/test';
import { byId, technique } from './support/techniques.js';

const { open, expectCount } = technique('C11', { countLabel: 'Closed' });

const good = ['good-material', 'good-widgets'];
const all = [...good, 'bad-no-state', 'bad-tab-skips', 'bad-back-leaves'];
// The examples whose popover takes keyboard focus when it opens.
const focusMoves = all.filter((s) => s !== 'bad-tab-skips');

const control = (page, slug, part) => byId(page, `c11-${slug}-${part}`);

/**
 * Names the element that has DOM focus: 'back', a part of the example
 * ('next', 'open', 'close'), 'outside' when focus is on no element of the
 * page's content (the body, or the Flutter view itself), or a description
 * of anything else.
 */
const stop = (page, slug) => page.evaluate((prefix) => {
  const e = document.activeElement;
  if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
  const owner = e.closest('[flt-semantics-identifier]');
  const id = owner?.getAttribute('flt-semantics-identifier');
  if (id && id.startsWith(prefix)) return id.slice(prefix.length);
  if (e.getAttribute('role') === 'button' && e.textContent.trim() === 'Back') return 'back';
  return `other: ${e.tagName} ${e.getAttribute('role') ?? ''} ${e.textContent.trim().slice(0, 30)}`;
}, `c11-${slug}-`);

async function press(page, key) {
  await page.keyboard.press(key);
  // Flutter moves DOM focus on the next frame.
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

/** The popover is on the page (its own element and its Close button), or gone. */
async function expectShown(page, slug, shown) {
  await expect(control(page, slug, 'close'), 'Close').toHaveCount(shown ? 1 : 0);
  await expect(control(page, slug, 'popover'), 'the popover').toHaveCount(shown ? 1 : 0);
}

/** Opens the example, tabs to Difficulty (Back and Directions first), and presses Enter. */
async function showByKeyboard(page, slug) {
  await open(page, slug);
  expect(await tabs(page, slug, 3)).toEqual(['back', 'next', 'open']);
  await press(page, 'Enter');
  await expectShown(page, slug, true);
}

/** Expects the popover closed on the example's page, the count at `n`, and DOM focus on Difficulty. */
async function expectClosed(page, slug, n, { focus = 'open' } = {}) {
  await expectShown(page, slug, false);
  await expectCount(page, slug, n);
  if (focus) await expect.poll(() => stop(page, slug)).toBe(focus);
}

test.describe('every example', () => {
  for (const slug of all) {
    test(`${slug}: Difficulty, and the popover's heading, text, and Close button`, async ({ page }) => {
      await open(page, slug);
      const button = control(page, slug, 'open');
      await expect(button).toHaveRole('button');
      await expect(button).toHaveAccessibleName('Difficulty');
      await expectCount(page, slug, 0);
      await expectShown(page, slug, false);
      await button.click();
      await expectShown(page, slug, true);
      await expect(page.getByRole('heading', { name: 'Moderate', level: 3 })).toBeVisible();
      await expect(page.getByText('300 m of climbing.')).toBeVisible();
      await expect(control(page, slug, 'close')).toHaveRole('button');
      await expect(control(page, slug, 'close')).toHaveAccessibleName('Close');
    });

    // The popover's elements come straight after Difficulty in the page,
    // which is the order a screen reader reads them in.
    test(`${slug}: the popover comes straight after Difficulty in the page`, async ({ page }) => {
      await open(page, slug);
      await control(page, slug, 'open').click();
      await expectShown(page, slug, true);
      const order = await page.evaluate((prefix) => [...document.querySelectorAll('flt-semantics-host *')]
        .map((e) => {
          const id = e.getAttribute('flt-semantics-identifier');
          if (id && id.startsWith(prefix)) return id.slice(prefix.length);
          return [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
        })
        .filter((n) => ['count', 'next', 'open', 'popover', 'Moderate', '300 m of climbing.', 'close'].includes(n)),
      `c11-${slug}-`);
      expect(order).toEqual(['count', 'next', 'open', 'popover', 'Moderate', '300 m of climbing.', 'close']);
      await expect(page.getByRole('heading', { name: 'Moderate', level: 3 })).toBeVisible();
    });
  }
});

test.describe('aria-expanded', () => {
  for (const slug of all.filter((s) => s !== 'bad-no-state')) {
    test(`${slug}: Difficulty says whether the popover is shown`, async ({ page }) => {
      await open(page, slug);
      const button = control(page, slug, 'open');
      await expect(button).toHaveAttribute('aria-expanded', 'false');
      await button.click();
      await expectShown(page, slug, true);
      await expect(button).toHaveAttribute('aria-expanded', 'true');
      await control(page, slug, 'close').click();
      await expectShown(page, slug, false);
      await expect(button).toHaveAttribute('aria-expanded', 'false');
    });
  }

  // The defect. Written to fail when the button gets the attribute. The
  // positive control, on the same page: good-widgets, opened after it, has
  // it.
  test('bad-no-state: Difficulty has no aria-expanded, open or closed', async ({ page }) => {
    const slug = 'bad-no-state';
    await open(page, slug);
    const button = control(page, slug, 'open');
    await expect(button).toHaveRole('button');
    await expect(button).not.toHaveAttribute('aria-expanded');
    await button.click();
    await expectShown(page, slug, true);
    await expect(button).not.toHaveAttribute('aria-expanded');
    await open(page, 'good-widgets');
    await control(page, 'good-widgets', 'open').click();
    await expect(control(page, 'good-widgets', 'open')).toHaveAttribute('aria-expanded', 'true');
  });
});

test.describe('the keyboard (2.4.3)', () => {
  // Measured on the web (docs/specs/C11-popover.md, section 7): Tab from
  // Close leaves the page for the browser's own stops and comes back to
  // Close, so it never reaches the page behind; Shift+Tab from Close goes
  // back to Difficulty, as from an HTML popover.
  for (const slug of focusMoves) {
    test(`${slug}: Enter moves focus to Close; Tab never reaches the page behind, Shift+Tab goes back to Difficulty`, async ({ page }) => {
      await showByKeyboard(page, slug);
      await expect.poll(() => stop(page, slug)).toBe('close');
      expect(await tabs(page, slug, 4)).toEqual(['outside', 'close', 'outside', 'close']);
      await expectShown(page, slug, true);
      expect(await tabs(page, slug, 1, 'Shift+Tab')).toEqual(['open']);
      await expectShown(page, slug, true);
    });

    test(`${slug}: Enter on Close closes the popover, and focus goes back to Difficulty`, async ({ page }) => {
      await showByKeyboard(page, slug);
      await expect.poll(() => stop(page, slug)).toBe('close');
      await press(page, 'Enter');
      await expectClosed(page, slug, 1);
    });
  }

  // bad-tab-skips on the web, as measured: Tab from Difficulty goes into
  // the popover next, by the order of the page, unlike on Android and iOS;
  // and Escape from there closes it but leaves DOM focus on nothing of the
  // page, not on Difficulty. Then, on the same page, the positive control:
  // shown again, Escape from Difficulty puts focus back on it. Written to
  // fail when either changes.
  test('bad-tab-skips: on the web Tab goes into the popover, and Escape from there loses focus', async ({ page }) => {
    const slug = 'bad-tab-skips';
    await showByKeyboard(page, slug);
    expect(await stop(page, slug)).toBe('open');
    expect(await tabs(page, slug, 1)).toEqual(['close']);
    await expectShown(page, slug, true);
    await press(page, 'Escape');
    await expectClosed(page, slug, 1, { focus: 'outside' });
    await control(page, slug, 'open').click();
    await expectShown(page, slug, true);
    expect(await stop(page, slug)).toBe('open');
    await press(page, 'Escape');
    await expectClosed(page, slug, 2);
  });

  for (const slug of all) {
    test(`${slug}: Escape closes the popover, and focus goes back to Difficulty`, async ({ page }) => {
      await showByKeyboard(page, slug);
      await press(page, 'Escape');
      await expectClosed(page, slug, 1);
    });
  }
});

test.describe('the pointer', () => {
  for (const slug of all) {
    test(`${slug}: a click on the popover keeps it, a click outside closes it`, async ({ page }) => {
      await open(page, slug);
      await control(page, slug, 'open').click();
      await expectShown(page, slug, true);
      // With the mouse at the text's place: the page's text elements take
      // no pointer events of their own.
      const text = await page.getByText('300 m of climbing.').boundingBox();
      await page.mouse.click(text.x + text.width / 2, text.y + text.height / 2);
      await page.waitForTimeout(1000);
      await expectShown(page, slug, true);
      await expectCount(page, slug, 0);
      const box = await control(page, slug, 'open').boundingBox();
      await page.mouse.click(page.viewportSize().width - 8, box.y + box.height / 2);
      await expectClosed(page, slug, 1, { focus: null });
    });
  }
});

// The browser's Back, as the history event it makes (page.goBack()), which
// Flutter's web engine answers with popRoute (I08).
test.describe('the browser\'s Back (the history event)', () => {
  for (const slug of all.filter((s) => s !== 'bad-back-leaves')) {
    test(`${slug}: history back closes the popover and the screen stays`, async ({ page }) => {
      await showByKeyboard(page, slug);
      await page.goBack({ waitUntil: 'commit' });
      await expectClosed(page, slug, 1);
      expect(page.url()).toMatch(new RegExp(`#/t/C11/${slug}$`));
    });
  }

  // The defect, on the web too: history back with the popover shown
  // leaves the example's screen for the technique's. Written to fail when
  // it closes the popover instead.
  test('bad-back-leaves: history back leaves the screen with the popover shown', async ({ page }) => {
    const slug = 'bad-back-leaves';
    await showByKeyboard(page, slug);
    await page.goBack({ waitUntil: 'commit' });
    await expect(page.getByRole('heading', { name: 'Popover', level: 1 })).toBeVisible();
    await expect(control(page, slug, 'count')).toHaveCount(0);
    await expectShown(page, slug, false);
    expect(page.url()).toMatch(/#\/t\/C11$/);
  });
});

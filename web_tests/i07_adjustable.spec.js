// L3 for I07 Adjustable on web: what the browser's accessibility tree
// exposes. Spec: docs/specs/I07-adjustable.md. Runs against the release
// build in build/web.
//
// Every node with an increase or decrease action is a `flt-semantics`
// element that carries the label, with an `<input type="range"
// role="slider">` inside it that has the value and no name (FL-028): the
// web is a limitation for this reason. What a step does is the same as on
// Android and iOS, and is asserted here through the input's change event,
// which is how a screen reader's adjust command reaches Flutter.
import { test, expect } from '@playwright/test';
import { byId, tabTo, technique } from './support/techniques.js';
import { CHANGE_KEY, STATE, pageReaders } from './vo/i07_vo_walks.js';

const { open, expectCount } = technique('I07', { countLabel: 'Changes' });

const wrapper = (page, slug) => byId(page, `i07-${slug}-size`);
const slider = (page, slug) => wrapper(page, slug).getByRole('slider');
const button = (page, slug, part) => byId(page, `i07-${slug}-${part}`);

const SLIDERS = ['good-material', 'good-cupertino', 'bad-stuck-step', 'bad-next-value'];
const MOVED = ['good-material', 'good-cupertino', 'bad-next-value'];
const CUPERTINO = ['good-cupertino', 'bad-no-adjust', 'bad-next-value'];

/**
 * One step through the input, as a screen reader's adjust command makes it:
 * the input's own value a step up or down, then a change event. Returns
 * whether the input had room to move.
 */
const adjust = (input, by) => input.evaluate((e, d) => {
  const before = e.value;
  if (d > 0) e.stepUp(); else e.stepDown();
  if (e.value === before) return false;
  e.dispatchEvent(new Event('change'));
  return true;
}, by);

test.describe('the sliders', () => {
  for (const slug of SLIDERS) {
    test(`${slug}: one slider reading "Medium", with "Text size" only on the element around it (FL-028)`, async ({ page }) => {
      await open(page, slug);
      await expect(page.getByRole('slider')).toHaveCount(1);
      await expect(wrapper(page, slug)).toHaveAttribute('aria-label', 'Text size');
      // Written to fail when Flutter copies the label onto the input, as
      // 3.50's source does.
      await expect(slider(page, slug)).toHaveAccessibleName('');
      await expect(slider(page, slug)).not.toHaveAttribute('aria-label', /.*/);
      await expect(slider(page, slug)).toHaveAttribute('aria-valuetext', 'Medium');
      // The numbers are a stand-in (FL-125), 0 to 2 at 1, not 0 to 3 at 1.
      await expect(slider(page, slug)).toHaveAttribute('aria-valuemin', '0');
      await expect(slider(page, slug)).toHaveAttribute('aria-valuenow', '1');
      await expect(slider(page, slug)).toHaveAttribute('aria-valuemax', '2');
    });
  }

  for (const slug of MOVED) {
    test(`${slug}: each step through the input is one size, and it stops at the ends`, async ({ page }) => {
      await open(page, slug);
      let changes = 0;
      for (const [by, text, moves] of [
        [1, 'Large', 1], [1, 'Extra large', 1], [1, 'Extra large', 0], [-1, 'Large', 1], [-1, 'Medium', 1], [-1, 'Small', 1],
        [-1, 'Small', 0], [1, 'Medium', 1],
      ]) {
        // Past an end too the input has room (FL-125), and the size stays;
        // the step back after it is the positive control.
        expect(await adjust(slider(page, slug), by), `a step to ${text}`).toBe(true);
        if (moves === 0) await page.waitForTimeout(500);
        changes += moves;
        await expectCount(page, slug, changes);
        await expect(slider(page, slug)).toHaveAttribute('aria-valuetext', text);
      }
    });
  }

  test('bad-next-value: no percentage is in the page, before or after a step; the next values never reach the web', async ({ page }) => {
    await open(page, 'bad-next-value');
    const percents = () => page.evaluate(() => [...document.querySelectorAll('flt-semantics-host *')]
      .flatMap((e) => [...e.attributes].filter((a) => a.name !== 'style').map((a) => a.value).concat([...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent)))
      // Every element but the defect text, which quotes the percentage.
      .filter((s) => /\d%/.test(s) && !/After the adjust action TalkBack's swipe up sends/.test(s)));
    expect(await percents()).toEqual([]);
    await adjust(slider(page, 'bad-next-value'), 1);
    await expectCount(page, 'bad-next-value', 1);
    expect(await percents()).toEqual([]);
  });
});

test.describe('the keyboard', () => {
  test('good-material: Tab reaches the slider and each arrow key is one size', async ({ page }) => {
    await open(page, 'good-material');
    const input = slider(page, 'good-material');
    expect(await tabTo(page, input), 'Tab reaches the slider').toBe(true);
    let changes = 0;
    for (const [key, text] of [
      ['ArrowRight', 'Large'], ['ArrowLeft', 'Medium'], ['ArrowUp', 'Large'], ['ArrowDown', 'Medium'], ['ArrowDown', 'Small'],
    ]) {
      await page.keyboard.press(key);
      await expectCount(page, 'good-material', ++changes);
      await expect(input, key).toHaveAttribute('aria-valuetext', text);
    }
    await expect(input).toBeFocused();
  });

  for (const slug of CUPERTINO) {
    test(`${slug}: Tab goes past the slider (FL-120) to the buttons; Enter on them does nothing (FL-002), and Space moves the size`, async ({ page }) => {
      await open(page, slug);
      const stops = [];
      for (let i = 0; i < 3; i++) {
        await page.keyboard.press('Tab');
        await page.waitForTimeout(150);
        stops.push(await page.evaluate(() => document.activeElement.getAttribute('flt-semantics-identifier') ?? document.activeElement.textContent.trim() ?? ''));
      }
      expect(stops.slice(1), 'after Back').toEqual([`i07-${slug}-smaller`, `i07-${slug}-larger`]);
      await expect(button(page, slug, 'larger')).toHaveRole('button');
      await expect(button(page, slug, 'larger')).toHaveAccessibleName('Larger');
      // Written to fail when Enter presses a CupertinoButton on the web;
      // the Space after it is the positive control.
      await page.keyboard.press('Enter');
      await page.waitForTimeout(500);
      await expectCount(page, slug, 0);
      await expect(button(page, slug, 'larger')).toBeFocused();
      await page.keyboard.press('Space');
      await expectCount(page, slug, 1);
      const text = async () => (slug === 'bad-no-adjust'
        ? wrapper(page, slug).textContent()
        : slider(page, slug).getAttribute('aria-valuetext'));
      expect(await text()).toBe(slug === 'bad-no-adjust' ? 'Text size Large' : 'Large');
      expect(await tabTo(page, button(page, slug, 'smaller'))).toBe(true);
      await page.keyboard.press('Space');
      await expectCount(page, slug, 2);
      expect(await text()).toBe(slug === 'bad-no-adjust' ? 'Text size Medium' : 'Medium');
    });
  }

  test('good-cupertino: at Extra large, focus goes from Larger to Smaller (FL-633), and Larger is not reported as disabled (FL-001)', async ({ page }) => {
    const slug = 'good-cupertino';
    await open(page, slug);
    expect(await tabTo(page, button(page, slug, 'larger'))).toBe(true);
    await page.keyboard.press('Space');
    await expectCount(page, slug, 1);
    // The positive control: below the end focus stays.
    await expect(button(page, slug, 'larger')).toBeFocused();
    await page.keyboard.press('Space');
    await expectCount(page, slug, 2);
    await expect(slider(page, slug)).toHaveAttribute('aria-valuetext', 'Extra large');
    await expect(button(page, slug, 'smaller')).toBeFocused();
    // Written to fail when a disabled CupertinoButton says so.
    await expect(button(page, slug, 'larger')).toHaveRole('button');
    await expect(button(page, slug, 'larger')).not.toHaveAttribute('aria-disabled', /.*/);
    await page.keyboard.press('Space');
    await expectCount(page, slug, 3);
    await expect(slider(page, slug)).toHaveAttribute('aria-valuetext', 'Large');
  });
});

// The two readings of the page that the VoiceOver walk makes, tried here
// without VoiceOver: whether the key arrived with the slider as its target,
// and the state after it.
test.describe('the page as the VoiceOver walk reads it', () => {
  for (const slug of SLIDERS) {
    test(`${slug}: the key arrives at the focused slider, and not elsewhere`, async ({ page }) => {
      await open(page, slug);
      const { readFocus, readState } = pageReaders(page, slug);
      // Nothing pressed, then the key with focus on Back.
      expect(await readFocus()).toBe(false);
      expect(await readState()).toEqual({ count: 'Changes: 0', value: 'Medium', arrived: false });
      await page.getByRole('button', { name: 'Back' }).focus();
      expect(await readFocus()).toBe(false);
      await page.keyboard.press(CHANGE_KEY);
      expect((await readState()).arrived).toBe(false);
      // Another key on the slider.
      await slider(page, slug).focus();
      expect(await readFocus()).toBe(true);
      await page.keyboard.press('Shift');
      expect((await readState()).arrived).toBe(false);
      // The walk's own order: read, then the key.
      expect(await readFocus()).toBe(true);
      await page.keyboard.press(CHANGE_KEY);
      await expectCount(page, slug, Number(STATE[slug].count.slice(-1)));
      await expect.poll(readState).toEqual({ ...STATE[slug], arrived: true });
    });
  }
});

// Each bad example is asserted to have its named defect.

test('bad-stuck-step: no step through the input and no arrow key changes it; a click on the track does', async ({ page }) => {
  const slug = 'bad-stuck-step';
  await open(page, slug);
  const input = slider(page, slug);
  for (const by of [1, 1, -1, -1]) {
    expect(await adjust(input, by), 'the input itself moved').toBe(true);
    await page.waitForTimeout(500);
    await expectCount(page, slug, 0);
    await expect(input).toHaveAttribute('aria-valuetext', 'Medium');
  }
  expect(await tabTo(page, input), 'Tab reaches the slider').toBe(true);
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(500);
    await expectCount(page, slug, 0);
    await expect(input, key).toHaveAttribute('aria-valuetext', 'Medium');
  }
  await expect(input).toBeFocused();
  // The positive control: the slider works by pointer.
  const box = await wrapper(page, slug).boundingBox();
  await page.mouse.click(box.x + box.width - 4, box.y + box.height / 2);
  await expectCount(page, slug, 1);
  await expect(input).toHaveAttribute('aria-valuetext', 'Extra large');
});

test('bad-no-adjust: plain text "Text size Medium", no slider and no role', async ({ page }) => {
  const slug = 'bad-no-adjust';
  await open(page, slug);
  await expect(page.getByRole('slider')).toHaveCount(0);
  await expect(page.locator('input[type="range"]')).toHaveCount(0);
  await expect(wrapper(page, slug)).toHaveText('Text size Medium');
  await expect(wrapper(page, slug)).not.toHaveAttribute('role', /.*/);
  await expect(wrapper(page, slug)).not.toHaveAttribute('tabindex', /.*/);
  // The positive control: the setting works, by its button.
  await button(page, slug, 'larger').click();
  await expectCount(page, slug, 1);
  await expect(wrapper(page, slug)).toHaveText('Text size Large');
});

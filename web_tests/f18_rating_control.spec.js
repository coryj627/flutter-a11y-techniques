// L3 for F18 Rating control on web: what the browser's accessibility tree
// exposes. Spec: docs/specs/F18-rating-control.md. Runs against the release
// build in build/web.
//
// A Material slider is a `flt-semantics` element that carries the label,
// with an `<input type="range" role="slider">` inside it that takes focus
// and has the value (FL-028). The radio buttons of good-radio and the star
// buttons of bad-no-value are found by their identifiers.
import { test, expect } from '@playwright/test';
import { byId, tabTo, technique } from './support/techniques.js';

const { open, expectCount } = technique('F18', { countLabel: 'Changes' });

const wrapper = (page, slug) => byId(page, `f18-${slug}-rating`);
const slider = (page, slug) => wrapper(page, slug).getByRole('slider');
const option = (page, slug, n) => byId(page, `f18-${slug}-${n}`);
const stars = (n) => (n === 1 ? '1 star' : `${n} stars`);

// slug -> [the label on the wrapper (null for none), the value at 3 stars,
// at 4, at 2].
const SLIDERS = {
  'good-slider': ['Rating', '3 of 5 stars', '4 of 5 stars', '2 of 5 stars'],
  'bad-percent': ['Rating', '60%', '80%', '40%'],
  'bad-unlabelled': [null, '3 of 5 stars', '4 of 5 stars', '2 of 5 stars'],
};

/** The number of stars whose radio button is checked; fails unless exactly one is. */
async function checked(page) {
  const on = [];
  for (let n = 1; n <= 5; n++) {
    if ((await option(page, 'good-radio', n).getAttribute('aria-checked')) === 'true') on.push(n);
  }
  expect(on, 'exactly one radio button is checked').toHaveLength(1);
  return on[0];
}

test.describe('the sliders', () => {
  for (const [slug, [label, start, up, down]] of Object.entries(SLIDERS)) {
    test(`${slug}: one slider at ${start}, named only on the element around it`, async ({ page }) => {
      await open(page, slug);
      await expect(page.getByRole('slider')).toHaveCount(1);
      if (label === null) {
        await expect(wrapper(page, slug)).not.toHaveAttribute('aria-label', /.*/);
      } else {
        await expect(wrapper(page, slug)).toHaveAttribute('aria-label', label);
      }
      // Flutter 3.47.5: the label is on the wrapper and not on the slider,
      // which has no name at all (FL-028), so good-slider and
      // bad-unlabelled are the same here. Written to fail when Flutter
      // copies the label onto the input, as 3.50's source does.
      await expect(slider(page, slug)).toHaveAccessibleName('');
      await expect(slider(page, slug)).not.toHaveAttribute('aria-label', /.*/);
      await expect(slider(page, slug)).toHaveAttribute('aria-valuetext', start);
      // The range is a stand-in (FL-125): 0 to 2, at 1, not 0 to 5 at 3.
      await expect(slider(page, slug)).toHaveAttribute('aria-valuemin', '0');
      await expect(slider(page, slug)).toHaveAttribute('aria-valuenow', '1');
      await expect(slider(page, slug)).toHaveAttribute('aria-valuemax', '2');
      // A change through the input, as a screen reader's adjust command
      // makes it, moves the rating one star.
      await slider(page, slug).focus();
      await slider(page, slug).evaluate((e) => {
        e.value = '2';
        e.dispatchEvent(new Event('change'));
      });
      await expectCount(page, slug, 1);
      await expect(slider(page, slug)).toHaveAttribute('aria-valuetext', up);
    });

    test(`${slug}: Tab reaches the slider; the arrow keys move it a star; Home and End move nothing (FL-122)`, async ({ page }) => {
      await open(page, slug);
      expect(await tabTo(page, slider(page, slug)), 'Tab reaches the slider').toBe(true);
      let changes = 0;
      for (const [key, expected] of [
        ['ArrowRight', up], ['ArrowLeft', start], ['ArrowUp', up], ['ArrowDown', start], ['ArrowDown', down],
      ]) {
        await page.keyboard.press(key);
        await expectCount(page, slug, ++changes);
        await expect(slider(page, slug), key).toHaveAttribute('aria-valuetext', expected);
      }
      // A Material Slider has no Home or End keys (FL-122): they reach the
      // browser's input, whose stand-in range is reset to the middle of
      // three after every change (FL-125), so each moves one star, as F10
      // measured. Written to fail if End and Home reach 5 and 0.
      await page.keyboard.press('End');
      await expectCount(page, slug, ++changes);
      await expect(slider(page, slug), 'End moves one star, not to 5').toHaveAttribute('aria-valuetext', start);
      await page.keyboard.press('Home');
      await expectCount(page, slug, ++changes);
      await expect(slider(page, slug), 'Home moves one star, not to 0').toHaveAttribute('aria-valuetext', down);
      expect(await slider(page, slug).evaluate((e) => e === document.activeElement), 'focus stays on the slider').toBe(true);
    });
  }

  test('bad-unlabelled: "Rating" is text of its own, outside the slider', async ({ page }) => {
    await open(page, 'bad-unlabelled');
    await expect(page.locator('flt-semantics-host').getByText('Rating', { exact: true })).toHaveCount(1);
    await expect(wrapper(page, 'bad-unlabelled').getByText('Rating', { exact: true })).toHaveCount(0);
  });

  test('good-slider: the visible value is not in the page\'s tree; the value is only the slider\'s', async ({ page }) => {
    await open(page, 'good-slider');
    await expect(page.locator('flt-semantics-host').getByText('3 of 5 stars')).toHaveCount(0);
  });
});

test.describe('good-radio', () => {
  test('a radio group named "Rating" of five radio buttons, "3 stars" checked', async ({ page }) => {
    await open(page, 'good-radio');
    const group = page.getByRole('radiogroup');
    await expect(group).toHaveCount(1);
    await expect(group).toHaveAccessibleName('Rating');
    await expect(page.getByRole('radio')).toHaveCount(5);
    for (let n = 1; n <= 5; n++) {
      const radio = option(page, 'good-radio', n);
      await expect(radio).toHaveRole('radio');
      await expect(radio).toHaveAccessibleName(stars(n));
      await expect(radio).toHaveAttribute('aria-checked', n === 3 ? 'true' : 'false');
      await expect(group.locator(`[flt-semantics-identifier="f18-good-radio-${n}"]`)).toHaveCount(1);
    }
  });

  test('a click on "4 stars" checks it and clears "3 stars"', async ({ page }) => {
    await open(page, 'good-radio');
    await option(page, 'good-radio', 4).click();
    await expectCount(page, 'good-radio', 1);
    await expect(option(page, 'good-radio', 4)).toHaveAttribute('aria-checked', 'true');
    expect(await checked(page)).toBe(4);
  });

  test('Tab goes to the checked button; the arrow keys move the rating a star; Tab then goes to the next radio button (FL-421)', async ({ page }) => {
    await open(page, 'good-radio');
    expect(await tabTo(page, option(page, 'good-radio', 3)), 'Tab reaches "3 stars"').toBe(true);
    let changes = 0;
    for (const [key, expected] of [['ArrowRight', 4], ['ArrowRight', 5], ['ArrowLeft', 4], ['ArrowUp', 3], ['ArrowDown', 4]]) {
      await page.keyboard.press(key);
      await expectCount(page, 'good-radio', ++changes);
      await expect(option(page, 'good-radio', expected), key).toHaveAttribute('aria-checked', 'true');
      expect(await checked(page)).toBe(expected);
      await expect(option(page, 'good-radio', expected), 'focus follows the rating').toBeFocused();
    }
    // Tab from "4 stars": the group holds the screen's last controls, and
    // Tab past Flutter's last control goes on in the document's order
    // (FL-421), which here is the next radio button, "5 stars". It takes
    // focus and is not checked. Written to fail if Tab leaves the group.
    await page.keyboard.press('Tab');
    await expect(option(page, 'good-radio', 5)).toBeFocused();
    await expect(option(page, 'good-radio', 5)).toHaveAttribute('aria-checked', 'false');
    expect(await checked(page)).toBe(4);
    await expectCount(page, 'good-radio', changes);
  });
});

test.describe('bad-no-value', () => {
  test('five buttons "1 star" to "5 stars", none checked, pressed, or current, before and after a click', async ({ page }) => {
    await open(page, 'bad-no-value');
    const expectNoState = async () => {
      await expect(page.getByRole('button', { name: /star/ })).toHaveCount(5);
      for (let n = 1; n <= 5; n++) {
        const button = option(page, 'bad-no-value', n).locator('xpath=descendant-or-self::*[@role="button"]').first();
        await expect(button).toHaveAccessibleName(stars(n));
        for (const attr of ['aria-checked', 'aria-pressed', 'aria-current', 'aria-selected', 'aria-valuetext']) {
          await expect(button, attr).not.toHaveAttribute(attr, /.*/);
        }
      }
      await expect(page.getByRole('radio')).toHaveCount(0);
      await expect(page.getByRole('slider')).toHaveCount(0);
    };
    await expectNoState();
    // Positive control, through the same path: the click did change the
    // rating, which only the drawing shows.
    await option(page, 'bad-no-value', 4).click();
    await expectCount(page, 'bad-no-value', 1);
    await expectNoState();
  });

  test('each star is a Tab stop of its own, and Enter presses it', async ({ page }) => {
    await open(page, 'bad-no-value');
    const first = option(page, 'bad-no-value', 1).locator('xpath=descendant-or-self::*[@role="button"]').first();
    const second = option(page, 'bad-no-value', 2).locator('xpath=descendant-or-self::*[@role="button"]').first();
    expect(await tabTo(page, first), 'Tab reaches "1 star"').toBe(true);
    await page.keyboard.press('Tab');
    await expect(second).toBeFocused();
    await page.keyboard.press('Enter');
    await expectCount(page, 'bad-no-value', 1);
  });
});

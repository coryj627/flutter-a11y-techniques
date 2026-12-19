// L3 for F18 Rating control on web: what the browser's accessibility tree
// exposes. Spec: docs/specs/F18-rating-control.md. Runs against the release
// build in build/web.
//
// A Material slider is a `flt-semantics` element that carries the label,
// with an `<input type="range" role="slider">` inside it that takes focus
// and has the value (FL-028). The radio buttons of good-radio are found by
// their identifiers.
import { test, expect } from '@playwright/test';
import { byId, tabTo, technique } from './support/techniques.js';

const { open, expectCount } = technique('F18', { countLabel: 'Changes' });

const wrapper = (page, slug) => byId(page, `f18-${slug}-rating`);
const slider = (page, slug) => wrapper(page, slug).getByRole('slider');
const option = (page, slug, n) => byId(page, `f18-${slug}-${n}`);
const stars = (n) => (n === 1 ? '1 star' : `${n} stars`);

// slug -> [the label on the wrapper (null for none), the value at 3 stars,
// at 4, at 2]. bad-no-value's value is empty at every rating.
const SLIDERS = {
  'good-slider': ['Rating', '3 of 5 stars', '4 of 5 stars', '2 of 5 stars'],
  'bad-percent': ['Rating', '60%', '80%', '40%'],
  'bad-unlabelled': [null, '3 of 5 stars', '4 of 5 stars', '2 of 5 stars'],
  'bad-no-value': ['Rating', '', '', ''],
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
      // With no value either side, bad-no-value's stand-in is 1 to 1, so
      // the browser has no step to offer a screen reader's adjust command
      // (FL-125), and the accessible value falls back to the stand-in "1".
      const [min, max] = slug === 'bad-no-value' ? ['1', '1'] : ['0', '2'];
      await expect(slider(page, slug)).toHaveAttribute('aria-valuemin', min);
      await expect(slider(page, slug)).toHaveAttribute('aria-valuenow', '1');
      await expect(slider(page, slug)).toHaveAttribute('aria-valuemax', max);
      if (slug === 'bad-no-value') return;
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
      // bad-no-value's stand-in range is 1 to 1, which the browser's End
      // and Home cannot move: they change nothing there.
      const ends = slug === 'bad-no-value' ? 0 : 1;
      await page.keyboard.press('End');
      changes += ends;
      await expectCount(page, slug, changes);
      if (ends) await expect(slider(page, slug), 'End moves one star, not to 5').toHaveAttribute('aria-valuetext', start);
      await page.keyboard.press('Home');
      changes += ends;
      await expectCount(page, slug, changes);
      if (ends) await expect(slider(page, slug), 'Home moves one star, not to 0').toHaveAttribute('aria-valuetext', down);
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
  test('the slider has no value at any rating; the browser reads the stand-in "1" (FL-125)', async ({ page }) => {
    await open(page, 'bad-no-value');
    const cdp = await page.context().newCDPSession(page);
    const value = async () => {
      const { nodes } = await cdp.send('Accessibility.getFullAXTree');
      const sliders = nodes.filter((n) => n.role?.value === 'slider');
      expect(sliders).toHaveLength(1);
      return String(sliders[0].value?.value ?? '');
    };
    expect(await value()).toBe('1');
    // Positive control through the keys the walk uses: the rating changes,
    // and what the browser reads does not.
    expect(await tabTo(page, slider(page, 'bad-no-value')), 'Tab reaches the slider').toBe(true);
    await page.keyboard.press('ArrowRight');
    await expectCount(page, 'bad-no-value', 1);
    await expect(slider(page, 'bad-no-value')).toHaveAttribute('aria-valuetext', '');
    expect(await value()).toBe('1');
    await expect(wrapper(page, 'bad-no-value').getByText(/star/)).toHaveCount(0);
    await expect(wrapper(page, 'bad-no-value')).toHaveAttribute('aria-label', 'Rating');
  });
});

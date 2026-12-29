// L3 for C01 Button on web: what the browser's accessibility tree exposes.
// Spec: docs/specs/C01-button.md. Runs against the release build in build/web.
import { test, expect } from '@playwright/test';
import { byId, tabTo, technique } from './support/techniques.js';

const { open, expectCount } = technique('C01', { countLabel: 'Activations' });

const enabledGood = {
  'good-text': {
    'c01-good-text-filled': 'Save',
    'c01-good-text-outlined': 'Cancel',
    'c01-good-text-text': 'Learn more',
  },
  'good-icon': { 'c01-good-icon-close': 'Close' },
  'good-unique-names': {
    'c01-good-unique-names-username': 'Edit username',
    'c01-good-unique-names-email': 'Edit email',
    'c01-good-unique-names-password': 'Edit password',
  },
  'good-cupertino': { 'c01-good-cupertino-save': 'Save' },
  'good-custom': { 'c01-good-custom-save': 'Save' },
};

const disabledGood = {
  'good-disabled': { 'c01-good-disabled-submit': 'Submit' },
  'good-cupertino': { 'c01-good-cupertino-delete': 'Delete' },
};

test.describe('good examples', () => {
  for (const [slug, buttons] of Object.entries(enabledGood)) {
    test(`${slug}: role, name, and click`, async ({ page }) => {
      await open(page, slug);
      let n = 0;
      for (const [id, name] of Object.entries(buttons)) {
        const button = byId(page, id);
        await expect(button).toHaveRole('button');
        await expect(button).toHaveAccessibleName(name);
        await expect(button).toBeEnabled();
        await expect(page.getByRole('button', { name, exact: true })).toHaveCount(1);
        await button.click();
        await expectCount(page, slug, ++n);
      }
    });

    test(`${slug}: Tab reaches each button in order; Enter and Space activate`, async ({ page }) => {
      await open(page, slug);
      let n = 0;
      for (const id of Object.keys(buttons)) {
        expect(await tabTo(page, byId(page, id)), `Tab reaches ${id}`).toBe(true);
        await page.keyboard.press('Enter');
        await expectCount(page, slug, ++n);
        await page.keyboard.press('Space');
        await expectCount(page, slug, ++n);
      }
    });
  }

  for (const [slug, buttons] of Object.entries(disabledGood)) {
    test(`${slug}: disabled button is exposed as disabled and cannot act`, async ({ page }) => {
      await open(page, slug);
      for (const [id, name] of Object.entries(buttons)) {
        const button = byId(page, id);
        await expect(button).toHaveRole('button');
        await expect(button).toHaveAccessibleName(name);
        await expect(button).toHaveAttribute('aria-disabled', 'true');
        await expect(button).toBeDisabled();
        await button.click({ force: true });
        expect(await tabTo(page, button), `Tab skips ${id}`).toBe(false);
      }
      await expectCount(page, slug, 0);
    });
  }

  test('activation is announced through a polite live region', async ({ page }) => {
    await open(page, 'good-text');
    // Flutter writes an announcement into <flt-announcement-polite> and clears
    // it again after a short time, and a pending clear from an earlier
    // announcement can remove a newer one. Reading the element once is a race,
    // so record everything it is given.
    await page.locator('flt-announcement-polite').evaluate((element) => {
      window.announcements = [];
      new MutationObserver(() => {
        if (element.textContent) window.announcements.push(element.textContent);
      }).observe(element, { childList: true, characterData: true, subtree: true });
    });
    await byId(page, 'c01-good-text-filled').click();
    await expect
      .poll(() => page.evaluate(() => window.announcements.join(' | ')))
      .toMatch(/Activations: 1/);
  });
});

// VAL-3: each bad example is asserted to have its named defect.
test.describe('bad examples have their defect', () => {
  test('bad-unlabelled-icon: a button with an empty name', async ({ page }) => {
    await open(page, 'bad-unlabelled-icon');
    const button = byId(page, 'c01-bad-unlabelled-icon-close');
    await expect(button).toHaveRole('button');
    await expect(button).toHaveAccessibleName('');
  });

  test('bad-gesture-only: cannot be reached or activated from the keyboard', async ({ page }) => {
    await open(page, 'bad-gesture-only');
    const target = byId(page, 'c01-bad-gesture-only-save');
    // Flutter web gives every tappable node role="button", so on web the role
    // is present and the defect is keyboard access only.
    await expect(target).toHaveRole('button');
    await expect(target).not.toHaveAttribute('tabindex');
    expect(await tabTo(page, target)).toBe(false);
    await expectCount(page, 'bad-gesture-only', 0);
    await target.click();
    await expectCount(page, 'bad-gesture-only', 1);
  });

  test('bad-role-in-name: the name ends with the role', async ({ page }) => {
    await open(page, 'bad-role-in-name');
    await expect(byId(page, 'c01-bad-role-in-name-close')).toHaveAccessibleName(/button$/i);
  });

  test('bad-duplicate-names: three buttons share one name', async ({ page }) => {
    await open(page, 'bad-duplicate-names');
    await expect(page.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(3);
  });

  test('bad-name-mismatch: the name does not contain "Edit"', async ({ page }) => {
    await open(page, 'bad-name-mismatch');
    const button = byId(page, 'c01-bad-name-mismatch-edit');
    await expect(button).toHaveAccessibleName('Change username');
    await expect(button).not.toHaveAccessibleName(/edit/i);
  });

  test('bad-fake-disabled: reported as enabled and still acts', async ({ page }) => {
    await open(page, 'bad-fake-disabled');
    const button = byId(page, 'c01-bad-fake-disabled-submit');
    await expect(button).not.toHaveAttribute('aria-disabled');
    await button.click();
    await expectCount(page, 'bad-fake-disabled', 1);
  });

  test('bad-cupertino-disabled: no disabled state (Flutter limitation)', async ({ page }) => {
    await open(page, 'bad-cupertino-disabled');
    const button = byId(page, 'c01-bad-cupertino-disabled-delete');
    await expect(button).toHaveRole('button');
    await expect(button).not.toHaveAttribute('aria-disabled');
    await button.click({ force: true });
    await expectCount(page, 'bad-cupertino-disabled', 0);
  });
});

// DOC-2: the technique screen renders docs/techniques/C01.md.
test.describe('technique doc in the app', () => {
  test('headings, links, and lists are exposed', async ({ page }) => {
    await page.goto('about:blank');
    await page.goto('/#/t/C01');
    await expect(page.getByRole('heading', { name: 'Documentation', level: 2 })).toBeAttached();
    await expect(page.getByRole('heading', { name: 'Why it matters', level: 3 })).toBeAttached();
    // The whole page is in the tree without scrolling, to the last section.
    await expect(page.getByRole('heading', { name: 'Flutter limitations', level: 3 })).toBeAttached();
    await expect(page.getByRole('heading', { name: 'Sources', level: 2 })).toBeAttached();
    // The doc's own title and its WCAG section are not repeated.
    await expect(page.getByRole('heading', { name: 'C01 Button' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'WCAG 2.2', exact: true })).toHaveCount(0);
    // A web link and a repository link, both real links with a destination.
    await expect(page.getByRole('link', { name: 'APG Button' }).first()).toHaveAttribute(
      'href', 'https://www.w3.org/WAI/ARIA/apg/patterns/button/');
    await expect(page.getByRole('link', { name: 'FL-001' })).toHaveAttribute(
      'href', /github\.com\/coryj627\/flutter-a11y-techniques\/blob\/main\/docs\/flutter-limitations\.md#fl-001$/);
    expect(await page.getByRole('list').count()).toBeGreaterThan(0);
    expect(await page.getByRole('listitem').count()).toBeGreaterThan(3);
  });
});

test.describe('addresses', () => {
  for (const hash of ['/t/C01/%FF', '/t/%E0%A4%A/good-text', '/nowhere']) {
    test(`a bad address (${hash}) shows the not-found page, not a blank app`, async ({ page }) => {
      await page.goto('about:blank');
      await page.goto(`/#${hash}`);
      await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
      await page.getByRole('button', { name: 'Go to the catalog' }).click();
      await expect(page.getByRole('heading', { name: 'Flutter A11Y Techniques' })).toBeVisible();
    });
  }

  test('Back from a directly opened example reaches its technique, then the catalog', async ({ page }) => {
    await open(page, 'good-text');
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('heading', { name: 'Button', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('heading', { name: 'Flutter A11Y Techniques' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Page not found' })).toHaveCount(0);
  });
});

// A browser moves a page with the scroll keys wherever focus is. Flutter
// does so with focus outside the page's body, on Back or on nothing, only
// when the body is the route's primary scroll view, as on every screen of
// the app but an example's (PageScaffold.primary).
test.describe('scroll keys', () => {
  const heading = (page) => page.getByRole('heading', { name: 'Platforms', exact: true });
  const top = (page) => heading(page).evaluate((e) => Math.round(e.getBoundingClientRect().y));

  /** Presses `key` and expects the page to move by `distance` (up is negative). */
  async function expectMove(page, key, distance) {
    const from = await top(page);
    await page.keyboard.press(key);
    await expect.poll(() => top(page), { message: key }).toBe(from + distance);
  }

  const starts = {
    'as the page opens': async () => {},
    'with focus on nothing': async (page) => {
      await heading(page).click();
      await expect(page.locator('flt-semantics:focus')).toHaveCount(0);
    },
    'with focus on Back': async (page) => {
      const back = page.getByRole('button', { name: 'Back', exact: true });
      expect(await tabTo(page, back, 1)).toBe(true);
    },
  };
  for (const [name, start] of Object.entries(starts)) {
    test(`Page Down, Page Up and the arrow keys move the page ${name}`, async ({ page }) => {
      await page.setViewportSize({ width: 1000, height: 600 });
      await page.goto('about:blank');
      await page.goto('/#/t/C01');
      await heading(page).waitFor();
      // The app moves the browser's focus once the page has opened.
      await page.waitForTimeout(600);
      await start(page);
      // Four fifths of the view: 600 less the app bar's 56.
      await expectMove(page, 'PageDown', -435);
      await expectMove(page, 'PageUp', 435);
      await expectMove(page, 'ArrowDown', -50);
      await expectMove(page, 'ArrowUp', 50);
      await expect(page).toHaveURL(/#\/t\/C01$/);
    });
  }

  test('a technique page keeps its place while an example is open, and the keys move it again after Back', async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 600 });
    await page.goto('about:blank');
    await page.goto('/#/t/C01');
    await heading(page).waitFor();
    await page.waitForTimeout(600);
    await expectMove(page, 'PageDown', -435);
    const left = await top(page);
    // A tile that is wholly on the screen: focus goes back to it, and a
    // browser scrolls to one that is not.
    const tile = page.getByRole('button', { name: /^Cupertino buttons/ });
    const box = await tile.boundingBox();
    expect(box.y).toBeGreaterThan(56);
    expect(box.y + box.height).toBeLessThan(600);
    await tile.click();
    await expect(page).toHaveURL(/#\/t\/C01\/good-cupertino$/);
    await expect(page.getByRole('heading', { name: 'Example', exact: true, level: 2 })).toBeVisible();
    await expect(heading(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page).toHaveURL(/#\/t\/C01$/);
    await heading(page).waitFor({ state: 'attached' });
    await expect(page.getByRole('heading', { name: 'Example', exact: true, level: 2 })).toHaveCount(0);
    await page.waitForTimeout(600);
    expect(await top(page), 'where it was left').toBe(left);
    await expectMove(page, 'PageUp', 435);
    await expectMove(page, 'PageDown', -435);
  });
});

// After the wheel has scrolled a page away from focus, Tab and Shift+Tab bring
// the control that gets focus into view (focusInView in lib/app/widgets.dart).
// Flutter's default leaves a control above the view there for Tab, and one
// below it for Shift+Tab. On one of the app's own pages and on an example's.
test.describe('Tab after the page was scrolled away from focus', () => {
  const pages = {
    'a technique page': { hash: '/t/C01', height: 300 },
    'an example': { hash: '/t/C01/good-text', height: 200 },
  };
  // Of what has focus: its name and size, and whether all of it is in the
  // page's view, under the app bar's 56 pixels. The engine cuts an element to
  // what the view shows of it, so a strip of one passes a check of its edges
  // alone: compare the size too.
  const focus = (page) => page.evaluate(() => {
    const e = document.activeElement;
    const { x, y, width, height, right, bottom } = e.getBoundingClientRect();
    return {
      name: (e.getAttribute('aria-label') ?? e.textContent).trim(),
      size: `${Math.round(width)} by ${Math.round(height)}`,
      inView: x >= 0 && y >= 56 && right <= innerWidth && bottom <= innerHeight,
    };
  });
  const press = async (page, key) => {
    await page.keyboard.press(key);
    // Flutter moves the browser's focus on the next frame.
    await page.waitForTimeout(200);
  };
  const wheel = async (page, by) => {
    await page.mouse.move(500, 150);
    await page.mouse.wheel(0, by);
    await page.waitForTimeout(500);
  };
  /** Opens the page and returns its Back button, which gets focus. */
  const open = async (page, { hash, height }) => {
    await page.setViewportSize({ width: 1000, height });
    await page.goto('about:blank');
    await page.goto(`/#${hash}`);
    const back = page.getByRole('button', { name: 'Back', exact: true });
    await back.waitFor();
    // The app moves the browser's focus once the page has opened.
    await page.waitForTimeout(600);
    return back;
  };

  for (const [name, where] of Object.entries(pages)) {
    test(`${name}: from Back and from a control`, async ({ page }) => {
      const back = await open(page, where);
      // The first three controls, each as Tab shows it on a page that was not
      // scrolled away.
      expect(await tabTo(page, back, 1)).toBe(true);
      const stops = [];
      for (let i = 0; i < 3; i++) {
        await press(page, 'Tab');
        stops.push(await focus(page));
        expect(stops[i].inView, `${stops[i].name} is in view`).toBe(true);
      }
      expect(new Set(stops.map((stop) => stop.name)).size, 'three controls').toBe(3);
      const [first, second, third] = stops;

      await wheel(page, -20000);
      expect(await focus(page), 'scrolled out of view').not.toEqual(third);
      await press(page, 'Shift+Tab');
      expect(await focus(page), 'Shift+Tab from a control below the view').toEqual(second);
      await press(page, 'Shift+Tab');
      await press(page, 'Shift+Tab');
      await expect(back).toBeFocused();

      await wheel(page, 20000);
      await press(page, 'Tab');
      expect(await focus(page), 'Tab from Back').toEqual(first);
      await wheel(page, 20000);
      await press(page, 'Tab');
      expect(await focus(page), 'Tab from a control above the view').toEqual(second);
    });

    // Going round leaves the app: one press gives focus to the browser, and
    // the next brings it back in at the page's other end.
    test(`${name}: Shift+Tab to the last control, as the page opens and going round`, async ({ page }) => {
      const back = await open(page, where);
      await press(page, 'Shift+Tab');
      const last = await focus(page);
      expect(last.inView, `${last.name} is in view`).toBe(true);
      await wheel(page, 20000);
      expect(await focus(page), 'and whole').toEqual(last);

      await open(page, where);
      expect(await tabTo(page, back, 1)).toBe(true);
      await press(page, 'Shift+Tab');
      await expect(page.locator('flt-semantics:focus')).toHaveCount(0);
      await press(page, 'Shift+Tab');
      expect(await focus(page), 'back in at the end').toEqual(last);
    });
  }
});

// A link must behave like a link: one destination per activation, with the
// browser's own handling of modified clicks left intact.
test.describe('external links', () => {
  const destination = 'https://www.w3.org/TR/WCAG22/';

  async function openAbout(page, context) {
    // Serve a stub so the test does not depend on the network.
    await context.route(/^https:\/\/www\.w3\.org\//, (route) =>
      route.fulfill({ status: 200, contentType: 'text/html', body: '<title>stub</title>' }));
    const opened = [];
    context.on('page', (p) => opened.push(p));
    await page.goto('about:blank');
    await page.goto('/#/about');
    const link = page.getByRole('link', { name: 'WCAG 2.2' });
    await expect(link).toHaveAttribute('href', destination);
    return { link, opened };
  }

  for (const how of ['click', 'Enter']) {
    test(`activating a link by ${how} navigates this tab once and opens no other`, async ({ page, context }) => {
      const { link, opened } = await openAbout(page, context);
      if (how === 'click') {
        await link.click();
      } else {
        await link.focus();
        await page.keyboard.press('Enter');
      }
      await expect(page).toHaveURL(destination);
      await page.waitForTimeout(1500);
      expect(opened, 'no second tab').toHaveLength(0);
      // Back returns to the app where the user was.
      await page.goBack();
      await expect(page.getByRole('heading', { name: 'About' })).toBeVisible();
    });
  }

  test('Ctrl/Command-click opens one new tab and leaves this tab where it was', async ({ page, context }) => {
    const { link, opened } = await openAbout(page, context);
    await link.click({ modifiers: ['ControlOrMeta'] });
    await expect.poll(() => opened.length).toBe(1);
    await expect(opened[0]).toHaveURL(destination);
    await page.waitForTimeout(1500);
    expect(opened, 'exactly one new tab').toHaveLength(1);
    await expect(page).toHaveURL(/#\/about$/);
    await expect(page.getByRole('heading', { name: 'About' })).toBeVisible();
  });

  test('Space does not follow a link', async ({ page, context }) => {
    const { link, opened } = await openAbout(page, context);
    await link.focus();
    await page.keyboard.press('Space');
    await page.waitForTimeout(1500);
    await expect(page).toHaveURL(/#\/about$/);
    expect(opened).toHaveLength(0);
  });
});

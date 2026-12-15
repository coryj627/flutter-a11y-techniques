// L3 for C05 Accordion on web: what the browser's accessibility tree
// exposes for each header and panel, and what a click, a click from
// assistive technology, Tab, Enter, and Space do. Spec:
// docs/specs/C05-accordion.md. Runs against the release build in build/web.
//
// The good examples follow APG's markup: each header is a button with
// aria-expanded inside a heading of level 3, and a closed panel is not in
// the page.
import { test, expect } from '@playwright/test';
import { byId, technique } from './support/techniques.js';
import {
  EXAMPLE_HEADING, EXAMPLE_SCREENS, GROUP_END_EXAMPLES, judgeExampleWalk, judgeOptions, judgeWalk, record, runWalks,
  screenStops,
} from './vo/c05_vo_walks.js';
import { END_OF_GROUP, GROUP_END_NOTE } from './vo/vo_logic.js';

const exampleHeading = (page) => page.getByRole('heading', { name: 'Example', exact: true, level: 2 });
const { open, count } = technique('C05', { ready: exampleHeading, settle: 600 });

const SHIPPING = 'Shipping';
const RETURNS = 'Returns';
const SHIPPING_TEXT = 'Orders ship in two days.';
const SHIPPING_ACTION = 'Track a parcel';
const RETURNS_ACTION = 'Start a return';

const good = ['good-material', 'good-cupertino', 'good-custom'];
const id = (slug, key) => `c05-${slug}-${key}`;
// The values of navigator.platform the SDK tiles' tests also run with
// (see browserPlatform).
const EMULATED = ['MacIntel', 'Linux x86_64', 'Win32'];

/** What has DOM focus: its role and its accessible name, or "(page)". */
async function focused(page) {
  return page.evaluate(() => {
    const e = document.activeElement;
    if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return '(page)';
    return (e.getAttribute('aria-label') || e.textContent || '').trim();
  });
}

/** The name of each stop of `tabs` presses of Tab, from where focus is. */
async function tabStops(page, tabs) {
  const stops = [];
  for (let i = 0; i < tabs; i++) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(150);
    stops.push(await focused(page));
  }
  return stops;
}

/** Tab until the header `name` has focus, at most six times. */
async function tabToHeader(page, name) {
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(150);
    if ((await focused(page)) === name) return true;
  }
  return false;
}

/** Whether `text` is in the page, as an element's text or in its name. */
async function shown(page, text) {
  return page.locator('flt-semantics-host').evaluate(
    (host, text) => [...host.querySelectorAll('*')].some((e) => (e.getAttribute('aria-label') || '').includes(text) || [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.includes(text))),
    text,
  );
}

/** The text of every element of the example in DOM order, from the first header to the count. */
async function reading(page) {
  const texts = await page.locator('flt-semantics-host').evaluate((host) => {
    const out = [];
    for (const e of host.querySelectorAll('*')) {
      const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
      const name = e.getAttribute('aria-label') || own;
      if (name) out.push(name);
    }
    return out;
  });
  const start = texts.indexOf(SHIPPING);
  const end = texts.findIndex((t) => t.startsWith('Presses: '));
  expect(start, 'the first header is in the page').toBeGreaterThanOrEqual(0);
  expect(end, 'the count comes last').toBeGreaterThan(start);
  return texts.slice(start, end);
}

test.describe('good examples', () => {
  for (const slug of good) {
    test(`${slug}: each header is a button with aria-expanded inside a level 3 heading`, async ({ page }) => {
      await open(page, slug);
      for (const [key, name] of [['shipping', SHIPPING], ['returns', RETURNS]]) {
        const header = byId(page, id(slug, key));
        await expect(header).toHaveRole('button');
        await expect(header).toHaveAccessibleName(name);
        await expect(header).toHaveAttribute('aria-expanded', 'false');
        // The heading holds the button, as APG's <h3><button> does.
        const heading = page.getByRole('heading', { name, exact: true, level: 3 });
        await expect(heading).toHaveCount(1);
        await expect(heading.getByRole('button', { name, exact: true, expanded: false })).toHaveCount(1);
        expect(await header.evaluate((e) => e.parentElement.tagName)).toBe('H3');
      }
      // Two headers, the only buttons but Back, and two level 3 headings.
      await expect(page.getByRole('button')).toHaveCount(3);
      await expect(page.getByRole('heading', { level: 3 })).toHaveCount(2);
      // A closed panel is not in the page.
      await expect(page.getByText(SHIPPING_TEXT)).toHaveCount(0);
      expect(await reading(page)).toEqual([SHIPPING, RETURNS]);
    });

    test(`${slug}: a click opens a section straight after its header, and a second closes it`, async ({ page }) => {
      await open(page, slug);
      const header = byId(page, id(slug, 'shipping'));
      await expect(header).not.toHaveAttribute('aria-controls');
      await header.click();
      await expect(header).toHaveAttribute('aria-expanded', 'true');
      await expect(byId(page, id(slug, 'returns'))).toHaveAttribute('aria-expanded', 'false');
      // aria-controls names the open panel's element (FL-266).
      const panel = byId(page, `${id(slug, 'shipping')}-panel`);
      await expect(panel).toHaveCount(1);
      const panelElement = await panel.getAttribute('id');
      await expect(header).toHaveAttribute('aria-controls', panelElement);
      await expect(byId(page, id(slug, 'returns'))).not.toHaveAttribute('aria-controls');
      await expect(page.getByText(SHIPPING_TEXT)).toHaveCount(1);
      expect(await reading(page)).toEqual([SHIPPING, SHIPPING_TEXT, SHIPPING_ACTION, RETURNS]);
      await header.click();
      await expect(header).toHaveAttribute('aria-expanded', 'false');
      await expect(page.getByText(SHIPPING_TEXT)).toHaveCount(0);
    });

    test(`${slug}: a click from assistive technology opens it`, async ({ page }) => {
      // A screen reader activates an element with a DOM click, with no
      // pointer events before it.
      await open(page, slug);
      const header = byId(page, id(slug, 'shipping'));
      await header.dispatchEvent('click');
      await expect(header).toHaveAttribute('aria-expanded', 'true');
      await expect(page.getByText(SHIPPING_TEXT)).toHaveCount(1);
    });

    for (const key of ['Enter', 'Space']) {
      test(`${slug}: Tab reaches a header and ${key} opens and closes it`, async ({ page }) => {
        await open(page, slug);
        const header = byId(page, id(slug, 'shipping'));
        expect(await tabToHeader(page, SHIPPING), 'Tab reaches the header').toBe(true);
        await page.keyboard.press(key);
        await expect(header).toHaveAttribute('aria-expanded', 'true');
        await expect(page.getByText(SHIPPING_TEXT)).toHaveCount(1);
        expect(await focused(page), 'focus stays on the header').toBe(SHIPPING);
        await page.keyboard.press(key);
        await expect(header).toHaveAttribute('aria-expanded', 'false');
        await expect(page.getByText(SHIPPING_TEXT)).toHaveCount(0);
      });
    }

    test(`${slug}: Tab skips closed panels and goes into an open one, whose button Enter presses`, async ({ page }) => {
      await open(page, slug);
      expect(await tabStops(page, 3)).toEqual(['Back', SHIPPING, RETURNS]);
      await byId(page, id(slug, 'shipping')).click();
      await expect(page.getByText(SHIPPING_TEXT)).toHaveCount(1);
      await page.evaluate(() => document.activeElement?.blur());
      expect(await tabToHeader(page, SHIPPING)).toBe(true);
      expect(await tabStops(page, 2)).toEqual([SHIPPING_ACTION, RETURNS]);
      await page.keyboard.press('Shift+Tab');
      await page.waitForTimeout(150);
      expect(await focused(page)).toBe(SHIPPING_ACTION);
      await page.keyboard.press('Enter');
      await expect(count(page, slug)).toHaveText('Presses: 1');
    });
  }
});

test.describe('bad examples have their defect', () => {
  test('bad-no-state: buttons in headings, with no aria-expanded before or after a click that opens one', async ({ page }) => {
    await open(page, 'bad-no-state');
    const header = byId(page, id('bad-no-state', 'shipping'));
    await expect(header).toHaveRole('button');
    await expect(page.getByRole('heading', { name: SHIPPING, exact: true, level: 3 })).toHaveCount(1);
    await expect(header).not.toHaveAttribute('aria-expanded');
    await header.click();
    // The positive control: the click opened the section.
    await expect(page.getByText(SHIPPING_TEXT)).toHaveCount(1);
    await expect(header).not.toHaveAttribute('aria-expanded');
  });

  test('bad-heading-on-button: each header is a heading only, with no button role and no aria-expanded', async ({ page }) => {
    await open(page, 'bad-heading-on-button');
    const header = byId(page, id('bad-heading-on-button', 'shipping'));
    expect(await header.evaluate((e) => e.tagName)).toBe('H3');
    await expect(header).toHaveRole('heading');
    await expect(header).not.toHaveAttribute('aria-expanded');
    await expect(header.getByRole('button')).toHaveCount(0);
    // Back is the only button on the screen.
    await expect(page.getByRole('button')).toHaveCount(1);
    // It still opens by a click and by the keys, which is what hides the
    // defect from someone who does not use a screen reader.
    await header.click();
    await expect(page.getByText(SHIPPING_TEXT)).toHaveCount(1);
    await expect(header).not.toHaveAttribute('aria-expanded');
  });

  test('bad-no-heading: buttons with aria-expanded and no heading', async ({ page }) => {
    await open(page, 'bad-no-heading');
    const header = byId(page, id('bad-no-heading', 'shipping'));
    await expect(header).toHaveRole('button');
    await expect(header).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('heading', { level: 3 })).toHaveCount(0);
    // The only headings are the screen's own: its title and "Example".
    await expect(page.getByRole('heading')).toHaveCount(2);
  });

  test('bad-hidden-panel: closed panels are not in the page, but Tab leaves the page for them and Enter presses one', async ({ page }) => {
    await open(page, 'bad-hidden-panel');
    await expect(page.getByText(SHIPPING_TEXT)).toHaveCount(0);
    await expect(page.getByRole('button', { name: SHIPPING_ACTION })).toHaveCount(0);
    expect(await reading(page)).toEqual([SHIPPING, RETURNS]);
    // Flutter's focus goes to the hidden buttons, which have no element:
    // the page's focus stays on the last header it had.
    expect(await tabStops(page, 5)).toEqual(['Back', SHIPPING, RETURNS, RETURNS, RETURNS]);
    await expect(count(page, 'bad-hidden-panel')).toHaveText('Presses: 0');
    // Focus is now on the second hidden button (the widget tests show the
    // first is Shipping's). Enter presses it, and both sections stay closed.
    await page.keyboard.press('Enter');
    await expect(count(page, 'bad-hidden-panel')).toHaveText('Presses: 1');
    for (const key of ['shipping', 'returns']) {
      await expect(byId(page, id('bad-hidden-panel', key))).toHaveAttribute('aria-expanded', 'false');
    }
    await expect(page.getByRole('button', { name: SHIPPING_ACTION })).toHaveCount(0);
    await expect(page.getByRole('button', { name: RETURNS_ACTION })).toHaveCount(0);
  });

  test('bad-hidden-panel: the positive control, Enter on a header opens it', async ({ page }) => {
    await open(page, 'bad-hidden-panel');
    expect(await tabToHeader(page, RETURNS)).toBe(true);
    await page.keyboard.press('Enter');
    await expect(byId(page, id('bad-hidden-panel', 'returns'))).toHaveAttribute('aria-expanded', 'true');
    await expect(count(page, 'bad-hidden-panel')).toHaveText('Presses: 0');
  });

  test('bad-expansion-tile: a button with no aria-expanded; the state is in its description', async ({ page }) => {
    await expansionTile(page);
  });

  for (const platform of EMULATED) {
    test(`bad-expansion-tile, navigator.platform "${platform}": no aria-expanded; the description for that platform`, async ({ page }) => {
      await emulatePlatform(page, platform);
      await expansionTile(page);
    });
  }

  for (const key of ['Enter', 'Space']) {
    test(`bad-cupertino-expansion-tile: Tab reaches only Back, and ${key} there leaves the example`, async ({ page }) => {
      await open(page, 'bad-cupertino-expansion-tile');
      const stops = await tabStops(page, 4);
      // Every stop in Flutter's tree is Back; going round, focus can pass
      // through the page itself (FL-421), which holds no control.
      expect(stops.filter((s) => s !== '(page)')).toEqual(stops.filter((s) => s !== '(page)').map(() => 'Back'));
      expect(stops).toContain('Back');
      expect(stops).not.toContain(SHIPPING);
      // Put focus on Back and press the key: Back acts, the positive control.
      await page.evaluate(() => document.activeElement?.blur());
      expect(await tabToHeader(page, 'Back')).toBe(true);
      await page.keyboard.press(key);
      await expect(exampleHeading(page)).toHaveCount(0);
      await expect(page).toHaveURL(/#\/t\/C05$/);
    });
  }

  test('bad-cupertino-expansion-tile: the header takes no focus and has no aria-expanded; a click opens it', async ({ page }) => {
    await cupertinoExpansionTile(page);
  });

  for (const platform of EMULATED) {
    test(`bad-cupertino-expansion-tile, navigator.platform "${platform}": no focus, no aria-expanded; the description for that platform`, async ({ page }) => {
      await emulatePlatform(page, platform);
      await cupertinoExpansionTile(page);
    });
  }
});

/**
 * The two SDK tiles' descriptions depend on the platform Flutter's web
 * engine finds, which it takes from the browser's `navigator.platform`
 * (`detectOperatingSystem` in ui_web's browser_detection.dart; source
 * read): "Mac…" is macOS (iOS with more than two touch points), "iPhone",
 * "iPad" or "iPod" is iOS, an Android user agent is Android, "Linux…" is
 * Linux and "Win…" Windows. Both tiles add "double tap to expand" or
 * "double tap to collapse" only on iOS and macOS; there `CupertinoExpansionTile`
 * has its only description, and elsewhere none (FL-264, FL-265; source
 * read, and measured here).
 *
 * Each test reads the platform in the page, as the engine does, and
 * expects what that platform gives. A platform with no branch here (an
 * Android browser) fails. Each test also runs with `navigator.platform`
 * set before the app starts, so every branch runs on any machine: the
 * real Linux branch is CI's, the real macOS branch a Mac's (EMULATED,
 * at the top of this file).
 */

/** Sets `navigator.platform` to `platform` before the app starts. */
async function emulatePlatform(page, platform) {
  await page.addInitScript((value) => Object.defineProperty(Navigator.prototype, 'platform', { get: () => value }), platform);
}

/** 'apple', 'linux' or 'windows', as Flutter's engine would find it in this page. */
async function browserPlatform(page) {
  const os = await page.evaluate(() => {
    const p = navigator.platform;
    if (p.startsWith('Mac') || /iphone|ipad|ipod/i.test(p)) return 'apple';
    if (navigator.userAgent.includes('Android')) return 'android';
    if (p.startsWith('Linux')) return 'linux';
    if (p.startsWith('Win')) return 'windows';
    return `unknown (${p})`;
  });
  expect(['apple', 'linux', 'windows'], 'a platform these tests have a branch for').toContain(os);
  return os;
}

/** `ExpansionTile`: a button, no aria-expanded; its state in the description, on every platform here. */
async function expansionTile(page) {
  await open(page, 'bad-expansion-tile');
  const apple = (await browserPlatform(page)) === 'apple';
  const header = page.getByRole('button', { name: SHIPPING, exact: true });
  await expect(header).toHaveCount(1);
  await expect(header).not.toHaveAttribute('aria-expanded');
  // macOS: "Collapsed" and the touch instruction; Linux and Windows:
  // "Collapsed" alone.
  await expect(header).toHaveAccessibleDescription(apple ? 'Collapsed double tap to expand' : 'Collapsed');
  await expect(page.getByRole('heading', { level: 3 })).toHaveCount(0);
  await header.click();
  await expect(page.getByText(SHIPPING_TEXT)).toHaveCount(1);
  await expect(header).not.toHaveAttribute('aria-expanded');
  await expect(header).toHaveAccessibleDescription(apple ? 'Expanded double tap to collapse' : 'Expanded');
}

/**
 * `CupertinoExpansionTile`: a button with no tabindex and no aria-expanded.
 * On macOS its state is in its description, the tile's hint; on Linux and
 * Windows it has no description, so its state is in no attribute and no
 * text of the header.
 */
async function cupertinoExpansionTile(page) {
  await open(page, 'bad-cupertino-expansion-tile');
  const apple = (await browserPlatform(page)) === 'apple';
  const header = page.getByRole('button', { name: SHIPPING, exact: true });
  await expect(header).toHaveCount(1);
  await expect(header).not.toHaveAttribute('tabindex');
  await expect(header).not.toHaveAttribute('aria-expanded');
  if (apple) {
    await expect(header).toHaveAccessibleDescription('Collapsed double tap to expand');
  } else {
    await expect(header).toHaveAccessibleDescription('');
    await expect(header).not.toHaveAttribute('aria-description');
    await expect(header).toHaveAccessibleName(SHIPPING);
  }
  expect(await shown(page, SHIPPING_TEXT)).toBe(false);
  await header.click();
  await expect.poll(() => shown(page, SHIPPING_TEXT)).toBe(true);
  // Open, the header is one button with the panel's text, still with no
  // aria-expanded.
  const merged = page.getByRole('button', { name: `${SHIPPING} ${SHIPPING_TEXT}` });
  await expect(merged).toHaveCount(1);
  await expect(merged).not.toHaveAttribute('aria-expanded');
  if (apple) {
    await expect(merged).toHaveAccessibleDescription('Expanded double tap to collapse');
  } else {
    await expect(merged).toHaveAccessibleDescription('');
    await expect(merged).not.toHaveAttribute('aria-description');
    await expect(merged).toHaveAccessibleName(`${SHIPPING} ${SHIPPING_TEXT}`);
  }
}

// Once a CupertinoExpansionTile has been opened, an empty element the size
// of the view lies over the page and takes pointer events (FL-029,
// extended; found when the web VoiceOver walk's checked click on the
// "Example" heading never succeeded). Written as F10's test of the same
// element, to fail when it goes. The other examples have none.
test.describe('the empty element over the page', () => {
  const fullScreenEmpty = (page) =>
    page.evaluate(() =>
      [...document.querySelectorAll('flt-semantics')].filter((e) => {
        const r = e.getBoundingClientRect();
        return (
          e.childElementCount === 0 &&
          e.textContent === '' &&
          e.attributes.length === 2 && // id and style only
          r.width >= window.innerWidth - 1 &&
          r.height >= window.innerHeight - 1
        );
      }).map((e) => e.style.pointerEvents));
  const exampleHeadingIsHit = (page) =>
    page.evaluate(() => {
      const h = [...document.querySelectorAll('h2')].find((e) => e.textContent === 'Example');
      const r = h.getBoundingClientRect();
      return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === h;
    });
  const openShipping = async (page, slug) => {
    const header = slug.endsWith('expansion-tile')
      ? page.getByRole('button', { name: SHIPPING, exact: true })
      : byId(page, id(slug, 'shipping'));
    await header.click();
    await expect.poll(() => shown(page, SHIPPING_TEXT)).toBe(true);
    await page.waitForTimeout(1000);
  };

  for (const slug of [...good, 'bad-no-state', 'bad-heading-on-button', 'bad-no-heading', 'bad-hidden-panel', 'bad-expansion-tile', 'bad-cupertino-expansion-tile']) {
    const appears = slug === 'bad-cupertino-expansion-tile';
    test(`${slug}: ${appears ? 'none while closed, one once opened' : 'none, closed or open'}`, async ({ page }) => {
      await open(page, slug);
      expect(await fullScreenEmpty(page)).toEqual([]);
      expect(await exampleHeadingIsHit(page)).toBe(true);
      await openShipping(page, slug);
      expect(await fullScreenEmpty(page)).toEqual(appears ? ['auto'] : []);
      expect(await exampleHeadingIsHit(page)).toBe(!appears);
    });
  }

  test('bad-cupertino-expansion-tile: once opened, a checked click on the heading is refused, and a real mouse click still reaches Flutter', async ({ page }) => {
    await open(page, 'bad-cupertino-expansion-tile');
    await openShipping(page, 'bad-cupertino-expansion-tile');
    const heading = exampleHeading(page);
    await expect(heading.click({ timeout: 1500 })).rejects.toThrow(/intercepts pointer events|Timeout/);
    // A real mouse click at the Returns header's place opens Returns.
    const returns = page.getByRole('button', { name: RETURNS, exact: true });
    const box = await returns.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect.poll(() => shown(page, 'Return items within 30 days.')).toBe(true);
  });
});

// How the web VoiceOver spec judges one walk of an example screen
// (judgeExampleWalk), and repeats one that fell short (runWalks), as C04's
// does. The walks here are made up; VoiceOver is not used.
test.describe('the VoiceOver example walks are judged on every walk', () => {
  const expected = ['heading level 3 Shipping collapsed button', 'heading level 3 Returns collapsed button', 'Presses: 0'];
  const own = screenStops('good-custom');
  const screen = (...content) => [...own, EXAMPLE_HEADING, ...content];
  const cases = [
    ['a correct walk', screen(...expected), true, 'complete'],
    // A stop read in other words, or out of its place: wrong at once.
    ['a header with no state', screen('heading level 3 Shipping button', ...expected.slice(1)), true, 'wrong'],
    ['the headers swapped', screen(expected[1], expected[0], expected[2]), true, 'wrong'],
    ['an empty reading', screen('', ...expected), true, 'wrong'],
    ['a stop read twice', screen(expected[0], ...expected), true, 'wrong'],
    ['a stop after the count', screen(...expected, 'end of main'), true, 'wrong'],
    ['a wrong reading in a walk cut short', screen('heading level 3 Shipping'), false, 'wrong'],
    // A walk that reached the end with an expected stop not read: wrong,
    // not a short capture to be walked again.
    ['a walk that reached the end without the second header', screen(expected[0], expected[2]), true, 'wrong'],
    ['a walk that reached the end without the count', screen(expected[0], expected[1]), true, 'wrong'],
    ['a walk that skipped the first header and was cut short', screen(expected[1]), false, 'wrong'],
    ['a walk with no title', [own[1], EXAMPLE_HEADING, ...expected], true, 'wrong'],
    ['a walk with no description', [own[0], EXAMPLE_HEADING, ...expected], true, 'wrong'],
    ['a walk with no heading', [...own, ...expected], true, 'wrong'],
    ['a walk of the example alone', [...expected], true, 'wrong'],
    ['a walk that reached the end having read nothing', [], true, 'wrong'],
    ["a walk that reached the end after the screen's own stops", [...own], true, 'wrong'],
    ["the screen's own stops out of their order", [own[1], own[0], EXAMPLE_HEADING, ...expected], true, 'wrong'],
    ["a stop that is not the screen's before the heading", ['Back button', ...own, EXAMPLE_HEADING, ...expected], true, 'wrong'],
    // No exception for an empty first stop.
    ['an empty first stop for the title', ['', ...own.slice(1), EXAMPLE_HEADING, ...expected], true, 'wrong'],
    ['an empty first stop alone', [''], false, 'wrong'],
    ['an empty stop just before the heading', [...own, '', EXAMPLE_HEADING, ...expected], true, 'wrong'],
    // Cut short before the end, with every stop right so far: may be walked
    // again.
    ['an empty walk cut short', [], false, 'incomplete'],
    ['a walk cut short after the title', [own[0]], false, 'incomplete'],
    ['a walk cut short after the heading', [...own, EXAMPLE_HEADING], false, 'incomplete'],
    ['a walk cut short after the first header', screen(expected[0]), false, 'incomplete'],
    ['every stop read, but the end not reached', screen(...expected), false, 'incomplete'],
  ];
  for (const [what, stops, reachedEnd, verdict] of cases) {
    test(`${what}: ${verdict}`, () => {
      expect(judgeExampleWalk(stops, reachedEnd, expected, own).verdict).toBe(verdict);
    });
  }

  test("a bad example's own stops include its defect", () => {
    expect(screenStops('bad-no-state').at(-1)).toMatch(/^Defect: /);
  });

  const judge = (stops, reachedEnd) => judgeExampleWalk(stops, reachedEnd, expected, own);
  const sequence = (...list) => {
    let i = 0;
    return { walkOnce: async () => list[i++], made: () => i };
  };
  const right = { stops: screen(...expected), reachedEnd: true };
  const short = { stops: screen(expected[0]), reachedEnd: false };

  for (const [what, walk] of [
    ['a wrong reading', { stops: screen('heading level 3 Shipping button', ...expected.slice(1)), reachedEnd: true }],
    ['a walk that reached the end without the second header', { stops: screen(expected[0], expected[2]), reachedEnd: true }],
    ['a walk with no title', { stops: [own[1], EXAMPLE_HEADING, ...expected], reachedEnd: true }],
    ['a walk with no heading', { stops: [...own, ...expected], reachedEnd: true }],
  ]) {
    test(`${what} followed by a right walk fails, and no second walk is made`, async () => {
      const { walkOnce, made } = sequence(walk, right);
      expect((await runWalks(walkOnce, judge)).verdict).toBe('wrong');
      expect(made()).toBe(1);
    });
  }

  // bad-cupertino-expansion-tile's open walk is made on a fresh load (the
  // VoiceOver spec): that moves where a walk starts, and nothing else. A
  // wrong reading on that walk still fails for good, with no further walk.
  test('the open Cupertino tile: a wrong reading on the walk after a fresh load fails, and no second walk is made', async () => {
    const tileOpen = ['Shipping Orders ship in two days. Expanded double tap to collapse button',
      'Returns Collapsed double tap to expand button', 'Presses: 0'];
    const tileScreen = screenStops('bad-cupertino-expansion-tile');
    const whole = [...tileScreen, EXAMPLE_HEADING, ...tileOpen];
    const webArea = ['CupertinoExpansionTile - Flutter A11Y Techniques web content'];
    const { walkOnce, made } = sequence({ stops: webArea, reachedEnd: true }, { stops: whole, reachedEnd: true });
    const tileJudge = (stops, reachedEnd) => judgeExampleWalk(stops, reachedEnd, tileOpen, tileScreen);
    expect((await runWalks(walkOnce, tileJudge)).verdict).toBe('wrong');
    expect(made()).toBe(1);
  });

  test('a wrong walk after a short one still fails, and no third walk is made', async () => {
    const { walkOnce, made } = sequence(short, { stops: screen(expected[0], expected[2]), reachedEnd: true }, right);
    expect((await runWalks(walkOnce, judge)).verdict).toBe('wrong');
    expect(made()).toBe(2);
  });

  test('an empty walk cut short, followed by a right one, passes on the second', async () => {
    const { walkOnce } = sequence({ stops: [], reachedEnd: false }, right);
    expect(await runWalks(walkOnce, judge)).toMatchObject({ verdict: 'complete', walks: 2 });
  });

  test('three walks cut short fail', async () => {
    const { walkOnce } = sequence(short, short, short, right);
    expect(await runWalks(walkOnce, judge)).toMatchObject({ verdict: 'incomplete', walks: 3 });
  });

  test('every try of an example walk is logged', async () => {
    const { walkOnce } = sequence(short, short, right);
    const logged = [];
    await runWalks(walkOnce, judge, { log: (n, stops, judged) => logged.push([n, judged.verdict]) });
    expect(logged).toEqual([[1, 'incomplete'], [2, 'incomplete'], [3, 'complete']]);
  });

  for (const [slug, [title, ...rest]] of Object.entries(EXAMPLE_SCREENS)) {
    test(`${slug}: the screen shows the texts the VoiceOver judge expects`, async ({ page }) => {
      await open(page, slug);
      await expect(page.getByRole('heading', { name: title, exact: true, level: 1 })).toHaveCount(1);
      for (const text of rest) await expect(page.getByText(text, { exact: true })).toHaveCount(1);
    });
  }
});

// The principal's decision of 2026-12-03 on a final "end of group"
// (judgeWalk and judgeOptions in vo/c05_vo_walks.js, through the shared
// judgeWithGroupEnd), on every walk by the owner's decision of 2026-12-15
// (choice A): C05's wiring, on made-up walks. The shared rule's own edge
// cases are tested in vo_helpers.spec.js.
test.describe('a final "end of group" on the VoiceOver walks', () => {
  const expected = ['heading level 3 Shipping collapsed button', 'heading level 3 Returns collapsed button', 'Presses: 0'];
  const own = screenStops('good-custom');
  const whole = [...own, EXAMPLE_HEADING, ...expected];
  const positions = whole.map((_, i) => `0, ${i * 40}, 300, ${i * 40 + 30}`);
  const groupAt = '0, 900, 400, 940';
  // A walk that read the whole screen, then "end of group", and whose end
  // witness read the count back at its place and "end of group" forward at
  // its own, unless `witness` says otherwise.
  const ended = (stops = whole, witness) => ({
    stops: [...stops, END_OF_GROUP],
    positions: [...positions.slice(0, stops.length), groupAt],
    reachedEnd: true,
    witness: witness ?? {
      back: { phrase: stops.at(-1), position: positions[stops.length - 1] },
      forward: { phrase: END_OF_GROUP, position: groupAt },
    },
  });

  test('every walk, closed and open, and an unknown label, is judged with the rule on', () => {
    for (const slug of Object.keys(EXAMPLE_SCREENS)) {
      expect(judgeOptions(slug)).toEqual({ endOfGroup: true });
      expect(judgeOptions(`${slug}-open`)).toEqual({ endOfGroup: true });
    }
    expect(judgeOptions('not-a-walk')).toEqual({ endOfGroup: true });
    expect(judgeOptions(undefined)).toEqual({ endOfGroup: true });
  });

  test('the measured record still lists every walk, closed and open', () => {
    expect(GROUP_END_EXAMPLES.has('good-custom')).toBe(true);
    expect(GROUP_END_EXAMPLES.has('good-custom-open')).toBe(true);
    expect(GROUP_END_EXAMPLES.size).toBe(2 * Object.keys(EXAMPLE_SCREENS).length);
  });

  test('a walk ending on a witnessed "end of group" is complete, with the note', () => {
    const judged = judgeWalk(ended(), 'good-custom', expected, own);
    expect(judged.verdict).toBe('complete');
    expect(judged.reason).toContain(GROUP_END_NOTE);
  });

  test('a walk with no "end of group" is judged as before', () => {
    const walk = { stops: whole, positions, reachedEnd: true, witness: null };
    expect(judgeWalk(walk, 'good-custom', expected, own)).toEqual(judgeExampleWalk(whole, true, expected, own));
  });

  test('the same walk with the rule turned off ({ endOfGroup: false }) is wrong', () => {
    const judged = judgeWalk(ended(), 'good-custom', expected, own, { endOfGroup: false });
    expect(judged.verdict).toBe('wrong');
    expect(judged.reason).toBe(`"${END_OF_GROUP}" was read after the last expected stop`);
  });

  test('the same walk under a label the tree does not list is complete too', () => {
    const judged = judgeWalk(ended(), 'not-a-walk', expected, own);
    expect(judged.verdict).toBe('complete');
    expect(judged.reason).toContain(GROUP_END_NOTE);
  });

  test('"end of group" twice is wrong', () => {
    const walk = ended();
    const twice = {
      ...walk,
      stops: [...walk.stops, END_OF_GROUP],
      positions: [...walk.positions, groupAt],
    };
    expect(judgeWalk(twice, 'good-custom', expected, own).verdict).toBe('wrong');
  });

  test('a failed end witness is wrong', () => {
    const forwardElsewhere = ended(whole, {
      back: { phrase: expected.at(-1), position: positions.at(-1) },
      forward: { phrase: END_OF_GROUP, position: '0, 0, 1, 1' },
    });
    const backReadOther = ended(whole, {
      back: { phrase: expected.at(-2), position: positions.at(-1) },
      forward: { phrase: END_OF_GROUP, position: groupAt },
    });
    const noWitness = { ...ended(), witness: null };
    for (const walk of [forwardElsewhere, backReadOther, noWitness]) {
      expect(judgeWalk(walk, 'good-custom', expected, own).verdict).toBe('wrong');
    }
  });

  test('"end of group" after a wrong stop is still wrong', () => {
    const wrongCount = [...own, EXAMPLE_HEADING, ...expected.slice(0, -1), 'Presses: 1'];
    expect(judgeWalk(ended(wrongCount), 'good-custom', expected, own).verdict).toBe('wrong');
    const missing = [...own, EXAMPLE_HEADING, expected[0], expected[2]];
    expect(judgeWalk(ended(missing), 'good-custom', expected, own).verdict).toBe('wrong');
  });

  test('"end of group" anywhere but last is wrong', () => {
    const walk = { stops: [...own, EXAMPLE_HEADING, expected[0], END_OF_GROUP, ...expected.slice(1)], positions, reachedEnd: true, witness: null };
    expect(judgeWalk(walk, 'good-custom', expected, own).verdict).toBe('wrong');
  });

  test('the record line shows the witness, and the positions it was checked against', () => {
    const walk = ended();
    const row = record('chromium', 'good-custom', 1, walk, judgeWalk(walk, 'good-custom', expected, own));
    expect(row).toBe(`C05VO chromium good-custom-walk-1 | ${[...expected, END_OF_GROUP].join(' / ')} `
      + `(complete: the whole screen, every stop in its place; ${GROUP_END_NOTE}) `
      + `[end witness: back "Presses: 0" at ${positions.at(-1)} / forward "${END_OF_GROUP}" at ${groupAt}; `
      + `"Presses: 0" and "${END_OF_GROUP}" recorded at ${positions.at(-1)} and at ${groupAt}]`);
  });

  test('a walk that did not end on "end of group" is recorded in its earlier format', () => {
    const walk = { stops: whole, positions, reachedEnd: true, witness: null };
    expect(record('webkit', 'good-custom-open', 2, walk, judgeWalk(walk, 'good-custom-open', expected, own)))
      .toBe(`C05VO webkit good-custom-open-walk-2 | ${expected.join(' / ')} (complete: the whole screen, every stop in its place)`);
  });

  test('runWalks gives the judge and the log the whole walk', async () => {
    const walk = ended();
    const logged = [];
    const result = await runWalks(async () => walk, (stops, reachedEnd, taken) => judgeWalk(taken, 'good-custom', expected, own),
      { log: (n, stops, judged, taken) => logged.push(record('chromium', 'good-custom', n, taken, judged)) });
    expect(result).toMatchObject({ verdict: 'complete', walks: 1 });
    expect(logged[0]).toContain('[end witness: back "Presses: 0"');
  });

  // A record, not a gate: the rule applies to every walk (the owner's
  // decision of 2026-12-15, choice A), since the 2026-12-15 recordings
  // showed that where the last element sits does not predict "end of
  // group". Measured and logged for each walk's state (closed, and after a
  // click has opened Shipping): the last element after the "Example"
  // heading with a name of its own (its aria-label or its own text), in the
  // semantics tree's document order, must be the element every expected
  // list ends on, the count ("Presses: 0", COUNT in the VoiceOver spec), and
  // the walks whose element has an unnamed role="group" ancestor must be
  // exactly GROUP_END_EXAMPLES, so the record stays true to the page. As
  // V01's tree spec does.
  test('the record of which walks end inside an unnamed group matches the page', async ({ page }) => {
    const LAST = 'Presses: 0';
    const lastAfterHeading = () => page.evaluate(() => {
      const host = document.querySelector('flt-semantics-host');
      const own = (e) => [...e.childNodes].filter((x) => x.nodeType === 3).map((x) => x.textContent.trim()).join('');
      const all = [...host.querySelectorAll('*')];
      const headings = all.filter((e) => e.tagName === 'H2' && own(e) === 'Example');
      if (headings.length !== 1) return { problem: `${headings.length} "Example" headings` };
      const [heading] = headings;
      const after = all.filter((e) => !heading.contains(e)
        && (heading.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING)
        && (e.getAttribute('aria-label') || own(e)));
      if (after.length === 0) return { problem: 'no named element after the heading' };
      const last = after.at(-1);
      let group = false;
      for (let e = last.parentElement; e && e !== host; e = e.parentElement) {
        if (e.getAttribute('role') === 'group' && !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby')) group = true;
      }
      return { name: last.getAttribute('aria-label') || own(last), group };
    });
    const inGroup = [];
    const measure = async (label) => {
      const found = await lastAfterHeading();
      expect(found.problem, label).toBeUndefined();
      expect(found.name, `${label}: the last element after the heading`).toBe(LAST);
      console.log(`C05 web ${label}: last element after the heading "${found.name}", inside a group: ${found.group}`);
      if (found.group) inGroup.push(label);
    };
    for (const slug of Object.keys(EXAMPLE_SCREENS)) {
      await open(page, slug);
      await measure(slug);
      // Opened as the VoiceOver spec opens it, by a click on the header.
      const header = slug.endsWith('expansion-tile')
        ? page.getByRole('button', { name: SHIPPING, exact: true })
        : byId(page, id(slug, 'shipping'));
      await header.click();
      await expect.poll(() => shown(page, SHIPPING_TEXT)).toBe(true);
      await page.waitForTimeout(600);
      await measure(`${slug}-open`);
    }
    expect(inGroup.sort()).toEqual([...GROUP_END_EXAMPLES].sort());
  });
});

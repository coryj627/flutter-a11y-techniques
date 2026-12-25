// L3 for I15 Navigation structure on web: the order, roles, names and states
// of the destinations on each of the app's three screens, the landmark and
// the headings a screen reader can jump to, and the keys. Spec:
// docs/specs/I15-navigation-structure.md. Runs against the release build in
// build/web.
import { test, expect } from '@playwright/test';
import { byId, exampleHeading, technique } from './support/techniques.js';
import { observeOf, stateOf } from './vo/i15_vo_walks.js';

const { open, expectCount } = technique('I15', { countLabel: 'Activations', ready: exampleHeading, settle: 600 });

const NAMES = ['Home', 'Orders', 'Account'];
const TEXTS = ['Two parcels are on their way.', 'Three orders in the last 30 days.', 'Signed in as Sam Fern.'];
const ACTIONS = ['Track parcels', 'Reorder tea', 'Change address'];
const SLUGS = ['good-navigation-bar', 'bad-order-changes', 'bad-no-current', 'bad-no-bypass'];
/** The examples whose control is a NavigationBar, whose destinations are tabs. */
const BARS = ['good-navigation-bar', 'bad-order-changes', 'bad-no-bypass'];

/** The destination `name` of the example `slug`. */
const destination = (page, slug, name) => page.getByRole(BARS.includes(slug) ? 'tab' : 'button', { name, exact: true });

/** Opens the example's app, on Home. */
async function openApp(page, slug) {
  await open(page, slug);
  await byId(page, `i15-${slug}-open`).click();
  await expect(page.getByText(TEXTS[0], { exact: true })).toBeVisible();
  await page.waitForTimeout(400);
}

/** Opens the destination `i` with a click and waits for its page. */
async function choose(page, slug, i) {
  await destination(page, slug, NAMES[i]).click();
  await expect(page.getByText(TEXTS[i], { exact: true })).toBeVisible();
  // The tab's state and the bar's own animation (500 ms).
  await page.waitForTimeout(700);
}

/**
 * What Chromium's accessibility tree holds, in reading order: every
 * landmark, heading, tab list, tab panel, tab and button, and every text of
 * the page, as "<role> <name>", and after it what the element says about being
 * the current one, "selected" (aria-selected) or "current=<value>"
 * (aria-current). Chromium's tree has no aria-current, so that is read from
 * the elements.
 */
async function screen(page) {
  const client = await page.context().newCDPSession(page);
  const { nodes } = await client.send('Accessibility.getFullAXTree');
  const byNodeId = new Map(nodes.map((n) => [n.nodeId, n]));
  const kept = /^(navigation|main|banner|region|complementary|contentinfo|heading|tablist|tabpanel|tab|button|link|StaticText)$/;
  const found = [];
  const visit = (n, inside) => {
    if (!n) return;
    const role = n.role?.value;
    const take = !n.ignored && kept.test(role ?? '') && !(role === 'StaticText' && inside);
    if (take) found.push(n);
    for (const id of n.childIds ?? []) visit(byNodeId.get(id), inside || (take && /^(heading|tab|button|link)$/.test(role)));
  };
  visit(nodes.find((n) => !n.parentId), false);
  const out = [];
  for (const n of found) {
    const name = (n.name?.value ?? '').replace(/\s+/g, ' ').trim();
    const selected = n.properties?.find((p) => p.name === 'selected')?.value?.value;
    let current = null;
    if (/^(button|link)$/.test(n.role.value)) {
      const { object } = await client.send('DOM.resolveNode', { backendNodeId: n.backendDOMNodeId });
      const { result } = await client.send('Runtime.callFunctionOn', {
        objectId: object.objectId, functionDeclaration: 'function () { return this.getAttribute("aria-current"); }', returnByValue: true,
      });
      current = result.value;
    }
    const role = n.role.value === 'StaticText' ? 'text' : n.role.value;
    out.push([role, name, selected ? 'selected' : '', current && current !== 'false' ? `current=${current}` : ''].filter(Boolean).join(' '));
  }
  await client.detach();
  return out;
}

/** What has DOM focus: "<role> <name>", or the element's tag. */
const focused = (page) => page.evaluate(() => {
  const e = document.activeElement;
  const role = e?.getAttribute('role');
  return role ? `${role} ${(e.getAttribute('aria-label') ?? e.textContent).replace(/\s+/g, ' ').trim()}` : (e?.tagName.toLowerCase() ?? 'none');
});

/** Presses each key in turn and gives what has focus after each. */
async function press(page, ...keys) {
  const stops = [];
  for (const key of keys) {
    await page.keyboard.press(key);
    await page.waitForTimeout(300);
    stops.push(await focused(page));
  }
  return stops;
}

const pageLines = (i) => [`text ${TEXTS[i]}`, `button ${ACTIONS[i]}`, 'text Activations: 0'];
const tabs = (order, current) => ['tablist', ...order.map((i) => `tab ${NAMES[i]}${i === current ? ' selected' : ''}`)];
const front = (current) => [current, ...[0, 1, 2].filter((i) => i !== current)];

// slug -> what is on the screen of the destination `i`, in order.
const EXPECTED = {
  'good-navigation-bar': (i) => ['button Back', `heading ${NAMES[i]}`, ...pageLines(i), 'navigation', ...tabs([0, 1, 2], i)],
  // The defect: the current one moves to the front.
  'bad-order-changes': (i) => ['button Back', `heading ${NAMES[i]}`, ...pageLines(i), 'navigation', ...tabs(front(i), i)],
  // The defect: nothing says which one is current.
  'bad-no-current': (i) => ['button Back', `heading ${NAMES[i]}`, ...pageLines(i), 'navigation', ...NAMES.map((n) => `button ${n}`)],
  // The defect: no landmark, no heading, and the destinations first.
  'bad-no-bypass': (i) => ['button Back', ...tabs([0, 1, 2], i), `text ${NAMES[i]}`, ...pageLines(i)],
};

test.describe('each screen of the app, in reading order', () => {
  for (const slug of SLUGS) {
    test(`${slug}: landmark, heading, destinations and states`, async ({ page }) => {
      await openApp(page, slug);
      for (const i of [0, 1, 2]) {
        if (i > 0) await choose(page, slug, i);
        await expect.poll(() => screen(page), { message: NAMES[i] }).toEqual(EXPECTED[slug](i));
        // The document's title follows the destination.
        await expect(page).toHaveTitle(NAMES[i]);
      }
    });
  }

  test('control: a plain HTML nav of links, with aria-current="page", read by the same helper', async ({ page }) => {
    await page.setContent(`<!doctype html><title>Orders</title>
      <nav><ul><li><a href="#h">Home</a></li><li><a href="#o" aria-current="page">Orders</a></li></ul></nav>
      <main><h1>Orders</h1><p>Three orders.</p></main>`);
    expect(await screen(page)).toEqual([
      'navigation', 'link Home', 'link Orders current=page', 'main', 'heading Orders', 'text Three orders.',
    ]);
  });
});

test.describe('a NavigationBar\'s roles (FL-830, FL-851)', () => {
  for (const slug of BARS) {
    test(`${slug}: a tab list with no name, whose tabs control no tab panel and have no aria-current or aria-description`, async ({ page }) => {
      // Written to fail when Flutter gives the bar other roles, a panel, or
      // aria-current.
      await openApp(page, slug);
      await expect(page.getByRole('tablist')).toHaveCount(1);
      await expect(page.getByRole('tablist')).toHaveAccessibleName('');
      await expect(page.getByRole('tabpanel')).toHaveCount(0);
      await expect(page.getByRole('tab')).toHaveCount(3);
      for (const name of NAMES) {
        const tab = destination(page, slug, name);
        await expect(tab).toHaveAttribute('aria-selected', String(name === 'Home'));
        expect(await tab.getAttribute('aria-controls'), name).toBeNull();
        expect(await tab.getAttribute('aria-current'), name).toBeNull();
        // A description would be read between the name and the state.
        expect(await tab.getAttribute('aria-description'), name).toBeNull();
      }
    });
  }
});

test.describe('the navigation landmark (FL-019)', () => {
  test('good-navigation-bar: one, with no name, round the tab list, and no Tab stop', async ({ page }) => {
    await openApp(page, 'good-navigation-bar');
    const nav = page.getByRole('navigation');
    await expect(nav).toHaveCount(1);
    await expect(nav).toHaveAccessibleName('');
    await expect(nav.getByRole('tablist')).toHaveCount(1);
    expect(await nav.getAttribute('tabindex')).toBeNull();
    // The page is not in it.
    await expect(nav.getByText(TEXTS[0], { exact: true })).toHaveCount(0);
  });

  test('bad-no-bypass: no landmark and no heading; good-navigation-bar, found the same way, has both', async ({ page }) => {
    const jumps = async () => ({
      landmarks: await page.getByRole('navigation').count() + await page.getByRole('main').count() + await page.getByRole('region').count(),
      headings: await page.getByRole('heading').count(),
    });
    await openApp(page, 'bad-no-bypass');
    expect(await jumps()).toEqual({ landmarks: 0, headings: 0 });
    await openApp(page, 'good-navigation-bar');
    expect(await jumps()).toEqual({ landmarks: 1, headings: 1 });
  });
});

test.describe('keyboard', () => {
  for (const slug of SLUGS) {
    const role = BARS.includes(slug) ? 'tab' : 'button';
    const stops = NAMES.map((n) => `${role} ${n}`);

    test(`${slug}: Tab stops on every control in reading order, each destination a stop (FL-852)`, async ({ page }) => {
      await openApp(page, slug);
      expect(await press(page, 'Tab', 'Tab', 'Tab', 'Tab', 'Tab')).toEqual(slug === 'bad-no-bypass'
        ? ['button Back', ...stops, `button ${ACTIONS[0]}`]
        : ['button Back', `button ${ACTIONS[0]}`, ...stops]);
      expect(await press(page, 'Shift+Tab')).toEqual([slug === 'bad-no-bypass' ? stops[2] : stops[1]]);
    });

    test(`${slug}: Enter and Space open the destination, and focus stays in the bar`, async ({ page }) => {
      await openApp(page, slug);
      await destination(page, slug, 'Orders').focus();
      await page.waitForTimeout(300);
      expect(await focused(page)).toBe(`${role} Orders`);
      await page.keyboard.press('Enter');
      await expect(page.getByText(TEXTS[1], { exact: true })).toBeVisible();
      await expect(page).toHaveTitle('Orders');
      await page.waitForTimeout(700);
      // In bad-order-changes focus stays on the second place, where Home now is.
      expect(await focused(page)).toBe(`${role} ${slug === 'bad-order-changes' ? 'Home' : 'Orders'}`);
      expect(await press(page, 'Tab')).toEqual([`${role} Account`]);
      await page.keyboard.press('Space');
      await expect(page.getByText(TEXTS[2], { exact: true })).toBeVisible();
      await page.waitForTimeout(700);
      // The same again: the third place now holds Orders.
      expect(await focused(page)).toBe(`${role} ${slug === 'bad-order-changes' ? 'Orders' : 'Account'}`);
    });
  }

  test('good-navigation-bar: the arrow keys, Home and End do nothing on a destination; Tab and Space do (FL-852)', async ({ page }) => {
    // Written to fail when Flutter moves between the destinations with them.
    await openApp(page, 'good-navigation-bar');
    await destination(page, 'good-navigation-bar', 'Orders').focus();
    await page.waitForTimeout(300);
    expect(await press(page, 'ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End')).toEqual(Array(6).fill('tab Orders'));
    await expect(page.getByText(TEXTS[0], { exact: true })).toBeVisible();
    await expect(page.getByRole('tab', { selected: true })).toHaveAccessibleName('Home');
    // The control, in the same launch: keys do reach the bar.
    expect(await press(page, 'Tab')).toEqual(['tab Account']);
    await page.keyboard.press('Space');
    await expect(page.getByText(TEXTS[2], { exact: true })).toBeVisible();
  });

  test('the page\'s button counts, with Enter', async ({ page }) => {
    for (const slug of SLUGS) {
      await openApp(page, slug);
      await byId(page, `i15-${slug}-action`).focus();
      await page.waitForTimeout(300);
      await page.keyboard.press('Enter');
      await expectCount(page, slug, 1);
    }
  });
});

test('the VoiceOver walk\'s readings of the page are what its judge expects, before and after Orders is opened', async ({ page }) => {
  // The walk itself needs VoiceOver (web_tests/vo/); what it reads from the
  // page is checked here. Enter stands in for VoiceOver's own activation.
  const read = async (slug, row) => {
    const seen = {};
    for (const name of Object.keys(stateOf(slug, row))) seen[name] = await observeOf(page)[name]();
    return seen;
  };
  for (const slug of SLUGS) {
    await openApp(page, slug);
    expect(await read(slug, 'home'), slug).toEqual(stateOf(slug, 'home'));
    await destination(page, slug, 'Orders').focus();
    await page.waitForTimeout(300);
    expect(await read(slug, 'focused'), slug).toEqual(stateOf(slug, 'focused'));
    await page.keyboard.press('Enter');
    await expect(page.getByText(TEXTS[1], { exact: true })).toBeVisible();
    await page.waitForTimeout(700);
    expect(await read(slug, 'opened'), slug).toEqual(stateOf(slug, 'opened'));
  }
});

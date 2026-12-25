// L3 for I16 Breadcrumb on web: the trail as Chromium's accessibility tree
// holds it on each page of the shop, the landmark and its name, what each
// crumb opens and where Back goes after it, and the keys. Spec:
// docs/specs/I16-breadcrumb.md. Runs against the release build in build/web.
import { test, expect } from '@playwright/test';
import { byId, exampleHeading, technique } from './support/techniques.js';
import { observeOf, rowsOf, stateOf } from './vo/i16_vo_walks.js';

const { open } = technique('I16', { ready: exampleHeading, settle: 600 });

const GOOD = ['good-material', 'good-cupertino'];
const SLUGS = [...GOOD, 'bad-current-looks-only', 'bad-no-landmark'];
const TEXTS = {
  Home: 'Everything for a small garden.',
  Garden: 'Tools, pots and seeds.',
  'Watering cans': 'Three cans are in stock.',
};

/** Waits until the shop shows the page `name`, and no other. */
async function onPage(page, name) {
  await expect(page.getByText(TEXTS[name], { exact: true })).toBeVisible();
  for (const other of Object.keys(TEXTS)) {
    if (other !== name) await expect(page.getByText(TEXTS[other], { exact: true })).toHaveCount(0);
  }
  await expect(page.getByRole('heading', { name, level: 1, exact: true })).toBeVisible();
  // The page's own animation.
  await page.waitForTimeout(500);
}

/** Opens the example's shop, at its deepest page. */
async function openShop(page, slug) {
  await open(page, slug);
  await byId(page, `i16-${slug}-open`).click();
  await onPage(page, 'Watering cans');
}

const crumb = (page, slug, name) => byId(page, `i16-${slug}-${name.toLowerCase().replaceAll(' ', '-')}`);
/** Clicks Back, and moves the mouse off it: while its tooltip shows, its name is "Back" twice. */
async function back(page) {
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.mouse.move(500, 600);
}

/**
 * What Chromium's accessibility tree holds on the screen, in reading order:
 * every landmark, list, list item, heading, link, button, image and text, two
 * spaces deeper than the one it is in, as "<role> <name>"; and after it
 * "current=<value>" where the element, or the one round a text, has
 * aria-current, which Chromium's tree does not show.
 */
async function screen(page) {
  const client = await page.context().newCDPSession(page);
  const { nodes } = await client.send('Accessibility.getFullAXTree');
  const byNodeId = new Map(nodes.map((n) => [n.nodeId, n]));
  const kept = /^(navigation|main|banner|region|complementary|contentinfo|list|listitem|heading|link|button|image|img|StaticText)$/;
  const found = [];
  const visit = (n, depth, inside) => {
    if (!n) return;
    const role = n.role?.value;
    const take = !n.ignored && kept.test(role ?? '') && !(role === 'StaticText' && inside);
    if (take) found.push([n, depth]);
    for (const id of n.childIds ?? []) visit(byNodeId.get(id), take ? depth + 1 : depth, inside || (take && /^(heading|link|button)$/.test(role)));
  };
  visit(nodes.find((n) => !n.parentId), 0, false);
  const out = [];
  for (const [n, depth] of found) {
    const { object } = await client.send('DOM.resolveNode', { backendNodeId: n.backendDOMNodeId });
    const { result } = await client.send('Runtime.callFunctionOn', {
      objectId: object.objectId,
      functionDeclaration: 'function () { const e = this.nodeType === 1 ? this : this.parentElement; return e.closest("[aria-current]")?.getAttribute("aria-current") ?? null; }',
      returnByValue: true,
    });
    const role = n.role.value === 'StaticText' ? 'text' : n.role.value;
    const name = (n.name?.value ?? '').replace(/\s+/g, ' ').trim();
    out.push('  '.repeat(depth) + [role, name, result.value ? `current=${result.value}` : ''].filter(Boolean).join(' '));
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

/** Presses `key` `n` times and gives what has focus after each. */
async function press(page, key, n = 1) {
  const stops = [];
  for (let i = 0; i < n; i++) {
    await page.keyboard.press(key);
    await page.waitForTimeout(300);
    stops.push(await focused(page));
  }
  return stops;
}

/** The screen of `slug` on the page called `name`. */
function expected(slug, name) {
  const names = Object.keys(TEXTS);
  const parents = names.slice(0, names.indexOf(name));
  const current = slug === 'bad-current-looks-only' ? 'button' : 'text';
  const items = [...parents.map((p) => `button ${p}`), `${current} ${name}`];
  const list = ['list', ...items.flatMap((i) => ['  listitem', `    ${i}`])];
  // The defect of bad-no-landmark: the list alone. The top page has no trail.
  const trail = slug === 'bad-no-landmark' ? list : ['navigation Breadcrumb', ...list.map((l) => `  ${l}`)];
  return ['button Back', `heading ${name}`, ...(parents.length ? trail : []), `text ${TEXTS[name]}`];
}

test.describe('each page of the shop, in reading order', () => {
  for (const slug of SLUGS) {
    test(`${slug}: landmark, list, crumbs and the current page; no separator is in the tree`, async ({ page }) => {
      await openShop(page, slug);
      // Written to fail when Flutter's buttons become links (FL-221), or the
      // separators, which are drawn, are read.
      await expect.poll(() => screen(page)).toEqual(expected(slug, 'Watering cans'));
      await crumb(page, slug, 'Garden').click();
      await onPage(page, 'Garden');
      await expect.poll(() => screen(page)).toEqual(expected(slug, 'Garden'));
      await crumb(page, slug, 'Home').click();
      await onPage(page, 'Home');
      await expect.poll(() => screen(page)).toEqual(expected(slug, 'Home'));
    });
  }

  test('control: a plain HTML trail, read by the same helper, has links, and aria-current where the page sets it', async ({ page }) => {
    const trail = (current) => `<!doctype html><title>Watering cans</title><h1>Watering cans</h1>
      <nav aria-label="Breadcrumb"><ol style="list-style: none"><li><a href="#h">Home</a></li><li>${current}</li></ol></nav>`;
    const lines = (current) => ['heading Watering cans', 'navigation Breadcrumb', '  list', '    listitem', '      link Home', '    listitem', `      ${current}`];
    await page.setContent(trail('Watering cans'));
    expect(await screen(page)).toEqual(lines('text Watering cans'));
    await page.setContent(trail('<a href="#w" aria-current="page">Watering cans</a>'));
    expect(await screen(page)).toEqual(lines('link Watering cans current=page'));
  });
});

test.describe('the landmark', () => {
  for (const slug of SLUGS.filter((s) => s !== 'bad-no-landmark')) {
    test(`${slug}: one, named Breadcrumb, no Tab stop, and the page's text is not in it`, async ({ page }) => {
      await openShop(page, slug);
      const nav = page.getByRole('navigation');
      await expect(nav).toHaveCount(1);
      await expect(nav).toHaveAccessibleName('Breadcrumb');
      expect(await nav.getAttribute('tabindex')).toBeNull();
      await expect(nav.getByText(TEXTS['Watering cans'], { exact: true })).toHaveCount(0);
    });
  }

  test('bad-no-landmark: no landmark, and the name is nowhere on the page; good-material, read the same way, has both', async ({ page }) => {
    const seen = async () => ({
      landmarks: await page.getByRole('navigation').count(),
      named: await page.evaluate(() => [...document.querySelectorAll('flt-semantics')].filter((e) => /Breadcrumb/.test(e.getAttribute('aria-label') ?? '') || e.textContent.includes('Breadcrumb')).length),
    });
    await openShop(page, 'bad-no-landmark');
    expect(await seen()).toEqual({ landmarks: 0, named: 0 });
    await openShop(page, 'good-material');
    expect(await seen()).toEqual({ landmarks: 1, named: 1 });
  });
});

test.describe('the current page', () => {
  for (const slug of [...GOOD, 'bad-no-landmark']) {
    test(`${slug}: text inside its list item, not the item's label (FL-315), and no control`, async ({ page }) => {
      await openShop(page, slug);
      const item = page.getByRole('listitem').last();
      await expect(item).toHaveText('Watering cans');
      expect(await item.getAttribute('aria-label')).toBeNull();
      await expect(item.locator('[role], [tabindex], a')).toHaveCount(0);
    });
  }

  test('bad-current-looks-only: a button like the others, and pressing it opens nothing and leaves no second copy of its page', async ({ page }) => {
    const slug = 'bad-current-looks-only';
    await openShop(page, slug);
    const attributes = (name) => crumb(page, slug, name).evaluate((e) => e.getAttributeNames().filter((a) => /^(role|tabindex|aria-)/.test(a)).sort().map((a) => `${a}=${e.getAttribute(a)}`));
    expect(await attributes('Watering cans')).toEqual(await attributes('Garden'));
    expect(await attributes('Garden')).toEqual(['role=button', 'tabindex=0']);
    // The control: a click on a crumb does act, and how long that takes.
    const clicked = Date.now();
    await crumb(page, slug, 'Garden').click();
    await onPage(page, 'Garden');
    const took = Date.now() - clicked;
    // The current page's crumb, in a fresh shop. The page is shown before
    // the click too, so another gets as long to open, and 1.5 s at least.
    await openShop(page, slug);
    await crumb(page, slug, 'Watering cans').click();
    await page.waitForTimeout(Math.max(1500, took));
    await onPage(page, 'Watering cans');
    // Back at once: a second copy would look the same, and any other crumb
    // would close it unseen.
    await back(page);
    await onPage(page, 'Garden');
    await back(page);
    await onPage(page, 'Home');
    await back(page);
    await expect(byId(page, `i16-${slug}-open`)).toBeVisible();
  });
});

test.describe('each crumb opens the page it names, once', () => {
  for (const slug of SLUGS) {
    test(`${slug}: Back after a crumb goes up the trail and out of the shop`, async ({ page }) => {
      await openShop(page, slug);
      await crumb(page, slug, 'Garden').click();
      await onPage(page, 'Garden');
      await back(page);
      // A second copy of Garden would have Watering cans under it.
      await onPage(page, 'Home');
      await back(page);
      await expect(byId(page, `i16-${slug}-open`)).toBeVisible();
      // From the deepest page straight to the top.
      await byId(page, `i16-${slug}-open`).click();
      await onPage(page, 'Watering cans');
      await crumb(page, slug, 'Home').click();
      await onPage(page, 'Home');
      await back(page);
      await expect(byId(page, `i16-${slug}-open`)).toBeVisible();
    });
  }
});

test.describe('keyboard', () => {
  for (const slug of SLUGS) {
    const stops = ['button Back', 'button Home', 'button Garden', ...(slug === 'bad-current-looks-only' ? ['button Watering cans'] : [])];

    test(`${slug}: Tab and Shift+Tab stop on each crumb that is a control, in order`, async ({ page }) => {
      await openShop(page, slug);
      expect(await press(page, 'Tab', stops.length)).toEqual(stops);
      expect(await press(page, 'Shift+Tab', stops.length - 1)).toEqual(stops.slice(0, -1).reverse());
    });

    test(`${slug}: Space opens the page${slug === 'good-cupertino' ? ', and Enter does nothing (FL-002)' : ', and so does Enter'}`, async ({ page }) => {
      await openShop(page, slug);
      expect((await press(page, 'Tab', 3)).at(-1)).toBe('button Garden');
      await page.keyboard.press('Enter');
      if (slug === 'good-cupertino') {
        // Written to fail when Enter opens it. Space is the control, on the
        // same crumb in the same launch.
        await page.waitForTimeout(1500);
        await onPage(page, 'Watering cans');
        expect(await focused(page)).toBe('button Garden');
        await page.keyboard.press('Space');
        await onPage(page, 'Garden');
        return;
      }
      await onPage(page, 'Garden');
      await crumb(page, slug, 'Home').focus();
      await page.waitForTimeout(300);
      expect(await focused(page)).toBe('button Home');
      await page.keyboard.press('Space');
      await onPage(page, 'Home');
    });
  }
});

test('in a window 280 pixels wide the trail wraps and its order stays', async ({ page }) => {
  for (const slug of SLUGS) {
    await page.setViewportSize({ width: 1000, height: 640 });
    await openShop(page, slug);
    const tops = () => page.getByRole('listitem').evaluateAll((items) => items.map((e) => Math.round(e.getBoundingClientRect().top)));
    // The control: with room, one line.
    const wide = await tops();
    expect(Math.max(...wide) - Math.min(...wide), slug).toBeLessThan(24);
    await page.setViewportSize({ width: 280, height: 640 });
    await page.waitForTimeout(600);
    const narrow = await tops();
    expect(narrow[2] - narrow[0], slug).toBeGreaterThan(24);
    expect(await screen(page), slug).toEqual(expected(slug, 'Watering cans'));
  }
});

test('the VoiceOver walk\'s reading of the page is what its judge expects', async ({ page }) => {
  // The walk itself needs VoiceOver (web_tests/vo/).
  for (const slug of SLUGS) {
    await openShop(page, slug);
    for (const row of rowsOf(slug)) {
      expect({ page: await observeOf(page).page() }, `${slug} ${row}`).toEqual(stateOf(slug, row));
    }
    await crumb(page, slug, 'Garden').click();
    await onPage(page, 'Garden');
    // The reading tells the pages apart.
    expect(await observeOf(page).page()).toBe('Garden');
  }
});

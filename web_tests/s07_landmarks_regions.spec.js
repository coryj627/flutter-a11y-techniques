// L3 for S07 Landmarks and regions on web: the page of each example as
// Chromium's accessibility tree holds it, which landmarks Playwright's role
// locators find and what is in each, the keys, and Flutter's own widgets that
// give none. Spec: docs/specs/S07-landmarks-regions.md. Runs against the
// release build in build/web.
import { test, expect } from '@playwright/test';
import { byId, exampleHeading, technique } from './support/techniques.js';
import { ALL, TEXTS, TITLES, focusBack, observeOf, openPage as openForWalk, rowsOf, stateOf, treeOf } from './vo/s07_vo_walks.js';

const { open } = technique('S07', { ready: exampleHeading, settle: 600 });

const LANDMARKS = ['banner', 'search', 'navigation', 'main', 'complementary', 'contentinfo', 'region', 'form'];

/** Waits until the page titled `title`, with the line `text`, is shown. */
async function onPage(page, title, text) {
  await expect(page.getByText(text, { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: title, level: 1, exact: true })).toBeVisible();
  // The page's own animation.
  await page.waitForTimeout(500);
}

/** Opens the example `slug` and its page. */
async function openPage(page, slug) {
  await open(page, slug);
  await byId(page, `s07-${slug}-open`).click();
  await onPage(page, TITLES[slug], TEXTS[TITLES[slug]]);
}

/** Clicks Back, and moves the mouse off it: while its tooltip shows, its name is "Back" twice. */
async function back(page) {
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.mouse.move(500, 600);
}

// detailsOf and linesOf are copied from i16_breadcrumb.spec.js, which tests
// them on made-up trees. Here a field's `focusable` is left out too, and every
// heading shows its level.

const inOneLine = (text) => (text ?? '').replace(/\s+/g, ' ').trim();

/**
 * What the node `n` of Chromium's tree says besides its role and name:
 * description, value, and every property but those known to add nothing here.
 * Those are where the focus is (`focused`, which the keyboard tests read), a
 * link's address, that a button, a link or a field can take focus, and the id of
 * the element that a description which is shown comes from.
 */
function detailsOf(n) {
  const silent = ({ name, value }) => name === 'focused' || name === 'url'
    || (name === 'describedby' && Boolean(n.description?.value))
    || (name === 'focusable' && ['button', 'link', 'textbox'].includes(n.role?.value));
  const shown = ({ name, value }) => `${name}=${value.value ?? JSON.stringify(value.relatedNodes ?? null)}`;
  return [
    n.description?.value ? `description=${inOneLine(n.description.value)}` : '',
    n.value === undefined ? '' : `value=${n.value.value}`,
    ...(n.properties ?? []).filter((p) => !silent(p)).map(shown),
  ].filter(Boolean);
}

/**
 * The lines of Chromium's accessibility tree `nodes`, as CDP gives them, in
 * reading order: "<role> <name>" and detailsOf, two spaces deeper than the
 * node it is in. Every role is kept but these, which say nothing:
 *
 * - a node Chromium marks as ignored: no screen reader is given it. What the
 *   page hides (aria-hidden) is among them;
 * - "RootWebArea" at the top: the document round everything. Its name is the
 *   document's title, which "the document title" tests read by itself;
 * - "generic" and "none" with no name, description or value: a plain element
 *   round others. On these pages: Flutter's own hosts, the elements that
 *   place the parts, and the two live regions of the engine, which are empty:
 *   nothing in them gives a line, or is a text that repeats a name. A live
 *   region that is not empty is a line. The view's host can take focus from
 *   a script, so `focusable` on one is dropped as well: one that is a Tab
 *   stop is for the keyboard tests to find;
 * - "InlineTextBox" under a text: a line of that text, once more;
 * - "StaticText" under a button, a link or a heading, if all the texts under
 *   it together are its name: the name once more. A text or a box that has a
 *   detail of its own is shown.
 *
 * What is left out is only the line: what is in such a node is still shown.
 * Ignored nodes are looked through: "in", "under" and "at the top" are said of
 * the tree without them. A node whose parent is not in the tree, or does not
 * list it, is read like the rest, after it and with no indent. Not told: a
 * child that is listed and has no node; these pages had none.
 * Gives [{ node, line }].
 */
function linesOf(nodes) {
  const byNodeId = new Map(nodes.map((n) => [n.nodeId, n]));
  const roleOf = (n) => n?.role?.value ?? 'no role';
  const childrenOf = (n) => (n.childIds ?? []).map((id) => byNodeId.get(id)).filter(Boolean);
  const letters = (text) => text.replace(/\s+/g, '');
  const isText = (n) => roleOf(n) === 'StaticText' && !n.ignored;
  const textsIn = (n) => (isText(n) ? n.name?.value ?? '' : childrenOf(n).map(textsIn).join(''));
  const isPlain = (n, isEmpty) => ['generic', 'none'].includes(roleOf(n)) && !inOneLine(n.name?.value)
    && detailsOf(n).every((d) => d === 'focusable=true' || (isEmpty && /^(live|atomic|relevant)=/.test(d)));
  /**
   * The lines of `n` and of what is under it, and whether they, or a text left
   * out as a repeat, say something. `holder` is the nearest node round it that
   * is not ignored, or null; `named` whether the name of one round it is told
   * by the texts under that one.
   */
  const visit = (n, holder, named) => {
    const role = roleOf(n);
    const names = !n.ignored && ['button', 'link', 'heading'].includes(role) && letters(textsIn(n)) === letters(n.name?.value ?? '');
    const under = childrenOf(n).map((child) => visit(child, n.ignored ? holder : n, named || names));
    const lines = under.flatMap((u) => u.lines);
    const says = under.some((u) => u.says) || (isText(n) && inOneLine(n.name?.value) !== '');
    const drop = n.ignored || isPlain(n, !says)
      || (role === 'RootWebArea' && !holder)
      || (detailsOf(n).length === 0 && ((role === 'InlineTextBox' && roleOf(holder) === 'StaticText') || (role === 'StaticText' && named)));
    if (drop) return { lines, says };
    const line = [role === 'StaticText' ? 'text' : role, inOneLine(n.name?.value), ...detailsOf(n)].filter(Boolean).join(' ');
    return { lines: [{ node: n, line }, ...lines.map((l) => ({ ...l, line: `  ${l.line}` }))], says: true };
  };
  const isLost = (n) => n.parentId && !byNodeId.get(n.parentId)?.childIds?.includes(n.nodeId);
  return [
    ...nodes.filter((n) => !n.parentId).map((n) => visit(n, null, false)),
    // Something was round these, and it is not known what: not the top.
    ...nodes.filter(isLost).map((n) => visit(n, {}, false)),
  ].flatMap(({ lines }) => lines);
}

/** What Chromium's accessibility tree holds on the screen, as linesOf gives it. */
async function screen(page) {
  const client = await page.context().newCDPSession(page);
  const { nodes } = await client.send('Accessibility.getFullAXTree');
  await client.detach();
  return linesOf(nodes).map(({ line }) => line);
}

/**
 * treeOf's lines as screen() gives them: each heading with its level, and each
 * empty field with what Chromium says of any text field, and its inner box.
 */
const asRead = (lines, title) => lines.flatMap((line) => {
  const [, spaces, role, name] = /^( *)(\S+) ?(.*)$/.exec(line);
  if (role === 'heading') return [`${line} level=${name === title ? 1 : 2}`];
  if (role !== 'textbox') return [line];
  return [`${line} invalid=false editable=plaintext settable=true multiline=false readonly=false required=false`, `${spaces}  generic editable=plaintext`];
});

// The title of an AppBar names its route on Linux, where CI runs, and not on
// a Mac (FL-304). So the tree is checked as both: each test sets what the
// browser reports before the page loads.
const PLATFORMS = {
  MacIntel: (lines) => lines,
  // The route's element: no role and no name, described by the page's title.
  'Linux x86_64': (lines, title) => [`generic description=${title}`, ...lines.map((l) => `  ${l}`)],
};
const report = (page, platform) => page.addInitScript((value) => {
  Object.defineProperty(Navigator.prototype, 'platform', { get: () => value });
}, platform);

/** How many of each landmark Playwright's role locators find, those with none left out. */
async function landmarks(page) {
  const found = {};
  for (const role of LANDMARKS) {
    const n = await page.getByRole(role).count();
    if (n) found[role] = n;
  }
  return found;
}

/**
 * What has DOM focus: "<role> <name>", with the element's tag where it has no
 * role attribute, or "body" when nothing in the page has it.
 */
const focused = (page) => page.evaluate(() => {
  const e = document.activeElement;
  if (!e || e === document.body) return 'body';
  return `${e.getAttribute('role') ?? e.tagName.toLowerCase()} ${(e.getAttribute('aria-label') ?? e.textContent).replace(/\s+/g, ' ').trim()}`.trim();
});

/** Presses `key` `n` times and gives what has focus 300 ms after each. */
async function press(page, key, n = 1) {
  const stops = [];
  for (let i = 0; i < n; i++) {
    await page.keyboard.press(key);
    await page.waitForTimeout(300);
    stops.push(await focused(page));
  }
  return stops;
}

test.describe('the page of each example, in reading order', () => {
  for (const [platform, on] of Object.entries(PLATFORMS)) {
    for (const slug of ALL) {
      test(`${slug}: each landmark, its name and what is in it (${platform})`, async ({ page }) => {
        await report(page, platform);
        await openPage(page, slug);
        // The defects of bad-no-landmarks, bad-main-round-all and
        // bad-same-name are in these lines (treeOf).
        await expect.poll(() => screen(page)).toEqual(on(asRead(treeOf(slug), TITLES[slug]), TITLES[slug]));
      });
    }
  }

  test('control: plain HTML, read by the same helpers, has all eight landmarks, and neither a form nor a section with no name is one', async ({ page }) => {
    await page.setContent(`<!doctype html><title>t</title><header>Fern Library</header><search>Find</search><nav>Events</nav>
      <main>Books<section aria-label="Hours">9 to 5</section><form aria-label="Ask us">Ask</form></main><aside>More</aside><footer>1921</footer>`);
    expect(await landmarks(page)).toEqual(Object.fromEntries(LANDMARKS.map((role) => [role, 1])));
    expect(await screen(page)).toEqual(['banner', '  text Fern Library', 'search', '  text Find', 'navigation', '  text Events', 'main', '  text Books',
      '  region Hours', '    text 9 to 5', '  form Ask us', '    text Ask', 'complementary', '  text More', 'contentinfo', '  text 1921']);
    await page.setContent('<!doctype html><title>t</title><section>9 to 5</section><form>Ask</form>');
    expect(await landmarks(page)).toEqual({});
    // Chromium's own tree still says "form" of it, so that is not enough to
    // call it a landmark.
    expect(await screen(page)).toEqual(['text 9 to 5', 'form', '  text Ask']);
  });
});

test.describe('the landmarks that role locators find', () => {
  for (const [slug, expected] of Object.entries({
    // The banner comes from the header flag on the container round the app bar
    // (FL-900).
    'good-page': { banner: 1, navigation: 1, main: 1, complementary: 1, contentinfo: 1 },
    'good-named-regions': { banner: 1, main: 1, region: 2 },
    'good-form': { banner: 1, main: 1, form: 1 },
    'bad-no-landmarks': {},
    // The same container is no banner in the main landmark.
    'bad-main-round-all': { navigation: 1, main: 1 },
    'bad-same-name': { banner: 1, main: 1, region: 2 },
    // The defect: a form with no name is no landmark (FL-901).
    'bad-form-no-name': { banner: 1, main: 1 },
  })) {
    test(`${slug}: ${Object.entries(expected).map(([role, n]) => `${n} ${role}`).join(', ') || 'none'}, and none is a Tab stop`, async ({ page }) => {
      await openPage(page, slug);
      expect(await landmarks(page)).toEqual(expected);
      for (const role of Object.keys(expected)) {
        for (const e of await page.getByRole(role).all()) expect(await e.getAttribute('tabindex'), role).toBeNull();
      }
    });
  }

  test('the banner is a header element round Back and the title; in the main landmark the same element is no banner; an app bar as it comes has none', async ({ page }) => {
    for (const [slug, headers, banners] of [['good-page', 1, 1], ['bad-main-round-all', 1, 0], ['bad-no-landmarks', 0, 0]]) {
      await openPage(page, slug);
      const header = page.locator('header');
      await expect(header, slug).toHaveCount(headers);
      await expect(page.getByRole('banner'), slug).toHaveCount(banners);
      if (headers === 0) continue;
      await expect(header.getByRole('button'), slug).toHaveText(['Back']);
      await expect(header.getByRole('heading'), slug).toHaveText(['Fern Library']);
    }
  });

  test('what a jump to the main landmark leaves behind: the title and the navigation, but for bad-main-round-all', async ({ page }) => {
    for (const [slug, inMain] of [['good-page', 0], ['bad-main-round-all', 1]]) {
      await openPage(page, slug);
      const main = page.getByRole('main');
      await expect(main.getByRole('heading', { name: 'New books' }), slug).toHaveCount(1);
      await expect(main.getByRole('heading', { name: 'Fern Library', exact: true }), slug).toHaveCount(inMain);
      await expect(main.getByRole('navigation'), slug).toHaveCount(inMain);
      await expect(main.getByRole('button', { name: 'Back' }), slug).toHaveCount(inMain);
    }
  });

  test('the names: each region and the form have their heading\'s words; both regions of bad-same-name are "Details"', async ({ page }) => {
    const names = async (role) => Promise.all((await page.getByRole(role).all()).map(async (e) => [
      await e.getAttribute('aria-label'), (await e.getByRole('heading').first().textContent()).trim()]));
    await openPage(page, 'good-named-regions');
    expect(await names('region')).toEqual([['Opening hours', 'Opening hours'], ['Getting here', 'Getting here']]);
    await openPage(page, 'bad-same-name');
    expect(await names('region')).toEqual([['Details', 'Opening hours'], ['Details', 'Getting here']]);
    await openPage(page, 'good-form');
    expect(await names('form')).toEqual([['Suggest a book', 'Suggest a book']]);
    await openPage(page, 'bad-form-no-name');
    // The form element is there, with everything the good one holds.
    const form = page.locator('form', { has: page.getByRole('button', { name: 'Send' }) });
    await expect(form).toHaveCount(1);
    expect(await form.getAttribute('aria-label')).toBeNull();
  });
});

test.describe('the pages work', () => {
  for (const slug of ['good-page', 'bad-no-landmarks', 'bad-main-round-all']) {
    test(`${slug}: the navigation opens a page with one main landmark, and Back returns`, async ({ page }) => {
      await openPage(page, slug);
      for (const name of ['Events', 'Contact']) {
        await byId(page, `s07-${slug}-${name.toLowerCase()}`).click();
        await onPage(page, name, `The page ${name}.`);
        expect(await landmarks(page)).toEqual({ banner: 1, main: 1 });
        await back(page);
        await onPage(page, 'Fern Library', TEXTS['Fern Library']);
      }
    });
  }

  for (const slug of ALL.filter((s) => TITLES[s] !== 'Visit us')) {
    test(`${slug}: Tab and Shift+Tab stop on each control, in order, and Enter and Space press the last`, async ({ page }) => {
      await openPage(page, slug);
      const form = TITLES[slug] === 'Suggestions';
      const stops = ['button Back', ...(form ? ['input Title', 'input Author', 'button Send'] : ['button Events', 'button Contact', 'button Reserve a book'])];
      // After the last stop focus leaves the page, for the browser's own controls.
      expect(await press(page, 'Tab', stops.length + 1)).toEqual([...stops, 'body']);
      expect(await press(page, 'Shift+Tab', 1)).toEqual(stops.slice(-1));
      for (const [i, key] of ['Enter', 'Space'].entries()) {
        await page.keyboard.press(key);
        await expect(page.getByText(`${form ? 'Sent' : 'Reserved'}: ${i + 1}`, { exact: true })).toBeVisible();
      }
      expect(await press(page, 'Shift+Tab', stops.length)).toEqual([...stops.slice(0, -1).reverse(), 'body']);
    });
  }
});

test.describe('the document title', () => {
  /** The name of the document in Chromium's tree. */
  async function rootName(page) {
    const client = await page.context().newCDPSession(page);
    const { nodes } = await client.send('Accessibility.getFullAXTree');
    await client.detach();
    return nodes.find((n) => !n.parentId).name.value;
  }

  for (const slug of ALL) {
    test(`${slug}: each page gives the document its title (S06), which stays after Back (FL-300)`, async ({ page }) => {
      await open(page, slug);
      // The control: the example's screen has another.
      await expect(page).toHaveTitle(/Flutter A11Y Techniques$/);
      await byId(page, `s07-${slug}-open`).click();
      await onPage(page, TITLES[slug], TEXTS[TITLES[slug]]);
      await expect(page).toHaveTitle(TITLES[slug]);
      expect(await rootName(page)).toBe(TITLES[slug]);
      // Written to fail when Flutter gives the page that is shown its title
      // back: after Back the closed page's stays (FL-300).
      if (TITLES[slug] === 'Fern Library') {
        for (const name of ['Events', 'Contact']) {
          await byId(page, `s07-${slug}-${name.toLowerCase()}`).click();
          await onPage(page, name, `The page ${name}.`);
          await expect(page).toHaveTitle(name);
          expect(await rootName(page)).toBe(name);
          await back(page);
          await onPage(page, 'Fern Library', TEXTS['Fern Library']);
          await expect(page).toHaveTitle(name);
        }
      }
      const last = await page.title();
      await back(page);
      await expect(byId(page, `s07-${slug}-open`)).toBeVisible();
      await page.waitForTimeout(500);
      await expect(page).toHaveTitle(last);
    });
  }
});

// A browser sends an HTML form when Enter is pressed in its only text field,
// with no submit button needed; with two fields and no such button it does
// not. So S07's forms, which have two, show nothing, and the form read here is
// the one-field Flutter Form of an F06 example.
test('Enter in the only field of a Flutter Form loads nothing; in the same form in plain HTML it loads the page again, and with two fields it does not (FL-901)', async ({ page }) => {
  /** Enter in the first field of the page's form: whether the document is still the same one. */
  async function staysAfterEnter() {
    await page.evaluate(() => { window.sameDocument = true; });
    const field = page.locator('form input').first();
    await field.click();
    await page.waitForTimeout(500);
    await page.keyboard.type('a@b.c', { delay: 40 });
    await expect(field).toHaveValue('a@b.c');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1000);
    return page.evaluate(() => window.sameDocument === true);
  }
  /** The fields and the buttons of the page's one form that could send it. */
  const parts = async () => {
    await expect(page.locator('form')).toHaveCount(1);
    return page.locator('form').evaluate((f) => ({ fields: f.querySelectorAll('input').length, submit: f.querySelectorAll('button, [type=submit], [type=image]').length }));
  };
  const plain = (fields) => page.setContent(`<!doctype html><title>t</title><form>${'<input aria-label="Email">'.repeat(fields)}</form>`);

  await technique('F06', { countLabel: 'Forms sent', settle: 900 }).open(page, 'bad-vague-message');
  expect(await parts()).toEqual({ fields: 1, submit: 0 });
  expect(await staysAfterEnter()).toBe(true);
  await plain(1);
  expect(await parts()).toEqual({ fields: 1, submit: 0 });
  expect(await staysAfterEnter()).toBe(false);
  await page.goto('about:blank');
  await plain(2);
  expect(await parts()).toEqual({ fields: 2, submit: 0 });
  expect(await staysAfterEnter()).toBe(true);
});

test('in a window 280 pixels wide each page reads the same', async ({ page }) => {
  await report(page, 'MacIntel');
  for (const slug of ALL) {
    await page.setViewportSize({ width: 280, height: 900 });
    await openPage(page, slug);
    expect(await screen(page), slug).toEqual(asRead(treeOf(slug), TITLES[slug]));
  }
});

test.describe('for the VoiceOver walk, which has not been recorded', () => {
  test('it starts on Back, also while the tooltip of Back is open', async ({ page }) => {
    for (const slug of ALL) {
      await open(page, slug);
      await openForWalk(page, slug, (send) => send);
      await onPage(page, TITLES[slug], TEXTS[TITLES[slug]]);
      const { x, y, width, height } = await page.getByRole('button', { name: 'Back', exact: true }).boundingBox();
      await page.mouse.move(x + width / 2, y + height / 2);
      await expect(page.getByRole('button', { name: 'Back', exact: true }), slug).toHaveCount(0);
      await focusBack(page, (send) => send);
      await expect(page.getByRole('button', { name: 'Back', exact: true }), slug).toBeFocused();
    }
  });

  test('its reading of the page is what its judge expects', async ({ page }) => {
    for (const slug of ALL) {
      await openPage(page, slug);
      for (const row of rowsOf(slug)) expect({ page: await observeOf(page).page() }, `${slug} ${row}`).toEqual(stateOf(slug, row));
    }
    await openPage(page, 'good-page');
    await byId(page, 's07-good-page-events').click();
    await onPage(page, 'Events', 'The page Events.');
    // The reading tells another page apart.
    expect(await observeOf(page).page()).toBe('(none)');
  });
});

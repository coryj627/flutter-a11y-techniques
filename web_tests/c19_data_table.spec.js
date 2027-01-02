// L3 for C19 Data table on web: each example's screen as Chromium's
// accessibility tree holds it, what the table's elements do not say (a row
// heading, the sort, a name of their own), and what the mouse, a click with
// no pointer events and the keyboard do to the headings and the checkboxes.
// Spec: docs/specs/C19-data-table.md. Runs against the release build in
// build/web.
import { test, expect } from '@playwright/test';
import { byId, exampleHeading, technique } from './support/techniques.js';
import { ALL, fruitsOf, observeOf, tableOf, treeOf } from './vo/c19_vo_walks.js';

const { open } = technique('C19', { ready: exampleHeading, settle: 600 });

const inOneLine = (text) => (text ?? '').replace(/\s+/g, ' ').trim();

/**
 * Chromium's accessibility tree as lines, "<role> <name>", two spaces deeper
 * than what it is in, and "checked=<value>" where a node has that state.
 * "text" is a StaticText. Left out, with what is in them still shown: nodes
 * Chromium ignores, the document, plain elements with no name, inline text
 * boxes, and a text that only says the name of the button, heading or cell it
 * is in once more.
 */
async function screen(page) {
  const client = await page.context().newCDPSession(page);
  const { nodes } = await client.send('Accessibility.getFullAXTree');
  await client.detach();
  const byNodeId = new Map(nodes.map((n) => [n.nodeId, n]));
  const out = [];
  const visit = (n, depth, named) => {
    const role = n.role?.value ?? 'no role';
    const name = inOneLine(n.name?.value);
    const silent = n.ignored || role === 'RootWebArea' || role === 'InlineTextBox'
      || (['generic', 'none'].includes(role) && name === '')
      || (role === 'StaticText' && name === named);
    if (!silent) {
      const checked = n.properties?.find((p) => p.name === 'checked')?.value.value;
      out.push(`${'  '.repeat(depth)}${role === 'StaticText' ? 'text' : role} ${name}`.trimEnd() + (checked === undefined ? '' : ` checked=${checked}`));
    }
    const holds = ['button', 'heading', 'cell'].includes(role) && !n.ignored ? name : named;
    for (const id of n.childIds ?? []) if (byNodeId.has(id)) visit(byNodeId.get(id), depth + (silent ? 0 : 1), holds);
  };
  visit(nodes.find((n) => !n.parentId), 0, null);
  return out;
}

/** What the table and everything in it has of `attributes`, as "<role>: <attribute>=<value>". */
const attributesIn = (page, attributes) => page.getByRole('table').evaluateAll((tables, names) => tables
  .flatMap((table) => [table, ...table.querySelectorAll('*')])
  .flatMap((e) => names.filter((a) => e.hasAttribute(a)).map((a) => `${e.getAttribute('role') ?? e.localName}: ${a}=${e.getAttribute(a)}`)), attributes);

const rows = (page) => observeOf(page).rows();
const heading = (page, name) => page.getByRole('columnheader', { name });

/**
 * What has DOM focus, as "<role> <name>"; "page" when it is the document's
 * body, "view" when it is Flutter's view, and the element's own name in
 * brackets when it is anything else with no role.
 */
const focused = (page) => page.evaluate(() => {
  let e = document.activeElement;
  while (e?.shadowRoot?.activeElement) e = e.shadowRoot.activeElement;
  if (!e || e === document.body) return 'page';
  if (e.localName === 'flutter-view') return 'view';
  const role = e.getAttribute('role') ?? (e.localName === 'input' ? e.type : null);
  if (!role) return `<${e.localName}>`;
  return `${role} ${(e.getAttribute('aria-label') ?? e.textContent).replace(/\s+/g, ' ').trim()}`.trim();
});

/**
 * Every Tab stop from the start of the page until Back has focus again, and
 * what has focus between the last control and Back. Ends after 20 presses.
 */
async function wholeRound(page) {
  const stops = [];
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(200);
    stops.push(await focused(page));
    if (i > 0 && stops.at(-1) === BACK) break;
  }
  return stops;
}

const BACK = 'button Back';
/** A whole round whose stops in the table are `inTable`. After the last control focus leaves the page's content. */
const roundOf = (inTable) => [BACK, ...inTable, 'page', 'view', BACK];

// The title of an AppBar names its route on Linux, where CI runs, and not on
// a Mac (FL-304): the walk's tree is the Mac's, so the browser says it is one.
const asMac = (page) => page.addInitScript(() => {
  Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' });
});

test.describe('the screen in reading order', () => {
  for (const slug of ALL) {
    test(`${slug}: the named group, the table, its rows, and each heading and cell with its words`, async ({ page }) => {
      await asMac(page);
      await open(page, slug);
      await expect.poll(() => screen(page)).toEqual(treeOf(slug));
    });
  }

  test('control: a table in HTML, read by the same helper, has a row heading, a name and a sort', async ({ page }) => {
    await page.setContent(`<!doctype html><title>t</title><table><caption>Fruit prices</caption>
      <tr><th scope="col" aria-sort="ascending"><button>Fruit</button></th><th scope="col">Price</th></tr>
      <tr><th scope="row">Apples</th><td>$2.00</td></tr></table>`);
    expect(await screen(page)).toEqual(expect.arrayContaining(['table Fruit prices', '    rowheader Apples', '    columnheader Fruit', '      button Fruit']));
    expect(await attributesIn(page, ['aria-sort'])).toEqual(['th: aria-sort=ascending']);
    await expect(page.getByRole('table')).toHaveAccessibleName('Fruit prices');
    await expect(page.getByRole('rowheader')).toHaveCount(1);
  });
});

test.describe('what Flutter does not say on the web', () => {
  // Written to fail when Flutter gives a row heading, a sort or a name.
  for (const slug of ALL) {
    test(`${slug}: no row heading (FL-930), no sort (FL-931), no name on the table (FL-933)`, async ({ page }) => {
      await open(page, slug);
      await expect(page.getByRole('table')).toHaveCount(1);
      await expect(page.getByRole('rowheader')).toHaveCount(0);
      expect(await attributesIn(page, ['aria-sort', 'aria-labelledby', 'aria-describedby', 'aria-rowcount', 'aria-colcount', 'scope'])).toEqual([]);
      await expect(page.getByRole('table')).toHaveAccessibleName('');
    });
  }
});

test.describe('a table with nothing to press', () => {
  for (const slug of ALL.filter((s) => !s.includes('sort') && !s.includes('checkboxes'))) {
    test(`${slug}: nothing in it is a Tab stop`, async ({ page }) => {
      await open(page, slug);
      expect(await wholeRound(page)).toEqual(roundOf([]));
    });
  }
});

test.describe('a heading that sorts', () => {
  const PRESSES = {
    'a mouse click': (page, target) => target.click(),
    'a click with no pointer events': (page, target) => target.evaluate((e) => e.click()),
    Enter: async (page, target) => { await target.focus(); await page.keyboard.press('Enter'); },
    Space: async (page, target) => { await target.focus(); await page.keyboard.press('Space'); },
  };
  // By the number: as text, $10.00 would come before $2.00.
  const BY_PRICE = 'Pears, Apples, Plums';

  for (const slug of ALL.filter((s) => s.includes('sort'))) {
    const isButton = slug !== 'bad-sort-not-a-button';
    const words = slug === 'bad-sort-arrow-only' ? '' : ' sorted ascending';

    test(`${slug}: Tab stops on the two headings and on nothing else in the table`, async ({ page }) => {
      await open(page, slug);
      const role = isButton ? 'button' : 'columnheader';
      expect(await wholeRound(page)).toEqual(roundOf([`${role} Fruit${words}`, `${role} Price`]));
    });

    for (const [how, press] of Object.entries(PRESSES)) {
      // A screen reader can send the click with no pointer events: on a
      // heading that is no button the engine does not listen for it (FL-932).
      const works = isButton || how !== 'a click with no pointer events';
      test(`${slug}: ${how} on Price ${works ? 'sorts by it, and its words follow' : 'does nothing'}`, async ({ page }) => {
        await open(page, slug);
        expect(await rows(page)).toBe(fruitsOf(slug).join(', '));
        await press(page, isButton ? page.getByRole('button', { name: 'Price' }) : heading(page, 'Price'));
        await page.waitForTimeout(700);
        expect(await rows(page)).toBe(works ? BY_PRICE : fruitsOf(slug).join(', '));
        await expect(heading(page, 'Price')).toHaveAccessibleName(works && words ? /^Price\s+sorted ascending$/ : 'Price');
        await expect(heading(page, 'Fruit')).toHaveAccessibleName(works || !words ? 'Fruit' : /^Fruit\s+sorted ascending$/);
      });
    }
  }

  test('good-sort-buttons: a second press turns the order round, says so, and leaves focus on the heading', async ({ page }) => {
    await open(page, 'good-sort-buttons');
    await byId(page, 'c19-good-sort-buttons-price').focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
    await page.keyboard.press('Enter');
    await expect.poll(() => rows(page)).toBe('Plums, Apples, Pears');
    expect(await focused(page)).toBe('button Price sorted descending');
  });
});

test.describe('the checkboxes', () => {
  for (const slug of ALL.filter((s) => s.includes('checkboxes'))) {
    const names = tableOf(slug).slice(1).map((row) => row[2].name);

    test(`${slug}: ${names[0] ? 'each is named by its row' : 'none has a name'}, and Tab stops on them and on nothing else in the table`, async ({ page }) => {
      await open(page, slug);
      const boxes = page.getByRole('table').getByRole('checkbox');
      await expect(boxes).toHaveCount(3);
      for (const [i, name] of names.entries()) await expect(boxes.nth(i)).toHaveAccessibleName(name);
      expect(await wholeRound(page)).toEqual(roundOf(names.map((name) => `checkbox ${name}`.trim())));
    });

    test(`${slug}: a click, a click with no pointer events and Space each change the one pressed`, async ({ page }) => {
      await open(page, slug);
      const box = (fruit) => byId(page, `c19-${slug}-${fruit}`);
      const states = async () => Promise.all(['apples', 'plums', 'pears'].map((f) => box(f).getAttribute('aria-checked')));
      await box('apples').click();
      await expect.poll(states).toEqual(['true', 'false', 'false']);
      await box('plums').evaluate((e) => e.click());
      await expect.poll(states).toEqual(['true', 'true', 'false']);
      await box('pears').focus();
      await page.keyboard.press('Space');
      await expect.poll(states).toEqual(['true', 'true', 'true']);
    });
  }
});

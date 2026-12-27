// L3 for I15 Navigation structure on web: the order, roles, names and states
// of everything on each of the app's three screens, the landmark and
// the headings a screen reader can jump to, and the keys. Spec:
// docs/specs/I15-navigation-structure.md. Runs against the release build in
// build/web.
import { test, expect } from '@playwright/test';
import { byId, exampleHeading, technique } from './support/techniques.js';
import { focusBack, focusOrders, observeOf, stateOf } from './vo/i15_vo_walks.js';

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
  // While the mouse is on a tab its tooltip, the name once more, is in it.
  await page.mouse.move(500, 600);
  // The tab's state and the bar's own animation (500 ms).
  await page.waitForTimeout(700);
}

// From here to screen(): copied from web_tests/i16_breadcrumb.spec.js, whose
// made-up trees test each rule; here a tab's and a tab list's own properties,
// and where a description comes from, are left out as well.

const inOneLine = (text) => (text ?? '').replace(/\s+/g, ' ').trim();

/**
 * What the node `n` of Chromium's tree says besides its role and name:
 * description, value, and every property but those known to add nothing here.
 * Those are where the focus is (`focused`, which the keyboard tests read), a
 * link's address, that a button, a link or a tab can take focus, level 1,
 * which the page's title and the items of a list that is in no other list
 * have, where a description that is shown comes from, and what Chromium says
 * of every tab list, that it is horizontal and takes one tab.
 */
function detailsOf(n) {
  const silent = ({ name, value }) => name === 'focused' || name === 'url'
    || (name === 'level' && value.value === 1)
    || (name === 'focusable' && ['button', 'link', 'tab'].includes(n.role?.value))
    || (name === 'describedby' && Boolean(n.description?.value))
    || (n.role?.value === 'tablist' && ((name === 'multiselectable' && value.value === false) || (name === 'orientation' && value.value === 'horizontal')));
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
 *   document's title, the example's and not the shop page's;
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
 * child that is listed and has no node; the shop's pages had none.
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

/**
 * What Chromium's accessibility tree holds on the screen: linesOf, and after
 * a line "current=<value>" where the element, or one round it, has
 * aria-current, which Chromium's tree does not show.
 */
async function screen(page) {
  const client = await page.context().newCDPSession(page);
  const { nodes } = await client.send('Accessibility.getFullAXTree');
  const out = [];
  for (const { node, line } of linesOf(nodes)) {
    const { object } = await client.send('DOM.resolveNode', { backendNodeId: node.backendDOMNodeId });
    const { result } = await client.send('Runtime.callFunctionOn', {
      objectId: object.objectId,
      functionDeclaration: 'function () { const e = this.nodeType === 1 ? this : this.parentElement; return e.closest("[aria-current]")?.getAttribute("aria-current") ?? null; }',
      returnByValue: true,
    });
    out.push(line + (result.value ? ` current=${result.value}` : ''));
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

const inside = (lines) => lines.map((line) => `  ${line}`);
/** The page: the scroll view round it is a group with no name (Flutter's web engine gives each one that role). */
const group = (i, ...first) => ['group', ...inside([...first, `text ${TEXTS[i]}`, `button ${ACTIONS[i]}`, 'text Activations: 0'])];
const tabs = (order, current) => ['tablist', ...inside(order.map((i) => `tab ${NAMES[i]} selected=${i === current}`))];
const front = (current) => [current, ...[0, 1, 2].filter((i) => i !== current)];
const navigation = (lines) => ['navigation', ...inside(lines)];
/** The route's element: no role, described by the screen's title where a node names the route (FL-304). */
const route = (i, lines) => [`generic description=${NAMES[i]}`, ...inside(lines)];

// slug -> what is on the screen of the destination `i`, in order, each line
// two spaces deeper than what it is in.
const EXPECTED = {
  'good-navigation-bar': (i) => ['button Back', `heading ${NAMES[i]}`, ...group(i), ...navigation(tabs([0, 1, 2], i))],
  // The defect: the current one moves to the front.
  'bad-order-changes': (i) => ['button Back', `heading ${NAMES[i]}`, ...group(i), ...navigation(tabs(front(i), i))],
  // The defect: nothing says which one is current.
  'bad-no-current': (i) => ['button Back', `heading ${NAMES[i]}`, ...group(i), ...navigation(NAMES.map((n) => `button ${n}`))],
  // The defect: no landmark, no heading, and the destinations first. The
  // title is no AppBar's here, and names the route itself.
  'bad-no-bypass': (i) => route(i, ['button Back', ...tabs([0, 1, 2], i), ...group(i, `text ${NAMES[i]}`)]),
};

// An AppBar's title names its route on Linux, where CI runs, and not on a Mac
// (FL-304): each case sets what the browser reports before the page loads.
const PLATFORMS = { MacIntel: (slug, i) => EXPECTED[slug](i), 'Linux x86_64': (slug, i) => (slug === 'bad-no-bypass' ? EXPECTED[slug](i) : route(i, EXPECTED[slug](i))) };
const report = (page, platform) => page.addInitScript((value) => {
  Object.defineProperty(Navigator.prototype, 'platform', { get: () => value });
}, platform);

test.describe('each screen of the app, in reading order', () => {
  for (const [platform, expected] of Object.entries(PLATFORMS)) {
    for (const slug of SLUGS) {
      test(`${slug}: landmark, heading, destinations and states, and nothing else (${platform})`, async ({ page }) => {
        await report(page, platform);
        await openApp(page, slug);
        for (const i of [0, 1, 2]) {
          if (i > 0) await choose(page, slug, i);
          await expect.poll(() => screen(page), { message: NAMES[i] }).toEqual(expected(slug, i));
          // The document's title follows the destination.
          await expect(page).toHaveTitle(NAMES[i]);
        }
      });
    }
  }

  test('control: a plain HTML nav of links, with aria-current="page", read by the same helper', async ({ page }) => {
    await page.setContent(`<!doctype html><title>Orders</title>
      <nav><ul style="list-style: none"><li><a href="#h">Home</a></li><li><a href="#o" aria-current="page">Orders</a></li></ul></nav>
      <main><h1>Orders</h1><p>Three orders.</p></main>`);
    expect(await screen(page)).toEqual([
      'navigation', '  list', '    listitem', '      link Home', '    listitem', '      link Orders current=page',
      'main', '  heading Orders', '  paragraph', '    text Three orders.',
    ]);
  });

  // Each put round the bar of the good example, in the page itself: a role
  // that nobody listed, one with no name, and a plain element that says
  // something. The last is the control: a plain element that says nothing.
  test('control: whatever is put round the bar is a line, unless it says nothing', async ({ page }) => {
    // As on a Mac, wherever this runs: on Linux the route is named too, and
    // that is a line round all of these (PLATFORMS above).
    await report(page, 'MacIntel');
    await openApp(page, 'good-navigation-bar');
    const lines = EXPECTED['good-navigation-bar'](0);
    const at = lines.indexOf('navigation');
    await expect.poll(() => screen(page)).toEqual(lines);
    for (const [attributes, line] of [
      [{ role: 'dialog', 'aria-label': 'Where to' }, 'dialog Where to modal=false'],
      [{ role: 'group' }, 'group'],
      [{ role: 'toolbar' }, 'toolbar orientation=horizontal'],
      [{ role: 'list' }, 'list'],
      [{ 'aria-description': 'Where to' }, 'generic description=Where to'],
      [{}, null],
    ]) {
      await page.getByRole('navigation').evaluate((nav, set) => {
        const round = document.createElement('div');
        round.id = 'round';
        for (const [name, value] of Object.entries(set)) round.setAttribute(name, value);
        nav.before(round);
        round.append(nav);
      }, attributes);
      await expect.poll(() => screen(page), { message: line ?? 'nothing' })
        .toEqual(line === null ? lines : [...lines.slice(0, at), line, ...inside(lines.slice(at))]);
      await page.evaluate(() => { const round = document.getElementById('round'); round.replaceWith(...round.childNodes); });
    }
    await expect.poll(() => screen(page)).toEqual(lines);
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

test('the VoiceOver walk finds Back and Orders, and reads the page, also while their tooltips are open', async ({ page }) => {
  // I16's first recording lost three attempts to Back's tooltip (focusBack).
  /** The pointer comes to `control` and stays until its tooltip is open, if it has one. */
  const hover = async (control, tooltip) => {
    const { x, y, width, height } = await control.boundingBox();
    const element = await control.elementHandle();
    await page.mouse.move(x + width / 2, y + height / 2);
    // Flutter ties an open tooltip to its control with aria-owns.
    if (tooltip) await expect.poll(() => element.getAttribute('aria-owns')).not.toBeNull();
    else await page.waitForTimeout(1500);
    return element;
  };
  for (const slug of SLUGS) {
    await openApp(page, slug);
    const back = page.getByRole('button', { name: 'Back', exact: true });
    const orders = destination(page, slug, 'Orders');
    await byId(page, `i15-${slug}-action`).focus();
    await hover(back, true);
    // What I16's first recording waited for is not there.
    await expect(back, slug).toHaveCount(0);
    await focusBack(page);
    await expect(back, slug).toBeFocused();
    // A tab keeps its name; the buttons of bad-no-current have no tooltip.
    const element = await hover(orders, BARS.includes(slug));
    if (!BARS.includes(slug)) expect(await element.getAttribute('aria-owns'), slug).toBeNull();
    await focusOrders(page);
    await expect(orders, slug).toBeFocused();
    for (const name of ['page', 'title', 'focus']) expect(await observeOf(page)[name](), `${slug} ${name}`).toBe(stateOf(slug, 'focused')[name]);
  }
});

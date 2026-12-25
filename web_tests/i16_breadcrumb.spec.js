// L3 for I16 Breadcrumb on web: the trail as Chromium's accessibility tree
// holds it on each page of the shop, the landmark and its name, what each
// crumb opens and where Back goes after it, and the keys. Spec:
// docs/specs/I16-breadcrumb.md. Runs against the release build in build/web.
import { test, expect } from '@playwright/test';
import { byId, exampleHeading, technique } from './support/techniques.js';
import { TEXTS, focusBack, observeOf, openShop as openForWalk, rowsOf, stateOf, treeOf } from './vo/i16_vo_walks.js';

const { open } = technique('I16', { ready: exampleHeading, settle: 600 });

const GOOD = ['good-material', 'good-cupertino'];
const SLUGS = [...GOOD, 'bad-current-looks-only', 'bad-no-landmark'];

/**
 * Waits until the shop shows the page `name`, and none of the other two. It
 * looks at the three lines of text and the page's title only: whatever else
 * the page holds is screen()'s to find.
 */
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

const inOneLine = (text) => (text ?? '').replace(/\s+/g, ' ').trim();

/**
 * What the node `n` of Chromium's tree says besides its role and name:
 * description, value, and every property but those known to add nothing here.
 * Those are where the focus is (`focused`, which the keyboard tests read), a
 * link's address, that a button or a link can take focus, the id of the
 * element that a description which is shown comes from, and level 1, which the
 * page's title and the items of a list that is in no other list have.
 */
function detailsOf(n) {
  const silent = ({ name, value }) => name === 'focused' || name === 'url'
    || (name === 'describedby' && Boolean(n.description?.value))
    || (name === 'level' && value.value === 1)
    || (name === 'focusable' && ['button', 'link'].includes(n.role?.value));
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
 * aria-current, which Chromium's tree does not show. The tree is that of the
 * page's own frame; a frame in it would be one line. What is only drawn (the
 * separators) is in no tree and not here.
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

/**
 * What has DOM focus: "<role> <name>", with the element's tag where it has no
 * role attribute, or "body" when nothing in the page has it. States are not
 * read: screen() shows them.
 */
const focused = (page) => page.evaluate(() => {
  let e = document.activeElement;
  while (e?.shadowRoot?.activeElement) e = e.shadowRoot.activeElement;
  if (!e || e === document.body) return 'body';
  const name = (e.getAttribute('aria-label') ?? e.textContent).replace(/\s+/g, ' ').trim();
  return `${e.getAttribute('role') ?? e.tagName.toLowerCase()} ${name}`.trim();
});

/**
 * Presses `key` `n` times and gives what has focus 300 ms after each. Focus
 * that comes and goes again within that time is not seen.
 */
async function press(page, key, n = 1) {
  const stops = [];
  for (let i = 0; i < n; i++) {
    await page.keyboard.press(key);
    await page.waitForTimeout(300);
    stops.push(await focused(page));
  }
  return stops;
}

/** Every attribute of `e` but its id, its style and the test identifier, sorted. Runs in the page. */
const attributesOf = (e) => e.getAttributeNames().filter((a) => !['id', 'style', 'flt-semantics-identifier'].includes(a)).sort().map((a) => `${a}=${e.getAttribute(a)}`);

/** `lines` ("<role> <name>", two spaces a level) as CDP would give them, under a root, plain elements and with inline text boxes. */
function madeUp(lines) {
  const nodes = [];
  const add = (parent, role, name = '', more = {}) => {
    const n = { nodeId: String(nodes.length + 1), ignored: false, role: { value: role }, name: { value: name }, childIds: [], ...more };
    if (parent) { n.parentId = parent.nodeId; parent.childIds.push(n.nodeId); }
    nodes.push(n);
    return n;
  };
  const top = add(add(add(null, 'RootWebArea', 'A title'), 'none', '', { ignored: true }), 'generic');
  const open = [];
  for (const line of lines) {
    const [, spaces, role, name = ''] = /^( *)(\S+) ?(.*)$/.exec(line);
    const depth = spaces.length / 2;
    const parent = depth ? open[depth - 1] : top;
    let n;
    if (role === 'text') {
      n = add(add(parent, 'generic'), 'StaticText', name);
      add(n, 'InlineTextBox', name);
    } else {
      n = add(parent, role, name);
      if (['button', 'heading'].includes(role)) add(add(n, 'StaticText', name), 'InlineTextBox', name);
    }
    open[depth] = n;
  }
  /** Puts a node round `inner`. */
  const wrap = (inner, role, name = '', more = {}) => {
    const outer = add(null, role, name, { ...more, parentId: inner.parentId, childIds: [inner.nodeId] });
    const parent = nodes.find((n) => n.nodeId === inner.parentId);
    parent.childIds[parent.childIds.indexOf(inner.nodeId)] = outer.nodeId;
    inner.parentId = outer.nodeId;
    return outer;
  };
  return { nodes, add, wrap, find: (role, name = '') => nodes.find((n) => n.role.value === role && n.name.value === name) };
}

test.describe('what screen() leaves out of a tree, on made-up ones (no browser)', () => {
  const tree = treeOf('good-material', 'Watering cans');
  const linesFrom = (nodes) => linesOf(nodes).map(({ line }) => line);
  const property = (name, value) => ({ properties: [{ name, value: { value } }] });

  test('control: the root, ignored nodes, plain elements and inline boxes add no line', () => {
    const made = madeUp(tree);
    const nav = made.find('navigation', 'Breadcrumb');
    made.wrap(nav, 'generic');
    made.wrap(nav, 'none');
    made.wrap(nav, 'dialog', 'Hidden', { ignored: true });
    made.wrap(nav, 'generic', '', property('focusable', true));
    made.add(made.nodes[2], 'generic', '', property('live', 'polite'));
    expect(linesFrom(made.nodes)).toEqual(tree);
  });

  // Each round the trail, and round the whole page.
  for (const [role, name, more, line] of [
    ['dialog', 'Where you are', {}, 'dialog Where you are'],
    ['dialog', '', {}, 'dialog'],
    ['alertdialog', 'Where you are', {}, 'alertdialog Where you are'],
    ['generic', 'Where you are', {}, 'generic Where you are'],
    ['none', 'Where you are', {}, 'none Where you are'],
    ['generic', '', { description: { value: 'Where you are' } }, 'generic description=Where you are'],
    ['generic', '', { description: { value: 'Where you are' }, ...property('describedby', 'a') }, 'generic description=Where you are'],
    ['generic', '', property('describedby', 'a'), 'generic describedby=a'],
    ['generic', '', property('live', 'polite'), 'generic live=polite'],
    ['generic', '', property('roledescription', 'trail'), 'generic roledescription=trail'],
    ['zebra', '', {}, 'zebra'],
    ['group', '', {}, 'group'],
    ['RootWebArea', 'Where you are', {}, 'RootWebArea Where you are'],
  ]) {
    test(`shown: ${line}${more.description && more.properties ? ', without the id it comes from' : ''}`, () => {
      const deeper = (lines) => lines.map((l) => `  ${l}`);
      const at = tree.findIndex((l) => l.trim() === 'navigation Breadcrumb');
      const trail = madeUp(tree);
      trail.wrap(trail.find('navigation', 'Breadcrumb'), role, name, more);
      expect(linesFrom(trail.nodes)).toEqual([...tree.slice(0, at), `  ${line}`, ...deeper(tree.slice(at, -1)), tree.at(-1)]);
      const whole = madeUp(tree);
      whole.wrap(whole.nodes[2], role, name, more);
      expect(linesFrom(whole.nodes)).toEqual([line, ...deeper(tree)]);
    });
  }

  test('shown: a node that has no role, a state, a text the name does not hold, and a node out of reach', () => {
    const made = madeUp(['navigation Breadcrumb', '  button Home', '  button Garden', 'text Three']);
    made.wrap(made.find('navigation', 'Breadcrumb'), 'x', '', { role: undefined });
    Object.assign(made.find('navigation', 'Breadcrumb'), property('focusable', true));
    Object.assign(made.find('button', 'Home'), property('disabled', true));
    made.add(made.find('button', 'Garden'), 'StaticText', 'new');
    made.add(null, 'dialog', 'Lost', { parentId: 'gone' });
    expect(linesFrom(made.nodes)).toEqual(['no role', '  navigation Breadcrumb focusable=true', '    button Home disabled=true',
      '    button Garden', '      text Garden', '      text new', 'text Three', 'dialog Lost']);
  });

  // Pairs: the same tree with an ignored node that hides nothing, or that has
  // something in it (Codex, round 7).
  const ignored = { ignored: true };
  /** Lines of a tree that is one text and, before it, what `build` adds. */
  const withAdded = (build) => {
    const made = madeUp(['text Three']);
    build(made, made.nodes[2]);
    return linesFrom(made.nodes).filter((l) => l !== 'text Three');
  };
  for (const [what, build, lines] of [
    ['nothing', () => {}, []],
    ['an ignored node', ({ add }, live) => add(live, 'none', '', ignored), []],
    ['an ignored node in an ignored one', ({ add }, live) => add(add(live, 'none', '', ignored), 'none', '', ignored), []],
    ['an ignored text', ({ add }, live) => add(live, 'StaticText', 'new', ignored), []],
    ['a plain element', ({ add }, live) => add(live, 'generic'), []],
    ['another empty live region', ({ add }, live) => add(live, 'generic', '', property('live', 'polite')), []],
    ['a text', ({ add }, live) => add(live, 'StaticText', 'new'), ['generic live=polite', '  text new']],
    ['a text in an ignored node', ({ add }, live) => add(add(live, 'none', '', ignored), 'StaticText', 'new'), ['generic live=polite', '  text new']],
    ['a button in an ignored node', ({ add }, live) => add(add(add(live, 'none', '', ignored), 'button', 'Undo'), 'StaticText', 'Undo'), ['generic live=polite', '  button Undo']],
    ['a dialog in an ignored node', ({ add }, live) => add(add(live, 'none', '', ignored), 'dialog'), ['generic live=polite', '  dialog']],
    ['a dialog in two ignored nodes', ({ add }, live) => add(add(add(live, 'none', '', ignored), 'none', '', ignored), 'dialog'), ['generic live=polite', '  dialog']],
  ]) {
    test(`a live region with ${what}: ${lines.length ? 'shown' : 'no line'}`, () => {
      expect(withAdded((made, top) => build(made, made.add(top, 'generic', '', property('live', 'polite'))))).toEqual(lines);
    });
  }

  for (const role of ['button', 'link', 'heading']) {
    test(`the texts under a ${role}, with ignored nodes between and beside them`, () => {
      const inside = (build) => withAdded((made, top) => build(made, made.add(top, role, 'Home')));
      // The name once more, however deep.
      expect(inside(({ add }, n) => add(add(n, 'none', '', ignored), 'StaticText', 'Home'))).toEqual([`${role} Home`]);
      expect(inside(({ add }, n) => { add(n, 'StaticText', 'Home'); add(n, 'StaticText', 'x', ignored); })).toEqual([`${role} Home`]);
      expect(inside(({ add }, n) => add(add(n, 'StaticText', 'x', ignored), 'StaticText', 'Home'))).toEqual([`${role} Home`]);
      // Something else.
      expect(inside(({ add }, n) => { add(n, 'StaticText', 'Home'); add(add(n, 'none', '', ignored), 'StaticText', 'new'); })).toEqual([`${role} Home`, '  text Home', '  text new']);
      expect(inside(({ add }, n) => add(n, 'StaticText', 'Home', { description: { value: 'old' } }))).toEqual([`${role} Home`, '  text Home description=old']);
      // One that is itself ignored has no name to repeat.
      expect(withAdded(({ add }, top) => add(add(top, role, 'Home', ignored), 'StaticText', 'Home'))).toEqual(['text Home']);
      // A live region round the repeat is not empty.
      expect(inside(({ add }, n) => add(add(n, 'generic', '', property('live', 'polite')), 'StaticText', 'Home'))).toEqual([`${role} Home`, '  generic live=polite']);
    });
  }

  test('an inline text box, with an ignored node between it and its text, and under an ignored text', () => {
    expect(withAdded(({ add }, top) => add(add(add(top, 'StaticText', 'new'), 'none', '', ignored), 'InlineTextBox', 'new'))).toEqual(['text new']);
    // Nothing says it then but the box.
    expect(withAdded(({ add }, top) => add(add(top, 'StaticText', 'new', ignored), 'InlineTextBox', 'new'))).toEqual(['InlineTextBox new']);
  });

  test('a root under an ignored node: at the top no line, in the page shown', () => {
    const made = madeUp(['text Three']);
    made.nodes[0].parentId = '0';
    made.nodes.unshift({ nodeId: '0', ignored: true, role: { value: 'none' }, childIds: ['1'] });
    expect(linesFrom(made.nodes)).toEqual(['text Three']);
    expect(withAdded(({ add }, top) => add(add(top, 'none', '', ignored), 'RootWebArea', 'Another page'))).toEqual(['RootWebArea Another page']);
  });

  test('a node out of reach: silent ones no line, and through them what they hold', () => {
    const gone = { parentId: 'gone' };
    expect(withAdded(({ add }) => add(null, 'none', '', { ...gone, ...ignored }))).toEqual([]);
    expect(withAdded(({ add }) => add(null, 'generic', '', gone))).toEqual([]);
    expect(withAdded(({ add }) => add(add(null, 'none', '', { ...gone, ...ignored }), 'dialog', 'Lost'))).toEqual(['dialog Lost']);
    expect(withAdded(({ add }) => add(null, 'RootWebArea', 'Lost', gone))).toEqual(['RootWebArea Lost']);
    // Its parent is there and does not list it.
    expect(withAdded(({ add }, top) => add(null, 'dialog', 'Lost', { parentId: top.nodeId }))).toEqual(['dialog Lost']);
  });
});

// The title of an AppBar names its route on Linux, where CI runs, and not on
// a Mac (FL-304). So the tree is checked as both: each test sets what the
// browser reports before the page loads. The rest of this file runs as the
// machine it is on; run whole as Linux on a Mac, it gave the same.
const PLATFORMS = {
  // treeOf is the page as the VoiceOver walk meets it, on a Mac.
  MacIntel: treeOf,
  // The route's element: no role and no name, described by the page's title.
  'Linux x86_64': (slug, name) => [`generic description=${name}`, ...treeOf(slug, name).map((l) => `  ${l}`)],
};
const report = (page, platform) => page.addInitScript((value) => {
  Object.defineProperty(Navigator.prototype, 'platform', { get: () => value });
}, platform);

test.describe('each page of the shop, in reading order', () => {
  for (const [platform, expected] of Object.entries(PLATFORMS)) {
    for (const slug of SLUGS) {
      test(`${slug}: landmark, list, crumbs and the current page; no separator is in the tree (${platform})`, async ({ page }) => {
        await report(page, platform);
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
  }

  test('control: a plain HTML trail, read by the same helper, has links, and aria-current where the page sets it', async ({ page }) => {
    const trail = (current) => `<!doctype html><title>Watering cans</title><h1>Watering cans</h1>
      <nav aria-label="Breadcrumb"><ol style="list-style: none"><li><a href="#h">Home</a></li><li>${current}</li></ol></nav>`;
    const lines = (current) => ['heading Watering cans', 'navigation Breadcrumb', '  list', '    listitem', '      link Home', '    listitem', `      ${current}`];
    await page.setContent(trail('Watering cans'));
    expect(await screen(page)).toEqual(lines('text Watering cans'));
    await page.setContent(trail('<a href="#w" aria-current="page">Watering cans</a>'));
    expect(await screen(page)).toEqual(lines('link Watering cans current=page'));
    // Chromium's own node for a dialog round it all.
    await page.setContent(trail('Watering cans').replace('<h1>', '<div role="dialog" aria-label="Where you are"><h1>'));
    expect(await screen(page)).toEqual(['dialog Where you are modal=false', ...lines('text Watering cans').map((l) => `  ${l}`)]);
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
      // Every element of the document with the word in an attribute or in its own text.
      named: await page.evaluate(() => [...document.querySelectorAll('*')].filter((e) => [...e.attributes].some((a) => /Breadcrumb/.test(a.value))
        || [...e.childNodes].some((c) => c.nodeType === Node.TEXT_NODE && /Breadcrumb/.test(c.data))).length),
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
      expect(await item.evaluate(attributesOf)).toEqual(['role=listitem']);
      // All that is in it: the element of the text, and its span.
      const inIt = item.locator('*');
      expect(await inIt.evaluateAll((all) => all.map((e) => e.tagName.toLowerCase()))).toEqual(['flt-semantics', 'span']);
      for (const e of await inIt.all()) expect(await e.evaluate(attributesOf)).toEqual([]);
    });
  }

  test('bad-current-looks-only: a button like the others, and pressing it opens nothing and leaves no second copy of its page', async ({ page }) => {
    const slug = 'bad-current-looks-only';
    await openShop(page, slug);
    const attributes = (name) => crumb(page, slug, name).evaluate(attributesOf);
    expect(await attributes('Watering cans')).toEqual(await attributes('Garden'));
    expect(await attributes('Garden')).toEqual(['flt-tappable=', 'role=button', 'tabindex=0']);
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

    test(`${slug}: Tab and Shift+Tab stop on each crumb that is a control, in order, and on nothing else`, async ({ page }) => {
      await openShop(page, slug);
      // After the last stop focus leaves the page, for the browser's own controls.
      expect(await press(page, 'Tab', stops.length + 1)).toEqual([...stops, 'body']);
      expect(await press(page, 'Shift+Tab', stops.length + 1)).toEqual([...[...stops].reverse(), 'body']);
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

for (const [platform, expected] of Object.entries(PLATFORMS)) {
  test(`in a window 280 pixels wide the trail wraps and its order stays (${platform})`, async ({ page }) => {
    await report(page, platform);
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
}

test('the VoiceOver walk starts on Back, also while the tooltip of Back is open', async ({ page }) => {
  // The first recording lost three attempts to the tooltip (focusBack).
  for (const slug of SLUGS) {
    await open(page, slug);
    await openForWalk(page, slug, (send) => send);
    await onPage(page, 'Watering cans');
    await crumb(page, slug, 'Garden').focus();
    expect(await focused(page), slug).toBe('button Garden');
    // The pointer comes to Back and opens its tooltip, as it was open then.
    const { x, y, width, height } = await page.getByRole('button', { name: 'Back', exact: true }).boundingBox();
    await page.mouse.move(x + width / 2, y + height / 2);
    // What the first recording waited for is no longer there.
    await expect(page.getByRole('button', { name: 'Back', exact: true }), slug).toHaveCount(0);
    await focusBack(page, (send) => send);
    await expect(page.getByRole('button', { name: 'Back', exact: true }), slug).toBeFocused();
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

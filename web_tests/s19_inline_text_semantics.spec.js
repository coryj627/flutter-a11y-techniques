// L3 for S19 Inline text semantics on the web: what the browser has of each
// example's text. Spec: docs/specs/S19-inline-text-semantics.md. Runs against
// the release build in build/web.
//
// Each text is read from Flutter's semantics elements in both browsers, and
// from Chromium's accessibility tree, where the roles are. Playwright gives no
// way to read WebKit's tree. The control of every "no role" check is the last
// test: the same reader (content) finds the roles in plain HTML.
import { test, expect } from '@playwright/test';
import { exampleHeading, technique } from './support/techniques.js';

const { open } = technique('S19', { ready: exampleHeading, settle: 600 });
const INGREDIENTS = 'Ingredients: wheat flour, sugar, milk, salt.';

/** Each Flutter example's content in Chromium's tree, one line a node. */
const TREES = {
  'good-words': ['StaticText "Was $20, now $15"'],
  'good-label': ['StaticText "Was $20, now $15"'],
  'good-span-label': ['StaticText "The sample held 10 to the power of 6 cells."'],
  'good-allergens': [`StaticText "${INGREDIENTS}"`, 'StaticText "Allergens: wheat and milk."'],
  // The defect: nothing says which is the old price (FL-021).
  'bad-line-through': ['StaticText "$20 $15"'],
  // The defect: the same list, and nothing that names the allergens.
  'bad-bold': [`StaticText "${INGREDIENTS}"`, 'StaticText "Allergens are in bold."'],
  // The defect: a 10 and a 6.
  'bad-raised': ['StaticText "The sample held 10 6 cells."'],
};
/** HTML that gives a part of a text a meaning, by element or by role. */
const MARKUP = 'del, ins, s, em, strong, b, i, sup, sub, mark, code, [role=deletion], [role=insertion], [role=emphasis], [role=strong], [role=superscript]';

/**
 * The nodes of Chromium's accessibility tree after the "Example" heading, as
 * "<role> <name>", two spaces deeper than what they are in. Nameless generic
 * nodes that take no focus, and the pieces a line of text is drawn in, are
 * left out.
 */
async function content(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  const byId = new Map(nodes.map((n) => [n.nodeId, n]));
  const out = [];
  const visit = (n, depth) => {
    const role = n.role?.value;
    const name = n.name?.value ?? '';
    const focusable = n.properties?.some((p) => p.name === 'focusable' && p.value.value);
    const shown = !n.ignored && role !== 'InlineTextBox' && !(role === 'generic' && !name && !focusable);
    if (shown) out.push({ depth, line: `${role} ${JSON.stringify(name)}${focusable ? ' focusable' : ''}` });
    for (const id of n.childIds ?? []) if (byId.has(id)) visit(byId.get(id), depth + (shown ? 1 : 0));
  };
  visit(nodes[0], 0);
  const heading = out.findIndex(({ line }) => line === 'heading "Example"');
  expect(heading, 'the Example heading').toBeGreaterThan(-1);
  const after = out.slice(heading + 1);
  // The heading's own text comes first.
  expect(after[0].line).toBe('StaticText "Example"');
  const rest = after.slice(1);
  const least = Math.min(...rest.map(({ depth }) => depth));
  return rest.map(({ depth, line }) => '  '.repeat(depth - least) + line);
}

for (const [slug, tree] of Object.entries(TREES)) {
  test(`${slug}: its text is plain text`, async ({ page, browserName }) => {
    await open(page, slug);
    for (const line of tree) {
      const words = JSON.parse(line.slice('StaticText '.length));
      const text = page.locator('flt-semantics', { hasText: words }).last();
      await expect(text).toHaveText(words);
      // No element of its own round any part of it.
      expect(await text.evaluate((e) => [...e.querySelectorAll('*')].map((x) => x.localName))).toEqual(['span']);
    }
    await expect(page.locator(MARKUP)).toHaveCount(0);
    // What the VoiceOver walk takes as true of each stop (vo/s19_vo_walks.js):
    // the title is in no group, and the rest of the screen is in one.
    const group = page.getByRole('group');
    await expect(group).toHaveCount(1);
    expect(await group.getAttribute('aria-label')).toBeNull();
    await expect(group.getByRole('heading')).toHaveText(['Example']);
    for (const line of tree) await expect(group).toContainText(JSON.parse(line.slice('StaticText '.length)));
    if (browserName === 'chromium') expect(await content(page)).toEqual(tree);
  });
}

test('the control: the same reader finds the roles in plain HTML', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium gives its accessibility tree');
  await page.setContent('<h2>Example</h2><p>Was <del>$20</del>, now <ins>$15</ins>, 10<sup>6</sup>, <strong>milk</strong></p>');
  await expect(page.locator(MARKUP)).toHaveCount(4);
  expect(await content(page)).toEqual([
    'paragraph ""',
    '  StaticText "Was "',
    '  deletion ""',
    '    StaticText "$20"',
    '  StaticText ", now "',
    '  insertion ""',
    '    StaticText "$15"',
    '  StaticText ", 10"',
    '  superscript ""',
    '    StaticText "6"',
    '  StaticText ", "',
    '  strong ""',
    '    StaticText "milk"',
  ]);
});

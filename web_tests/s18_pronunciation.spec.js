// L3 for S18 Pronunciation on web: the words each example puts in the page,
// and that `TextSpan(spellOut: true)` leaves nothing there (FL-020). Spec:
// docs/specs/S18-pronunciation.md. Runs against the release build in
// build/web. How anything sounds is not seen here.
import { test, expect } from '@playwright/test';
import { exampleHeading, technique } from './support/techniques.js';

const { open } = technique('S18', { ready: exampleHeading, settle: 600 });

const CODE = 'Your code is 2525.';
const TILE = 'Payment card\nEnding in 2525';

/**
 * Every element of Flutter's semantics tree after the "Example" heading
 * that has words of its own, in order, and every element inside it: its
 * tag, its words, each attribute and inline style but those that only place
 * it or number it, and the computed `speak-as` (CSS Speech's spell-out,
 * which Safari has; "(none)" where the browser does not know it).
 */
function exampleElements(page) {
  return page.evaluate(() => {
    const PLACES = /^(transform(-origin)?|top|left|width|height|z-index|position|inset.*|overflow.*)$/;
    const host = document.querySelector('flt-semantics-host');
    const own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('');
    const describe = (e) => ({
      tag: e.localName,
      text: own(e),
      attributes: [...e.attributes].filter((a) => !['id', 'style'].includes(a.name)).map((a) => `${a.name}=${a.value}`),
      style: [...e.style].filter((p) => !PLACES.test(p)).map((p) => `${p}: ${e.style.getPropertyValue(p)}`),
      speakAs: getComputedStyle(e).getPropertyValue('speak-as') || '(none)',
    });
    const all = [...host.querySelectorAll('*')];
    const heading = all.findIndex((e) => e.localName === 'h2' && e.textContent.trim() === 'Example');
    if (heading < 0) return ['(no Example heading)'];
    return all.slice(heading + 1)
      .filter((e) => !all[heading].contains(e) && (own(e).trim() || e.hasAttribute('aria-label')))
      .flatMap((e) => [e, ...e.querySelectorAll('*')].map(describe));
  });
}

/** The words of those elements. */
const words = async (page) => (await exampleElements(page)).map((e) => e.text);

/**
 * Chromium's accessibility tree after the "Example" heading, in order, as
 * "role | name": texts, and anything with a role of its own.
 */
async function accessibilityTree(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  const all = new Map(nodes.map((n) => [n.nodeId, n]));
  const out = [];
  let on = false;
  const visit = (n) => {
    const role = n.role?.value;
    const name = (n.name?.value ?? '').trim();
    if (!n.ignored && role === 'heading' && name === 'Example') {
      on = true;
      return;
    }
    if (on && !n.ignored && !['generic', 'none'].includes(role)) {
      out.push(`${role} | ${name}`);
      return;
    }
    for (const c of n.childIds ?? []) if (all.has(c)) visit(all.get(c));
  };
  visit(nodes[0]);
  return out;
}

for (const [slug, text] of [
  ['good-spelled-code', CODE],
  ['good-card-tile', TILE],
  ['good-pronunciation', 'Bass (pronounced “base”) workshop'],
  ['bad-unmarked', CODE],
  // The defect: the page has the respelling and not the word.
  ['bad-respelled', 'The file is in Jason format.'],
  // The defect: no pronunciation.
  ['bad-ambiguous', 'Bass workshop'],
]) {
  test(`${slug}: one text, and no role`, async ({ page, browserName }) => {
    await open(page, slug);
    expect(await words(page)).toEqual([text]);
    if (browserName === 'chromium') {
      expect(await accessibilityTree(page)).toEqual([`StaticText | ${text.replace('\n', ' ')}`]);
    }
  });
}

// FL-020, written to fail when Flutter begins to use the mark in any way
// that the page shows.
test('FL-020: the marked code and the unmarked one are the same elements', async ({ page }) => {
  await open(page, 'bad-unmarked');
  const unmarked = await exampleElements(page);
  await open(page, 'good-spelled-code');
  const marked = await exampleElements(page);
  expect(marked).toEqual(unmarked);
  expect(marked).toHaveLength(1);

  // The controls: the three ways a page can say it are each seen.
  const change = (how) => page.evaluate((h) => {
    const e = [...document.querySelectorAll('flt-semantics-host *')]
      .find((x) => x.childElementCount === 0 && x.textContent === 'Your code is 2525.');
    if (h === 'attribute') e.setAttribute('data-ssml', '{"say-as":{"interpret-as":"characters"}}');
    if (h === 'style') e.style.setProperty('speak-as', 'spell-out');
    if (h === 'element') e.innerHTML = 'Your code is <span>2525</span>.';
  }, how);
  const seen = [];
  for (const how of ['style', 'attribute', 'element']) {
    await open(page, 'good-spelled-code');
    await change(how);
    if (JSON.stringify(await exampleElements(page)) !== JSON.stringify(unmarked)) seen.push(how);
  }
  // A browser that does not know speak-as drops the style itself.
  const knows = await page.evaluate(() => CSS.supports('speak-as', 'spell-out'));
  expect(seen).toEqual(knows ? ['style', 'attribute', 'element'] : ['attribute', 'element']);
});

test('FL-020: the marked digits in the tile are plain words in one element', async ({ page }) => {
  await open(page, 'good-card-tile');
  const [tile, ...rest] = await exampleElements(page);
  await open(page, 'bad-unmarked');
  const [plain] = await exampleElements(page);
  expect(rest).toEqual([]);
  expect({ ...tile, text: '' }).toEqual({ ...plain, text: '' });
});

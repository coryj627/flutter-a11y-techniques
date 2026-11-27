// L3 for S17 Text direction and RTL layout on web: the order of each
// example's elements in the page, which is the order a screen reader reads
// them in, at the default window and at a phone's width; Chromium's own
// accessibility tree in the same order; where the parts are on the screen
// (mirrored or not); the order Tab and Shift+Tab move in; what a click and
// the keys do; the text of the number in the page; the dir and lang
// attributes Flutter writes; and the VoiceOver judge on made-up walks.
// Spec: docs/specs/S17-text-direction-rtl.md. Runs against the release
// build in build/web.
import { existsSync, readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { byId, technique } from './support/techniques.js';
import {
  ARABIC_NOTE, EXAMPLE_HEADING, EXAMPLE_SCREENS, EXPECTED_STOPS, HELP_TEXT, NEXT, PHONE, PREVIOUS, STEPS,
  collectWalk, endRow, helpRole, judgeCollectedWalk, judgeExampleWalk, judgeTranscript, runWalks, screenStops, spokenRole,
  unresolvedText, walkRowStops, witnessText,
} from './vo/s17_vo_walks.js';

const exampleHeading = (page) => page.getByRole('heading', { name: 'Example', exact: true, level: 2 });
const { open } = technique('S17', { ready: exampleHeading, settle: 600 });

const pagers = ['good-locale', 'bad-directionality-only', 'bad-fixed-direction'];
const all = [...Object.keys(EXAMPLE_SCREENS)];

const COUNTS = ['Previous: 0', 'Next: 0'];
// The order meant: the steps 1, 2, 3, "Previous", "Next", then the counts.
const MEANT = [...STEPS, `button ${PREVIOUS}`, `button ${NEXT}`, ...COUNTS];
const REVERSED = [...STEPS].reverse();

// The orders measured, the same at both window sizes: each part has its
// own third of the row, so the order does not change with the width. Every
// example with the Arabic override starts with its note (ARABIC_NOTE);
// bad-directionality-only has no override and no note.
const ORDERS = {
  'good-locale': [ARABIC_NOTE, ...MEANT],
  'good-number': [ARABIC_NOTE, HELP_TEXT, PHONE],
  'bad-directionality-only': [...REVERSED, `button ${NEXT}`, `button ${PREVIOUS}`, ...COUNTS],
  'bad-fixed-direction': [ARABIC_NOTE, ...REVERSED, `button ${PREVIOUS}`, `button ${NEXT}`, ...COUNTS],
  'bad-number-mixed': [ARABIC_NOTE, `${HELP_TEXT} ${PHONE}`],
};
/** An order without the note, if it starts with one. */
const withoutNote = (order) => (order[0] === ARABIC_NOTE ? order.slice(1) : order);

const SIZES = { wide: { width: 1280, height: 720 }, phone: { width: 320, height: 640 } };

/**
 * The example's elements in the page's order, after the "Example" heading:
 * each element with a role, a name, or text of its own, as "button التالي"
 * or its text. This is the document's order, which Flutter writes in its
 * own reading order and which a screen reader on the web follows.
 */
const pageOrder = (page) => page.evaluate(() => {
  const host = document.querySelector('flt-semantics-host');
  const out = [];
  let after = false;
  for (const e of host.querySelectorAll('*')) {
    const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
    const name = e.getAttribute('aria-label') || own;
    if (!name) continue;
    if (/^H[1-6]$/.test(e.tagName) && name === 'Example') {
      after = true;
      continue;
    }
    if (!after) continue;
    const role = e.getAttribute('role');
    if (/^H[1-6]$/.test(e.tagName)) out.push(`${e.tagName.toLowerCase()} ${name}`);
    else if (role) out.push(`${role} ${name}`);
    else out.push(name);
  }
  return out;
});

/** The same from Chromium's accessibility tree, depth first, in its own order. */
async function axOrder(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const byNode = new Map(nodes.map((n) => [n.nodeId, n]));
  const out = [];
  const visit = (n) => {
    if (!n) return;
    const name = n.name?.value ?? '';
    const role = n.role?.value;
    if (!n.ignored && name && ['heading', 'button', 'StaticText'].includes(role)) {
      const level = (n.properties ?? []).find((p) => p.name === 'level')?.value?.value;
      if (role === 'heading') out.push(`h${level} ${name}`);
      else if (role === 'button') out.push(`button ${name}`);
      else if (!['heading', 'button'].includes(byNode.get(n.parentId)?.role?.value)) out.push(name);
    }
    for (const c of n.childIds ?? []) visit(byNode.get(c));
  };
  visit(nodes.find((n) => !n.parentId));
  await cdp.detach();
  const start = out.indexOf('h2 Example');
  expect(start, 'the Example heading').toBeGreaterThanOrEqual(0);
  return out.slice(start + 1);
}

/** The left edge of the element with the text or name `text`. */
const left = (page, text) => page.evaluate((text) => {
  const host = document.querySelector('flt-semantics-host');
  const found = [...host.querySelectorAll('*')].filter((e) => {
    const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
    return (e.getAttribute('aria-label') || own) === text;
  });
  if (found.length !== 1) return `found ${found.length}`;
  return found[0].getBoundingClientRect().left;
}, text);

/**
 * Names the element that has DOM focus: 'back', 'previous', 'next',
 * 'outside' when focus has left the page's content, or a description.
 */
const stop = (page, slug) => page.evaluate((prefix) => {
  const e = document.activeElement;
  if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
  const id = e.getAttribute('flt-semantics-identifier');
  if (id && id.startsWith(prefix)) return id.slice(prefix.length);
  if (e.getAttribute('role') === 'button' && e.textContent.trim() === 'Back') return 'back';
  return `other: ${e.tagName} ${id ?? ''} ${e.getAttribute('role') ?? ''} ${e.textContent.slice(0, 30)}`;
}, `s17-${slug}-`);

/** Presses `key` `n` times and names the stop after each. */
async function walk(page, slug, n, key = 'Tab') {
  const stops = [];
  for (let i = 0; i < n; i++) {
    await page.keyboard.press(key);
    // Flutter moves DOM focus on the next frame.
    await page.waitForTimeout(150);
    stops.push(await stop(page, slug));
  }
  return stops;
}

async function counts(page, slug) {
  const read = async (name) => Number((await byId(page, `s17-${slug}-${name}`).textContent()).split(': ').pop());
  return { previous: await read('previous-count'), next: await read('next-count') };
}

const expectCounts = (page, slug, expected) =>
  expect.poll(() => counts(page, slug), { timeout: 3000 }).toEqual(expected);

const htmlLang = (page) => page.evaluate(() => document.documentElement.getAttribute('lang'));

test.describe('the reading order', () => {
  for (const slug of all) {
    for (const viewport of Object.values(SIZES)) {
      test(`${slug}: the page's order at ${viewport.width} by ${viewport.height}`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await open(page, slug);
        const order = await pageOrder(page);
        expect(order).toEqual(ORDERS[slug]);
        // Chromium's tree has the same order.
        expect(await axOrder(page)).toEqual(order);
        // Nothing in the page reorders it for assistive technology.
        await expect(page.locator('[aria-owns], [aria-flowto]')).toHaveCount(0);
      });
    }
  }

  test('good-locale is read in the order meant; the bad pagers are not, every part read, step 1 after step 2', () => {
    expect(withoutNote(ORDERS['good-locale'])).toEqual(MEANT);
    for (const slug of ['bad-directionality-only', 'bad-fixed-direction']) {
      const order = withoutNote(ORDERS[slug]);
      expect(order, slug).not.toEqual(MEANT);
      expect([...order].sort(), `${slug}: every part is read`).toEqual([...MEANT].sort());
      expect(order.indexOf(STEPS[0]), slug).toBeGreaterThan(order.indexOf(STEPS[1]));
    }
  });

  for (const slug of pagers) {
    test(`${slug}: two buttons and Back, with their names, and the steps each an element of its own`, async ({ page }) => {
      await open(page, slug);
      await expect(page.getByRole('button')).toHaveCount(3);
      await expect(byId(page, `s17-${slug}-previous`)).toHaveRole('button');
      await expect(byId(page, `s17-${slug}-previous`)).toHaveAccessibleName(PREVIOUS);
      await expect(byId(page, `s17-${slug}-next`)).toHaveRole('button');
      await expect(byId(page, `s17-${slug}-next`)).toHaveAccessibleName(NEXT);
      for (const step of STEPS) await expect(page.getByText(step, { exact: true })).toHaveCount(1);
    });
  }

  for (const viewport of Object.values(SIZES)) {
    test(`where the parts are drawn at ${viewport.width} by ${viewport.height}: mirrored in good-locale and bad-directionality-only, step 1 on the left in bad-fixed-direction`, async ({ page }) => {
      await page.setViewportSize(viewport);
      for (const slug of pagers) {
        await open(page, slug);
        const [s1, s2, s3] = await Promise.all(STEPS.map((s) => left(page, s)));
        const [prev, next] = [await left(page, PREVIOUS), await left(page, NEXT)];
        for (const x of [s1, s2, s3, prev, next]) expect(typeof x, slug).toBe('number');
        expect(prev, `${slug}: "Previous" right of "Next"`).toBeGreaterThan(next);
        if (slug === 'bad-fixed-direction') {
          expect(s1, slug).toBeLessThan(s2);
          expect(s2, slug).toBeLessThan(s3);
        } else {
          expect(s1, slug).toBeGreaterThan(s2);
          expect(s2, slug).toBeGreaterThan(s3);
        }
      }
    });
  }
});

test.describe('the keyboard', () => {
  // After Next, Tab leaves the page where Next is the document's last
  // control, and in bad-directionality-only, where the document has Next
  // before Previous, goes back to Previous, and so on round the two for
  // ever (FL-421, extended); Shift+Tab still leaves.
  const afterNext = {
    'good-locale': ['outside'],
    'bad-fixed-direction': ['outside'],
    'bad-directionality-only': ['previous', 'next', 'previous', 'next'],
  };
  for (const slug of pagers) {
    test(`${slug}: Tab goes Back, Previous, Next, then ${afterNext[slug].join(', ')}; Shift+Tab the same backwards, and out`, async ({ page }) => {
      await open(page, slug);
      expect(await walk(page, slug, 3 + afterNext[slug].length)).toEqual(['back', 'previous', 'next', ...afterNext[slug]]);
      await open(page, slug);
      expect(await walk(page, slug, 3)).toEqual(['back', 'previous', 'next']);
      expect(await walk(page, slug, 3, 'Shift+Tab')).toEqual(['previous', 'back', 'outside']);
    });

    for (const [name, other] of [['previous', 'next'], ['next', 'previous']]) {
      const one = { [name]: 1, [other]: 0 };
      test(`${slug}: a click on ${name} adds one to its own count, and to no other`, async ({ page }) => {
        await open(page, slug);
        await expectCounts(page, slug, { previous: 0, next: 0 });
        await byId(page, `s17-${slug}-${name}`).click();
        await expectCounts(page, slug, one);
      });

      test(`${slug}: a click from assistive technology on ${name} adds one to its own count`, async ({ page }) => {
        await open(page, slug);
        await byId(page, `s17-${slug}-${name}`).dispatchEvent('click');
        await expectCounts(page, slug, one);
      });

      for (const key of ['Enter', 'Space']) {
        test(`${slug}: Tab reaches ${name} and ${key} adds one to its own count, and to no other`, async ({ page }) => {
          await open(page, slug);
          const stops = await walk(page, slug, name === 'previous' ? 2 : 3);
          expect(stops.at(-1)).toBe(name);
          await page.keyboard.press(key);
          await expectCounts(page, slug, one);
        });
      }
    }
  }

  test('bad-directionality-only: Tab goes right to left, the other way round from the reading order (FL-370)', () => {
    const read = ORDERS['bad-directionality-only'].filter((p) => p.startsWith('button ')).map((p) => p.slice(7));
    expect(read).toEqual([NEXT, PREVIOUS]);
    // Tab's order, from the test above: Previous, then Next.
  });
});

test.describe('the number', () => {
  test('good-number: the sentence and the number are two elements, the number as written', async ({ page }) => {
    await open(page, 'good-number');
    await expect(page.getByText(HELP_TEXT, { exact: true })).toHaveCount(1);
    await expect(page.getByText(PHONE, { exact: true })).toHaveCount(1);
    expect(await left(page, PHONE)).toBeLessThan(await left(page, HELP_TEXT));
  });

  test('bad-number-mixed: one element with the text in its logical order; how it is drawn is not in the page', async ({ page }) => {
    await open(page, 'bad-number-mixed');
    await expect(page.getByText(`${HELP_TEXT} ${PHONE}`, { exact: true })).toHaveCount(1);
    await expect(page.getByText(PHONE, { exact: true })).toHaveCount(0);
  });
});

test.describe('direction and language in the page', () => {
  // FL-371: Flutter writes no dir attribute, on any element, in any
  // example; the text direction it holds for each node reaches nothing.
  for (const slug of all) {
    test(`${slug}: no element of the page has a dir attribute`, async ({ page }) => {
      await open(page, slug);
      await expect(page.locator('[dir]')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.getAttribute('dir'))).toBeNull();
    });
  }

  test('the Arabic part of good-locale is marked lang="ar"; the screen around it is not', async ({ page }) => {
    await open(page, 'good-locale');
    const langOf = (locator) => locator.evaluate((e) => e.closest('[lang]')?.getAttribute('lang') ?? null);
    expect(await langOf(page.getByText(STEPS[0], { exact: true }))).toBe('ar');
    expect(await langOf(byId(page, 's17-good-locale-previous'))).toBe('ar');
    // The screen's own Example heading is outside the override; its lang is
    // the page's, which S16's FL-360 has made "ar" too (the next test).
    expect(await langOf(exampleHeading(page))).not.toBe(null);
  });

  // S16's FL-360: a Localizations.override sets the language of the whole page,
  // and it stays after the screen has closed. The witness that the screen
  // opened and closed is its own heading and the technique page's.
  test('opening good-locale makes the whole page lang="ar", and it stays after Back (S16\'s FL-360)', async ({ page }) => {
    await page.goto('about:blank');
    await page.goto('/#/t/S17');
    await expect(page.getByRole('heading', { name: 'Text direction and RTL layout', exact: true, level: 1 })).toBeVisible();
    await page.waitForTimeout(600);
    const before = await htmlLang(page);
    expect(before, 'an English page before').toMatch(/^en/);
    await page.goto('/#/t/S17/good-locale');
    await expect(exampleHeading(page)).toBeVisible();
    await expect.poll(() => htmlLang(page)).toBe('ar');
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Text direction and RTL layout', exact: true, level: 1 })).toBeVisible();
    await page.waitForTimeout(1000);
    expect(await htmlLang(page)).toBe('ar');
  });

  test('control: opening bad-directionality-only, which has no override, leaves the page English', async ({ page }) => {
    await open(page, 'bad-directionality-only');
    await page.waitForTimeout(600);
    expect(await htmlLang(page)).toMatch(/^en/);
  });
});

test.describe('the stops the VoiceOver spec expects above each example', () => {
  for (const [slug, [title, ...lines]] of Object.entries(EXAMPLE_SCREENS)) {
    test(`${slug} shows its title and its lines`, async ({ page }) => {
      await open(page, slug);
      await expect(page.getByRole('heading', { name: title, exact: true, level: 1 })).toHaveCount(1);
      for (const line of lines) await expect(page.getByText(line, { exact: true })).toHaveCount(1);
    });
  }

  test('each expected list is the page order, buttons read as their name and "button"', () => {
    for (const slug of all) {
      const fromPage = ORDERS[slug].map((p) => (p.startsWith('button ') ? `${p.slice(7)} button` : p));
      expect(EXPECTED_STOPS[slug], slug).toEqual(fromPage);
    }
  });
});

// The judge (S08's, copied in s17_vo_walks.js) on made-up walks. The cases
// are folded into a few tests, each naming every case it checks.
test.describe('the VoiceOver example walks are judged on every walk', () => {
  const own = screenStops('good-locale');
  const expected = EXPECTED_STOPS['good-locale'];
  const wrongOrder = EXPECTED_STOPS['bad-directionality-only'];
  const screen = (...content) => [...own, EXAMPLE_HEADING, ...content];
  const HELP = 'You are currently on a heading level 1, inside of web content. To exit this web area, press '
    + 'Control-Option-Shift-Up Arrow.';
  const BUTTON_HELP = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space.';
  const TEXT_FIELD_HELP = 'You are currently on a text field, inside of web content.';
  const LIST_HELP = 'You are currently on a list, inside of web content.';
  const HEADING_HELP = 'You are currently on a heading, inside of web content.';

  test('walks with no positions: each case gets its verdict', () => {
    const cases = [
      ['the whole screen, every stop in its place', screen(...expected), true, 'complete'],
      ['the steps read left to right, 3, 2, 1', screen(...wrongOrder), true, 'wrong'],
      ['two steps the other way round', screen(expected[1], expected[0], ...expected.slice(2)), true, 'wrong'],
      ['a stop read in other words', screen(...expected.slice(0, -1), 'Next: 1'), true, 'wrong'],
      ['a step missing', screen(...expected.filter((s) => s !== STEPS[1])), true, 'wrong'],
      ['the last count missing', screen(...expected.slice(0, -1)), true, 'wrong'],
      ['a stop after the last expected one', screen(...expected, 'Extra'), true, 'wrong'],
      ['an empty stop put in, so that every later stop comes late', screen('', ...expected), true, 'wrong'],
      ['the title read as an empty phrase, every later stop right', ['', ...own.slice(1), EXAMPLE_HEADING, ...expected], true, 'incomplete'],
      ['a step read as an empty phrase, every other stop right', screen(expected[0], '', ...expected.slice(2)), true, 'incomplete'],
      ['an empty first stop and a wrong reading later', ['', ...own.slice(1), EXAMPLE_HEADING, ...wrongOrder], true, 'wrong'],
      ['an empty first stop and a walk that reached the end short', ['', ...own.slice(1), EXAMPLE_HEADING, expected[0]], true, 'wrong'],
      ['an empty phrase after the last expected stop', screen(...expected, ''), true, 'wrong'],
      ['an empty phrase after the last expected stop, the walk cut short', screen(...expected, ''), false, 'wrong'],
      ['every stop an empty phrase', Array(own.length + 1 + expected.length).fill(''), true, 'incomplete'],
      ['a help message after the last stop', screen(...expected, HELP), true, 'wrong'],
      ['a help message in the middle', screen(...expected.slice(0, 3), BUTTON_HELP, ...expected.slice(3)), true, 'wrong'],
      ['a help message in place of an expected stop', screen(...expected.slice(0, 3), BUTTON_HELP, ...expected.slice(4)), true, 'wrong'],
      ['only help messages', [HELP, HELP], true, 'wrong'],
      ['no title', [own[1], EXAMPLE_HEADING, ...expected], true, 'wrong'],
      ['another example\'s title', [...screenStops('bad-fixed-direction'), EXAMPLE_HEADING, ...expected], true, 'wrong'],
      ['no heading', [...own, ...expected], true, 'wrong'],
      ['an empty walk cut short', [], false, 'incomplete'],
      ['a walk cut short after the heading', screen(), false, 'incomplete'],
      ['every stop read, but the end not reached', screen(...expected), false, 'incomplete'],
    ];
    const got = cases.map(([what, stops, reachedEnd]) => [what, judgeExampleWalk(stops, reachedEnd, expected, own).verdict]);
    expect(got).toEqual(cases.map(([what, , , verdict]) => [what, verdict]));
  });

  test('help messages tied to the stop before them by position and role: each case gets its verdict', () => {
    // One position per stop, each new but where `same` lists the stops (by
    // index) that are at the position of the stop before them.
    const at = (stops, same = []) => {
      const out = [];
      stops.forEach((_, i) => out.push(same.includes(i) ? out[i - 1] : `p${i}`));
      return out;
    };
    const whole = screen(...expected);
    const n = whole.length;
    // The whole screen with `help` after the first `k` expected stops.
    const mid = (k, help) => screen(...expected.slice(0, k), help, ...expected.slice(k));
    const atStop = (k) => own.length + 1 + k;
    // The title, a level 1 heading, is own[0]: a heading's help after it.
    const afterTitle = [own[0], HELP, ...own.slice(1), EXAMPLE_HEADING, ...expected];
    const cases = [
      ['a heading\'s help after the title, at its position: left out', afterTitle, at(afterTitle, [1]), 'complete'],
      ['"heading" help with no level after the title, at its position: left out',
        afterTitle.map((s) => (s === HELP ? HEADING_HELP : s)), at(afterTitle, [1]), 'complete'],
      ['a button\'s help after "السابق button", at its position: left out', mid(5, BUTTON_HELP), at(mid(5, BUTTON_HELP), [atStop(5)]), 'complete'],
      ['a button\'s help after "التالي button", at its position: left out', mid(6, BUTTON_HELP), at(mid(6, BUTTON_HELP), [atStop(6)]), 'complete'],
      ['a button\'s help after the last stop, a count, at its position: fails', [...whole, BUTTON_HELP], at([...whole, BUTTON_HELP], [n]), 'wrong'],
      ['help at a new position after the whole screen: fails', [...whole, HELP], at([...whole, HELP]), 'wrong'],
      ['a text field\'s help at a new position: fails', [...whole, TEXT_FIELD_HELP], at([...whole, TEXT_FIELD_HELP]), 'wrong'],
      ['a button\'s help at a new position in the middle: fails', mid(4, BUTTON_HELP), at(mid(4, BUTTON_HELP)), 'wrong'],
      ['a list\'s help after a button, at its position: fails', mid(5, LIST_HELP), at(mid(5, LIST_HELP), [atStop(5)]), 'wrong'],
      ['a button\'s help after a step, a text, at its position: fails', mid(2, BUTTON_HELP), at(mid(2, BUTTON_HELP), [atStop(2)]), 'wrong'],
      ['a heading\'s help after a button, at its position: fails', mid(6, HELP), at(mid(6, HELP), [atStop(6)]), 'wrong'],
      ['help in place of an expected stop: fails', screen(...expected.slice(0, 3), BUTTON_HELP, ...expected.slice(4)),
        at(screen(...expected.slice(0, 3), BUTTON_HELP, ...expected.slice(4))), 'wrong'],
      ['help after an empty stop, at its position: fails', screen(...expected.slice(0, 3), '', BUTTON_HELP, ...expected.slice(4)),
        at(screen(...expected.slice(0, 3), '', BUTTON_HELP, ...expected.slice(4)), [atStop(4)]), 'wrong'],
      ['help with positions of the wrong length: fails', mid(4, BUTTON_HELP), at(whole), 'wrong'],
      ['help and a wrong reading: fails', screen(...wrongOrder.slice(0, 4), BUTTON_HELP, ...wrongOrder.slice(4)),
        at(screen(...wrongOrder.slice(0, 4), BUTTON_HELP, ...wrongOrder.slice(4)), [atStop(4)]), 'wrong'],
      ['no help message, positions recorded', whole, at(whole), 'complete'],
    ];
    const got = cases.map(([what, stops, positions]) => [what, judgeExampleWalk(stops, true, expected, own, positions).verdict]);
    expect(got).toEqual(cases.map(([what, , , verdict]) => [what, verdict]));
  });

  test('roles: a help message names the role it is about, and a reading\'s role is where VoiceOver speaks it', () => {
    expect([
      helpRole(HELP), helpRole(BUTTON_HELP), helpRole(TEXT_FIELD_HELP), helpRole(`${NEXT} button`),
      spokenRole('heading level 1 Steps in an Arabic locale'), spokenRole(`${PREVIOUS} button`),
      spokenRole(STEPS[0]), spokenRole('Next: 0'), spokenRole(PHONE), spokenRole('button'),
    ]).toEqual(['heading level 1', 'button', 'text field', null, 'heading level 1', 'button', null, null, null, null]);
  });

  test('the screens: a bad example\'s own stops end with its defect, and no screen has a custom solution note', () => {
    for (const slug of Object.keys(EXAMPLE_SCREENS)) {
      if (slug.startsWith('bad-')) expect(screenStops(slug).at(-1), slug).toMatch(/^Defect: /);
      expect(screenStops(slug).some((s) => s.startsWith('Custom solution')), slug).toBe(false);
    }
  });

  test('repeated walks: each sequence ends with its verdict after the walks named', async () => {
    const judge = (stops, reachedEnd) => judgeExampleWalk(stops, reachedEnd, expected, own);
    const right = { stops: screen(...expected), reachedEnd: true };
    const short = { stops: screen(expected[0]), reachedEnd: false };
    const wrong = { stops: screen(...wrongOrder), reachedEnd: true };
    const missing = { stops: screen(...expected.filter((s) => s !== STEPS[2])), reachedEnd: true };
    const emptyTitle = { stops: ['', ...own.slice(1), EXAMPLE_HEADING, ...expected], reachedEnd: true };
    const emptyAfter = { stops: [...screen(...expected), ''], reachedEnd: true };
    const cases = [
      ['a complete walk and then an empty stop', [emptyAfter, right], 'wrong', 1],
      ['a wrong reading, then a right walk', [wrong, right], 'wrong', 1],
      ['a walk that reached the end without a step, then a right walk', [missing, right], 'wrong', 1],
      ['an empty first stop, then a right walk', [emptyTitle, right], 'complete', 2],
      ['an empty first stop, then a wrong reading', [emptyTitle, wrong, right], 'wrong', 2],
      ['three empty captures', [emptyTitle, emptyTitle, emptyTitle, right], 'incomplete', 3],
      ['a short walk, then a wrong one', [short, wrong, right], 'wrong', 2],
      ['a short walk, then a right one', [short, right], 'complete', 2],
      ['three short walks', [short, short, short, right], 'incomplete', 3],
    ];
    const got = [];
    for (const [what, list] of cases) {
      let i = 0;
      const result = await runWalks(async () => list[i++], judge);
      got.push([what, result.verdict, i]);
    }
    expect(got).toEqual(cases.map(([what, , verdict, made]) => [what, verdict, made]));
  });

  test('every try of an example walk is logged', async () => {
    const judge = (stops, reachedEnd) => judgeExampleWalk(stops, reachedEnd, expected, own);
    const list = [{ stops: screen(expected[0]), reachedEnd: false }, { stops: screen(expected[0]), reachedEnd: false },
      { stops: screen(...expected), reachedEnd: true }];
    let i = 0;
    const logged = [];
    await runWalks(async () => list[i++], judge, { log: (n, stops, judged) => logged.push([n, judged.verdict]) });
    expect(logged).toEqual([[1, 'incomplete'], [2, 'incomplete'], [3, 'complete']]);
  });
});

// The committed web VoiceOver transcript, judged again from its recorded
// stops and end witnesses (judgeTranscript in s17_vo_walks.js), and that
// judge and the walk's end witness (collectWalk) on made-up transcripts and
// screens. The committed recording (the principal's, 2026-11-27, the second
// that day, with the end witness) read every example on its first walk, in
// Chromium and WebKit, each with its end row.
const TRANSCRIPT = new URL('../docs/evidence/S17/voiceover-web.md', import.meta.url);

test('the committed web VoiceOver transcript (docs/evidence/S17/voiceover-web.md) judges complete for every browser and example', () => {
  expect(existsSync(TRANSCRIPT), 'the transcript is committed').toBe(true);
  const { ok, reasons } = judgeTranscript(readFileSync(TRANSCRIPT, 'utf8'));
  expect(reasons).toEqual([]);
  expect(ok).toBe(true);
});

test.describe('judgeTranscript on made-up transcripts', () => {
  // A row as the VoiceOver spec logs it: the whole walk; and its end row.
  const row = (slug, n, stops, verdict = 'complete', reason = 'the whole screen, every stop in its place') =>
    `| \`${slug}-walk-${n}\` | ${stops.join(' / ') || '(nothing)'} (${verdict}: ${reason}) |`;
  const whole = (slug) => [...screenStops(slug), EXAMPLE_HEADING, ...EXPECTED_STOPS[slug]];
  // Positions as cursorBounds gives them, with spaces and commas, as in the
  // recordings (an earlier form of the judge took them as one word, and
  // read every recorded end row as malformed).
  const AT_BACK = '318, 411, 1011, 431';
  const AT_FORWARD = '318, 439, 1000, 459';
  const witnessOf = (stops, { back = stops.at(-2), forward = stops.at(-1), backAt = AT_BACK, forwardAt = AT_FORWARD } = {}) =>
    ({ back: { phrase: back, position: backAt }, forward: { phrase: forward, position: forwardAt } });
  const end = (slug, n, opts) => endRow(slug, n, witnessOf(whole(slug), opts));
  const section = (browser, rows) => [`## ${browser}`, '', '| Example | Spoken, in order |', '| --- | --- |', ...rows, ''];
  const rightRowsFor = (slug) => [row(slug, 1, whole(slug)), end(slug, 1)];
  const slugs = Object.keys(EXPECTED_STOPS);
  const rightRows = (skip = []) => slugs.filter((s) => !skip.includes(s)).flatMap(rightRowsFor);
  const doc = (chromium, webkit) => ['# S17: VoiceOver transcript (web)', '', ...section('chromium', chromium),
    ...section('webkit', webkit)].join('\n');
  const right = doc(rightRows(), rightRows());
  const first = slugs[0];
  const others = rightRows([first]);
  const short = (slug) => whole(slug).slice(0, 4);

  test('each made-up transcript gets its verdict', () => {
    const cases = [
      ['every browser and example once, each complete with its end witness', right, true],
      ['an example walked again after a walk cut short', doc(
        [row(first, 1, short(first), 'incomplete', 'cut short'), row(first, 2, whole(first)), end(first, 2), ...others],
        rightRows()), true],
      ['fourteen copies of one row', doc(Array(14).fill(row(first, 1, whole(first))), rightRows()), false],
      ['a row twice', doc([...rightRows(), rightRows()[0]], rightRows()), false],
      ['an example missing in one browser', doc(others, rightRows()), false],
      ['a browser missing', ['## chromium', '', ...rightRows()].join('\n'), false],
      ['an unknown example', doc([...rightRows(), row('bad-made-up', 1, whole(first))], rightRows()), false],
      ['an unknown browser', [right, ...section('firefox', rightRows())].join('\n'), false],
      ['a malformed row', doc([...rightRows(), '| `good-locale-walk-2` | no verdict |'], rightRows()), false],
      ['a row with no walk number', doc([...rightRows(), `| \`${first}\` | x (complete: y) |`], rightRows()), false],
      ['a walk recorded complete that judges wrong', doc(
        [row(first, 1, [...screenStops(first), EXAMPLE_HEADING, ...[...EXPECTED_STOPS[first]].reverse()]), end(first, 1),
          ...others], rightRows()), false],
      ['a walk recorded wrong', doc([row(first, 1, whole(first), 'wrong', 'x'), end(first, 1), ...others], rightRows()), false],
      ['a last walk recorded incomplete', doc([row(first, 1, short(first), 'incomplete', 'x'), ...others], rightRows()), false],
      ['a gap in the walks', doc([row(first, 1, short(first), 'incomplete', 'x'), row(first, 3, whole(first)), end(first, 3),
        ...others], rightRows()), false],
      ['four walks', doc([1, 2, 3].map((n) => row(first, n, short(first), 'incomplete', 'x'))
        .concat(row(first, 4, whole(first)), end(first, 4), others), rightRows()), false],
      ['a complete walk followed by another', doc([row(first, 1, whole(first), 'incomplete', 'x'), row(first, 2, whole(first)),
        end(first, 2), ...others], rightRows()), false],
      ['the screen\'s own stops left out of a row', doc([row(first, 1, EXPECTED_STOPS[first]), end(first, 1), ...others],
        rightRows()), false],
      ['a row of nothing', doc([row(first, 1, []), end(first, 1), ...others], rightRows()), false],
      ['an empty transcript', '', false],
      // The end witness.
      ['the last walk with no end witness', doc([row(first, 1, whole(first)), ...others], rightRows()), false],
      ['an end witness whose move back read the last stop', doc(
        [row(first, 1, whole(first)), end(first, 1, { back: whole(first).at(-1) }), ...others], rightRows()), false],
      ['an end witness whose move back read nothing', doc(
        [row(first, 1, whole(first)), end(first, 1, { back: '' }), ...others], rightRows()), false],
      ['an end witness whose move forward read another stop', doc(
        [row(first, 1, whole(first)), end(first, 1, { forward: whole(first).at(-2) }), ...others], rightRows()), false],
      ['an end witness read at one position both ways (a frozen capture)', doc(
        [row(first, 1, whole(first)), end(first, 1, { backAt: AT_FORWARD }), ...others], rightRows()), false],
      ['an end witness for a walk that was not the last', doc(
        [row(first, 1, short(first), 'incomplete', 'x'), end(first, 1), row(first, 2, whole(first)), end(first, 2), ...others],
        rightRows()), false],
      ['an end witness twice', doc([...rightRows(), end(first, 1)], rightRows()), false],
      ['an end witness for an example with no walk', doc([...rightRows(), end(first, 2)], rightRows()), false],
      ['every end row removed', doc(rightRows().filter((r) => !/-end`/.test(r)), rightRows().filter((r) => !/-end`/.test(r))), false],
      ['a row with an unresolved unchanged read in it', doc(
        [row(first, 1, [...whole(first).slice(0, 5), unresolvedText({ phrase: '', position: '1, 2, 3, 4' }),
          ...whole(first).slice(5)]), end(first, 1), ...others], rightRows()), false],
    ];
    const got = cases.map(([what, markdown]) => [what, judgeTranscript(markdown).ok]);
    expect(got).toEqual(cases.map(([what, , ok]) => [what, ok]));
  });
});

test.describe('collectWalk: the end only with its witness, on made-up screens', () => {
  // A made-up screen: `elements` in order, each a { phrase, position }; the
  // cursor starts before the first (at 'start'). `capture` reads the element
  // under the cursor, unless the capture is frozen from move `frozenAfter`
  // on (it then keeps the reading it had) or `blank` is set (an empty phrase
  // at the position it had).
  // An element with `stale: true` captures as the reading before it (the
  // previous bounds and phrase), one with `empty: true` as an empty phrase
  // at the previous bounds: an element the move reached whose capture did
  // not come back.
  const screen = (elements, { frozenAfter = Infinity, blank = false } = {}) => {
    let at = -1;
    let moves = 0;
    let held = null;
    const read = () => {
      if (at < 0) return { phrase: '', position: 'start' };
      const e = elements[at];
      if (e.stale && held) return held;
      if (e.empty && held) return { phrase: '', position: held.position };
      return { phrase: e.phrase, position: e.position };
    };
    return {
      next: async () => { moves++; at = Math.min(at + 1, elements.length - 1); },
      previous: async () => { moves++; at = Math.max(at - 1, 0); },
      capture: async () => {
        if (moves > frozenAfter) {
          if (blank) return { phrase: '', position: held.position };
          return held;
        }
        held = read();
        return held;
      },
      start: 'start',
    };
  };
  const els = (phrases) => phrases.map((phrase, i) => ({ phrase, position: `p${i}` }));
  const own = screenStops(slugs()[0]);
  function slugs() { return Object.keys(EXPECTED_STOPS); }
  const expected = EXPECTED_STOPS[slugs()[0]];
  const all = [...own, EXAMPLE_HEADING, ...expected];

  test('each made-up screen gets its verdict, and a reached end has its witness', async () => {
    const cases = [
      ['the whole screen, the end witnessed', els(all), {}, true, 'complete'],
      ['a capture frozen after the fifth move, the cursor going on to elements nobody reads', els(all),
        { frozenAfter: 5 }, false, 'wrong'],
      ['a capture frozen after a correct prefix, with trailing elements', els([...all, 'Extra 1', 'Extra 2']),
        { frozenAfter: all.length }, false, 'wrong'],
      ['empty phrases with frozen bounds from the fifth move', els(all), { frozenAfter: 5, blank: true }, false, 'wrong'],
      ['a screen whose last element is read twice: a stop too many, the end witnessed', els([...all, all.at(-1)]), {},
        true, 'wrong'],
      ['a wrong witness: the move back lands two elements back', els(all), { backBy: 2 }, false, 'wrong'],
      ['a stale read at an unexpected element in the middle', [...els(all).slice(0, 6), { phrase: 'Unexpected', position: 'px', stale: true },
        ...els(all).slice(6)], {}, true, 'incomplete'],
      ['an empty read at an unexpected element in the middle', [...els(all).slice(0, 6), { phrase: 'Unexpected', position: 'px', empty: true },
        ...els(all).slice(6)], {}, true, 'incomplete'],
    ];
    const got = [];
    for (const [what, elements, opts] of cases) {
      const s = screen(elements, opts);
      if (opts.backBy) {
        const { previous } = s;
        s.previous = async () => { for (let i = 0; i < opts.backBy; i++) await previous(); };
      }
      const walk = await collectWalk({ ...s, max: 60 });
      const judged = judgeCollectedWalk(walk, expected, own);
      got.push([what, walk.reachedEnd, judged.verdict]);
    }
    expect(got).toEqual(cases.map(([what, , , reached, verdict]) => [what, reached, verdict]));
  });

  test('the witness readings are recorded: back on the stop before the last, forward on the last', async () => {
    const walk = await collectWalk({ ...screen(els(all)), max: 60 });
    expect(walk.reachedEnd).toBe(true);
    expect(walk.witness).toEqual({
      back: { phrase: all.at(-2), position: `p${all.length - 2}` },
      forward: { phrase: all.at(-1), position: `p${all.length - 1}` },
    });
    expect(witnessText(walk.witness)).toBe(
      `back "${all.at(-2)}" at p${all.length - 2} / forward "${all.at(-1)}" at p${all.length - 1}`);
    expect(endRow('good-locale', 1, walk.witness)).toBe(`| \`good-locale-walk-1-end\` | ${witnessText(walk.witness)} |`);
  });

  test('an unresolved read is kept and shown in its place; an unchanged read followed by the true end is still the end', async () => {
    const withStale = [...els(all).slice(0, 6), { phrase: 'Unexpected', position: 'px', stale: true }, ...els(all).slice(6)];
    const walk = await collectWalk({ ...screen(withStale), max: 60 });
    expect(walk.unresolved).toEqual([{ after: 6, phrase: all[5], position: 'p5' }]);
    expect(walk.stops).toEqual(all);
    expect(walkRowStops(walk)).toEqual([...all.slice(0, 6), unresolvedText(walk.unresolved[0]), ...all.slice(6)]);
    expect(judgeCollectedWalk(walk, expected, own).verdict).toBe('incomplete');
    // Walked again up to three times, it never passes.
    let walked = 0;
    let latest;
    const result = await runWalks(async () => {
      walked++;
      latest = await collectWalk({ ...screen(withStale), max: 60 });
      return latest;
    }, () => judgeCollectedWalk(latest, expected, own));
    expect([result.verdict, walked]).toEqual(['incomplete', 3]);
    // The true end: the last stop, then two unchanged reads, settled by the
    // witness; no unresolved read.
    const right = await collectWalk({ ...screen(els(all)), max: 60 });
    expect(right.unresolved).toEqual([]);
    expect(right.reachedEnd).toBe(true);
    expect(judgeCollectedWalk(right, expected, own).verdict).toBe('complete');
    expect(walkRowStops(right)).toEqual(all);
  });

  test('a walk with fewer than two stops is not witnessed', async () => {
    const walk = await collectWalk({ ...screen(els(['Only'])), max: 10 });
    expect(walk.reachedEnd).toBe(false);
    expect(judgeCollectedWalk(walk, expected, own).verdict).toBe('wrong');
  });
});

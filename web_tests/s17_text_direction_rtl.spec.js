// L3 for S17 Text direction and RTL layout on web: the order of each
// example's elements in the page, which is the order a screen reader reads
// them in, at the default window and at a phone's width; Chromium's own
// accessibility tree in the same order; where the parts are on the screen
// (mirrored or not); the order Tab and Shift+Tab move in; what a click and
// the keys do; the text of the number in the page; the dir and lang
// attributes Flutter writes; and the VoiceOver judge on made-up walks.
// Spec: docs/specs/S17-text-direction-rtl.md. Runs against the release
// build in build/web.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { byId, technique } from './support/techniques.js';
import {
  ARABIC_NOTE, BROWSERS, EXAMPLE_HEADING, EXAMPLE_SCREENS, EXPECTED_STOPS, HELP_TEXT, NEXT, PHONE, PREVIOUS, STEPS,
  collectWalk, endRow, helpRole, judgeCollectedWalk, judgeExampleWalk, judgeTranscript, positionsRow, runWalks,
  screenStops, spokenRole, startRow, stopsOf, stopsText, transcriptRow, unresolvedRow, walkRowStops,
  witnessBackHolds, END_OF_GROUP, GROUP_END_EXAMPLES, judgeOptions, judgeWalk,
} from './vo/s17_vo_walks.js';
import { voiceOverRunning, withVoiceOverState } from './vo/s17_vo_state.js';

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

// Polled, never read once: after a click or a key, Flutter updates the count
// on a later frame, which on a busy machine can be seconds later. The bound
// is 10 s (it was 3 s when one run, right after a VoiceOver recording, failed
// once; the cause was not reproduced).
const expectCounts = (page, slug, expected) =>
  expect.poll(() => counts(page, slug), { timeout: 10000, intervals: [100, 250, 500] }).toEqual(expected);

/**
 * Waits until the button `name` of `slug` can take a click as Flutter
 * handles one: shown, with its name, and marked `flt-tappable`, which the
 * engine needs on the element a pointer lands on to turn the click into a
 * tap. The click itself is then sent once, never again.
 */
async function readyToClick(page, slug, name) {
  const button = byId(page, `s17-${slug}-${name}`);
  await expect(button).toBeVisible({ timeout: 10000 });
  await expect(button).toHaveAccessibleName(name === 'previous' ? PREVIOUS : NEXT);
  await expect(button).toHaveAttribute('flt-tappable', /.*/, { timeout: 10000 });
  return button;
}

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
        const button = await readyToClick(page, slug, name);
        await button.click();
        await expectCounts(page, slug, one);
      });

      test(`${slug}: a click from assistive technology on ${name} adds one to its own count`, async ({ page }) => {
        await open(page, slug);
        await expectCounts(page, slug, { previous: 0, next: 0 });
        const button = await readyToClick(page, slug, name);
        await button.dispatchEvent('click');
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

  // The principal's decision of 2026-12-03 on "end of group" (END_OF_GROUP in
  // s17_vo_walks.js) applies only where the example's last element is inside
  // a group on the web. Measured here for every example: the examples marked
  // (GROUP_END_EXAMPLES) are exactly those whose last element has a
  // role="group" ancestor.
  test('the last element of each example marked for "end of group" is inside a group', async ({ page }) => {
    const inGroup = [];
    for (const slug of Object.keys(EXPECTED_STOPS)) {
      await open(page, slug);
      const found = await page.evaluate((last) => {
        const host = document.querySelector('flt-semantics-host');
        const own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
        const matches = [...host.querySelectorAll('*')].filter((e) => (e.getAttribute('aria-label') || own(e)) === last);
        if (matches.length !== 1) return `found ${matches.length}`;
        for (let e = matches[0].parentElement; e && e !== host; e = e.parentElement) {
          if (e.getAttribute('role') === 'group') return true;
        }
        return false;
      }, EXPECTED_STOPS[slug].at(-1).replace(/ button$/, ''));
      expect(typeof found, `${slug}: ${found}`).toBe('boolean');
      if (found) inGroup.push(slug);
    }
    expect(inGroup.sort()).toEqual([...GROUP_END_EXAMPLES].sort());
  });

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
      // A walk that runs out of moves before an end is wrong for good
      // (judgeWalk, S17's rule since S12's fourth review).
      ['an empty walk cut short', [], false, 'wrong'],
      ['a walk cut short after the heading', screen(), false, 'wrong'],
      ['every stop read, but the end not reached', screen(...expected), false, 'wrong'],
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

  test('no screen reads one stop twice, so judgeWalk\'s first match across a gap is the only one', () => {
    // judgeWalk takes the first expected stop a reading matches across a
    // gap; S16's judge keeps every place the walk could be at. The two agree
    // when no stop of the whole screen repeats, as on every S17 screen.
    for (const slug of Object.keys(EXPECTED_STOPS)) {
      const whole = [...screenStops(slug), EXAMPLE_HEADING, ...EXPECTED_STOPS[slug]];
      expect(new Set(whole).size, slug).toBe(whole.length);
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
      ['a short walk, then a right one', [short, right], 'wrong', 1],
      ['three short walks', [short, short, short, right], 'wrong', 1],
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
    const emptyTitle = { stops: ['', ...own.slice(1), EXAMPLE_HEADING, ...expected], reachedEnd: true };
    const list = [emptyTitle, emptyTitle, { stops: screen(...expected), reachedEnd: true }];
    let i = 0;
    const logged = [];
    await runWalks(async () => list[i++], judge, { log: (n, stops, judged) => logged.push([n, judged.verdict]) });
    expect(logged).toEqual([[1, 'incomplete'], [2, 'incomplete'], [3, 'complete']]);
  });
});

// The web VoiceOver walk's collector (collectWalk) and the transcript judge
// (judgeTranscript), both built from S12's (web_tests/vo/s12_vo_walks.js,
// merged in #219) in
// web_tests/vo/s17_vo_walks.js, with S12's regression cases carried over to
// S17's screens. Positions are the cursor's bounds, as cursorBounds gives
// them, with spaces and commas.
const pos = (i) => `318, ${251 + 40 * i}, 1011, ${271 + 40 * i}`;
const POS_BACK = pos(90);
const POS_LAST = pos(91);
const POS_OTHER = pos(92);
// Where the walk starts: the Back button, at pos(-1).
const BACK = 'Back button';
const POS_START = pos(-1);

test.describe('the walk ends only with a witness that the cursor is at the last stop', () => {
  const slug = 'good-number';
  const whole = [...screenStops(slug), EXAMPLE_HEADING, ...EXPECTED_STOPS[slug]];
  const fake = (elements, { after = Infinity, capture = 'live', back = null, forward = null, lose = null } = {}) => {
    let at = -1;
    let moves = 0;
    let frozen = null;
    // 0 during the walk; 1 after the witness's move back; 2 after its move
    // forward again. The overrides apply to those two reads only.
    let witness = 0;
    const phraseAt = (i) => (i === -1 ? BACK : elements[i] ?? '');
    const live = () => ({ phrase: phraseAt(at), position: pos(at) });
    return {
      next: async () => { moves++; if (witness === 1) witness = 2; if (at < elements.length - 1) at++; },
      previous: async () => { moves++; witness = 1; if (at > 0) at--; },
      capture: async () => {
        if (moves > after && capture !== 'live') {
          frozen ??= { phrase: capture === 'empty' ? '' : elements[after - 1], position: pos(after - 1) };
          return frozen;
        }
        if (lose && witness === 0 && moves === lose.move) {
          // stale: the phrase and bounds before the move; empty: no phrase
          // at the old bounds; bounds: the new phrase at the old bounds.
          if (lose.as === 'bounds') return { phrase: phraseAt(at), position: pos(at - 1) };
          return { phrase: lose.as === 'empty' ? '' : phraseAt(at - 1), position: pos(at - 1) };
        }
        if (witness === 1 && back) return back;
        if (witness === 2 && forward) return forward;
        return live();
      },
    };
  };
  const run = (screen, max) => collectWalk({ ...screen, max });
  const judged = (walk) => judgeCollectedWalk(walk, EXPECTED_STOPS[slug], screenStops(slug)).verdict;

  test('every made-up walk ends, or fails, as its case says', async () => {
    const extra = [...whole, '3', 'Extra button'];
    const cases = [
      ['the whole screen, the witness right', await run(fake(whole)), 'complete'],
      ['the capture frozen after the last expected stop, while the cursor goes on through "3" and a button',
        await run(fake(extra, { after: whole.length, capture: 'frozen' })), 'wrong'],
      ['empty phrases with frozen bounds after the last expected stop',
        await run(fake(extra, { after: whole.length, capture: 'empty' })), 'wrong'],
      ['the move back reads another stop', await run(fake(whole, { back: { phrase: '3', position: POS_OTHER } })), 'wrong'],
      ['the move back reads the right words at the last stop\'s position',
        await run(fake(whole, { back: { phrase: whole.at(-2), position: pos(whole.length - 1) } })), 'wrong'],
      ['the move back reads an empty phrase', await run(fake(whole, { back: { phrase: '', position: POS_OTHER } })), 'wrong'],
      ['the move forward again reads another stop',
        await run(fake(whole, { forward: { phrase: 'Extra button', position: POS_OTHER } })), 'wrong'],
      ['the move forward again reads the last words elsewhere',
        await run(fake(whole, { forward: { phrase: whole.at(-1), position: POS_OTHER } })), 'wrong'],
      ['a walk that runs out of moves', await run(fake(whole), 3), 'wrong'],
      ['a screen of one stop', await run(fake([whole[0]])), 'wrong'],
    ];
    for (const [what, walk, verdict] of cases) {
      expect(judged(walk), `${what}: ${walk.problem ?? ''}`).toBe(verdict);
      if (what === 'a walk that runs out of moves') {
        expect([walk.reachedEnd, walk.problem], what).toEqual([false, null]);
        continue;
      }
      if (verdict === 'wrong') expect(walk.problem, what).toMatch(/^the end is not witnessed/);
      if (what !== 'a screen of one stop') expect(walk.stops, what).toEqual(whole);
    }
  });

  // S12's third review: an element after the Example heading whose move's
  // capture is lost (the heading's phrase and bounds again, or no phrase
  // at the heading's bounds), while every later capture and the witness are
  // live. The stops are then exactly the expected screen; only the
  // unresolved read shows an element went unrecorded.
  const screenOf = (s) => [...screenStops(s), EXAMPLE_HEADING, ...EXPECTED_STOPS[s]];
  const judgedAs = (s, walk) => judgeCollectedWalk(walk, EXPECTED_STOPS[s], screenStops(s)).verdict;
  const ex = 'good-locale';
  const exWhole = screenOf(ex);
  const heading = exWhole.indexOf(EXAMPLE_HEADING);
  const injected = [...exWhole.slice(0, heading + 1), 'Unexpected', ...exWhole.slice(heading + 1)];
  // The move that lands on element i (the first move lands on element 0).
  const moveOnto = (i) => i + 1;

  test('a lost capture mid-walk at an unexpected element is unresolved, and the walk is incomplete', async () => {
    for (const as of ['stale', 'empty']) {
      const walk = await run(fake(injected, { lose: { move: moveOnto(heading + 1), as } }));
      expect(walk.stops, as).toEqual(exWhole);
      expect(walk.reachedEnd, as).toBe(true);
      expect(walk.problem, as).toBeNull();
      // Without the unresolved read the stops would judge complete.
      expect(judgeExampleWalk(walk.stops, true, EXPECTED_STOPS[ex], screenStops(ex)).verdict, as).toBe('complete');
      const phrase = as === 'empty' ? '' : EXAMPLE_HEADING;
      expect(walk.unresolved, as).toEqual([{ after: heading + 1, phrase, position: pos(heading) }]);
      expect(judgedAs(ex, walk), as).toBe('incomplete');
      expect(unresolvedRow(ex, 1, walk.unresolved), as).toBe(
        `| \`${ex}-walk-1-unresolved\` | after stop ${heading + 1}: "${phrase}" at ${pos(heading)} |`);
    }
  });

  test('a lost capture on the right screen is unresolved too, so the walk is walked again, and never passes', async () => {
    // A step of good-locale lost: its stops lack an element, which alone
    // would judge wrong; the unresolved read makes it incomplete.
    const at = exWhole.indexOf(STEPS[1]);
    const walk = await run(fake(exWhole, { lose: { move: moveOnto(at) } }));
    expect(walk.unresolved).toEqual([{ after: at, phrase: exWhole[at - 1], position: pos(at - 1) }]);
    expect(walk.stops).toEqual(exWhole.filter((_, i) => i !== at));
    expect(walk.reachedEnd).toBe(true);
    expect(judgeExampleWalk(walk.stops, true, EXPECTED_STOPS[ex], screenStops(ex)).verdict).toBe('wrong');
    expect(judgedAs(ex, walk)).toBe('incomplete');
    let walked = 0;
    let latest;
    const result = await runWalks(async () => {
      walked++;
      latest = await run(fake(exWhole, { lose: { move: moveOnto(at) } }));
      return latest;
    }, () => judgeCollectedWalk(latest, EXPECTED_STOPS[ex], screenStops(ex)));
    expect([result.verdict, walked]).toEqual(['incomplete', 3]);
  });

  test('a lost capture of the stop before the last fails the witness, and is wrong for good', async () => {
    const walk = await run(fake(exWhole, { lose: { move: moveOnto(exWhole.length - 2) } }));
    expect(walk.unresolved).toHaveLength(1);
    expect(walk.problem).toMatch(/^the end is not witnessed: a move back read/);
    expect(judgedAs(ex, walk)).toBe('wrong');
  });

  test('an unchanged read at the true end is the end, through the witness', async () => {
    const walk = await run(fake(exWhole));
    expect(walk.reachedEnd).toBe(true);
    expect(walk.unresolved).toEqual([]);
    expect(unresolvedRow(ex, 1, walk.unresolved)).toBe(`| \`${ex}-walk-1-unresolved\` | none |`);
    expect(judgedAs(ex, walk)).toBe('complete');
    // A lost read mid-walk, then the true end: still the end, via the
    // witness, but the walk is incomplete.
    const lost = await run(fake(injected, { lose: { move: moveOnto(heading + 1) } }));
    expect(lost.reachedEnd).toBe(true);
    expect(lost.witness).toEqual({
      back: { phrase: exWhole.at(-2), position: pos(injected.length - 2) },
      forward: { phrase: exWhole.at(-1), position: pos(injected.length - 1) },
    });
    expect(judgedAs(ex, lost)).toBe('incomplete');
  });

  // S12's fourth review and S16's third (the same code was in S17): an
  // unresolved read made the walk incomplete before any stop was judged, so
  // a wrong reading before it was walked again and a clean second walk
  // passed. The stops are now judged across the gap (judgeWalk): each case
  // below is wrong for good, in the collector, in the retry loop (a clean
  // walk after it does not rescue it), and in the transcript judge (the
  // transcript test below).
  const otherTitle = screenStops('bad-fixed-direction')[0];
  const wrongTitle = [otherTitle, ...exWhole.slice(1)];
  const step = exWhole.indexOf(STEPS[1]);
  const REGRESSIONS = {
    'a wrong title, then one stale read': { elements: wrongTitle, lose: { move: moveOnto(step), as: 'stale' } },
    'a wrong title, then one empty read': { elements: wrongTitle, lose: { move: moveOnto(step), as: 'empty' } },
    'an extra stop before the lost read': {
      elements: [...exWhole.slice(0, heading + 1), 'Extra', ...exWhole.slice(heading + 1)],
      lose: { move: moveOnto(step + 1) },
    },
    'a wrong stop after the gap (two expected stops skipped)': {
      elements: exWhole.filter((_, i) => i !== step + 1),
      lose: { move: moveOnto(step) },
    },
  };
  // These stay incomplete: a correct prefix, one lost read, then the next
  // expected stop (the lost read was an element the screen should not
  // have, or one read twice: it cannot be told), or the one after it (the
  // lost read was the expected stop between).
  const STAY_INCOMPLETE = {
    'a correct prefix, one lost read, then expected[i + 1]': { elements: injected, lose: { move: moveOnto(heading + 1) } },
    'a correct prefix, one lost read, then expected[i + 2]': { elements: exWhole, lose: { move: moveOnto(step) } },
  };
  const walkOf = ({ elements, lose }) => run(fake(elements, { lose }));

  test('a wrong reading before or after a lost read is wrong for good, and a clean walk after it does not rescue it', async () => {
    for (const [what, made] of Object.entries(REGRESSIONS)) {
      const walk = await walkOf(made);
      expect(walk.unresolved, what).toHaveLength(1);
      expect([walk.reachedEnd, walk.problem], what).toEqual([true, null]);
      expect(judgedAs(ex, walk), what).toBe('wrong');
      let walked = 0;
      let latest;
      const result = await runWalks(async () => {
        walked++;
        latest = walked === 1 ? walk : await run(fake(exWhole));
        return latest;
      }, () => judgeCollectedWalk(latest, EXPECTED_STOPS[ex], screenStops(ex)));
      expect([what, result.verdict, walked]).toEqual([what, 'wrong', 1]);
    }
    for (const [what, made] of Object.entries(STAY_INCOMPLETE)) {
      const walk = await walkOf(made);
      expect(walk.unresolved, what).toHaveLength(1);
      expect(judgedAs(ex, walk), what).toBe('incomplete');
      let walked = 0;
      let latest;
      const result = await runWalks(async () => {
        walked++;
        latest = walked === 1 ? walk : await run(fake(exWhole));
        return latest;
      }, () => judgeCollectedWalk(latest, EXPECTED_STOPS[ex], screenStops(ex)));
      expect([what, result.verdict, walked]).toEqual([what, 'complete', 2]);
    }
  });

  // S16's fourth review: with no phrase captured before the first move, a
  // first reading at the start's bounds went to the unresolved reads
  // whatever its words, so a wrong title read at Back's stale bounds, then
  // the right stops and a valid witness, judged incomplete, and a clean
  // retry passed. The start is captured now, and a new phrase is a stop at
  // any bounds.
  test('the start is captured, and a first reading with new words at the start\'s bounds is a stop', async () => {
    const clean = await run(fake(exWhole));
    expect(clean.start).toEqual({ phrase: BACK, position: POS_START });
    const wrongFirst = await walkOf({ elements: wrongTitle, lose: { move: 1, as: 'bounds' } });
    expect(wrongFirst.unresolved).toEqual([]);
    expect(wrongFirst.stops).toEqual(wrongTitle);
    expect(wrongFirst.positions[0]).toBe(POS_START);
    expect([wrongFirst.reachedEnd, wrongFirst.problem]).toEqual([true, null]);
    expect(judgedAs(ex, wrongFirst)).toBe('wrong');
    // The same read, as the old collector recorded it (an unresolved read
    // after stop 0 with the wrong title's words), is judged as a stop too.
    const asRecorded = { ...wrongFirst, stops: wrongTitle.slice(1), positions: wrongFirst.positions.slice(1),
      unresolved: [{ after: 0, phrase: wrongTitle[0], position: POS_START }] };
    expect(judgedAs(ex, asRecorded)).toBe('wrong');
    let walked = 0;
    let latest;
    const result = await runWalks(async () => {
      walked++;
      latest = walked === 1 ? wrongFirst : await run(fake(exWhole));
      return latest;
    }, () => judgeCollectedWalk(latest, EXPECTED_STOPS[ex], screenStops(ex)));
    expect([result.verdict, walked]).toEqual(['wrong', 1]);
    // The right title at the start's bounds is a stop, and the walk complete.
    const rightFirst = await walkOf({ elements: exWhole, lose: { move: 1, as: 'bounds' } });
    expect([rightFirst.unresolved, judgedAs(ex, rightFirst)]).toEqual([[], 'complete']);
    // Back's own phrase again at its bounds is a lost read, a gap.
    const stale = await walkOf({ elements: exWhole, lose: { move: 1, as: 'stale' } });
    expect(stale.unresolved).toEqual([{ after: 0, phrase: BACK, position: POS_START }]);
    expect(judgedAs(ex, stale)).toBe('incomplete');
  });

  test('a walk exhausted at the move limit is wrong for good, and a clean walk after it does not rescue it', async () => {
    const exhausted = await run(fake(exWhole), 5);
    expect([exhausted.reachedEnd, exhausted.problem, exhausted.stops.length]).toEqual([false, null, 5]);
    expect(judgedAs(ex, exhausted)).toBe('wrong');
    let walked = 0;
    let latest;
    const result = await runWalks(async () => {
      walked++;
      latest = walked === 1 ? exhausted : await run(fake(exWhole));
      return latest;
    }, () => judgeCollectedWalk(latest, EXPECTED_STOPS[ex], screenStops(ex)));
    expect([result.verdict, walked]).toEqual(['wrong', 1]);
  });

  test('a help message is kept in the row as it was captured, with the positions that tie it to its stop', async () => {
    const BUTTON_HELP = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space.';
    const button = exWhole.indexOf(`${PREVIOUS} button`);
    const stops = [...exWhole.slice(0, button + 1), BUTTON_HELP, ...exWhole.slice(button + 1)];
    const positions = stops.map((_, i) => pos(i <= button ? i : i - 1));
    const walk = { stops, positions, reachedEnd: true, unresolved: [], problem: null, witness: null };
    expect(walkRowStops(walk)).toBe(stopsText(stops));
    expect(stopsOf(walkRowStops(walk))).toEqual(stops);
    expect(judgedAs(ex, walk)).toBe('complete');
    expect(positionsRow(ex, 1, positions)).toBe(`| \`${ex}-walk-1-positions\` | ${positions.join(' / ')} |`);
    // At a new position it is a stop of its own, and wrong.
    expect(judgedAs(ex, { ...walk, positions: stops.map((_, i) => pos(i)) })).toBe('wrong');
  });

  // The principal's decision of 2026-12-03: one final "end of group", after
  // the expected list, on a marked example, is recorded and not judged, with
  // its end witness (back the last expected stop at its recorded position,
  // forward "end of group"). Every other case stays wrong for good.
  test('"end of group" once, after the whole list, on a marked example, with its witness: recorded, not judged', async () => {
    const n = exWhole.length;
    const at = (stops) => stops.map((_, i) => pos(i));
    const witness = (stops, back = {}, forward = {}) => ({
      back: { phrase: stops.at(-2), position: pos(stops.length - 2), ...back },
      forward: { phrase: stops.at(-1), position: pos(stops.length - 1), ...forward },
    });
    const walkOf = (stops, extra = {}) => ({
      stops, positions: at(stops), reachedEnd: true, unresolved: [], problem: null, witness: witness(stops), ...extra,
    });
    const withEnd = [...exWhole, END_OF_GROUP];
    const judge = (w, marked = true) => judgeWalk(w, EXPECTED_STOPS[ex], screenStops(ex), { endOfGroup: marked }).verdict;
    const cases = [
      ['the list, then "end of group", its witness right', walkOf(withEnd), true, 'complete'],
      ['the list alone', walkOf(exWhole), true, 'complete'],
      ['the same on an example not marked', walkOf(withEnd), false, 'wrong'],
      ['another phrase after the list ("end of list")', walkOf([...exWhole, 'end of list']), true, 'wrong'],
      ['"end of group" twice', walkOf([...withEnd, END_OF_GROUP]), true, 'wrong'],
      ['"end of group" mid-walk', walkOf([...exWhole.slice(0, 5), END_OF_GROUP, ...exWhole.slice(5)]), true, 'wrong'],
      ['"end of group" with the last expected stop missing', walkOf([...exWhole.slice(0, -1), END_OF_GROUP]), true, 'wrong'],
      ['the witness back at another position than the last stop\'s recorded one',
        walkOf(withEnd, { witness: witness(withEnd, { position: POS_OTHER }) }), true, 'wrong'],
      ['the witness back reading VoiceOver\'s help instead', walkOf(withEnd, {
        witness: witness(withEnd, { phrase: 'You are currently on a group, inside of web content.' }) }), true, 'wrong'],
      ['the witness forward on another phrase',
        walkOf(withEnd, { witness: witness(withEnd, {}, { phrase: 'Next: 0' }) }), true, 'wrong'],
      ['the witness forward at another position', walkOf(withEnd, { witness: witness(withEnd, {}, { position: POS_OTHER }) }),
        true, 'wrong'],
      ['no witness', walkOf(withEnd, { witness: null }), true, 'wrong'],
      ['no positions', walkOf(withEnd, { positions: undefined }), true, 'wrong'],
      ['a lost read after "end of group"', walkOf(withEnd, { unresolved: [{ after: n + 1, phrase: '', position: pos(n) }] }),
        true, 'wrong'],
      ['a lost read mid-walk, then the list and "end of group"', walkOf(withEnd, {
        unresolved: [{ after: 4, phrase: '', position: pos(3) }] }), true, 'incomplete'],
    ];
    expect(cases.map(([what, w, marked]) => [what, judge(w, marked)])).toEqual(cases.map(([what, , , v]) => [what, v]));
    expect(judgeWalk(walkOf(withEnd), EXPECTED_STOPS[ex], screenStops(ex), { endOfGroup: true }).reason)
      .toMatch(/"end of group", recorded, not judged/);

    // The collector, on a screen that says "end of group" once after its
    // last element: its witness is the last count back and "end of group"
    // forward, and the walk judges complete on a marked example, wrong
    // otherwise; a clean walk after a wrong one does not rescue it.
    const walk = await run(fake(withEnd));
    expect(walk.stops).toEqual(withEnd);
    expect(walk.witness).toEqual({ back: { phrase: exWhole.at(-1), position: pos(n - 1) },
      forward: { phrase: END_OF_GROUP, position: pos(n) } });
    expect(judgeCollectedWalk(walk, EXPECTED_STOPS[ex], screenStops(ex), judgeOptions(ex)).verdict).toBe('complete');
    expect(judgeCollectedWalk(walk, EXPECTED_STOPS[ex], screenStops(ex)).verdict).toBe('wrong');
    const twice = await run(fake([...withEnd, END_OF_GROUP]));
    let walked = 0;
    let latest;
    const result = await runWalks(async () => {
      walked++;
      latest = walked === 1 ? twice : await run(fake(exWhole));
      return latest;
    }, () => judgeCollectedWalk(latest, EXPECTED_STOPS[ex], screenStops(ex), judgeOptions(ex)));
    expect([result.verdict, walked]).toEqual(['wrong', 1]);
  });

  test('the move back of the witness: the stop before the last, or VoiceOver\'s help about it at exactly its position', () => {
    // A made-up walk whose stop before the last is a button, so that its
    // help can tie to it; no S17 screen ends that way (main's
    // s12_vo_walks.js witnessBackHolds, the principal's decision of
    // 2026-11-28).
    const BUTTON_HELP = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space.';
    const IN_HELP = 'You are currently in a button.';
    const LIST_HELP = 'You are currently on a list, inside of web content.';
    const stops = [EXAMPLE_HEADING, `${NEXT} button`, 'Next: 0'];
    const positions = [pos(0), pos(1), pos(2)];
    const cases = [
      ['the stop before the last, at its position', { phrase: `${NEXT} button`, position: pos(1) }, true],
      ['the stop before the last, elsewhere but not at the last stop', { phrase: `${NEXT} button`, position: POS_OTHER }, true],
      ['its help, at exactly its recorded position', { phrase: BUTTON_HELP, position: pos(1) }, true],
      ['its help in VoiceOver\'s other wording, at its position', { phrase: IN_HELP, position: pos(1) }, true],
      ['its help at another position', { phrase: BUTTON_HELP, position: POS_OTHER }, false],
      ['help naming another role, at its position', { phrase: LIST_HELP, position: pos(1) }, false],
      ['the last stop again (a frozen capture)', { phrase: 'Next: 0', position: pos(2) }, false],
      ['an empty phrase', { phrase: '', position: pos(1) }, false],
      ['the right words at the last stop\'s position', { phrase: `${NEXT} button`, position: pos(2) }, false],
    ];
    expect(cases.map(([what, back]) => [what, witnessBackHolds(back, stops, positions)]))
      .toEqual(cases.map(([what, , holds]) => [what, holds]));
    // Without positions only the stop's own words can hold.
    expect(witnessBackHolds({ phrase: BUTTON_HELP, position: pos(1) }, stops, undefined)).toBe(false);
    // A count before the last, with no role, ties no help (S17's screens).
    const pager = [EXAMPLE_HEADING, 'Previous: 0', 'Next: 0'];
    expect(witnessBackHolds({ phrase: BUTTON_HELP, position: pos(1) }, pager, positions)).toBe(false);
    // A stop's "/" and "\" are escaped in its row and read back whole.
    expect(stopsOf(stopsText(['Rating: 3.4 / 5', 'a\\b', '']))).toEqual(['Rating: 3.4 / 5', 'a\\b', '']);
    expect(stopsText(['Rating: 3.4 / 5'])).toBe('Rating: 3.4 \\/ 5');
  });

  test('a frozen capture would pass without the witness, and the witness is recorded', async () => {
    const walk = await run(fake([...whole, '3', 'Extra button'], { after: whole.length, capture: 'frozen' }));
    expect(walk.stops).toEqual(whole);
    expect(judgeExampleWalk(walk.stops, true, EXPECTED_STOPS[slug], screenStops(slug)).verdict).toBe('complete');
    expect(walk.witness.back).toEqual({ phrase: whole.at(-1), position: pos(whole.length - 1) });
    expect(walk.problem).toMatch(/^the end is not witnessed/);
    const right = await run(fake(whole));
    expect(right.witness).toEqual({
      back: { phrase: whole.at(-2), position: pos(whole.length - 2) },
      forward: { phrase: whole.at(-1), position: pos(whole.length - 1) },
    });
    expect(endRow(slug, 1, right.witness)).toBe(
      `| \`${slug}-walk-1-end\` | back "${whole.at(-2)}" at ${pos(whole.length - 2)} / forward "${whole.at(-1)}" at ${pos(whole.length - 1)} |`);
    expect(stopsOf(walkRowStops(right))).toEqual(whole);
  });
});

// The committed web VoiceOver transcript, judged again from its rows alone
// (judgeTranscript): every browser and example exactly once, walks numbered
// from 1, no duplicate or malformed row, each walk judged on the stops it
// recorded and its positions (judgeWalk, the walk judge, help messages
// kept in the row and left out again by position), one positions row and
// one unresolved-reads row per walk, an end row on every walk that reached
// its end. The judge is tested first on made-up transcripts; each case is
// named.
test.describe('the committed web VoiceOver transcript is judged from its rows alone', () => {
  const walk = (slug) => [...screenStops(slug), EXAMPLE_HEADING, ...EXPECTED_STOPS[slug]];
  // An unchanged read after stop 3, the heading: its phrase and position.
  const LOST = [{ after: 3, phrase: EXAMPLE_HEADING, position: pos(2) }];
  const START = { phrase: BACK, position: POS_START };
  // One position per stop, the last one POS_LAST, as collectWalk records
  // them; the end witness reads the stop before the last at POS_BACK and the
  // last at POS_LAST.
  const positionsOf = (stops) => stops.map((_, i) => (i === stops.length - 1 ? POS_LAST : pos(i)));
  const witnessOf = (stops) => ({
    back: { phrase: stops.at(-2), position: POS_BACK }, forward: { phrase: stops.at(-1), position: POS_LAST },
  });
  const rows = (slug, n, stops, verdict, {
    end = witnessOf(stops), unresolved = [], positions = positionsOf(stops), start = START,
  } = {}) => [
    transcriptRow(slug, n, stops, verdict, 'x'),
    ...(start ? [startRow(slug, n, start)] : []),
    ...(positions ? [positionsRow(slug, n, positions)] : []),
    ...(end ? [endRow(slug, n, end)] : []),
    ...(unresolved ? [unresolvedRow(slug, n, unresolved)] : []),
  ].join('\n');
  const row = (slug, n, stops, verdict, end = true, unresolved = []) => rows(slug, n, stops, verdict, {
    end: end ? witnessOf(stops) : null, unresolved,
  });
  const withoutUnresolved = (slug, n, stops, verdict, end) => rows(slug, n, stops, verdict, {
    end: end ? witnessOf(stops) : null, unresolved: null,
  });
  const right = (slug) => row(slug, 1, walk(slug), 'complete');
  // A walk ending in `stops`, its witness as collectWalk records one after
  // "end of group": back the stop before the last at its recorded position,
  // forward the last at its own.
  const eogRows = (slug, stops) => rows(slug, 1, stops, 'complete', {
    end: { back: { phrase: stops.at(-2), position: positionsOf(stops).at(-2) },
      forward: { phrase: stops.at(-1), position: positionsOf(stops).at(-1) } },
  });
  // The result line tool/voiceover_web.py writes for a run that passed, every
  // browser and example pair once.
  const PAIRS = BROWSERS.length * Object.keys(EXPECTED_STOPS).length;
  const PASS = `Result: PASS (${PAIRS} passed (3.1m))`;
  const transcript = (sections, result = PASS) => [...(result === null ? [] : [result, '']), ...Object.entries(sections)
    .map(([b, rows]) => [`## ${b}`, '', '| Example | Spoken, in order |', '| --- | --- |', ...rows, ''].join('\n'))].join('\n');
  const all = () => Object.fromEntries(BROWSERS.map((b) => [b, Object.keys(EXPECTED_STOPS).map(right)]));

  // The regressions of the collector's tests above, as a first walk's rows
  // of good-locale: its stops, the gap after stop K (an unresolved read),
  // and its end witness.
  const gl = 'good-locale';
  const glWhole = walk(gl);
  const glStep = glWhole.indexOf(STEPS[1]);
  const glHeading = glWhole.indexOf(EXAMPLE_HEADING);
  const gap = (after, phrase = glWhole[after - 1]) => [{ after, phrase, position: pos(after - 1) }];
  const wrongTitled = [screenStops('bad-fixed-direction')[0], ...glWhole.slice(1)];
  const lostStep = (stops) => stops.filter((_, i) => i !== glStep);
  const REGRESSIONS = {
    'a wrong title, then one stale read': (n) => row(gl, n, lostStep(wrongTitled), 'incomplete', true, gap(glStep)),
    'a wrong title, then one empty read': (n) => row(gl, n, lostStep(wrongTitled), 'incomplete', true, gap(glStep, '')),
    'an extra stop before the lost read': (n) => row(gl, n,
      [...glWhole.slice(0, glHeading + 1), 'Extra', ...lostStep(glWhole).slice(glHeading + 1)],
      'incomplete', true, gap(glStep + 1, glWhole[glStep - 1])),
    'a wrong stop after the gap (two expected stops skipped)': (n) => row(gl, n,
      glWhole.filter((_, i) => i !== glStep && i !== glStep + 1), 'incomplete', true, gap(glStep)),
  };
  const STAY_INCOMPLETE = {
    'a correct prefix, one lost read, then expected[i + 1]': (n) => row(gl, n, glWhole, 'incomplete', true,
      gap(glHeading + 1)),
    'a correct prefix, one lost read, then expected[i + 2]': (n) => row(gl, n, lostStep(glWhole), 'incomplete', true,
      gap(glStep)),
  };
  // good-locale with a button's help message after "السابق button": at that
  // button's position (`tied`), or at a new one.
  const helpRows = (slug, tied) => {
    const HELP = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space.';
    const w = walk(slug);
    const button = w.indexOf(`${PREVIOUS} button`);
    const stops = [...w.slice(0, button + 1), HELP, ...w.slice(button + 1)];
    const positions = positionsOf(stops).map((p, i) => (tied && i === button + 1 ? pos(button) : p));
    return rows(slug, 1, stops, 'complete', { positions });
  };

  test('every made-up transcript is judged as its case says', () => {
    const slugs = Object.keys(EXPECTED_STOPS);
    expect(slugs[0]).toBe(gl);
    const first = right(slugs[0]);
    const withRows = (edit) => {
      const t = all();
      edit(t);
      return transcript(t);
    };
    const cases = [
      ['every browser and example once, each complete', transcript(all()), true],
      ['ten copies of the first Chromium row', transcript({ chromium: Array(5).fill(first), webkit: Array(5).fill(first) }), false],
      ['one example missing in WebKit', withRows((t) => t.webkit.pop()), false],
      ['a browser missing', transcript({ chromium: all().chromium }), false],
      ['an unknown browser added', withRows((t) => { t.firefox = [first]; }), false],
      ['a row repeated', withRows((t) => t.chromium.push(t.chromium[0])), false],
      ['a malformed row', withRows((t) => t.chromium.push('| `good-locale-walk-2` | no verdict |')), false],
      ['a row for an unknown example', withRows((t) => t.webkit.push(right('good-locale').replace(/good-locale/g, 'good-other'))), false],
      ['bad-fixed-direction\'s walk under bad-directionality-only\'s name', withRows((t) => {
        t.chromium[slugs.indexOf('bad-directionality-only')] = row('bad-directionality-only', 1, walk('bad-fixed-direction'), 'complete');
      }), false],
      ['a walk recorded after the heading only', withRows((t) => {
        t.webkit[0] = row(slugs[0], 1, EXPECTED_STOPS[slugs[0]], 'complete');
      }), false],
      ['a walk with no title', withRows((t) => {
        t.webkit[1] = row(slugs[1], 1, walk(slugs[1]).slice(1), 'complete');
      }), false],
      ['a walk whose title is an empty phrase', withRows((t) => {
        t.webkit[2] = row(slugs[2], 1, ['', ...walk(slugs[2]).slice(1)], 'complete');
      }), false],
      ['a last walk recorded wrong', withRows((t) => {
        t.chromium[0] = row(slugs[0], 1, walk(slugs[0]), 'wrong');
      }), false],
      ['a walk 2 with no walk 1', withRows((t) => {
        t.chromium[0] = row(slugs[0], 2, walk(slugs[0]), 'complete');
      }), false],
      ['an empty first walk walked again, then complete', withRows((t) => {
        t.chromium.splice(0, 1,
          row(slugs[0], 1, ['', ...walk(slugs[0]).slice(1)], 'incomplete'),
          row(slugs[0], 2, walk(slugs[0]), 'complete'));
      }), true],
      ['a wrong first walk followed by a complete one', withRows((t) => {
        t.chromium.splice(0, 1,
          row(slugs[0], 1, [...walk(slugs[0]), 'Extra'], 'incomplete'),
          row(slugs[0], 2, walk(slugs[0]), 'complete'));
      }), false],
      ['the steps read from the left in good-locale', withRows((t) => {
        t.chromium[0] = row(slugs[0], 1, walk('bad-fixed-direction').slice(0, 0).concat(
          [...screenStops(slugs[0]), EXAMPLE_HEADING, ...EXPECTED_STOPS['bad-fixed-direction']]), 'complete');
      }), false],
      // The end witness (collectWalk), as the transcript records it.
      ['a complete walk with no end witness row', withRows((t) => {
        t.chromium[0] = row(slugs[0], 1, walk(slugs[0]), 'complete', false);
      }), false],
      ['an end witness whose move back read the last stop again (a frozen capture)', withRows((t) => {
        const w = walk(slugs[0]);
        t.chromium[0] = rows(slugs[0], 1, w, 'complete', { end: { back: { phrase: w.at(-1), position: POS_LAST }, forward: { phrase: w.at(-1), position: POS_LAST } } });
      }), false],
      ['an end witness whose move back read the right words at the last position', withRows((t) => {
        const w = walk(slugs[1]);
        t.chromium[1] = rows(slugs[1], 1, w, 'complete', { end: { back: { phrase: w.at(-2), position: POS_LAST }, forward: { phrase: w.at(-1), position: POS_LAST } } });
      }), false],
      ['an end witness whose move back read an empty phrase', withRows((t) => {
        const w = walk(slugs[2]);
        t.webkit[2] = rows(slugs[2], 1, w, 'complete', { end: { back: { phrase: '', position: POS_BACK }, forward: { phrase: w.at(-1), position: POS_LAST } } });
      }), false],
      ['an end witness whose move forward read another stop', withRows((t) => {
        const w = walk(slugs[3]);
        t.webkit[3] = rows(slugs[3], 1, w, 'complete', { end: { back: { phrase: w.at(-2), position: POS_BACK }, forward: { phrase: 'Extra button', position: POS_OTHER } } });
      }), false],
      ['an end witness row twice', withRows((t) => {
        t.webkit[4] = `${t.webkit[4]}\n${t.webkit[4].split('\n').find((l) => /-walk-\d+-end` \|/.test(l))}`;
      }), false],
      // The unresolved reads (collectWalk), as the transcript records them.
      ['a last walk with an unresolved read', withRows((t) => {
        t.chromium[0] = row(slugs[0], 1, walk(slugs[0]), 'complete', true, LOST);
      }), false],
      ['a walk with no unresolved-reads row', withRows((t) => {
        t.chromium[1] = withoutUnresolved(slugs[1], 1, walk(slugs[1]), 'complete', true);
      }), false],
      ['a first walk with no unresolved-reads row, walked again', withRows((t) => {
        t.chromium.splice(0, 1,
          withoutUnresolved(slugs[0], 1, ['', ...walk(slugs[0]).slice(1)], 'incomplete', false),
          row(slugs[0], 2, walk(slugs[0]), 'complete'));
      }), false],
      ['a first walk with an unresolved read, recorded incomplete, its stops right across the gap, then complete',
        withRows((t) => {
          t.webkit.splice(0, 1,
            row(slugs[0], 1, walk(slugs[0]), 'incomplete', true, LOST),
            row(slugs[0], 2, walk(slugs[0]), 'complete'));
        }), true],
      ['a first walk with an unresolved read recorded complete, then complete', withRows((t) => {
        t.webkit.splice(0, 1,
          row(slugs[0], 1, walk(slugs[0]), 'complete', true, LOST),
          row(slugs[0], 2, walk(slugs[0]), 'complete'));
      }), false],
      ['an unresolved-reads row twice', withRows((t) => {
        t.webkit[4] = `${t.webkit[4]}\n${t.webkit[4].split('\n').at(-1)}`;
      }), false],
      ['an unresolved-reads row for a walk that is not there', withRows((t) => {
        t.webkit[4] = `${t.webkit[4]}\n${unresolvedRow(slugs[4], 2, [])}`;
      }), false],
      ['an empty transcript', '', false],
      // The overall result line (V12's check): exactly one, a pass, every pair.
      ['no result line', transcript(all(), null), false, /no result line/],
      ['a failed run, every walk complete (a fixture cleanup failed, say)',
        transcript(all(), `Result: FAIL (${PAIRS - 1} passed (3.1m); 1 failed)`), false, /the run failed/],
      ['a run with a flaky test', transcript(all(), `Result: PASS (${PAIRS - 1} passed (3.1m); 1 flaky)`), false,
        /not in the form the tool writes for a pass/],
      ['a pass that counts one test too few', transcript(all(), `Result: PASS (${PAIRS - 1} passed (3.1m))`), false,
        /where there are 10 browser and example pairs/],
      ['a pass that counts one test too many', transcript(all(), `Result: PASS (${PAIRS + 1} passed (3.1m))`), false,
        /where there are 10 browser and example pairs/],
      ['two result lines, both passes', `${PASS}\n${transcript(all())}`, false, /2 result lines/],
      ['a pass and a failure', `Result: FAIL (1 failed)\n${transcript(all())}`, false, /2 result lines/],
      ['a result line with no counts', transcript(all(), 'Result: PASS'), false, /not in the form/],
      // A "/" inside a stop is escaped in its row (stopsText), so a reading
      // with " / " stays one stop, and is judged as one.
      // "end of group" (the principal's decision of 2026-12-03).
      ['"end of group" once after the whole list, its witness right', withRows((t) => {
        t.chromium[0] = eogRows(slugs[0], [...walk(slugs[0]), END_OF_GROUP]);
      }), true],
      ['the same in every example and browser', transcript(Object.fromEntries(BROWSERS.map((b) => [b,
        Object.keys(EXPECTED_STOPS).map((x) => eogRows(x, [...walk(x), END_OF_GROUP]))]))), true],
      ['another phrase after the whole list', withRows((t) => {
        t.chromium[0] = eogRows(slugs[0], [...walk(slugs[0]), 'end of list']);
      }), false, /judges wrong/],
      ['"end of group" twice', withRows((t) => {
        t.chromium[0] = eogRows(slugs[0], [...walk(slugs[0]), END_OF_GROUP, END_OF_GROUP]);
      }), false, /judges wrong/],
      ['"end of group" mid-walk', withRows((t) => {
        const w = walk(slugs[0]);
        t.chromium[0] = eogRows(slugs[0], [...w.slice(0, 5), END_OF_GROUP, ...w.slice(5)]);
      }), false, /judges wrong/],
      ['"end of group" with its witness back at another position', withRows((t) => {
        const w = [...walk(slugs[0]), END_OF_GROUP];
        t.chromium[0] = rows(slugs[0], 1, w, 'complete', { end: { back: { phrase: w.at(-2), position: POS_BACK },
          forward: { phrase: END_OF_GROUP, position: POS_LAST } } });
      }), false, /judges wrong/],
      ['a stop with " / " in it, escaped, where the last count belongs', withRows((t) => {
        const w = [...walk(slugs[0]).slice(0, -1), 'Next: 0 / 1'];
        t.chromium[0] = row(slugs[0], 1, w, 'complete');
      }), false, /the last walk, 1, was recorded complete and judges wrong/],
      ['every end witness row removed', transcript(all()).split('\n').filter((l) => !/-walk-\d+-end` \|/.test(l)).join('\n'), false],
      ['every unresolved-reads row removed',
        transcript(all()).split('\n').filter((l) => !/-walk-\d+-unresolved` \|/.test(l)).join('\n'), false],
      ['an end witness row for a walk that is not there', withRows((t) => {
        t.webkit[4] = `${t.webkit[4]}\n${endRow(slugs[4], 2, { back: { phrase: 'a', position: POS_BACK }, forward: { phrase: 'b', position: POS_LAST } })}`;
      }), false],
      ['a stop past the end', withRows((t) => {
        t.webkit[3] = row(slugs[3], 1, [...walk(slugs[3]), ''], 'complete');
      }), false],
      // The positions row (the cursor's position at each stop).
      ['a walk with no positions row', withRows((t) => {
        t.chromium[0] = rows(slugs[0], 1, walk(slugs[0]), 'complete', { positions: null });
      }), false],
      ['a positions row with one position too few', withRows((t) => {
        t.chromium[0] = rows(slugs[0], 1, walk(slugs[0]), 'complete', { positions: positionsOf(walk(slugs[0])).slice(1) });
      }), false],
      ['a positions row twice', withRows((t) => {
        t.webkit[4] = `${t.webkit[4]}\n${t.webkit[4].split('\n').find((l) => /-walk-\d+-positions` \|/.test(l))}`;
      }), false],
      ['a positions row for a walk that is not there', withRows((t) => {
        t.webkit[4] = `${t.webkit[4]}\n${positionsRow(slugs[4], 2, ['1, 2, 3, 4'])}`;
      }), false],
      ['an end witness whose forward read is not at the last stop\'s recorded position', withRows((t) => {
        const w = walk(slugs[0]);
        t.chromium[0] = rows(slugs[0], 1, w, 'complete', { positions: w.map((_, i) => pos(i)) });
      }), false, /the end is not witnessed|judges wrong/],
      // The start row (S16's fourth review), and unresolved rows that are
      // not unchanged reads.
      ['a walk with no start row', withRows((t) => {
        t.chromium[0] = rows(slugs[0], 1, walk(slugs[0]), 'complete', { start: null });
      }), false, /walk 1 has no start row/],
      ['a start row twice', withRows((t) => {
        t.webkit[4] = `${t.webkit[4]}\n${t.webkit[4].split('\n').find((l) => /-walk-\d+-start` \|/.test(l))}`;
      }), false],
      ['a wrong title read at the start\'s bounds, recorded as an unresolved read, then a complete walk', withRows((t) => {
        t.chromium.splice(0, 1,
          rows(gl, 1, glWhole.slice(1), 'incomplete', {
            positions: positionsOf(glWhole).slice(1),
            unresolved: [{ after: 0, phrase: screenStops('bad-fixed-direction')[0], position: POS_START }],
          }),
          row(gl, 2, glWhole, 'complete'));
      }), false, /those words hide a stop.*walk 1, before the last, was recorded incomplete and judges wrong/],
      ['Back\'s phrase again at the start\'s bounds, an unresolved read, then a complete walk', withRows((t) => {
        t.chromium.splice(0, 1,
          rows(gl, 1, glWhole.slice(1), 'incomplete', {
            positions: positionsOf(glWhole).slice(1), unresolved: [{ after: 0, ...START }],
          }),
          row(gl, 2, glWhole, 'complete'));
      }), true],
      ['an unresolved read with words other than the stop before it, mid-walk, then a complete walk', withRows((t) => {
        t.chromium.splice(0, 1, row(gl, 1, glWhole, 'incomplete', true, gap(glStep, 'Extra')), row(gl, 2, glWhole, 'complete'));
      }), false, /those words hide a stop.*walk 1, before the last, was recorded incomplete and judges wrong/],
      ['an unresolved read with the next stop\'s words on a last walk, recorded complete', withRows((t) => {
        t.chromium[0] = row(gl, 1, lostStep(glWhole), 'complete', true, gap(glStep, glWhole[glStep]));
      }), false, /those words hide a stop/],
      ['a position that is not cursor bounds', withRows((t) => {
        t.chromium[0] = rows(gl, 1, glWhole, 'complete', { start: { phrase: '', position: 'Back' } });
      }), false, /not cursor bounds/],
      ['an unresolved read away from the position before it', withRows((t) => {
        t.chromium.splice(0, 1,
          row(gl, 1, lostStep(glWhole), 'incomplete', true, [{ after: glStep, phrase: '', position: POS_OTHER }]),
          row(gl, 2, glWhole, 'complete'));
      }), false, /not an unchanged one/],
      ['an unresolved read after a stop the walk does not have', withRows((t) => {
        t.chromium.splice(0, 1,
          row(gl, 1, glWhole, 'incomplete', true, [{ after: glWhole.length + 1, phrase: '', position: POS_LAST }]),
          row(gl, 2, glWhole, 'complete'));
      }), false, /not an unchanged one/],
      // Help messages stay in the row, as captured; the positions row ties
      // them to their stop, as the walk judge did (helpAfterStop).
      ['a help message kept in the row, at the position of the button before it', withRows((t) => {
        t.chromium[0] = helpRows(slugs[0], true);
      }), true],
      ['the same help message at a new position', withRows((t) => {
        t.chromium[0] = helpRows(slugs[0], false);
      }), false, /the last walk, 1, was recorded complete and judges wrong/],
      // S12's fourth review and S16's third: a wrong reading with a lost
      // read is wrong for good; a clean walk after it does not rescue it.
      ...Object.keys(REGRESSIONS).map((what) => [`${what}, then a complete walk`, withRows((t) => {
        t.chromium.splice(0, 1, REGRESSIONS[what](1), row(slugs[0], 2, walk(slugs[0]), 'complete'));
      }), false, /walk 1, before the last, was recorded incomplete and judges wrong/]),
      ['a walk exhausted at the move limit, recorded incomplete, then a complete walk', withRows((t) => {
        t.chromium.splice(0, 1,
          row(slugs[0], 1, walk(slugs[0]).slice(0, 5), 'incomplete', false),
          row(slugs[0], 2, walk(slugs[0]), 'complete'));
      }), false, /walk 1, before the last, was recorded incomplete and judges wrong/],
      ['a walk exhausted at the move limit, recorded wrong, then a complete walk', withRows((t) => {
        t.chromium.splice(0, 1,
          row(slugs[0], 1, walk(slugs[0]).slice(0, 5), 'wrong', false),
          row(slugs[0], 2, walk(slugs[0]), 'complete'));
      }), false, /walk 1, before the last, was recorded wrong and judges wrong/],
      ...Object.keys(STAY_INCOMPLETE).map((what) => [`${what}, recorded incomplete, then a complete walk`, withRows((t) => {
        t.chromium.splice(0, 1, STAY_INCOMPLETE[what](1), row(slugs[0], 2, walk(slugs[0]), 'complete'));
      }), true]),
      ...Object.keys(STAY_INCOMPLETE).map((what) => [`${what}, as the last walk`, withRows((t) => {
        t.chromium[0] = STAY_INCOMPLETE[what](1).replace('(incomplete:', '(complete:');
      }), false, /the last walk, 1, was recorded complete and judges incomplete/]),
    ];
    // A case may name why it fails: the problem it must be failed for.
    for (const [what, text, passes, because] of cases) {
      const problems = judgeTranscript(text);
      expect(problems.length === 0, `${what}: ${problems.join('; ') || 'no problems'}`).toBe(passes);
      if (because) expect(problems.join('; '), what).toMatch(because);
    }
  });

  // The sixth recording (2026-12-03), kept as a probe file: two Chromium
  // walks read "end of group" after the whole list, and were recorded wrong.
  // With the principal's decision they judge complete; the transcript still
  // fails, for its failed run and for the two walks recorded wrong.
  test('the sixth recording, which failed on "end of group", judges each walk as the decision says', () => {
    const round6 = readFileSync(new URL('../docs/evidence/probes/s17/voiceover-web-round6-fail.md.txt', import.meta.url), 'utf8');
    expect(round6.match(/end of group/g)).toHaveLength(6);
    expect(judgeTranscript(round6)).toEqual([
      'the run failed: Result: FAIL (2 failed; 8 passed (2.7m))',
      'chromium good-locale: the last walk, 1, was recorded wrong and judges complete',
      'chromium bad-directionality-only: the last walk, 1, was recorded wrong and judges complete',
    ]);
  });

  // Always judged, never skipped: a transcript recorded under older rules,
  // or with rows removed, fails here.
  const committed = readFileSync(new URL('../docs/evidence/S17/voiceover-web.md', import.meta.url), 'utf8');
  test('the committed transcript (docs/evidence/S17/voiceover-web.md) is right', () => {
    expect(judgeTranscript(committed)).toEqual([]);
    const walks = committed.split('\n').filter((l) => /^\| `[a-z-]+-walk-\d+` \|/.test(l));
    const unresolved = committed.split('\n').filter((l) => /^\| `[a-z-]+-walk-\d+-unresolved` \|/.test(l));
    expect(unresolved).toHaveLength(walks.length);
    const positions = committed.split('\n').filter((l) => /^\| `[a-z-]+-walk-\d+-positions` \|/.test(l));
    expect(positions).toHaveLength(walks.length);
    const starts = committed.split('\n').filter((l) => /^\| `[a-z-]+-walk-\d+-start` \|/.test(l));
    expect(starts).toHaveLength(walks.length);
    const ends = committed.split('\n').filter((l) => /^\| `[a-z-]+-walk-\d+-end` \|/.test(l));
    expect(ends.length).toBeGreaterThanOrEqual(BROWSERS.length * Object.keys(EXPECTED_STOPS).length);
    for (const line of ends) expect(line, line).toMatch(/ at \d+, \d+, \d+, \d+ \/ forward ".*" at \d+, \d+, \d+, \d+ \|$/);
  });
});

// The web VoiceOver fixture's keeping of the Mac's VoiceOver state
// (withVoiceOverState in web_tests/vo/s17_vo_state.js, V12's), on doubles:
// a made-up VoiceOver whose process state is a variable, and whose start,
// stop, restart and quit do what each case says. No VoiceOver is started.
test.describe('the web VoiceOver fixture puts the Mac\'s VoiceOver back as it found it, and fails if it cannot', () => {
  /** A made-up Mac: `on` is whether a VoiceOver process is running. */
  function mac({ on, startFails = false, walkFails = false, stopFails = false, stopLeavesOn = false,
    stopRestoresUser = true, restartFails = false, quitFails = false, readFails = false } = {}) {
    const m = { on, calls: [], lines: [] };
    let userQuit = false;
    m.isRunning = () => {
      if (readFails) throw new Error("VoiceOver's state could not be read (pgrep -x VoiceOver: 2)");
      return m.on;
    };
    m.start = async () => {
      m.calls.push('start');
      if (startFails) throw new Error('start failed');
      if (m.on) userQuit = true; // as Guidepup quits the user's own VoiceOver
      m.on = true;
    };
    m.use = async () => {
      m.calls.push('walk');
      if (walkFails) throw new Error('the walk read a wrong stop');
    };
    m.stop = async () => {
      m.calls.push('stop');
      if (stopFails) throw new Error('stop failed');
      if (!stopLeavesOn) m.on = userQuit && stopRestoresUser;
    };
    m.restart = async () => { m.calls.push('restart'); if (restartFails) throw new Error('restart failed'); m.on = true; };
    m.quit = async () => { m.calls.push('quit'); if (!quitFails) m.on = false; };
    m.run = () => withVoiceOverState({
      isRunning: m.isRunning, start: m.start, use: m.use, stop: m.stop, restart: m.restart, quit: m.quit,
      wait: async () => m.isRunning(), log: (l) => m.lines.push(l),
    });
    return m;
  }

  test('found off, a walk that passed: off again, no error', async () => {
    const m = mac({ on: false });
    expect(await m.run()).toBe(false);
    expect(m.on).toBe(false);
    expect(m.calls).toEqual(['start', 'walk', 'stop']);
    expect(m.lines).toEqual(['found off', 'left off']);
  });

  test('found on: on again, by Guidepup\'s restore or, failing that, a restart here', async () => {
    const restored = mac({ on: true });
    expect(await restored.run()).toBe(true);
    expect([restored.on, restored.calls]).toEqual([true, ['start', 'walk', 'stop']]);
    const restarted = mac({ on: true, stopRestoresUser: false });
    expect(await restarted.run()).toBe(true);
    expect([restarted.on, restarted.calls]).toEqual([true, ['start', 'walk', 'stop', 'restart']]);
  });

  test('every failure fails the test, with VoiceOver put back where it can be', async () => {
    const walkFails = mac({ on: false, walkFails: true });
    await expect(walkFails.run()).rejects.toThrow(/the walk: the walk read a wrong stop/);
    expect(walkFails.on).toBe(false);
    const stopFails = mac({ on: false, stopFails: true });
    await expect(stopFails.run()).rejects.toThrow(/VoiceOver's stop failed: stop failed/);
    expect([stopFails.calls, stopFails.on]).toEqual([['start', 'walk', 'stop', 'quit'], false]);
    const leavesOn = mac({ on: false, stopLeavesOn: true });
    expect(await leavesOn.run()).toBe(false);
    expect(leavesOn.calls).toEqual(['start', 'walk', 'stop', 'quit']);
    const notRestarted = mac({ on: true, stopRestoresUser: false, restartFails: true });
    await expect(notRestarted.run()).rejects.toThrow(/VoiceOver not put back on: restart failed/);
    const notQuit = mac({ on: false, stopLeavesOn: true, quitFails: true });
    await expect(notQuit.run()).rejects.toThrow(/VoiceOver not put back: found off, left on/);
    const all = mac({ on: false, walkFails: true, stopFails: true, quitFails: true });
    await expect(all.run()).rejects.toThrow(
      /the walk: the walk read a wrong stop; VoiceOver's stop failed: stop failed; VoiceOver not put back: found off, left on/);
    const startFails = mac({ on: false, startFails: true });
    await expect(startFails.run()).rejects.toThrow(/the walk: start failed/);
    expect([startFails.calls, startFails.on]).toEqual([['start', 'stop'], false]);
    const unread = mac({ on: false, readFails: true });
    await expect(unread.run()).rejects.toThrow(/could not be read/);
    expect(unread.calls).toEqual([]);
  });

  test('the independent read is pgrep -x VoiceOver: running, not running, and no answer', () => {
    const calls = [];
    const exec = (status) => (file, args) => {
      calls.push([file, ...args].join(' '));
      if (status === 0) return '';
      const e = new Error('exit'); e.status = status; throw e;
    };
    expect(voiceOverRunning(exec(0))).toBe(true);
    expect(voiceOverRunning(exec(1))).toBe(false);
    expect(() => voiceOverRunning(exec(2))).toThrow(/could not be read/);
    expect(calls[0]).toBe('/usr/bin/pgrep -x VoiceOver');
  });
});

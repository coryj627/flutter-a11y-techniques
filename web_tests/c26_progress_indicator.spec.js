// L3 for C26 Progress indicator on web: what the browser's accessibility
// tree exposes for each example's indicator, at rest and while its task
// runs; what Flutter writes to its announcement elements; and where Tab
// goes. Spec: docs/specs/C26-progress-indicator.md. Runs against the
// release build in build/web.
//
// Flutter writes an announcement to `flt-announcement-polite` and empties
// it 300 ms later, so every value it is given is recorded with a
// MutationObserver from before the button is pressed (I12's recorder).
import { test, expect } from '@playwright/test';
import { byId, tabTo, technique } from './support/techniques.js';
import {
  EXAMPLE_HEADING, EXAMPLE_SCREENS, GROUP_END_EXAMPLES, INDICATOR_WORDS, SPINNER_MS, SPINNER_READINGS, WALKS,
  judgeExampleWalk, judgeOptions, judgeSpinnerPassedOver, judgeSpinnerReading, judgeSpinnerRow, judgeWalkOf, runWalks,
  screenStops, walkRecord,
} from './vo/c26_vo_walks.js';
import { END_OF_GROUP, GROUP_END_NOTE, witnessText } from './vo/vo_logic.js';

const status = (page, slug) => byId(page, `c26-${slug}-status`);
const { open } = technique('C26', { ready: status, settle: 900 });

const start = (page, slug) => byId(page, `c26-${slug}-start`);
const BAR = {
  'good-linear': 'c26-good-linear-bar',
  'bad-no-label': 'c26-bad-no-label-bar',
  'bad-silent-end': 'c26-bad-silent-end-bar',
  'bad-cupertino-bar': 'c26-bad-cupertino-bar-bar',
};
const SPINNER = {
  'bad-no-role': 'c26-bad-no-role-spinner',
  'bad-cupertino-no-role': 'c26-bad-cupertino-no-role-spinner',
  'bad-adaptive': 'c26-bad-adaptive-spinner',
};
const UPLOAD = ['Not started', 'Upload started', 'Half uploaded', 'Upload complete'];
const LOAD = ['Inbox not loaded', 'Loading started', 'Inbox loaded'];

/** Starts recording every value Flutter writes to its announcement elements. */
async function record(page) {
  await page.evaluate(() => {
    window.announced = [];
    for (const politeness of ['polite', 'assertive']) {
      const element = document.querySelector(`flt-announcement-${politeness}`);
      new MutationObserver(() => {
        const text = element.textContent.replace(/ /g, ' ').trim();
        if (text) window.announced.push(`${politeness}: ${text}`);
      }).observe(element, { childList: true, characterData: true, subtree: true });
    }
  });
}

const announced = (page) => page.evaluate(() => window.announced);

/** The element's role, accessible name, and value attributes, as Chromium computes the name. */
async function exposed(page, context, locator) {
  const attrs = await locator.evaluate((e) => ({
    role: e.getAttribute('role'),
    label: e.getAttribute('aria-label'),
    now: e.getAttribute('aria-valuenow'),
    min: e.getAttribute('aria-valuemin'),
    max: e.getAttribute('aria-valuemax'),
    text: e.getAttribute('aria-valuetext'),
    tabindex: e.getAttribute('tabindex'),
  }));
  return attrs;
}

/** Chromium's own accessibility nodes whose role is progressbar, with their names and values. */
async function chromiumProgressBars(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  return nodes.filter((n) => !n.ignored && n.role?.value === 'progressbar')
    .map((n) => ({ name: n.name?.value ?? '', value: String(n.value?.value ?? '') }));
}

/** Chromium's own accessibility nodes named `name`, not ignored and not text, with their roles and child counts. */
async function chromiumNamed(page, name) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  return nodes.filter((n) => !n.ignored && n.name?.value === name && !['StaticText', 'InlineTextBox'].includes(n.role?.value))
    .map((n) => ({ role: n.role?.value, children: (n.childIds || []).length }));
}

/** Opens `slug`, records announcements, and presses its button with Enter after a Tab to it. */
async function openAndStart(page, slug) {
  await open(page, slug);
  await record(page);
  expect(await tabTo(page, start(page, slug))).toBe(true);
  await page.keyboard.press('Enter');
}

test.describe('good-linear', () => {
  test('the bar is a progress bar named by the words above it, its value the percentage at each step', async ({ page, context }) => {
    await open(page, 'good-linear');
    const bar = byId(page, BAR['good-linear']);
    expect(await exposed(page, context, bar)).toEqual({
      role: 'progressbar', label: 'Report upload 0', now: '0', min: '0', max: '100', text: null, tabindex: null,
    });
    // The value is appended to the name on the web (FL-037).
    await expect(bar).toHaveAccessibleName('Report upload 0');
    expect(await chromiumProgressBars(page)).toEqual([{ name: 'Report upload 0', value: '0' }]);
    // The words above the bar are not a stop of their own.
    await expect(page.getByText('Report upload', { exact: true })).toHaveCount(0);
    await openAndStart(page, 'good-linear');
    const seen = [];
    for (const now of ['25', '50', '75', '100']) {
      await expect(bar).toHaveAttribute('aria-valuenow', now, { timeout: 3000 });
      seen.push(now);
    }
    expect(seen).toEqual(['25', '50', '75', '100']);
    await expect(bar).toHaveAccessibleName('Report upload 100');
  });

  test('the start, the halfway point, and the end are announced politely, once each, and DOM focus stays on the button', async ({ page }) => {
    await openAndStart(page, 'good-linear');
    await expect(status(page, 'good-linear')).toHaveText('Upload complete', { timeout: 8000 });
    await page.waitForTimeout(1000);
    expect(await announced(page)).toEqual(UPLOAD.slice(1).map((t) => `polite: ${t}`));
    expect(await start(page, 'good-linear').evaluate((e) => e === document.activeElement)).toBe(true);
  });
});

for (const slug of ['bad-no-role', 'bad-cupertino-no-role']) {
  test.describe(slug, () => {
    test('the spinner is there only while loading, named "Loading inbox", with no role and no value', async ({ page, context }) => {
      await open(page, slug);
      const spinner = byId(page, SPINNER[slug]);
      await expect(spinner).toHaveCount(0);
      await openAndStart(page, slug);
      await expect(spinner).toHaveCount(1, { timeout: 3000 });
      if (slug === 'bad-no-role') {
        // Material's spinner: a plain element named by aria-label (FL-256).
        expect(await exposed(page, context, spinner)).toEqual({
          role: null, label: 'Loading inbox', now: null, min: null, max: null, text: null, tabindex: null,
        });
        await expect(spinner).toHaveAccessibleName('Loading inbox');
        // Chromium's own node: "generic", named, with no children, which
        // VoiceOver in WebKit read "Loading inbox empty group" (the VoiceOver
        // spec, SPINNER_READINGS).
        expect(await chromiumNamed(page, 'Loading inbox')).toEqual([{ role: 'generic', children: 0 }]);
      } else {
        // Semantics(label:) round a CupertinoActivityIndicator: text.
        expect(await exposed(page, context, spinner)).toEqual({
          role: null, label: null, now: null, min: null, max: null, text: null, tabindex: null,
        });
        await expect(spinner).toHaveText('Loading inbox');
      }
      expect(await chromiumProgressBars(page)).toEqual([]);
      await expect(status(page, slug)).toHaveText('Inbox loaded', { timeout: 8000 });
      await expect(spinner).toHaveCount(0);
    });

    test('the start and the end of loading are announced politely, and DOM focus stays on the button', async ({ page }) => {
      await openAndStart(page, slug);
      await expect(status(page, slug)).toHaveText('Inbox loaded', { timeout: 8000 });
      await page.waitForTimeout(1000);
      expect(await announced(page)).toEqual(['polite: Loading started', 'polite: Inbox loaded']);
      expect(await start(page, slug).evaluate((e) => e === document.activeElement)).toBe(true);
    });
  });
}

for (const slug of ['good-linear', 'bad-no-role', 'bad-cupertino-no-role']) {
  test(`${slug}: Tab goes Back, the button, and out of the view; never to the indicator, while it runs too`, async ({ page }) => {
    await openAndStart(page, slug);
    await page.waitForTimeout(1200);
    const indicator = byId(page, BAR[slug] ?? SPINNER[slug]);
    await expect(indicator).toHaveCount(1);
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(150);
    const stops = [];
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(150);
      stops.push(await page.evaluate((id) => {
        const a = document.activeElement;
        if (a?.closest(`[flt-semantics-identifier="${id}"]`)) return 'indicator';
        if (a?.closest('[flt-semantics-identifier$="-start"]')) return 'button';
        return a?.textContent?.trim() === 'Back' ? 'Back' : 'other';
      }, BAR[slug] ?? SPINNER[slug]));
    }
    // From Back: the button, then out of Flutter's view (FL-421), then Back.
    expect(stops).not.toContain('indicator');
    expect(stops[0]).toBe('button');
    expect(await indicator.evaluate((e) => e.getAttribute('tabindex'))).toBeNull();
  });
}

test.describe('bad examples have their defect', () => {
  test('bad-no-label: the bar is named by its value alone; good-linear\'s is named', async ({ page, context }) => {
    await open(page, 'bad-no-label');
    const bar = byId(page, BAR['bad-no-label']);
    expect(await exposed(page, context, bar)).toEqual({
      role: 'progressbar', label: '0', now: '0', min: '0', max: '100', text: null, tabindex: null,
    });
    await expect(bar).toHaveAccessibleName('0');
    // The words are text of their own, outside the bar.
    await expect(page.getByText('Report upload', { exact: true })).toHaveCount(1);
    expect(await bar.evaluate((e) => e.textContent.includes('Report upload'))).toBe(false);
    await open(page, 'good-linear');
    await expect(byId(page, BAR['good-linear'])).toHaveAccessibleName('Report upload 0');
  });

  test('bad-silent-end: nothing is announced, while good-linear\'s end is, by the same recorder', async ({ page }) => {
    await openAndStart(page, 'bad-silent-end');
    await expect(status(page, 'bad-silent-end')).toHaveText('Upload complete', { timeout: 8000 });
    await expect(byId(page, BAR['bad-silent-end'])).toHaveAttribute('aria-valuenow', '100');
    await page.waitForTimeout(1000);
    expect(await announced(page)).toEqual([]);
    expect(await page.locator('flt-semantics-host [aria-live]').count()).toBe(0);
    await openAndStart(page, 'good-linear');
    await expect(status(page, 'good-linear')).toHaveText('Upload complete', { timeout: 8000 });
    await page.waitForTimeout(600);
    expect(await announced(page)).toContain('polite: Upload complete');
  });

  test('bad-cupertino-bar: the bar has no role, no name, and no value, at rest and while running', async ({ page, context }) => {
    await open(page, 'bad-cupertino-bar');
    const bar = byId(page, BAR['bad-cupertino-bar']);
    const nothing = { role: null, label: null, now: null, min: null, max: null, text: null, tabindex: null };
    expect(await exposed(page, context, bar)).toEqual(nothing);
    await expect(bar).toHaveText('');
    await openAndStart(page, 'bad-cupertino-bar');
    await expect(status(page, 'bad-cupertino-bar')).toHaveText('Half uploaded', { timeout: 4000 });
    expect(await exposed(page, context, bar)).toEqual(nothing);
    await expect(bar).toHaveText('');
    expect(await chromiumProgressBars(page)).toEqual([]);
  });
});

// bad-adaptive's defect depends on the operating system the page reports:
// Flutter takes the platform from `navigator.platform`, and a Mac's makes
// the theme's platform macOS, where CircularProgressIndicator.adaptive
// draws Cupertino's spinner and drops its label (FL-257). CI runs on
// Linux, so each test sets the platform with Chromium's own override
// before the page loads.
async function asPlatform(page, platform) {
  const cdp = await page.context().newCDPSession(page);
  const userAgent = await page.evaluate(() => navigator.userAgent);
  await cdp.send('Emulation.setUserAgentOverride', { userAgent, platform });
  return cdp;
}

test.describe('bad-adaptive', () => {
  test('in a browser on a Mac the spinner exposes nothing; bad-no-role in the same page is named', async ({ page, context }) => {
    await page.goto('about:blank');
    await asPlatform(page, 'MacIntel');
    await openAndStart(page, 'bad-adaptive');
    expect(await page.evaluate(() => navigator.platform)).toBe('MacIntel');
    const spinner = byId(page, SPINNER['bad-adaptive']);
    await expect(spinner).toHaveCount(1, { timeout: 3000 });
    expect(await exposed(page, context, spinner)).toEqual({
      role: null, label: null, now: null, min: null, max: null, text: null, tabindex: null,
    });
    await expect(spinner).toHaveText('');
    await expect(page.locator('flt-semantics-host [aria-label="Loading inbox"]')).toHaveCount(0);
    await openAndStart(page, 'bad-no-role');
    await expect(byId(page, SPINNER['bad-no-role'])).toHaveAccessibleName('Loading inbox', { timeout: 3000 });
  });

  test('in a browser on Linux the spinner is Material\'s, named, with no role (FL-256)', async ({ page, context }) => {
    await page.goto('about:blank');
    await asPlatform(page, 'Linux x86_64');
    await openAndStart(page, 'bad-adaptive');
    expect(await page.evaluate(() => navigator.platform)).toBe('Linux x86_64');
    const spinner = byId(page, SPINNER['bad-adaptive']);
    await expect(spinner).toHaveAccessibleName('Loading inbox', { timeout: 3000 });
    expect(await exposed(page, context, spinner)).toEqual({
      role: null, label: 'Loading inbox', now: null, min: null, max: null, text: null, tabindex: null,
    });
    expect(await chromiumProgressBars(page)).toEqual([]);
  });
});

// The stops the VoiceOver spec expects above each example's "Example"
// heading are on the screen (c26_vo_walks.js), so that a change to a
// title, a description, or a defect is caught here and not first in a
// VoiceOver run.
for (const slug of Object.keys(EXAMPLE_SCREENS)) {
  test(`${slug}: the screen shows the title and the lines the VoiceOver walk expects`, async ({ page }) => {
    await open(page, slug);
    const [title, ...lines] = EXAMPLE_SCREENS[slug];
    await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
    for (const line of lines) await expect(page.getByText(line, { exact: true })).toBeVisible();
  });
}

// Which examples end inside a group on the web (GROUP_END_EXAMPLES in
// vo/c26_vo_walks.js), kept as a record. It no longer decides where the
// principal's decision of 2026-12-03 on "end of group" applies: by the
// owner's decision of 2026-12-15 (choice A) the rule applies on every walk,
// since the recordings of 2026-12-15 showed this measurement does not
// predict where VoiceOver says "end of group". Measured here for every
// example the walk covers, as V01's and S17's tree specs do, at rest, the
// state the walk is taken in: in the semantics tree's document order, the
// last element after the "Example" heading with a name of its own (its
// aria-label or its own text), which must be the element the expected list
// ends on in both browsers (C26's lists end on the status line, read as its
// text), and whether it has an unnamed role="group" ancestor. Each
// example's measurement is logged, and the recorded set must be exactly
// those that do, so the record stays true.
test('the last element after the "Example" heading of each example is measured, inside a group or not', async ({ page }) => {
  const LAST = {
    'good-linear': 'Not started', 'bad-no-role': 'Inbox not loaded', 'bad-cupertino-no-role': 'Inbox not loaded',
    'bad-no-label': 'Not started', 'bad-silent-end': 'Not started', 'bad-adaptive': 'Inbox not loaded',
    'bad-cupertino-bar': 'Not started',
  };
  expect(Object.keys(LAST)).toEqual(Object.keys(WALKS));
  const inGroup = [];
  for (const slug of Object.keys(WALKS)) {
    for (const browser of ['chromium', 'webkit']) {
      expect(WALKS[slug][browser].at(-1), `${slug} ${browser}: the list's last stop`).toBe(LAST[slug]);
    }
    await open(page, slug);
    const found = await page.evaluate(() => {
      const host = document.querySelector('flt-semantics-host');
      const own = (e) => [...e.childNodes].filter((x) => x.nodeType === 3).map((x) => x.textContent.trim()).join('');
      const all = [...host.querySelectorAll('*')];
      const headings = all.filter((e) => e.tagName === 'H2' && own(e) === 'Example');
      if (headings.length !== 1) return { problem: `${headings.length} "Example" headings` };
      const [heading] = headings;
      const after = all.filter((e) => !heading.contains(e)
        && (heading.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING)
        && (e.getAttribute('aria-label') || own(e)));
      if (after.length === 0) return { problem: 'no named element after the heading' };
      const last = after.at(-1);
      let group = false;
      for (let e = last.parentElement; e && e !== host; e = e.parentElement) {
        if (e.getAttribute('role') === 'group' && !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby')) group = true;
      }
      return { name: last.getAttribute('aria-label') || own(last), group };
    });
    expect(found.problem, slug).toBeUndefined();
    expect(found.name, `${slug}: the last element after the heading`).toBe(LAST[slug]);
    console.log(`C26 web ${slug}: last element after the heading "${found.name}", inside a group: ${found.group}`);
    if (found.group) inGroup.push(slug);
  }
  expect(inGroup.sort()).toEqual([...GROUP_END_EXAMPLES].sort());
});

// The judge of the VoiceOver walks, on made-up walks.
test.describe('the VoiceOver walk judge', () => {
  const expected = WALKS['good-linear'].chromium;
  const screen = screenStops('good-linear');
  const whole = [...screen, EXAMPLE_HEADING, ...expected];

  test('a walk of the whole screen, every stop in its place, is complete', () => {
    expect(judgeExampleWalk(whole, true, expected, screen).verdict).toBe('complete');
  });
  test('a wrong stop is wrong, wherever it is', () => {
    const wrong = [...whole];
    wrong[whole.length - 2] = 'Report upload 0 progress indicator';
    expect(judgeExampleWalk(wrong, true, expected, screen).verdict).toBe('wrong');
    expect(judgeExampleWalk(wrong.slice(0, -1), false, expected, screen).verdict).toBe('wrong');
  });
  test('a walk that reached the end with a stop missing is wrong', () => {
    expect(judgeExampleWalk(whole.slice(0, -1), true, expected, screen).verdict).toBe('wrong');
  });
  test('a stop after the last expected one is wrong', () => {
    expect(judgeExampleWalk([...whole, 'more'], true, expected, screen).verdict).toBe('wrong');
  });
  test('a walk cut short with every stop right so far is incomplete', () => {
    expect(judgeExampleWalk(whole.slice(0, 4), false, expected, screen).verdict).toBe('incomplete');
    expect(judgeExampleWalk(whole, false, expected, screen).verdict).toBe('incomplete');
  });
  test('an empty walk that reached the end is wrong, and one cut short is incomplete', () => {
    expect(judgeExampleWalk([], true, expected, screen).verdict).toBe('wrong');
    expect(judgeExampleWalk([], false, expected, screen).verdict).toBe('incomplete');
  });
  test('runWalks walks again only after an incomplete walk, and stops at a wrong one', async () => {
    const walks = [{ stops: whole.slice(0, 3), reachedEnd: false }, { stops: ['x'], reachedEnd: true }, { stops: whole, reachedEnd: true }];
    let i = 0;
    const logged = [];
    const result = await runWalks(async () => walks[i++],
      (stops, reachedEnd) => judgeExampleWalk(stops, reachedEnd, expected, screen),
      { log: (walk, stops, judged) => logged.push(`${walk} ${judged.verdict}`) });
    expect(result.verdict).toBe('wrong');
    expect(result.walks).toBe(2);
    expect(logged).toEqual(['1 incomplete', '2 wrong']);
  });

  // Regression, from the first recording
  // (docs/evidence/probes/c26/voiceover-web-round1-fail.md.txt): a bar was
  // read "Report upload 0 0% progress indicator", the same in Chromium and
  // WebKit, where the first lists expected "Report upload 0 progress
  // indicator". The lists now hold what was read; a walk that reads the bar
  // with its value once, as first predicted, must be wrong, and the
  // recorded walks must be complete.
  test('the first recording\'s bar walks are complete against the lists, in both browsers', () => {
    const recorded = {
      'good-linear': ['Upload report button', 'Report upload 0 0% progress indicator', 'Not started'],
      'bad-silent-end': ['Upload report button', 'Report upload 0 0% progress indicator', 'Not started'],
      'bad-no-label': ['Upload report button', 'Report upload', '0 0% progress indicator', 'Not started'],
    };
    for (const [slug, stops] of Object.entries(recorded)) {
      for (const browser of ['chromium', 'webkit']) {
        const screenOf = screenStops(slug);
        const walk = [...screenOf, EXAMPLE_HEADING, ...stops];
        expect(judgeExampleWalk(walk, true, WALKS[slug][browser], screenOf).verdict, `${slug} ${browser}`).toBe('complete');
      }
    }
  });
  test('a bar read with its value once, as first predicted, is wrong', () => {
    const screenOf = screenStops('bad-no-label');
    const predicted = [...screenOf, EXAMPLE_HEADING, 'Upload report button', 'Report upload', '0 progress indicator', 'Not started'];
    expect(judgeExampleWalk(predicted, true, WALKS['bad-no-label'].chromium, screenOf).verdict).toBe('wrong');
    const linear = [...screen, EXAMPLE_HEADING, 'Upload report button', 'Report upload 0 progress indicator', 'Not started'];
    expect(judgeExampleWalk(linear, true, expected, screen).verdict).toBe('wrong');
  });
});

// The decision of 2026-12-03 on "end of group", as C26's walk judge wires
// it (judgeWalkOf, judgeOptions and walkRecord in vo/c26_vo_walks.js,
// through the shared judgeWithGroupEnd and witnessText; the shared rule's
// own edge cases are tested in vo_helpers.spec.js), on every walk by the
// owner's decision of 2026-12-15 (choice A). Made-up walks shaped as
// walkToEndWitnessed gives them, built on the recording of 2026-12-14
// (docs/evidence/probes/c26/voiceover-web-2026-12-14-fail.md.txt), where
// bad-no-label's walk in Chromium read "end of group" after its whole list.
test.describe('the VoiceOver walk judge and "end of group"', () => {
  const slug = 'bad-no-label';
  const whole = [...screenStops(slug), EXAMPLE_HEADING, ...WALKS[slug].chromium];
  const stops = [...whole, END_OF_GROUP];
  const positions = stops.map((_, i) => `0, ${100 + 40 * i}, 300, ${130 + 40 * i}`);
  const last = stops.length - 2;
  const witness = {
    back: { phrase: 'Not started', position: positions[last] },
    forward: { phrase: END_OF_GROUP, position: positions[last + 1] },
  };
  const walk = { stops, positions, reachedEnd: true, witness };

  test('the recorded walk, ended on a witnessed "end of group", is complete, with the note', () => {
    const judged = judgeWalkOf(slug, 'chromium', walk);
    expect(judged.verdict).toBe('complete');
    expect(judged.reason).toContain(GROUP_END_NOTE);
  });
  test('the same walk with the rule turned off ({ endOfGroup: false }) is wrong', () => {
    const judged = judgeWalkOf(slug, 'chromium', walk, { endOfGroup: false });
    expect(judged).toEqual({ verdict: 'wrong', reason: '"end of group" was read after the last expected stop' });
  });
  test('every walk, any slug, an unknown one too, takes the rule (the owner\'s decision of 2026-12-15, choice A)', () => {
    for (const s of [...Object.keys(WALKS), 'no-such-example', '', undefined]) {
      expect(judgeOptions(s), String(s)).toEqual({ endOfGroup: true });
    }
  });
  test('every example\'s walk, in both browsers, ended on a witnessed "end of group", is complete', () => {
    for (const [s, byBrowser] of Object.entries(WALKS)) {
      for (const [browser, expected] of Object.entries(byBrowser)) {
        const all = [...screenStops(s), EXAMPLE_HEADING, ...expected, END_OF_GROUP];
        const at = all.map((_, i) => `0, ${100 + 40 * i}, 300, ${130 + 40 * i}`);
        const k = all.length - 2;
        const w = {
          back: { phrase: expected.at(-1), position: at[k] },
          forward: { phrase: END_OF_GROUP, position: at[k + 1] },
        };
        const judged = judgeWalkOf(s, browser, { stops: all, positions: at, reachedEnd: true, witness: w });
        expect(judged.verdict, `${s} ${browser}: ${judged.reason}`).toBe('complete');
        expect(judged.reason).toContain(GROUP_END_NOTE);
      }
    }
  });
  test('"end of group" twice, mid-walk, or another phrase after the last expected stop is wrong', () => {
    const twice = [...stops, END_OF_GROUP];
    const twiceAt = [...positions, '0, 900, 300, 930'];
    const twiceWitness = { back: { phrase: END_OF_GROUP, position: twiceAt.at(-2) }, forward: { phrase: END_OF_GROUP, position: twiceAt.at(-1) } };
    expect(judgeWalkOf(slug, 'chromium', { stops: twice, positions: twiceAt, reachedEnd: true, witness: twiceWitness }).verdict).toBe('wrong');
    const mid = [...whole];
    mid.splice(whole.length - 1, 0, END_OF_GROUP);
    const midAt = mid.map((_, i) => `0, ${100 + 40 * i}, 300, ${130 + 40 * i}`);
    const midWitness = { back: { phrase: END_OF_GROUP, position: midAt.at(-2) }, forward: { phrase: 'Not started', position: midAt.at(-1) } };
    expect(judgeWalkOf(slug, 'chromium', { stops: mid, positions: midAt, reachedEnd: true, witness: midWitness }).verdict).toBe('wrong');
    const other = [...whole, 'Upload complete'];
    const otherWitness = { back: { phrase: 'Not started', position: positions[last] }, forward: { phrase: 'Upload complete', position: positions[last + 1] } };
    expect(judgeWalkOf(slug, 'chromium', { stops: other, positions, reachedEnd: true, witness: otherWitness }).verdict).toBe('wrong');
  });
  test('a failed witness is wrong', () => {
    const elsewhere = { ...witness, back: { ...witness.back, position: positions[last - 1] } };
    expect(judgeWalkOf(slug, 'chromium', { ...walk, witness: elsewhere }).verdict).toBe('wrong');
    const otherWords = { ...witness, forward: { ...witness.forward, phrase: 'Not started' } };
    expect(judgeWalkOf(slug, 'chromium', { ...walk, witness: otherWords }).verdict).toBe('wrong');
    expect(judgeWalkOf(slug, 'chromium', { ...walk, witness: null }).verdict).toBe('wrong');
  });
  test('"end of group" after a wrong stop is still wrong', () => {
    const wrong = [...stops];
    wrong[last] = 'Upload complete';
    const judged = judgeWalkOf(slug, 'chromium', { ...walk, stops: wrong, witness: { ...witness, back: { ...witness.back, phrase: 'Upload complete' } } });
    expect(judged.verdict).toBe('wrong');
    expect(judged.reason).not.toContain(GROUP_END_NOTE);
  });
  test('a walk with no "end of group" is judged as before', () => {
    const plain = { stops: whole, positions: positions.slice(0, -1), reachedEnd: true, witness };
    expect(judgeWalkOf(slug, 'chromium', plain)).toEqual(judgeExampleWalk(whole, true, WALKS[slug].chromium, screenStops(slug)));
  });
  test('the record line keeps its format and shows the witness when the walk ended on "end of group"', () => {
    const judged = judgeWalkOf(slug, 'chromium', walk);
    const line = walkRecord('chromium', slug, 1, walk, judged);
    expect(line).toBe(`C26VO chromium ${slug}-walk-1 | ${[...WALKS[slug].chromium, END_OF_GROUP].join(' / ')} `
      + `(complete: ${judged.reason}); end witness: ${witnessText(witness)}; `
      + `recorded: "Not started" at ${positions[last]}, "${END_OF_GROUP}" at ${positions[last + 1]}`);
    expect(line).toContain(`back "Not started" at ${positions[last]} / forward "end of group" at ${positions[last + 1]}`);
    const plain = { stops: whole, positions: positions.slice(0, -1), reachedEnd: true, witness };
    expect(walkRecord('chromium', slug, 1, plain, judgeWalkOf(slug, 'chromium', plain)))
      .toBe(`C26VO chromium ${slug}-walk-1 | ${WALKS[slug].chromium.join(' / ')} (complete: the whole screen, every stop in its place)`);
  });
});

// The judge of the VoiceOver spec's spinner reading while loading
// (judgeSpinnerReading in vo/c26_vo_walks.js), on made-up readings and on
// the ones the recording at 7b9dc5c gave (docs/evidence/probes/c26/
// voiceover-web-round3-fail.md.txt): every shape a move can take, and the
// ways a capture can be empty, stale, late, or other than the reading
// measured.
test.describe('the VoiceOver spinner judge', () => {
  const name = 'Loading inbox';
  const material = 'Loading inbox empty group';
  const button = '16, 120, 160, 160';
  const spinnerAt = '16, 192, 56, 232';
  const statusAt = '16, 244, 118, 264';
  const before = { phrase: 'Loading started', position: button };
  const at = (phrase, position = spinnerAt, ms = 900, shown = true) => ({ phrase, position, ms, shown });
  const judge = (moves, expected = material, b = before) => judgeSpinnerReading(b, moves, name, expected).verdict;

  test('every row is a reading with the name and no word that says it is an indicator, or a pass over', () => {
    expect(INDICATOR_WORDS).toContain('progress indicator');
    expect(INDICATOR_WORDS).not.toContain('group');
    for (const [slug, byBrowser] of Object.entries(SPINNER_READINGS)) {
      expect(Object.keys(byBrowser).sort(), slug).toEqual(['chromium', 'webkit']);
      for (const row of Object.values(byBrowser)) {
        expect(Object.keys(row), slug).toHaveLength(1);
        if (row.read !== undefined) {
          expect(judgeSpinnerReading(before, [at(row.read)], name, row.read).verdict, `${slug}: ${row.read}`).toBe('right');
        } else {
          expect(row.passedOver, slug).toBe('Loading started');
        }
      }
    }
    // Measured: Chromium passes over Material's spinner; every other row
    // reads it.
    expect(SPINNER_READINGS['bad-no-role'].chromium).toEqual({ passedOver: 'Loading started' });
    expect(judgeSpinnerRow({}, before, [at(material)], name, {}).verdict).toBe('wrong');
  });
  test('the readings measured at 7b9dc5c', () => {
    // WebKit, Material's spinner: the reading the old judge refused for
    // its "group".
    expect(judge([at(material, spinnerAt, 924)], material,
      { phrase: 'Playwright: Material spinner window Load inbox button has keyboard focus', position: button })).toBe('right');
    // Both browsers, Cupertino's spinner.
    expect(judge([at('Loading inbox', spinnerAt, 814)], 'Loading inbox')).toBe('right');
    // Chromium, Material's spinner: the announcement three times, at one
    // place, is stale.
    expect(judge([at('Loading started', button, 831), at('Loading started', button, 1227)])).toBe('wrong');
  });
  test('the reading must be the one expected, exactly', () => {
    expect(judge([at('Loading inbox')])).toBe('wrong');
    expect(judge([at('Loading inbox empty group progress indicator')])).toBe('wrong');
    expect(judge([at('Loading inbox group')])).toBe('wrong');
    expect(judge([at(material)], 'Loading inbox')).toBe('wrong');
    // The status line first, then the spinner.
    expect(judge([at('Inbox not loaded', statusAt), at(material, spinnerAt, 1500)])).toBe('right');
  });
  test('an expected reading with an indicator word, or without the name, is refused', () => {
    for (const word of INDICATOR_WORDS) {
      for (const expected of [`Loading inbox ${word}`, `Loading inbox ${word.toUpperCase()}`]) {
        expect(judge([at(expected)], expected), expected).toBe('wrong');
      }
    }
    expect(judge([at('empty group')], 'empty group')).toBe('wrong');
    expect(judge([at('')], '')).toBe('wrong');
  });
  test('the spinner not reached, or reached late or once gone, fails', () => {
    expect(judge([])).toBe('wrong');
    expect(judge([at('Inbox not loaded', statusAt), at('Back button', button, 1200)])).toBe('wrong');
    expect(judge([at(material, spinnerAt, SPINNER_MS + 1)])).toBe('wrong');
    expect(judge([at(material, spinnerAt, 1000, false)])).toBe('wrong');
  });
  test('an empty or stale capture fails; the same words at a new place are not stale', () => {
    expect(judge([at('')])).toBe('wrong');
    expect(judge([at(material, button)], material, { phrase: material, position: button })).toBe('wrong');
    expect(judge([at('Inbox not loaded', statusAt), at('Inbox not loaded', statusAt, 1500)])).toBe('wrong');
    expect(judge([at('Inbox not loaded', statusAt), at('', spinnerAt, 1500)])).toBe('wrong');
    // The status line reads "Loading started", the words of the
    // announcement before the first move: at a new place it is a reading,
    // and the spinner is still to come; or it is the end, not reached.
    expect(judge([at('Loading started', statusAt), at(material, spinnerAt, 1500)])).toBe('right');
    expect(judge([at('Loading started', statusAt)])).toBe('wrong');
  });
});

// The judge of the Chromium row for Material's spinner, which VoiceOver's
// next passes over (judgeSpinnerPassedOver in vo/c26_vo_walks.js), on the
// recording at 9f40ddc (docs/evidence/probes/c26/
// voiceover-web-round4-fail.md.txt) and on made-up moves: it must fail
// both ways, when the move does not land on the status line below the
// spinner, and when the spinner is read.
test.describe('the VoiceOver passed-over judge', () => {
  const name = 'Loading inbox';
  const status = 'Loading started';
  // The positions of the recording at 9f40ddc, in Chromium: the button,
  // the status line, and Cupertino's spinner, read in the same browser.
  const button = '318, 343, 436, 375';
  const statusAt = '318, 439, 420, 459';
  const spinnerAt = '318, 387, 358, 427';
  const spinnerBottom = 427;
  const before = { phrase: status, position: button };
  const at = (phrase, position = statusAt, ms = 3140, shown = true) => ({ phrase, position, ms, shown });
  const judge = (moves, b = before) => judgeSpinnerPassedOver(b, moves, name, status, spinnerBottom).verdict;
  const row = { passedOver: status };

  test('the move measured at 9f40ddc is right, through the row as the spec judges it', () => {
    expect(judge([at(status)])).toBe('right');
    expect(judgeSpinnerRow(row, before, [at(status)], name, { status, spinnerBottom }).verdict).toBe('right');
    // The hint the second move read there, at the same place, is no reading
    // of the spinner either.
    const hint = 'You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow.';
    expect(judge([at(status), at(hint, statusAt, 3646)])).toBe('right');
  });
  test('the spinner read, by any move, fails', () => {
    expect(judge([at('Loading inbox empty group', spinnerAt, 1600)])).toBe('wrong');
    expect(judge([at('Loading inbox', spinnerAt, 1600)])).toBe('wrong');
    expect(judge([at(status), at('Loading inbox empty group', spinnerAt, 3500)])).toBe('wrong');
  });
  test('a first move that is not the status line below the spinner fails', () => {
    expect(judge([at('Inbox not loaded')])).toBe('wrong');
    expect(judge([at(status, spinnerAt)])).toBe('wrong');
    expect(judge([at(status, '318, 426, 420, 446')])).toBe('wrong');
    expect(judge([at('Back button', '20, 100, 80, 130')])).toBe('wrong');
  });
  test('a stale or empty capture fails, and so does no move', () => {
    expect(judge([])).toBe('wrong');
    expect(judge([at(status, button)])).toBe('wrong');
    expect(judge([at('')])).toBe('wrong');
    expect(judge([at(status), at(status, statusAt, 3500)])).toBe('wrong');
  });
  test('a move once the spinner is gone, or after the window, is not reached in time', () => {
    expect(judge([at(status, statusAt, SPINNER_MS + 1)])).toBe('wrong');
    expect(judge([at(status, statusAt, 3000, false)])).toBe('wrong');
  });
});

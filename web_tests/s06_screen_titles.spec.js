// L3 for S06 Screen and page titles on web: the document title the browser
// is given when each example's screen opens and when it closes, the
// screen's heading, what the semantics tree says of the route, and what
// the keys do. Spec: docs/specs/S06-screen-titles.md. Runs against the
// release build in build/web.
import { test, expect } from '@playwright/test';
import { byId, tabTo, technique } from './support/techniques.js';
import { END_OF_GROUP, GROUP_END_NOTE } from './vo/vo_logic.js';
import {
  EXAMPLE_HEADING, EXAMPLE_SCREENS, GROUP_END_EXAMPLES, exampleWalkRecord, judgeExampleWalk,
  judgeExampleWalkWitnessed, judgeOpenedWalkWitnessed, judgeOptions, openedWalkRecord, screenStops,
} from './vo/s06_vo_walks.js';

const exampleHeading = (page) => page.getByRole('heading', { name: 'Example', exact: true, level: 2 });
const { open } = technique('S06', { ready: exampleHeading, settle: 600 });

const APP = 'Flutter A11Y Techniques';
const TEXT = 'Three orders in the last 30 days.';

// slug -> the example screen's own title, which the app's PageScaffold
// gives the document ("<title> - Flutter A11Y Techniques").
const TITLES = {
  'good-material': 'Material screen title',
  'good-cupertino': 'Cupertino screen title',
  'bad-no-title': 'Screen with no title',
  'bad-vague-title': 'Screen titled Details',
  'bad-no-document-title': 'Screen with no document title',
  'bad-cupertino-unnamed': 'Cupertino bar that names no screen',
};
const SLUGS = Object.keys(TITLES);
const exampleTitle = (slug) => `${TITLES[slug]} - ${APP}`;

// slug -> the opened screen: the document title once it is open, and its
// level 1 heading (null: none).
const OPENED = {
  'good-material': { title: 'Orders', heading: 'Orders' },
  'good-cupertino': { title: 'Orders', heading: 'Orders' },
  // No Title and no app bar title: the document keeps the example
  // screen's title, and the large text is no heading.
  'bad-no-title': { title: null, heading: null },
  'bad-vague-title': { title: 'Details', heading: 'Details' },
  // No Title: the document keeps the example screen's title.
  'bad-no-document-title': { title: null, heading: 'Orders' },
  'bad-cupertino-unnamed': { title: 'Orders', heading: 'Orders' },
};
const openedTitle = (slug) => OPENED[slug].title ?? exampleTitle(slug);

const screenText = (page) => page.getByText(TEXT, { exact: true });

/** The name of Chromium's root web area, which is the document's title. */
async function rootName(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  return nodes.find((n) => n.role?.value === 'RootWebArea')?.name?.value;
}

/** Opens the example's screen with a click on its button. */
async function clickOpen(page, slug) {
  await byId(page, `s06-${slug}-open`).click();
  await expect(screenText(page)).toBeVisible();
  await page.waitForTimeout(300);
}

/** The app's Back button: the first element named Back (Cupertino's has a second inside it, FL-303). */
const backButton = (page) => page.getByRole('button', { name: 'Back', exact: true }).first();

test.describe('the document title', () => {
  for (const slug of SLUGS) {
    test(`${slug}: the example screen's title, then the opened screen's, which stays after Back (FL-300)`, async ({ page }) => {
      await open(page, slug);
      await expect(page).toHaveTitle(exampleTitle(slug));
      await clickOpen(page, slug);
      await expect(page).toHaveTitle(openedTitle(slug));
      expect(await rootName(page)).toBe(openedTitle(slug));
      await page.mouse.move(0, 0);
      await backButton(page).click();
      await expect(exampleHeading(page)).toBeVisible();
      await expect(screenText(page)).toHaveCount(0);
      await page.waitForTimeout(500);
      // Written to fail when Flutter gives the screen shown its title back:
      // the closed screen's title stays.
      await expect(page).toHaveTitle(openedTitle(slug));
      expect(await rootName(page)).toBe(openedTitle(slug));
    });
  }

  test('good-material: the browser\'s own Back closes the screen, and the title stays the closed screen\'s (FL-300)', async ({ page }) => {
    await open(page, 'good-material');
    await clickOpen(page, 'good-material');
    await page.goBack();
    await expect(exampleHeading(page)).toBeVisible();
    await expect(screenText(page)).toHaveCount(0);
    await page.waitForTimeout(500);
    await expect(page).toHaveTitle('Orders');
  });

  test('positive control: the example screen opened by its address has its own title, which Back would have to restore', async ({ page }) => {
    await open(page, 'good-material');
    await expect(page).toHaveTitle(exampleTitle('good-material'));
    expect(await rootName(page)).toBe(exampleTitle('good-material'));
  });
});

test.describe('the opened screen', () => {
  for (const slug of SLUGS) {
    test(`${slug}: its headings`, async ({ page }) => {
      await open(page, slug);
      await clickOpen(page, slug);
      const { heading } = OPENED[slug];
      // Only the opened screen is in the tree: the example screen under it
      // is hidden from assistive technology while it is covered.
      await expect(page.getByRole('heading', { name: 'Example', exact: true })).toHaveCount(0);
      if (heading) {
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(heading);
        await expect(page.getByRole('heading')).toHaveCount(1);
      } else {
        await expect(page.getByRole('heading')).toHaveCount(0);
        // The large text is there, as plain text.
        await expect(page.getByText('Orders', { exact: true })).toBeVisible();
      }
    });
  }
});

// What the route's element says, by the platform the browser reports:
// Flutter's web engine reads navigator.platform, and AppBar names its route
// on Linux and Windows but not on macOS (material/app_bar.dart, read in the
// source; the probe's p01, with navigator.platform as it is on a Mac and
// set to "Linux x86_64", in docs/evidence/probes/s06/web.txt). CI's
// browser runs on Linux, a local one here on a Mac, so each case sets the
// value before the page loads: an override, not a browser on that system.
const PLATFORMS = { mac: 'MacIntel', linux: 'Linux x86_64' };

/** The route elements: each element with aria-describedby, and the text of what it points to. */
async function routeElements(page) {
  return page.evaluate(() => [...document.querySelectorAll('flt-semantics[aria-describedby]')].map((e) => {
    const target = document.getElementById(e.getAttribute('aria-describedby'));
    return {
      role: e.getAttribute('role'),
      label: e.getAttribute('aria-label'),
      describedBy: target ? (target.getAttribute('aria-label') || target.textContent) : null,
    };
  }));
}

/** Chromium's nodes with a description: role, name, and description. */
async function describedNodes(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  return nodes.filter((n) => !n.ignored && n.description?.value)
    .map((n) => ({ role: n.role?.value, name: n.name?.value ?? '', description: n.description.value }));
}

// slug -> platform -> what the route is described by (null: no element).
const ROUTE_NAMES = {
  'good-material': { mac: null, linux: 'Orders' },
  'good-cupertino': { mac: 'Orders', linux: 'Orders' },
  'bad-cupertino-unnamed': { mac: null, linux: null },
};

test.describe('the route in the semantics tree', () => {
  for (const [slug, byPlatform] of Object.entries(ROUTE_NAMES)) {
    for (const [platform, name] of Object.entries(byPlatform)) {
      test(`${slug} as ${platform}: ${name ? `a generic element described by "${name}", with no role` : 'no element describes the route'}`, async ({ page }) => {
        await page.addInitScript((value) => {
          Object.defineProperty(Navigator.prototype, 'platform', { get: () => value });
        }, PLATFORMS[platform]);
        await open(page, slug);
        expect(await page.evaluate(() => navigator.platform)).toBe(PLATFORMS[platform]);
        await clickOpen(page, slug);
        const routes = await routeElements(page);
        const described = await describedNodes(page);
        if (name) {
          expect(routes).toEqual([{ role: null, label: null, describedBy: name }]);
          // Written to fail when Flutter gives a route a role (a landmark
          // or region, as 3.50 is said to): today it is a generic element
          // with no name, and only a description.
          expect(described).toEqual([{ role: 'generic', name: '', description: name }]);
        } else {
          expect(routes).toEqual([]);
          expect(described).toEqual([]);
        }
        // No route is a dialog or a region, on any platform.
        await expect(page.locator('flt-semantics[role="dialog"], flt-semantics[role="region"]')).toHaveCount(0);
      });
    }
  }
});

/** The element with keyboard focus: its aria-label, or its text. */
const focusedName = (page) => page.evaluate(() => document.activeElement?.getAttribute('aria-label')
  || document.activeElement?.textContent);

test.describe('keyboard', () => {
  for (const slug of SLUGS) {
    for (const key of ['Enter', 'Space']) {
      test(`${slug}: Tab reaches the button, and ${key} opens the screen and moves focus to its Back button`, async ({ page }) => {
        await open(page, slug);
        await page.mouse.move(0, 0);
        expect(await tabTo(page, byId(page, `s06-${slug}-open`))).toBe(true);
        await expect(screenText(page)).toHaveCount(0);
        await page.keyboard.press(key);
        await expect(screenText(page)).toBeVisible();
        await expect(page).toHaveTitle(openedTitle(slug));
        // The web engine puts keyboard focus on the new route's first
        // control (the probe: Back on every fixture with one).
        await expect.poll(() => focusedName(page), { timeout: 3000 }).toBe('Back');
      });
    }
  }

  test('good-material: Tab and Enter on Back close the screen, focus goes back to the button, and the title stays (FL-300)', async ({ page }) => {
    await open(page, 'good-material');
    await page.mouse.move(0, 0);
    expect(await tabTo(page, byId(page, 's06-good-material-open'))).toBe(true);
    await page.keyboard.press('Enter');
    await expect(screenText(page)).toBeVisible();
    await expect.poll(() => focusedName(page), { timeout: 3000 }).toBe('Back');
    // Enter at once, with DOM focus on Back, closed nothing in the probe;
    // after a Tab, which leaves DOM focus on Back, Enter closed the screen
    // (docs/evidence/probes/s06/web_back.txt). Focus on a new screen is
    // I03's subject; here Tab comes first.
    await page.keyboard.press('Tab');
    await expect.poll(() => focusedName(page), { timeout: 3000 }).toBe('Back');
    await page.keyboard.press('Enter');
    await expect(exampleHeading(page)).toBeVisible();
    await expect(screenText(page)).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('flt-semantics-identifier')), { timeout: 3000 })
      .toBe('s06-good-material-open');
    await expect(page).toHaveTitle('Orders');
  });
});

test.describe('the VoiceOver walk judge (web_tests/vo/s06_vo_walks.js)', () => {
  test('each example screen shows the stops the VoiceOver spec expects above its heading', async ({ page }) => {
    for (const slug of SLUGS) {
      await open(page, slug);
      for (const line of EXAMPLE_SCREENS[slug]) {
        await expect(page.getByText(line, { exact: true }).first()).toBeVisible();
      }
    }
  });

  // Whether each walk's last element is inside an unnamed group on the web:
  // a record, not a gate. The rule on a final "end of group" (the
  // principal's decision of 2026-12-03) applies on every walk, the owner's
  // decision of 2026-12-15 (choice A), because the recording of that day
  // read "end of group" after the opened screen's text, which this test
  // measures in no group. Measured here for every example the VoiceOver
  // spec walks, as V01's tree spec does, in the state the walk is taken in
  // (the example screen at rest, opened by its address): in the semantics
  // tree's document order, the last element after the "Example" heading
  // with a name of its own (its aria-label or its own text), which must be
  // the element the expected list ends on ("Open orders button", the button
  // named "Open orders"), and whether it has an unnamed role="group"
  // ancestor. The examples that do must be exactly GROUP_END_EXAMPLES, so
  // that a change to the tree is seen. The opened screen's last element,
  // the text, is measured too, and recorded as in no group.
  test('the measured set of examples whose last element after the "Example" heading is inside a group is GROUP_END_EXAMPLES', async ({ page }) => {
    const lastNamed = (afterHeading) => page.evaluate((afterHeading) => {
      const host = document.querySelector('flt-semantics-host');
      const own = (e) => [...e.childNodes].filter((x) => x.nodeType === 3).map((x) => x.textContent.trim()).join('');
      const all = [...host.querySelectorAll('*')];
      let after = all.filter((e) => e.getAttribute('aria-label') || own(e));
      if (afterHeading) {
        const headings = all.filter((e) => e.tagName === 'H2' && own(e) === 'Example');
        if (headings.length !== 1) return { problem: `${headings.length} "Example" headings` };
        const [heading] = headings;
        after = after.filter((e) => !heading.contains(e)
          && (heading.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING));
      }
      if (after.length === 0) return { problem: 'no named element' };
      const last = after.at(-1);
      let group = false;
      for (let e = last.parentElement; e && e !== host; e = e.parentElement) {
        if (e.getAttribute('role') === 'group' && !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby')) group = true;
      }
      return { name: last.getAttribute('aria-label') || own(last), group };
    }, afterHeading);
    const inGroup = [];
    for (const slug of SLUGS) {
      await open(page, slug);
      const found = await lastNamed(true);
      expect(found.problem, slug).toBeUndefined();
      expect(found.name, `${slug}: the last element after the heading`).toBe('Open orders');
      console.log(`S06 web ${slug}: last element after the heading "${found.name}", inside a group: ${found.group}`);
      if (found.group) inGroup.push(slug);

      await clickOpen(page, slug);
      const opened = await lastNamed(false);
      expect(opened.problem, `${slug} opened`).toBeUndefined();
      expect(opened.name, `${slug} opened: the last element`).toBe(TEXT);
      console.log(`S06 web ${slug} opened: last element "${opened.name}", inside a group: ${opened.group}`);
      expect(opened.group, `${slug} opened: the text inside a group (a recorded measurement)`).toBe(false);
    }
    expect(inGroup.sort()).toEqual([...GROUP_END_EXAMPLES].sort());
  });

  const screen = screenStops('good-material');
  const expected = ['Open orders button'];
  test('a whole walk is complete', () => {
    expect(judgeExampleWalk([...screen, EXAMPLE_HEADING, ...expected], true, expected, screen).verdict).toBe('complete');
  });
  test('a wrong stop is wrong', () => {
    expect(judgeExampleWalk([...screen, EXAMPLE_HEADING, 'Open orders'], true, expected, screen).verdict).toBe('wrong');
  });
  test('a walk that reached the end with a stop missing is wrong', () => {
    expect(judgeExampleWalk([...screen, EXAMPLE_HEADING], true, expected, screen).verdict).toBe('wrong');
  });
  test('a walk cut short with every stop right is incomplete', () => {
    expect(judgeExampleWalk([...screen], false, expected, screen).verdict).toBe('incomplete');
  });
  test('a stop after the last is wrong', () => {
    expect(judgeExampleWalk([...screen, EXAMPLE_HEADING, ...expected, 'Back button'], true, expected, screen).verdict).toBe('wrong');
  });

  // The decision of 2026-12-03, as S06 wires it (judgeExampleWalkWitnessed,
  // judgeOpenedWalkWitnessed, judgeOptions, exampleWalkRecord,
  // openedWalkRecord), on every walk: the owner's decision of 2026-12-15
  // (choice A). The shared rule's own edge cases are tested in
  // vo_helpers.spec.js.
  const whole = [...screen, EXAMPLE_HEADING, ...expected];
  const at = (i) => `0, ${i * 40}, 400, ${i * 40 + 30}`;
  /** A walk from walkToEndWitnessed: `stops`, a position for each, and the end witness. */
  const witnessed = (stops, witness) => ({
    stops, positions: stops.map((_, i) => at(i)), reachedEnd: true, witness,
  });
  const n = whole.length;
  const goodWitness = {
    back: { phrase: expected.at(-1), position: at(n - 1) },
    forward: { phrase: END_OF_GROUP, position: at(n) },
  };
  const endOfGroupWalk = () => witnessed([...whole, END_OF_GROUP], goodWitness);

  test('every walk, any slug or label, takes the rule on "end of group" through judgeOptions', () => {
    for (const slug of SLUGS) {
      expect(judgeOptions(slug), slug).toEqual({ endOfGroup: true });
      expect(judgeOptions(`${slug}-opened`), `${slug}-opened`).toEqual({ endOfGroup: true });
    }
    expect(judgeOptions('no-such-example')).toEqual({ endOfGroup: true });
    expect(judgeOptions()).toEqual({ endOfGroup: true });
  });
  test('an example\'s walk ending on a witnessed "end of group" is complete, with the note', () => {
    for (const slug of SLUGS) {
      const judged = judgeExampleWalkWitnessed(endOfGroupWalk(), expected, screen, judgeOptions(slug));
      expect(judged.verdict, slug).toBe('complete');
      expect(judged.reason).toBe(`the whole screen, every stop in its place; ${GROUP_END_NOTE}`);
    }
    expect(judgeExampleWalkWitnessed(endOfGroupWalk(), expected, screen).verdict).toBe('complete');
  });
  test('the same walk with the rule turned off ({ endOfGroup: false }) is wrong', () => {
    const judged = judgeExampleWalkWitnessed(endOfGroupWalk(), expected, screen, { endOfGroup: false });
    expect(judged).toEqual({ verdict: 'wrong', reason: `"${END_OF_GROUP}" was read after the last expected stop` });
  });
  test('a failed end witness is wrong', () => {
    const fails = [
      { ...goodWitness, back: { phrase: expected.at(-1), position: at(n - 2) } },
      { ...goodWitness, back: { phrase: 'heading level 2 Example', position: at(n - 1) } },
      { ...goodWitness, forward: { phrase: END_OF_GROUP, position: at(n - 1) } },
      { ...goodWitness, forward: { phrase: '', position: at(n) } },
    ];
    for (const witness of fails) {
      const judged = judgeExampleWalkWitnessed(witnessed([...whole, END_OF_GROUP], witness), expected, screen, { endOfGroup: true });
      expect(judged.verdict, JSON.stringify(witness)).toBe('wrong');
      expect(judged.reason).toMatch(/^the end witness after "end of group"/);
    }
    const none = { ...endOfGroupWalk(), witness: null };
    expect(judgeExampleWalkWitnessed(none, expected, screen, { endOfGroup: true }).verdict).toBe('wrong');
  });
  test('"end of group" after a wrong stop is still wrong', () => {
    const stops = [...screen, EXAMPLE_HEADING, 'Open orders', END_OF_GROUP];
    const walk = witnessed(stops, {
      back: { phrase: 'Open orders', position: at(n - 1) }, forward: { phrase: END_OF_GROUP, position: at(n) },
    });
    const judged = judgeExampleWalkWitnessed(walk, expected, screen, { endOfGroup: true });
    expect(judged).toEqual({ verdict: 'wrong', reason: `stop ${n} was "Open orders" where "${expected.at(-1)}" was expected` });
  });
  test('"end of group" twice, or mid-walk, is still wrong', () => {
    const twice = witnessed([...whole, END_OF_GROUP, END_OF_GROUP], {
      back: { phrase: END_OF_GROUP, position: at(n) }, forward: { phrase: END_OF_GROUP, position: at(n + 1) },
    });
    expect(judgeExampleWalkWitnessed(twice, expected, screen, { endOfGroup: true }).verdict).toBe('wrong');
    const mid = witnessed([...screen, EXAMPLE_HEADING, END_OF_GROUP, ...expected], {
      back: { phrase: END_OF_GROUP, position: at(n - 1) }, forward: { phrase: expected.at(-1), position: at(n) },
    });
    expect(judgeExampleWalkWitnessed(mid, expected, screen, { endOfGroup: true }).verdict).toBe('wrong');
  });
  test('a walk without "end of group" is judged as before, and its record is as before', () => {
    const walk = witnessed([...whole], {
      back: { phrase: 'heading level 2 Example', position: at(n - 2) }, forward: { phrase: expected.at(-1), position: at(n - 1) },
    });
    const judged = judgeExampleWalkWitnessed(walk, expected, screen, { endOfGroup: true });
    expect(judged).toEqual({ verdict: 'complete', reason: 'the whole screen, every stop in its place' });
    expect(exampleWalkRecord('good-material', 1, walk, judged))
      .toBe('good-material-walk-1 | Open orders button (complete: the whole screen, every stop in its place)');
  });
  test('the record of a walk that ended on "end of group" shows the end witness and the positions', () => {
    const walk = endOfGroupWalk();
    const judged = judgeExampleWalkWitnessed(walk, expected, screen, { endOfGroup: true });
    expect(exampleWalkRecord('bad-no-title', 1, walk, judged)).toBe(
      `bad-no-title-walk-1 | Open orders button / end of group (complete: the whole screen, every stop in its place; ${GROUP_END_NOTE})`
      + `; end witness: back "Open orders button" at ${at(n - 1)} / forward "end of group" at ${at(n)}`
      + `; positions: ${[...whole, END_OF_GROUP].map((_, i) => at(i)).join(' / ')}`);
  });

  // The opened screen's walk, newly under the rule (the owner's decision of
  // 2026-12-15, choice A): the recording of 2026-12-15 read "end of group"
  // after its text on good-cupertino and bad-cupertino-unnamed in Chromium
  // (docs/evidence/probes/s06/voiceover-web-2026-12-15-fail.md.txt), where
  // the tree measures the text in no group.
  const opened = ['heading level 1 Orders', TEXT];
  const m = opened.length;
  const openedWitness = {
    back: { phrase: TEXT, position: at(m - 1) },
    forward: { phrase: END_OF_GROUP, position: at(m) },
  };
  const openedEndOfGroup = () => witnessed([...opened, END_OF_GROUP], openedWitness);

  test('the opened screen\'s walk ending on a witnessed "end of group" is complete, with the note', () => {
    for (const slug of ['good-cupertino', 'bad-cupertino-unnamed']) {
      const judged = judgeOpenedWalkWitnessed(openedEndOfGroup(), opened, judgeOptions(`${slug}-opened`));
      expect(judged, slug).toEqual({ verdict: 'complete', reason: `the whole screen, every stop in its place; ${GROUP_END_NOTE}` });
    }
  });
  test('the opened screen\'s walk with the rule turned off, or with a failed witness, is wrong', () => {
    expect(judgeOpenedWalkWitnessed(openedEndOfGroup(), opened, { endOfGroup: false }))
      .toEqual({ verdict: 'wrong', reason: `"${END_OF_GROUP}" was read after the last expected stop` });
    const fails = [
      { ...openedWitness, back: { phrase: TEXT, position: at(m) } },
      { ...openedWitness, back: { phrase: 'heading level 1 Orders', position: at(m - 1) } },
      { ...openedWitness, forward: { phrase: 'Back button', position: at(m) } },
      null,
    ];
    for (const witness of fails) {
      const judged = judgeOpenedWalkWitnessed(witnessed([...opened, END_OF_GROUP], witness), opened, { endOfGroup: true });
      expect(judged.verdict, JSON.stringify(witness)).toBe('wrong');
      expect(judged.reason).toMatch(/end witness/);
    }
  });
  test('on the opened screen, "end of group" twice, mid-walk, after a wrong stop, or another phrase at the end, is still wrong', () => {
    const walks = [
      witnessed([...opened, END_OF_GROUP, END_OF_GROUP], {
        back: { phrase: END_OF_GROUP, position: at(m) }, forward: { phrase: END_OF_GROUP, position: at(m + 1) },
      }),
      witnessed([opened[0], END_OF_GROUP, TEXT], {
        back: { phrase: END_OF_GROUP, position: at(m - 1) }, forward: { phrase: TEXT, position: at(m) },
      }),
      witnessed(['heading level 1 Details', TEXT, END_OF_GROUP], openedWitness),
      witnessed([...opened, 'Back button'], {
        back: { phrase: TEXT, position: at(m - 1) }, forward: { phrase: 'Back button', position: at(m) },
      }),
    ];
    for (const walk of walks) {
      expect(judgeOpenedWalkWitnessed(walk, opened, { endOfGroup: true }).verdict, walk.stops.join(' / ')).toBe('wrong');
    }
  });
  test('the opened walk\'s record shows the end witness and the positions, and is as before without "end of group"', () => {
    const walk = openedEndOfGroup();
    const judged = judgeOpenedWalkWitnessed(walk, opened, { endOfGroup: true });
    expect(openedWalkRecord('good-cupertino', 1, walk, judged)).toBe(
      `good-cupertino-opened-walk-1 | heading level 1 Orders / ${TEXT} / end of group (complete: the whole screen, every stop in its place; ${GROUP_END_NOTE})`
      + `; end witness: back "${TEXT}" at ${at(m - 1)} / forward "end of group" at ${at(m)}`
      + `; positions: ${[...opened, END_OF_GROUP].map((_, i) => at(i)).join(' / ')}`);
    const plain = witnessed([...opened], {
      back: { phrase: 'heading level 1 Orders', position: at(m - 2) }, forward: { phrase: TEXT, position: at(m - 1) },
    });
    const plainJudged = judgeOpenedWalkWitnessed(plain, opened, { endOfGroup: true });
    expect(openedWalkRecord('good-material', 1, plain, plainJudged))
      .toBe(`good-material-opened-walk-1 | heading level 1 Orders / ${TEXT} (complete: the whole screen, every stop in its place)`);
  });
});

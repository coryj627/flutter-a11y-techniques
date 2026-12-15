// L3 for C04 Links inline with text on web: what the browser's
// accessibility tree exposes for links inside a sentence, and what a click,
// the keys, and a click from assistive technology do. Spec:
// docs/specs/C04-links-inline-with-text.md. Runs against the release build
// in build/web.
//
// Each sentence has two links, to C04's own page and to C03's. On the web
// the good links are <a href> and the browser follows them; the app does not
// (FL-013). "Followed once" is checked by the app's Back button: one press
// must bring the example back.
//
// The colour and underline of a link are drawn on Flutter's canvas, not in
// the page, so this layer cannot see bad-colour-only's defect; the widget
// tests assert it.
import { test, expect } from '@playwright/test';
import { byId, tabTo, technique } from './support/techniques.js';
import {
  EXAMPLE_HEADING, EXAMPLE_SCREENS, EXAMPLES, GROUP_END_EXAMPLES, abortedRecord, judgeExampleWalk, judgeOptions, judgeWalk,
  runWalks, screenStops, status, walkRecord,
} from './vo/c04_vo_walks.js';
import { END_OF_GROUP, GROUP_END_NOTE, withAttempt } from './vo/vo_logic.js';

const exampleHeading = (page) => page.getByRole('heading', { name: 'Example', exact: true, level: 2 });
const { open } = technique('C04', { ready: exampleHeading, settle: 600 });

const LINKS = [
  { name: 'links in text', href: '#/t/C04', page: 'Links inline with text', url: /#\/t\/C04$/ },
  { name: 'stand-alone links', href: '#/t/C03', page: 'Stand-alone link', url: /#\/t\/C03$/ },
];
const SENTENCE = ['Read about', 'links in text', 'and', 'stand-alone links', 'first.'];
// The page only bad-text-span opens (TextSpanPage).
const TEXT_SPAN_PAGE = 'About links in text';
const GOOD = ['good-material', 'good-cupertino', 'good-custom'];

const linkId = (slug, n) => `c04-${slug}-link-${n}`;

/** The page `link` goes to is on screen, and the example is not. */
async function expectOn(page, link) {
  await expect(page).toHaveURL(link.url);
  await expect(page.getByRole('heading', { name: link.page, exact: true, level: 1 })).toBeVisible();
  await expect(exampleHeading(page)).toHaveCount(0);
}

/** One press of the app's Back button brings the example back. */
async function backToExample(page, slug) {
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(exampleHeading(page)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`#/t/C04/${slug}$`));
}

/** Waits, then checks that the example is still on screen, unfollowed. */
async function expectStillOnExample(page, slug) {
  await page.waitForTimeout(1000);
  await expect(page).toHaveURL(new RegExp(`#/t/C04/${slug}$`));
  await expect(exampleHeading(page)).toBeVisible();
}

/** The text of each child element of the sentence, in the page's order. */
async function sentenceParts(page, slug) {
  return byId(page, linkId(slug, 1)).evaluate((link) =>
    [...link.parentElement.children].map((e) => (e.getAttribute('aria-label') || e.textContent).trim()));
}

/** What has keyboard focus, as a short description. */
async function focusedName(page) {
  return page.evaluate(() => {
    const e = document.activeElement;
    if (!e || !e.closest('flt-semantics-host')) return '(page)';
    return (e.getAttribute('aria-label') || e.textContent).replace(/\s+/g, ' ').trim();
  });
}

test.describe('good examples', () => {
  for (const slug of GOOD) {
    test(`${slug}: two links with their href and name, and no other control but Back`, async ({ page }) => {
      await open(page, slug);
      for (const [i, link] of LINKS.entries()) {
        const el = byId(page, linkId(slug, i + 1));
        await expect(el).toHaveRole('link');
        await expect(el).toHaveAccessibleName(link.name);
        await expect(el).toHaveAttribute('href', link.href);
        expect(await el.evaluate((e) => e.tagName)).toBe('A');
        await expect(el.getByRole('button')).toHaveCount(0);
      }
      await expect(page.getByRole('link')).toHaveCount(2);
      await expect(page.getByRole('button')).toHaveCount(1);
    });

    test(`${slug}: the sentence is its words and links in order`, async ({ page }) => {
      await open(page, slug);
      expect(await sentenceParts(page, slug)).toEqual(SENTENCE);
      // Each link sits between the words round it: element 1 and 3.
      const roles = await byId(page, linkId(slug, 1)).evaluate((link) =>
        [...link.parentElement.children].map((e) => e.tagName));
      expect(roles).toEqual(['FLT-SEMANTICS', 'A', 'FLT-SEMANTICS', 'A', 'FLT-SEMANTICS']);
    });

    test(`${slug}: Tab goes Back, the first link, the second link`, async ({ page }) => {
      await open(page, slug);
      const stops = [];
      for (let i = 0; i < 3; i++) {
        await page.keyboard.press('Tab');
        await page.waitForTimeout(150);
        stops.push(await focusedName(page));
      }
      expect(stops).toEqual(['Back', LINKS[0].name, LINKS[1].name]);
    });

    for (const [i, link] of LINKS.entries()) {
      const id = linkId(slug, i + 1);
      test(`${slug}: a click follows link ${i + 1} once, in this tab`, async ({ page, context }) => {
        await open(page, slug);
        await byId(page, id).click();
        await expectOn(page, link);
        expect(context.pages()).toHaveLength(1);
        await backToExample(page, slug);
      });

      test(`${slug}: a click from assistive technology follows link ${i + 1} once`, async ({ page }) => {
        // A DOM click with no pointer events before it, in place of what a
        // screen reader sends; what VoiceOver itself sends was not measured.
        await open(page, slug);
        await byId(page, id).dispatchEvent('click');
        await expectOn(page, link);
        await backToExample(page, slug);
      });

      test(`${slug}: Tab reaches link ${i + 1} and Enter follows it once`, async ({ page }) => {
        await open(page, slug);
        expect(await tabTo(page, byId(page, id)), 'Tab reaches the link').toBe(true);
        await page.keyboard.press('Enter');
        await expectOn(page, link);
        await backToExample(page, slug);
      });

      test(`${slug}: Space does not follow link ${i + 1}, as for any link; Enter then does`, async ({ page }) => {
        await open(page, slug);
        const el = byId(page, id);
        expect(await tabTo(page, el), 'Tab reaches the link').toBe(true);
        await page.keyboard.press('Space');
        await expectStillOnExample(page, slug);
        // The positive control, through the same focus in the same load.
        await expect(el).toBeFocused();
        await page.keyboard.press('Enter');
        await expectOn(page, link);
      });

      test(`${slug}: Command- or Ctrl-click opens link ${i + 1} in a new tab and leaves this one`, async ({ page, context }) => {
        await open(page, slug);
        const opened = context.waitForEvent('page');
        await byId(page, id).click({ modifiers: ['ControlOrMeta'] });
        const tab = await opened;
        await expect(tab).toHaveURL(link.url);
        await expectStillOnExample(page, slug);
      });
    }
  }
});

test.describe('bad examples have their defect', () => {
  const spanLink = 'c04-bad-text-span-link-1';

  test('bad-text-span: an <a> with no href that Tab never reaches', async ({ page }) => {
    await open(page, 'bad-text-span');
    const el = byId(page, spanLink);
    expect(await el.evaluate((e) => e.tagName)).toBe('A');
    await expect(el).not.toHaveAttribute('href');
    await expect(el).not.toHaveAttribute('tabindex');
    await expect(el).toHaveText(LINKS[0].name);
    // HTML gives an <a> with no href no link role (Chromium's own tree
    // still calls it a link: docs/evidence/probes/c04/web.txt).
    await expect(page.getByRole('link')).toHaveCount(0);
    // The positive control: Tab does reach Back, the one other control.
    expect(await tabTo(page, page.getByRole('button', { name: 'Back' })), 'Tab reaches Back').toBe(true);
    await page.locator('body').click({ position: { x: 1, y: 1 } });
    expect(await tabTo(page, el), 'Tab skips the link').toBe(false);
    // A click still opens its page, which is what hides the defect.
    await el.click();
    await expect(page.getByRole('heading', { name: TEXT_SPAN_PAGE, level: 1 })).toBeVisible();
  });

  for (const key of ['Enter', 'Space']) {
    test(`bad-text-span: no key opens its page; Tab stops only on Back, and ${key} there goes elsewhere`, async ({ page }) => {
      await open(page, 'bad-text-span');
      // Every control eight presses of Tab stop on: only Back. Stops
      // outside the semantics tree (the page itself, when focus goes round,
      // FL-421) are not controls and are left out.
      const stops = new Set();
      for (let i = 0; i < 8; i++) {
        await page.keyboard.press('Tab');
        await page.waitForTimeout(100);
        stops.add(await focusedName(page));
      }
      expect([...stops].filter((s) => s !== '(page)')).toEqual(['Back']);
      expect(await tabTo(page, page.getByRole('button', { name: 'Back' })), 'Tab reaches Back').toBe(true);
      await page.keyboard.press(key);
      await expect(page.getByRole('heading', { name: 'Links inline with text', level: 1 })).toBeVisible();
      await expect(page.getByRole('heading', { name: TEXT_SPAN_PAGE, level: 1 })).toHaveCount(0);
    });
  }

  test('bad-out-of-order: the sentence is a group named without its links, and the links are inside it after its words', async ({ page }) => {
    await open(page, 'bad-out-of-order');
    const first = byId(page, linkId('bad-out-of-order', 1));
    const group = first.locator('xpath=..');
    await expect(group).toHaveRole('group');
    await expect(group).toHaveAccessibleName('Read about and first.');
    // Inside it, the two links and nothing else.
    expect(await group.evaluate((g) => [...g.children].map((e) => e.textContent.trim()))).toEqual([
      LINKS[0].name,
      LINKS[1].name,
    ]);
    await expect(page.getByRole('link')).toHaveCount(2);
  });

  test('bad-merged: one link, the whole sentence, to the first link\'s page', async ({ page }) => {
    await open(page, 'bad-merged');
    const el = byId(page, 'c04-bad-merged-sentence');
    await expect(el).toHaveRole('link');
    await expect(el).toHaveAccessibleName('Read about links in text and stand-alone links first.');
    await expect(el).toHaveAttribute('href', LINKS[0].href);
    await expect(page.getByRole('link')).toHaveCount(1);
  });

  // Where the parts of the sentence are drawn, measured from the sentence's
  // top left in good-material, whose sentence is laid out the same
  // (docs/evidence/probes/c04/web_merged.txt): the first link's words, the
  // second link's, and the first words, "Read about".
  for (const part of ['the first link', 'the second link', 'the words "Read about"']) {
    test(`bad-merged: a click on ${part} opens the first link's page`, async ({ page }) => {
      await open(page, 'good-material');
      const sentence = await byId(page, linkId('good-material', 1)).evaluate((e) => {
        const r = e.parentElement.getBoundingClientRect();
        return { x: r.x, y: r.y, height: r.height };
      });
      let box = { x: sentence.x, y: sentence.y, width: 20, height: Math.min(sentence.height, 24) };
      if (part === 'the first link') box = await byId(page, linkId('good-material', 1)).boundingBox();
      if (part === 'the second link') box = await byId(page, linkId('good-material', 2)).boundingBox();
      await open(page, 'bad-merged');
      const merged = await byId(page, 'c04-bad-merged-sentence').boundingBox();
      const x = merged.x + (box.x - sentence.x) + box.width / 2;
      const y = merged.y + (box.y - sentence.y) + box.height / 2;
      // The point is on the one element, so the click is its.
      expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.getAttribute('flt-semantics-identifier'), [x, y]))
        .toBe('c04-bad-merged-sentence');
      await page.mouse.click(x, y);
      await expectOn(page, LINKS[0]);
    });
  }

  for (const tabs of [2, 3]) {
    test(`bad-merged: after ${tabs} Tabs focus is on the one element, and Enter follows the first link`, async ({ page }) => {
      await open(page, 'bad-merged');
      const whole = 'Read about links in text and stand-alone links first.';
      const stops = [];
      for (let i = 0; i < tabs; i++) {
        await page.keyboard.press('Tab');
        await page.waitForTimeout(150);
        stops.push(await focusedName(page));
      }
      // Back, then the one element once for each of the two links' focus
      // nodes, which are still there. After three Tabs Flutter's focus is on
      // the second link; the key goes to the browser, which follows the
      // element's one href.
      expect(stops).toEqual(['Back', ...Array(tabs - 1).fill(whole)]);
      await page.keyboard.press('Enter');
      await expectOn(page, LINKS[0]);
    });
  }
});

// The VoiceOver spec takes these texts as the only stops that may come
// before an example's "Example" heading (EXAMPLE_SCREENS). Each screen must
// show them, so that a change to a title or a defect is caught here.
test.describe('the stops the VoiceOver spec expects above each example', () => {
  for (const [slug, [title, ...lines]] of Object.entries(EXAMPLE_SCREENS)) {
    test(`${slug} shows its title and its lines`, async ({ page }) => {
      await open(page, slug);
      await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toHaveCount(1);
      for (const line of lines) {
        await expect(page.locator('flt-semantics-host').getByText(line, { exact: true })).toHaveCount(1);
      }
    });
  }
});

// VoiceOver's final "end of group", the principal's decision of 2026-12-03
// (groupEndOf in vo/vo_logic.js): one final "end of group" straight after
// the whole expected list is recorded, not judged, on every walk (the
// owner's decision of 2026-12-15, choice A), whatever the tree says. Where
// the tree puts a group is kept as a record (GROUP_END_EXAMPLES in
// vo/c04_vo_walks.js), not a gate: recordings on 2026-12-15 heard "end of
// group" with no unnamed group around the last element. Measured here for
// every example the walk covers, in the state its walk is taken in (the
// screen opened, nothing done), as V01's tree spec does: in the semantics
// tree's document order, the last element after the heading with a name of
// its own (its aria-label or its own text), which must be the element the
// expected list ends on (LAST), and whether it has an unnamed role="group"
// ancestor, logged for each example. The record must be exactly the
// examples that do.
test.describe('the group measurement VoiceOver\'s "end of group" is recorded with', () => {
  test('the examples whose last element after the "Example" heading is inside a group are the ones recorded', async ({ page }) => {
    // The name of the element each expected list ends on: bad-out-of-order's
    // list ends on VoiceOver's "end of Read about and first. group", after
    // its last link; a link's stop is "link" and its name. Names are taken
    // with their white space run together, as VoiceOver reads them
    // (bad-merged's aria-label breaks the sentence over lines).
    const LAST = {
      'good-material': 'first.', 'good-cupertino': 'first.', 'good-custom': 'first.', 'bad-text-span': 'first.',
      'bad-out-of-order': 'stand-alone links', 'bad-colour-only': 'first.',
      'bad-merged': 'Read about links in text and stand-alone links first.',
    };
    expect(Object.keys(LAST)).toEqual(Object.keys(EXAMPLES));
    for (const [slug, name] of Object.entries(LAST)) {
      const ends = EXAMPLES[slug].at(-1);
      if (slug === 'bad-out-of-order') expect(EXAMPLES[slug].at(-2), slug).toBe(`link ${name}`);
      else expect([name, `link ${name}`], slug).toContain(ends);
    }
    const inGroup = [];
    for (const slug of Object.keys(EXAMPLES)) {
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
        return { name: (last.getAttribute('aria-label') || own(last)).replace(/\s+/g, ' ').trim(), group };
      });
      expect(found.problem, slug).toBeUndefined();
      expect(found.name, `${slug}: the last element after the heading`).toBe(LAST[slug]);
      console.log(`C04 web ${slug}: last element after the heading "${found.name}", inside a group: ${found.group}`);
      if (found.group) inGroup.push(slug);
    }
    expect(inGroup.sort()).toEqual([...GROUP_END_EXAMPLES].sort());
  });
});

// How the web VoiceOver spec judges one walk of an example screen
// (judgeExampleWalk), and repeats one that fell short (runWalks). The walks
// here are made up; VoiceOver is not used.
test.describe('the VoiceOver example walks are judged on every walk', () => {
  const expected = ['Read about', 'link links in text', 'and', 'link stand-alone links', 'first.'];
  const own = screenStops('good-material');
  const screen = (...content) => [...own, EXAMPLE_HEADING, ...content];
  const cases = [
    ['a correct walk', screen(...expected), true, 'complete'],
    // A stop read in other words, or out of its place: wrong at once.
    ['a link with no role', screen('Read about', 'links in text', 'and', 'link stand-alone links', 'first.'), true, 'wrong'],
    ['the sentence without its links, then the links', screen('Read about and first. group', 'link links in text', 'link stand-alone links'), true, 'wrong'],
    ['one link for the whole sentence', screen('link Read about links in text and stand-alone links first.'), true, 'wrong'],
    ['an empty reading', screen('', ...expected), true, 'wrong'],
    ['the links swapped', screen('Read about', 'link stand-alone links', 'and', 'link links in text', 'first.'), true, 'wrong'],
    ['a stop read twice', screen('Read about', 'link links in text', 'link links in text', 'and', 'link stand-alone links', 'first.'), true, 'wrong'],
    ['a stop after the sentence', screen(...expected, 'end of main'), true, 'wrong'],
    ['a wrong reading in a walk cut short', screen('Read about', 'links in text'), false, 'wrong'],
    // A walk that reached the end with an expected stop not read: wrong,
    // not a short capture to be walked again (Codex round 1, finding 1).
    ['a walk that reached the end without the first link', screen('Read about', 'and', 'link stand-alone links', 'first.'), true, 'wrong'],
    ['a walk that reached the end without the last words', screen('Read about', 'link links in text', 'and', 'link stand-alone links'), true, 'wrong'],
    ['a walk that skipped the first link and was cut short', screen('Read about', 'and'), false, 'wrong'],
    ['a walk with no title', [own[1], EXAMPLE_HEADING, ...expected], true, 'wrong'],
    ['a walk with no title and no description', [EXAMPLE_HEADING, ...expected], true, 'wrong'],
    ['a walk with no description', [own[0], EXAMPLE_HEADING, ...expected], true, 'wrong'],
    ['a walk with no heading', [...own, ...expected], true, 'wrong'],
    ['a walk of the sentence alone', [...expected], true, 'wrong'],
    ['a walk that reached the end having read nothing', [], true, 'wrong'],
    ['a walk that reached the end after the screen\'s own stops', [...own], true, 'wrong'],
    ['the screen\'s own stops out of their order', [own[1], own[0], EXAMPLE_HEADING, ...expected], true, 'wrong'],
    ['a stop that is not the screen\'s before the heading', ['Back button', ...own, EXAMPLE_HEADING, ...expected], true, 'wrong'],
    // No exception for an empty first stop in C04 (no C04 walk has shown it).
    ['an empty first stop for the title', ['', ...own.slice(1), EXAMPLE_HEADING, ...expected], true, 'wrong'],
    ['an empty first stop alone', [''], false, 'wrong'],
    ['an empty stop just before the heading', [...own, '', EXAMPLE_HEADING, ...expected], true, 'wrong'],
    // Cut short before the end, with every stop right so far: may be walked
    // again.
    ['an empty walk cut short', [], false, 'incomplete'],
    ['a walk cut short after the title', [own[0]], false, 'incomplete'],
    ['a walk cut short after the heading', [...own, EXAMPLE_HEADING], false, 'incomplete'],
    ['a walk cut short after the first link', screen('Read about', 'link links in text'), false, 'incomplete'],
    ['every stop read, but the end not reached', screen(...expected), false, 'incomplete'],
  ];
  for (const [what, stops, reachedEnd, verdict] of cases) {
    test(`${what}: ${verdict}`, () => {
      expect(judgeExampleWalk(stops, reachedEnd, expected, own).verdict).toBe(verdict);
    });
  }

  test('a bad example\'s own stops include its defect', () => {
    expect(screenStops('bad-merged').at(-1)).toMatch(/^Defect: /);
  });

  const judge = (stops, reachedEnd) => judgeExampleWalk(stops, reachedEnd, expected, own);
  const sequence = (...list) => {
    let i = 0;
    return { walkOnce: async () => list[i++], made: () => i };
  };
  const right = { stops: screen(...expected), reachedEnd: true };
  const short = { stops: screen('Read about'), reachedEnd: false };

  for (const [what, walk] of [
    ['a wrong reading', { stops: screen('Read about', 'links in text'), reachedEnd: true }],
    ['a walk that reached the end without the first link', { stops: screen('Read about', 'and', 'link stand-alone links', 'first.'), reachedEnd: true }],
    ['a walk with no title', { stops: [own[1], EXAMPLE_HEADING, ...expected], reachedEnd: true }],
    ['a walk with no heading', { stops: [...own, ...expected], reachedEnd: true }],
  ]) {
    test(`${what} followed by a right walk fails, and no second walk is made`, async () => {
      const { walkOnce, made } = sequence(walk, right);
      expect((await runWalks(walkOnce, judge)).verdict).toBe('wrong');
      expect(made()).toBe(1);
    });
  }

  test('a wrong walk after a short one still fails, and no third walk is made', async () => {
    const { walkOnce, made } = sequence(short, { stops: screen('Read about', 'and', 'link stand-alone links', 'first.'), reachedEnd: true }, right);
    expect((await runWalks(walkOnce, judge)).verdict).toBe('wrong');
    expect(made()).toBe(2);
  });

  test('an empty walk cut short, followed by a right one, passes on the second', async () => {
    const { walkOnce } = sequence({ stops: [], reachedEnd: false }, right);
    expect(await runWalks(walkOnce, judge)).toMatchObject({ verdict: 'complete', walks: 2 });
  });

  test('a walk cut short followed by a right one passes on the second', async () => {
    const { walkOnce, made } = sequence(short, right);
    expect(await runWalks(walkOnce, judge)).toMatchObject({ verdict: 'complete', walks: 2 });
    expect(made()).toBe(2);
  });

  test('three walks cut short fail', async () => {
    const { walkOnce } = sequence(short, short, short, right);
    expect(await runWalks(walkOnce, judge)).toMatchObject({ verdict: 'incomplete', walks: 3 });
  });

  // The decision of 2026-12-03 on a final "end of group", as C04 wires it
  // (judgeWalk, judgeOptions, walkRecord), on every walk by the owner's
  // decision of 2026-12-15 (choice A). The shared rule's own edge cases are
  // tested in vo_helpers.spec.js.
  const positioned = (stops) => stops.map((_, i) => `0, ${i * 20}, 300, ${i * 20 + 18}`);
  const witnessed = (stops, { back, forward } = {}) => {
    const positions = positioned(stops);
    const n = stops.length;
    return {
      stops, positions, reachedEnd: true,
      witness: {
        back: back ?? { phrase: stops[n - 2], position: positions[n - 2] },
        forward: forward ?? { phrase: stops[n - 1], position: positions[n - 1] },
      },
    };
  };
  const endsInGroup = witnessed(screen(...expected, END_OF_GROUP));

  test('every walk, any slug, an unknown one included, takes the rule on "end of group"', () => {
    for (const slug of [...Object.keys(EXAMPLES), 'no-such-example', '', undefined]) {
      expect(judgeOptions(slug), String(slug)).toEqual({ endOfGroup: true });
    }
    // The group measurement is a record, and does not decide the rule.
    expect([...GROUP_END_EXAMPLES].sort()).toEqual(Object.keys(EXAMPLES).sort());
  });

  test('a walk on any example, ending on a witnessed "end of group", is complete, with the note', () => {
    expect(judgeWalk(endsInGroup, expected, own, judgeOptions('good-material'))).toEqual({
      verdict: 'complete', reason: `the whole screen, every stop in its place; ${GROUP_END_NOTE}`,
    });
    // bad-out-of-order's list ends on its own group's end; the screen's
    // "end of group" comes after it.
    const outOfOrder = EXAMPLES['bad-out-of-order'];
    const ownOut = screenStops('bad-out-of-order');
    const walk = witnessed([...ownOut, EXAMPLE_HEADING, ...outOfOrder, END_OF_GROUP]);
    expect(judgeWalk(walk, outOfOrder, ownOut, judgeOptions('bad-out-of-order')).verdict).toBe('complete');
  });

  test('the same walk with the rule turned off explicitly is wrong', () => {
    expect(judgeWalk(endsInGroup, expected, own, { endOfGroup: false })).toEqual({
      verdict: 'wrong', reason: `"${END_OF_GROUP}" was read after the last expected stop`,
    });
    // judgeWalk's own default is off: the rule comes from judgeOptions.
    expect(judgeWalk(endsInGroup, expected, own).verdict).toBe('wrong');
  });

  test('every example walked is complete with a witnessed "end of group", with its options', () => {
    // No C04 example is measured outside a group (GROUP_END_EXAMPLES is
    // every example), so this is every example's walk, under the rule
    // because judgeOptions applies it on every walk.
    for (const [slug, list] of Object.entries(EXAMPLES)) {
      const walk = witnessed([...screenStops(slug), EXAMPLE_HEADING, ...list, END_OF_GROUP]);
      expect(judgeWalk(walk, list, screenStops(slug), judgeOptions(slug)).verdict, slug).toBe('complete');
    }
  });

  test('a final "end of group" whose end witness fails is wrong', () => {
    const n = endsInGroup.stops.length;
    const at = endsInGroup.positions;
    for (const [what, walk] of [
      ['no witness', { ...endsInGroup, witness: null }],
      ['back at another position', witnessed(endsInGroup.stops, { back: { phrase: 'first.', position: at[n - 3] } })],
      ['back reads another stop', witnessed(endsInGroup.stops, { back: { phrase: 'link stand-alone links', position: at[n - 2] } })],
      ['forward reads another phrase', witnessed(endsInGroup.stops, { forward: { phrase: 'end of main', position: at[n - 1] } })],
      ['forward at another position', witnessed(endsInGroup.stops, { forward: { phrase: END_OF_GROUP, position: at[n - 2] } })],
    ]) {
      const judged = judgeWalk(walk, expected, own, judgeOptions('good-material'));
      expect(judged.verdict, what).toBe('wrong');
      expect(judged.reason, what).toMatch(/end witness/);
    }
  });

  test('"end of group" after a wrong stop is still wrong', () => {
    // Straight after a stop that is not the last expected one: the rule
    // does not apply, and the stop is wrong.
    const misread = witnessed(screen('Read about', 'link links in text', 'and', 'link stand-alone links', 'first', END_OF_GROUP));
    expect(judgeWalk(misread, expected, own, judgeOptions('good-material')).verdict).toBe('wrong');
    // After the last expected stop, but with a wrong stop before it: the
    // final "end of group" is taken off, and the walk is still wrong.
    const wrongBefore = witnessed(screen('Read about', 'links in text', 'and', 'link stand-alone links', 'first.', END_OF_GROUP));
    const judged = judgeWalk(wrongBefore, expected, own, judgeOptions('good-material'));
    expect(judged.verdict).toBe('wrong');
    expect(judged.reason).toContain('"links in text"');
    // Mid-walk, between two expected stops, under the rule: wrong.
    const midWalk = witnessed(screen('Read about', END_OF_GROUP, 'link links in text', 'and', 'link stand-alone links', 'first.'));
    expect(judgeWalk(midWalk, expected, own, judgeOptions('good-material')).verdict).toBe('wrong');
    // Twice: the first is after the last expected stop.
    const twice = witnessed(screen(...expected, END_OF_GROUP, END_OF_GROUP));
    expect(judgeWalk(twice, expected, own, judgeOptions('good-material')).verdict).toBe('wrong');
  });

  test('the record shows the end witness of a walk that ended on "end of group"', () => {
    const judged = judgeWalk(endsInGroup, expected, own, judgeOptions('good-material'));
    const n = endsInGroup.stops.length;
    const at = endsInGroup.positions;
    expect(walkRecord('chromium', 'good-material', 1, endsInGroup, judged)).toBe(
      `C04VO chromium good-material-walk-1 [verdict right] | ${[...expected, END_OF_GROUP].join(' / ')} `
      + `(complete: the whole screen, every stop in its place; ${GROUP_END_NOTE}; `
      + `end witness: back "first." at ${at[n - 2]} / forward "${END_OF_GROUP}" at ${at[n - 1]}; `
      + `recorded: "first." at ${at[n - 2]}, "${END_OF_GROUP}" at ${at[n - 1]})`);
    const failed = { ...endsInGroup, witness: null };
    expect(walkRecord('webkit', 'good-material', 2, failed, judgeWalk(failed, expected, own, judgeOptions('good-material'))))
      .toMatch(/^C04VO webkit good-material-walk-2 \[verdict wrong\] \| .* \(wrong: .*; end witness: no witness; recorded: .*\)$/);
    // Any other walk keeps the record it had.
    const plain = witnessed(screen(...expected));
    expect(walkRecord('chromium', 'good-material', 1, plain, judgeWalk(plain, expected, own, judgeOptions('good-material'))))
      .toBe(`C04VO chromium good-material-walk-1 [verdict right] | ${expected.join(' / ')} (complete: the whole screen, every stop in its place)`);
  });

  test('runWalks hands the judge the whole walk, with its witness', async () => {
    const { walkOnce } = sequence(endsInGroup);
    expect(await runWalks(walkOnce, (stops, reachedEnd, walk) => judgeWalk(walk, expected, own, judgeOptions('good-material'))))
      .toMatchObject({ verdict: 'complete', walks: 1 });
  });

  test('every try of an example walk is logged', async () => {
    const { walkOnce } = sequence(short, short, right);
    const logged = [];
    await runWalks(walkOnce, judge, { log: (n, stops, judged) => logged.push([n, judged.verdict]) });
    expect(logged).toEqual([[1, 'incomplete'], [2, 'incomplete'], [3, 'complete']]);
  });
});

// Every attempt of C04's web VoiceOver walk is kept, as C08's, C09's,
// C10's, C11's and C14's are: each walk record carries its judge's status
// in a field before " | " (status), the spec adds its attempt (withAttempt,
// through keepAttempts' print), and an attempt that stops before it is done
// prints an aborted record. tool/voiceover_web.py reads those fields with
// RECORD and FIELD, copied here; tool/test_voiceover_web_c04.py runs the
// tool itself on these records.
test.describe('the C04 VoiceOver records carry their status and attempt', () => {
  const RECORD = /^C04VO (\S+) (\S+)((?: \[[^\]]*\])*) \| (.*)$/;
  const FIELD = /\[(attempt|verdict) ([^\]]+)\]|\[(aborted)\]/g;
  const parsed = (line) => {
    const m = line.match(RECORD);
    if (!m) return null;
    const fields = {};
    for (const [, name, value, aborted] of m[3].matchAll(FIELD)) {
      if (aborted) fields.aborted = true;
      else fields[name] = value;
    }
    return { browser: m[1], key: m[2], fields, spoken: m[4] };
  };
  const expected = ['Read about', 'link links in text', 'and', 'link stand-alone links', 'first.'];
  const own = screenStops('good-material');
  const walkOf = (stops, reachedEnd = true) => ({ stops: [...own, EXAMPLE_HEADING, ...stops], reachedEnd });

  test('the status field is the judge\'s verdict, "complete" read as right', () => {
    expect(status({ verdict: 'complete', reason: 'r' })).toBe('right');
    expect(status({ verdict: 'wrong', reason: 'r' })).toBe('wrong');
    expect(status({ verdict: 'incomplete', reason: 'r' })).toBe('incomplete');
    expect(() => status({ verdict: 'right', reason: 'r' })).toThrow();
    expect(() => status({ verdict: 'maybe', reason: 'r' })).toThrow();
  });

  test('a record with its attempt is read by the tool\'s parser, its status and attempt in their fields', () => {
    for (const [stops, reachedEnd, want] of [
      [expected, true, 'right'],
      [['Read about', 'links in text'], true, 'wrong'],
      [['Read about'], false, 'incomplete'],
    ]) {
      const walk = walkOf(stops, reachedEnd);
      const judged = judgeWalk(walk, expected, own, judgeOptions('good-cupertino'));
      const line = withAttempt(walkRecord('chromium', 'good-cupertino', 1, walk, judged), 0);
      expect(line).toMatch(/^C04VO chromium good-cupertino-walk-1 \[verdict \w+\] \[attempt 1\] \| /);
      expect(parsed(line), line).toMatchObject({
        browser: 'chromium', key: 'good-cupertino-walk-1', fields: { verdict: want, attempt: '1' },
      });
    }
    // Speech that looks like a field is not read as one.
    const odd = walkOf(['[verdict right] Read about'], true);
    const line = withAttempt(walkRecord('webkit', 'good-material', 2, odd, judgeWalk(odd, expected, own, judgeOptions('good-material'))), 1);
    expect(parsed(line).fields).toEqual({ verdict: 'wrong', attempt: '2' });
  });

  test('an aborted attempt has a record of its own, under the example\'s key, with the error\'s first line', () => {
    const record = abortedRecord('chromium', 'good-cupertino', new Error('no phrase\nat x'));
    expect(record).toBe('C04VO chromium good-cupertino [aborted] | no phrase');
    expect(abortedRecord('webkit', 'bad-merged', 'the test timedOut')).toBe('C04VO webkit bad-merged [aborted] | the test timedOut');
    expect(parsed(withAttempt(record, 0))).toEqual({
      browser: 'chromium', key: 'good-cupertino', fields: { aborted: true, attempt: '1' }, spoken: 'no phrase',
    });
  });
});

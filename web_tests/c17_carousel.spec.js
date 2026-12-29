// L3 for C17 Carousel on web: what is in the page for the carousel and its
// slide; what a click and each key does, with the browser's focus read from
// document.activeElement; and every text written to Flutter's polite live
// region. Then the web VoiceOver judge (vo/c17_vo_walks.js), on made-up
// phrases and on the recording; tool/test_voiceover_web_c17.py runs its walk. Spec:
// docs/specs/C17-carousel.md. Runs against the release build in build/web.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { byId, technique } from './support/techniques.js';
import { ALL as WALKED, MOVES, ROWS, UNREAD_MS, commands, focusBack, judge, judgeAgain, readBack, record, speech } from './vo/c17_vo_walks.js';

const SLIDES = [
  ['Lentil soup', 'Red lentils and cumin. Ready in 30 minutes.'],
  ['Herb omelette', 'Three eggs and chives. Ready in 10 minutes.'],
  ['Bean chilli', 'Black beans and smoked paprika. Ready in 45 minutes.'],
  ['Tomato pasta', 'Cherry tomatoes and basil. Ready in 20 minutes.'],
  ['Apple crumble', 'Baked apples and oats. Ready in 50 minutes.'],
];
const GOOD = ['good-widgets', 'good-material'];
const ALL = [...GOOD, 'bad-no-stop', 'bad-swipe-only', 'bad-dots-only', 'bad-tappable-slides'];

// Every write to Flutter's polite live region element from the moment the
// page loads (FL-010).
const RECORD_ANNOUNCEMENTS = () => {
  window.announced = [];
  let last = '';
  new MutationObserver(() => {
    // The same words again differ by a no-break space at their end.
    const raw = document.querySelector('flt-announcement-polite')?.textContent ?? '';
    const text = raw.replace(/\u00a0/g, ' ').trim();
    if (raw !== last && text) window.announced.push(text);
    last = raw;
  }).observe(document, { childList: true, characterData: true, subtree: true });
};

const carousel = (page, slug) => byId(page, `c17-${slug}-carousel`);
const position = (page, slug) => byId(page, `c17-${slug}-position`);
const { open: openPage } = technique('C17', { ready: carousel });

async function open(page, slug) {
  await page.addInitScript(RECORD_ANNOUNCEMENTS);
  await openPage(page, slug);
  // Flutter attaches its keyboard handling, and announces what is on the
  // screen (FL-010), on the next frames.
  await page.waitForTimeout(800);
}

const button = (page, name) => page.getByRole('button', { name, exact: true });

/** The announcements since the last call. */
const heard = (page) => page.evaluate(() => window.announced.splice(0));

/** The recorder works in this page load: a silence before this is one. */
async function expectSaveIsHeard(page, slug) {
  await byId(page, `c17-${slug}-save`).first().click();
  await expect.poll(async () => (await heard(page)).some((text) => text.startsWith('Saved: '))).toBe(true);
}

/**
 * The slides in the page: the names of the groups inside the carousel that
 * have one, and every slide whose name or text is there and no such group is.
 */
const slidesIn = (page, slug) => carousel(page, slug).evaluate(
  (e, slides) => {
    const groups = [...e.querySelectorAll('[role="group"][aria-label]')].map((g) => g.getAttribute('aria-label'));
    const loose = slides.filter(([name, text]) => !groups.includes(name) && (e.outerHTML.includes(name) || e.outerHTML.includes(text)));
    return [...groups, ...loose.map(([name]) => `${name}, in no group`)];
  },
  SLIDES,
);

/** The slide in the page is slide `n`, the only one, and the text says so. */
async function expectSlide(page, slug, n) {
  await expect.poll(() => slidesIn(page, slug)).toEqual([SLIDES[n - 1][0]]);
  await expect(position(page, slug)).toHaveText(`Slide ${n} of 5`);
}

/**
 * All that Chromium's accessibility tree has in the carousel, in order: role,
 * name, description, value and properties. Left out is only what says
 * nothing: ignored nodes, a generic with nothing of its own, the boxes of a
 * text's lines, where the focus is, and that a button can take it.
 */
async function outline(page, slug) {
  const cdp = await page.context().newCDPSession(page);
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `[flt-semantics-identifier="c17-${slug}-carousel"]` });
  const { node } = await cdp.send('DOM.describeNode', { nodeId });
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const under = (n) => {
    const [role, name] = [n.role?.value, n.name?.value ?? ''];
    const more = [
      ...(n.description?.value ? [`description=${n.description.value}`] : []),
      ...(n.value === undefined ? [] : [`value=${n.value.value}`]),
      ...(n.properties ?? []).filter((p) => p.name !== 'focused' && !(p.name === 'focusable' && role === 'button'))
        .map((p) => `${p.name}=${p.value.value}`),
    ];
    const silent = n.ignored || role === 'InlineTextBox' || (role === 'generic' && name === '' && more.length === 0);
    return [...(silent ? [] : [[`${role} "${name}"`, ...more].join(' ')]), ...n.childIds.flatMap((id) => under(nodes.find((c) => c.nodeId === id)))];
  };
  return under(nodes.find((n) => n.backendDOMNodeId === node.backendNodeId));
}

/** The name of the element with the browser's focus; 'outside' if it is on no element of the page's content. */
const stop = (page) => page.evaluate(() => {
  const e = document.activeElement;
  if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
  return (e.getAttribute('aria-label') ?? e.textContent).trim();
});

/**
 * Presses `key` and says whether the page got it: a key that was lost
 * leaves the same state as one that does nothing.
 */
async function press(page, key) {
  await page.evaluate(() => {
    window.arrived = null;
    window.addEventListener('keydown', (e) => { window.arrived = e.key; }, { capture: true, once: true });
  });
  await page.keyboard.press(key);
  // Flutter moves the browser's focus on the next frame.
  await page.waitForTimeout(350);
  expect(await page.evaluate(() => window.arrived), `${key} arrived`).toBeTruthy();
}

async function tabTo(page, name) {
  for (let i = 0; i < 14 && (await stop(page)) !== name; i++) await press(page, 'Tab');
  expect(await stop(page)).toBe(name);
}

/**
 * The stops from Back on, until Tab is on Back again. Left out is 'outside',
 * where focus is between two rounds. A stop of Flutter's with no element
 * (FL-864) gives that too, and is not seen here: the widget tests read
 * Flutter's own focus.
 */
async function round(page) {
  // As the screen opens the browser's focus is on Back and Flutter's is
  // nowhere: the first Tab leaves it there.
  do await press(page, 'Tab'); while (await stop(page) !== 'Back');
  const stops = [];
  let at = 'Back';
  for (let i = 0; i < 12; i++) {
    if (at !== 'outside') stops.push(at);
    await press(page, 'Tab');
    at = await stop(page);
    if (at === 'Back') return stops;
  }
  throw new Error(`Tab did not come back to Back: ${stops}`);
}

const topOfNext = (page) => button(page, 'Next slide').evaluate((e) => Math.round(e.getBoundingClientRect().top));

/** Opens the example at 200% text, 320 by 640, and goes to `name` with Tab. */
async function openLarge(page, slug, name) {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '32px'; });
  });
  await open(page, slug);
  await tabTo(page, name);
  await page.waitForTimeout(400);
}

/** A swipe to the left with one finger, over 0.6 of the slide's width. */
async function swipe(page, slug) {
  const box = await carousel(page, slug).boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const at = (x) => [{ x, y: box.y + box.height - 24 }];
  const start = box.x + box.width * 0.8;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(start) });
  for (let i = 1; i <= 10; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(start - (box.width * 0.06 * i)) });
    await page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(800);
}

// An AppBar's title names its route on Linux, where CI runs, and not on a Mac
// (FL-304). That is round the whole screen, and the carousel's own tree is
// the same: each case sets what the browser reports before the page loads.
const PLATFORMS = ['MacIntel', 'Linux x86_64'];
const report = (page, platform) => page.addInitScript((value) => {
  Object.defineProperty(Navigator.prototype, 'platform', { get: () => value });
}, platform);

test.describe('what is in the page', () => {
  for (const [slug, platform] of GOOD.flatMap((s) => PLATFORMS.map((p) => [s, p]))) {
    test(`${slug}: a group named Recipes of the week, with the buttons, the position and one slide, a group named by its title (${platform})`, async ({ page }) => {
      await report(page, platform);
      await open(page, slug);
      const root = page.getByRole('group', { name: 'Recipes of the week', exact: true });
      await expect(root).toHaveCount(1);
      for (const name of ['Previous slide', 'Next slide']) {
        await expect(root.getByRole('button', { name, exact: true })).toHaveCount(1);
      }
      for (const [i, [name, text]] of SLIDES.entries()) {
        await expectSlide(page, slug, i + 1);
        const slide = root.getByRole('group', { name, exact: true });
        await expect(slide.getByText(text)).toHaveCount(1);
        await expect(slide.getByRole('button', { name: `Save ${name}`, exact: true })).toHaveCount(1);
        const pressed = (b) => [`button "${b}"`, `StaticText "${b}"`];
        await expect.poll(() => outline(page, slug)).toEqual([
          'group "Recipes of the week"', ...pressed('Previous slide'), ...pressed('Next slide'),
          `StaticText "Slide ${i + 1} of 5"`,
          // The view's elements, two for a CarouselView.
          ...(slug === 'good-material' ? ['group ""', 'group ""'] : ['group ""']),
          `group "${name}"`, `StaticText "${text}"`, ...pressed(`Save ${name}`),
        ]);
        await button(page, 'Next slide').click();
      }
      await expectSlide(page, slug, 1);
    });
  }

  for (const slug of GOOD) {
    // FL-860: written to fail when Flutter can say "carousel" and "slide".
    // The control is the same structure in plain HTML, which can.
    test(`${slug}: neither group has a role description; plain HTML's have (FL-860)`, async ({ page }) => {
      await open(page, slug);
      const cdp = await page.context().newCDPSession(page);
      const described = async () => {
        const { nodes } = await cdp.send('Accessibility.getFullAXTree');
        // The groups with a name, and whatever else has a description.
        return nodes.map((n) => [n.name?.value ?? '', n.properties?.find((p) => p.name === 'roledescription')?.value?.value ?? null, n])
          .filter(([name, description, n]) => description !== null || (!n.ignored && name && n.role?.value === 'group'))
          .map(([name, description]) => [name, description]);
      };
      expect(await described()).toEqual([['Recipes of the week', null], ['Lentil soup', null]]);
      expect(await page.evaluate(() => document.querySelector('flt-semantics-host').outerHTML)).not.toContain('aria-roledescription');
      await page.goto('about:blank');
      await page.setContent(`<div role="group" aria-roledescription="carousel" aria-label="Recipes of the week">
        <div role="group" aria-roledescription="slide" aria-label="Lentil soup"><p>Red lentils.</p></div></div>`);
      expect(await described()).toEqual([['Recipes of the week', 'carousel'], ['Lentil soup', 'slide']]);
    });
  }

  // FL-861: a count of the slides is nowhere but in the text.
  test('good-widgets: no element has a set size (FL-861)', async ({ page }) => {
    await open(page, 'good-widgets');
    const html = await carousel(page, 'good-widgets').evaluate((e) => e.outerHTML);
    expect(html).toContain('Slide 1 of 5');
    expect(html).not.toMatch(/aria-(?:setsize|posinset)/);
  });
});

test.describe('the buttons', () => {
  for (const slug of [...GOOD, 'bad-tappable-slides']) {
    test(`${slug}: Enter and Space go through the slides and round, and back; each says its position once, and focus stays`, async ({ page }) => {
      test.setTimeout(60_000);
      await open(page, slug);
      const shown = async (n) => {
        if (slug !== 'bad-tappable-slides') await expectSlide(page, slug, n);
        else {
          await expect.poll(() => slidesIn(page, slug)).toEqual([`${SLIDES[n - 1][0]}, in no group`]);
          await expect(page.getByRole('button', { name: new RegExp(`^${SLIDES[n - 1][0]}`) })).toHaveCount(1);
        }
      };
      for (const [name, slides] of [['Next slide', [2, 3, 4, 5, 1, 2]], ['Previous slide', [1, 5, 4, 3, 2, 1]]]) {
        await tabTo(page, name);
        await heard(page);
        for (const [i, n] of slides.entries()) {
          await press(page, i % 2 ? 'Space' : 'Enter');
          await shown(n);
          await page.waitForTimeout(500);
          expect(await heard(page)).toEqual([`Slide ${n} of 5`]);
          expect(await stop(page)).toBe(name);
        }
      }
    });
  }
});

for (const slug of GOOD) {
  test(`${slug}: a swipe shows the next slide, and its position is said once`, async ({ page }) => {
    await open(page, slug);
    await heard(page);
    await swipe(page, slug);
    await expectSlide(page, slug, 2);
    await page.waitForTimeout(500);
    expect(await heard(page)).toEqual(['Slide 2 of 5']);
  });
}

test.describe('the keyboard', () => {
  for (const slug of GOOD) {
    test(`${slug}: Tab goes to Back, the two buttons and the shown slide's Save, on the first three slides, and Enter saves it`, async ({ page }) => {
      test.setTimeout(90_000);
      await open(page, slug);
      for (const [name] of SLIDES.slice(0, 3)) {
        expect(await round(page)).toEqual(['Back', 'Previous slide', 'Next slide', `Save ${name}`]);
        await tabTo(page, `Save ${name}`);
        await press(page, 'Enter');
        await expect(byId(page, `c17-${slug}-saved`)).toHaveText(`Saved: ${name}`);
        await tabTo(page, 'Next slide');
        await press(page, 'Enter');
      }
    });

    // As FL-821 says of any scroll view inside another: from a slide's
    // button Page Down is used up by the slide's own scroll view. End is
    // the browser's own key; in good-material the first one from Save is
    // used up by the element of the sideways view (FL-866, below).
    test(`${slug}: at 200% text, 320 by 640, Page Down scrolls the page from Next and not from Save; End does from both`, async ({ page }) => {
      test.setTimeout(60_000);
      for (const [name, key, moves] of [
        ['Next slide', 'PageDown', true], ['Next slide', 'End', true],
        ['Save Lentil soup', 'PageDown', false], ['Save Lentil soup', 'End', true],
      ]) {
        await openLarge(page, slug, name);
        const before = await topOfNext(page);
        await press(page, key);
        await page.waitForTimeout(400);
        if (slug === 'good-material' && name !== 'Next slide' && key === 'End') {
          expect(await topOfNext(page), 'the first End').toBe(before);
          await press(page, key);
          await page.waitForTimeout(400);
        }
        const moved = (await topOfNext(page)) < before;
        expect(moved, `${key} on ${name}`).toBe(moves);
        await expectSlide(page, slug, 1);
      }
    });
  }

  // FL-866: written to fail when the engine no longer lets the element of a
  // sideways view scroll up and down. The control is the PageView, whose
  // element is no scroll box.
  test('at 200% text End from Save moves the CarouselView\'s element in the page and not the picture; a PageView has no such element (FL-866)', async ({ page }) => {
    // Every element that is not left to overflow, whichever way.
    const boxes = (slug) => carousel(page, slug).evaluate((root) => [...root.querySelectorAll('*')]
      .map((e) => ({ x: getComputedStyle(e).overflowX, y: getComputedStyle(e).overflowY, top: Math.round(e.scrollTop) }))
      .filter(({ x, y }) => x !== 'visible' || y !== 'visible'));
    await openLarge(page, 'good-widgets', 'Save Lentil soup');
    expect(await boxes('good-widgets')).toEqual([]);
    await openLarge(page, 'good-material', 'Save Lentil soup');
    expect(await boxes('good-material')).toEqual([{ x: 'scroll', y: 'auto', top: 0 }]);
    const save = () => button(page, 'Save Lentil soup').evaluate((e) => Math.round(e.getBoundingClientRect().top));
    // Without the page's scroll bar, at the right, which fades out.
    const shot = () => page.screenshot({ clip: { x: 0, y: 0, width: 300, height: 640 } });
    const [top, picture] = [await save(), await shot()];
    await press(page, 'End');
    await page.waitForTimeout(400);
    const [box] = await boxes('good-material');
    expect(box.top).toBeGreaterThan(20);
    expect(top - (await save())).toBe(box.top);
    expect((await shot()).equals(picture), 'the picture did not move').toBe(true);
  });
});

test.describe('bad examples', () => {
  test('bad-no-stop: the slide changes with focus on a button and the pointer on the slide, and nothing is said; less motion stops it', async ({ page }) => {
    test.setTimeout(60_000);
    const slug = 'bad-no-stop';
    await open(page, slug);
    await tabTo(page, 'Next slide');
    const box = await carousel(page, slug).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height - 40);
    const from = await position(page, slug).textContent();
    await heard(page);
    await expect(position(page, slug)).not.toHaveText(from, { timeout: 6000 });
    const then = await position(page, slug).textContent();
    await expect(position(page, slug)).not.toHaveText(then, { timeout: 6000 });
    // The slide itself, not only its number: for some 11 ms the page has the
    // new number and the old slide (docs/evidence/probes/c17/web_turn.txt).
    const n = Number((await position(page, slug).textContent()).split(' ')[1]);
    await expect.poll(() => slidesIn(page, slug), { timeout: 3000 }).toEqual([SLIDES[n - 1][0]]);
    expect(await stop(page)).toBe('Next slide');
    expect(await heard(page)).toEqual([]);
    await expectSaveIsHeard(page, slug);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, slug);
    await page.waitForTimeout(9000);
    await expectSlide(page, slug, 1);
  });

  test('good-widgets: no slide changes by itself (the control)', async ({ page }) => {
    await open(page, 'good-widgets');
    await page.waitForTimeout(9000);
    await expectSlide(page, 'good-widgets', 1);
  });

  test('bad-swipe-only: no button and no key changes the slide; a swipe does', async ({ page }) => {
    test.setTimeout(60_000);
    const slug = 'bad-swipe-only';
    await open(page, slug);
    expect(await round(page)).toEqual(['Back', 'Save Lentil soup']);
    await tabTo(page, 'Save Lentil soup');
    // An arrow key moves the view a little, and it springs back.
    for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'PageDown', 'End', 'Home', 'Enter', 'Space']) {
      await press(page, key);
      await page.waitForTimeout(600);
      await expectSlide(page, slug, 1);
    }
    await expect(byId(page, `c17-${slug}-saved`)).toHaveText('Saved: Lentil soup');
    await swipe(page, slug);
    await expectSlide(page, slug, 2);
  });

  test('bad-dots-only: nothing in the page says which slide it is, before or after Next, and nothing is said', async ({ page }) => {
    const slug = 'bad-dots-only';
    await open(page, slug);
    await tabTo(page, 'Next slide');
    await heard(page);
    for (const [name] of SLIDES.slice(0, 3)) {
      await expect.poll(() => slidesIn(page, slug)).toEqual([name]);
      expect(await carousel(page, slug).evaluate((e) => e.outerHTML)).not.toMatch(/\d of \d|Slide \d|Tab \d|aria-current/);
      await press(page, 'Enter');
    }
    expect(await heard(page)).toEqual([]);
    await expectSaveIsHeard(page, slug);
  });

  test('bad-tappable-slides: the slide is a button that does nothing; good-material\'s is not', async ({ page }) => {
    const slug = 'bad-tappable-slides';
    await open(page, slug);
    const slide = page.getByRole('button', { name: /^Lentil soup/ });
    await expect(slide).toHaveCount(1);
    await tabTo(page, 'Next slide');
    await press(page, 'Tab');
    expect(await slide.evaluate((e) => e === document.activeElement)).toBe(true);
    const before = await page.evaluate(() => document.querySelector('flt-semantics-host').textContent);
    for (const key of ['Enter', 'Space']) await press(page, key);
    await slide.click();
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.querySelector('flt-semantics-host').textContent)).toBe(before);

    await open(page, 'good-material');
    await expect(page.getByRole('button', { name: /^Lentil soup/ })).toHaveCount(0);
  });
});

// The web VoiceOver walk of bad-swipe-only begins there.
test('Back is given focus with its tooltip open too, when its name is "Back Back"', async ({ page }) => {
  await open(page, 'bad-swipe-only');
  const exact = page.getByRole('button', { name: 'Back', exact: true });
  await expect(exact).toHaveCount(1);
  await exact.hover();
  await expect(page.getByRole('button', { name: 'Back Back', exact: true })).toHaveCount(1);
  await expect(exact).toHaveCount(0);
  // The pointer is not moved here, as if VoiceOver's cursor had kept it there.
  const move = page.mouse.move.bind(page.mouse);
  page.mouse.move = async () => {};
  await expect(await focusBack(page)).toBeFocused();
  await expect(exact).toHaveCount(0);
  page.mouse.move = move;
  await expect(await focusBack(page)).toBeFocused();
  await expect(exact).toHaveCount(1);
});

test.describe('the web VoiceOver judge, on made-up phrases and the recording', () => {
  const HINT = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow.';
  const GROUP_HINT = 'You are currently on a group.';
  const NOTIFICATION = 'Claude, Done, Lentil soup group To open the notifications menu, press Control-Option-N.';
  const stepped = { arrived: true, position: 'Slide 2 of 5', slide: 'Herb omelette', focus: 'Next slide' };
  const lost = { arrived: false, position: 'Slide 1 of 5', slide: 'Lentil soup', focus: 'Next slide' };
  const turned = { arrived: true, from: { position: 'Slide 1 of 5', slide: 'Lentil soup' }, position: 'Slide 2 of 5', slide: 'Herb omelette', focus: 'Next slide' };
  const NEXT = 'Next slide button Recipes of the week group';
  /** Of a turn: the last read before it gave the button's hint, and the reads were close together. */
  const CLOSE = { stood: HINT, unread: 140 };
  const verdict = (...args) => judge(...args).verdict;
  const ALL_ROWS = Object.entries(ROWS).flatMap(([slug, rows]) => Object.keys(rows).map((key) => [slug, key]));
  const WALK = ['Previous slide button', 'Next slide button', 'Slide 2 of 5', 'Herb omelette group', 'Three eggs and chives. Ready in 10 minutes.', 'Save Herb omelette button', 'end of Herb omelette group', 'end of Recipes of the week group', 'Saved: none'];
  const SOUP = ['Lentil soup group', 'Red lentils and cumin. Ready in 30 minutes.', 'Save Lentil soup button', 'Saved: none'];

  test('its examples are the technique\'s', () => expect([...WALKED].sort()).toEqual([...ALL].sort()));

  test('Next slide is read with its role and the carousel\'s name, in one phrase', () => {
    for (const said of [[NEXT], [NEXT, HINT]]) expect(verdict('good-widgets', 'next', said)).toBe('right');
    for (const said of [['Recipes of the week group', 'Next slide button'], ['Next slide button', 'Recipes of the week group'], ['Next slide button'], ['Next slide button group'], ['Next slide'], ['button Recipes of the week group'], ['Recipes of the week group'], ['Previous slide button Recipes of the week group'], [NEXT, NEXT]]) {
      expect(verdict('good-widgets', 'next', said), said.join(' / ')).toBe('wrong');
    }
    expect(verdict('good-widgets', 'next', [HINT])).toBe('incomplete');
  });

  test('a step needs the new position said, and the slide, the position and focus in the page', () => {
    expect(verdict('good-material', 'step', ['Slide 2 of 5', HINT], { state: stepped })).toBe('right');
    expect(verdict('good-material', 'step', ['Next slide button'], { state: stepped })).toBe('wrong');
    expect(verdict('good-material', 'step', ['Slide 3 of 5'], { state: stepped })).toBe('wrong');
    for (const fault of [{ focus: 'outside' }, { position: 'Slide 3 of 5' }, { slide: 'Lentil soup' }, { slide: 'Lentil soup and Herb omelette' }]) {
      expect(verdict('good-material', 'step', ['Slide 2 of 5'], { state: { ...stepped, ...fault } }), JSON.stringify(fault)).toBe('wrong');
    }
  });

  test('a lost activation is incomplete, but not when focus is elsewhere or the position is said all the same', () => {
    expect(verdict('good-material', 'step', [], { state: lost })).toBe('incomplete');
    expect(verdict('good-material', 'step', [], { state: { ...lost, focus: 'outside' } })).toBe('wrong');
    expect(verdict('good-material', 'step', ['Slide 2 of 5'], { state: lost })).toBe('wrong');
  });

  test('a walk reads the position and one slide, named, whole and in order', () => {
    expect(verdict('good-widgets', 'walk', WALK)).toBe('right');
    // Every phrase the row requires.
    for (const i of [0, 1, 2, 3, 4, 5, 8]) expect(verdict('good-widgets', 'walk', WALK.filter((_, k) => k !== i)), WALK[i]).toBe('wrong');
    for (const extra of ['Lentil soup group', 'Save Bean chilli button', 'Slide 2 of 5']) {
      expect(verdict('good-widgets', 'walk', [...WALK.slice(0, 6), extra, ...WALK.slice(6)]), extra).toBe('wrong');
    }
    expect(verdict('good-widgets', 'walk', WALK.map((p) => (p === 'Herb omelette group' ? 'group' : p)))).toBe('wrong');
  });

  test('each bad example is right only with its defect', () => {
    const only = ['Recipes of the week group', 'Slide 1 of 5', ...SOUP];
    expect(verdict('bad-swipe-only', 'walk', only)).toBe('right');
    // From Back, through the page's head; its headings have a heading's hint.
    const head = ['heading level 1 Slides that only a swipe changes', 'You are currently on a heading level 1, inside of web content.', 'Bad example for Carousel. Widgets layer', 'Defect: No key and no single tap changes the slide: only a swipe does.', 'heading level 2 Example'];
    expect(verdict('bad-swipe-only', 'walk', [...head, ...only])).toBe('right');
    expect(verdict('bad-swipe-only', 'walk', [...only, ...head])).toBe('wrong');
    expect(verdict('bad-swipe-only', 'walk', [only[0], 'Next slide button', ...only.slice(1)])).toBe('wrong');
    expect(verdict('bad-dots-only', 'walk', SOUP)).toBe('right');
    expect(verdict('bad-dots-only', 'walk', ['Slide 1 of 5', ...SOUP])).toBe('wrong');
    const slide = 'Lentil soup Red lentils and cumin. Ready in 30 minutes.';
    expect(verdict('bad-tappable-slides', 'walk', ['Slide 1 of 5', `${slide} button`])).toBe('right');
    expect(verdict('bad-tappable-slides', 'walk', ['Slide 1 of 5', slide])).toBe('wrong');
    expect(verdict('bad-no-stop', 'turn', [], { ...CLOSE, state: turned })).toBe('right');
    expect(verdict('bad-no-stop', 'turn', [HINT], { ...CLOSE, state: turned })).toBe('right');
    for (const fault of [{ position: 'Slide 1 of 5' }, { slide: 'Lentil soup' }, { slide: '' }, { focus: 'outside' }]) {
      expect(verdict('bad-no-stop', 'turn', [], { ...CLOSE, state: { ...turned, ...fault } }), JSON.stringify(fault)).toBe('wrong');
    }
    expect(verdict('bad-no-stop', 'turn', ['Slide 2 of 5'], { ...CLOSE, state: turned })).toBe('wrong');
  });

  test('what is wrong is wrong beside a notification; a notification alone proves nothing', () => {
    const mixed = `${NEXT} ${NOTIFICATION}`;
    expect(verdict('good-material', 'next', [mixed])).toBe('incomplete');
    expect(verdict('good-material', 'next', [mixed, 'Back button'])).toBe('wrong');
    expect(verdict('good-material', 'step', [mixed], { state: { ...stepped, focus: 'outside' } })).toBe('wrong');
    expect(verdict('good-material', 'next', [NOTIFICATION])).toBe('incomplete');
  });

  test('a finished capture that is silent is wrong, but not after a hint alone, which may be the row before\'s', () => {
    expect(verdict('good-material', 'next', [])).toBe('wrong');
    expect(verdict('good-material', 'next', [HINT])).toBe('incomplete');
    expect(verdict('good-material', 'step', [], { state: stepped })).toBe('wrong');
    expect(verdict('good-material', 'step', [HINT], { state: stepped })).toBe('incomplete');
    expect(verdict('good-material', 'next', [HINT, NEXT])).toBe('right');
  });

  test('a hint after the row\'s own words, or late, is wrong if it names a role the stop does not have', () => {
    const slider = 'You are currently on a slider, inside of web content.';
    const grouped = 'You are currently on a button, group, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow.';
    for (const [hint, then] of [[slider, 'wrong'], ['To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow', 'wrong'], [HINT, 'right'], [grouped, 'right'], [GROUP_HINT, 'right']]) {
      expect(verdict('good-material', 'next', [NEXT, hint]), hint).toBe(then);
      expect(verdict('good-material', 'next', [`${NEXT} ${hint}`]), hint).toBe(then);
      expect(verdict('good-material', 'next', [NEXT], { late: [hint] }), hint).toBe(then);
      expect(verdict('good-material', 'next', [hint, NEXT]), hint).toBe('right');
      expect(verdict('good-material', 'next', [hint]), hint).toBe('incomplete');
    }
    // In a walk, the role is that of the stop read last.
    const text = 'You are currently on a selectable text, inside of web content.';
    expect(verdict('good-widgets', 'walk', [...WALK.slice(0, 5), text, ...WALK.slice(5)])).toBe('right');
    expect(verdict('good-widgets', 'walk', [...WALK.slice(0, 6), text, ...WALK.slice(6)])).toBe('wrong');
  });

  // As I16's and I13's recordings have them, in Chromium.
  for (const [what, hint] of [
    ['a text in a list item', 'You are currently on a selectable list item.'],
    ['a chosen radio button', 'You are currently on a selected radio button, 1 of 4.'],
  ]) {
    test(`VoiceOver's hint on ${what} is taken whole, never as speech, and is wrong on every stop`, () => {
      expect(speech(hint)).toBe('');
      expect(speech(`Slide 2 of 5 ${hint}`)).toBe('Slide 2 of 5');
      for (const [i, phrase] of WALK.entries()) {
        for (const said of [[phrase, hint], [`${phrase} ${hint}`]]) {
          expect(verdict('good-widgets', 'walk', [...WALK.slice(0, i), ...said, ...WALK.slice(i + 1)]), said.join(' / ')).toBe('wrong');
        }
      }
      expect(verdict('good-widgets', 'walk', [hint])).toBe('incomplete');
      expect(verdict('good-material', 'step', [hint], { state: stepped })).toBe('incomplete');
      expect(verdict('good-widgets', 'next', [hint, NEXT])).toBe('right');
      expect(judge('good-widgets', 'next', [NEXT, hint]).reason).toBe(`"${hint}" names a role that is not here`);
    });
  }

  test('the order counts, and a phrase said twice is wrong, also after a notification', () => {
    for (const first of [[], [NOTIFICATION], [`Slide 2 of 5 ${NOTIFICATION}`]]) {
      expect(verdict('good-material', 'step', [...first, 'Slide 2 of 5', 'Slide 2 of 5'], { state: stepped })).toBe('wrong');
      expect(verdict('good-widgets', 'walk', [...first, ...WALK.slice(0, 4), WALK[5], WALK[4], WALK[8]])).toBe('wrong');
    }
  });

  test('a required phrase that a later one has passed over is wrong at once', () => {
    const early = (phrases, more = {}) => verdict('good-widgets', 'walk', phrases, { complete: false, ...more });
    expect(early(WALK.slice(0, 5))).toBe('incomplete');
    expect(early([...WALK.slice(0, 2), WALK[3]])).toBe('wrong');
    expect(early([...WALK.slice(0, 2), WALK[3], NOTIFICATION])).toBe('wrong');
    expect(early(WALK.slice(0, 2), { late: [WALK[3]] })).toBe('wrong');
    for (const note of [NOTIFICATION, `Slide 2 of 5 ${NOTIFICATION}`]) expect(early([...WALK.slice(0, 2), note, WALK[3]])).toBe('incomplete');
    // A notification excuses the gap it stood in, and nothing later.
    for (const note of [NOTIFICATION, `Slide 2 of 5 ${NOTIFICATION}`]) {
      const save = WALK.indexOf('Save Herb omelette button');
      expect(verdict('good-widgets', 'walk', [note, ...WALK.filter((_, k) => k !== save)])).toBe('wrong');
      expect(verdict('good-widgets', 'walk', [...WALK.slice(0, save), note, ...WALK.slice(save + 1)])).toBe('incomplete');
    }
  });

  test('late speech makes a row worse and never supplies what is missing', () => {
    expect(verdict('good-material', 'next', [NEXT], { late: ['Back button'] })).toBe('wrong');
    expect(verdict('good-material', 'step', [], { late: ['Slide 2 of 5'], state: stepped })).toBe('wrong');
    expect(verdict('good-material', 'next', [NEXT], { late: [NEXT] })).toBe('wrong');
    expect(verdict('good-material', 'next', [NEXT], { late: [HINT] })).toBe('right');
    expect(verdict('good-material', 'next', [NEXT], { late: [NOTIFICATION] })).toBe('right');
  });

  test('a turn whose slide is not its position\'s is read again, and then judged', () => {
    const gap = { ...turned, position: 'Slide 3 of 5' };
    const then = (position, slide) => verdict('bad-no-stop', 'turn', [], { ...CLOSE, state: { ...gap, again: [{ position, slide, focus: 'Next slide' }] } });
    expect(verdict('bad-no-stop', 'turn', [], { ...CLOSE, state: gap })).toBe('incomplete');
    expect(then('Slide 3 of 5', 'Bean chilli')).toBe('right');
    expect(then('Slide 3 of 5', 'Herb omelette')).toBe('wrong');
    expect(then('Slide 3 of 5', 'Apple crumble')).toBe('wrong');
    // The same slide at a later position: it does not follow.
    expect(then('Slide 4 of 5', 'Herb omelette')).toBe('wrong');
    // The first moment of the turn after it.
    expect(then('Slide 4 of 5', 'Bean chilli')).toBe('incomplete');
    expect(then('Slide 3 of 5', 'Herb omelette and Bean chilli')).toBe('incomplete');
    expect(then('Slide 3 of 5', '')).toBe('incomplete');
    expect(verdict('bad-no-stop', 'turn', [], { ...CLOSE, state: { ...gap, slide: 'Herb omelette and Bean chilli' } })).toBe('right');
  });

  test('the commands of the walks are given without Guidepup\'s own reads', async () => {
    const sent = [];
    const command = commands({ act: async (o) => sent.push(['act', o]), next: async (o) => sent.push(['next', o]), previous: async (o) => sent.push(['previous', o]) });
    await command.activate();
    await command.next();
    await command.previous();
    expect(sent).toEqual([['act', { capture: false }], ['next', { capture: false }], ['previous', { capture: false }]]);
  });

  test('a move that brought nothing but a hint leaves the walk incomplete, whatever stop near it the hint is of', () => {
    const lone = (n, hint) => verdict('good-widgets', 'walk', [...WALK.slice(0, n), hint], { lostAt: n });
    const text = 'You are currently on a selectable text, inside of web content.';
    expect(lone(2, text)).toBe('incomplete');
    expect(lone(1, HINT)).toBe('incomplete');
    expect(lone(8, text)).toBe('incomplete');
    // Not of the last stop, nor of any up to the next one that is required.
    expect(lone(4, HINT)).toBe('wrong');
    expect(lone(2, 'You are currently on a slider, inside of web content.')).toBe('wrong');
    // Once words follow, late, a hint is of them again.
    const after = (hint) => verdict('good-widgets', 'walk', [...WALK.slice(0, 3), GROUP_HINT], { lostAt: 3, late: [WALK[3], WALK[4], hint] });
    expect(after(text)).toBe('incomplete');
    expect(after(GROUP_HINT)).toBe('wrong');
    // The hint of the words before it, in the same move.
    expect(verdict('good-widgets', 'walk', [...WALK.slice(0, 3), text])).toBe('wrong');
  });

  test('a stop is missing, and not passed over, after a hint alone that names its role; only in a walk', () => {
    expect(verdict('good-widgets', 'walk', WALK.slice(1), { before: HINT })).toBe('incomplete');
    expect(verdict('good-widgets', 'walk', [WALK[0], HINT, ...WALK.slice(2)])).toBe('incomplete');
    expect(verdict('bad-dots-only', 'walk', SOUP.slice(1), { before: GROUP_HINT })).toBe('incomplete');
    for (const before of ['', 'Slide 2 of 5', `Next slide button ${HINT}`, NOTIFICATION, 'You are currently on a selectable text, inside of web content.']) {
      expect(verdict('good-widgets', 'walk', WALK.slice(1), { before }), before).toBe('wrong');
    }
    // Of a silent row too, and of a walk that ended in silence.
    expect(verdict('good-widgets', 'step', [], { before: HINT, state: stepped })).toBe('incomplete');
    expect(verdict('good-widgets', 'step', [], { before: 'Next slide button', state: stepped })).toBe('wrong');
    expect(verdict('good-widgets', 'walk', WALK.slice(0, 2), { silent: true })).toBe('incomplete');
    expect(verdict('good-widgets', 'walk', WALK.slice(0, 2))).toBe('wrong');
    expect(verdict('good-widgets', 'walk', [WALK[0], WALK[2]], { silent: true })).toBe('wrong');
    // Silence is final once the wait after the row is over, with no hint in it.
    for (const [late, over, want] of [[[], false, 'incomplete'], [[], true, 'wrong'], [[HINT], true, 'incomplete'], [['Next slide button'], false, 'wrong'], [[HINT, 'Next slide button'], true, 'wrong'], [[HINT, 'Slide 2 of 5'], true, 'wrong'], [[NOTIFICATION], true, 'incomplete'], [[NOTIFICATION, 'Slide 2 of 5'], true, 'wrong']]) {
      expect(verdict('good-widgets', 'step', [], { state: stepped, late, over }), late.join()).toBe(want);
    }
    // Later stops are not excused by it, nor one after the last phrase.
    expect(verdict('good-widgets', 'walk', [WALK[0], HINT, WALK[1], ...WALK.slice(3)])).toBe('wrong');
    expect(verdict('good-widgets', 'walk', [...WALK.slice(1, -1)], { before: HINT })).toBe('wrong');
    // The carousel's name and the new position are no stops.
    expect(verdict('good-widgets', 'next', [HINT, 'Next slide button'], { before: HINT })).toBe('wrong');
    expect(verdict('good-widgets', 'step', [HINT, 'Next slide button'], { before: HINT, state: stepped })).toBe('wrong');
  });

  test('hints and notifications alone are incomplete, wherever the closing read falls among them', () => {
    const mixed = `Next slide button ${NOTIFICATION}`;
    const lost = { ...stepped, position: 'Slide 3 of 5' };
    for (const [slug, key] of ALL_ROWS.filter(([, k]) => k !== 'turn')) {
      for (const said of [[NOTIFICATION], [HINT, NOTIFICATION], [NOTIFICATION, HINT], [mixed], [HINT, mixed], [HINT], [GROUP_HINT, HINT, NOTIFICATION]]) {
        for (let k = 0; k <= said.length; k += 1) for (const over of [true, false]) {
          const [phrases, late] = [said.slice(0, k), said.slice(k)];
          const why = `${slug}-${key}, ${phrases.join()} | ${late.join()}`;
          const state = key === 'step' ? stepped : null;
          expect(verdict(slug, key, phrases, { state, late, over }), why).toBe('incomplete');
          // The same as with all of it in time, the transcript's field too.
          expect(judge(slug, key, phrases, { state, late, over }), why).toEqual(judge(slug, key, said, { state, over }));
          if (key === 'step') expect(verdict(slug, key, phrases, { state: lost, late, over }), why).toBe('wrong');
          // With words of the row, wrong or too late, it is as it was.
          expect(verdict(slug, key, phrases, { state, late: [...late, 'Back button'], over }), why).toBe('wrong');
        }
      }
      // Its own words after silence, a notification between them or not, and nothing at all.
      const own = { next: ['Next slide button Recipes of the week group'], step: ['Slide 2 of 5'], walk: ['Saved: none'] }[key];
      const state = key === 'step' ? stepped : null;
      if (key !== 'walk') for (const late of [own, [NOTIFICATION, ...own], [...own, NOTIFICATION]]) expect(verdict(slug, key, [], { state, late }), `${slug}-${key}`).toBe('wrong');
      expect(verdict(slug, key, [], { state }), `${slug}-${key}`).toBe('wrong');
    }
    // A turn rests on silence, which a notification can hide words in. What is wrong stays so.
    const turned = { ...stepped, from: { ...stepped, position: 'Slide 1 of 5', slide: 'Lentil soup' } };
    const turn = (phrases, late, state = turned, more = CLOSE) => judge('bad-no-stop', 'turn', phrases, { ...more, state, late });
    for (const note of [NOTIFICATION, mixed]) for (const [phrases, late] of [[[note], []], [[], [note]], [[HINT], [note]], [[], [note, HINT]], [[note], [HINT]]]) {
      expect(turn(phrases, late), `${phrases.join()} | ${late.join()}`).toMatchObject({ verdict: 'incomplete', notification: true });
      expect(turn(phrases, late, { ...turned, position: 'Slide 1 of 5' }).verdict).toBe('wrong');
      expect(turn(phrases, [...late, 'Slide 3 of 5']).verdict).toBe('wrong');
      expect(turn([], [], turned, { ...CLOSE, stood: note }).verdict).toBe('incomplete');
    }
    // The button's own hint may stay, late too: it comes long after words.
    expect(turn([], [HINT]).verdict).toBe('right');
    expect(turn([HINT], ['You are currently on a selectable list item.']).verdict).toBe('incomplete');
  });

  test('a walk can make three more moves than its longest list has stops', () => {
    const longest = Math.max(...Object.values(ROWS).map(({ walk }) => walk?.list.length ?? 0));
    expect(MOVES).toBe(longest + 3);
  });

  test('every row but the turn requires something, and one that does comes after it', () => {
    for (const [slug, rows] of Object.entries(ROWS)) for (const [key, { list }] of Object.entries(rows)) {
      expect(list.some((i) => i.required), `${slug}-${key}`).toBe(key !== 'turn');
    }
    expect(Object.keys(ROWS['bad-no-stop'])).toEqual(['next', 'turn', 'walk']);
  });

  test('the move after a turn is right only if Previous slide is heard, and incomplete if nothing is', () => {
    const move = (phrases, facts) => verdict('bad-no-stop', 'walk', phrases, { before: HINT, ...facts });
    const own = 'Previous slide button';
    for (const said of [[own], [HINT, own], [own, HINT]]) expect(move(said), said.join(' / ')).toBe('right');
    expect(move([own], { late: [HINT] })).toBe('right');
    for (const before of [HINT, '', NEXT, NOTIFICATION]) for (const over of [false, true]) for (const late of [[], [HINT], [NOTIFICATION], [own]]) {
      const facts = { before, over, late, silent: true };
      const judged = judge('bad-no-stop', 'walk', [], facts);
      expect(judged.verdict, JSON.stringify(facts)).toBe('incomplete');
      expect(move([], { ...facts, late: [...late, 'Slide 4 of 5'] })).toBe('wrong');
      // Its record says so, and is judged the same again.
      if (over) {
        const line = record('chromium', 'bad-no-stop', 'walk', [], judged, facts);
        const shown = line.slice(line.indexOf(' | ') + 3);
        expect(shown).toContain('; its last move brought nothing');
        expect(judgeAgain('bad-no-stop', 'walk', shown).shown).toBe(shown);
      }
    }
    expect(judge('bad-no-stop', 'walk', [], { silent: true }).reason).toBe('nothing was heard on its one move');
    expect(judge('good-widgets', 'walk', [], { silent: true }).reason).toBe('nothing was heard on 3 moves in a row');
    for (const said of [[HINT], [NOTIFICATION], [`${own} ${NOTIFICATION}`]]) expect(move(said, { lostAt: 0 }), said.join()).toBe('incomplete');
    // What the slides do meanwhile may not be heard, nor any other stop or form.
    for (const said of [['Slide 4 of 5'], [own, 'Slide 4 of 5'], ['Tomato pasta group'], ['Next slide button'], [NEXT], ['Previous slide'], ['Previous slide button group'], [own, own]]) {
      expect(move(said), said.join(' / ')).toBe('wrong');
    }
  });

  // docs/evidence/C17/voiceover-web.md line for line: a pattern, or the
  // `[slug, key]` of the row due there. This recording has no retried walk, so
  // a Retried section is refused whatever it holds. A recording with one needs
  // each of its attempts judged again here, and a wrong one to fail.
  const TRANSCRIPT = readFileSync(new URL('../docs/evidence/C17/voiceover-web.md', import.meta.url), 'utf8');
  const DUE = [
    /^# C17 Carousel: VoiceOver transcript \(web, macOS\)$/, /^$/,
    /^Generated by `python3 tool\/voiceover_web\.py C17`\. Do not edit by hand\.$/, /^$/,
    ...['Date', 'macOS', 'Browsers', 'Guidepup', 'Flutter', 'Method'].map((name) => new RegExp(`^- ${name}: \\S`)), /^$/,
    /^Result: PASS \(6 passed \([\d.]+[ms]\)\)$/, /^$/,
    /^## chromium$/, /^$/, /^\| Example \| Spoken, in order \|$/, /^\| --- \| --- \|$/, ...ALL_ROWS,
    /^$/, // what follows the last line's end
  ];

  // What a row's line shows, or null if the line is not that row.
  const shownIn = (line, [slug, key]) => {
    const start = `| \`${slug}-${key}\` | `;
    return line?.startsWith(start) && line.endsWith(' |') ? line.slice(start.length, -2) : null;
  };

  // The first line that is not the one due, or a row that is not right again
  // from its own words; null if there is none.
  const fault = (text) => {
    const lines = text.split('\n');
    for (let i = 0; i < Math.max(lines.length, DUE.length); i += 1) {
      const [line, due] = [lines[i], DUE[i]];
      const at = `line ${i + 1}, ${line === undefined ? 'missing' : line.slice(0, 60)}`;
      if (line === undefined || due === undefined) return `${at}: not due`;
      if (due instanceof RegExp) {
        if (!due.test(line)) return `${at}: not ${due}`;
        continue;
      }
      const shown = shownIn(line, due);
      if (shown === null) return `${at}: not the row ${due.join('-')}`;
      const again = judgeAgain(...due, shown);
      if (again.status !== 'right' || again.shown !== shown) return `${at}: judged again, ${again.status}: ${again.shown}`;
    }
    return null;
  };

  // Its rows, as `[slug, key, shown]`.
  const RECORDED = ALL_ROWS.map((row) => [...row, TRANSCRIPT.split('\n').map((line) => shownIn(line, row)).find((shown) => shown !== null)]);

  test('the transcript has every row once and nothing else, and each row is right again from its own words', () => {
    expect(fault(TRANSCRIPT)).toBe(null);
  });

  test('a line too many, too few or changed in the transcript is caught', () => {
    const lines = TRANSCRIPT.split('\n');
    const at = (start) => lines.findIndex((line) => line.startsWith(start));
    const put = (i, gone, ...more) => fault(lines.toSpliced(i, gone, ...more).join('\n'));
    const row = (key, phrases, facts) => {
      const line = record('chromium', 'good-widgets', key, phrases, judge('good-widgets', key, phrases, facts), facts);
      return line.slice(line.indexOf(' | ') + 3);
    };
    const [next, last] = [at('| `good-widgets-next`'), at('| `bad-tappable-slides-walk`')];
    const [right, wrong] = [lines[next].slice('| `good-widgets-next` | '.length, -2), row('next', ['Previous slide button'], {})];
    expect(judgeAgain('good-widgets', 'next', wrong)).toEqual({ status: 'wrong', shown: wrong });

    // Rows: one it does not know, one that is wrong, one in a section of another browser.
    const unknown = `| \`good-widgets-opened\` | ${wrong} |`;
    expect(put(next, 0, unknown)).toContain('not the row good-widgets-next');
    expect(put(last + 1, 0, unknown)).toContain('good-widgets-opened');
    expect(put(next, 1, `| \`good-widgets-next\` | ${wrong} |`)).toContain('judged again, wrong');
    expect(put(next, 1, lines[next].replace('(right: ', '(wrong: '))).toContain('judged again, right');
    const webkit = ['', '## webkit', '', '| Example | Spoken, in order |', '| --- | --- |'];
    expect(put(last, 1, ...webkit, lines[last])).toContain('not the row bad-tappable-slides-walk');
    expect(put(last + 1, 0, ...webkit, lines[last])).toContain('## webkit');
    expect(put(at('## chromium'), 1, '## webkit')).toContain('not /^## chromium$/');

    // The result.
    const result = at('Result: ');
    for (const other of ['Result: FAIL (6 passed (4.5m))', 'Result: PASS (5 passed (4.5m))', 'Result: PASS (1 flaky; 5 passed (4.5m))', 'Result: PASS (1 failed; 6 passed (4.5m))',
      'Result: FAIL (6 passed (4.5m)). FAIL although Playwright passed: a complete capture was judged wrong on an attempt a retry then passed (see Retried)']) {
      expect(put(result, 1, other), other).toContain('not /^Result: PASS');
    }

    // A Retried section as tool/voiceover_web.py writes it, with a wrong attempt before a right one, and with right ones only.
    for (const [verdict, first] of [['wrong', wrong], ['right', right]]) {
      expect(put(last + 1, 0, '', '## Retried', '', '### `good-widgets-next` (chromium)', '', '| Attempt | Verdict | Spoken |', '| --- | --- | --- |',
        `| 1 | ${verdict} | ${first} |`, `| 2 | right | ${right} |`)).toContain('## Retried');
    }

    // Any line, of whatever kind: left out, doubled, or a strange one before it.
    for (let i = 0; i < lines.length; i += 1) {
      expect(put(i, 1), `without line ${i + 1}`).not.toBe(null);
      expect(put(i, 0, lines[i]), `line ${i + 1} twice`).not.toBe(null);
      for (const strange of [unknown, 'A note.', '## Notes']) expect(put(i, 0, strange), `${strange} before line ${i + 1}`).not.toBe(null);
    }
  });

  test('a step and a turn are right only with what the page showed', () => {
    const { from } = turned;
    for (const state of [null, { ...turned, from: undefined }, { ...turned, from: { ...from, slide: '' } }, { ...turned, from: { ...from, position: '' } }, { ...turned, position: '', slide: 'Lentil soup and Herb omelette' }]) {
      expect(verdict('bad-no-stop', 'turn', [], { ...CLOSE, state }), JSON.stringify(state)).toBe('incomplete');
      expect(verdict('bad-no-stop', 'turn', ['Slide 2 of 5'], { ...CLOSE, state })).toBe('wrong');
    }
    expect(verdict('bad-no-stop', 'turn', [], { ...CLOSE, state: { ...turned, from: undefined, focus: 'outside' } })).toBe('wrong');
    expect(verdict('good-widgets', 'step', ['Slide 2 of 5'])).toBe('incomplete');
    expect(verdict('good-widgets', 'step', ['Slide 3 of 5'])).toBe('wrong');
    expect(verdict('good-widgets', 'step', [])).toBe('wrong');
  });

  test('a turn whose page was read again is judged again from its record', () => {
    const gap = { ...turned, position: 'Slide 3 of 5' };
    const read = (position, slide) => ({ position, slide, focus: 'Next slide' });
    const [stale, settled] = [read('Slide 4 of 5', 'Bean chilli'), read('Slide 4 of 5', 'Tomato pasta')];
    for (const [again, verdict] of [[[read('Slide 3 of 5', 'Bean chilli')], 'right'], [[stale, settled], 'right'], [[stale, read('Slide 5 of 5', 'Tomato pasta'), read('Slide 5 of 5', 'Apple crumble')], 'right'],
      [[read('Slide 3 of 5', 'Herb omelette')], 'wrong'], [[read('Slide 3 of 5', '')], 'incomplete']]) {
      const facts = { ...CLOSE, state: { ...gap, again } };
      const line = record('chromium', 'bad-no-stop', 'turn', [], judge('bad-no-stop', 'turn', [], facts), facts);
      const shown = line.slice(line.indexOf(' | ') + 3);
      expect(line).toContain(`[verdict ${verdict}]`);
      expect(readBack(shown).facts.state).toEqual(facts.state);
      expect(judgeAgain('bad-no-stop', 'turn', shown)).toEqual({ status: verdict, shown });
      // Each reading counts, and so does the focus before them.
      for (const other of [shown.replace(/; read again, [^;\]]*(?=\])/, ''), shown.replace('focus on Next slide', 'focus on Back'), shown.replace(/(; read again, [^:]*: )[^;\]]*(?=\])/, '$1Fish pie')]) {
        if (verdict === 'right') expect(judgeAgain('bad-no-stop', 'turn', other).shown, other).not.toBe(other);
      }
    }
  });

  test('every stop and every form of the lists was heard, and what no recording heard is wrong', () => {
    for (const [slug, key, shown] of RECORDED) {
      const { phrases, facts } = readBack(shown);
      const { list } = ROWS[slug][key];
      expect(phrases.map(speech).filter((p) => p !== '')).toEqual(list.map(({ form }) => expect.stringMatching(form)));
      // The walk's first lists had these as well, from recordings of other techniques.
      for (const cut of ['group', 'end of group', 'Next slide button']) for (let i = 0; i <= phrases.length; i += 1) {
        const said = [...phrases.slice(0, i), cut, ...phrases.slice(i)];
        expect(verdict(slug, key, said, facts), `${slug}-${key}: ${said.join(' / ')}`).toBe('wrong');
      }
    }
  });

  test('a silent turn is right only if nothing can have been missed', () => {
    const turn = (stood, unread, more = {}) => verdict('bad-no-stop', 'turn', [], { state: turned, stood, unread, ...more });
    for (const stood of [HINT, '']) {
      expect(turn(stood, UNREAD_MS - 1)).toBe('right');
      expect(turn(stood, UNREAD_MS)).toBe('incomplete');
    }
    for (const stood of [NEXT, `${NEXT} ${HINT}`, `${NEXT} ${NOTIFICATION}`, NOTIFICATION, null]) for (const unread of [100, UNREAD_MS]) expect(turn(stood, unread), stood).toBe('incomplete');
    for (const unread of [null, 0, NaN]) expect(turn(HINT, unread)).toBe('incomplete');
    const facts = { state: turned, stood: HINT, unread: 140 };
    expect(record('chromium', 'bad-no-stop', 'turn', [], judge('bad-no-stop', 'turn', [], facts), facts))
      .toMatch(/\(right: the slide changed with nothing done; before it a hint, and then at most 140 ms unread\)$/);
    // What is wrong is so all the same, and no other row turns on it.
    expect(turn(NEXT, 9000, { state: { ...turned, focus: 'outside' } })).toBe('wrong');
    expect(turn(HINT, 9000, { late: ['Slide 3 of 5'] })).toBe('wrong');
    expect(verdict('good-widgets', 'step', ['Slide 2 of 5'], { state: stepped, stood: NEXT, unread: 9000 })).toBe('right');
  });
});

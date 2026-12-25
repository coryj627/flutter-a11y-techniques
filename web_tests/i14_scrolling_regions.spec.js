// L3 for I14 Scrolling regions on web (Chromium): which keys scroll which
// part of the screen, where Tab goes, what a click on the scrollbar's track
// does, and what the browser is told about a part that scrolls. Spec:
// docs/specs/I14-scrolling-regions.md. Runs against the release build in
// build/web.
//
// The browser is given only the parts in view and those a little way past
// it, and a part cut by the view's edge has the rectangle of what is in
// view. So how far a view has scrolled up or down is its element's
// scrollTop, which the engine keeps at Flutter's offset, and how far the
// row of cards has scrolled comes from the place of a card that is wholly
// in view (scrollLeft stays 0, FL-564).
import { test, expect } from '@playwright/test';
import { byId, exampleHeading, tabTo, technique } from './support/techniques.js';

const { open } = technique('I14', { ready: exampleHeading, settle: 600 });

const id = (slug, name) => `i14-${slug}-${name}`;
const PARTS = ['booking', 'boarding', 'luggage', 'animals', 'weather', 'refunds'];
const LAST_PART = 'contact';
const BOATS = ['alder', 'birch', 'cedar', 'elm', 'fern', 'hazel'];
const PHONE = { width: 320, height: 640 };

/** Opens the example's own screen and waits for it to come to rest. */
async function openScreen(page, slug) {
  await byId(page, id(slug, 'open')).click();
  await byId(page, id(slug, 'booking')).waitFor();
  await page.waitForTimeout(600);
}

/**
 * Runs in the page: the scrolling element round `el`. Its overflow is
 * "scroll", and "hidden" for a while after the mouse was used, when the
 * engine takes the pointer's events itself.
 */
const VIEW = `(el) => {
  let v = el.parentElement;
  while (v && !/scroll|hidden/.test(getComputedStyle(v).overflow)) v = v.parentElement;
  return v;
}`;

/** The scrolling element of the terms on this screen, whichever parts it has now. */
const termsView = (page, slug) => page.evaluateHandle(([start, view]) => {
  const part = [...document.querySelectorAll(`[flt-semantics-identifier^="${start}"]`)]
    .find((e) => !/-(done|continue|last|open)$/.test(e.getAttribute('flt-semantics-identifier')));
  return (0, eval)(view)(part);
}, [id(slug, ''), VIEW]);

/** How far the terms have scrolled, and how far they can. */
const scrolled = async (page, slug) => (await termsView(page, slug)).evaluate((v) => Math.round(v.scrollTop));

/**
 * Whether the element `name` is in the scrolling element round it, to 2
 * pixels: also so for a piece of it, as the element is cut to what is in
 * view. Enough for "scrolled away"; for "all of it", see `whole`.
 */
const inView = (page, slug, name) => page.evaluate(([which, view]) => {
  const el = document.querySelector(`[flt-semantics-identifier="${which}"]`);
  if (!el) return false;
  const a = el.getBoundingClientRect();
  const b = (0, eval)(view)(el).getBoundingClientRect();
  return a.height > 20 && a.top >= b.top - 2 && a.bottom <= b.bottom + 2 && a.left >= b.left - 2 && a.right <= b.right + 2;
}, [id(slug, name), VIEW]);

/**
 * Whether all of the element `name` is in view: `inView`, inside the
 * browser's viewport too, to 2 pixels, and as large as the whole of it. A
 * card is 200 wide, and at 768 pixels the track stops 1.6 short of the
 * row's end; a save- button is at least 32 high; the last part has 8 pixels
 * of room under it, which are in view only once all of it is.
 */
const whole = async (page, slug, name) => (await inView(page, slug, name)) && page.evaluate(([which, view, kind]) => {
  const el = document.querySelector(`[flt-semantics-identifier="${which}"]`);
  const a = el.getBoundingClientRect();
  if (a.top < -2 || a.left < -2 || a.bottom > innerHeight + 2 || a.right > innerWidth + 2) return false;
  if (kind === 'card') return a.width >= 195;
  if (kind === 'save') return a.height >= 32;
  return a.bottom <= (0, eval)(view)(el).getBoundingClientRect().bottom - 4;
}, [id(slug, name), VIEW, kindOf(name)]);

/** What `whole` measures of the element `name`. */
function kindOf(name) {
  if (BOATS.includes(name)) return 'card';
  if (name.startsWith('save-')) return 'save';
  if (name === LAST_PART) return 'last part';
  throw new Error(`whole does not know how large ${name} is`);
}

/** How far the row of cards has scrolled: from a card 200 wide, wholly in view. */
const rowScrolled = (page) => page.evaluate(([boats, view]) => {
  for (const [i, boat] of boats.entries()) {
    const el = document.querySelector(`[flt-semantics-identifier="i14-good-sideways-cards-${boat}"]`);
    if (!el) continue;
    const a = el.getBoundingClientRect();
    if (Math.abs(a.width - 200) < 1) return Math.round(i * 208 - (a.left - (0, eval)(view)(el).getBoundingClientRect().left));
  }
  return null;
}, [BOATS, VIEW]);

/** The example's heading on the page: it moves only when the page scrolls. */
const pageTop = (page) => exampleHeading(page).evaluate((e) => Math.round(e.getBoundingClientRect().top));

/** The test identifier of the element with DOM focus, or what it is. */
const focused = (page) => page.evaluate(() => {
  const e = document.activeElement;
  if (!e || e === document.body) return 'body';
  const own = e.closest('[flt-semantics-identifier^="i14-"]')?.getAttribute('flt-semantics-identifier');
  if (own && e.getAttribute('role') === 'button') return own;
  return `${e.getAttribute('role') ?? e.tagName.toLowerCase()} "${(e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 30)}"`;
});

async function press(page, key) {
  await page.keyboard.press(key);
  // A scroll key's movement takes 100 ms.
  await page.waitForTimeout(400);
}

/** The stops of `n` presses of Tab. */
async function stops(page, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    await press(page, 'Tab');
    out.push(await focused(page));
  }
  return out;
}

const BACK = 'button "Back"';

test.describe('a screen of text (R1)', () => {
  for (const slug of ['good-material', 'good-cupertino']) {
    test(`${slug}: the scroll keys move the text to its end and back, with focus nowhere, on Back, and on Done`, async ({ page }) => {
      await open(page, slug);
      await openScreen(page, slug);
      for (const where of ['nowhere', 'Back', 'Done']) {
        // One Tab gives Back, and exactly one more gives Done.
        if (where === 'Back') expect(await stops(page, 1)).toEqual([BACK]);
        if (where === 'Done') expect(await stops(page, 1)).toEqual([id(slug, 'done')]);
        expect(await scrolled(page, slug), where).toBe(0);
        expect(await inView(page, slug, LAST_PART), where).toBe(false);
        await press(page, 'ArrowDown');
        expect(await scrolled(page, slug), `${where}, ArrowDown`).toBe(50);
        for (let i = 0; i < 12 && !(await whole(page, slug, LAST_PART)); i++) await press(page, 'PageDown');
        expect(await whole(page, slug, LAST_PART), `${where}, PageDown to the end`).toBe(true);
        for (let i = 0; i < 12 && (await scrolled(page, slug)) > 0; i++) await press(page, 'PageUp');
        expect(await scrolled(page, slug), `${where}, PageUp to the start`).toBe(0);
        expect(await inView(page, slug, 'booking'), where).toBe(true);
      }
    });
  }

  for (const [slug, enterCloses] of [['good-material', true], ['good-cupertino', false]]) {
    test(`${slug}: Space on Done closes the screen, and Enter ${enterCloses ? 'does too' : 'does not (FL-002)'}`, async ({ page }) => {
      await open(page, slug);
      const done = byId(page, id(slug, 'done'));
      for (const key of ['Enter', 'Space']) {
        await openScreen(page, slug);
        expect(await tabTo(page, done)).toBe(true);
        await press(page, key);
        if (key === 'Enter' && !enterCloses) {
          await page.waitForTimeout(1000);
          await expect(done).toBeVisible();
          // The control: the same button, the same focus, and Space.
          await press(page, 'Space');
        }
        await expect(done).toHaveCount(0);
      }
    });
  }

  test('bad-own-controller: no key moves the text at any stop of Tab; the wheel does', async ({ page }) => {
    const slug = 'bad-own-controller';
    await open(page, slug);
    await openScreen(page, slug);
    const seen = [];
    for (let stop = 0; stop < 4; stop++) {
      if (stop > 0) seen.push(...await stops(page, 1));
      for (const key of ['PageDown', 'ArrowDown', 'End', ...(stop === 0 ? ['Space'] : [])]) {
        await press(page, key);
        expect(await scrolled(page, slug), `stop ${stop} (${seen.at(-1) ?? 'nowhere'}), ${key}`).toBe(0);
      }
    }
    // Every stop there is: Back, Done, and out of the page.
    expect(seen.slice(0, 2)).toEqual([BACK, id(slug, 'done')]);
    expect(seen[2]).toBe('body');
    const box = await byId(page, id(slug, 'boarding')).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + 10);
    await page.mouse.wheel(0, 200);
    await page.waitForTimeout(400);
    expect(await scrolled(page, slug), 'the wheel scrolls it').toBeGreaterThan(100);
  });
});

test.describe('a box of text on a page (R1)', () => {
  test('good-controls-inside: Tab goes from button to button, each in view, then to Continue', async ({ page }) => {
    const slug = 'good-controls-inside';
    await open(page, slug);
    expect(await stops(page, 1)).toEqual([BACK]);
    for (const part of PARTS) {
      expect(await stops(page, 1)).toEqual([id(slug, `save-${part}`)]);
      expect(await whole(page, slug, `save-${part}`), part).toBe(true);
    }
    expect(await stops(page, 1)).toEqual([id(slug, 'continue')]);
    expect(await scrolled(page, slug), 'the box has scrolled').toBeGreaterThan(100);
  });

  test('good-controls-inside: with focus in the box the scroll keys move it to its end; there Page Down does not go on to the page (FL-821)', async ({ page }) => {
    const slug = 'good-controls-inside';
    // Low, so that the page has room to scroll as well.
    await page.setViewportSize({ width: 320, height: 420 });
    await open(page, slug);
    expect(await tabTo(page, byId(page, id(slug, 'save-booking')))).toBe(true);
    // The page a little on, by the wheel over its margin: the box, which
    // ends below the viewport as the page opens, is then all in view.
    await page.mouse.move(4, 300);
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(400);
    const start = await scrolled(page, slug);
    await press(page, 'ArrowDown');
    expect(await scrolled(page, slug)).toBe(start + 50);
    let last = -1;
    for (let i = 0; i < 15 && (await scrolled(page, slug)) !== last; i++) {
      last = await scrolled(page, slug);
      await press(page, 'PageDown');
    }
    expect(await whole(page, slug, 'save-refunds'), 'the end of the last part is in the box').toBe(true);
    const top = await pageTop(page);
    await press(page, 'PageDown');
    expect(await pageTop(page), 'the page does not move').toBe(top);
    // The control: with focus on Continue, outside the box, it does.
    expect(await tabTo(page, byId(page, id(slug, 'continue')))).toBe(true);
    const before = await pageTop(page);
    await press(page, 'PageDown');
    expect(await pageTop(page), 'the page moves').toBeLessThan(before - 20);
  });

  test('bad-text-box: Tab goes past the box, and no key scrolls it (FL-820); the wheel does', async ({ page }) => {
    const slug = 'bad-text-box';
    await open(page, slug);
    const seen = [];
    for (let stop = 0; stop < 4; stop++) {
      if (stop > 0) seen.push(...await stops(page, 1));
      for (const key of ['PageDown', 'ArrowDown', 'End', 'Home']) {
        await press(page, key);
        expect(await scrolled(page, slug), `stop ${stop} (${seen.at(-1) ?? 'nowhere'}), ${key}`).toBe(0);
      }
    }
    // Never on the box: Back, Continue, and on past it.
    expect(seen.slice(0, 2)).toEqual([BACK, id(slug, 'continue')]);
    expect(seen).not.toContainEqual(expect.stringContaining('group'));
    await byId(page, id(slug, 'continue')).focus();
    await press(page, 'Shift+Tab');
    expect(await focused(page), 'and back past it').toBe(BACK);
    const box = await byId(page, id(slug, 'booking')).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + 10);
    await page.mouse.wheel(0, 150);
    await page.waitForTimeout(400);
    expect(await scrolled(page, slug), 'the wheel scrolls it').toBeGreaterThan(100);
  });

  test('FL-820: the box\'s element is an unnamed group with no tabindex', async ({ page }) => {
    for (const slug of ['good-controls-inside', 'bad-text-box']) {
      await open(page, slug);
      const view = await byId(page, id(slug, 'booking')).evaluate((e) => {
        let v = e.parentElement;
        while (v && !/scroll/.test(getComputedStyle(v).overflow)) v = v.parentElement;
        return { role: v.getAttribute('role'), name: v.getAttribute('aria-label'), tabindex: v.getAttribute('tabindex') };
      });
      expect(view, slug).toEqual({ role: 'group', name: null, tabindex: null });
    }
  });
});

test.describe('sideways cards (R3, R4)', () => {
  const slug = 'good-sideways-cards';

  test('at 320 pixels Tab brings every card wholly into view, and Page Down does not go on to the page (FL-821)', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page, slug);
    expect(await stops(page, 1)).toEqual([BACK]);
    for (const boat of BOATS) {
      expect(await stops(page, 1)).toEqual([id(slug, boat)]);
      expect(await whole(page, slug, boat), boat).toBe(true);
    }
    const top = await pageTop(page);
    const at = await rowScrolled(page);
    await press(page, 'PageDown');
    expect(await pageTop(page), 'the page does not move').toBe(top);
    await press(page, 'ArrowLeft');
    expect(await rowScrolled(page), 'Left moves the row').toBe(at - 50);
    await press(page, 'Enter');
    await expect(byId(page, id(slug, 'chosen'))).toHaveText('Chosen boat: Hazel');
  });

  for (const width of [320, 390, 768]) {
    test(`one click on the scrollbar's track moves the row on, and back, at ${width} pixels; no card takes the click`, async ({ page }) => {
      await page.setViewportSize({ width, height: 640 });
      await open(page, slug);
      const card = await byId(page, id(slug, 'alder')).boundingBox();
      const wide = await byId(page, id(slug, 'alder')).evaluate((e, view) => (0, eval)(view)(e).getBoundingClientRect().width, VIEW);
      // Each card's element stays where the card is drawn: none is lifted
      // (FL-564) and none has text that hangs out under it (FL-825), as
      // happens with a card whose text wraps when the edge cuts it.
      const inPlace = async () => {
        const seen = await page.locator(`[flt-semantics-identifier^="i14-${slug}-"]`).evaluateAll((all) => all
          .filter((e) => e.getAttribute('role') === 'button')
          .map((e) => ({ top: Math.round(e.getBoundingClientRect().top), over: e.scrollHeight - e.clientHeight })));
        expect(seen.length).toBeGreaterThan(1);
        for (const e of seen) expect(e).toEqual({ top: Math.round(card.y), over: 0 });
      };
      await inPlace();
      // The bar is the last 16 of the 40 pixels under the cards.
      const y = card.y + card.height + 40 - 8;
      const end = 6 * 200 + 5 * 8 - wide;
      // At the end the thumb is under the mouse, which is the last few
      // pixels.
      const nearEnd = () => whole(page, slug, 'hazel');
      let clicks = 0;
      const first = await rowScrolled(page);
      while (clicks < 9 && !(await nearEnd())) {
        await page.mouse.click(card.x + wide - 4, y);
        await page.waitForTimeout(400);
        await inPlace();
        clicks++;
        if (clicks === 1) {
          const now = await rowScrolled(page);
          if (now !== null) expect(now - first, 'one click').toBeGreaterThanOrEqual(Math.min(end - 20, wide * 0.7));
        }
      }
      expect(await nearEnd(), `the last card after ${clicks} clicks`).toBe(true);
      for (let i = 0; i < 9 && !(await whole(page, slug, 'alder')); i++) {
        await page.mouse.click(card.x + 4, y);
        await page.waitForTimeout(400);
      }
      expect(await whole(page, slug, 'alder'), 'and back').toBe(true);
      await expect(byId(page, id(slug, 'chosen'))).toHaveText('Chosen boat: none');
      // The control: the same mouse on a card chooses it.
      await byId(page, id(slug, 'alder')).click();
      await expect(byId(page, id(slug, 'chosen'))).toHaveText('Chosen boat: Alder');
    });
  }
});

test.describe('after the view was scrolled away from focus, Tab and Shift+Tab bring what they reach into view (FL-826)', () => {
  /** Turns the wheel over the view round the element `name`, by `dx` and `dy`. */
  async function wheel(page, slug, name, dx, dy) {
    const at = await byId(page, id(slug, name)).evaluate((e, view) => {
      const r = (0, eval)(view)(e).getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, VIEW);
    await page.mouse.move(at.x, at.y);
    await page.mouse.wheel(dx, dy);
    await page.waitForTimeout(400);
  }

  /** Presses `key` for each of `names`, which must take focus in turn, wholly in view. */
  async function through(page, slug, key, names) {
    for (const name of names) {
      await press(page, key);
      expect(await focused(page), key).toBe(id(slug, name));
      expect(await whole(page, slug, name), `${key}, ${name}`).toBe(true);
      // Tab leaves no part of a card out, as the track may (see `whole`).
      if (BOATS.includes(name)) {
        const wide = await byId(page, id(slug, name)).evaluate((e) => e.getBoundingClientRect().width);
        expect(wide, `${key}, ${name}`).toBeGreaterThanOrEqual(199);
      }
    }
  }

  const saves = PARTS.map((p) => `save-${p}`);
  for (const how of ['the scroll keys', 'the wheel']) {
    test(`good-controls-inside: after ${how}`, async ({ page }) => {
      const slug = 'good-controls-inside';
      await open(page, slug);
      const scroll = async (to) => {
        if (how === 'the wheel') await wheel(page, slug, 'luggage', 0, to * 4000);
        else for (let i = 0; i < 12; i++) await press(page, to > 0 ? 'PageDown' : 'PageUp');
      };
      expect(await tabTo(page, byId(page, id(slug, saves[0])))).toBe(true);
      await scroll(1);
      expect(await inView(page, slug, saves[0]), 'scrolled away').toBe(false);
      await through(page, slug, 'Tab', saves.slice(1));
      await scroll(-1);
      expect(await inView(page, slug, saves.at(-1)), 'scrolled away').toBe(false);
      await through(page, slug, 'Shift+Tab', [...saves].reverse().slice(1));
    });
  }

  test('good-sideways-cards: after the wheel', async ({ page }) => {
    const slug = 'good-sideways-cards';
    await page.setViewportSize(PHONE);
    await open(page, slug);
    expect(await tabTo(page, byId(page, id(slug, BOATS[0])))).toBe(true);
    await wheel(page, slug, 'cedar', 4000, 0);
    expect(await inView(page, slug, BOATS[0]), 'scrolled away').toBe(false);
    await through(page, slug, 'Tab', BOATS.slice(1));
    await wheel(page, slug, 'elm', -4000, 0);
    expect(await inView(page, slug, BOATS.at(-1)), 'scrolled away').toBe(false);
    await through(page, slug, 'Shift+Tab', [...BOATS].reverse().slice(1));
  });
});

test('the check for "all of it is in view" rejects a piece, and what is outside the viewport', async ({ page }) => {
  await page.setViewportSize(PHONE);
  /** One element at `el` in a view at `view`, each [left, top, width, height] in the viewport. */
  const check = async (name, el, view) => {
    const box = ([left, top, width, height]) => `position: fixed; left: ${left}px; top: ${top}px; width: ${width}px; height: ${height}px;`;
    await page.setContent(`<div style="overflow: scroll; ${box(view)}"><div flt-semantics-identifier="${id('x', name)}" style="${box(el)}"></div></div>`);
    return { whole: await whole(page, 'x', name), inView: await inView(page, 'x', name) };
  };
  const text = [16, 100, 288, 400];
  const row = [16, 100, 288, 88];
  // Whole, with the room there is; the card as the track leaves it at 768.
  expect(await check('contact', [16, 372, 288, 120], text)).toEqual({ whole: true, inView: true });
  expect(await check('hazel', [104, 100, 198.4, 88], row)).toEqual({ whole: true, inView: true });
  expect(await check('save-refunds', [16, 460, 110, 32], text)).toEqual({ whole: true, inView: true });
  // Cut to the view, as the engine does it: `inView` alone lets each pass.
  expect(await check('contact', [16, 470, 288, 30], text)).toEqual({ whole: false, inView: true });
  expect(await check('hazel', [294, 100, 10, 88], row)).toEqual({ whole: false, inView: true });
  expect(await check('hazel', [127, 100, 177, 88], row)).toEqual({ whole: false, inView: true });
  expect(await check('save-refunds', [16, 479, 110, 21], text)).toEqual({ whole: false, inView: true });
  // As large as the whole, and past its view's edge.
  expect(await check('hazel', [110, 100, 200, 88], row)).toEqual({ whole: false, inView: false });
  // Whole in its view, and the view past an edge of the viewport.
  for (const [dx, dy] of [[0, 600], [0, -140], [40, 0], [-120, 0]]) {
    const at = ([left, top, width, height]) => [left + dx, top + dy, width, height];
    expect(await check('hazel', at([104, 100, 200, 88]), at(row)), `${dx}, ${dy}`).toEqual({ whole: false, inView: true });
  }
});

test('at 320 pixels nothing but the row of cards scrolls sideways (1.4.10)', async ({ page }) => {
  await page.setViewportSize(PHONE);
  for (const slug of ['good-material', 'good-cupertino', 'good-controls-inside', 'good-sideways-cards', 'bad-text-box', 'bad-own-controller']) {
    await open(page, slug);
    if (await byId(page, id(slug, 'open')).count()) await openScreen(page, slug);
    const out = await page.evaluate(() => [...document.querySelectorAll('[flt-semantics-identifier^="i14-"]')]
      .filter((e) => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; })
      .map((e) => e.getAttribute('flt-semantics-identifier')));
    if (slug === 'good-sideways-cards') expect(out.length, 'the control: cards past the edge are seen').toBeGreaterThan(2);
    else expect(out, slug).toEqual([]);
  }
});

// L3 for V04 Inverted colours on web: what each example gives the browser's
// tree, and that none of them follows a page whose colours are inverted
// (FL-501). Spec: docs/specs/V04-inverted-colours.md. Runs against the
// release build in build/web.
//
// No browser here can be told that its colours are inverted: Chromium does
// not know the media feature, and Playwright has no switch for WebKit's. So
// the page is given a window.matchMedia that answers as an inverted one
// would, and the spec first checks that it does. That stands for what the
// browser tells the page; nothing here inverts what is on the display.
import { test, expect } from '@playwright/test';
import { byId, exampleHeading, technique } from './support/techniques.js';
import { decodePng } from './vo/v02_png.js';
import { EXPECTED, rowsOf } from './vo/v04_vo_walks.js';

const { open } = technique('V04', { ready: exampleHeading, settle: 800 });

const PHOTOS = ['good-photo', 'good-background', 'bad-background'];
const ICONS = ['good-one-colour', 'bad-one-colour'];
const ALL = [...PHOTOS, ...ICONS];

const setting = (page, slug) => byId(page, `v04-${slug}-setting`);

/**
 * Keeps every media query the page asks, and answers that its colours are
 * inverted. Once for a page: Playwright does not say in which order two
 * init scripts of one page run.
 */
const spyOnMedia = (page) => page.addInitScript(() => {
  const real = window.matchMedia.bind(window);
  window.__asked = [];
  window.matchMedia = (query) => {
    window.__asked.push(query);
    return /inverted-colors(?!: *none)/.test(query)
      ? { matches: true, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }
      : real(query);
  };
});

/** The pixels of the example's picture, row by row. */
async function picture(page, slug) {
  const clip = await byId(page, `v04-${slug}-picture`).boundingBox();
  const { width, height, at } = decodePng(await page.screenshot({ clip }));
  return Array.from({ length: width * height }, (_, i) => at(i % width, Math.floor(i / width)));
}

/** How many colours are in it: a picture that was not drawn has one. */
const colours = (pixels) => new Set(pixels).size;

test.describe('the tree', () => {
  for (const slug of ALL) {
    test(`${slug}: a name, the text and the setting, in that order`, async ({ page }) => {
      await open(page, slug);
      const at = byId(page, `v04-${slug}-picture`);
      if (PHOTOS.includes(slug)) {
        await expect(at).toHaveRole('img');
        await expect(at).toHaveAccessibleName('Sunrise over two hills');
      } else {
        // ImageIcon gives its name as text, and no image (S02 has the same of Icon).
        await expect(at).toHaveText('Uploaded');
        await expect(page.getByRole('img')).toHaveCount(0);
      }
      await expect(setting(page, slug)).toHaveText('Inverted colours: off');
      // What the VoiceOver walk expects to come to, from the page itself.
      const shown = await page.evaluate(() => [...document.querySelectorAll('flt-semantics, flt-semantics *')]
        .filter((e) => e.getAttribute('aria-label') || [...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.data.trim()))
        .map((e) => e.getAttribute('aria-label') ?? e.textContent.trim()));
      const from = shown.indexOf('Example');
      expect(shown.slice(from, from + 4)).toEqual(
        rowsOf(slug).slice(-4).map((row) => EXPECTED[slug][row].replace(/^heading level 2 | image$/g, '')));
      // And what it takes a hint to be true of: a group with no name holds all of it but the title, and no stop is a control.
      const group = page.getByRole('group');
      await expect(group).toHaveCount(1);
      await expect(group).not.toHaveAttribute('aria-label', /./);
      await expect(group.getByRole('heading', { name: 'Example' })).toHaveCount(1);
      await expect(group.locator(`[flt-semantics-identifier="v04-${slug}-picture"]`)).toHaveCount(1);
      await expect(group.getByRole('heading', { level: 1 })).toHaveCount(0);
      await expect(group.getByRole('button').or(group.getByRole('link'))).toHaveCount(0);
    });
  }
});

test.describe('a page whose browser says that its colours are inverted', () => {
  for (const slug of ALL) {
    test(`${slug}: is not told, and draws what it draws in any other`, async ({ page }) => {
      await open(page, slug);
      const plain = await picture(page, slug);
      expect(colours(plain)).toBeGreaterThan(1);

      const inverted = await page.context().newPage();
      await spyOnMedia(inverted);
      await open(inverted, slug);
      // What the engine asked, read before the control below asks its own.
      const asked = await inverted.evaluate(() => [...window.__asked]);
      // The controls: the engine's questions are seen, and the page does answer so.
      expect(asked).toContain('(prefers-color-scheme: dark)');
      expect(await inverted.evaluate(() => matchMedia('(inverted-colors: inverted)').matches)).toBe(true);
      expect(await inverted.evaluate(() => window.__asked.at(-1))).toBe('(inverted-colors: inverted)');
      expect(asked.filter((q) => q.includes('inverted-colors'))).toEqual([]);
      await expect(setting(inverted, slug)).toHaveText('Inverted colours: off');
      expect(await picture(inverted, slug)).toEqual(plain);
    });
  }

  test('forced colours are not taken for inverted ones', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await open(page, 'good-photo');
    expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
    await expect(setting(page, 'good-photo')).toHaveText('Inverted colours: off');
  });

  // Should a browser learn the feature, or Playwright to set it, this spec can use the real one.
  test('what the browser knows of the feature', async ({ page, browserName }) => {
    await open(page, 'good-photo');
    const known = await page.evaluate(() => ['none', 'inverted'].map((v) => matchMedia(`(inverted-colors: ${v})`).matches));
    expect(known).toEqual(browserName === 'chromium' ? [false, false] : [true, false]);
  });
});

test('no example scrolls sideways or loses a line in a window 320 pixels wide', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const slug of ALL) {
    await open(page, slug);
    for (const part of ['picture', 'setting']) {
      const box = await byId(page, `v04-${slug}-${part}`).boundingBox();
      expect(box.x, slug).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, slug).toBeLessThanOrEqual(320);
    }
  }
});

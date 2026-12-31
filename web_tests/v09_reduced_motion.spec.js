// L3 for V09 Reduced motion and animation control on web: what each example
// gives Chromium's accessibility tree, whether it moves, whether its button
// pauses it from the pointer and the keyboard, and whether it stops when the
// page asks for less motion (`prefers-reduced-motion: reduce`). Spec:
// docs/specs/V09-reduced-motion.md, section 6. Runs against the release
// build in build/web, in Chromium only.
//
// Motion is judged from screenshots over time, never from one: the pixels
// of a region (the van's track, or the light's status row, by the element
// with its identifier) are fingerprinted in a series of screenshots spaced
// irregularly, so that a cycle cannot alias with the spacing; "moves" needs
// several different fingerprints, "still" every one the same for longer
// than the van's whole cycle (4 s). Each screenshot is checked to show the
// light page beside the region before it is read; a region not wholly
// inside the screenshot is refused, never clipped; a read outside it
// throws.
//
// The request for less motion is Playwright's `emulateMedia`, which the
// probe found sets both of Flutter's flags (docs/evidence/probes/v09/).
// It is set before the page loads or while it runs, and witnessed in the
// page by its own `matchMedia('(prefers-reduced-motion: reduce)')`, other
// than the motion measured; and on the screen by good-pause's button,
// named for what it will do ("Play animation" when paused).
//
// The rest of this file tests the web VoiceOver judge, collector, retry
// loop, transcript judge and state fixture (web_tests/vo/v09_vo_walks.js,
// v09_vo_state.js) on made-up walks, as V06's tree spec does for V06's.
import { test, expect } from '@playwright/test';
import zlib from 'node:zlib';
import fs from 'node:fs';
import { byId, tabTo } from './support/techniques.js';
import {
  BROWSERS, END_OF_GROUP, EXAMPLE_HEADING, EXAMPLE_SCREENS, EXPECTED_STOPS, GROUP_END_EXAMPLES, RECORDED_TESTS, TRANSCRIPT_ROWS,
  collectWalk, endRow, groupEnd, helpRole, sharedWords, judgeCollectedWalk, judgeExampleWalk, judgeOptions, judgeTranscript, judgeWalk,
  positionsRow, resultProblems, runWalks, screenStops,
  spokenRole, startRow, stopsOf, stopsText, transcriptRow, unresolvedRow, witnessBackHolds,
} from './vo/v09_vo_walks.js';
import { quitVoiceOver, voiceOverRunning, withVoiceOverState } from './vo/v09_vo_state.js';

const exampleHeading = (page) => page.getByRole('heading', { name: 'Example', exact: true, level: 2 });

const SLUGS = ['good-pause', 'good-blink', 'bad-no-pause', 'bad-ignores-setting', 'bad-fast-flash'];
const VANS = ['good-pause', 'bad-no-pause', 'bad-ignores-setting'];
/** The examples that stop for the page's request for less motion. */
const FOLLOWING = ['good-pause', 'good-blink', 'bad-no-pause', 'bad-fast-flash'];
const VAN = 'Delivery van';
const STATUS = 'Live: the match has started.';
const region = (slug) => (VANS.includes(slug) ? `v09-${slug}-track` : `v09-${slug}-status`);
const what = (slug) => (VANS.includes(slug) ? 'animation' : 'blinking');
const button = (page, slug) => byId(page, `v09-${slug}-button`);

/** Whether the page's own media query matches reduce: the witness of the emulated request. */
const reduceMatches = (page) => page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);

/**
 * Opens the example `slug` from about:blank with `prefers-reduced-motion`
 * emulated as `motion` before the page loads, waiting up to 20 seconds for
 * its "Example" heading (CI's runner is about four times slower than the
 * machine these were timed on), then 800 ms; the request is witnessed in
 * the page. On CI the app once did not start at all (run 48845983379:
 * no heading in 20 seconds, a blank page, while the other examples took
 * about two seconds), so a page with no heading is loaded once more, with
 * 30 more seconds for the test, and says so in the log; a page that
 * never shows its heading still fails.
 */
async function open(page, slug, motion = 'no-preference') {
  await page.emulateMedia({ reducedMotion: motion });
  await page.goto('about:blank');
  await page.goto(`/#/t/V09/${slug}`);
  try {
    await exampleHeading(page).waitFor({ timeout: 20_000 });
  } catch {
    console.log(`V09 web ${slug}: no Example heading after 20 seconds; loading the page once more`);
    test.info().setTimeout(test.info().timeout + 30_000);
    await page.reload();
    await exampleHeading(page).waitFor({ timeout: 20_000 });
  }
  await page.waitForTimeout(800);
  expect(await reduceMatches(page), `${slug}: the page's media query`).toBe(motion === 'reduce');
}

/** What the element with `id` says: its label, or its text. */
const textOf = (page, id) => byId(page, id).evaluate((e) => (e.getAttribute('aria-label') || e.textContent || '').trim());

/** Waits up to eight seconds for `slug`'s button to be named `want`. */
async function expectButton(page, slug, want) {
  await expect.poll(() => textOf(page, `v09-${slug}-button`), { timeout: 8000 }).toBe(want);
}

// --- Pixels ---------------------------------------------------------------------

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Decodes a PNG of 8-bit RGB or RGBA, not interlaced, as Chromium writes
 * (V06's, itself V03's and V14's). Anything else throws, never falls back:
 * another colour type, another bit depth, interlacing, no header, a size of
 * 0, image data of the wrong length, or a filter type outside 0 to 4.
 */
function decodePng(buffer) {
  if (!buffer.subarray(0, 8).equals(PNG_SIGNATURE)) throw new Error('unsupported PNG: no PNG signature');
  let pos = 8;
  let width, height, channels;
  const idat = [];
  while (pos < buffer.length) {
    const length = buffer.readUInt32BE(pos);
    const type = buffer.toString('ascii', pos + 4, pos + 8);
    const body = buffer.subarray(pos + 8, pos + 8 + length);
    pos += 12 + length;
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      if (body[8] !== 8) throw new Error(`unsupported PNG: bit depth ${body[8]}`);
      if (body[12] !== 0) throw new Error('unsupported PNG: interlaced');
      channels = { 2: 3, 6: 4 }[body[9]];
      if (channels === undefined) throw new Error(`unsupported PNG: colour type ${body[9]}`);
    } else if (type === 'IDAT') idat.push(body);
    else if (type === 'IEND') break;
  }
  if (channels === undefined) throw new Error('unsupported PNG: no header');
  if (!(width > 0 && height > 0)) throw new Error(`unsupported PNG: size ${width}x${height}`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  if (raw.length !== height * (stride + 1)) {
    throw new Error(`unsupported PNG: ${raw.length} bytes of image data for ${width}x${height} at ${channels} channels`);
  }
  const out = new Uint32Array(width * height);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    if (filter > 4) throw new Error(`unsupported PNG: filter type ${filter} in row ${y}`);
    const line = Uint8Array.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? line[x - channels] : 0;
      const b = prev[x];
      const c = x >= channels ? prev[x - channels] : 0;
      let p = 0;
      if (filter === 1) p = a;
      else if (filter === 2) p = b;
      else if (filter === 3) p = (a + b) >> 1;
      else if (filter === 4) {
        const q = a + b - c;
        const pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c);
        p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      line[x] = (line[x] + p) & 255;
    }
    for (let x = 0; x < width; x++) {
      const o = x * channels;
      out[y * width + x] = (line[o] << 16) | (line[o + 1] << 8) | line[o + 2];
    }
    prev = line;
  }
  return made(width, height, out);
}

/** A screenshot's pixels; `at` throws on a read outside it, never wraps into another row. */
function made(width, height, pixels) {
  if (!(Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0 && pixels.length === width * height)) {
    throw new Error(`a screenshot of ${width}x${height} with ${pixels.length} pixels`);
  }
  return {
    width, height, pixels,
    at: (x, y) => {
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= width || y >= height) {
        throw new Error(`pixel (${x}, ${y}) is outside the ${width}x${height} screenshot`);
      }
      return pixels[y * width + x];
    },
  };
}

/**
 * The pixels a box in CSS pixels spans at a device pixel ratio of 1: its
 * edges rounded outwards. A box that is not finite, that is empty, or that
 * is not wholly inside the screenshot is refused, never clipped.
 */
function pixelsOf(s, box) {
  const { x, y, width, height } = box ?? {};
  const l = x, t = y, r = x + width, b = y + height;
  if (![l, t, r, b].every(Number.isFinite) || l < 0 || t < 0 || r > s.width || b > s.height || r - l < 1 || b - t < 1) {
    throw new Error(`box ${JSON.stringify(box)} is outside the ${s.width}x${s.height} screenshot, or empty`);
  }
  return { left: Math.floor(l), top: Math.floor(t), right: Math.ceil(r), bottom: Math.ceil(b) };
}

/** A fingerprint of every pixel of `box`: a string of them, compared whole. */
function fingerprint(s, box) {
  const p = pixelsOf(s, box);
  const parts = [];
  for (let y = p.top; y < p.bottom; y++) for (let x = p.left; x < p.right; x++) parts.push(s.at(x, y));
  return parts.join(',');
}

/** The page's colour beside `box`: the commonest of the 8 pixels at the screenshot's left edge over its rows. */
function pageBeside(s, box) {
  const p = pixelsOf(s, box);
  const counts = new Map();
  for (let y = p.top; y < p.bottom; y++) for (let x = 0; x < 8; x++) counts.set(s.at(x, y), (counts.get(s.at(x, y)) ?? 0) + 1);
  let colour = 0;
  let most = -1;
  for (const [c, n] of counts) if (n > most || (n === most && c < colour)) { colour = c; most = n; }
  return colour;
}

const LIGHT_PAGE = 0xfbf8ff;
const hex = (c) => `#${c.toString(16).padStart(6, '0').toUpperCase()}`;

/** How many fingerprints differ from the one before. */
const changes = (prints) => prints.slice(1).filter((p, i) => p !== prints[i]).length;

/**
 * Motion: at least three different fingerprints, and at least half of the
 * steps a change. A blinking light is the same at its two ends, and the fast
 * light's cycle (250 ms) is close to the screenshots' spacing, so that ten
 * screenshots of it gave only three different prints in a Chromium run
 * (V09's evidence run of 2026-12-04): different fingerprints alone are not
 * asked to be many.
 */
const moves = (prints) => new Set(prints).size >= 3 && changes(prints) * 2 >= prints.length - 1;

/** The gaps between screenshots, in milliseconds, used in turn: irregular, so that no cycle lines up with them. */
const GAPS = [170, 230, 150, 210, 190, 260, 140, 200, 180, 240];

/**
 * Fingerprints of `slug`'s region in screenshots one gap apart, for at
 * least `ms` and at least `count` of them; the light page is checked beside
 * the region in every one.
 */
async function samples(page, slug, ms, count) {
  const box = await byId(page, region(slug)).boundingBox();
  const prints = [];
  const start = Date.now();
  for (let i = 0; prints.length < count || Date.now() - start < ms; i++) {
    const s = decodePng(await page.screenshot());
    expect(hex(pageBeside(s, box)), `${slug}: the page beside the region`).toBe(hex(LIGHT_PAGE));
    prints.push(fingerprint(s, box));
    await page.waitForTimeout(GAPS[i % GAPS.length]);
  }
  console.log(`V09 web ${slug} over ${Date.now() - start} ms: ${prints.length} screenshots of ${JSON.stringify(box)}, ${new Set(prints).size} different, ${changes(prints)} changes`);
  return prints;
}

/**
 * How many screenshots "moves" takes at least: ten, and 30 of the fast
 * light. Its opacity goes down and up again in 250 ms, so a screenshot may
 * well show it as the one before did: in 227 measurements on CI (76 web
 * jobs, 2026-12-21 to 2026-12-30) 17% of the steps were no change, spread
 * as independent chances would be. At that rate more than half of nine
 * steps are no change about once in 110 measurements, and run 52859626110
 * failed so (four changes); of 29 steps, about once in 70,000.
 */
const MOVE_SHOTS = 10;
const FAST_MOVE_SHOTS = 30;

async function expectMoves(page, slug) {
  const prints = await samples(page, slug, 2000, slug === 'bad-fast-flash' ? FAST_MOVE_SHOTS : MOVE_SHOTS);
  expect(moves(prints), `${slug} moves: ${new Set(prints).size} different of ${prints.length}, ${changes(prints)} changes`).toBe(true);
}

/** Every screenshot the same for 5.5 s, longer than the van's whole cycle. */
// The first screenshot is taken a second after the call, so the frame that a
// press or a setting asked for has been drawn; motion that goes on is still
// seen, for the 5.5 s after.
async function expectStill(page, slug) {
  await page.waitForTimeout(1000);
  const prints = await samples(page, slug, 5500, 20);
  const at = prints.slice(1).map((p, i) => (p !== prints[i] ? i + 1 : -1)).filter((i) => i >= 0);
  expect(changes(prints), `${slug} is still: changes over ${prints.length} screenshots (at screenshots ${at.join(', ')})`).toBe(0);
}

test.describe('the measures', () => {
  test('the motion measure sees one pixel change, refuses a box outside the screenshot, and tells motion from stillness', () => {
    // Wide enough for the page band's eight columns.
    const w = 10, h = 4;
    const plain = () => made(w, h, new Uint32Array(w * h).fill(LIGHT_PAGE));
    const changed = (x, y, c) => { const s = plain(); s.pixels[y * w + x] = c; return s; };
    // The box (1, 1) to (5, 3).
    const box = { x: 1, y: 1, width: 4, height: 2 };
    expect(fingerprint(plain(), box)).toBe(fingerprint(plain(), box));
    for (const [x, y] of [[1, 1], [4, 1], [1, 2], [4, 2]]) {
      expect(fingerprint(changed(x, y, 0xfbf8fe), box), `(${x}, ${y}) changed`).not.toBe(fingerprint(plain(), box));
    }
    for (const [x, y] of [[0, 1], [5, 1], [1, 0], [1, 3]]) {
      expect(fingerprint(changed(x, y, 0), box), `(${x}, ${y}) is outside`).toBe(fingerprint(plain(), box));
    }
    // A box of fractional pixels takes every pixel it touches.
    expect(pixelsOf(plain(), { x: 0.5, y: 0.5, width: 1, height: 1 })).toEqual({ left: 0, top: 0, right: 2, bottom: 2 });
    expect(pageBeside(plain(), box)).toBe(LIGHT_PAGE);
    expect(moves(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'])).toBe(true);
    expect(moves(['1', '2', '3', '4', '1', '2', '3', '4', '1', '2'])).toBe(true);
    expect(moves(Array(10).fill('7')), 'still').toBe(false);
    expect(moves(['1', '2', '1', '2', '1', '2', '1', '2', '1', '2']), 'two states').toBe(false);
    expect(moves(['1', '2', '3', '1', '2', '1', '3', '2', '1', '1']), 'three prints, eight changes: the fast light aliased').toBe(true);
    expect(moves(['1', '2', '3', '3', '3', '3', '3', '3', '2', '1']), 'three prints, four changes').toBe(false);
    expect(moves(['1', '1', '1', '1', '1', '2', '3', '4', '4', '4']), 'one jump').toBe(false);
    // The fast light's 30 screenshots: as many of the steps must be a change.
    const thirty = (changing) => Array.from({ length: FAST_MOVE_SHOTS }, (_, i) => String(Math.min(i, changing) % 4));
    expect(changes(thirty(14))).toBe(14);
    expect(moves(thirty(14)), 'thirty prints, still after 14 changes').toBe(false);
    expect(moves(thirty(15)), 'thirty prints, 15 changes').toBe(true);
    expect(changes(['3', '3', '3'])).toBe(0);
    expect(changes(['1', '2', '1', '2', '1'])).toBe(4);
    // Each control is refused by its own guard, with its own message.
    const s = plain();
    for (const [name, b] of [
      ['past the left edge', { x: -0.5, y: 0, width: 1, height: 1 }],
      ['past the right edge', { x: 9.5, y: 0, width: 1, height: 1 }],
      ['above the top', { x: 0, y: -0.5, width: 1, height: 1 }],
      ['past the bottom', { x: 0, y: 3.5, width: 1, height: 1 }],
      ['empty', { x: 1, y: 1, width: 0, height: 1 }],
      ['not a number', { x: NaN, y: 0, width: 1, height: 1 }],
      ['infinite', { x: 0, y: 0, width: Infinity, height: 1 }],
    ]) {
      const message = `box ${JSON.stringify(b)} is outside the ${w}x${h} screenshot, or empty`;
      expect(() => fingerprint(s, b), `a region ${name}`).toThrow(message);
      expect(() => pageBeside(s, b), `a page band ${name}`).toThrow(message);
    }
    // Playwright's boundingBox() gives null for an element not shown.
    expect(() => fingerprint(s, null), 'no box').toThrow(/^box null is outside/);
    for (const [name, x, y] of [['past the right edge, which flat indexing would wrap', w, 0], ['past the left edge', -1, 1],
      ['above the top', 0, -1], ['past the bottom', 0, h], ['between two pixels', 0.5, 0]]) {
      expect(() => s.at(x, y), `a read ${name}`).toThrow(`pixel (${x}, ${y}) is outside the ${w}x${h} screenshot`);
    }
    // A screenshot narrower than the page band's eight columns: refused,
    // never clamped.
    const narrow = made(6, 4, new Uint32Array(24).fill(LIGHT_PAGE));
    expect(() => pageBeside(narrow, box)).toThrow('pixel (6, 1) is outside the 6x4 screenshot');
    expect(() => made(2, 2, new Uint32Array(3))).toThrow('a screenshot of 2x2 with 3 pixels');
  });

  test('the PNG decoder reads 8-bit RGB and RGBA, and throws on any other form, never falling back', () => {
    const chunk = (type, body) => {
      const head = Buffer.alloc(8);
      head.writeUInt32BE(body.length, 0);
      head.write(type, 4, 'ascii');
      return Buffer.concat([head, body, Buffer.alloc(4)]);
    };
    const png = ({ width = 2, height = 5, depth = 8, colour = 2, interlace = 0, rows, filters = [0, 1, 2, 3, 4], channels = 3, signature = true } = {}) => {
      const ihdr = Buffer.alloc(13);
      ihdr.writeUInt32BE(width, 0);
      ihdr.writeUInt32BE(height, 4);
      ihdr[8] = depth; ihdr[9] = colour; ihdr[12] = interlace;
      const data = rows ?? Buffer.concat(Array.from({ length: height }, (_, y) => Buffer.from([filters[y % filters.length], ...Array(width * channels).fill(0)])));
      return Buffer.concat([signature ? PNG_SIGNATURE : Buffer.alloc(8), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(data)), chunk('IEND', Buffer.alloc(0))]);
    };
    expect([...decodePng(png()).pixels]).toEqual(Array(10).fill(0));
    expect([...decodePng(png({ colour: 6, channels: 4 })).pixels]).toEqual(Array(10).fill(0));
    const rows = Buffer.from([1, 10, 20, 30, 5, 5, 5, 2, 1, 1, 1, 1, 1, 1]);
    expect([...decodePng(png({ height: 2, rows })).pixels]).toEqual([0x0a141e, 0x0f1923, 0x0b151f, 0x101a24]);
    for (const [name, options, message] of [
      ['grey', { colour: 0, channels: 1 }, /^unsupported PNG: colour type 0$/],
      ['a palette', { colour: 3, channels: 1 }, /^unsupported PNG: colour type 3$/],
      ['grey with alpha', { colour: 4, channels: 2 }, /^unsupported PNG: colour type 4$/],
      ['16 bits a channel', { depth: 16 }, /^unsupported PNG: bit depth 16$/],
      ['interlaced', { interlace: 1 }, /^unsupported PNG: interlaced$/],
      ['no signature', { signature: false }, /^unsupported PNG: no PNG signature$/],
      ['no width', { width: 0 }, /^unsupported PNG: size 0x5$/],
      ['image data one row short', { rows: Buffer.alloc(4 * 7) }, /^unsupported PNG: 28 bytes of image data for 2x5 at 3 channels$/],
      ['a filter type of 5', { height: 1, rows: Buffer.from([5, 0, 0, 0, 0, 0, 0]) }, /^unsupported PNG: filter type 5 in row 0$/],
    ]) {
      expect(() => decodePng(png(options)), name).toThrow(message);
    }
  });
});

test.describe('what each example gives the accessibility tree', () => {
  for (const slug of SLUGS) {
    test(`${slug}: its region by its words, and its button by role and name`, async ({ page }) => {
      await open(page, slug);
      await expect(byId(page, region(slug))).toHaveCount(1);
      expect(await textOf(page, region(slug))).toBe(VANS.includes(slug) ? VAN : STATUS);
      if (slug === 'bad-no-pause') {
        await expect(button(page, slug)).toHaveCount(0);
        await expect(page.getByRole('button', { name: /^(Pause|Play) / })).toHaveCount(0);
      } else {
        await expect(page.getByRole('button', { name: `Pause ${what(slug)}`, exact: true })).toHaveCount(1);
        await expect(button(page, slug)).toHaveAttribute('role', 'button');
        expect(await textOf(page, `v09-${slug}-button`)).toBe(`Pause ${what(slug)}`);
      }
    });
  }
});

test.describe('WCAG 2.2.2: it moves, and a button pauses it', () => {
  test('every example moves with no motion preference', async ({ page }) => {
    test.setTimeout(90_000);
    for (const slug of SLUGS) {
      await open(page, slug);
      await expectMoves(page, slug);
    }
  });

  test('each button pauses and plays its motion, named for what it will do', async ({ page }) => {
    test.setTimeout(120_000);
    for (const slug of SLUGS.filter((s) => s !== 'bad-no-pause')) {
      await open(page, slug);
      await expectMoves(page, slug);
      await button(page, slug).click();
      await expectButton(page, slug, `Play ${what(slug)}`);
      await expectStill(page, slug);
      await button(page, slug).click();
      await expectButton(page, slug, `Pause ${what(slug)}`);
      await expectMoves(page, slug);
    }
  });

  test('the keyboard: Tab reaches good-pause\'s button, Space pauses, Enter plays', async ({ page }) => {
    test.setTimeout(45_000);
    await open(page, 'good-pause');
    expect(await tabTo(page, button(page, 'good-pause'), 12), 'Tab reaches the button').toBe(true);
    await page.keyboard.press('Space');
    await expectButton(page, 'good-pause', 'Play animation');
    await expectStill(page, 'good-pause');
    await page.keyboard.press('Enter');
    await expectButton(page, 'good-pause', 'Pause animation');
    await expectMoves(page, 'good-pause');
  });

  test('bad-no-pause has no control, and still moves after more than five seconds', async ({ page }) => {
    test.setTimeout(30_000);
    await open(page, 'bad-no-pause');
    await expect(button(page, 'bad-no-pause')).toHaveCount(0);
    await page.waitForTimeout(5500);
    await expectMoves(page, 'bad-no-pause');
  });
});

test.describe('less motion: prefers-reduced-motion', () => {
  test('reduce before the page loads: the examples that follow it open still; bad-ignores-setting moves', async ({ page }) => {
    test.setTimeout(120_000);
    for (const slug of FOLLOWING) {
      await open(page, slug, 'reduce');
      if (slug !== 'bad-no-pause') await expectButton(page, slug, `Play ${what(slug)}`);
      await expectStill(page, slug);
    }
    // Under the same request, the control that the measure sees motion there.
    await open(page, 'bad-ignores-setting', 'reduce');
    await expectButton(page, 'bad-ignores-setting', 'Pause animation');
    await expectMoves(page, 'bad-ignores-setting');
  });

  test('reduce while the page runs: good-pause stops, and moves again when it is turned back; bad-ignores-setting moves on', async ({ page }) => {
    test.setTimeout(90_000);
    await open(page, 'good-pause');
    await expectMoves(page, 'good-pause');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await reduceMatches(page)).toBe(true);
    await expectButton(page, 'good-pause', 'Play animation');
    await expectStill(page, 'good-pause');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    expect(await reduceMatches(page)).toBe(false);
    await expectButton(page, 'good-pause', 'Pause animation');
    await expectMoves(page, 'good-pause');

    await open(page, 'bad-ignores-setting');
    await expectMoves(page, 'bad-ignores-setting');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await reduceMatches(page)).toBe(true);
    await page.waitForTimeout(1000);
    await expectButton(page, 'bad-ignores-setting', 'Pause animation');
    await expectMoves(page, 'bad-ignores-setting');
  });

  test('the user\'s own choice holds: under reduce, good-pause\'s button plays it', async ({ page }) => {
    test.setTimeout(45_000);
    await open(page, 'good-pause', 'reduce');
    await expectButton(page, 'good-pause', 'Play animation');
    await expectStill(page, 'good-pause');
    await button(page, 'good-pause').click();
    await expectButton(page, 'good-pause', 'Pause animation');
    await expectMoves(page, 'good-pause');
  });
});

// The web VoiceOver judge's "end of group" rule (END_OF_GROUP, groupEnd in
// web_tests/vo/v09_vo_walks.js) applies only where the example's last
// element is inside a group on the web. Measured here for every example:
// the examples marked (GROUP_END_EXAMPLES) are exactly those whose last
// element, the element of the last expected stop, has a role="group"
// ancestor.
test('the examples marked for "end of group" are those whose last element is inside a group', async ({ page }) => {
  test.setTimeout(45_000);
  const inGroup = [];
  for (const slug of SLUGS) {
    await open(page, slug);
    const last = slug === 'bad-no-pause' ? byId(page, region(slug)) : button(page, slug);
    await expect(last).toHaveCount(1);
    if (await last.evaluate((e) => e.parentElement?.closest('[role="group"]') != null)) inGroup.push(slug);
  }
  expect(inGroup.sort()).toEqual([...GROUP_END_EXAMPLES].sort());
  expect(Object.keys(EXPECTED_STOPS).sort()).toEqual([...SLUGS].sort());
});

// What the VoiceOver spec expects above each example's "Example" heading
// (EXAMPLE_SCREENS in vo/v09_vo_walks.js): each screen must show those
// texts, so that a change to a title or a defect is caught here.
test.describe('the stops the VoiceOver spec expects above each example', () => {
  for (const [slug, [title, ...lines]] of Object.entries(EXAMPLE_SCREENS)) {
    test(`${slug} shows its title and its lines`, async ({ page }) => {
      await open(page, slug);
      await expect(page.getByRole('heading', { name: title, exact: true, level: 1 })).toHaveCount(1);
      for (const line of lines) await expect(page.getByText(line, { exact: true })).toHaveCount(1);
    });
  }
});

// The judge, the collector, the retry loop and the transcript judge are
// S12's (web_tests/vo/s12_vo_walks.js on main), and so are the tests below,
// carried over from web_tests/s12_hiding_content.spec.js to V03's screens,
// to V06's (web_tests/v06_reflow_adaptive_layout.spec.js, branch
// v06-reflow-adaptive-layout), and from there to V09's, every rule kept.
// Left out with V06's table's end (TABLE_END) and its first recording: the
// tests of those, which are V06's screens' own. Where the cases need a
// longer list with roles (a stop inserted after the second, one lost three
// from the end, a help message tied to a role), they are drawn on
// good-pause's screen with a made-up content of four stops, MADE_UP, an
// image and a button among them; the transcript judge's cases use V09's own
// rows.
const MADE_UP = ['Uploaded image', 'report.pdf', 'Refresh button', 'Teal section'];
const IMAGE_HELP = 'You are currently on an image, inside of web content.';
const BUTTON_HELP = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space.';

// How the web VoiceOver spec judges one walk's stops (judgeWalk, S16's, on
// S08's judgeExampleWalk). The walks here are made up; VoiceOver is not
// used. Each test names every case it holds.
test.describe('the VoiceOver example walks are judged on every walk', () => {
  const own = screenStops('good-pause');
  const expected = MADE_UP;
  const [image, file, refresh, section] = expected;
  const HELP = IMAGE_HELP;
  const screen = (...content) => [...own, EXAMPLE_HEADING, ...content];
  const cases = [
    ['the whole screen, every stop in its place', screen(...expected), true, 'complete'],
    ['the picture not read', screen(file, refresh, section), true, 'wrong'],
    ['a stop read in other words', screen(image, file, 'Refresh', section), true, 'wrong'],
    ['the stops swapped', screen(file, image, refresh, section), true, 'wrong'],
    ['the last stop missing', screen(image, file, refresh), true, 'wrong'],
    ['a stop after the last expected one', screen(...expected, 'Extra'), true, 'wrong'],
    ['an empty stop put in, so that every later stop comes late', screen('', ...expected), true, 'wrong'],
    ['the title read as an empty phrase, every later stop right', ['', ...own.slice(1), EXAMPLE_HEADING, ...expected], true, 'incomplete'],
    ['a stop read as an empty phrase, every other stop right', screen(image, '', refresh, section), true, 'incomplete'],
    ['an empty first stop and a wrong reading later', ['', ...own.slice(1), EXAMPLE_HEADING, image, 'Report', refresh, section], true, 'wrong'],
    ['an empty first stop and a walk that reached the end short', ['', ...own.slice(1), EXAMPLE_HEADING, image], true, 'wrong'],
    ['an empty phrase after the last expected stop', screen(...expected, ''), true, 'wrong'],
    ['every stop an empty phrase', Array(7).fill(''), true, 'incomplete'],
    ['a help message, with no positions', screen(image, HELP, file, refresh, section), true, 'wrong'],
    ['no title', [own[1], EXAMPLE_HEADING, ...expected], true, 'wrong'],
    ['no description', [own[0], EXAMPLE_HEADING, ...expected], true, 'wrong'],
    ['no heading', [...own, ...expected], true, 'wrong'],
    // A walk that ran out of moves is wrong: with 40 moves it can only have
    // gone on past the screen.
    ['an empty walk that ran out of moves', [], false, 'wrong'],
    ['a walk that ran out of moves after the heading', screen(), false, 'wrong'],
    ['every stop read, but the end not reached', screen(...expected), false, 'wrong'],
  ];
  test(`the judge: whole screens, wrong readings, short walks, and empty captures (${cases.length} cases)`, () => {
    for (const [what, stops, reachedEnd, verdict] of cases) {
      expect(judgeWalk(stops, reachedEnd, expected, own).verdict, what).toBe(verdict);
    }
  });

  // A help message is left out only when the walk's positions tie it to the
  // stop before it: same position, a reading before it, and its role in
  // that reading (helpAfterStop). This rule is tested only on these made-up
  // walks: no V06 recording has been made.
  const at = (stops, same = []) => {
    const out = [];
    stops.forEach((_, i) => out.push(same.includes(i) ? out[i - 1] : `p${i}`));
    return out;
  };
  const whole = screen(...expected);
  const n = whole.length;
  const afterImage = own.length + 2;
  const helpCases = [
    ['image help after the picture, at its position: left out',
      screen(image, HELP, file, refresh, section), at(screen(image, HELP, file, refresh, section), [afterImage]), 'complete'],
    ['button help after Refresh, at its position: left out',
      screen(image, file, refresh, BUTTON_HELP, section), at(screen(image, file, refresh, BUTTON_HELP, section), [afterImage + 2]), 'complete'],
    ['image help at a new position after the whole screen (an extra element): fails', [...whole, HELP], at([...whole, HELP]), 'wrong'],
    ['button help after the last text, which has no role, at its position: fails', [...whole, BUTTON_HELP], at([...whole, BUTTON_HELP], [n]), 'wrong'],
    ['image help after Refresh, at its position: fails (the roles differ)',
      screen(image, file, refresh, HELP, section), at(screen(image, file, refresh, HELP, section), [afterImage + 2]), 'wrong'],
    ['help in place of an expected stop: fails', screen(image, HELP, refresh, section), at(screen(image, HELP, refresh, section)), 'wrong'],
    ['help after an empty stop, at its position: fails', screen(image, '', HELP, refresh, section),
      at(screen(image, '', HELP, refresh, section), [afterImage + 1]), 'wrong'],
    ['help with positions of the wrong length: fails', [...whole, HELP], at(whole), 'wrong'],
    ['image help after the title heading, at its position: fails', [own[0], HELP, ...whole.slice(1)],
      at([own[0], HELP, ...whole.slice(1)], [1]), 'wrong'],
    // S17's rule: help about a heading is tied to a heading's reading.
    ['heading help after the title heading, at its position: left out (S17\'s rule)',
      [own[0], 'You are currently on a heading level 1, inside of web content.', ...whole.slice(1)],
      at([own[0], 'You are currently on a heading level 1, inside of web content.', ...whole.slice(1)], [1]), 'complete'],
    ['heading help after a plain text, at its position: fails',
      [...whole, 'You are currently on a heading, inside of web content.'],
      at([...whole, 'You are currently on a heading, inside of web content.'], [n]), 'wrong'],
  ];
  test(`a help message is left out only when tied to the stop before it, by position and spoken role (${helpCases.length} cases)`, () => {
    for (const [what, stops, positions, verdict] of helpCases) {
      expect(judgeWalk(stops, true, expected, own, positions).verdict, what).toBe(verdict);
    }
  });

  test('a reading\'s spoken role comes from its role part only, and a help message names its role', () => {
    const roles = [
      ['heading level 1 Animation with no pause', 'heading level 1'],
      ['heading level 2 Example', 'heading level 2'],
      ['Animation with no pause', null],
      // V06's tabs: no V09 screen has one, and the role is not kept.
      ['Search tab, 2 of 3', null],
      ['Uploaded image', 'image'],
      ['Refresh button', 'button'],
      ['report.pdf', null],
      ['Delivery van', null],
      ['Live: the match has started.', null],
      ['Pause animation button', 'button'],
      ['Play blinking button', 'button'],
      ['Defect: The van moves and cannot be paused.', null],
    ];
    for (const [reading, role] of roles) expect(spokenRole(reading), reading).toBe(role);
    expect(helpRole(IMAGE_HELP)).toBe('image');
    expect(helpRole(BUTTON_HELP)).toBe('button');
    // VoiceOver's other wording (S08's ninth web recording).
    expect(helpRole('You are currently in a empty group.')).toBe('group');
    expect(helpRole('You are currently in a list, inside of web content.')).toBe('list');
    expect(helpRole('report.pdf')).toBe(null);
  });
});

// S16's regression cases, carried over to S12's screens, to V03's, to
// V06's, and here to V09's. VO_SLUG is the example the made-up walks are
// drawn on, with MADE_UP as its content (WALK_EXPECTED); WRONG_TITLE is
// another V09 example's title, read where VO_SLUG's is expected; TIED is a
// help message that the positions tie to the stop before it
// (helpAfterStop), at `after` in the whole screen of `slug`, a row of the
// transcript: help about a heading after the "Example" heading (S17's rule:
// help about "a heading" is tied to a heading's reading), as no V09 screen
// has a button anywhere but last.
const VO_SLUG = 'good-pause';
const WALK_EXPECTED = MADE_UP;
const WRONG_TITLE = `heading level 1 ${EXAMPLE_SCREENS['bad-ignores-setting'][0]}`;
const HEADING_HELP = 'You are currently on a heading, inside of web content.';
const TIED = {
  slug: 'good-pause',
  after: screenStops('good-pause').length,
  help: HEADING_HELP,
};
const VO_HELP_PREFIX = /^You are currently (?:on|in) /;
// The end witness's move back may read VoiceOver's help about the stop
// before the last (witnessBackHolds; S12's rule, the principal's decision
// of 2026-11-28): `pair` is a reading with a spoken role and a stop after
// it, `help` names that role, `wrongHelp` another; `row` is a transcript
// row whose stop before the last has that role: bad-no-pause, whose stop
// before the last is the "Example" heading.
const WITNESS = {
  row: 'bad-no-pause',
  help: HEADING_HELP,
  wrongHelp: BUTTON_HELP,
  pair: [EXAMPLE_HEADING, 'Delivery van'],
};

// How the walks are made again (runWalks), judged by judgeWalk as the
// VoiceOver spec's walks are, and the screens and lists every judge reads.
// Each test names every case it holds, and fails on the first case whose
// verdict is not the one given, with the case's name.
test.describe('the VoiceOver walks are made again only while incomplete', () => {
  const own = screenStops(VO_SLUG);
  const expected = WALK_EXPECTED;
  const whole = [...own, EXAMPLE_HEADING, ...expected];

  test('every screen: a bad example\'s own stops end with its defect, no screen has a custom solution note, and no expected stop is empty or help', () => {
    for (const slug of Object.keys(EXAMPLE_SCREENS)) {
      if (slug.startsWith('bad-')) expect(screenStops(slug).at(-1), slug).toMatch(/^Defect: /);
      expect(screenStops(slug).some((s) => s.startsWith('Custom solution')), slug).toBe(false);
    }
    for (const [row, { expected: stops, screen }] of Object.entries(TRANSCRIPT_ROWS)) {
      for (const s of [...screen, ...stops]) expect(s !== '' && !VO_HELP_PREFIX.test(s), `${row}: "${s}"`).toBe(true);
    }
  });

  test('walks are made again only while incomplete, at most three, every try is logged, and a wrong walk ends the example', async () => {
    const judge = (stops, reachedEnd) => judgeWalk(stops, reachedEnd, expected, own);
    const right = { stops: whole, reachedEnd: true };
    const short = { stops: whole.slice(0, 3), reachedEnd: false };
    const wrong = { stops: [WRONG_TITLE, ...whole.slice(1)], reachedEnd: true };
    const emptyTitle = { stops: ['', ...whole.slice(1)], reachedEnd: true };
    const pastEnd = { stops: [...whole, ''], reachedEnd: true };
    const cases = [
      ['a wrong reading, then a right walk', [wrong, right], 'wrong', 1],
      ['a complete walk plus an empty stop past the end, then a right walk', [pastEnd, right], 'wrong', 1],
      ['an empty first stop, then a right walk', [emptyTitle, right], 'complete', 2],
      ['an empty first stop, then a wrong reading, then a right walk', [emptyTitle, wrong, right], 'wrong', 2],
      ['three empty captures, then a right walk', [emptyTitle, emptyTitle, emptyTitle, right], 'incomplete', 3],
      // A walk that ran out of moves is wrong for good (judgeWalk, rule 4).
      ['a walk that ran out of moves, then a right one', [short, right], 'wrong', 1],
      ['an empty first stop, then a walk that ran out of moves, then a right one', [emptyTitle, short, right], 'wrong', 2],
    ];
    for (const [what, walks, verdict, made] of cases) {
      let i = 0;
      const logged = [];
      const result = await runWalks(async () => walks[i++], judge, { log: (w, stops, judged) => logged.push([w, judged.verdict]) });
      expect(result.verdict, what).toBe(verdict);
      expect(i, `${what}: walks made`).toBe(made);
      expect(logged.map(([w]) => w), `${what}: every try logged`).toEqual(Array.from({ length: made }, (_, k) => k + 1));
    }
  });
});

// The walk (collectWalk in web_tests/vo/v09_vo_walks.js), driven by made-up
// screens and captures: a screen is a list of elements, each a phrase at a
// position; `next` and `previous` move a cursor over it, and `capture`
// reads what a capture function makes of the element the cursor is on.
test.describe('the VoiceOver walk keeps every unchanged read and needs a witness for its end', () => {
  const slug = VO_SLUG;
  const own = screenStops(slug);
  const expected = WALK_EXPECTED;
  const words = [...own, EXAMPLE_HEADING, ...expected];
  const at = (i) => `${10 + i}, ${100 + 20 * i}, 300, ${118 + 20 * i}`;
  // The capture before the first move: the walk begins on Back.
  const START = { phrase: 'Back button', position: '10, 60, 300, 78' };
  /** A screen of `elements` ({ phrase, position }) and a capture rule. */
  const drive = (elements, reads = (cursor, el, count) => el, max = 40) => {
    let cursor = -1;
    let count = 0;
    return collectWalk({
      next: async () => { cursor = Math.min(cursor + 1, elements.length - 1); },
      previous: async () => { cursor = Math.max(cursor - 1, 0); },
      capture: async () => { count++; return reads(cursor, elements[cursor], count); },
      start: START,
      max,
    });
  };
  const screen = words.map((phrase, i) => ({ phrase, position: at(i) }));
  const judge = (walk) => judgeCollectedWalk(walk, expected, own);
  const heading = own.length; // the index of the Example heading
  const extra = { phrase: 'Extra', position: at(90) };
  const injected = [...screen.slice(0, heading + 1), extra, ...screen.slice(heading + 1)];
  // A capture that loses the move onto the element at `index` of
  // `elements`, once: it reads the previous element again (stale), or an
  // empty phrase at the previous bounds. A later capture there, the end
  // witness's included, reads the element.
  const losing = (elements, index, as = 'stale') => {
    let lost = false;
    return (c, el) => {
      if (c !== index || lost) return el;
      lost = true;
      return as === 'stale' ? elements[index - 1] : { phrase: '', position: elements[index - 1].position };
    };
  };
  const wrongTitle = [{ phrase: WRONG_TITLE, position: at(0) }, ...screen.slice(1)];
  const atStart = (c, el, n) => (n === 1 ? { phrase: WRONG_TITLE, position: START.position } : el);
  const run = async (walks) => {
    let i = 0;
    let latest;
    const result = await runWalks(async () => { latest = walks[i++]; return latest; }, () => judge(latest));
    return { ...result, made: i };
  };

  test('made-up walks: a whole screen passes, and each fault fails or is not complete', async () => {
    const right = await drive(screen);
    expect(judge(right).verdict, 'the whole screen').toBe('complete');
    expect(right.witness.back).toEqual(screen.at(-2));
    expect(right.witness.forward).toEqual(screen.at(-1));
    expect(right.unresolved).toEqual([]);
    expect(right.positions).toEqual(screen.map((e) => e.position));

    let frozenAt = -1;
    const cases = [
      // The capture froze at the heading: every later element reads as the
      // heading at its position, so the walk looks ended there, and the
      // move back reads the heading again at its own position.
      ['a frozen capture with elements after it', await drive(screen, (c, el) => {
        if (el.phrase === EXAMPLE_HEADING && frozenAt < 0) frozenAt = c;
        return frozenAt >= 0 ? screen[frozenAt] : el;
      }), 'wrong'],
      // From the heading on every read is an empty phrase at the heading's
      // position.
      ['empty phrases with frozen bounds', await drive(screen, (c, el) => (c >= heading
        ? { phrase: '', position: at(heading) } : el)), 'wrong'],
      // The move back at the end reads the last element again where it is.
      ['a wrong witness: the move back reads the last stop', await drive(screen, (c, el, n) => (n === words.length + 3
        ? screen.at(-1) : el)), 'wrong'],
      ['a wrong witness: the move back reads an empty phrase', await drive(screen, (c, el, n) => (n === words.length + 3
        ? { phrase: '', position: at(words.length - 2) } : el)), 'wrong'],
      ['a wrong witness: the move back reads the right words at the last stop\'s position', await drive(screen, (c, el, n) => (n === words.length + 3
        ? { phrase: words.at(-2), position: at(words.length - 1) } : el)), 'wrong'],
      // The right words of the stop before the last (unique on the
      // screen) at a position other than its recorded one: since Codex's
      // review of 9355dca the position is required for every stop.
      ['a wrong witness: the move back reads the right unique words at 0, 0, 0, 0', await drive(screen, (c, el, n) => (n === words.length + 3
        ? { phrase: words.at(-2), position: '0, 0, 0, 0' } : el)), 'wrong'],
      ['a wrong witness: the move back reads the right unique words at another non-final stop\'s position', await drive(screen, (c, el, n) => (n === words.length + 3
        ? { phrase: words.at(-2), position: at(1) } : el)), 'wrong'],
      ['a wrong witness: the move forward reads another place', await drive(screen, (c, el, n) => (n === words.length + 4
        ? { phrase: words.at(-1), position: '1, 1, 1, 1' } : el)), 'wrong'],
      ['a wrong witness: the move forward reads another stop', await drive(screen, (c, el, n) => (n === words.length + 4
        ? { phrase: 'Extra', position: at(words.length - 1) } : el)), 'wrong'],
      // One stale read at an element mid-walk (the previous phrase and
      // bounds), then the walk moves on: that element is never a stop.
      ['one stale read at an unexpected element mid-walk', await drive(injected,
        (c, el) => (el === extra ? screen[heading] : el)), 'incomplete'],
      // One empty read at an element mid-walk, at the previous bounds.
      ['one empty read at an unexpected element mid-walk', await drive(injected,
        (c, el) => (el === extra ? { phrase: '', position: screen[heading].position } : el)), 'incomplete'],
      // A repeated heading mid-walk at the heading's bounds.
      ['the Example heading read again mid-walk at its bounds', await drive(
        [...screen.slice(0, heading + 1), screen[heading], ...screen.slice(heading + 1)]), 'incomplete'],
      // A walk that runs out of moves is wrong for good (judgeWalk, rule 4).
      ['a walk exhausted at the move limit', await drive(screen, undefined, 3), 'wrong'],
      ['a screen of one stop', await drive(screen.slice(0, 1)), 'wrong'],
      // A help message read after the last element, at its position, is a
      // stop (new words), the walk's last; the witness's move back then
      // reads the element before it, not the stop before the last, so the
      // walk fails for good: the help rule cannot leave it out. (S08's
      // fourth recording read a list's help after "end of list".)
      ['a help message at the last element\'s position, after its reading', await drive(screen, (c, el, n) => (
        n > words.length && c === words.length - 1 ? { phrase: TIED.help, position: at(words.length - 1) } : el)), 'wrong'],
    ];
    for (const [what, walk, verdict] of cases) {
      expect(judge(walk).verdict, `${what}: ${JSON.stringify(walk)}`).toBe(verdict);
    }
  });

  test('the reviewer\'s frozen capture, with elements after the last expected stop, would pass without the witness, and fails with it', async () => {
    const elements = [...screen, { phrase: 'Extra 0', position: at(80) }, extra];
    const walk = await drive(elements, (c, el) => (c >= screen.length ? screen.at(-1) : el));
    expect(walk.stops).toEqual(words);
    expect(judgeExampleWalk(walk.stops, true, expected, own).verdict).toBe('complete');
    expect(walk.witness.back).toEqual(screen.at(-1));
    expect(walk.problem).toMatch(/^the end is not witnessed/);
    expect(judge(walk).verdict).toBe('wrong');
  });

  test('a lost capture (stale, or empty at the old bounds) is a gap: incomplete when nothing is wrong, wrong for good otherwise', async () => {
    // At an unexpected element mid-walk: the stops are exactly the screen,
    // and only the unresolved read shows an element went unrecorded.
    for (const as of ['stale', 'empty']) {
      const walk = await drive(injected, losing(injected, heading + 1, as));
      expect(walk.stops, as).toEqual(words);
      expect(walk.reachedEnd, as).toBe(true);
      expect(walk.problem, as).toBeNull();
      // Without the unresolved read the stops would judge complete.
      expect(judgeExampleWalk(walk.stops, true, expected, own).verdict, as).toBe('complete');
      const phrase = as === 'empty' ? '' : EXAMPLE_HEADING;
      expect(walk.unresolved, as).toEqual([{ after: heading + 1, phrase, position: at(heading) }]);
      expect(judge(walk).verdict, as).toBe('incomplete');
      expect(unresolvedRow(slug, 1, walk.unresolved), as).toBe(
        `| \`${slug}-walk-1-unresolved\` | after stop ${heading + 1}: "${phrase}" at ${at(heading)} |`);
    }
    // At an expected stop: the stops lack it, which alone judges wrong; the
    // gap makes the walk incomplete, walked again.
    // Three from the end, so that neither of the last two, which the
    // witness reads, is the one lost.
    const lostAt = words.length - 3;
    const lost = await drive(screen, losing(screen, lostAt));
    expect(lost.stops).toEqual(words.filter((_, i) => i !== lostAt));
    expect(lost.unresolved).toEqual([{ after: lostAt, phrase: words[lostAt - 1], position: at(lostAt - 1) }]);
    expect(judgeExampleWalk(lost.stops, true, expected, own).verdict).toBe('wrong');
    expect(judge(lost).verdict).toBe('incomplete');
    // At the stop before the last: the move back reads it, which the stops
    // do not have before the last, so the witness fails, for good.
    const beforeLast = await drive(screen, losing(screen, screen.length - 2));
    expect(beforeLast.unresolved).toHaveLength(1);
    expect(beforeLast.problem).toMatch(/^the end is not witnessed: a move back read/);
    expect(judge(beforeLast).verdict).toBe('wrong');
  });

  // judgeWalk: an unresolved read is a gap in the walk, never a pass for
  // what was captured around it.
  test('a wrong verdict wins over a gap, and a gap passes over at most the next expected stop', async () => {
    const extraFirst = [...screen.slice(0, heading + 1), extra, { phrase: 'Extra 2', position: at(91) }, ...screen.slice(heading + 1)];
    const wrongAfter = [...screen.slice(0, heading + 1), extra, { phrase: 'Wrong', position: at(92) }, ...screen.slice(heading + 2)];
    const cases = [
      ['a wrong title, then one stale read', await drive(wrongTitle, losing(wrongTitle, 2)), 'wrong'],
      ['a wrong title, then one empty read', await drive(wrongTitle, losing(wrongTitle, 2, 'empty')), 'wrong'],
      // An extra stop captured before the read that was lost.
      ['an extra stop before the lost read', await drive(extraFirst, losing(extraFirst, heading + 2)), 'wrong'],
      // A wrong stop captured after the gap.
      ['a wrong stop after the gap', await drive(wrongAfter, losing(wrongAfter, heading + 1)), 'wrong'],
      // A right prefix, one lost read, then the next expected stop (the
      // lost read was an extra element) or the one after it (the lost read
      // was the next expected stop): both stay incomplete.
      ['a right prefix, one lost extra element, then the next expected stop', await drive(injected, losing(injected, heading + 1)), 'incomplete'],
      ['a right prefix, one lost expected stop, then the one after it', await drive(screen, losing(screen, words.length - 3)), 'incomplete'],
    ];
    for (const [what, walk, verdict] of cases) {
      expect(judge(walk).verdict, `${what}: ${JSON.stringify(walk.stops)} ${JSON.stringify(walk.unresolved)}`).toBe(verdict);
    }
    // The same rule on stops alone, with gaps given as "after stop K".
    const byGaps = (stops, gaps, reachedEnd = true) => judgeWalk(stops, reachedEnd, expected, own, undefined, gaps).verdict;
    const gapCases = [
      ['a gap after the heading, then the next expected stop', words, [heading + 1], 'incomplete'],
      ['a gap after the heading, then the stop after the next', words.filter((_, i) => i !== heading + 1), [heading + 1], 'incomplete'],
      ['a gap, then a stop two places on', [...words.slice(0, heading), words.at(-1)], [heading], 'wrong'],
      ['a wrong title before a gap', [WRONG_TITLE, ...words.slice(1)], [heading + 1], 'wrong'],
      ['a stop past the end after a gap', [...words, 'Extra'], [heading + 1], 'wrong'],
      ['the end reached with an expected stop neither read nor lost', words.slice(0, -1), [1], 'wrong'],
      ['a walk that ran out of moves, with a gap', words, [heading + 1], 'wrong', false],
      ['no gap, every stop right', words, [], 'complete'],
    ];
    for (const [what, stops, gaps, verdict, reachedEnd] of gapCases) {
      expect(byGaps(stops, gaps, reachedEnd), what).toBe(verdict);
    }
  });

  // The fourth review of S16's walk: the first capture reads a wrong title
  // at the start's bounds (Back's, which had not changed yet). Compared
  // with the start capture, its words are new, so it is a stop, judged
  // wrong.
  test('a wrong first title at the start bounds is a stop, judged wrong, not a gap', async () => {
    const elements = [{ phrase: 'x', position: START.position }, ...screen.slice(1)];
    const walk = await drive(elements, atStart);
    expect(walk.unresolved).toEqual([]);
    expect(walk.stops[0]).toBe(WRONG_TITLE);
    expect(walk.start).toEqual(START);
    expect(judge(walk).verdict).toBe('wrong');
    // A first capture that repeats the start at its bounds is a gap, and
    // the next stop the title: incomplete, walked again.
    const repeat = await drive([{ phrase: 'x', position: START.position }, ...screen],
      (c, el, n) => (n === 1 ? START : el));
    expect(repeat.unresolved).toEqual([{ after: 0, phrase: START.phrase, position: START.position }]);
    expect(judge(repeat).verdict).toBe('incomplete');
    // No unresolved read carries words other than the previous stop's.
    for (const w of [walk, repeat]) {
      for (const u of w.unresolved) expect([w.stops[u.after - 1] ?? START.phrase, '']).toContain(u.phrase);
    }
  });

  test('in the retry loop a wrong walk ends the example, and a clean walk after it is never made', async () => {
    const cases = [
      ['a wrong first title at the start bounds', [await drive([{ phrase: 'x', position: START.position }, ...screen.slice(1)], atStart)]],
      ['a wrong title, then one stale read', [await drive(wrongTitle, losing(wrongTitle, 2))]],
      ['a wrong title, then one empty read', [await drive(wrongTitle, losing(wrongTitle, 2, 'empty'))]],
      ['a walk exhausted at the move limit', [await drive(screen, undefined, 3)]],
      ['a wrong title, then a stale read, after a walk with a gap and nothing wrong', [await drive(injected, losing(injected, heading + 1)),
        await drive(wrongTitle, losing(wrongTitle, 2))]],
    ];
    for (const [what, walks] of cases) {
      const result = await run([...walks, await drive(screen)]);
      expect(result.verdict, what).toBe('wrong');
      expect(result.made, what).toBe(walks.length);
    }
    // A walk with a gap and nothing wrong, then a clean one: complete on the second.
    const healed = await run([await drive(injected, losing(injected, heading + 1)), await drive(screen)]);
    expect(healed).toMatchObject({ verdict: 'complete', walks: 2, made: 2 });
  });

  // The principal's decision of 2026-12-03 (END_OF_GROUP, groupEnd): one
  // final "end of group", after the expected list, on a marked example, is
  // recorded and not judged, with its end witness (back the last expected
  // stop at its recorded position, forward "end of group"). Every other case
  // stays wrong for good.
  test('"end of group" once, after the whole list, on a marked example, with its witness: recorded, not judged', async () => {
    expect(judgeOptions(slug)).toEqual({ endOfGroup: true });
    expect(judgeOptions('no-such-example')).toEqual({ endOfGroup: false });
    const OTHER = '1, 1, 1, 1';
    const witnessOf = (stops, back = {}, forward = {}) => ({
      back: { phrase: stops.at(-2), position: at(stops.length - 2), ...back },
      forward: { phrase: stops.at(-1), position: at(stops.length - 1), ...forward },
    });
    const walkOf = (stops, extra = {}) => ({
      stops, positions: stops.map((_, i) => at(i)), reachedEnd: true, unresolved: [], problem: null,
      witness: witnessOf(stops), ...extra,
    });
    const n = words.length;
    const withEnd = [...words, END_OF_GROUP];
    const judged = (w, marked = true) => judgeCollectedWalk(w, expected, own, { endOfGroup: marked }).verdict;
    const cases = [
      ['the list, then "end of group", its witness right', walkOf(withEnd), true, 'complete'],
      ['the list alone', walkOf(words), true, 'complete'],
      ['the same on an example not marked', walkOf(withEnd), false, 'wrong'],
      ['another phrase after the list ("end of list")', walkOf([...words, 'end of list']), true, 'wrong'],
      ['"End of group", another case', walkOf([...words, 'End of group']), true, 'wrong'],
      ['help text in its place', walkOf([...words, BUTTON_HELP]), true, 'wrong'],
      ['"end of group" twice', walkOf([...withEnd, END_OF_GROUP]), true, 'wrong'],
      ['"end of group" mid-walk', walkOf([...words.slice(0, heading + 2), END_OF_GROUP, ...words.slice(heading + 2)]), true, 'wrong'],
      ['"end of group" with the last expected stop missing', walkOf([...words.slice(0, -1), END_OF_GROUP]), true, 'wrong'],
      ['the witness back at another position than the last stop\'s recorded one',
        walkOf(withEnd, { witness: witnessOf(withEnd, { position: OTHER }) }), true, 'wrong'],
      ['the witness back reading VoiceOver\'s help instead', walkOf(withEnd, {
        witness: witnessOf(withEnd, { phrase: 'You are currently on a group, inside of web content.' }) }), true, 'wrong'],
      ['the witness forward on another phrase', walkOf(withEnd, { witness: witnessOf(withEnd, {}, { phrase: 'end of list' }) }),
        true, 'wrong'],
      ['the witness forward at another position', walkOf(withEnd, { witness: witnessOf(withEnd, {}, { position: OTHER }) }),
        true, 'wrong'],
      ['no witness', walkOf(withEnd, { witness: null }), true, 'wrong'],
      ['no positions', walkOf(withEnd, { positions: undefined }), true, 'wrong'],
      ['a lost read after "end of group"', walkOf(withEnd, { unresolved: [{ after: n + 1, phrase: '', position: at(n) }] }),
        true, 'wrong'],
      ['a lost read mid-walk, then the list and "end of group"', walkOf(withEnd, {
        unresolved: [{ after: heading + 1, phrase: '', position: at(heading) }] }), true, 'incomplete'],
      ['the collector\'s own problem, with "end of group" after it', walkOf(withEnd, { problem: 'the end is not witnessed: x' }),
        true, 'wrong'],
    ];
    expect(cases.map(([what, w, marked]) => [what, judged(w, marked)])).toEqual(cases.map(([what, , , v]) => [what, v]));
    expect(judgeCollectedWalk(walkOf(withEnd), expected, own, judgeOptions(slug)).reason)
      .toMatch(/; then "end of group", recorded, not judged$/);
    expect(judgeCollectedWalk(walkOf(words), expected, own, judgeOptions(slug)).reason).not.toMatch(/end of group/);
    // groupEnd alone: taken off only in the one case, its stops and
    // positions without the last.
    const taken = groupEnd({ stops: withEnd, positions: withEnd.map((_, i) => at(i)), gaps: [], witness: witnessOf(withEnd) },
      expected, { endOfGroup: true });
    expect(taken).toEqual({ stops: words, positions: words.map((_, i) => at(i)), gaps: [], groupEnd: true, problem: null });
    expect(groupEnd({ stops: withEnd, positions: withEnd.map((_, i) => at(i)), witness: witnessOf(withEnd) }, expected)
      .groupEnd).toBe(false);

    // The collector, on a screen that says "end of group" once after its
    // last element (at the page's bounds): its witness is the last expected
    // stop back at its position and "end of group" forward, and the walk
    // judges complete on a marked example, wrong otherwise.
    const PAGE_BOUNDS = '22, 139, 1302, 859';
    const ended = [...screen, { phrase: END_OF_GROUP, position: PAGE_BOUNDS }];
    const walk = await drive(ended);
    expect(walk.stops).toEqual(withEnd);
    expect(walk.problem).toBeNull();
    expect(walk.witness).toEqual({ back: screen.at(-1), forward: { phrase: END_OF_GROUP, position: PAGE_BOUNDS } });
    expect(judgeCollectedWalk(walk, expected, own, judgeOptions(slug)).verdict).toBe('complete');
    expect(judgeCollectedWalk(walk, expected, own).verdict).toBe('wrong');
    // Said twice, or with the move back reading another position: wrong.
    const twice = await drive([...ended, { phrase: END_OF_GROUP, position: at(95) }]);
    expect(judgeCollectedWalk(twice, expected, own, judgeOptions(slug)).verdict).toBe('wrong');
    const elsewhere = await drive(ended, (c, el, k) => (k === withEnd.length + 3 ? { ...screen.at(-1), position: OTHER } : el));
    expect(judgeCollectedWalk(elsewhere, expected, own, judgeOptions(slug)).verdict).toBe('wrong');

    // The retry loop: a walk with "end of group" twice ends the example,
    // and a clean walk after it is never made; one with it once, after a
    // walk with a gap, completes on the second.
    const loop = async (walks) => {
      let i = 0;
      let latest;
      const result = await runWalks(async () => { latest = walks[i++]; return latest; },
        () => judgeCollectedWalk(latest, expected, own, judgeOptions(slug)));
      return { verdict: result.verdict, made: i };
    };
    expect(await loop([twice, await drive(screen)])).toEqual({ verdict: 'wrong', made: 1 });
    expect(await loop([await drive(injected, losing(injected, heading + 1)), walk])).toEqual({ verdict: 'complete', made: 2 });
    expect(await loop([walk])).toEqual({ verdict: 'complete', made: 1 });
  });

  test('an unchanged read at the true end is the end, through the witness, and every row is logged', async () => {
    const walk = await drive(screen);
    expect(walk.reachedEnd).toBe(true);
    expect(unresolvedRow(slug, 1, walk.unresolved)).toBe(`| \`${slug}-walk-1-unresolved\` | none |`);
    expect(endRow(slug, 1, walk.witness)).toBe(
      `| \`${slug}-walk-1-end\` | back "${words.at(-2)}" at ${at(words.length - 2)} / forward "${words.at(-1)}" at ${at(words.length - 1)} |`);
    expect(startRow(slug, 1, walk.start)).toBe(`| \`${slug}-walk-1-start\` | "Back button" at 10, 60, 300, 78 |`);
    expect(positionsRow(slug, 1, walk.positions)).toBe(
      `| \`${slug}-walk-1-positions\` | ${words.map((_, i) => at(i)).join(' / ')} |`);
    const lost = await drive(injected, losing(injected, heading + 1));
    expect(lost.reachedEnd).toBe(true);
    expect(lost.witness).toEqual({ back: screen.at(-2), forward: screen.at(-1) });
    expect(judge(lost).verdict).toBe('incomplete');
  });
});

// The committed web VoiceOver transcript, judged again from its rows alone
// (judgeTranscript in web_tests/vo/v09_vo_walks.js), never skipped: every
// browser and row once, walks in order, the last complete, each walk with
// its start, positions and unresolved-reads rows and the last with its end
// witness row. Made-up transcripts test the judge first.
test.describe('the web VoiceOver transcript is judged again from what it recorded', () => {
  const rows = Object.keys(TRANSCRIPT_ROWS);
  const R = rows[0];
  const whole = (row) => [...TRANSCRIPT_ROWS[row].screen, EXAMPLE_HEADING, ...TRANSCRIPT_ROWS[row].expected];
  const pos = (i) => `318, ${251 + 40 * i}, 1011, ${271 + 40 * i}`;
  const placesOf = (stops) => stops.map((_, i) => pos(i));
  const witnessOf = (stops) => ({ back: { phrase: stops.at(-2), position: pos(stops.length - 2) }, forward: { phrase: stops.at(-1), position: pos(stops.length - 1) } });
  const BACK = { phrase: '', position: '30, 147, 70, 187' };
  // A walk's rows as the VoiceOver spec logs them; `end` false leaves out
  // the end row, as for a walk that ran out of moves.
  const walkRows = (row, n, stops, verdict, {
    end = true, unresolved = [], positions = placesOf(stops), start = BACK, witness = witnessOf(stops),
  } = {}) => [
    transcriptRow(row, n, stops, verdict, 'x'), startRow(row, n, start), positionsRow(row, n, positions),
    ...(end ? [endRow(row, n, witness)] : []), unresolvedRow(row, n, unresolved)];
  const rowsOf = (row, n = 1) => walkRows(row, n, whole(row), 'complete');
  const section = (browser, lines) => ['', `## ${browser}`, '', '| Example | Spoken, in order |', '| --- | --- |', ...lines];
  // The result line as tool/voiceover_web.py writes it for a recording
  // that passed: one test per browser and example (RECORDED_TESTS).
  const PASSED = `Result: PASS (${RECORDED_TESTS} passed (3.8m))`;
  const transcript = (rowsFor, result = PASSED) => ['# V09 Reduced motion and animation control: VoiceOver transcript (web, macOS)', '',
    ...(result === null ? [] : [result]), ...BROWSERS.flatMap((b) => section(b, rowsFor(b)))].join('\n');
  const right = () => rows.flatMap((row) => rowsOf(row));
  // R's walks replaced by `first`, then a complete second walk.
  const thenRight = (first) => transcript(() => [...first, ...rowsOf(R, 2), ...rows.slice(1).flatMap((x) => rowsOf(x))]);
  const replaced = (prefix, line) => transcript(() => right().map((r) => (r.startsWith(`| \`${R}-walk-1${prefix}\``) ? line : r)));
  const w = whole(R);
  const h = w.indexOf(EXAMPLE_HEADING);
  // The tied help message, in TIED.slug's walk, at the position of the stop
  // before it, or at a new one.
  const helped = [...whole(TIED.slug).slice(0, TIED.after + 1), TIED.help, ...whole(TIED.slug).slice(TIED.after + 1)];
  const tiedAt = placesOf(helped).map((p, i) => (i === TIED.after + 1 ? pos(TIED.after) : p));
  const withHelp = (positions) => transcript(() => rows.flatMap((row) => (row === TIED.slug
    ? walkRows(row, 1, helped, 'complete', { positions }) : rowsOf(row))));
  const ROW_KINDS = ['', '-start', '-positions', '-end', '-unresolved'];

  test('made-up transcripts: a right one passes, and each wrong one names its problem', () => {
    const one = transcriptRow(R, 1, w, 'complete', 'x');
    // A stop with " / " or a backslash in it is written escaped and read
    // back whole (S10's bad-merged reads "3.4 / 5").
    const odd = ['Rating: 3.4 / 5 Reviews', '', 'a\\b', '(x)'];
    expect(stopsOf(stopsText(odd))).toEqual(odd);
    expect(stopsText(odd).split(' / ')).toHaveLength(odd.length);
    // The round trip both ways, with "/" and backslashes at either end and
    // doubled; only the two escapes stopsText writes are undone, so a
    // backslash before any other character, which stopsText never writes,
    // is kept.
    const slashes = ['/', '\\', '//', '\\\\', 'a/b\\c', '\\/ x /\\', 'end \\'];
    expect(stopsOf(stopsText(slashes))).toEqual(slashes);
    expect(stopsText(stopsOf(stopsText(slashes)))).toBe(stopsText(slashes));
    expect(stopsOf('a\\nb / c\\x')).toEqual(['a\\nb', 'c\\x']);
    const exhausted = Array.from({ length: 20 }, (_, i) => w[i % w.length]);
    const cases = [
      ['a whole walk of every row in both browsers', transcript(right), true],
      ['an empty transcript', '', false],
      ['a copy of one walk row for every row', transcript(() => Array(rows.length).fill(one)), false],
      ['a copy of one walk\'s rows for every row', transcript(() => Array(rows.length).fill(rowsOf(R)).flat()), false],
      // Each kind of row removed, from every walk.
      ...ROW_KINDS.map((kind) => [`every ${kind || 'walk'} row removed`,
        transcript(() => right().filter((r) => !new RegExp(`^\\| \`[a-z-]+-walk-\\d+${kind}\` \\|`).test(r))), false]),
      // Each kind of row removed from one walk only.
      ...ROW_KINDS.map((kind) => [`${R}'s ${kind || 'walk'} row removed in WebKit`,
        transcript((b) => right().filter((r) => b !== 'webkit' || !r.startsWith(`| \`${R}-walk-1${kind}\` |`))), false]),
      // Each kind of row given twice.
      ...ROW_KINDS.map((kind) => [`${R}'s ${kind || 'walk'} row twice`,
        transcript(() => { const all = right(); return [...all, all.find((r) => r.startsWith(`| \`${R}-walk-1${kind}\` |`))]; }), false]),
      // Each kind of row for a walk that is not there.
      ...ROW_KINDS.slice(1).map((kind) => [`a ${kind} row for a walk that is not there`,
        transcript(() => [...right(), rowsOf(R, 2).find((r) => r.startsWith(`| \`${R}-walk-2${kind}\` |`))]), false]),
      ['a row missing in one browser', transcript((b) => (b === 'webkit' ? right().slice(5) : right())), false],
      ['a browser section missing', [PASSED, ...section('chromium', right())].join('\n'), false],
      ['an unknown browser section', [transcript(right), ...section('firefox', [])].join('\n'), false],
      ['an unknown example', transcript(() => [...right(), ...walkRows('good-other', 1, w, 'complete')]), false],
      ['a malformed row', transcript(() => [...right(), `| \`${R}-walk-x\` | something |`]), false],
      ['a row outside any section', [one, transcript(right)].join('\n'), false],
      ['walk 2 with no walk 1', transcript(() => right().map((r) => r.replace(`${R}-walk-1`, `${R}-walk-2`))), false],
      ['the last walk recorded wrong', replaced('', transcriptRow(R, 1, w, 'wrong', 'x')), false],
      ['the last walk recorded incomplete', replaced('', transcriptRow(R, 1, w, 'incomplete', 'x')), false],
      ['the old form, only what follows the heading', transcript(() => rows.flatMap((row) =>
        walkRows(row, 1, TRANSCRIPT_ROWS[row].expected, 'complete'))), false],
      ['another row\'s screen stops', replaced('', transcriptRow(R, 1, [...TRANSCRIPT_ROWS[rows.at(-1)].screen, ...w.slice(h)], 'complete', 'x')), false],
      ['a walk whose title is an empty phrase', replaced('', transcriptRow(R, 1, ['', ...w.slice(1)], 'complete', 'x')), false],
      ['a stop past the end, empty', transcript(() => rows.flatMap((row) => (row === R ? walkRows(R, 1, [...w, ''], 'complete') : rowsOf(row)))), false],
      // The end witness row.
      ['an end row whose positions are one word', replaced('-end', `| \`${R}-walk-1-end\` | back "x" at here / forward "y" at here |`), false],
      ['an end witness that read back the last stop', replaced('-end', endRow(R, 1, { back: witnessOf(w).forward, forward: witnessOf(w).forward })), false],
      ['an end witness that read back an empty phrase', replaced('-end', endRow(R, 1, { back: { phrase: '', position: '1, 2, 3, 4' }, forward: witnessOf(w).forward })), false],
      ['an end witness whose move back read the right words at the last position', replaced('-end',
        endRow(R, 1, { back: { phrase: witnessOf(w).back.phrase, position: witnessOf(w).forward.position }, forward: witnessOf(w).forward })), false],
      // The right unique words at a position other than the stop's
      // recorded one (Codex's review of 9355dca).
      ['an end witness whose move back read the right unique words at 0, 0, 0, 0', replaced('-end',
        endRow(R, 1, { back: { phrase: witnessOf(w).back.phrase, position: '0, 0, 0, 0' }, forward: witnessOf(w).forward })), false],
      ['an end witness whose move back read the right unique words at another non-final stop\'s position', replaced('-end',
        endRow(R, 1, { back: { phrase: witnessOf(w).back.phrase, position: placesOf(w)[1] }, forward: witnessOf(w).forward })), false],
      ['an end witness whose move forward read another stop', replaced('-end',
        endRow(R, 1, { back: witnessOf(w).back, forward: { phrase: 'Extra', position: witnessOf(w).forward.position } })), false],
      // The start row.
      ['a start row whose position is one word', replaced('-start', `| \`${R}-walk-1-start\` | "Back button" at here |`), false],
      // The positions row.
      ['a positions row with one position too few', replaced('-positions', positionsRow(R, 1, placesOf(w).slice(1))), false],
      ['a positions row with a position that is one word', replaced('-positions', positionsRow(R, 1, [...placesOf(w).slice(1), 'here'])), false],
      // The unresolved-reads row.
      ['the last walk with an unresolved read', replaced('-unresolved', unresolvedRow(R, 1, [{ after: 3, phrase: '', position: pos(2) }])), false],
      ['an unresolved-reads row whose position is one word', replaced('-unresolved', `| \`${R}-walk-1-unresolved\` | after stop 3: "" at here |`), false],
      ['malformed unresolved reads', replaced('-unresolved', `| \`${R}-walk-1-unresolved\` | lost one |`), false],
      // Earlier walks: each judged again, and a wrong one fails the
      // transcript however clean the walk after it.
      ['an empty first title, walked again, then complete', thenRight(walkRows(R, 1, ['', ...w.slice(1)], 'incomplete')), true],
      ['a first walk with an unresolved read, witnessed at its end, recorded incomplete though its stops judge complete, then complete',
        thenRight(walkRows(R, 1, w, 'incomplete', { unresolved: [{ after: h + 1, phrase: '', position: pos(h) }] })), true],
      ['an unresolved read after the start that repeats the start, then complete',
        thenRight(walkRows(R, 1, w, 'incomplete', {
          start: { phrase: 'Back button', position: BACK.position },
          unresolved: [{ after: 0, phrase: 'Back button', position: BACK.position }],
        })), true],
      ['a right prefix, one lost read, then the stop after the next; then complete',
        thenRight(walkRows(R, 1, w.filter((_, i) => i !== h + 1), 'incomplete', { unresolved: [{ after: h + 1, phrase: EXAMPLE_HEADING, position: pos(h) }] })), true],
      ['a first walk exhausted at the move limit (no end row), then complete',
        thenRight(walkRows(R, 1, exhausted, 'incomplete', { end: false, unresolved: exhausted.map((_, i) => ({ after: i, phrase: '', position: i === 0 ? BACK.position : pos(i - 1) })) })), false],
      ['the same exhausted walk given an end row, then complete',
        thenRight(walkRows(R, 1, exhausted, 'incomplete', { unresolved: exhausted.map((_, i) => ({ after: i, phrase: '', position: i === 0 ? BACK.position : pos(i - 1) })) })), false],
      ['a first walk cut short with no end row, then complete', thenRight(walkRows(R, 1, w.slice(0, 3), 'incomplete', { end: false })), false],
      ['a wrong first walk recorded wrong, then complete', thenRight(walkRows(R, 1, [WRONG_TITLE, ...w.slice(1)], 'wrong')), false],
      ['a wrong title, then a stale read, witnessed, then complete',
        thenRight(walkRows(R, 1, [WRONG_TITLE, ...w.slice(1)], 'incomplete', { unresolved: [{ after: 1, phrase: WRONG_TITLE, position: pos(0) }] })), false],
      ['a wrong title, then an empty read, witnessed, then complete',
        thenRight(walkRows(R, 1, [WRONG_TITLE, ...w.slice(1)], 'incomplete', { unresolved: [{ after: 1, phrase: '', position: pos(0) }] })), false],
      ['a wrong stop after the gap, witnessed, then complete',
        thenRight(walkRows(R, 1, [...w.slice(0, h + 1), 'Wrong', ...w.slice(h + 2)], 'incomplete', { unresolved: [{ after: h + 1, phrase: '', position: pos(h) }] })), false],
      ['a first walk with an unresolved read recorded complete, then complete',
        thenRight(walkRows(R, 1, w, 'complete', { unresolved: [{ after: h + 1, phrase: '', position: pos(h) }] })), false],
      // An unresolved read is an unchanged read (S17's checks).
      ['an unresolved read at a position other than the one before it',
        thenRight(walkRows(R, 1, w, 'incomplete', { unresolved: [{ after: h + 1, phrase: '', position: pos(h + 5) }] })), false],
      ['an unresolved read after a stop the walk does not have',
        thenRight(walkRows(R, 1, w, 'incomplete', { unresolved: [{ after: w.length + 1, phrase: '', position: pos(w.length) }] })), false],
      ['an end witness whose move forward read the last stop away from its recorded position', replaced('-end',
        endRow(R, 1, { back: witnessOf(w).back, forward: { phrase: w.at(-1), position: '9, 9, 9, 9' } })), false],
      ['an end witness whose move back read at the last stop\'s recorded position', transcript(() => rows.flatMap((row) => (row === R
        ? walkRows(R, 1, w, 'complete', { positions: [...placesOf(w).slice(0, -1), pos(w.length - 2)] }) : rowsOf(row)))), false],
      // An unresolved read hides no words.
      ['an unresolved read after the start that read a wrong title, then a clean walk',
        thenRight(walkRows(R, 1, w.slice(1), 'incomplete', { unresolved: [{ after: 0, phrase: WRONG_TITLE, position: BACK.position }] })), false],
      ['an unresolved read mid-walk whose words differ from the stop before it',
        thenRight(walkRows(R, 1, w, 'incomplete', { unresolved: [{ after: 3, phrase: 'Extra', position: pos(2) }] })), false],
      // A help message, judged by the walk's rule from the positions row.
      ['a help message tied by its position to the stop before it, whose role it names', withHelp(tiedAt), true],
      ['the same help message at a new position', withHelp(placesOf(helped)), false],
      ['the same help message with the positions row one short', withHelp(tiedAt.slice(1)), false],
      ['the same help message with no positions row', transcript(() => rows.flatMap((row) => (row === TIED.slug
        ? walkRows(row, 1, helped, 'complete', { positions: tiedAt }).filter((r) => !r.includes('-positions`')) : rowsOf(row)))), false],
      // The overall result line (resultProblems): exactly one, the tool's
      // form, a pass with one passed test per browser and example. A
      // recording whose walks completed and whose VoiceOver cleanup failed
      // is written "Result: FAIL" by the tool, with every row right.
      ['no result line', transcript(right, null), false],
      ['the result FAIL, every row right (a failed cleanup)', transcript(right, `Result: FAIL (1 failed; ${RECORDED_TESTS - 1} passed (3.8m))`), false],
      ['the result FAIL with every test counted passed', transcript(right, `Result: FAIL (${RECORDED_TESTS} passed (3.8m))`), false],
      ['the result PASS with one test failed', transcript(right, `Result: PASS (1 failed; ${RECORDED_TESTS - 1} passed (3.8m))`), false],
      ['the result PASS with one test fewer', transcript(right, `Result: PASS (${RECORDED_TESTS - 1} passed (3.8m))`), false],
      ['the result PASS with one test more', transcript(right, `Result: PASS (${RECORDED_TESTS + 1} passed (3.8m))`), false],
      ['the result PASS with a flaky test', transcript(right, `Result: PASS (1 flaky; ${RECORDED_TESTS - 1} passed (3.8m))`), false],
      ['the result PASS with a skipped test', transcript(right, `Result: PASS (${RECORDED_TESTS} passed; 1 skipped (3.8m))`), false],
      ['the result PASS with no counts', transcript(right, 'Result: PASS'), false],
      ['the result PASS with empty counts', transcript(right, 'Result: PASS ()'), false],
      ['two result lines, both PASS', transcript(right, `${PASSED}\n${PASSED}`), false],
      ['two result lines, PASS and FAIL', transcript(right, `${PASSED}\nResult: FAIL (1 failed; ${RECORDED_TESTS - 1} passed (3.8m))`), false],
      ['a result line in another form', transcript(right, `Result - PASS (${RECORDED_TESTS} passed)`), false],
      ['the result in lower case', transcript(right, `Result: pass (${RECORDED_TESTS} passed (3.8m))`), false],
    ];
    for (const [what, text, ok] of cases) {
      const problems = judgeTranscript(text);
      expect(problems.length === 0, `${what}: ${problems.join('; ') || 'no problems'}`).toBe(ok);
    }
    // One test per browser and example: 2 by 5.
    expect(RECORDED_TESTS).toBe(BROWSERS.length * rows.length);
    expect(resultProblems(PASSED)).toEqual([]);
  });

  // The principal's decision of 2026-12-03 (END_OF_GROUP, groupEnd), from
  // the rows: one final "end of group" after the whole list, on a marked
  // example (all five are; the tree spec measures it), with its end row
  // reading back the last expected stop at exactly its recorded position
  // and forward "end of group", is recorded, not judged. Everything else
  // stays wrong.
  test('the transcript: "end of group" once after the whole list, with its witness, recorded, not judged; every other case wrong', () => {
    expect(rows.every((row) => GROUP_END_EXAMPLES.has(row))).toBe(true);
    const ended = [...w, END_OF_GROUP];
    const n = ended.length;
    // R's one walk given `stops` (and options), every other row right.
    const withR = (stops, options = {}, verdict = 'complete') => transcript(() => rows.flatMap((row) => (row === R
      ? walkRows(R, 1, stops, verdict, options) : rowsOf(row))));
    const cases = [
      ['the list, then "end of group", its witness right', withR(ended), true],
      ['"end of group" after every walk, in both browsers', transcript(() => rows.flatMap((row) => walkRows(row, 1,
        [...whole(row), END_OF_GROUP], 'complete'))), true],
      ['"end of group" in an earlier walk recorded incomplete for its gap, then a clean walk',
        thenRight(walkRows(R, 1, ended, 'incomplete', { unresolved: [{ after: h + 1, phrase: '', position: pos(h) }] })), true],
      ['another phrase after the list ("end of list")', withR([...w, 'end of list']), false],
      ['"End of group", another case', withR([...w, 'End of group']), false],
      ['help text in its place', withR([...w, BUTTON_HELP]), false],
      ['"end of group" twice', withR([...ended, END_OF_GROUP]), false],
      ['"end of group" mid-walk', withR([...w.slice(0, h + 2), END_OF_GROUP, ...w.slice(h + 2)]), false],
      ['"end of group" with the last expected stop missing', withR([...w.slice(0, -1), END_OF_GROUP]), false],
      ['the end row back at another position than the last stop\'s recorded one',
        withR(ended, { witness: { ...witnessOf(ended), back: { phrase: w.at(-1), position: pos(n + 3) } } }), false],
      ['the end row back at 0, 0, 0, 0',
        withR(ended, { witness: { ...witnessOf(ended), back: { phrase: w.at(-1), position: '0, 0, 0, 0' } } }), false],
      ['the end row back at another non-final stop\'s recorded position (the "Example" heading\'s)',
        withR(ended, { witness: { ...witnessOf(ended), back: { phrase: w.at(-1), position: pos(h) } } }), false],
      ['the end row back reading VoiceOver\'s help instead', withR(ended, {
        witness: { ...witnessOf(ended), back: { phrase: 'You are currently on a group, inside of web content.', position: pos(n - 2) } } }),
      false],
      ['the end row forward on another phrase',
        withR(ended, { witness: { ...witnessOf(ended), forward: { phrase: 'end of list', position: pos(n - 1) } } }), false],
      ['the end row forward at another position',
        withR(ended, { witness: { ...witnessOf(ended), forward: { phrase: END_OF_GROUP, position: pos(n + 3) } } }), false],
      ['no end row', withR(ended, { end: false }), false],
      ['no positions row', transcript(() => rows.flatMap((row) => (row === R
        ? walkRows(R, 1, ended, 'complete').filter((r) => !r.includes('-positions`')) : rowsOf(row)))), false],
      ['a lost read after "end of group"', withR(ended, { unresolved: [{ after: n, phrase: END_OF_GROUP, position: pos(n - 1) }] }),
        false],
      ['"end of group" recorded wrong', withR(ended, {}, 'wrong'), false],
    ];
    expect(cases.map(([what, text]) => [what, judgeTranscript(text).length === 0]))
      .toEqual(cases.map(([what, , ok]) => [what, ok]));
  });

  test('the end witness\'s move back: the stop before the last, or VoiceOver\'s help about it at exactly its recorded position', async () => {
    const [a, b] = WITNESS.pair;
    const at = (i) => `318, ${251 + 40 * i}, 1011, ${271 + 40 * i}`;
    const stops = [screenStops(WITNESS.row)[0], a, b];
    const positions = [at(0), at(1), at(2)];
    const cases = [
      ['the stop before the last, read again', { phrase: a, position: at(1) }, positions, true],
      ['help naming its role, at its recorded position', { phrase: WITNESS.help, position: at(1) }, positions, true],
      ['help naming another role, at its recorded position', { phrase: WITNESS.wrongHelp, position: at(1) }, positions, false],
      ['help naming its role, at another position', { phrase: WITNESS.help, position: at(7) }, positions, false],
      ['help naming its role, at the last stop\'s position', { phrase: WITNESS.help, position: at(2) }, positions, false],
      ['help naming its role, with no positions', { phrase: WITNESS.help, position: at(1) }, undefined, false],
      ['help naming its role, with positions one short', { phrase: WITNESS.help, position: at(1) }, positions.slice(1), false],
      ['an empty reading at its recorded position', { phrase: '', position: at(1) }, positions, false],
      ['the last stop again at its position (a frozen capture)', { phrase: b, position: at(2) }, positions, false],
    ];
    for (const [what, back, p, holds] of cases) expect(witnessBackHolds(back, stops, p), what).toBe(holds);
    // The collector, on a made-up screen of those stops, whose move back
    // reads the help at the stop's position, or elsewhere.
    const walk = async (back) => {
      let cursor = -1;
      let witnessing = false;
      return collectWalk({
        next: async () => { cursor = Math.min(cursor + 1, stops.length - 1); },
        previous: async () => { witnessing = true; cursor = Math.max(cursor - 1, 0); },
        capture: async () => (witnessing && cursor === 1 ? back : { phrase: stops[cursor], position: at(cursor) }),
        start: { phrase: '', position: '1, 1, 1, 1' },
      });
    };
    const held = await walk({ phrase: WITNESS.help, position: at(1) });
    expect(held.reachedEnd, 'help at the recorded position').toBe(true);
    expect(held.problem, 'help at the recorded position').toBeNull();
    expect(held.witness.back.phrase, 'the end row keeps the help as captured').toBe(WITNESS.help);
    for (const back of [{ phrase: WITNESS.help, position: at(7) }, { phrase: WITNESS.wrongHelp, position: at(1) }]) {
      const failed = await walk(back);
      expect(failed.problem, JSON.stringify(back)).toMatch(/^the end is not witnessed: a move back read/);
    }
    if (!WITNESS.row) return;
    // judgeTranscript, from the positions row.
    const wr = WITNESS.row;
    const ws = whole(wr);
    const wp = placesOf(ws);
    expect(ws.at(-2), 'the row\'s stop before the last is the pair\'s reading').toBe(a);
    const helpEnd = (phrase, position, { noPositions = false } = {}) => transcript(() => rows.flatMap((row) => (row !== wr ? rowsOf(row) : [
      transcriptRow(wr, 1, ws, 'complete', 'x'), startRow(wr, 1, BACK),
      ...(noPositions ? [] : [positionsRow(wr, 1, wp)]),
      endRow(wr, 1, { back: { phrase, position }, forward: { phrase: ws.at(-1), position: wp.at(-1) } }),
      unresolvedRow(wr, 1, [])])));
    const transcripts = [
      ['help naming its role at the stop\'s recorded position', helpEnd(WITNESS.help, wp.at(-2)), true],
      ['help naming another role there', helpEnd(WITNESS.wrongHelp, wp.at(-2)), false],
      ['help at another position', helpEnd(WITNESS.help, '9, 9, 9, 9'), false],
      ['help at the last stop\'s position', helpEnd(WITNESS.help, wp.at(-1)), false],
      ['help at the recorded position, with no positions row', helpEnd(WITNESS.help, wp.at(-2), { noPositions: true }), false],
    ];
    for (const [what, text, ok] of transcripts) {
      const problems = judgeTranscript(text);
      expect(problems.length === 0, `${what}: ${problems.join('; ') || 'no problems'}`).toBe(ok);
    }
  });

  test('the committed recording (docs/evidence/V09/voiceover-web.md) is right, every browser and row once', () => {
    // Never skipped: a missing file fails here, with what to do (V01's form).
    const file = new URL('../docs/evidence/V09/voiceover-web.md', import.meta.url);
    expect(fs.existsSync(file),
      'docs/evidence/V09/voiceover-web.md is missing: the web VoiceOver recording has not been made yet '
      + '(python3 tool/voiceover_web.py V09, run by the principal only)').toBe(true);
    expect(judgeTranscript(fs.readFileSync(file, 'utf8'))).toEqual([]);
  });

  // Codex's review of 9355dca: a witness whose move back read the right
  // words at 0, 0, 0, 0 passed before the position was required for every
  // stop. Nothing here is copied from the recording, so that a recording
  // made again is tested the same way: every end row of the committed
  // transcript, inside its browser's section, is read with its walk's own
  // stops and positions rows; the stop before the last's position and
  // another earlier stop's are taken from that positions row; the end row is
  // written again unchanged first (it must be the same line), and then with
  // only the move back's position changed, each change an end-witness
  // problem for that browser and example.
  test('the committed recording with any end witness moved off its stop\'s recorded position fails', () => {
    const file = new URL('../docs/evidence/V09/voiceover-web.md', import.meta.url);
    const text = fs.readFileSync(file, 'utf8');
    expect(judgeTranscript(text), 'the committed recording, unchanged').toEqual([]);
    const lines = text.split('\n');
    const END = /^\| `([a-z-]+)-walk-(\d+)-end` \| back "(.*)" at (.*) \/ forward "(.*)" at (.*) \|$/;
    const POSITIONS = /^\| `([a-z-]+)-walk-(\d+)-positions` \| (.*) \|$/;
    const WALK = /^\| `([a-z-]+)-walk-(\d+)` \| (.*) \((?:complete|wrong|incomplete): .*\) \|$/;
    const walkStops = new Map();
    const walkPositions = new Map();
    const ends = [];
    let browser = null;
    lines.forEach((line, i) => {
      const section = /^## (\S+)$/.exec(line);
      if (section) {
        browser = section[1];
        return;
      }
      if (!BROWSERS.includes(browser)) return;
      const end = END.exec(line);
      if (end) {
        const [, slug, n, back, backAt, forward, forwardAt] = end;
        ends.push({ i, browser, slug, n, back, backAt, forward, forwardAt });
        return;
      }
      const positions = POSITIONS.exec(line);
      if (positions) {
        walkPositions.set(`${browser} ${positions[1]} ${positions[2]}`, positions[3].split(' / '));
        return;
      }
      const walk = WALK.exec(line);
      if (walk) walkStops.set(`${browser} ${walk[1]} ${walk[2]}`, stopsOf(walk[3]));
    });
    expect(ends.length, 'end rows in the committed recording').toBeGreaterThan(0);
    const shapes = new Set();
    for (const end of ends) {
      const key = `${end.browser} ${end.slug} ${end.n}`;
      const stops = walkStops.get(key);
      const positions = walkPositions.get(key);
      expect(stops, `${key}: its walk row`).toBeDefined();
      expect(positions, `${key}: its positions row`).toHaveLength(stops.length);
      const k = stops.length;
      // The two shapes a recording can have: a walk that ends with "end of
      // group" after its last expected stop, and one whose last stop is the
      // last expected one, the stop before it in words no other stop has.
      const shape = end.forward === END_OF_GROUP ? 'a trailing "end of group"' : 'unique words';
      if (shape === 'unique words') {
        expect(sharedWords(stops), `${key}: the stop before the last has words of its own`).toBe(false);
      }
      shapes.add(shape);
      expect(end.backAt, `${key}: the move back at the stop before the last's recorded position`).toBe(positions[k - 2]);
      expect(end.forwardAt, `${key}: the move forward at the last stop's recorded position`).toBe(positions[k - 1]);
      const rewrite = (backAt) => endRow(end.slug, end.n, {
        back: { phrase: end.back, position: backAt }, forward: { phrase: end.forward, position: end.forwardAt },
      });
      expect(rewrite(end.backAt), `${key}: the end row written again unchanged`).toBe(lines[end.i]);
      const other = positions.findIndex((p, j) => j < k - 2 && p !== positions[k - 2]);
      expect(other, `${key}: another non-final stop at a position of its own`).toBeGreaterThanOrEqual(0);
      for (const [what, at] of [['0, 0, 0, 0', '0, 0, 0, 0'], [`stop ${other + 1}'s recorded position`, positions[other]]]) {
        const moved = lines.map((l, j) => (j === end.i ? rewrite(at) : l)).join('\n');
        const problems = judgeTranscript(moved);
        expect(problems.some((p) => p.startsWith(`${end.browser} ${end.slug}:`) && p.includes('end witness')),
          `${key} (${shape}), back moved to ${what}: ${problems.join('; ') || 'no problems'}`).toBe(true);
      }
    }
    test.info().annotations.push({ type: 'end witness shapes tested', description: [...shapes].join(', ') });
  });
});


// V06's test of stops with the same words (sharedWords, witnessBackHolds),
// carried over, with the position required for every stop since Codex's
// review of 9355dca: no V09 element moves when VoiceOver scrolls.
test.describe('the end witness reads the stop before the last at its recorded position', () => {
  test('the move back holds only at the stop\'s recorded position, whether or not its words are shared; no V09 screen has two stops with the same words', () => {
    // Every example's whole walk, the screen's stops included: no two stops
    // share their words.
    const shared = Object.entries(TRANSCRIPT_ROWS).flatMap(([slug, { screen, expected }]) => {
      const whole = [...screen, EXAMPLE_HEADING, ...expected];
      return [...new Set(whole.filter((w, i) => whole.indexOf(w) !== i))].map((w) => `${slug}: ${w}`);
    });
    expect(shared).toEqual([]);
    // The rule on a made-up walk whose stop before the last has another
    // stop's words, and its control with none.
    const at = (i) => `10, ${100 + 20 * i}, 300, ${118 + 20 * i}`;
    const twice = ['Apples', 'Pears', 'Apples', 'end of list'];
    const once = ['Apples', 'Pears', 'Plums', 'end of list'];
    const positions = twice.map((_, i) => at(i));
    expect(sharedWords(twice)).toBe(true);
    expect(sharedWords(once)).toBe(false);
    const cases = [
      ['shared words, at the stop\'s recorded position', { phrase: 'Apples', position: at(2) }, twice, positions, true],
      ['shared words, at the other stop\'s position', { phrase: 'Apples', position: at(0) }, twice, positions, false],
      ['shared words, at a new position', { phrase: 'Apples', position: at(9) }, twice, positions, false],
      ['shared words, with no positions', { phrase: 'Apples', position: at(2) }, twice, undefined, false],
      ['words of one stop only, at the stop\'s recorded position', { phrase: 'Plums', position: at(2) }, once, positions, true],
      ['words of one stop only, at a new position', { phrase: 'Plums', position: at(9) }, once, positions, false],
      ['words of one stop only, at 0, 0, 0, 0', { phrase: 'Plums', position: '0, 0, 0, 0' }, once, positions, false],
      ['words of one stop only, at another non-final stop\'s position', { phrase: 'Plums', position: at(1) }, once, positions, false],
      ['words of one stop only, at the last stop\'s position', { phrase: 'Plums', position: at(3) }, once, positions, false],
      ['words of one stop only, with no positions', { phrase: 'Plums', position: at(2) }, once, undefined, false],
      ['words of one stop only, with a position missing', { phrase: 'Plums', position: at(2) }, once, positions.slice(1), false],
      ['words of one stop only, with a position that is not cursor bounds', { phrase: 'Plums', position: at(2) }, once, [at(0), 'nowhere', at(2), at(3)], false],
    ];
    for (const [what, back, st, p, holds] of cases) expect(witnessBackHolds(back, st, p), what).toBe(holds);
  });

});

// The web VoiceOver fixture's keeping of the Mac's VoiceOver state
// (withVoiceOverState in web_tests/vo/v09_vo_state.js), on doubles: a
// made-up VoiceOver whose process state is a variable, and whose start,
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

  test('found on, Guidepup restoring it: on again, nothing more done', async () => {
    const m = mac({ on: true });
    expect(await m.run()).toBe(true);
    expect(m.on).toBe(true);
    expect(m.calls).toEqual(['start', 'walk', 'stop']);
  });

  test('found on, Guidepup not restoring it: restarted here, and on again', async () => {
    const m = mac({ on: true, stopRestoresUser: false });
    expect(await m.run()).toBe(true);
    expect(m.on).toBe(true);
    expect(m.calls).toEqual(['start', 'walk', 'stop', 'restart']);
  });

  test('a failed walk: VoiceOver still put back, and the walk\'s error reported', async () => {
    const m = mac({ on: false, walkFails: true });
    await expect(m.run()).rejects.toThrow(/the walk: the walk read a wrong stop/);
    expect(m.on).toBe(false);
  });

  test('a failed stop fails the test, even with VoiceOver then put back', async () => {
    const m = mac({ on: false, stopFails: true });
    await expect(m.run()).rejects.toThrow(/VoiceOver's stop failed: stop failed/);
    expect(m.calls).toEqual(['start', 'walk', 'stop', 'quit']);
    expect(m.on).toBe(false);
  });

  test('a stop that leaves VoiceOver on is put right by a quit, and passes', async () => {
    const m = mac({ on: false, stopLeavesOn: true });
    expect(await m.run()).toBe(false);
    expect(m.calls).toEqual(['start', 'walk', 'stop', 'quit']);
  });

  test('a failed restore fails the test: found on and not restarted, or found off and not quit', async () => {
    const on = mac({ on: true, stopRestoresUser: false, restartFails: true });
    await expect(on.run()).rejects.toThrow(/VoiceOver not put back on: restart failed/);
    const off = mac({ on: false, stopLeavesOn: true, quitFails: true });
    await expect(off.run()).rejects.toThrow(/VoiceOver not put back: found off, left on/);
  });

  test('a failed walk and a failed stop and restore are all reported', async () => {
    const m = mac({ on: false, walkFails: true, stopFails: true, quitFails: true });
    await expect(m.run()).rejects.toThrow(
      /the walk: the walk read a wrong stop; VoiceOver's stop failed: stop failed; VoiceOver not put back: found off, left on/);
  });

  test('a failed start is reported, and VoiceOver is still read and left as found', async () => {
    const m = mac({ on: false, startFails: true });
    await expect(m.run()).rejects.toThrow(/the walk: start failed/);
    expect(m.calls).toEqual(['start', 'stop']);
    expect(m.on).toBe(false);
  });

  test('a state that cannot be read fails before VoiceOver is started', async () => {
    const m = mac({ on: false, readFails: true });
    await expect(m.run()).rejects.toThrow(/could not be read/);
    expect(m.calls).toEqual([]);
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

  // killall exits 1 when no VoiceOver process is left, which is nothing to
  // quit, as pgrep's 1 is "none"; any other status, or none at all (a
  // timeout kills killall: no status, the code ETIMEDOUT), throws.
  test('the quit is killall VoiceOver: sent, nothing to quit, and a failure or a timeout', () => {
    const calls = [];
    const exec = (status, code) => (file, args) => {
      calls.push([file, ...args].join(' '));
      if (status === 0) return '';
      const e = new Error('exit'); e.status = status; if (code) e.code = code; throw e;
    };
    expect(quitVoiceOver(exec(0))).toBe(true);
    expect(quitVoiceOver(exec(1))).toBe(false);
    expect(() => quitVoiceOver(exec(2))).toThrow(/^VoiceOver could not be quit \(killall VoiceOver: 2\)$/);
    expect(() => quitVoiceOver(exec(null, 'ETIMEDOUT'))).toThrow(/^VoiceOver could not be quit \(killall VoiceOver: ETIMEDOUT\)$/);
    expect(() => quitVoiceOver(exec(null))).toThrow(/^VoiceOver could not be quit/);
    expect(calls[0]).toBe('/usr/bin/killall VoiceOver');
  });

  // The race the quit's 1 is for, through withVoiceOverState: VoiceOver read
  // on after the stop, gone by itself before the kill. The quit finds
  // nothing, the state is read again, off, and the test passes. A quit that
  // fails otherwise fails the test, and the state is still read again.
  test('a VoiceOver that quits by itself before the kill is put back with no error; a failed quit is reported after a fresh read', async () => {
    let on = false;
    const lines = [];
    const reads = [];
    const killall = (status, effect) => () => { effect(); if (status) { const e = new Error('exit'); e.status = status; throw e; } return ''; };
    const run = (quitStatus) => withVoiceOverState({
      isRunning: () => { reads.push(on); return on; },
      start: async () => { on = true; },
      use: async () => {},
      stop: async () => {}, // leaves it on
      restart: async () => { on = true; },
      quit: async () => quitVoiceOver(killall(quitStatus, () => { on = false; })),
      wait: async () => { reads.push(on); return on; },
      log: (l) => lines.push(l),
    });
    expect(await run(1)).toBe(false);
    expect(on).toBe(false);
    expect(lines.slice(-1)).toEqual(['left off']);
    on = false; lines.length = 0; reads.length = 0;
    await expect(run(2)).rejects.toThrow(/VoiceOver not put back off: VoiceOver could not be quit \(killall VoiceOver: 2\)/);
    expect(reads.length, 'read before, after the stop, and again after the failed quit').toBe(3);
    expect(lines.slice(-1)).toEqual(['left off']);
  });
});

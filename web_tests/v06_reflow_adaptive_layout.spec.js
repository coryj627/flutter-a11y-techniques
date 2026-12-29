// L3 for V06 Reflow and adaptive layout on web: what each example gives
// Chromium's accessibility tree, how it lays out at 320 CSS pixels (WCAG
// 1.4.10's width) and at what a 1280 by 1024 window at 400% gives a page
// (320 by 256 at a device pixel ratio of 4), with 1280 by 800 as the
// control, and what WCAG 1.4.12's text spacing does to it. Spec:
// docs/specs/V06-reflow-adaptive-layout.md, section 6. Runs against the
// release build in build/web.
//
// The width. Each test sets the page's viewport itself (setViewportSize, or
// a new page at a scale factor) and reads it back in the page
// (`window.innerWidth`, `devicePixelRatio`) before it measures: the witness
// of the width, other than what is measured. Playwright sets the viewport
// and the scale factor; it does not drive the browser's own zoom, so the
// 400% case is the viewport and pixel ratio such a zoom gives, not the zoom
// itself.
//
// What is measured, from the page:
// - the document never scrolls sideways (its scroll width is its client
//   width): Flutter draws into a canvas the size of the window;
// - the elements of the example's parts: their rectangles against the
//   viewport, and the sideways scroll views Flutter makes for a scrollable
//   (an element with `overflow-x: scroll`), with room to scroll or not;
// - pixels (`edgeInk`): in a screenshot, the pixels of the last two
//   columns, over a band of rows, unlike the page's colour (the commonest
//   colour of the 8 pixels at the left edge level with the band) by more
//   than 12 in some channel: something drawn up to the right edge and cut
//   there. An element's rectangle cannot show that: Flutter clips it to the
//   window (bad-fixed-width's line, 52 to 320 at a width of 320). Every read
//   is checked to lie inside the screenshot, and a read outside throws.
//
// The text spacing (1.4.12) is the usual style sheet, added to the page as a
// user's tool adds it, before the app's script runs or while it runs. Its
// witnesses: the style the browser computes for the engine's own
// measurement paragraph (`flutter typography measurement`, which the engine
// reads; the controls: its own 100-pixel values with no sheet), and the
// good paragraph's element growing.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { byId } from './support/techniques.js';
import {
  BROWSERS, END_OF_GROUP, EXAMPLE_HEADING, EXAMPLE_SCREENS, EXPECTED_PAGES, EXPECTED_STOPS, GROUP_END_EXAMPLES, RECORDED_TESTS, TRANSCRIPT_ROWS,
  collectWalk, endRow, groupEnd, helpRole, sharedWords, judgeCollectedWalk, judgeExampleWalk, judgeOptions, judgeTranscript, judgeWalk,
  openedPage, pageReads, pageRow, positionsRow, resultProblems, runWalks, screenStops,
  spokenRole, startRow, stopsOf, stopsText, transcriptRow, unresolvedRow, witnessBackHolds,
} from './vo/v06_vo_walks.js';
import { Stopped, bounds, browserSession } from './vo/v06_vo_session.js';
import { PRESSES, judgePress, pressLine, readTable, runPresses, tableArgs } from './vo/v06_vo_presses.js';
import { quitVoiceOver, voiceOverRunning, withVoiceOverState } from './vo/v06_vo_state.js';

const exampleHeading = (page) => page.getByRole('heading', { name: 'Example', exact: true, level: 2 });

/**
 * Opens the example `slug` from about:blank, as the shared openExample does,
 * waiting up to 20 seconds for its "Example" heading (CI's runner is about
 * four times slower than the machine these were timed on), then 800 ms.
 */
async function open(page, slug) {
  await page.goto('about:blank');
  await page.goto(`/#/t/V06/${slug}`);
  await exampleHeading(page).waitFor({ timeout: 20_000 });
  await page.waitForTimeout(800);
}

const NARROW = { width: 320, height: 640 };
const WIDE = { width: 1280, height: 800 };

const part = (page, slug, name) => byId(page, `v06-${slug}-${name}`);

const TAGS = ['Vegan', 'No nuts', 'Organic', 'Low salt', 'Low fat'];
const LINE = 'Your order ships on Monday and arrives in three days.';
const PAGES = [
  'Home: your recent orders and the items you saved.',
  'Search: find a product by its name or number.',
  'Profile: your address and your payment details.',
];
const DESTINATIONS = ['Home', 'Search', 'Profile'];
const PARAGRAPH = 'Delivery is free on orders over 20 pounds. Orders placed by noon ship today.';
const HEADERS = ['Item', 'Qty', 'Price', 'Total'];
const ROWS = [['Apples', '3', '0.50', '1.50'], ['Pears', '2', '0.75', '1.50']];
const FIXED_HEIGHT = 41;

/** Each example's identified parts, in order: [name, text]. */
const PARTS = {
  'good-wrap': TAGS.map((t, i) => [`tag-${i + 1}`, t]),
  'bad-scroll-row': TAGS.map((t, i) => [`tag-${i + 1}`, t]),
  'good-expanded': [['line', LINE]],
  'bad-fixed-width': [['line', LINE]],
  'good-scrolling-table': [
    ...HEADERS.map((h, c) => [`h${c + 1}`, h]),
    ...ROWS.flatMap((row, r) => row.map((v, c) => [`r${r + 1}c${c + 1}`, v])),
    ['scroll-left', 'Scroll left'], ['scroll-right', 'Scroll right'],
  ],
  'good-navigation-by-width': [['page', PAGES[0]]],
  'bad-extended-rail': [['page', PAGES[0]]],
  'good-text-spacing': [['paragraph', PARAGRAPH]],
  'bad-fixed-height': [['paragraph', PARAGRAPH]],
};

// --- The width ----------------------------------------------------------------

/**
 * Sets the viewport to `size` and opens `slug` in a fresh load; then reads
 * the viewport back in the page, the witness of the width.
 */
async function openAt(page, slug, size = NARROW) {
  await page.setViewportSize(size);
  await open(page, slug);
  const seen = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
  expect(viewportIs(seen, size), `the viewport, read in the page: ${JSON.stringify(seen)}`).toBe(true);
}

/** The width witness: the viewport read in the page is exactly `size`. */
const viewportIs = (seen, size) => seen.width === size.width && seen.height === size.height;

/**
 * Whether the document scrolls sideways: its scroll width past its client
 * width, or scrolled sideways already. Flutter's page cannot: its body is
 * fixed to the window with its overflow hidden (asserted, `bodyFixed`), so
 * this holds by construction, and what 1.4.10 rests on here is the
 * sideways scroll views and the pixels; its control adds a wide element
 * to the document's root, beside the body.
 */
const documentSideways = (page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth
  || window.scrollX !== 0);

/** Whether the body is fixed to the window with its overflow hidden, as Flutter sets it. */
const bodyFixed = (page) => page.evaluate(() => {
  const s = getComputedStyle(document.body);
  return s.position === 'fixed' && s.overflowX === 'hidden';
});

/** The rectangles of the example's identified parts, in CSS pixels. */
const rects = (page, slug) => page.locator(`[flt-semantics-identifier^="v06-${slug}-"]`).evaluateAll(
  (els) => els.map((e) => {
    const r = e.getBoundingClientRect();
    return { id: e.getAttribute('flt-semantics-identifier'), left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  }));

/**
 * Whether `rs` (rectangles with `top`, read at one moment) are one row:
 * every top the same, to half a pixel. A second row starts a whole tag
 * lower (good-wrap's are 40 apart), so it fails this.
 */
const oneRow = (rs) => {
  const tops = rs.map((r) => r.top);
  return Math.max(...tops) - Math.min(...tops) <= 0.5;
};

/**
 * The most a sideways scroll view's parts may be lifted (LIFT_BOUND, in
 * CSS pixels) by the web engine writing the view's sideways scroll offset
 * to its element's scrollTop
 * ([FL-564](../docs/flutter-limitations.md#fl-564)): the browser clamps
 * that write to the element's vertical room, 0 on macOS's Chromium, 2 on
 * CI's Linux Chromium, both measured. A wrapped row (a whole tag lower) or
 * a page scroll (the heading moves; the control scrolls the page down and
 * back, the heading and the tags together) cannot meet it.
 */
const LIFT_BOUND = 2;

/**
 * bad-scroll-row's sideways scroll view, read: its element's scrollTop
 * (`lift`), its vertical room (scrollHeight less clientHeight), its
 * scrollLeft, and its box on the screen. Fails, saying so, when the view
 * is not found.
 */
const rowView = async (page) => {
  const view = await page.evaluate(() => {
    const tag = document.querySelector('[flt-semantics-identifier="v06-bad-scroll-row-tag-3"]');
    let e = tag && tag.parentElement;
    while (e && !e.querySelector(':scope > flt-semantics-scroll-overflow')) e = e.parentElement;
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return {
      lift: e.scrollTop, room: e.scrollHeight - e.clientHeight, left: e.scrollLeft,
      box: { x: r.left, y: r.top, width: r.width, height: r.height },
    };
  });
  expect(view, 'bad-scroll-row\'s sideways scroll view found (an element holding tag-3 with a flt-semantics-scroll-overflow child)').not.toBeNull();
  return view;
};

/**
 * The page's own scroll view, read: the nearest element above
 * bad-scroll-row's sideways view that scrolls down, known by its
 * flt-semantics-scroll-overflow child, which the engine makes 1 pixel wide
 * for a view that scrolls down (1 high for one that scrolls sideways); its
 * overflow style is no witness, as the engine sets it hidden once the
 * mouse is used. The engine keeps its scrollTop at the page's scroll
 * offset (`top`); `room` is how far the page scrolls in all. Fails, saying
 * so, when it is not found.
 */
const pageScroll = async (page) => {
  const scroll = await page.evaluate(() => {
    const tag = document.querySelector('[flt-semantics-identifier="v06-bad-scroll-row-tag-3"]');
    const downward = (e) => {
      const o = e.querySelector(':scope > flt-semantics-scroll-overflow');
      return o && o.style.width === '1px';
    };
    let e = tag && tag.parentElement;
    while (e && !downward(e)) e = e.parentElement;
    return e && { top: e.scrollTop, room: e.scrollHeight - e.clientHeight };
  });
  expect(scroll, 'the page\'s scroll view found (an element above the row with a 1 pixel wide flt-semantics-scroll-overflow child)').not.toBeNull();
  return scroll;
};

/** Flutter's sideways scroll views on the page: elements with overflow-x scroll, and their room to scroll. */
const sidewaysViews = (page) => page.evaluate(() => [...document.querySelectorAll('flt-semantics')]
  .filter((e) => getComputedStyle(e).overflowX === 'scroll')
  .map((e) => ({ client: e.clientWidth, scroll: e.scrollWidth, room: e.scrollWidth > e.clientWidth + 1 })));

/**
 * good-scrolling-table's table and the part of it in view, read at one
 * moment: `from` and `to`, in CSS pixels from the table's own left edge,
 * and its `width`. The view is the nearest element above the table that
 * holds a flt-semantics-scroll-overflow child, as rowView finds
 * bad-scroll-row's. The table's own element is clipped to the view
 * (measured: 16 to 304, scrolled or not), so its edges are worked out from
 * its first and last headers, whose elements are not: MARGIN, a
 * `DataTable`'s default horizontalMargin, outside each.
 */
const MARGIN = 24;
const tableView = async (page) => {
  const view = await page.evaluate((margin) => {
    const table = document.querySelector('[role="table"]');
    let e = table && table.parentElement;
    while (e && !e.querySelector(':scope > flt-semantics-scroll-overflow')) e = e.parentElement;
    const [h1, h4] = ['h1', 'h4'].map((h) => document.querySelector(`[flt-semantics-identifier="v06-good-scrolling-table-${h}"]`));
    if (!e || !h1 || !h4) return null;
    const v = e.getBoundingClientRect();
    const left = h1.getBoundingClientRect().left - margin;
    const right = h4.getBoundingClientRect().right + margin;
    return { from: v.left - left, to: v.right - left, width: right - left };
  }, MARGIN);
  expect(view, 'the table\'s sideways scroll view and its first and last headers found').not.toBeNull();
  return view;
};

/**
 * The parts of 0 to `width` that none of `views` ({ from, to }) shows, to
 * half a pixel: empty when every pixel was in view in one of them.
 */
function unseen(views, width) {
  const gaps = [];
  let seen = 0;
  for (const { from, to } of [...views].sort((a, b) => a.from - b.from)) {
    if (from > seen + 0.5) gaps.push([seen, from]);
    seen = Math.max(seen, to);
  }
  if (seen < width - 0.5) gaps.push([seen, width]);
  return gaps;
}

/** The test identifier, else the role and name, of the element with the browser's focus. */
const focusedOn = (page) => page.evaluate(() => {
  const e = document.activeElement;
  return e.getAttribute('flt-semantics-identifier') ?? `${e.getAttribute('role') ?? e.tagName.toLowerCase()} ${(e.getAttribute('aria-label') ?? e.innerText ?? '').replace(/\s+/g, ' ').slice(0, 20)}`.trim();
});

// --- Pixels ---------------------------------------------------------------------

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Decodes a PNG of 8-bit RGB or RGBA, not interlaced, as Chromium writes
 * (V03's, V14's). Anything else throws, never falls back: another colour
 * type (grey, palette, grey with alpha), another bit depth, interlacing, no
 * header, a size of 0, image data of the wrong length, or a filter type
 * outside 0 to 4.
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

const diff = (a, b) => Math.max(
  Math.abs(((a >> 16) & 255) - ((b >> 16) & 255)),
  Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)),
  Math.abs((a & 255) - (b & 255)));

/**
 * The pixels of the screenshot's last two columns over rows `top` to
 * `bottom` (exclusive) unlike, by more than 12 in a channel, the commonest
 * colour of the 8 pixels at its left edge over the same rows. The band must
 * lie inside the screenshot.
 */
function edgeInk(s, top, bottom) {
  const page = pageColour(s, top, bottom);
  let n = 0;
  for (let y = top; y < bottom; y++) for (let x = s.width - 2; x < s.width; x++) if (diff(s.at(x, y), page) > 12) n++;
  return n;
}

/**
 * The page's colour over rows `top` to `bottom` (exclusive): the commonest
 * colour of the 8 pixels at the screenshot's left edge. The band must be
 * whole rows inside the screenshot, and not empty: one that is not is
 * refused, never clipped to it.
 */
function pageColour(s, top, bottom) {
  if (!(Number.isInteger(top) && Number.isInteger(bottom) && top >= 0 && bottom <= s.height && top < bottom)) {
    throw new Error(`band ${top}..${bottom} is outside the ${s.width}x${s.height} screenshot, or empty`);
  }
  const counts = new Map();
  for (let y = top; y < bottom; y++) for (let x = 0; x < 8; x++) counts.set(s.at(x, y), (counts.get(s.at(x, y)) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
}

/** The app's page colour in light appearance (Material 3's surface for the app's seed). */
const LIGHT_PAGE = 0xfbf8ff;
const hex = (c) => `#${c.toString(16).padStart(6, '0').toUpperCase()}`;

/**
 * edgeInk over the rows of a rectangle in CSS pixels, on a screenshot of the
 * viewport. Its witnesses first: the page is light (`prefers-color-scheme`
 * read in the page), the screenshot is the viewport at its pixel ratio,
 * pixel for pixel, and a frame has been drawn: screenshots are taken until
 * the page's colour level with the band is the light page's, and the
 * measure fails with the colour last read if it never is (a page not yet
 * drawn is another colour).
 */
async function edgeInkOver(page, r) {
  const view = await page.evaluate(() => ({
    width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio,
    dark: window.matchMedia('(prefers-color-scheme: dark)').matches,
  }));
  expect(view.dark, 'the page is in light appearance').toBe(false);
  const top = Math.floor(r.top * view.dpr);
  const bottom = Math.ceil(r.bottom * view.dpr);
  let s;
  await expect.poll(async () => {
    s = decodePng(await page.screenshot());
    return hex(pageColour(s, top, bottom));
  }, { message: 'a drawn frame: the page colour level with the band', timeout: 5000 }).toBe(hex(LIGHT_PAGE));
  expect([s.width, s.height], 'the screenshot is the viewport at its pixel ratio')
    .toEqual([view.width * view.dpr, view.height * view.dpr]);
  const n = edgeInk(s, top, bottom);
  console.log(`V06 web ink at the right edge over ${Math.round(r.top)}..${Math.round(r.bottom)}: ${n}`);
  return n;
}

/** The smallest rectangle round `rs`. */
const union = (rs) => ({
  left: Math.min(...rs.map((r) => r.left)), top: Math.min(...rs.map((r) => r.top)),
  right: Math.max(...rs.map((r) => r.right)), bottom: Math.max(...rs.map((r) => r.bottom)),
});

// --- Text spacing ---------------------------------------------------------------

/** WCAG 1.4.12's text spacing, as the usual bookmarklet sets it. */
const SPACING =
  '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; ' +
  'word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }';
/** The space after paragraphs alone. */
const PARAGRAPH_ONLY = 'p { margin-bottom: 2em !important; }';

/** What the browser computes for the engine's measurement paragraph: what the engine reads. */
const measured = (page) => page.evaluate(() => {
  const p = [...document.querySelectorAll('p')].find((e) => e.textContent === 'flutter typography measurement');
  if (!p) return null;
  const s = getComputedStyle(p);
  return { lineHeight: s.lineHeight, letterSpacing: s.letterSpacing, wordSpacing: s.wordSpacing, marginBottom: s.marginBottom };
});

/** The engine's own values on its measurement paragraph, with no style sheet over them. */
const ENGINE_DEFAULTS = { lineHeight: '100px', letterSpacing: '100px', wordSpacing: '100px', marginBottom: '100px' };
/** What the browser computes for it with SPACING, at a root font of 16 pixels. */
const WITH_SPACING = { lineHeight: '24px', letterSpacing: '1.92px', wordSpacing: '2.56px', marginBottom: '32px' };

/** Opens `slug` at 320 with `css` added before the app's script runs. */
async function openWithSheet(page, slug, css) {
  await page.addInitScript((sheet) => {
    document.addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style');
      s.id = 'v06-spacing';
      s.textContent = sheet;
      document.head.append(s);
    });
  }, css);
  await openAt(page, slug);
}

/** Adds `css` to the open page and waits for the element `id` to change height, at most 5 s. */
async function addSheetLive(page, css, id) {
  const before = (await page.locator(`[flt-semantics-identifier="${id}"]`).boundingBox()).height;
  await page.addStyleTag({ content: css });
  return before;
}

const heightOf = async (page, id) => (await page.locator(`[flt-semantics-identifier="${id}"]`).boundingBox()).height;

/**
 * The space the browser draws after a markup paragraph: two `<p>` of the
 * page's own (not the app's), added out of view, the gap between the first's
 * end and the second's start, in pixels. Removed again after.
 */
const markupParagraphGap = (page) => page.evaluate(() => {
  const box = document.createElement('div');
  box.style.cssText = 'position: absolute; left: -1000px; top: 0; width: 200px;';
  box.innerHTML = '<p style="margin: 0">a</p><p style="margin-top: 0">b</p>';
  document.body.append(box);
  const [a, b] = box.querySelectorAll('p');
  const gap = Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  box.remove();
  return gap;
});

/** SPACING's line height with half its letter and word spacing: a neighbouring state the witness must refuse. */
const HALF_SPACING = '* { line-height: 1.5 !important; letter-spacing: 0.06em !important; word-spacing: 0.08em !important; }';

/**
 * The ink of a region of a screenshot: the leftmost and rightmost columns,
 * and the top and bottom rows, with a pixel unlike `page` by more than 12
 * in a channel. The region, whole pixels from `left`, `top` to `right`,
 * `bottom` (exclusive), must lie inside the screenshot and not be empty:
 * one that does not is refused, never clipped. Null when it has no ink.
 */
function inkIn(s, { left, top, right, bottom }, page) {
  if (!([left, top, right, bottom].every(Number.isInteger) && left >= 0 && top >= 0 && right <= s.width && bottom <= s.height
    && left < right && top < bottom)) {
    throw new Error(`region ${left},${top} to ${right},${bottom} is outside the ${s.width}x${s.height} screenshot, or empty`);
  }
  let ink = null;
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      if (diff(s.at(x, y), page) <= 12) continue;
      ink = ink ?? { left: x, right: x, top: y, bottom: y };
      ink.left = Math.min(ink.left, x); ink.right = Math.max(ink.right, x);
      ink.top = Math.min(ink.top, y); ink.bottom = Math.max(ink.bottom, y);
    }
  }
  return ink;
}

/**
 * The "Example" heading as drawn: its element's height, and the width of
 * its ink, the text "Example" (the element is as wide as the page; its
 * text is not), on a settled screenshot at a pixel ratio of 1, the page's
 * colour level with it the light page's.
 */
async function headingDrawn(page) {
  const box = await exampleHeading(page).boundingBox();
  const r = { left: Math.floor(box.x), top: Math.floor(box.y), right: Math.ceil(box.x + box.width), bottom: Math.ceil(box.y + box.height) };
  expect(await page.evaluate(() => window.devicePixelRatio), 'a pixel ratio of 1').toBe(1);
  let s;
  let last = '';
  await expect.poll(async () => {
    s = decodePng(await page.screenshot());
    const now = `${hex(pageColour(s, r.top, r.bottom))} ${JSON.stringify(inkIn(s, r, LIGHT_PAGE))}`;
    const settled = now === last && now.startsWith(hex(LIGHT_PAGE));
    last = now;
    return settled;
  }, { message: 'a drawn, settled frame with the light page', timeout: 5000 }).toBe(true);
  const ink = inkIn(s, r, LIGHT_PAGE);
  expect(ink, 'the heading has ink').not.toBeNull();
  return { height: box.height, ink: ink.right - ink.left + 1 };
}

/**
 * The heading as drawn with no sheet: on the open page (`slug` undefined),
 * or on `slug` opened at 320 in this page first.
 */
async function plainHeading(page, slug) {
  if (slug) await openAt(page, slug);
  expect(await measured(page), 'no sheet').toEqual(ENGINE_DEFAULTS);
  return headingDrawn(page);
}

/**
 * The rendered witness that 1.4.12's spacing is drawn, other than what is
 * measured (the paragraphs): the "Example" heading's text, seven letters
 * and no space, is wider in ink than drawn plain by six letter spacings of
 * 1.92 pixels (between its seven letters: what the engine applies, FL-562),
 * within 1.5, and its element taller (line height 1.5). No sheet (the same
 * ink) and half the letter spacing with the same line height (wider by
 * about 5.8) are refused: the controls.
 */
const spacingDrawn = (plain, spaced) => Math.abs(spaced.ink - plain.ink - 6 * 1.92) <= 1.5 && spaced.height > plain.height + 2;

// --- Tests ----------------------------------------------------------------------

test.describe('the measures', () => {
  test('edgeInk finds ink at the right edge only, and refuses a band or a pixel outside the screenshot', () => {
    const w = 10, h = 4;
    const px = new Uint32Array(w * h).fill(0xffffff);
    px[1 * w + 9] = 0x000000;
    const s = made(w, h, px);
    expect(edgeInk(s, 0, h)).toBe(1);
    expect(edgeInk(s, 2, h)).toBe(0);
    px[1 * w + 5] = 0x000000;
    expect(edgeInk(s, 0, h), 'ink away from the edge is not counted').toBe(1);
    // Each control names the guard that must refuse it: a band is refused
    // by the band's own check ("band ..."), before any pixel is read, so
    // that losing that check fails here even though a pixel read would
    // throw later; a pixel by the accessor's ("pixel (x, y) ...").
    const BAND = /^band .* is outside the 10x4 screenshot, or empty$/;
    for (const [what, top, bottom] of [
      ['past the bottom', 0, h + 1], ['above the top', -1, 2], ['empty', 2, 2], ['upside down', 3, 1],
      ['not whole rows', 0.5, 2], ['not a number', NaN, 2], ['infinite', 0, Infinity], ['huge but finite', 0, Number.MAX_SAFE_INTEGER],
    ]) {
      expect(() => edgeInk(s, top, bottom), `a band ${what}`).toThrow(BAND);
      expect(() => pageColour(s, top, bottom), `a band ${what}`).toThrow(BAND);
    }
    const PIXEL = /^pixel \(.*\) is outside the 10x4 screenshot$/;
    for (const [what, x, y] of [
      ['past the right edge, which flat indexing would wrap into the next row', w, 0], ['past the left edge', -1, 1],
      ['above the top', 0, -1], ['past the bottom', 0, h], ['not whole', 1.5, 0],
    ]) {
      expect(() => s.at(x, y), `a read ${what}`).toThrow(PIXEL);
    }
    // The ink of a region: found where it is, and a region past any edge,
    // empty, or not whole pixels refused by its own guard.
    expect(inkIn(s, { left: 0, top: 0, right: w, bottom: h }, 0xffffff)).toEqual({ left: 5, right: 9, top: 1, bottom: 1 });
    expect(inkIn(s, { left: 0, top: 2, right: w, bottom: h }, 0xffffff), 'no ink there').toBeNull();
    const REGION = /^region .* is outside the 10x4 screenshot, or empty$/;
    for (const [what, r] of [
      ['past the left edge', { left: -1, top: 0, right: 2, bottom: 2 }], ['past the right edge', { left: 8, top: 0, right: w + 1, bottom: 2 }],
      ['above the top', { left: 0, top: -1, right: 2, bottom: 2 }], ['past the bottom', { left: 0, top: 2, right: 2, bottom: h + 1 }],
      ['empty', { left: 2, top: 0, right: 2, bottom: 2 }], ['upside down', { left: 0, top: 3, right: 2, bottom: 1 }],
      ['not whole pixels', { left: 0.5, top: 0, right: 2, bottom: 2 }],
    ]) {
      expect(() => inkIn(s, r, 0xffffff), `a region ${what}`).toThrow(REGION);
    }
    // A screenshot narrower than the measure's columns reads past an edge,
    // and is refused there.
    expect(() => edgeInk(made(1, 2, new Uint32Array(2)), 0, 2)).toThrow(/^pixel \(.*\) is outside the 1x2 screenshot$/);
    expect(() => made(2, 2, new Uint32Array(3)), 'pixels that are not the size given').toThrow(/^a screenshot of 2x2 with 3 pixels$/);
  });

  // A PNG as Chromium writes one: 8-bit RGB or RGBA, filters 0 to 4. Made
  // here with every filter type, and decoded back; every other form throws.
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
      // Rows of zeros, each under one of the five filter types in turn: on
      // a previous row of zeros every filter gives zeros.
      const data = rows ?? Buffer.concat(Array.from({ length: height }, (_, y) => Buffer.from([filters[y % filters.length], ...Array(width * channels).fill(0)])));
      return Buffer.concat([signature ? PNG_SIGNATURE : Buffer.alloc(8), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(data)), chunk('IEND', Buffer.alloc(0))]);
    };
    // Decoded: a black image, every filter type on zero rows.
    expect([...decodePng(png()).pixels]).toEqual(Array(10).fill(0));
    expect([...decodePng(png({ colour: 6, channels: 4 })).pixels]).toEqual(Array(10).fill(0));
    // Real values through the Sub and Up filters: row 0 [10,20,30, +5,+5,+5]
    // (Sub), row 1 [+1,+1,+1, +1,+1,+1] (Up).
    const rows = Buffer.from([1, 10, 20, 30, 5, 5, 5, 2, 1, 1, 1, 1, 1, 1]);
    expect([...decodePng(png({ height: 2, rows })).pixels]).toEqual([0x0a141e, 0x0f1923, 0x0b151f, 0x101a24]);
    for (const [what, options, message] of [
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
      expect(() => decodePng(png(options)), what).toThrow(message);
    }
  });

  // The witnesses' own predicates, against the neighbouring states each must
  // refuse (the controls).
  test('the width witnesses refuse the neighbouring widths and pixel ratios', () => {
    expect(viewportIs({ width: 320, height: 640 }, NARROW)).toBe(true);
    for (const seen of [{ width: 375, height: 640 }, { width: 321, height: 640 }, { width: 320, height: 641 }, { width: 1280, height: 800 }]) {
      expect(viewportIs(seen, NARROW), JSON.stringify(seen)).toBe(false);
    }
    expect(viewportIs({ width: 1280, height: 800 }, WIDE)).toBe(true);
    expect(viewportIs({ width: 1279, height: 800 }, WIDE)).toBe(false);
  });
});

test.describe('what each example gives the accessibility tree at 320', () => {
  for (const [slug, parts] of Object.entries(PARTS)) {
    test(`${slug}: its parts, in order, each with its text`, async ({ page }) => {
      await openAt(page, slug);
      const ids = await page.locator(`[flt-semantics-identifier^="v06-${slug}-"]`).evaluateAll(
        (els) => els.map((e) => e.getAttribute('flt-semantics-identifier')));
      expect(ids, 'the parts, in order, and nothing else').toEqual(parts.map(([name]) => `v06-${slug}-${name}`));
      for (const [name, text] of parts) await expect(part(page, slug, name)).toHaveText(text, { useInnerText: true });
      // Back is the only button but for the rail's destinations and the
      // table's two (their roles: the tests below), and nothing is a
      // checkbox (a Material Chip would be, FL-561).
      await expect(page.getByRole('checkbox')).toHaveCount(0);
    });
  }

  test('good-scrolling-table is a table: four column headers and eight cells, named by their texts', async ({ page }) => {
    await openAt(page, 'good-scrolling-table');
    await expect(page.getByRole('table')).toHaveCount(1);
    await expect(page.getByRole('row')).toHaveCount(3);
    for (const h of HEADERS) await expect(page.getByRole('columnheader', { name: h, exact: true })).toHaveCount(1);
    await expect(page.getByRole('cell')).toHaveCount(8);
  });

  test('good-scrolling-table: two buttons under the table, named by their texts and enabled at both ends; none at 1280', async ({ page }) => {
    await openAt(page, 'good-scrolling-table');
    const left = page.getByRole('button', { name: 'Scroll left', exact: true });
    const right = page.getByRole('button', { name: 'Scroll right', exact: true });
    const table = await page.getByRole('table').boundingBox();
    for (const [name, button] of [['scroll-left', left], ['scroll-right', right]]) {
      await expect(button).toHaveCount(1);
      await expect(button).toHaveAttribute('flt-semantics-identifier', `v06-good-scrolling-table-${name}`);
      const box = await button.boundingBox();
      expect(box.y, `${name} under the table`).toBeGreaterThanOrEqual(table.y + table.height - 0.5);
      expect(box.x, `${name} on the screen`).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, `${name} on the screen`).toBeLessThanOrEqual(NARROW.width);
    }
    const enabled = async (where) => {
      for (const button of [left, right]) {
        expect(await button.getAttribute('aria-disabled'), where).toBe(null);
        await expect(button, where).toBeEnabled();
      }
    };
    await enabled('at the left end');
    await right.click();
    await expect.poll(async () => { const v = await tableView(page); return Math.abs(v.to - v.width); }, { timeout: 5000 }).toBeLessThan(0.5);
    await enabled('at the right end');
    await openAt(page, 'good-scrolling-table', WIDE);
    await expect(page.getByRole('table')).toHaveCount(1);
    await expect(left).toHaveCount(0);
    await expect(right).toHaveCount(0);
  });

  test('good-navigation-by-width at 320: a tab list of three tabs, Home selected; at 1280 three buttons', async ({ page }) => {
    await openAt(page, 'good-navigation-by-width');
    await expect(page.getByRole('tablist')).toHaveCount(1);
    for (const [i, d] of DESTINATIONS.entries()) {
      await expect(page.getByRole('tab', { name: d, exact: true })).toHaveAttribute('aria-selected', i === 0 ? 'true' : 'false');
    }
    await openAt(page, 'good-navigation-by-width', WIDE);
    await expect(page.getByRole('tablist')).toHaveCount(0);
    await expect(page.getByRole('tab')).toHaveCount(0);
    for (const [i, d] of DESTINATIONS.entries()) {
      await expect(page.getByRole('button', { name: `${d} Tab ${i + 1} of 3`, exact: true })).toHaveCount(1);
    }
  });

  test('bad-extended-rail: three buttons named with their place, at any width', async ({ page }) => {
    for (const size of [NARROW, WIDE]) {
      await openAt(page, 'bad-extended-rail', size);
      for (const [i, d] of DESTINATIONS.entries()) {
        await expect(page.getByRole('button', { name: `${d} Tab ${i + 1} of 3`, exact: true })).toHaveCount(1);
      }
    }
  });
});

// 1.4.10, in each way: 320 by 640 at a scale factor of 2, and 320 by 256 at
// 4 (what a 1280 by 1024 window at 400% gives the page). 1280 by 800 is the
// control: the same measures, with nothing to find.
const WAYS = [
  { name: '320 by 640', viewport: NARROW, dsf: 2 },
  { name: '320 by 256 at 4, as 1280 at 400%', viewport: { width: 320, height: 256 }, dsf: 4 },
];

for (const way of WAYS) {
  test.describe(`1.4.10 at ${way.name}`, () => {
    test.use({ viewport: way.viewport, deviceScaleFactor: way.dsf });
    // Opens `slug` and scrolls the page down, with the wheel, until the
    // example's first element is just under the app bar: at 256 pixels high
    // the example starts below the screen.
    const at = async (page, slug) => {
      await openAt(page, slug, way.viewport);
      const first = page.locator(`[flt-semantics-identifier^="v06-${slug}-"]`).first();
      await page.mouse.move(way.viewport.width / 2, way.viewport.height - 20);
      for (let i = 0; i < 20; i++) {
        const box = await first.boundingBox();
        if (box && box.y <= 120) break;
        await page.mouse.wheel(0, 40);
        await page.waitForTimeout(150);
      }
      await page.waitForTimeout(400);
      const box = await first.boundingBox();
      expect(box.y, `${slug}: the example scrolled into view`).toBeLessThanOrEqual(way.viewport.height - 20);
    };
    const witnessRatio = async (page) => expect(await page.evaluate(() => window.devicePixelRatio)).toBe(way.dsf);

    test('no example makes the document scroll sideways', async ({ page }) => {
      test.setTimeout(180_000);
      for (const slug of Object.keys(PARTS)) {
        await at(page, slug);
        await witnessRatio(page);
        expect(await bodyFixed(page), `${slug}: the body fixed, its overflow hidden`).toBe(true);
        expect(await documentSideways(page), slug).toBe(false);
      }
    });

    test('good-wrap: every tag on the screen, in more than one row, nothing at the edge', async ({ page }) => {
      await at(page, 'good-wrap');
      await witnessRatio(page);
      const rs = await rects(page, 'good-wrap');
      for (const r of rs) expect(r.right <= way.viewport.width + 0.5 && r.left >= 0, `${r.id} on the screen`).toBe(true);
      expect(new Set(rs.map((r) => Math.round(r.top))).size, 'more than one row').toBeGreaterThan(1);
      // The control of bad-scroll-row's one-row witness: these tags are not one row.
      expect(oneRow(rs), 'not one row (oneRow refuses wrapped tags)').toBe(false);
      expect(await sidewaysViews(page), 'no sideways scroll view').toEqual([]);
      await page.mouse.move(1, 1);
      expect(await edgeInkOver(page, union(rs))).toBe(0);
    });

    test('bad-scroll-row: the tags scroll sideways, in a page that scrolls down', async ({ page }) => {
      await at(page, 'bad-scroll-row');
      await witnessRatio(page);
      const views = await sidewaysViews(page);
      expect(views, 'one sideways scroll view, with room to scroll').toHaveLength(1);
      expect(views[0].room).toBe(true);
      const last = part(page, 'bad-scroll-row', 'tag-5');
      const before = await last.boundingBox();
      expect(before.x + before.width, 'the last tag is past the edge').toBeGreaterThan(way.viewport.width);
      // Scrolled sideways with the wheel over the row, as a user would.
      const first = await part(page, 'bad-scroll-row', 'tag-1').boundingBox();
      const middle = await part(page, 'bad-scroll-row', 'tag-3').boundingBox();
      const heading = await exampleHeading(page).boundingBox();
      const rowBefore = await rects(page, 'bad-scroll-row');
      const viewBefore = await rowView(page);
      console.log(`V06 web bad-scroll-row ${way.name} before: heading y ${heading.y}; view ${JSON.stringify(viewBefore)}; tags ${rowBefore.map((r) => `${r.left.toFixed(1)},${r.top.toFixed(1)} to ${r.right.toFixed(1)},${r.bottom.toFixed(1)}`).join(' | ')}`);
      expect(oneRow(rowBefore), 'the tags in one row').toBe(true);
      expect(viewBefore.lift, 'the view not lifted before it is scrolled').toBe(0);
      await page.mouse.move(first.x + 4, first.y + first.height / 2);
      await expect(async () => {
        await page.mouse.wheel(200, 0);
        const r = await last.boundingBox();
        expect(r.x + r.width).toBeLessThanOrEqual(way.viewport.width + 0.5);
      }).toPass({ timeout: 5000 });
      // Scrolled, by a witness other than the last tag's rectangle: the
      // middle tag, whole on the screen before and after, moved left as far
      // as the last did (Flutter's sideways scroll view keeps its element's
      // scrollLeft at 0, measured; the first tag's element is clipped to the
      // view's edge).
      const after = await last.boundingBox();
      const middleAfter = await part(page, 'bad-scroll-row', 'tag-3').boundingBox();
      const headingAfter = await exampleHeading(page).boundingBox();
      const rowAfter = await rects(page, 'bad-scroll-row');
      const viewAfter = await rowView(page);
      console.log(`V06 web bad-scroll-row ${way.name} after: heading y ${headingAfter.y}; view ${JSON.stringify(viewAfter)}; tags ${rowAfter.map((r) => `${r.left.toFixed(1)},${r.top.toFixed(1)} to ${r.right.toFixed(1)},${r.bottom.toFixed(1)}`).join(' | ')}`);
      expect(middleAfter.width, 'the middle tag whole after').toBeCloseTo(middle.width, 0);
      expect(middleAfter.x - middle.x, 'the middle tag moved left as far as the last').toBeCloseTo(after.x - before.x, 0);
      expect(middleAfter.x - middle.x, 'the row scrolled').toBeLessThan(-20);
      // The page did not move: the "Example" heading, outside the row.
      expect(headingAfter.y, 'the page did not move: the heading').toBeCloseTo(heading.y, 0);
      // The tags' elements may be lifted together by the engine (FL-564):
      // by exactly the view's scrollTop, which is at most LIFT_BOUND and
      // its room (CI's Linux Chromium: 2 at both sizes; macOS: 0).
      expect(viewAfter.lift, 'the lift within the view\'s room').toBeLessThanOrEqual(viewAfter.room);
      expect(viewAfter.lift, `the lift at most ${LIFT_BOUND}`).toBeLessThanOrEqual(LIFT_BOUND);
      expect(middle.y - middleAfter.y, 'the middle tag lifted by the view\'s scrollTop, no more').toBeCloseTo(viewAfter.lift, 0);
      expect(before.y - after.y, 'the last tag lifted by the view\'s scrollTop, no more').toBeCloseTo(viewAfter.lift, 0);
      // One row after the scroll too, every tag read at the same moment.
      expect(oneRow(rowAfter), 'the tags stay in one row').toBe(true);
      // The control of the page witness, at 256 high, where the page
      // scrolls: it makes its own state, not depending on how far `at`
      // scrolled (to the page's end on macOS). The page is wheeled (off the
      // row) toward the side it has more room on, by what it has there up
      // to 20, then back: each way the heading and the middle tag (less the
      // view's lift) move together, by more than the half a pixel the
      // heading check above allows, and the page's scrollTop as far. The
      // wheel repeats until the move is made: how far one wheel moves the
      // page differs by platform: at 4 device pixels to the CSS pixel, a
      // wheel of 40 moved it 10 on macOS's Chromium and 2.5 on CI's Linux
      // Chromium (and a sideways wheel of 200 moved the row 50 and 12.5),
      // both measured.
      if (way.viewport.height === 256) {
        const witness = async () => {
          const h = await exampleHeading(page).boundingBox();
          const t = await part(page, 'bad-scroll-row', 'tag-3').boundingBox();
          const v = await rowView(page);
          return { heading: h.y, tag: t.y + v.lift, lift: v.lift, page: await pageScroll(page) };
        };
        const log = (step, s) => console.log(`V06 web bad-scroll-row ${way.name} control ${step}: heading y ${s.heading}; tag-3 y plus lift ${s.tag} (lift ${s.lift}); page ${JSON.stringify(s.page)}`);
        const together = (a, b, step) => {
          const moved = b.heading - a.heading;
          expect(Math.abs(moved), `the control, ${step}: the heading moved more than the heading check's half a pixel`).toBeGreaterThan(0.5);
          expect(b.tag - a.tag, `the control, ${step}: the middle tag moved with the heading`).toBeCloseTo(moved, 0);
          expect(b.page.top - a.page.top, `the control, ${step}: the page's scrollTop moved as far, the other way`).toBeCloseTo(-moved, 0);
        };
        // Wheels the page (`dir` 1 down, -1 up) until the heading has moved
        // at least `far` the other way from where it was in `from`.
        const wheelPage = async (dir, far, from, step) => {
          await page.mouse.move(way.viewport.width / 2, way.viewport.height - 20);
          let wheels = 0;
          await expect(async () => {
            await page.mouse.wheel(0, 40 * dir);
            wheels += 1;
            await page.waitForTimeout(150);
            expect(dir * (from.heading - (await exampleHeading(page).boundingBox()).y)).toBeGreaterThanOrEqual(far - 0.5);
          }).toPass({ timeout: 15000 });
          await page.waitForTimeout(400);
          console.log(`V06 web bad-scroll-row ${way.name} control ${step}: ${wheels} wheels of ${40 * dir} at ${way.viewport.width / 2},${way.viewport.height - 20}`);
        };
        const s0 = await witness();
        log('start', s0);
        const above = s0.page.top;
        const below = s0.page.room - s0.page.top;
        const dir = below > above ? 1 : -1;
        const has = Math.max(above, below);
        expect(has, 'the control: the page has room to scroll one way').toBeGreaterThan(5);
        await wheelPage(dir, Math.min(20, has), s0, 'there');
        const s1 = await witness();
        log('there', s1);
        together(s0, s1, 'there');
        await wheelPage(-dir, Math.abs(s1.heading - s0.heading), s1, 'back');
        const s2 = await witness();
        log('back', s2);
        together(s1, s2, 'back');
      }
    });

    test('FL-564: given vertical room, the sideways scroll view is lifted by its scroll, up to that room, and its tags with it', async ({ page }) => {
      await at(page, 'bad-scroll-row');
      const tell = (step, s) => console.log(`V06 web FL-564 ${way.name} ${step}: ${s}`);
      // The row wholly on the screen: the page wheeled (off the row's
      // sideways scroll, which takes only sideways wheels) until it is.
      await page.mouse.move(way.viewport.width / 2, way.viewport.height - 20);
      for (let i = 0; i < 10; i++) {
        const b = (await rowView(page)).box;
        if (b.y >= 0 && b.y + b.height <= way.viewport.height) break;
        await page.mouse.wheel(0, b.y < 0 ? -40 : 40);
        await page.waitForTimeout(150);
      }
      await page.waitForTimeout(400);
      const found = await rowView(page);
      tell('found', `view ${JSON.stringify(found)}`);
      expect(found.box.y, 'the row on the screen: its top').toBeGreaterThanOrEqual(0);
      expect(found.box.y + found.box.height, 'the row on the screen: its bottom').toBeLessThanOrEqual(way.viewport.height);
      expect(found.lift, 'the view not lifted before it is scrolled').toBe(0);
      // At least ROOM of vertical room, as CI's Linux Chromium has on its
      // own (2, measured; macOS's Chromium has 0): where the view has less,
      // an element inside it ROOM taller than it, and no more.
      const ROOM = 2;
      if (found.room < ROOM) {
        await page.evaluate((room) => {
          const tag = document.querySelector('[flt-semantics-identifier="v06-bad-scroll-row-tag-3"]');
          let e = tag.parentElement;
          while (e && !e.querySelector(':scope > flt-semantics-scroll-overflow')) e = e.parentElement;
          const d = document.createElement('div');
          d.style.cssText = `position: absolute; left: 0; top: 0; width: 1px; height: ${e.clientHeight + room}px; pointer-events: none;`;
          e.append(d);
        }, ROOM);
      }
      const view = await rowView(page);
      tell('set', `${found.room < ROOM ? `added ${ROOM} of room` : 'room its own'}; view ${JSON.stringify(view)}`);
      expect(view.room, `the view has at least ${ROOM} of vertical room`).toBeGreaterThanOrEqual(ROOM);
      expect(view.lift, 'the view not lifted before it is scrolled').toBe(0);
      expect(view.left, 'the view\'s scrollLeft 0').toBe(0);
      const heading = await exampleHeading(page).boundingBox();
      const middle = await part(page, 'bad-scroll-row', 'tag-3').boundingBox();
      // Scrolled sideways with the wheel, the pointer placed from the view's
      // own box read just before each wheel, the wheel repeated until the
      // row has moved (one wheel of 200 moved it 12.5 on CI's Linux at 4
      // device pixels to the CSS pixel, 50 on macOS).
      await expect(async () => {
        const b = (await rowView(page)).box;
        const x = b.x + 8;
        const y = b.y + b.height / 2;
        await page.mouse.move(x, y);
        await page.mouse.wheel(200, 0);
        await page.waitForTimeout(150);
        const now = await part(page, 'bad-scroll-row', 'tag-3').boundingBox();
        const h = await exampleHeading(page).boundingBox();
        tell('wheel', `pointer ${x.toFixed(1)},${y.toFixed(1)}; view ${JSON.stringify(await rowView(page))}; tag-3 x ${now.x} (from ${middle.x}); heading y ${h.y} (from ${heading.y})`);
        expect(now.x).toBeLessThan(middle.x - 20);
      }).toPass({ timeout: 10000 });
      await page.waitForTimeout(400);
      // The view's scrollLeft stays 0; its scrollTop takes the sideways
      // offset, clamped to the room: the tags lifted by the room, the page
      // not.
      const scrolled = await rowView(page);
      const after = await part(page, 'bad-scroll-row', 'tag-3').boundingBox();
      const headingAfter = await exampleHeading(page).boundingBox();
      tell('after', `view ${JSON.stringify(scrolled)}; tag-3 ${after.x},${after.y} (from ${middle.x},${middle.y}); heading y ${headingAfter.y} (from ${heading.y})`);
      expect(scrolled.room, 'the room unchanged').toBe(view.room);
      expect(scrolled.left, 'the view\'s scrollLeft still 0').toBe(0);
      expect(scrolled.lift, 'the view lifted by its room').toBe(view.room);
      expect(middle.y - after.y, 'the tag lifted by the room').toBeCloseTo(view.room, 0);
      expect(headingAfter.y, 'the page did not move').toBeCloseTo(heading.y, 0);
      expect(oneRow(await rects(page, 'bad-scroll-row')), 'still one row').toBe(true);
    });

    test('good-expanded: the line wraps on the screen; nothing at the edge', async ({ page }) => {
      await at(page, 'good-expanded');
      await witnessRatio(page);
      const [r] = await rects(page, 'good-expanded');
      expect(r.right).toBeLessThanOrEqual(way.viewport.width);
      expect(r.bottom - r.top, 'more than one line').toBeGreaterThan(30);
      await page.mouse.move(1, 1);
      expect(await edgeInkOver(page, r)).toBe(0);
    });

    test('bad-fixed-width: the line is drawn up to the edge and cut there', async ({ page }) => {
      await at(page, 'bad-fixed-width');
      await witnessRatio(page);
      const [r] = await rects(page, 'bad-fixed-width');
      expect(r.right, 'its element is clipped to the window').toBeLessThanOrEqual(way.viewport.width);
      expect(r.bottom - r.top, 'one line').toBeLessThan(30);
      await page.mouse.move(1, 1);
      expect(await edgeInkOver(page, r)).toBeGreaterThan(0);
      expect(await sidewaysViews(page), 'and nothing scrolls to it').toEqual([]);
    });

    test('good-scrolling-table: only the table scrolls sideways, and the page reflows', async ({ page }) => {
      await at(page, 'good-scrolling-table');
      await witnessRatio(page);
      const views = await sidewaysViews(page);
      expect(views, 'one sideways scroll view').toHaveLength(1);
      expect(views[0].room, 'the table is wider than the screen').toBe(true);
      const inside = await page.evaluate(() => {
        const view = [...document.querySelectorAll('flt-semantics')].find((e) => getComputedStyle(e).overflowX === 'scroll');
        return view.querySelector('[role="table"]') != null;
      });
      expect(inside, 'the table is inside it').toBe(true);
      expect(await documentSideways(page)).toBe(false);
    });

    test('good-navigation-by-width: a bar under the page; each tab selects its page', async ({ page }) => {
      await at(page, 'good-navigation-by-width');
      await witnessRatio(page);
      const pageBox = await part(page, 'good-navigation-by-width', 'page').boundingBox();
      const tabs = await Promise.all(DESTINATIONS.map((d) => page.getByRole('tab', { name: d, exact: true }).boundingBox()));
      expect(new Set(tabs.map((t) => Math.round(t.y))).size, 'side by side').toBe(1);
      for (const t of tabs) {
        expect(t.y, 'under the page').toBeGreaterThanOrEqual(pageBox.y + pageBox.height - 0.5);
        expect(t.x + t.width).toBeLessThanOrEqual(way.viewport.width + 0.5);
      }
      expect(pageBox.width, 'the page is not squeezed').toBeGreaterThan(200);
      await page.getByRole('tab', { name: 'Search', exact: true }).click();
      await expect(part(page, 'good-navigation-by-width', 'page')).toHaveText(PAGES[1], { useInnerText: true });
      await expect(page.getByRole('tab', { name: 'Search', exact: true })).toHaveAttribute('aria-selected', 'true');
    });

    test('bad-extended-rail: the page is squeezed into a strip beside the rail', async ({ page }) => {
      await at(page, 'bad-extended-rail');
      await witnessRatio(page);
      const r = await part(page, 'bad-extended-rail', 'page').boundingBox();
      const home = await page.getByRole('button', { name: 'Home Tab 1 of 3', exact: true }).boundingBox();
      expect(home.width, 'the rail is extended').toBeGreaterThan(200);
      expect(r.width, 'a strip under 48 pixels').toBeLessThan(48);
      // Its element is clipped to the window, so at 256 pixels high it ends
      // at the window's bottom: it fills its 240-pixel box or the window.
      expect(r.y + r.height, 'that fills its 240-pixel box, or the window below it')
        .toBeGreaterThanOrEqual(Math.min(r.y + 238, way.viewport.height) - 1);
    });
  });
}

test.describe('1.4.10 controls at 1280 by 800', () => {
  test.use({ viewport: WIDE, deviceScaleFactor: 1 });
  test('nothing scrolls sideways, nothing is cut, the rail\'s page has room, and the navigation is a rail', async ({ page }) => {
    // 11 s locally; CI is about four times slower.
    test.setTimeout(60_000);
    for (const slug of Object.keys(PARTS)) {
      await openAt(page, slug, WIDE);
      expect(await documentSideways(page), slug).toBe(false);
      const views = await sidewaysViews(page);
      expect(views.filter((v) => v.room), `${slug}: no sideways scroll view with room to scroll`).toEqual([]);
    }
    await openAt(page, 'bad-fixed-width', WIDE);
    const [line] = await rects(page, 'bad-fixed-width');
    expect(line.right, 'the 400-pixel line fits').toBeLessThan(WIDE.width);
    await openAt(page, 'bad-extended-rail', WIDE);
    expect((await part(page, 'bad-extended-rail', 'page').boundingBox()).height, 'its page fits its box').toBeLessThan(238);
  });
});

// The witnesses can fail: the document made wider than the window does scroll
// sideways by documentSideways, and the navigation's choice changes exactly
// at 600, the width it is chosen by: the example is given the window's width
// less the page's padding of 16 a side, so a window of 631 gives it 599 (a
// bar), and 632 gives it 600 (a rail); the widget tests read that width.
test.describe('the witnesses\' controls', () => {
  test('documentSideways: false on an example, whose body Flutter fixes to the window; true once the document is made wider than the window', async ({ page }) => {
    await openAt(page, 'good-wrap');
    expect(await bodyFixed(page), 'the body fixed, its overflow hidden').toBe(true);
    expect(await documentSideways(page)).toBe(false);
    await page.evaluate(() => {
      const wide = document.createElement('div');
      wide.id = 'v06-wide';
      wide.style.cssText = 'position: absolute; top: 0; left: 0; width: 400px; height: 1px;';
      document.documentElement.append(wide);
    });
    expect(await documentSideways(page), 'a document wider than the window').toBe(true);
  });

  test('good-navigation-by-width: a tab bar at 599 for the example (a window of 631), a rail of buttons at 600 (632)', async ({ page }) => {
    await openAt(page, 'good-navigation-by-width', { width: 631, height: 800 });
    await expect(page.getByRole('tablist')).toHaveCount(1);
    await expect(page.getByRole('tab')).toHaveCount(3);
    await openAt(page, 'good-navigation-by-width', { width: 632, height: 800 });
    await expect(page.getByRole('tablist')).toHaveCount(0);
    for (const [i, d] of DESTINATIONS.entries()) {
      await expect(page.getByRole('button', { name: `${d} Tab ${i + 1} of 3`, exact: true })).toHaveCount(1);
    }
  });
});

test.describe('keyboard: the navigation\'s destinations', () => {
  test.use({ viewport: NARROW });
  for (const size of [NARROW, WIDE]) {
    test(`good-navigation-by-width at ${size.width}: Tab reaches Profile and Enter selects it`, async ({ page }) => {
      await openAt(page, 'good-navigation-by-width', size);
      const profile = size === NARROW
        ? page.getByRole('tab', { name: 'Profile', exact: true })
        : page.getByRole('button', { name: 'Profile Tab 3 of 3', exact: true });
      let reached = false;
      for (let i = 0; i < 10 && !reached; i++) {
        await page.keyboard.press('Tab');
        await page.waitForTimeout(100);
        reached = await profile.evaluate((e) => e === document.activeElement);
      }
      expect(reached, 'Tab reaches Profile').toBe(true);
      await page.keyboard.press('Enter');
      await expect(part(page, 'good-navigation-by-width', 'page')).toHaveText(PAGES[2], { useInnerText: true });
    });
  }
});

// 2.1.1. The table is wider than the screen at 320, nothing in it takes
// focus, and no Flutter scroll view does: the two buttons under it are how a
// keyboard moves it.
test.describe('keyboard: the table\'s buttons', () => {
  test.use({ viewport: NARROW, deviceScaleFactor: 1 });

  /** Tabs until the part `name` has the browser's focus, at most eight times; the stops on the way. */
  const tabTo = async (page, name) => {
    const stops = [];
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(150);
      stops.push(await focusedOn(page));
      if (stops.at(-1) === `v06-good-scrolling-table-${name}`) return stops;
    }
    throw new Error(`Tab did not reach ${name}: ${stops.join(', ')}`);
  };

  /** Presses `key` once and waits up to three seconds for the view to move; whether it did. */
  const moves = async (page, key) => {
    const before = await tableView(page);
    await page.keyboard.press(key);
    for (let i = 0; i < 30; i++) {
      await page.waitForTimeout(100);
      if (Math.abs((await tableView(page)).from - before.from) > 0.5) return true;
    }
    return false;
  };

  test('the measure of what was in view finds a gap', () => {
    expect(unseen([{ from: 58, to: 346 }, { from: 0, to: 288 }], 346)).toEqual([]);
    expect(unseen([{ from: 0, to: 288 }], 346)).toEqual([[288, 346]]);
    expect(unseen([{ from: 58, to: 346 }], 346)).toEqual([[0, 58]]);
    expect(unseen([{ from: 0, to: 100 }, { from: 120, to: 346 }], 346)).toEqual([[100, 120]]);
    expect(unseen([], 346)).toEqual([[0, 346]]);
  });

  for (const key of ['Enter', 'Space']) {
    test(`Tab and ${key} bring every pixel of the table into view, and back`, async ({ page }) => {
      test.setTimeout(60_000);
      await openAt(page, 'good-scrolling-table');
      const start = await tableView(page);
      expect(start.from, 'it starts at its left end').toBeCloseTo(0, 1);
      expect(unseen([start], start.width), 'the control: at first some of it is out of view').toHaveLength(1);
      for (const [name, end] of [['scroll-right', 'right'], ['scroll-left', 'left']]) {
        const stops = await tabTo(page, name);
        const views = [await tableView(page)];
        const atEnd = (v) => (end === 'right' ? Math.abs(v.to - v.width) : Math.abs(v.from)) < 0.5;
        for (let i = 0; i < 10 && !atEnd(views.at(-1)); i++) {
          expect(await moves(page, key), `press ${i + 1} on ${name} moves it`).toBe(true);
          views.push(await tableView(page));
          expect(await focusedOn(page), 'focus stays on the button').toBe(`v06-good-scrolling-table-${name}`);
        }
        console.log(`V06 web table ${key} ${name}: stops ${stops.join(', ')}; views ${JSON.stringify(views)}`);
        expect(atEnd(views.at(-1)), `${name} goes to the ${end} end`).toBe(true);
        expect(unseen(views, start.width), JSON.stringify(views)).toEqual([]);
        // Drawn, not only laid out: the text of the column at this end has
        // ink inside its own box, which is wholly in the window.
        const box = await part(page, 'good-scrolling-table', end === 'right' ? 'h4' : 'h1').boundingBox();
        const region = { left: Math.floor(box.x), top: Math.floor(box.y), right: Math.ceil(box.x + box.width), bottom: Math.ceil(box.y + box.height) };
        expect(region.right, 'the header is on the screen').toBeLessThanOrEqual(NARROW.width);
        await expect.poll(async () => {
          const ink = inkIn(decodePng(await page.screenshot()), region, LIGHT_PAGE);
          return ink && ink.right - ink.left > 15;
        }, { timeout: 5000 }).toBe(true);
        // At the end the button does nothing and keeps focus.
        expect(await moves(page, key), `at the ${end} end nothing moves`).toBe(false);
        expect(await focusedOn(page), 'focus stays at the end').toBe(`v06-good-scrolling-table-${name}`);
      }
    });
  }

  // The VoiceOver spec's own presses (runPresses), on the page itself, with
  // a click on the button's element in place of VoiceOver's activation,
  // which reaches the page as one, and made-up words. It shows that the
  // page is read rightly, not what VoiceOver does. The dead page: the
  // click stopped before the app has it, as a button whose callback is
  // empty behaves.
  for (const [what, dead, expected] of [
    ['a page whose buttons work is right', null, 'right'],
    ['one whose "Scroll right" does nothing is wrong', 'scroll-right', 'wrong'],
    ['one whose "Scroll left" does nothing is wrong', 'scroll-left', 'wrong'],
  ]) {
    test(`the VoiceOver walk's presses, with a click in place of VoiceOver: ${what}`, async ({ page }) => {
      const rows = [];
      let cursor;
      let phrase = '';
      let t = 0;
      const button = (name) => part(page, 'good-scrolling-table', name).locator('xpath=descendant-or-self::*[@role="button"]').first();
      const go = async (name) => {
        cursor = name;
        await button(name).focus();
        phrase = `${PRESSES.find((p) => p.button === name).name} button`;
      };
      const got = await runPresses({
        open: () => openAt(page, 'good-scrolling-table'),
        focusButton: go,
        previous: () => go('scroll-left'),
        act: async () => {
          await page.evaluate((name) => {
            window.v06Dead ??= window.addEventListener('click', (e) => {
              if (name && e.target.closest?.(`[flt-semantics-identifier="v06-good-scrolling-table-${name}"]`)) e.stopImmediatePropagation();
            }, { capture: true }) ?? true;
          }, dead);
          await button(cursor).evaluate((e) => e.click());
          await page.waitForTimeout(500);
        },
        look: (arm) => page.evaluate(readTable, tableArgs(arm)),
        read: async () => phrase,
        // The spec's times, without waiting them out.
        wait: async (ms) => { t += ms; await page.waitForTimeout(1); },
        now: () => t,
        log: (n, row, judged) => rows.push(pressLine(n, row, judged)),
      });
      console.log(rows.join('\n'));
      expect(got.verdict, got.reason).toBe(expected);
      expect(got.tries).toBe(1);
      if (dead) expect(got.reason).toBe(`${dead} was pressed and the table did not move`);
      expect(rows).toHaveLength(dead === 'scroll-right' ? 1 : 2);
    });
  }

  test('the window made wide while a button has focus: focus goes to Back; narrow again, Tab reaches the buttons and they work', async ({ page }) => {
    test.setTimeout(60_000);
    for (const name of ['scroll-left', 'scroll-right']) {
      await openAt(page, 'good-scrolling-table');
      await tabTo(page, 'scroll-right');
      expect(await moves(page, 'Enter')).toBe(true);
      if (name !== 'scroll-right') await tabTo(page, name);
      await page.setViewportSize(WIDE);
      await expect(part(page, 'good-scrolling-table', 'scroll-left')).toHaveCount(0);
      await expect(part(page, 'good-scrolling-table', 'scroll-right')).toHaveCount(0);
      expect((await sidewaysViews(page)).filter((v) => v.room), 'nothing left to scroll').toEqual([]);
      for (const h of ['h1', 'h4']) {
        const box = await part(page, 'good-scrolling-table', h).boundingBox();
        expect(box.x, `${h} in view`).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width, `${h} in view`).toBeLessThanOrEqual(WIDE.width);
      }
      // The button that had focus is gone: Flutter moves focus to Back, the
      // one control left, and does not lose it.
      await expect.poll(() => focusedOn(page), { timeout: 5000 }).toBe('button Back');
      await page.setViewportSize(NARROW);
      await expect(part(page, 'good-scrolling-table', 'scroll-right')).toHaveCount(1);
      await tabTo(page, 'scroll-right');
      expect(await moves(page, 'Enter'), 'and the button works again').toBe(true);
    }
  });
});

// 1.4.12 on the web: the style sheet a user's tool adds. Each test reads the
// engine's measurement paragraph first (the setting's witness), and compares
// with a page that has no sheet (the control).
test.describe('1.4.12, the text spacing style sheet', () => {
  test.use({ viewport: NARROW, deviceScaleFactor: 1 });

  test('the control: with no sheet the engine reads its own values, the heading is as drawn plain, and both paragraphs are two lines, the same height', async ({ page }) => {
    await openAt(page, 'good-text-spacing');
    expect(await measured(page)).toEqual(ENGINE_DEFAULTS);
    const plain = await plainHeading(page);
    expect(spacingDrawn(plain, await headingDrawn(page)), 'no spacing drawn with no sheet').toBe(false);
    const good = await heightOf(page, 'v06-good-text-spacing-paragraph');
    await openAt(page, 'bad-fixed-height');
    const bad = await heightOf(page, 'v06-bad-fixed-height-paragraph');
    console.log(`V06 web no spacing: good ${good}, bad ${bad}`);
    expect(good, 'two lines of 20').toBeGreaterThanOrEqual(38);
    expect(good, 'which the bad box holds').toBeLessThanOrEqual(FIXED_HEIGHT);
    expect(bad, 'the bad box').toBeCloseTo(FIXED_HEIGHT, 0);
  });

  // The neighbouring state: half of 1.4.12's letter and word spacing. The
  // engine reads it, and the rendered witness refuses it.
  test('the control: half the letter spacing is drawn, and the rendered witness refuses it', async ({ page }) => {
    test.setTimeout(60_000);
    await openAt(page, 'good-text-spacing');
    const plain = await plainHeading(page);
    await page.close();
    page = await page.context().newPage();
    await openWithSheet(page, 'good-text-spacing', HALF_SPACING);
    await expect.poll(() => measured(page), { timeout: 5000 }).toMatchObject({ lineHeight: '24px', letterSpacing: '0.96px', wordSpacing: '1.28px' });
    await expect.poll(async () => (await headingDrawn(page)).ink, { timeout: 5000 }).toBeGreaterThan(plain.ink + 3);
    const half = await headingDrawn(page);
    console.log(`V06 web heading plain ${JSON.stringify(plain)}, half spacing ${JSON.stringify(half)}`);
    expect(spacingDrawn(plain, half), 'half the spacing is not 1.4.12\'s').toBe(false);
  });

  for (const when of ['added before the app runs', 'added while it runs']) {
    test(`${when}: the spacing is drawn; the good paragraph grows; the bad one stays ${FIXED_HEIGHT} and is shorter than its lines`, async ({ page }) => {
      test.setTimeout(90_000);
      const heights = {};
      for (const slug of ['good-text-spacing', 'bad-fixed-height']) {
        const id = `v06-${slug}-paragraph`;
        let plain;
        if (when === 'added before the app runs') {
          plain = await plainHeading(page, slug);
          await page.close();
          page = await page.context().newPage();
          await openWithSheet(page, slug, SPACING);
        } else {
          await openAt(page, slug);
          plain = await plainHeading(page);
          heights[`${slug} before`] = await addSheetLive(page, SPACING, id);
        }
        await expect.poll(() => measured(page), { timeout: 5000 }).toEqual(WITH_SPACING);
        // The rendered witness: the spacing drawn on the Example heading.
        let spaced;
        await expect.poll(async () => { spaced = await headingDrawn(page); return spacingDrawn(plain, spaced); },
          { message: `${slug}: the spacing drawn on the heading`, timeout: 10_000 }).toBe(true);
        console.log(`V06 web heading ${slug} ${when}: plain ${JSON.stringify(plain)}, spaced ${JSON.stringify(spaced)}`);
        if (slug === 'good-text-spacing') {
          await expect.poll(() => heightOf(page, id), { timeout: 5000 }).toBeGreaterThan(FIXED_HEIGHT + 10);
        } else {
          await page.waitForTimeout(1500);
        }
        heights[slug] = await heightOf(page, id);
        // A page of its own for the next example, with no sheet left over.
        await page.close();
        page = await page.context().newPage();
        await page.setViewportSize(NARROW);
      }
      console.log(`V06 web spacing ${when}: ${JSON.stringify(heights)}`);
      expect(heights['bad-fixed-height'], 'the bad box stays its height').toBeCloseTo(FIXED_HEIGHT, 0);
      expect(heights['good-text-spacing'], 'the same lines need more than the bad box holds')
        .toBeGreaterThan(heights['bad-fixed-height'] + 10);
    });
  }

  test('FL-560: the space after paragraphs reaches the engine and changes nothing in the app', async ({ page }) => {
    await openAt(page, 'good-text-spacing');
    const plain = await page.locator('[role="group"]').first().boundingBox();
    const paragraph = await heightOf(page, 'v06-good-text-spacing-paragraph');
    await page.close();
    page = await page.context().newPage();
    await openWithSheet(page, 'good-text-spacing', PARAGRAPH_ONLY);
    await expect.poll(() => measured(page), { timeout: 5000 }).toEqual({ ...ENGINE_DEFAULTS, marginBottom: '32px' });
    // The rendered witness that the sheet is in force: the browser draws it
    // on markup paragraphs, two of its own added to the page (outside the
    // app), the second 32 pixels below the first's end; with no sheet (the
    // control, removed again) they touch.
    expect(await markupParagraphGap(page), 'the browser draws the space after a markup paragraph').toBe(32);
    await page.evaluate(() => document.getElementById('v06-spacing').disabled = true);
    expect(await markupParagraphGap(page), 'the control: with the sheet off, none').toBe(0);
    await page.evaluate(() => document.getElementById('v06-spacing').disabled = false);
    await page.waitForTimeout(1500);
    expect(await heightOf(page, 'v06-good-text-spacing-paragraph'), 'the paragraph is as tall').toBeCloseTo(paragraph, 0);
    expect((await page.locator('[role="group"]').first().boundingBox()).height, 'and so is the page').toBeCloseTo(plain.height, 0);
  });

  test('FL-562: letter and word spacing in em are applied as the pixels of a 16-pixel font, to every text', async ({ page }) => {
    // The screen's title, 22 pixels: wider by 1.92 a letter and 2.56 a
    // space (the pixels the engine reads), not by 0.12 and 0.16 of 22
    // (2.64 and 3.52).
    await page.setViewportSize(WIDE);
    await open(page, 'good-text-spacing');
    const title = page.getByRole('heading', { name: 'Paragraph that grows', level: 1 });
    const plain = (await title.boundingBox()).width;
    await page.close();
    page = await page.context().newPage();
    await page.setViewportSize(WIDE);
    await page.addInitScript((sheet) => {
      document.addEventListener('DOMContentLoaded', () => {
        const s = document.createElement('style');
        s.textContent = sheet;
        document.head.append(s);
      });
    }, 'h1, * { letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }');
    await open(page, 'good-text-spacing');
    await expect.poll(() => measured(page), { timeout: 5000 }).toMatchObject({ letterSpacing: '1.92px', wordSpacing: '2.56px' });
    const spaced = (await page.getByRole('heading', { name: 'Paragraph that grows', level: 1 }).boundingBox()).width;
    const letters = 'Paragraph that grows'.length;
    const asPixels = letters * 1.92 + 2 * 2.56;
    const asEm = letters * 0.12 * 22 + 2 * 0.16 * 22;
    console.log(`V06 web title ${plain} -> ${spaced}: ${spaced - plain} (pixels of 16: ${asPixels}; em of 22: ${asEm})`);
    expect(Math.abs(spaced - plain - asPixels), 'as the pixels of a 16-pixel font').toBeLessThan(4);
    expect(Math.abs(spaced - plain - asEm), 'not as em of the title\'s own size').toBeGreaterThan(8);
  });
});

// The principal's decision of 2026-12-03 on "end of group" (END_OF_GROUP in
// web_tests/vo/v06_vo_walks.js) applies only where the example's last
// element is inside a group on the web. Measured here for every example at
// 320: the examples marked (GROUP_END_EXAMPLES) are exactly those whose
// last element, the element of the last expected stop, has a role="group"
// ancestor.
const LAST = {
  'good-navigation-by-width': (page) => page.getByRole('tab', { name: 'Profile', exact: true }),
  'good-scrolling-table': (page) => page.getByRole('button', { name: 'Scroll right', exact: true }),
};
test('the examples marked for "end of group" are those whose last element is inside a group', async ({ page }) => {
  // 9 s locally; CI is about four times slower.
  test.setTimeout(45_000);
  const inGroup = [];
  for (const [slug, parts] of Object.entries(PARTS)) {
    await openAt(page, slug);
    const el = LAST[slug] ? LAST[slug](page) : part(page, slug, parts.at(-1)[0]);
    if (!LAST[slug]) expect(parts.at(-1)[1], `${slug}: the last part is the last expected stop`).toBe(EXPECTED_STOPS[slug].at(-1));
    await expect(el).toHaveCount(1);
    if (await el.evaluate((e) => e.parentElement?.closest('[role="group"]') != null)) inGroup.push(slug);
  }
  expect(inGroup.sort()).toEqual([...GROUP_END_EXAMPLES].sort());
});

// The page of every walk (openedPage in vo/v06_vo_walks.js): Playwright's own
// accessibility snapshot of the body, whole, as the VoiceOver spec reads it
// before VoiceOver moves.
test.describe('the page the VoiceOver walks are made on, whole', () => {
  const snapshot = (page) => page.locator('body').ariaSnapshot();
  /** openedPage on `page` as it is: what was logged, and how it ended. */
  const compared = async (page, slug) => {
    const logged = [];
    const seen = await openedPage({ slug, open: async () => {}, shown: async () => {}, ...pageReads({ slug, page: () => page, bound: bounds() }), log: (text) => logged.push(text) })()
      .then(() => 'the example\'s', (error) => error.message.split('\n')[0]);
    return { seen, logged: logged.length };
  };
  const right = { seen: 'the example\'s', logged: 0 };

  test('each example\'s snapshot, on two loads', async ({ page }) => {
    // 12 s locally; CI is about four times slower.
    test.setTimeout(90_000);
    for (const slug of Object.keys(EXPECTED_STOPS)) {
      await openAt(page, slug);
      expect(await snapshot(page), slug).toBe(EXPECTED_PAGES[slug]);
      await page.reload();
      await expect(page.getByRole('heading', { name: 'Example', exact: true, level: 2 })).toBeVisible();
      await expect.poll(() => snapshot(page), `${slug}, loaded again`).toBe(EXPECTED_PAGES[slug]);
    }
  });

  test('one of another width ends the test, and so does one with no "Example" heading; one that is still loading is tried again', async ({ page }) => {
    await openAt(page, 'good-wrap');
    await page.setViewportSize({ width: 340, height: 640 });
    expect(await compared(page, 'good-wrap')).toEqual({ seen: 'the page of good-wrap is 340 CSS pixels wide, where 320 was expected', logged: 1 });
    // The VoiceOver spec's wait for the screen, given up on each of these.
    const bound = bounds();
    const waited = async (url) => {
      const logged = [];
      const seen = await openedPage({
        slug: 'good-wrap', open: () => page.goto(url, { waitUntil: 'commit' }), snapshot: () => snapshot(page), width: async () => 320, log: (text) => logged.push(text),
        shown: bound('waiting for the screen', () => page.getByRole('heading', { name: 'Example', exact: true, level: 2 }).waitFor({ timeout: 1500 })),
      })().then(() => 'the example\'s', (error) => [error instanceof Stopped, error.message.split('\n')[0]]);
      return { seen, logged: logged.length };
    };
    expect(await waited('data:text/html,<button>Back</button><p>Something went wrong</p>')).toEqual({ seen: [false, 'the page of good-wrap is not the expected one:'], logged: 1 });
    expect(await waited('about:blank')).toEqual({ seen: [true, 'waiting for the screen failed'], logged: 0 });
    // The build before its semantics: main.dart.js never comes.
    await page.route('**/main.dart.js*', () => {});
    expect(await waited('/#/t/V06/good-wrap')).toEqual({ seen: [true, 'waiting for the screen failed'], logged: 0 });
  });

  // VoiceOver takes the pointer along: Back's tooltip may be open on a right page.
  test('Back\'s tooltip, open: the walk\'s own opening closes it and finds the example\'s page; one that stays open is an attempt, and no other page', async ({ page }) => {
    // Three times the tooltip's 10 s, and the loads; CI is about four times slower.
    test.setTimeout(120_000);
    const open = async (slug) => {
      const { x, y, width, height } = await page.getByRole('button', { name: /^Back/ }).boundingBox();
      await page.mouse.move(x + width / 2, y + height / 2);
      // The control: open, and still so.
      await expect.poll(() => snapshot(page), slug).toContain('- button "Back Back"');
      await page.waitForTimeout(500);
      expect(await snapshot(page), slug).toBe(EXPECTED_PAGES[slug].replace('- button "Back"', '- button "Back Back"'));
    };
    for (const slug of Object.keys(EXPECTED_STOPS)) {
      await openAt(page, slug);
      await open(slug);
      expect(await compared(page, slug), slug).toEqual(right);
      expect(await snapshot(page), slug).toBe(EXPECTED_PAGES[slug]);
    }
    // As it opens, too.
    for (const after of [0, 30, 60, 90, 120, 200]) {
      const { x, y, width, height } = await page.getByRole('button', { name: /^Back/ }).boundingBox();
      await page.mouse.move(x + width / 2, y + height / 2);
      await page.waitForTimeout(after);
      expect(await compared(page, Object.keys(EXPECTED_STOPS).at(-1)), `${after} ms after the pointer came`).toEqual(right);
    }
    // A pointer that does not leave.
    await openAt(page, 'good-wrap');
    await open('good-wrap');
    let reads = 0;
    const stuck = { mouse: { move: async () => {} }, locator: (at) => { reads += 1; return page.locator(at); }, evaluate: (f) => page.evaluate(f), waitForTimeout: (ms) => page.waitForTimeout(ms) };
    const logged = [];
    const told = [];
    const error = await openedPage({
      slug: 'good-wrap', open: async () => {}, shown: async () => {}, log: (text) => logged.push(text),
      ...pageReads({ slug: 'good-wrap', page: () => stuck, bound: bounds({ onStop: (what) => told.push(what) }) }),
    })().then(() => null, (e) => e);
    expect([error instanceof Stopped, error.message, logged, told]).toEqual([true, 'waiting for Back\'s tooltip to close did not end in 10 s', [], ['waiting for Back\'s tooltip to close did not end in 10 s']]);
    // Given up, it is not read on: one read may still have been going.
    const before = reads;
    await page.waitForTimeout(600);
    expect(reads - before).toBeLessThanOrEqual(1);
    // Nor is another page let go for it.
    await page.evaluate(() => document.body.append(Object.assign(document.createElement('p'), { textContent: 'Undo' })));
    expect(await compared(page, 'good-wrap')).toEqual({ seen: 'the page of good-wrap is not the expected one:', logged: 1 });
  });

  test('no element has a name, or a place for focus, that the snapshot does not show', async ({ page }) => {
    test.setTimeout(60_000);
    for (const slug of Object.keys(EXPECTED_STOPS)) {
      await openAt(page, slug);
      const unseen = () => page.evaluate(() => {
        const all = [];
        const visit = (root) => root.querySelectorAll('*').forEach((e) => {
          all.push(e);
          if (e.shadowRoot) visit(e.shadowRoot);
        });
        visit(document.body);
        return all.filter((e) => !e.hasAttribute('role') && (Number(e.getAttribute('tabindex') ?? -1) >= 0
          || ['aria-label', 'aria-labelledby', 'aria-description', 'aria-roledescription', 'title'].some((name) => e.hasAttribute(name))))
          .map((e) => e.tagName.toLowerCase());
      });
      expect(await unseen(), slug).toEqual([]);
      for (const name of ['aria-label', 'tabindex']) {
        await page.evaluate((attribute) => {
          const more = document.createElement('div');
          more.id = 'more';
          more.setAttribute(attribute, '0');
          document.body.append(more);
        }, name);
        expect(await unseen(), `${slug}, with one: ${name}`).toEqual(['div']);
        await page.evaluate(() => document.getElementById('more').remove());
      }
    }
  });

  test('a page with anything more, less or elsewhere is another', async ({ page }) => {
    const slug = 'bad-scroll-row';
    await openAt(page, slug);
    expect(await compared(page, slug)).toEqual(right);
    const other = { seen: `the page of ${slug} is not the expected one:`, logged: 1 };
    // `more` after the example's own group, or, with `around`, about it.
    const changed = async (html, around = false) => {
      const undo = await page.evaluateHandle(([markup, about]) => {
        const group = [...document.querySelectorAll('[role="group"]')].find((g) => !g.parentElement.closest('[role="group"]'));
        const box = document.createElement('div');
        box.innerHTML = markup;
        const more = box.firstElementChild;
        if (!about) {
          group.after(more);
          return () => more.remove();
        }
        group.before(more);
        more.append(group);
        return () => more.replaceWith(group);
      }, [html, around]);
      const got = await compared(page, slug);
      await undo.evaluate((f) => f());
      return got;
    };
    for (const [what, html, around] of [
      // The words the page ends with, once more (Codex on 3e38dcec).
      ['the last two again, as buttons', '<div><div role="button">Low salt</div><div role="button">Low fat</div></div>'],
      ['the last two again, as text', '<div><p>Low salt</p><p>Low fat</p></div>'],
      ['a group with a name about it all', '<div role="group" aria-label="Undo"></div>', true],
      ['a group with no name about it all', '<div role="group"></div>', true],
      ['a button', '<button>Undo</button>'], ['a button with no name', '<button></button>'], ['a group with nothing in it', '<div role="group"></div>'],
      ['a text', '<span>Undo</span>'], ['an image', '<div role="img" aria-label="Undo"></div>'],
    ]) expect(await changed(html, around), what).toEqual(other);
    expect(await compared(page, slug), 'as it was').toEqual(right);
    await page.evaluate(() => { document.querySelector('h2').remove(); });
    expect(await compared(page, slug), 'a heading less').toEqual(other);
  });
});

// What the VoiceOver spec expects above each example's "Example" heading
// (EXAMPLE_SCREENS in vo/v06_vo_walks.js): each screen must show those
// texts, so that a change to a title or a defect is caught here.
test.describe('the stops the VoiceOver spec expects above each example', () => {
  for (const [slug, [title, ...lines]] of Object.entries(EXAMPLE_SCREENS)) {
    test(`${slug} shows its title and its lines`, async ({ page }) => {
      await openAt(page, slug);
      await expect(page.getByRole('heading', { name: title, exact: true, level: 1 })).toHaveCount(1);
      for (const line of lines) await expect(page.getByText(line, { exact: true })).toHaveCount(1);
    });
  }
});

// The judge, the collector, the retry loop and the transcript judge are
// S12's (web_tests/vo/s12_vo_walks.js on main), and so are the tests below,
// carried over from web_tests/s12_hiding_content.spec.js to V03's screens
// (web_tests/v03_dark_light_themes.spec.js, branch v03-dark-light-themes)
// and from there to V06's. Where the cases need a list with roles; where S12's cases need a longer list with roles (a stop inserted
// after the second, one lost three from the end, a help message tied to a
// role), they are drawn on good-wrap's screen with a made-up
// content of four stops, MADE_UP, an image and a button among them; the
// transcript judge's cases use V06's own rows.
const MADE_UP = ['Uploaded image', 'report.pdf', 'Refresh button', 'Teal section'];
const IMAGE_HELP = 'You are currently on an image, inside of web content.';
const BUTTON_HELP = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space.';

// How the web VoiceOver spec judges one walk's stops (judgeWalk, S16's, on
// S08's judgeExampleWalk). The walks here are made up; VoiceOver is not
// used. Each test names every case it holds.
test.describe('the VoiceOver example walks are judged on every walk', () => {
  const own = screenStops('good-wrap');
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
      ['heading level 1 Tags in a sideways scroll', 'heading level 1'],
      ['heading level 2 Example', 'heading level 2'],
      ['Tags in a sideways scroll', null],
      ['Search tab, 2 of 3', 'tab'],
      ['Home selected tab, 1 of 3', 'tab'],
      // Not a form VoiceOver read for a tab: no role.
      ['Search tab', null],
      ['Uploaded image', 'image'],
      ['Refresh button', 'button'],
      ['report.pdf', null],
      ['Your order ships on Monday and arrives in three days.', null],
      ['Home Tab 1 of 3 button', 'button'],
      ['Home Tab 1 of 3 current item button', 'button'],
      ['Total 1.50 column 4 of 4', null],
      ['Defect: On a narrow screen the tags scroll sideways.', null],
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

// S16's regression cases, carried over to S12's screens, to V03's, and here to V06's.
// VO_SLUG is the example the made-up walks are drawn on, with MADE_UP as
// its content (WALK_EXPECTED); WRONG_TITLE is another V06 example's title,
// read where VO_SLUG's is expected; TIED is a help message that the
// positions tie to the stop before it (helpAfterStop), at `after` in the
// whole screen of `slug`, a row of the transcript.
const VO_SLUG = 'good-wrap';
const WALK_EXPECTED = MADE_UP;
const WRONG_TITLE = `heading level 1 ${EXAMPLE_SCREENS['bad-scroll-row'][0]}`;
const TIED = {
  slug: 'bad-extended-rail',
  after: screenStops('bad-extended-rail').length + 1,
  help: BUTTON_HELP,
};
const VO_HELP_PREFIX = /^You are currently (?:on|in) /;
// The end witness's move back may read VoiceOver's help about the stop
// before the last (witnessBackHolds; S12's rule, the principal's decision
// of 2026-11-28): `pair` is a reading with a spoken role and a stop after
// it, `help` names that role, `wrongHelp` another; `row` is a transcript
// row whose stop before the last has that role.
const TAB_HELP = 'You are currently on a tab, inside of web content.';
const WITNESS = {
  row: 'good-navigation-by-width',
  help: TAB_HELP,
  wrongHelp: BUTTON_HELP,
  pair: ['Search tab, 2 of 3', 'Profile tab, 3 of 3'],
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

// The walk (collectWalk in web_tests/vo/v06_vo_walks.js), driven by made-up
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
      ['a lost capture on the move back: an empty phrase in its place', await drive(screen, (c, el, n) => (n === words.length + 3
        ? { phrase: '', position: at(words.length - 2) } : el)), 'incomplete'],
      ['a wrong witness: the move back reads an empty phrase elsewhere', await drive(screen, (c, el, n) => (n === words.length + 3
        ? { phrase: '', position: at(words.length - 1) } : el)), 'wrong'],
      ['a wrong witness: the move back reads the right words at the last stop\'s position', await drive(screen, (c, el, n) => (n === words.length + 3
        ? { phrase: words.at(-2), position: at(words.length - 1) } : el)), 'wrong'],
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
    // The move back reads the last stop's words again, kept as that stop's (a tab before them).
    expect(walk.witness.back).toEqual({ ...screen.at(-1), phrase: `\t${screen.at(-1).phrase}` });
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

  // The recording of 2026-12-25 (docs/evidence/probes/v06/
  // web-voiceover-buttons-first-recording.md): in WebKit the walk read the
  // stop before the last as an empty phrase, the move back read its words
  // in its place, and the walk was wrong for good, on a right page.
  test('the stop before the last read as an empty phrase: incomplete when the move back reads it in its place, never complete, wrong otherwise', async () => {
    const n = words.length;
    const i = n - 2;
    // The walk's capture there is empty, at the stop's own bounds; the move
    // back (the capture after the two unchanged ones at the end) reads `back`.
    const backAt = n + 3;
    const silentThen = (back) => (c, el, count) => {
      if (count === backAt) return back;
      return c === i ? { phrase: '', position: at(i) } : el;
    };
    const lost = await drive(screen, silentThen(screen[i]));
    expect(lost.stops).toEqual(words.map((phrase, k) => (k === i ? '' : phrase)));
    expect(lost.witness).toEqual({ back: screen[i], forward: screen.at(-1) });
    expect(lost.problem).toBeNull();
    expect(judge(lost)).toEqual({
      verdict: 'incomplete', reason: `the capture failed: stop ${i + 1} read as an empty phrase, nothing else wrong`,
    });
    const help = { phrase: 'You are currently on a button.', position: at(i) };
    const cases = [
      ['VoiceOver\'s help, in its place', help, 'incomplete'],
      ['its words at another place', { ...screen[i], position: at(i - 1) }, 'wrong'],
      ['its words at the last stop\'s place', { ...screen[i], position: at(n - 1) }, 'wrong'],
      ['an empty phrase in its place', { phrase: '', position: at(i) }, 'incomplete'],
      ['an empty phrase at the last stop\'s place', { phrase: '', position: at(n - 1) }, 'wrong'],
      ['the last stop again (frozen)', screen.at(-1), 'wrong'],
      // Only the stop before's words, late: no words of its own, as mid-walk.
      ['the last stop\'s words in its place (a late phrase)', { ...screen.at(-1), position: at(i) }, 'incomplete'],
      ['other words in its place', { phrase: 'Wrong', position: at(i) }, 'wrong'],
    ];
    for (const [what, back, verdict] of cases) {
      const walk = await drive(screen, silentThen(back));
      expect(judge(walk).verdict, what).toBe(verdict);
      // Whatever it is, the words of the walk before it do not pass it.
      expect((await run([walk, await drive(screen)])).verdict, what).toBe(verdict === 'wrong' ? 'wrong' : 'complete');
    }
    // The witness alone: a frozen phrase fails it, and so do positions that
    // are not one for each stop, or not there.
    const places = words.map((_, k) => at(k));
    for (const [what, back, p, holds] of [
      ['its words in its place', screen[i], places, true],
      ['the last stop\'s words in its place', { ...screen.at(-1), position: at(i) }, places, false],
      ['with no positions', screen[i], undefined, false],
      ['with one position too many', screen[i], [at(98), ...places], false],
    ]) expect(witnessBackHolds(back, lost.stops, p), what).toBe(holds);
    // A wrong stop elsewhere stays wrong.
    const wrongToo = await drive(wrongTitle, silentThen(screen[i]));
    expect(judge(wrongToo).verdict).toBe('wrong');
    // A stop that is silent whenever the walk comes to it never passes:
    // three walks, and the spec needs "complete". Nor does one that is silent
    // for the move back too.
    expect(await run([lost, lost, lost])).toMatchObject({ verdict: 'incomplete', walks: 3, made: 3 });
    const mute = await drive(screen.map((el, k) => (k === i ? { ...el, phrase: '' } : el)));
    expect(await run([mute, mute, mute])).toMatchObject({ verdict: 'incomplete', walks: 3, made: 3 });
    expect(await run([lost, await drive(screen)])).toMatchObject({ verdict: 'complete', walks: 2 });
    // The last expected stop lost before a final "end of group".
    const end = { phrase: END_OF_GROUP, position: '22, 139, 1302, 859' };
    const grouped = async (back) => judgeCollectedWalk(await drive([...screen, end], (c, el, count) => {
      if (count === backAt + 1) return back;
      return c === n - 1 ? { phrase: '', position: at(n - 1) } : el;
    }), expected, own, judgeOptions(slug, 'chromium')).verdict;
    expect(await grouped(screen.at(-1))).toBe('incomplete');
    expect(await grouped({ phrase: 'Wrong', position: at(n - 1) })).toBe('wrong');
    expect(await grouped({ ...screen.at(-1), position: at(3) })).toBe('wrong');
    expect(await grouped({ phrase: '', position: at(n - 1) })).toBe('incomplete');
    expect(await grouped({ phrase: '', position: at(3) })).toBe('wrong');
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
    for (const one of Object.keys(EXPECTED_STOPS)) {
      for (const browser of BROWSERS) {
        expect(judgeOptions(one, browser)).toEqual({ endOfGroup: true, startAgain: `${browser} ${one}` === 'chromium bad-scroll-row' });
      }
    }
    expect(judgeOptions('no-such-example', 'chromium')).toEqual({ endOfGroup: false, startAgain: false });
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
        witness: witnessOf(withEnd, { phrase: 'You are currently on a group, inside of web content.' }) }), true, 'incomplete'],
      ['the same at another position', walkOf(withEnd, {
        witness: witnessOf(withEnd, { phrase: 'You are currently on a group, inside of web content.', position: OTHER }) }), true, 'wrong'],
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
    expect(judgeCollectedWalk(walkOf(withEnd), expected, own, judgeOptions(slug, 'chromium')).reason)
      .toMatch(/; then "end of group", recorded, not judged$/);
    expect(judgeCollectedWalk(walkOf(words), expected, own, judgeOptions(slug, 'chromium')).reason).not.toMatch(/end of group/);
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
    expect(judgeCollectedWalk(walk, expected, own, judgeOptions(slug, 'chromium')).verdict).toBe('complete');
    expect(judgeCollectedWalk(walk, expected, own).verdict).toBe('wrong');
    // Said twice, or with the move back reading another position: wrong.
    const twice = await drive([...ended, { phrase: END_OF_GROUP, position: at(95) }]);
    expect(judgeCollectedWalk(twice, expected, own, judgeOptions(slug, 'chromium')).verdict).toBe('wrong');
    const elsewhere = await drive(ended, (c, el, k) => (k === withEnd.length + 3 ? { ...screen.at(-1), position: OTHER } : el));
    expect(judgeCollectedWalk(elsewhere, expected, own, judgeOptions(slug, 'chromium')).verdict).toBe('wrong');

    // The retry loop: a walk with "end of group" twice ends the example,
    // and a clean walk after it is never made; one with it once, after a
    // walk with a gap, completes on the second.
    const loop = async (walks) => {
      let i = 0;
      let latest;
      const result = await runWalks(async () => { latest = walks[i++]; return latest; },
        () => judgeCollectedWalk(latest, expected, own, judgeOptions(slug, 'chromium')));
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
// (judgeTranscript in web_tests/vo/v06_vo_walks.js), never skipped: every
// browser and row once, walks in order, the last complete, each walk with
// its start, positions and unresolved-reads rows and the last with its end
// witness row. Made-up transcripts test the judge first.
test.describe('the web VoiceOver transcript is judged again from what it recorded', () => {
  const rows = Object.keys(TRANSCRIPT_ROWS);
  const R = rows[0];
  const whole = (row) => [...TRANSCRIPT_ROWS[row].screen, EXAMPLE_HEADING, ...TRANSCRIPT_ROWS[row].expected];
  const pos = (i) => `318, ${251 + 40 * i}, 1011, ${271 + 40 * i}`;
  const placesOf = (stops) => stops.map((_, i) => pos(i));
  const witnessOf = (stops) => ({ back: { phrase: stops.at(-2) ?? '', position: pos(stops.length - 2) }, forward: { phrase: stops.at(-1), position: pos(stops.length - 1) } });
  const BACK = { phrase: '', position: '30, 147, 70, 187' };
  // A walk's rows as the VoiceOver spec logs them; `end` false leaves out
  // the end row, as for a walk that ran out of moves.
  const pagesOf = (row, n) => ['page', 'page-end'].map((which) => pageRow(row, n, EXPECTED_PAGES[row] ?? '', which));
  const walkRows = (row, n, stops, verdict, {
    end = true, unresolved = [], positions = placesOf(stops), start = BACK, witness = witnessOf(stops),
  } = {}) => [
    transcriptRow(row, n, stops, verdict, 'x'), ...pagesOf(row, n), startRow(row, n, start), positionsRow(row, n, positions),
    ...(end ? [endRow(row, n, witness)] : []), unresolvedRow(row, n, unresolved)];
  const rowsOf = (row, n = 1) => walkRows(row, n, whole(row), 'complete');
  // The press rows a right recording has in each browser (v06_vo_presses.js,
  // tested in tool/test_voiceover_web_v06.py).
  const ENDS = { left: { from: 0, to: 288, width: 345.5 }, right: { from: 57.5, to: 345.5, width: 345.5 } };
  const pressRows = PRESSES.map(({ side, button, name }) => {
    const row = {
      side, arrived: [`${name} button`], said: [], before: { table: ENDS[side === 'right' ? 'left' : 'right'] }, after: { table: ENDS[side] },
      waited: 7000, clicks: [button], failed: null,
    };
    return pressLine(1, row, judgePress(row));
  });
  const section = (browser, lines, presses = BROWSERS.includes(browser) ? pressRows : []) => [
    '', `## ${browser}`, '', '| Example | Spoken, in order |', '| --- | --- |', ...lines, ...presses];
  // The result line as tool/voiceover_web.py writes it for a recording
  // that passed: one test per browser and example (RECORDED_TESTS).
  const PASSED = `Result: PASS (${RECORDED_TESTS} passed (3.8m))`;
  const transcript = (rowsFor, result = PASSED) => ['# V06 Reflow and adaptive layout: VoiceOver transcript (web, macOS)', '',
    ...(result === null ? [] : [result]), ...BROWSERS.flatMap((b) => section(b, rowsFor(b)))].join('\n');
  const right = () => rows.flatMap((row) => rowsOf(row));
  // R's walks replaced by `first`, then a complete second walk.
  const thenRight = (first) => transcript(() => [...first, ...rowsOf(R, 2), ...rows.slice(1).flatMap((x) => rowsOf(x))]);
  const replaced = (prefix, line) => transcript(() => right().map((r) => (r.startsWith(`| \`${R}-walk-1${prefix}\``) ? line : r)));
  const w = whole(R);
  const h = w.indexOf(EXAMPLE_HEADING);
  // R's first walk with its stop before the last read as an empty phrase,
  // and by the move back (`back` changes what it read).
  const lostBeforeLast = (back = {}, verdict = 'incomplete') => walkRows(R, 1, w.map((x, i) => (i === w.length - 2 ? '' : x)), verdict, {
    witness: { ...witnessOf(w), back: { ...witnessOf(w).back, ...back } },
  });
  // The tied help message, in TIED.slug's walk, at the position of the stop
  // before it, or at a new one.
  const helped = [...whole(TIED.slug).slice(0, TIED.after + 1), TIED.help, ...whole(TIED.slug).slice(TIED.after + 1)];
  const tiedAt = placesOf(helped).map((p, i) => (i === TIED.after + 1 ? pos(TIED.after) : p));
  const withHelp = (positions) => transcript(() => rows.flatMap((row) => (row === TIED.slug
    ? walkRows(row, 1, helped, 'complete', { positions }) : rowsOf(row))));
  const ROW_KINDS = ['', '-page', '-page-end', '-start', '-positions', '-end', '-unresolved'];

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
      // The press rows: every browser's, and in a browser's section.
      ['no press rows in WebKit', [PASSED, ...section('chromium', right()), ...section('webkit', right(), [])].join('\n'), false],
      ['one press row of two', [PASSED, ...section('chromium', right(), pressRows.slice(1)), ...section('webkit', right())].join('\n'), false],
      ['a press recorded right that moved nothing', transcript(right).replace('then 57.5 to 345.5', 'then 0 to 288'), false],
      ['press rows before any section', [...pressRows, transcript(right)].join('\n'), false],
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
      ['an end witness whose move forward read another stop', replaced('-end',
        endRow(R, 1, { back: witnessOf(w).back, forward: { phrase: 'Extra', position: witnessOf(w).forward.position } })), false],
      // The page row.
      ['another example\'s page', replaced('-page', pageRow(R, 1, EXPECTED_PAGES[rows.at(-1)])), false],
      ['a page with a node more', replaced('-page', pageRow(R, 1, `${EXPECTED_PAGES[R]}\n- button "Undo"`)), false],
      ['a page that was not read, on a walk that was made', replaced('-page', pageRow(R, 1, null)), false],
      ['a page with a node more after the walk', replaced('-page-end', pageRow(R, 1, `${EXPECTED_PAGES[R]}\n- button "Undo"`, 'page-end')), false],
      ['a page that was not read after the walk', replaced('-page-end', pageRow(R, 1, null, 'page-end')), false],
      ['a first walk after which the page was not read, then complete', thenRight(walkRows(R, 1, w, 'incomplete')
        .map((r) => (r.includes('-page-end`') ? pageRow(R, 1, null, 'page-end') : r))), true],
      ['a first walk on another page, then complete', thenRight(walkRows(R, 1, ['', ...w.slice(1)], 'incomplete')
        .map((r) => (r.includes('-page`') ? pageRow(R, 1, `${EXPECTED_PAGES[R]}\n- group`) : r))), false],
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
      // The stop before the last read as an empty phrase, and by the end
      // row's move back in its place.
      ['an empty stop before the last, read by the move back in its place, then complete', thenRight(lostBeforeLast()), true],
      ['the same as the last walk', transcript(() => [...lostBeforeLast(), ...rows.slice(1).flatMap((x) => rowsOf(x))]), false],
      ['the same as the last walk, recorded complete',
        transcript(() => [...lostBeforeLast({}, 'complete'), ...rows.slice(1).flatMap((x) => rowsOf(x))]), false],
      ['the same recorded wrong, then complete', thenRight(lostBeforeLast({}, 'wrong')), false],
      ['the same with the move back at another place, then complete', thenRight(lostBeforeLast({ position: pos(w.length - 3) })), false],
      ['the same with the move back empty, then complete', thenRight(lostBeforeLast({ phrase: '' })), true],
      ['the same with the move back empty at another place, then complete', thenRight(lostBeforeLast({ phrase: '', position: pos(w.length - 3) })), false],
      ['the same with the move back empty as the last walk', transcript(() => [...lostBeforeLast({ phrase: '' }, 'complete'), ...rows.slice(1).flatMap((x) => rowsOf(x))]), false],
      ['the same with other words read by the move back, then complete', thenRight(lostBeforeLast({ phrase: 'Wrong' })), false],
      ['the same with the last stop\'s words read by the move back, then complete', thenRight(lostBeforeLast({ phrase: w.at(-1) })), false],
      ['the same with no positions row, then complete',
        thenRight(lostBeforeLast().filter((x) => !x.includes('-positions`'))), false],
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
    // One test per browser and example: 2 by 9.
    expect(RECORDED_TESTS).toBe(BROWSERS.length * rows.length);
    expect(resultProblems(PASSED)).toEqual([]);
  });

  // The principal's decision of 2026-12-03 (END_OF_GROUP, groupEnd), from
  // the rows: one final "end of group" after the whole list, on a marked
  // example (all nine are; the tree spec measures it), with its end row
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
    const stops = ['heading level 2 Example', a, b];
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
    // Help of another role there is a lost capture: not the page's words, and
    // never a pass.
    const other = await walk({ phrase: WITNESS.wrongHelp, position: at(1) });
    expect(other.problem).toBeNull();
    expect(judgeCollectedWalk(other, WITNESS.pair, []).verdict).toBe('incomplete');
    for (const back of [{ phrase: WITNESS.help, position: at(7) }, { phrase: WITNESS.wrongHelp, position: at(7) }]) {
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
      transcriptRow(wr, 1, ws, 'complete', 'x'), ...pagesOf(wr, 1), startRow(wr, 1, BACK),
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

  test('the committed recording (docs/evidence/V06/voiceover-web.md) is right, every browser and row once', () => {
    // Never skipped: a missing file fails here.
    const text = readFileSync(new URL('../docs/evidence/V06/voiceover-web.md', import.meta.url), 'utf8');
    expect(judgeTranscript(text)).toEqual([]);
  });
});

// The first recording (2026-12-04, kept as
// docs/evidence/probes/v06/voiceover-web-2026-12-04-fail.md.txt) failed
// three walks in both browsers on speech the judge had predicted wrongly:
// the bar's tabs with their place, the rail's selected button with
// "current item", and the table read cell by cell. The judge now expects what
// was measured, exactly; these tests hold it to that, and show that no
// change admits a neighbouring state. The table had no buttons under it
// when that recording was made (they came on 2026-12-24), so its two walks,
// and only they, judge wrong here, for that.
test.describe('the judge expects the speech the first recording measured, and nothing next to it', () => {
  const FAILED = new URL('../docs/evidence/probes/v06/voiceover-web-2026-12-04-fail.md.txt', import.meta.url);
  // The failed recording replayed: its rows as recorded, with the result
  // line and each walk's recorded verdict made "complete", so that
  // judgeTranscript judges every walk again from its rows alone (stops,
  // positions, end witness) with the fixed judge. `edit` changes the
  // recorded rows first, for the controls. A recording before 2026-12-25 has
  // no page rows: each walk is given its example's.
  const replay = (edit = (t) => t) => edit(readFileSync(FAILED, 'utf8'))
    .replace(/^Result: FAIL \(.*\)$/m, `Result: PASS (${RECORDED_TESTS} passed (6.2m))`)
    .replace(/^(\| `[a-z-]+-walk-\d+` \| .*) \(wrong: .*\) \|$/gm, '$1 (complete: replayed) |')
    .replace(/^\| `([a-z-]+)-walk-(\d+)` \|.*$/gm, (row, slug, n) => `${row}\n${['page', 'page-end'].map((which) => pageRow(slug, n, EXPECTED_PAGES[slug], which)).join('\n')}`);
  // Every occurrence of `from` in the recording replaced by `to`; the count
  // of occurrences is checked, so that a control that changes nothing
  // cannot pass.
  const swap = (from, to, count) => (t) => {
    expect(t.split(from).length - 1, `"${from}" in the recording`).toBe(count);
    return t.split(from).join(to);
  };
  const TABLE_ROW = /^\w+ good-scrolling-table: /;
  // The problems of the replay, but for those of the table's walks.
  const problemsOf = (edit) => judgeTranscript(replay(edit)).filter((p) => !TABLE_ROW.test(p));

  test('the failed recording, judged again by the fixed judge: every walk complete, in both browsers, but the table\'s, which has no buttons', () => {
    const text = readFileSync(FAILED, 'utf8');
    expect(text, 'the recording as it was: failed').toMatch(/^Result: FAIL \(6 failed; 12 passed/m);
    expect(text.match(/\(wrong: /g), 'three walks wrong in each browser').toHaveLength(6);
    expect(problemsOf()).toEqual([]);
    const table = judgeTranscript(replay()).filter((p) => TABLE_ROW.test(p));
    for (const browser of BROWSERS) {
      expect(table.filter((p) => p.startsWith(`${browser} `)), browser)
        .toContain(`${browser} good-scrolling-table: the last walk, 1, was recorded complete and judges wrong`);
    }
    // Its stops, up to the table's end, are the expected ones: what the
    // walks lack is the buttons.
    const walks = [...text.matchAll(/^\| `good-scrolling-table-walk-1` \| (.*) \(wrong: /gm)].map((m) => stopsOf(m[1]));
    expect(walks).toHaveLength(2);
    const screen = [...screenStops('good-scrolling-table'), EXAMPLE_HEADING];
    for (const stops of walks) {
      expect([...stops, 'Scroll left button', 'Scroll right button']).toEqual([...screen, ...EXPECTED_STOPS['good-scrolling-table']]);
    }
  });

  test('the replay fails on each neighbouring state, for that state', () => {
    // `why`: the problem the case must raise. A changed stop must make its
    // walk judge wrong with its end witness still holding.
    const STOP = /: the last walk, 1, was recorded complete and judges wrong$/;
    const END = /: walk 1's end witness read back /;
    const cases = [
      ['the bar\'s Home not selected', swap('/ Home selected tab, 1 of 3 /', '/ Home tab, 1 of 3 /', 2), STOP],
      ['the bar\'s Home without its place', swap('/ Home selected tab, 1 of 3 /', '/ Home selected tab /', 2), STOP],
      // Search is the stop before the last: its end row's move back changed with it.
      ['the bar\'s Search selected', swap('Search tab, 2 of 3', 'Search selected tab, 2 of 3', 4), STOP],
      ['the bar\'s Search at another place', swap('Search tab, 2 of 3', 'Search tab, 3 of 3', 4), STOP],
      ['the rail\'s Home without "current item"', swap('/ Home Tab 1 of 3 current item button /', '/ Home Tab 1 of 3 button /', 2), STOP],
      ['the rail\'s Search with "current item"', swap('/ Search Tab 2 of 3 button /', '/ Search Tab 2 of 3 current item button /', 2), STOP],
    ];
    for (const [what, edit, why] of cases) {
      const problems = problemsOf(edit);
      expect(problems.some((p) => why.test(p)), `${what}: ${problems.join('; ') || 'no problems'}`).toBe(true);
      if (why === STOP) expect(problems.some((p) => END.test(p)), `${what}: the end witness still holds`).toBe(false);
    }
  });

  test('the table and its buttons, exactly, and no neighbouring state', () => {
    const slug = 'good-scrolling-table';
    const table = EXPECTED_STOPS[slug];
    const judge = (stops) => judgeWalk([...screenStops(slug), EXAMPLE_HEADING, ...stops], true, table, screenStops(slug)).verdict;
    const swapped = (from, to) => {
      expect(table.filter((x) => x === from), from).toHaveLength(1);
      return table.map((x) => (x === from ? to : x));
    };
    const cases = [
      ['as expected', table, 'complete'],
      ['a cell with another value', swapped('Price 0.75 column 3 of 4', 'Price 0.70 column 3 of 4'), 'wrong'],
      ['no buttons, as before 2026-12-24', table.slice(0, -2), 'wrong'],
      ['no Scroll right', table.slice(0, -1), 'wrong'],
      ['no Scroll left', table.filter((x) => x !== 'Scroll left button'), 'wrong'],
      ['the buttons the other way round', [...table.slice(0, -2), 'Scroll right button', 'Scroll left button'], 'wrong'],
      ['Scroll left with no role', swapped('Scroll left button', 'Scroll left'), 'wrong'],
      ['Scroll left with no name', swapped('Scroll left button', 'button'), 'wrong'],
      ['Scroll right dimmed', swapped('Scroll right button', 'Scroll right dimmed button'), 'wrong'],
      ['no "end of table"', table.filter((x) => x !== 'end of table'), 'wrong'],
    ];
    expect(cases.map(([what, stops]) => [what, judge(stops)])).toEqual(cases.map(([what, , want]) => [what, want]));
  });

  test('where two stops have the same words, the move back holds only at the stop\'s recorded position; V06 has only the table\'s two Total cells, and no walk ends so', () => {
    // Every example's whole walk, the screen's stops included: the only
    // words two stops share are the table's last cells.
    const shared = Object.entries(TRANSCRIPT_ROWS).flatMap(([slug, { screen, expected }]) => {
      const whole = [...screen, EXAMPLE_HEADING, ...expected];
      return [...new Set(whole.filter((w, i) => whole.indexOf(w) !== i))].map((w) => `${slug}: ${w}`);
    });
    expect(shared).toEqual(['good-scrolling-table: Total 1.50 column 4 of 4']);
    for (const [slug, { screen, expected }] of Object.entries(TRANSCRIPT_ROWS)) {
      expect(sharedWords([...screen, EXAMPLE_HEADING, ...expected]), slug).toBe(false);
    }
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
      ['words of one stop only, at a new position (S16\'s rule)', { phrase: 'Plums', position: at(9) }, once, positions, true],
    ];
    for (const [what, back, st, p, holds] of cases) expect(witnessBackHolds(back, st, p), what).toBe(holds);
  });

  test('the measured tabs and rail buttons, exactly, and no neighbouring state', () => {
    const judge = (slug, stops) => judgeWalk([...screenStops(slug), EXAMPLE_HEADING, ...stops], true,
      EXPECTED_STOPS[slug], screenStops(slug)).verdict;
    const bar = EXPECTED_STOPS['good-navigation-by-width'];
    const rail = EXPECTED_STOPS['bad-extended-rail'];
    expect(bar.slice(1)).toEqual(['Home selected tab, 1 of 3', 'Search tab, 2 of 3', 'Profile tab, 3 of 3']);
    expect(rail.slice(0, 3)).toEqual(['Home Tab 1 of 3 current item button', 'Search Tab 2 of 3 button', 'Profile Tab 3 of 3 button']);
    const at = (list, i, v) => list.map((x, j) => (j === i ? v : x));
    const cases = [
      ['the bar as measured', judge('good-navigation-by-width', bar), 'complete'],
      ['the bar, Home not selected', judge('good-navigation-by-width', at(bar, 1, 'Home tab, 1 of 3')), 'wrong'],
      ['the bar, Home with no place', judge('good-navigation-by-width', at(bar, 1, 'Home selected tab')), 'wrong'],
      ['the bar, Profile selected too', judge('good-navigation-by-width', at(bar, 3, 'Profile selected tab, 3 of 3')), 'wrong'],
      ['the rail as measured', judge('bad-extended-rail', rail), 'complete'],
      ['the rail, Home without "current item"', judge('bad-extended-rail', at(rail, 0, 'Home Tab 1 of 3 button')), 'wrong'],
      ['the rail, Profile "current item"', judge('bad-extended-rail', at(rail, 2, 'Profile Tab 3 of 3 current item button')), 'wrong'],
      ['the rail read as tabs', judge('bad-extended-rail', at(rail, 0, 'Home selected tab, 1 of 3')), 'wrong'],
    ];
    expect(cases.map(([what, v]) => [what, v])).toEqual(cases.map(([what, , want]) => [what, want]));
  });
});

// The recording of 2026-12-28, 13:58 (kept as
// docs/evidence/probes/v06/voiceover-web-2026-12-28-fail.md.txt) failed one
// walk of 18, good-navigation-by-width in Chromium: after "Profile tab, 3 of 3"
// one more move read "Profile tab, group, 3 of 3" at the same place, and the
// end witness read the tab before the last and the last again. That stop is now
// recorded and not judged (tabAgain in web_tests/vo/v06_vo_walks.js), there and
// so only. More cases, each collected as well, are in
// tool/test_voiceover_web_v06.py (TheLastTabSaidAgain).
test.describe('the last tab said again as "Profile tab, group, 3 of 3"', () => {
  const slug = 'good-navigation-by-width';
  const AGAIN = 'Profile tab, group, 3 of 3';
  const REASON = `the whole screen, every stop in its place; then the last tab said again as "${AGAIN}", recorded, not judged`;
  const PLACE = '230, 383, 326, 463';
  // The recording up to the tool's note on what was retried.
  const recorded = () => readFileSync(new URL('../docs/evidence/probes/v06/voiceover-web-2026-12-28-fail.md.txt', import.meta.url), 'utf8').split('\n## Retried\n')[0];
  // The recording with its result line and the wrong walk's verdict made the
  // judge's of today, and the walk's rows edited: `edits` has, for a kind of
  // row, what is replaced in it and by what, or null for no such row.
  const replay = (edits = {}) => {
    const [head, webkit] = recorded().replace(/^Result: FAIL \(1 failed; 17 passed/m, `Result: PASS (${RECORDED_TESTS} passed`).split('\n## webkit\n');
    const lines = head.split('\n').map((line) => {
      const kind = new RegExp(`^\\| \`${slug}-walk-1((?:-[a-z]+)*)\` \\|`).exec(line)?.[1];
      if (kind === undefined) return line;
      const row = kind === '' ? line.replace(/ \(wrong: .*\) \|$/, () => ` (complete: ${REASON}) |`) : line;
      if (!Object.hasOwn(edits, kind)) return row;
      if (edits[kind] === null) return null;
      const [from, to] = edits[kind];
      expect(row.split(from).length - 1, `"${from}" in the ${kind || 'walk'} row`).toBe(1);
      return row.replace(from, () => to);
    });
    return [...lines.filter((line) => line !== null), '## webkit', webkit].join('\n');
  };

  test('the recording judged again: every walk complete, in both browsers, and the reason says it', () => {
    expect(recorded()).toMatch(/^Result: FAIL \(1 failed; 17 passed/m);
    expect(judgeTranscript(recorded()).filter((p) => p.startsWith('chromium ') || p.startsWith('webkit ')), 'as it was written')
      .toEqual([`chromium ${slug}: the last walk, 1, was recorded wrong and judges complete`]);
    expect(judgeTranscript(replay())).toEqual([]);
  });

  test('its rows with one thing changed: wrong, or incomplete where a capture was lost', () => {
    const last = `/ ${AGAIN} (`;
    const at = `${PLACE} / ${PLACE} |`;
    const cases = [
      ['another place', { '-positions': [at, `${PLACE} / 230, 383, 326, 464 |`] }, 'wrong'],
      ['another tab\'s name and number', { '': [last, '/ Search tab, group, 2 of 3 ('] }, 'wrong'],
      ['"selected" put in', { '': [last, '/ Profile selected tab, group, 3 of 3 ('] }, 'wrong'],
      ['no plain wording before it', { '': [`/ Profile tab, 3 of 3 ${last}`, last], '-positions': [at, `${PLACE} |`] }, 'wrong'],
      ['in the middle', { '': [`/ Search tab, 2 of 3 / Profile tab, 3 of 3 ${last}`, '/ Search tab, 2 of 3 / Search tab, group, 2 of 3 / Profile tab, 3 of 3 ('],
        '-positions': [`/ ${at}`, `/ 134, 383, 230, 463 / ${PLACE} |`] }, 'wrong'],
      ['twice', { '': [last, `/ ${AGAIN} ${last}`], '-positions': [at, `${PLACE} / ${at}`] }, 'wrong'],
      ['"end of group" after it', { '': [last, `/ ${AGAIN} / end of group (`], '-positions': [at, `${PLACE} / ${PLACE} / 22, 139, 342, 779 |`],
        '-end': [/back .* \|$/.exec(replay().split('\n').find((l) => l.startsWith(`| \`${slug}-walk-1-end\``)))[0], `back "${AGAIN}" at ${PLACE} / forward "end of group" at 22, 139, 342, 779 |`] }, 'wrong'],
      ['the move back reads another stop', { '-end': ['back "Search tab, 2 of 3"', 'back "Home selected tab, 1 of 3"'] }, 'wrong'],
      ['the move back at another place', { '-end': ['at 134, 383, 230, 463', 'at 38, 383, 134, 463'] }, 'wrong'],
      ['the move forward at another place', { '-end': [`forward "Profile tab, 3 of 3" at ${PLACE}`, 'forward "Profile tab, 3 of 3" at 134, 383, 230, 463'] }, 'wrong'],
      ['no end row', { '-end': null }, 'wrong'],
      ['a lost read after it', { '-unresolved': ['none', `after stop 8: "" at ${PLACE}`] }, 'wrong'],
      ['a lost read before it', { '-unresolved': ['none', `after stop 7: "" at ${PLACE}`] }, 'incomplete'],
      ['nothing heard on the move back, in its place', { '-end': ['back "Search tab, 2 of 3"', 'back ""'] }, 'incomplete'],
      ['nothing heard on the move forward, in its place', { '-end': ['forward "Profile tab, 3 of 3"', 'forward ""'] }, 'incomplete'],
    ];
    for (const [what, edits, verdict] of cases) {
      expect(judgeTranscript(replay(edits)), what).toContain(`chromium ${slug}: the last walk, 1, was recorded complete and judges ${verdict}`);
    }
    // The move forward may read it in that wording too.
    expect(judgeTranscript(replay({ '-end': ['forward "Profile tab, 3 of 3"', `forward "${AGAIN}"`] }))).toEqual([]);
    // A reason that does not say it.
    expect(judgeTranscript(replay({ '': [REASON, 'the whole screen, every stop in its place'] })))
      .toEqual([`chromium ${slug}: walk 1's reason and its rows do not agree on whether the last tab was said again`]);
  });

  test('collected: a move on that says it while the cursor stays, on the bar; the same walk on any other list is wrong', async () => {
    const stops = [...screenStops(slug), EXAMPLE_HEADING, ...EXPECTED_STOPS[slug]];
    const places = stops.map((_, i) => `10, ${100 + 20 * i}, 300, ${118 + 20 * i}`);
    const last = stops.length - 1;
    let cursor = -1;
    let past = 0;
    let said = '';
    const walk = await collectWalk({
      next: async () => { if (cursor < last) { cursor += 1; said = stops[cursor]; } else { said = past === 0 ? AGAIN : ''; past += 1; } },
      previous: async () => { cursor -= 1; said = stops[cursor]; },
      capture: async () => ({ phrase: said, position: places[cursor] }),
      start: { phrase: 'Back button', position: '10, 60, 300, 78' },
    });
    expect(walk).toMatchObject({ stops: [...stops, AGAIN], positions: [...places, places[last]], reachedEnd: true, problem: null, unresolved: [], cut: null });
    expect(walk.witness).toEqual({ back: { phrase: stops[last - 1], position: places[last - 1] }, forward: { phrase: stops[last], position: places[last] } });
    const judge = (expected) => judgeCollectedWalk(walk, expected, screenStops(slug), judgeOptions(slug, 'chromium'));
    const bar = EXPECTED_STOPS[slug];
    expect(judge(bar)).toEqual({ verdict: 'complete', reason: REASON });
    for (const other of [bar.slice(0, -1), [...bar, 'Undo button'], [...bar.slice(0, -1), 'Profile selected tab, 3 of 3'], [...bar.slice(0, -1), 'Profile button'], [bar[3], ...bar.slice(0, 3)]]) {
      expect(judge(other).verdict, other.join(' / ')).toBe('wrong');
    }
  });
});

// The web VoiceOver fixture's keeping of the Mac's VoiceOver state
// (withVoiceOverState in web_tests/vo/v06_vo_state.js), on doubles: a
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

// What the web VoiceOver recording of 2026-12-25, 13:20, stood still on: a
// browser that no longer answers, which Playwright waits for to the test's
// own limit. The VoiceOver spec ends its own browser (v06_vo_session.js);
// here that code runs on a headless Chromium, and a WebKit where there is
// one, stopped by a signal.
test.describe('the VoiceOver walk\'s own browser', () => {
  /** The main process of each browser this test's process has started and not ended. */
  const started = () => {
    try {
      return execFileSync('/usr/bin/pgrep', ['-P', String(process.pid)], { encoding: 'utf8' }).trim().split('\n').map(Number);
    } catch {
      return [];
    }
  };
  const open = async (page) => {
    await page.goto('/#/t/V06/good-wrap', { waitUntil: 'load' });
    await expect(page.getByRole('heading', { name: 'Example', exact: true, level: 2 })).toBeVisible({ timeout: 20_000 });
  };

  /** Whether a process of the group that `pid` leads is left. */
  const inGroup = (pid) => {
    try {
      return execFileSync('/usr/bin/pgrep', ['-g', String(pid)], { encoding: 'utf8' }).trim().split('\n');
    } catch {
      return [];
    }
  };

  for (const name of ['chromium', 'webkit']) {
    test(`a ${name} that hangs is killed, and the next attempt gets a new one, and VoiceOver anew`, async ({ playwright, viewport }) => {
      test.skip(!existsSync(playwright[name].executablePath()), `no ${name} on this machine`);
      const calls = [];
      const stops = [];
      const others = new Set(started());
      const session = browserSession({
        browserType: playwright[name], closeMs: 1500, log: (line) => calls.push(line),
        bound: bounds({ onStop: (what) => { stops.push(what); session.stopped(); } }),
        voiceOver: { settle: async () => [], start: async () => { calls.push('start'); }, stop: async () => { calls.push('stop'); throw new Error('not running'); } },
      });
      const frozen = [];
      try {
        await session.launch();
        await session.ready(open);
        const first = session.page;
        // The config's and the test's options, as on Playwright's own page.
        expect(await first.evaluate(() => [window.innerWidth, window.innerHeight])).toEqual([viewport.width, viewport.height]);
        await session.ready(open);
        expect(session.page, 'nothing stopped: the same page, not loaded again').toBe(first);
        await session.ready(open, async (page) => { calls.push('reload'); await page.reload(); });
        // The first page starts VoiceOver, once.
        expect(calls).toEqual(['start', 'reload']);

        frozen.push(...started().filter((pid) => !others.has(pid)));
        expect(frozen).toHaveLength(1);
        process.kill(-frozen[0], 'SIGSTOP');
        const bound = bounds({ onStop: (what) => { stops.push(what); session.stopped(); } });
        await expect(bound('reading the page', () => first.evaluate(() => 1), 1000)()).rejects.toThrow('reading the page did not end in 1 s');
        const began = Date.now();
        await session.ready(open);
        expect(Date.now() - began).toBeLessThan(20_000);
        expect(calls.slice(2)).toEqual(['a new browser and a new VoiceOver', 'the browser did not close in 1.5 s: killed', 'stop', 'start']);
        expect(stops).toEqual(['reading the page did not end in 1 s', 'stopping VoiceOver failed']);
        expect(session.page).not.toBe(first);
        expect(await session.page.evaluate(() => 1)).toBe(1);
        expect(started()).not.toContain(frozen[0]);
        await expect.poll(() => inGroup(frozen[0]), 'the whole of it is gone').toEqual([]);
      } finally {
        await session.close();
        for (const pid of frozen.filter((p) => started().includes(p))) process.kill(-pid, 'SIGKILL');
      }
      expect(started().filter((pid) => !others.has(pid)), 'no browser is left').toEqual([]);
    });
  }

  // Codex on 03ac30d2: what was given up goes on. A browser that comes late
  // is not the session's, whether its process was there by then or not.
  for (const [when, late] of [
    ['before its process', async (type, options, gate) => { await gate; return type.launch(options); }],
    ['with its process there', async (type, options, gate) => { const made = await type.launch(options); await gate; return made; }],
    ['with no page yet', async (type, options, gate) => {
      const made = await type.launch(options);
      return { close: () => made.close(), newContext: async () => { await gate; return made.newContext(); } };
    }],
  ]) {
    test(`one given up ${when} is closed, and never the session's`, async ({ playwright }) => {
      const others = new Set(started());
      const log = [];
      let release;
      const gate = new Promise((resolve) => { release = resolve; });
      let launches = 0;
      let first;
      const session = browserSession({
        browserType: {
          launch: (options) => {
            launches += 1;
            if (launches > 1) return playwright.chromium.launch(options);
            first = late(playwright.chromium, options, gate);
            return first;
          },
        },
        launchMs: 3000, closeMs: 1500, log: (line) => log.push(line),
        bound: bounds({ onStop: () => session.stopped() }),
        voiceOver: { settle: async () => [], start: async () => {}, stop: async () => {} },
      });
      try {
        await expect(session.launch()).rejects.toThrow('starting the browser did not end in 3 s');
        expect(session.page).toBe(null);
        await expect.poll(() => started().filter((pid) => !others.has(pid)), 'its process is ended').toEqual([]);
        await session.ready(open);
        const page = session.page;
        release();
        await first;
        if (when !== 'with no page yet') await expect.poll(() => log).toContain('a browser came after it was given up: closed');
        await expect.poll(() => started().filter((pid) => !others.has(pid)).length, 'only the new one is left').toBe(1);
        expect(session.page).toBe(page);
        expect(await page.evaluate(() => 1)).toBe(1);
      } finally {
        release();
        await session.close();
      }
      await expect.poll(() => started().filter((pid) => !others.has(pid)), 'no browser is left').toEqual([]);
    });
  }

  test('one that does not start, or a page that does not open, stops the attempt in fixed words', async ({ playwright }) => {
    const stops = [];
    let fails = true;
    const session = browserSession({
      browserType: { launch: (options) => { if (fails) throw new Error('no browser'); return playwright.chromium.launch(options); } },
      bound: bounds({ onStop: (what) => { stops.push(what); session.stopped(); } }),
      voiceOver: { settle: async () => [], start: async () => {}, stop: async () => {} },
    });
    try {
      await expect(session.launch()).rejects.toThrow('starting the browser failed');
      await expect(session.ready(open)).rejects.toThrow('starting the browser failed');
      fails = false;
      await expect(session.ready(async () => { throw new Error('no page'); })).rejects.toThrow('opening the page failed');
      await session.ready(open);
      expect(stops).toEqual(['starting the browser failed', 'starting the browser failed', 'opening the page failed']);
    } finally {
      await session.close();
    }
  });
});

// Codex, round 2 on the hung recording: the VoiceOver spec's fixture had the
// config's time for its set-up, and a set-up that runs out of it is not
// cleaned up. What Playwright does with a fixture's time is shown by its own
// runner: the VoiceOver spec's fixture, as it is, in a Playwright of its own,
// with a made-up VoiceOver, no browser, and every time a sixtieth.
test('the VoiceOver spec leaves VoiceOver as found, through Playwright\'s own runner, whatever is late', async ({}, testInfo) => {
  test.setTimeout(90_000);
  const SCALE = 60;
  const from = fileURLToPath(new URL('./vo/', import.meta.url));
  const folder = testInfo.outputPath('web_tests', 'vo');
  mkdirSync(folder, { recursive: true });
  const shorter = (text) => text.replace(/\b(\d+)_000\b/g, (_, n) => String(Math.round((n * 1000) / SCALE)))
    .replace('ms = 15000, step = 250', `ms = ${15000 / SCALE}, step = 10`);
  for (const file of readdirSync(from).filter((f) => /^(?:v06_vo_\w+|speech_end|vo_logic)\.js$/.test(f))) {
    writeFileSync(`${folder}/${file}`, shorter(readFileSync(from + file, 'utf8')));
  }
  let spec = readFileSync(`${from}v06_reflow_adaptive_layout_vo.spec.js`, 'utf8');
  for (const [was, is] of [
    ["import { voiceOver as guidepupVoiceOver } from '@guidepup/guidepup';", "import { guidepupVoiceOver, userVoiceOver, browserType, voiceOverRunning, quitVoiceOver } from './made_up.js';"],
    ["import userVoiceOver from '@guidepup/guidepup/lib/macOS/VoiceOver/startUserVoiceOver.js';\n", ''],
    ["import { quitVoiceOver, voiceOverRunning, withVoiceOverState } from", "import { withVoiceOverState } from"],
    ["from './vo_helpers.js'", "from './made_up.js'"],
    ['browserType: playwright[browserName]', 'browserType'],
  ]) {
    expect(spec.split(was), was).toHaveLength(2);
    spec = spec.replace(was, is);
  }
  const tests = spec.indexOf('for (const slug of Object.keys(EXPECTED_STOPS)) {');
  expect(tests).toBeGreaterThan(0);
  // The body does what an attempt does that goes on: a new VoiceOver, a read, and again.
  writeFileSync(`${folder}/made_up.spec.js`, `${shorter(spec.slice(0, tests))}
import { CASES, lastPhrase as read } from './made_up.js';
for (const [title, { body }] of Object.entries(CASES)) {
  test(title, async ({ session: made }) => {
    test.setTimeout(body ? 700 : 10000);
    // The first page starts VoiceOver.
    await made.session.ready(async () => {});
    if (!body) return;
    for (;;) {
      made.session.stopped();
      await made.session.ready(async () => {}).catch(() => {});
      await made.session.asks('reading', read)().catch(() => {});
      await new Promise((resolve) => { setTimeout(resolve, 5); });
    }
  });
}
`);
  // Times in the seconds of a real run. VoiceOver itself is on early in a
  // start, and Guidepup has it once the start has ended.
  const cases = {
    'nothing late, found off': { found: false, start: 5 },
    'nothing late, found on': { found: true, start: 5 },
    'a start after its end and the limit of the config, found off': { found: false, start: 190 },
    'a start after its end and the limit of the config, found on': { found: true, start: 190 },
    'a start that never settles, found off': { found: false, start: null },
    'a start that never settles, found on': { found: true, start: null },
    'a body that runs into its limit, found off': { found: false, start: 5, body: true },
    'a body that runs into its limit, found on': { found: true, start: 5, body: true },
  };
  // Told to stop while VoiceOver starts, each in a run of its own. The start
  // takes a second here, so that a slow machine sees it before it has ended.
  const interrupted = {
    'a run told to stop in the start, found off': { found: false, start: 60 },
    'a run told to stop in the start, found on': { found: true, start: 60 },
  };
  writeFileSync(`${folder}/made_up.js`, `
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from '@playwright/test';
export const CASES = ${JSON.stringify({ ...cases, ...interrupted })};
const real = (s) => new Promise((resolve) => { if (s !== null) setTimeout(resolve, s * 1000 / ${SCALE}); });
let on; let of; let started = false; let starting = false;
const say = (what) => appendFileSync(fileURLToPath(new URL('./happened.log', import.meta.url)), test.info().title + ' | ' + what + '\\n');
const mine = () => {
  const { title } = test.info();
  if (of !== title) { of = title; on = CASES[title].found; }
  return CASES[title];
};
const turn = (to) => { on = to; say(to ? 'on' : 'off'); };
export const voiceOverRunning = () => { mine(); return on; };
export const quitVoiceOver = () => { say('quit'); turn(false); };
export const userVoiceOver = { startUserVoiceOver: async () => { say('restart'); turn(true); } };
export const guidepupVoiceOver = {
  start: async () => {
    const { start } = mine();
    if (started || starting) throw new Error('VoiceOver already running');
    starting = true; say('start');
    await real(1); turn(true);
    await real(start === null ? null : start - 1);
    starting = false; started = true; say('started');
  },
  stop: async () => {
    if (!started) throw new Error('VoiceOver not running');
    say('stop'); await real(2); started = false; turn(mine().found);
  },
};
export const browserType = { launch: async () => {
  await real(10);
  return { close: async () => {}, newContext: async () => ({ newPage: async () => ({ url: () => 'x', reload: async () => {} }) }) };
} };
export const READ_EVERY_MS = 50;
export const activateBrowser = async () => {}; export const cursorBounds = async () => '';
// A read that finds VoiceOver off starts it.
export const lastPhrase = async () => { await real(0.5); if (!on) turn(true); return ''; };
`);
  // The limit that the shared config gives a set-up. Its default output folder
  // is this package's, which it empties: this test's own.
  expect(readFileSync(`${from}playwright.config.js`, 'utf8')).toContain('timeout: 3 * 60 * 1000,');
  writeFileSync(`${folder}/playwright.config.js`, `export default { testDir: '.', outputDir: './results', testMatch: 'made_up.spec.js', reporter: 'line', workers: 1, timeout: ${180_000 / SCALE}, projects: [{ name: 'chromium' }] };\n`);
  const cli = fileURLToPath(new URL('./node_modules/@playwright/test/cli.js', import.meta.url));
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(?:TEST_|PLAYWRIGHT_|PW)/.test(name)));
  const { status, stdout, stderr } = spawnSync(process.execPath, [cli, 'test', '--grep-invert', 'told to stop'], { cwd: folder, env, encoding: 'utf8', timeout: 60_000 });
  const told = stdout + stderr;
  expect(existsSync(`${folder}/happened.log`), told).toBe(true);
  const happened = readFileSync(`${folder}/happened.log`, 'utf8').trim().split('\n').map((line) => line.split(' | '));
  const left = Object.fromEntries(Object.keys(cases).map((title) => [title, happened.filter(([t, what]) => t === title && /^(?:on|off)$/.test(what)).at(-1)?.[1]]));
  // As found, by the time that the runner has ended.
  expect.soft(left, told).toEqual(Object.fromEntries(Object.entries(cases).map(([title, { found }]) => [title, found ? 'on' : 'off'])));
  expect.soft(status, told).toBe(1);
  expect.soft(told).toMatch(/6 failed/);
  expect.soft(told).toMatch(/2 passed/);
  const of = (title) => told.split(/^ {2}\d+\) /m).find((part) => part.includes(title)) ?? '';
  for (const found of ['found off', 'found on']) {
    expect.soft(of(`a start after its end and the limit of the config, ${found}`)).toContain('starting VoiceOver did not end in 2.5 s');
    expect.soft(of(`a start that never settles, ${found}`)).toContain(`starting VoiceOver had not ended when VoiceOver was left ${found.slice(6)}, and may still change it`);
    expect.soft(of(`a body that runs into its limit, ${found}`)).toContain('Test timeout of 700ms exceeded.');
    // Guidepup's own stop came after its late start.
    const after = happened.filter(([t]) => t === `a start after its end and the limit of the config, ${found}`).map(([, what]) => what);
    expect.soft(after.filter((what) => /^st/.test(what))).toEqual(['start', 'started', 'stop']);
  }
  // The review of 5c3201a9: a signal in a fixture's set-up ends the run with
  // nothing cleaned up. VoiceOver is started after it, so it is put back.
  for (const [title, { found }] of Object.entries(interrupted)) {
    const heard = () => (readFileSync(`${folder}/happened.log`, 'utf8').split('\n').filter((line) => line.startsWith(`${title} | `)).map((line) => line.split(' | ')[1]));
    const run = spawn(process.execPath, [cli, 'test', '--grep', title], { cwd: folder, env, stdio: 'ignore' });
    const over = new Promise((resolve) => { run.on('exit', resolve); });
    try {
      // By itself poll() looks once a second in the end, and can miss the start.
      await expect.poll(heard, { timeout: 20_000, intervals: [20] }).toContain('on');
      expect(heard()).not.toContain('started');
      run.kill('SIGINT');
      await over;
    } finally {
      if (run.exitCode === null && run.signalCode === null) run.kill('SIGKILL');
    }
    expect.soft(heard().filter((what) => /^(?:on|off)$/.test(what)).at(-1), `${title}: ${heard().join(', ')}`).toBe(found ? 'on' : 'off');
    expect.soft(heard().filter((what) => /^st/.test(what)), title).toEqual(['start', 'started', 'stop']);
  }
});

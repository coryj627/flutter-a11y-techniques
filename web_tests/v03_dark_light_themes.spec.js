// L3 for V03 Dark and light themes on web: what each example gives
// Chromium's accessibility tree, and what it draws under the browser's light
// and dark colour scheme, opened in each and changed while it is open.
// Spec: docs/specs/V03-dark-light-themes.md, section 6. Runs against the
// release build in build/web.
//
// Light and dark are the browser's `prefers-color-scheme`, set with
// Playwright's emulateMedia as the browser would set it from the system;
// the app's MaterialApp follows it with `themeMode` at its default. Each
// test reads the scheme first, sets it, checks the page's media query
// matches and the page is drawn in the mode's colour, and puts the scheme
// back and checks it, pass or fail (openIn, restore). A change while the
// example is open is made once, and the page's colour changing to the
// mode's is waited for (the witness that the app was told, other than the
// pixels measured); then two screenshots 250 ms apart must agree in every
// pixel, as the theme's change is animated.
//
// Every contrast is read from Chromium's screenshots at a device scale
// factor of 3 with V01's text measure (textContrast, copied from
// web_tests/v01_colour_contrast.spec.js on the V01 branch, with the
// threshold `over` that the widget tests have), and a picture measure of
// the same kind (pictureContrast). A text with an element of its own is
// measured on that element's rectangle, as V01 measures its body text; the
// Cupertino tile's title, merged into the tile's element, on the box of
// what is drawn in the tile (inkBox, V01's). The measures' skips are listed
// in the spec, section 6.
import { test, expect } from '@playwright/test';
import zlib from 'node:zlib';
import { readFileSync } from 'node:fs';
import { byId, technique } from './support/techniques.js';
import {
  BROWSERS, END_OF_GROUP, EXAMPLE_HEADING, EXAMPLE_SCREENS, EXPECTED_STOPS, GROUP_END_EXAMPLES, RECORDED_TESTS, TRANSCRIPT_ROWS,
  collectWalk, endRow, groupEnd, helpRole, judgeCollectedWalk, judgeExampleWalk, judgeOptions, judgeTranscript, judgeWalk,
  positionsRow, resultProblems, runWalks, screenStops,
  spokenRole, startRow, stopsOf, stopsText, transcriptRow, unresolvedRow, witnessBackHolds,
} from './vo/v03_vo_walks.js';
import { voiceOverRunning, withVoiceOverState } from './vo/v03_vo_state.js';
import {
  PAGE as APPEARANCE_PAGE, inLightMode, readPage as appearancePage, readScheme as appearanceScheme,
} from './vo/v03_vo_appearance.js';

const exampleHeading = (page) => page.getByRole('heading', { name: 'Example', exact: true, level: 2 });
const { open } = technique('V03', { ready: exampleHeading, settle: 800 });

const DPR = 3;
test.use({ viewport: { width: 400, height: 800 }, deviceScaleFactor: DPR });

/** The app's page colour, `surface`, in each mode (the V01 and V03 probes). */
const PAGE = { light: 0xfbf8ff, dark: 0x121318 };

/** 1.4.3's threshold for text that is not large: no text here is large. */
const TEXT = { min: 4.5, sc: '1.4.3, 4.5:1' };
/** 1.4.11's threshold for a graphic needed to understand the content. */
const NON_TEXT = { min: 3, sc: '1.4.11, 3:1' };

/** The part of the page every screenshot takes, in logical pixels. */
const CLIP = { x: 0, y: 0, width: 400, height: 440 };

const part = (page, slug, name) => byId(page, `v03-${slug}-${name}`);

// --- Pixels (V01's) -----------------------------------------------------

/** Decodes a PNG of 8-bit RGB or RGBA, not interlaced, as Chromium writes (V14's). */
function decodePng(buffer) {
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
      if (body[8] !== 8 || body[12] !== 0) throw new Error('unsupported PNG');
      channels = { 2: 3, 6: 4 }[body[9]];
    } else if (type === 'IDAT') idat.push(body);
    else if (type === 'IEND') break;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const out = new Uint32Array(width * height);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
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
  return screenshot(width, height, out);
}

/**
 * A screenshot of `width` by `height` pixels (0xRRGGBB, row by row). Its
 * `at(x, y)` throws for a coordinate that is not a whole number inside it:
 * the pixels are one flat array, so an x past the right edge would
 * otherwise read the next row's pixels, and one past the end `undefined`.
 */
function screenshot(width, height, pixels) {
  const at = (x, y) => {
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= width || y >= height) {
      throw new Error(`the pixel (${x}, ${y}) is outside the ${width} by ${height} screenshot`);
    }
    return pixels[y * width + x];
  };
  return { width, height, pixels, at };
}

/**
 * Throws unless the rectangle from (l, t) to (r, b), both corners
 * included, is whole numbers, not empty, and wholly inside `s`: checked
 * before a measure reads any of it, so that no part of a box is read from
 * outside the screenshot or taken from another row.
 */
function requireInside(s, l, t, r, b, what) {
  const whole = [l, t, r, b].every(Number.isInteger);
  if (!whole || l > r || t > b || l < 0 || t < 0 || r >= s.width || b >= s.height) {
    throw new Error(`${what}, (${l}, ${t}) to (${r}, ${b}), is not inside the ${s.width} by ${s.height} screenshot`);
  }
}

/** A screenshot of CLIP, decoded; one logical pixel is DPR of its pixels. */
const shot = async (page) => decodePng(await page.screenshot({ clip: CLIP }));

const diff = (a, b) => Math.max(
  Math.abs(((a >> 16) & 255) - ((b >> 16) & 255)),
  Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)),
  Math.abs((a & 255) - (b & 255)),
);
const lin = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const luminance = (c) => 0.2126 * lin((c >> 16) & 255) + 0.7152 * lin((c >> 8) & 255) + 0.0722 * lin(c & 255);
/** WCAG's contrast ratio between two colours. */
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const hex = (c) => `#${c.toString(16).padStart(6, '0').toUpperCase()}`;

/** The page's colour: the bottom right of the screenshot, where nothing is drawn. */
const pageColour = (s) => s.at(s.width - 3, s.height - 3);

/** A logical rectangle ({ left, top, right, bottom }) in the screenshot's pixels. */
const px = (r) => ({ left: r.left * DPR, top: r.top * DPR, right: r.right * DPR, bottom: r.bottom * DPR });

/** The logical rectangle of `locator`'s element. */
async function rectOf(locator) {
  const b = await locator.boundingBox();
  expect(b, 'the element is on the page').not.toBeNull();
  return { left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height, width: b.width, height: b.height, cx: b.x + b.width / 2, cy: b.y + b.height / 2 };
}

/**
 * V01's text measure (_textContrast in the widget tests): `box` is the
 * text's rectangle in the screenshot's pixels. For each column the colours
 * round the text are the pixels 6 above the box and 6 below it; a pixel of
 * the box that differs from both by more than `over` (12) in some channel
 * is a text pixel; the text's colour is the commonest colour of the solid
 * parts of the text (solidColour, below: the web's departure from V01's
 * commonest text pixel, for CI's Linux renderer); and the contrast is the
 * lowest, over every column with a pixel of exactly that colour, of the
 * text's colour against either colour round it there. More than 20 text
 * pixels, and more than 10 solid ones, are required. A text within 12 of what is round it is
 * not seen at 12: bad-half-theme's white title on its light section is
 * measured with `over` at 2 (the spec, section 6).
 */
function textContrast(s, box, { over = 12 } = {}) {
  const l = Math.floor(box.left), r = Math.ceil(box.right) - 1;
  const t = Math.floor(box.top), b = Math.ceil(box.bottom) - 1;
  const above = t - 6, below = b + 6;
  // The whole box and the rows round it, every column, before any read.
  requireInside(s, l, above, r, below, `the text box ${JSON.stringify(box)} with the rows 6 above and below it`);
  let textPixels = 0;
  for (let x = l; x <= r; x++) {
    const up = s.at(x, above), down = s.at(x, below);
    for (let y = t; y <= b; y++) {
      const c = s.at(x, y);
      if (diff(c, up) > over && diff(c, down) > over) textPixels++;
    }
  }
  expect(textPixels, `no text found in ${JSON.stringify(box)}`).toBeGreaterThan(20);
  // On the web the text's colour is taken from solid parts of the letters
  // only (solidColour): CI's web job runs on Linux, whose font rendering
  // differs from the Mac's, and only a solid area's colour is the text's
  // own on both.
  const { colour, most, solid } = solidColour(s, l, t, r, b, (x, y) => {
    const c = s.at(x, y);
    return diff(c, s.at(x, above)) > over && diff(c, s.at(x, below)) > over;
  });
  expect(solid, `no solid part of the text in ${JSON.stringify(box)}`).toBeGreaterThan(10);
  let lowest = Infinity, under = 0;
  for (let x = l; x <= r; x++) {
    let has = false;
    for (let y = t; y <= b && !has; y++) has = s.at(x, y) === colour;
    if (!has) continue;
    for (const c of [s.at(x, above), s.at(x, below)]) {
      const q = ratio(colour, c);
      if (q < lowest) { lowest = q; under = c; }
    }
  }
  return {
    colour, lowest, under, textPixels, core: most,
    text: `text ${hex(colour)}, lowest ${lowest.toFixed(2)}:1 over ${hex(under)} (${most} solid of ${textPixels} pixels the text colour)`,
  };
}

/**
 * The colour of the solid parts of what `isInk(x, y)` marks in the
 * rectangle from (l, t) to (r, b), inclusive: the commonest colour among
 * the pixels that are the top left of a 2 by 2 block of one colour, all
 * four marked. Anti-aliased edges, whose shades depend on the font
 * renderer, are not solid; a letter's stroke at a scale factor of 3 is.
 * Of two as common, the first met. Returns the colour, how many solid
 * pixels have it, and how many solid pixels there are.
 */
function solidColour(s, l, t, r, b, isInk) {
  requireInside(s, l, t, r, b, 'the rectangle whose solid colour is taken');
  const counts = new Map();
  let solid = 0;
  for (let x = l; x < r; x++) {
    for (let y = t; y < b; y++) {
      const c = s.at(x, y);
      if (!isInk(x, y) || !isInk(x + 1, y) || !isInk(x, y + 1) || !isInk(x + 1, y + 1)) continue;
      if (s.at(x + 1, y) !== c || s.at(x, y + 1) !== c || s.at(x + 1, y + 1) !== c) continue;
      solid++;
      counts.set(c, (counts.get(c) ?? 0) + 1);
    }
  }
  let colour = 0, most = -1;
  for (const [c, n] of counts) if (n > most) { colour = c; most = n; }
  return { colour, most, solid };
}

/**
 * The picture measure (_picture in the widget tests): the picture's pixels
 * are those of its rectangle `box` (pixels) that differ by more than 12 in
 * some channel from the colour round it, the pixel 6 to its left at its
 * vertical middle; its colour is the commonest of their solid parts
 * (solidColour); its contrast is against the colour round it. More than 20
 * picture pixels, and more than 10 solid ones, are required.
 */
function pictureContrast(s, box) {
  // The pixel taken as the colour round the picture, and the whole picture
  // box, must be inside the screenshot before anything is read. The pixel
  // is not moved to the nearest edge, which could be the picture itself.
  const l = Math.floor(box.left), t = Math.floor(box.top), r = Math.ceil(box.right) - 1, b = Math.ceil(box.bottom) - 1;
  const rx = l - 6, ry = Math.round((box.top + box.bottom) / 2);
  requireInside(s, rx, ry, rx, ry, 'the pixel round the picture');
  requireInside(s, l, t, r, b, `the picture box ${JSON.stringify(box)}`);
  const round = s.at(rx, ry);
  let n = 0;
  for (let y = t; y <= b; y++) {
    for (let x = l; x <= r; x++) {
      if (diff(s.at(x, y), round) > 12) n++;
    }
  }
  expect(n, `no picture found in ${JSON.stringify(box)}`).toBeGreaterThan(20);
  // Its colour from its solid parts only (solidColour), as for a text.
  const { colour, most, solid } = solidColour(s, l, t, r, b, (x, y) => diff(s.at(x, y), round) > 12);
  expect(solid, `no solid part of the picture in ${JSON.stringify(box)}`).toBeGreaterThan(10);
  const q = ratio(colour, round);
  return { colour, lowest: q, under: round, text: `picture ${hex(colour)}, ${q.toFixed(2)}:1 over ${hex(round)} (${most} solid of ${n} pixels the picture colour)` };
}

/** The commonest colour of `region` (pixels, right and bottom excluded). */
function commonest(s, l, t, r, b) {
  requireInside(s, l, t, r - 1, b - 1, 'the region whose commonest colour is taken');
  const counts = new Map();
  for (let y = t; y < b; y++) for (let x = l; x < r; x++) counts.set(s.at(x, y), (counts.get(s.at(x, y)) ?? 0) + 1);
  let colour = 0, most = -1;
  for (const [c, n] of counts) if (n > most || (n === most && c < colour)) { colour = c; most = n; }
  return colour;
}

/**
 * V01's inkBox: the rectangle of what is drawn in `region` (pixels), the
 * pixels that differ from the region's commonest colour by more than `over`
 * (12) in some channel, joined into shapes (8-connected); shapes that touch
 * the region's edge, and lines (2 logical pixels or less across and 10 or
 * more long, or 3 or less wide and 14 or more tall) are left out. Null if
 * nothing is left. `over` is 2 for bad-half-theme's white title on its light
 * section, as for its text measure.
 */
function inkBox(s, region, { over = 12 } = {}) {
  // The region whole, not cut to the screenshot: a region past its edge is
  // refused before anything is read (requireInside).
  const l = Math.round(region.left), t = Math.round(region.top);
  const r = Math.round(region.right), b = Math.round(region.bottom);
  requireInside(s, l, t, r - 1, b - 1, `the region ${JSON.stringify(region)} searched for ink`);
  const w = r - l, h = b - t;
  const background = commonest(s, l, t, r, b);
  const ink = new Uint8Array(w * h);
  for (let y = t; y < b; y++) for (let x = l; x < r; x++) ink[(y - t) * w + (x - l)] = diff(s.at(x, y), background) > over ? 1 : 0;
  const seen = new Uint8Array(w * h);
  let box = null;
  for (let i0 = 0; i0 < w * h; i0++) {
    if (!ink[i0] || seen[i0]) continue;
    seen[i0] = 1;
    const stack = [i0];
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    while (stack.length) {
      const i = stack.pop();
      const x = i % w, y = (i - x) / w;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const j = ny * w + nx;
          if (ink[j] && !seen[j]) { seen[j] = 1; stack.push(j); }
        }
      }
    }
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
    const touches = x0 === 0 || y0 === 0 || x1 === w - 1 || y1 === h - 1;
    const line = (ch <= 2 * DPR && cw >= 10 * DPR) || (cw <= 3 * DPR && ch >= 14 * DPR);
    if (touches || line) continue;
    box = box
      ? { left: Math.min(box.left, l + x0), top: Math.min(box.top, t + y0), right: Math.max(box.right, l + x1 + 1), bottom: Math.max(box.bottom, t + y1 + 1) }
      : { left: l + x0, top: t + y0, right: l + x1 + 1, bottom: t + y1 + 1 };
  }
  return box && { ...box, background };
}

/** The text measure on what is drawn in `region` (logical), found by inkBox. */
function textIn(s, region, options = {}) {
  const box = inkBox(s, px(region), options);
  expect(box, `nothing drawn in ${JSON.stringify(region)}`).not.toBeNull();
  return textContrast(s, box, options);
}

/** A tile's inside, its edges left out, in logical pixels. */
const inside = (r) => ({ left: r.left + 2, top: r.top + 2, right: r.right - 2, bottom: r.bottom - 2 });

/**
 * A section's own colour: the pixel 4 logical pixels above its text and 2
 * to the right of its left edge, inside the section's 12 of padding.
 */
const sectionColour = (s, text) => s.at(Math.round((text.left + 2) * DPR), Math.round((text.top - 4) * DPR));

// --- The browser's colour scheme ----------------------------------------

/** Moves the mouse to the bottom right of the page, over nothing. */
const park = (page) => page.mouse.move(398, 798);

/** The colour scheme the page's media query matches now: "light" or "dark". */
const schemeOf = (page) => page.evaluate(() => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

/** page -> the colour scheme it had before openIn set one, and whether the example opened. */
const before = new WeakMap();

/**
 * Waits until the page is drawn in `mode`'s colour and two screenshots
 * 250 ms apart agree in every pixel; returns the second.
 */
async function steadyIn(page, mode) {
  await expect.poll(async () => hex(pageColour(await shot(page))), { message: `the page is drawn ${mode}`, timeout: 10000 }).toBe(hex(PAGE[mode]));
  let last = await shot(page);
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(250);
    const next = await shot(page);
    let same = next.width === last.width && next.height === last.height;
    for (let k = 0; same && k < next.pixels.length; k++) same = next.pixels[k] === last.pixels[k];
    last = next;
    if (same) return last;
  }
  throw new Error('the page did not settle');
}

/**
 * Reads the browser's colour scheme, sets it to `mode`, opens `slug`, and
 * checks that the media query matches and that the page is drawn in the
 * mode's colour. Returns a steady screenshot.
 */
async function openIn(page, slug, mode) {
  before.set(page, { scheme: await schemeOf(page), opened: false });
  await page.emulateMedia({ colorScheme: mode });
  await open(page, slug);
  before.get(page).opened = true;
  await park(page);
  expect(await page.evaluate((m) => matchMedia(`(prefers-color-scheme: ${m})`).matches, mode), `the media query matches ${mode}`).toBe(true);
  return steadyIn(page, mode);
}

/**
 * Changes the colour scheme while the example is open, once, checks the
 * media query matches it, and waits for the page to be drawn in it and to
 * settle. Returns the steady screenshot.
 */
async function change(page, mode) {
  await page.emulateMedia({ colorScheme: mode });
  expect(await schemeOf(page), `the media query matches ${mode}`).toBe(mode);
  return steadyIn(page, mode);
}

/**
 * Sets the colour scheme back to the one openIn read, and checks it took:
 * the media query, and, once the example had opened, the page's colour.
 * Run after every test, pass or fail.
 */
async function restore(page) {
  const was = before.get(page);
  if (!was) return;
  before.delete(page);
  await page.emulateMedia({ colorScheme: was.scheme });
  expect(await schemeOf(page), `the media query matches ${was.scheme} again`).toBe(was.scheme);
  if (was.opened) {
    await expect.poll(async () => hex(pageColour(await shot(page))), { message: `the page is drawn ${was.scheme} again` }).toBe(hex(PAGE[was.scheme]));
  }
}

/**
 * The ways each pixel test puts its example in its mode: opened light,
 * opened dark, opened light and turned dark while it runs, and turned back
 * to light. Each gives the mode measured and a steady screenshot.
 */
const WHENS = {
  light: async (page, slug) => ({ mode: 'light', s: await openIn(page, slug, 'light') }),
  dark: async (page, slug) => ({ mode: 'dark', s: await openIn(page, slug, 'dark') }),
  'turned dark': async (page, slug) => {
    await openIn(page, slug, 'light');
    return { mode: 'dark', s: await change(page, 'dark') };
  },
  'turned back to light': async (page, slug) => {
    await openIn(page, slug, 'light');
    await change(page, 'dark');
    return { mode: 'light', s: await change(page, 'light') };
  },
};

/** Logs one measure, as the widget tests print theirs. */
const report = (slug, what, when, m) => console.log(`V03 web ${slug} ${what} ${when}: ${m.text}`);

/** Expects a text's measure to meet 1.4.3's 4.5:1. */
const expectText = (m, what) => expect(m.lowest, `${TEXT.sc}: "${what}": ${m.text}`).toBeGreaterThanOrEqual(TEXT.min);

/** Expects a text's measure to be under 1.4.3's 4.5:1, and drawn. */
const expectTextFails = (m, what) => {
  expect(m.lowest, `${TEXT.sc}: "${what}" under it: ${m.text}`).toBeLessThan(TEXT.min);
  expect(m.lowest, `"${what}" is drawn: ${m.text}`).toBeGreaterThan(1);
};

/** Measures the text element `name` of `slug`, on its own rectangle. */
async function textOf(page, s, slug, name) {
  return textContrast(s, px(await rectOf(part(page, slug, name))));
}

// --- The accessibility tree ---------------------------------------------

/** What Chromium's accessibility tree has for `locator`'s element: role and name (V01's axOf). */
async function axOf(page, locator) {
  const cdp = await page.context().newCDPSession(page);
  await locator.evaluate((e) => e.setAttribute('data-v03-ax', ''));
  try {
    const { result } = await cdp.send('Runtime.evaluate', { expression: 'document.querySelector("[data-v03-ax]")' });
    const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { objectId: result.objectId, fetchRelatives: false });
    const n = nodes[0];
    return { role: n.role?.value, name: n.name?.value };
  } finally {
    await locator.evaluate((e) => e.removeAttribute('data-v03-ax'));
    await cdp.detach();
  }
}

// What each example gives assistive technology after its "Example" heading:
// each part one element, a text with its words, the picture an image with
// its name. The same in light and in dark, for the good and the bad alike:
// a colour is not in the tree. A text's element is a plain element in
// Chromium's tree (role generic), whose text is its content; the picture's
// is an image named by its label.
const PARTS = {
  'good-material': [['status', 'Your files are backed up.'], ['time', 'Last backup: today']],
  'bad-hard-coded': [['status', 'Your files are backed up.'], ['time', 'Last backup: today']],
  'good-cupertino': [['tile', 'Wi-Fi'], ['line', 'Connected to Home.']],
  'bad-unresolved': [['tile', 'Wi-Fi'], ['line', 'Connected to Home.']],
  'good-tinted-image': [['picture', 'Uploaded'], ['file', 'report.pdf']],
  'bad-image': [['picture', 'Uploaded'], ['file', 'report.pdf']],
  'good-section-theme': [['text', 'Teal section'], ['tile', 'Wi-Fi']],
  'bad-forced-light': [['text', 'Teal section']],
  'bad-half-theme': [['text', 'Teal section'], ['tile', 'Wi-Fi']],
};

test.describe('what each example gives the accessibility tree, light and dark', () => {
  test.afterEach(async ({ page }) => restore(page));
  for (const [slug, parts] of Object.entries(PARTS)) {
    for (const mode of ['light', 'dark']) {
      test(`${slug}: each part one element, a text with its words and the picture an image with its name (${mode})`, async ({ page }) => {
        await openIn(page, slug, mode);
        const ids = await page.locator(`[flt-semantics-identifier^="v03-${slug}-"]`).evaluateAll(
          (els) => els.map((e) => e.getAttribute('flt-semantics-identifier')));
        expect(ids, 'the parts, in order, and nothing else').toEqual(parts.map(([name]) => `v03-${slug}-${name}`));
        for (const [name, label] of parts) {
          const el = part(page, slug, name);
          const ax = await axOf(page, el);
          if (name === 'picture') {
            await expect(el).toHaveRole('img');
            await expect(el).toHaveAccessibleName(label);
            expect(ax, `${slug} ${name}`).toEqual({ role: 'image', name: label });
          } else {
            await expect(el).toHaveText(label, { useInnerText: true });
            expect(ax, `${slug} ${name}`).toEqual({ role: 'generic', name: '' });
          }
        }
        // Counted: an image only where the example has its picture, and no
        // button but Back.
        await expect(page.getByRole('img')).toHaveCount(parts.some(([n]) => n === 'picture') ? 1 : 0);
        await expect(page.getByRole('button')).toHaveCount(1);
      });
    }
  }

  // The principal's decision of 2026-12-03 on "end of group" (END_OF_GROUP in
  // web_tests/vo/v03_vo_walks.js) applies only where the example's last
  // element is inside a group on the web. Measured here for every example,
  // light and dark: the examples marked (GROUP_END_EXAMPLES) are exactly
  // those whose last part, the element of the last expected stop, has a
  // role="group" ancestor.
  for (const mode of ['light', 'dark']) {
    test(`the examples marked for "end of group" are those whose last element is inside a group (${mode})`, async ({ page }) => {
      const inGroup = [];
      for (const [slug, parts] of Object.entries(PARTS)) {
        const [name, label] = parts.at(-1);
        expect(label, `${slug}: the last part is the last expected stop`).toBe(EXPECTED_STOPS[slug].at(-1));
        await openIn(page, slug, mode);
        const found = await page.evaluate((id) => {
          const matches = document.querySelectorAll(`[flt-semantics-identifier="${id}"]`);
          if (matches.length !== 1) return `found ${matches.length}`;
          return matches[0].parentElement?.closest('[role="group"]') != null;
        }, `v03-${slug}-${name}`);
        expect(typeof found, `${slug}: ${found}`).toBe('boolean');
        if (found) inGroup.push(slug);
      }
      expect(inGroup.sort()).toEqual([...GROUP_END_EXAMPLES].sort());
    });
  }
});

test.describe('the measure', () => {
  test('the contrast ratio is WCAG\'s, on known pairs', () => {
    expect(ratio(0x000000, 0xffffff)).toBeCloseTo(21, 2);
    expect(ratio(0x767676, 0xffffff)).toBeCloseTo(4.54, 2);
    expect(ratio(0x949494, 0xffffff)).toBeCloseTo(3.03, 2);
    expect(ratio(0xffffff, 0xffffff)).toBe(1);
  });

  test('on a made-up picture the text measure finds a text 11 apart from its ground only with `over` at 2', () => {
    // 60 by 30 pixels of #F4FBF8 with a white bar 30 by 6 at its middle.
    const w = 60, h = 30;
    const pixels = new Uint32Array(w * h).fill(0xf4fbf8);
    for (let y = 12; y < 18; y++) for (let x = 15; x < 45; x++) pixels[y * w + x] = 0xffffff;
    const s = screenshot(w, h, pixels);
    const box = { left: 10, top: 10, right: 50, bottom: 20 };
    expect(() => textContrast(s, box)).toThrow();
    const m = textContrast(s, box, { over: 2 });
    expect(m.colour).toBe(0xffffff);
    expect(m.lowest).toBeCloseTo(ratio(0xffffff, 0xf4fbf8), 4);
  });

  test('the text\'s colour is its solid parts\', not its commonest edge shade', () => {
    // A black stroke 40 by 2 with a grey edge one pixel deep above and below
    // it: as many grey pixels (80) as black (80), the grey met first, and only the black
    // has 2 by 2 blocks of one colour.
    const w = 60, h = 30;
    const pixels = new Uint32Array(w * h).fill(0xffffff);
    for (let x = 10; x < 50; x++) {
      pixels[13 * w + x] = 0x777777;
      pixels[14 * w + x] = 0x000000;
      pixels[15 * w + x] = 0x000000;
      pixels[16 * w + x] = 0x777777;
    }
    const s = screenshot(w, h, pixels);
    const m = textContrast(s, { left: 8, top: 10, right: 52, bottom: 20 });
    expect(m.colour).toBe(0x000000);
    expect(m.lowest).toBeCloseTo(21, 2);
    // With no solid part (every row a different shade), nothing is measured.
    for (let x = 10; x < 50; x++) pixels[15 * w + x] = 0x111111;
    expect(() => textContrast(s, { left: 8, top: 10, right: 52, bottom: 20 })).toThrow();
  });

  test('the picture measure takes the commonest colour unlike the ground to its left', () => {
    const w = 40, h = 20;
    const pixels = new Uint32Array(w * h).fill(0x121318);
    for (let y = 5; y < 15; y++) for (let x = 15; x < 25; x++) pixels[y * w + x] = 0x000000;
    const s = screenshot(w, h, pixels);
    const m = pictureContrast(s, { left: 12, top: 2, right: 28, bottom: 18 });
    expect(m.colour).toBe(0x000000);
    expect(m.under).toBe(0x121318);
    expect(m.lowest).toBeCloseTo(1.13, 2);
  });

  // The first Codex review of pull request 225: the pixels are one flat
  // array, so a box past the right edge read the next row's pixels (a
  // picture box (55, 12) to (70, 18) on a 60 by 40 screenshot passed at
  // 21:1 from unrelated pixels, and a text box wholly past the right edge
  // passed too). Every read is now checked, and every box is checked whole
  // before anything is read.
  test('no measure reads outside the screenshot: every edge, and a box that would wrap into the next row', () => {
    // 60 by 40: white, with black squares that a wrapped read would find
    // (the start of each row) and a black bar inside (x 20 to 39, y 15 to 24).
    const w = 60, h = 40;
    const pixels = new Uint32Array(w * h).fill(0xffffff);
    for (let y = 0; y < h; y++) for (let x = 0; x < 12; x++) pixels[y * w + x] = 0x000000;
    for (let y = 15; y < 25; y++) for (let x = 20; x < 40; x++) pixels[y * w + x] = 0x000000;
    const s = screenshot(w, h, pixels);
    // The accessor.
    for (const [x, y] of [[-1, 0], [0, -1], [w, 0], [0, h], [w, h], [60, 12], [1.5, 2], [2, 2.5], [NaN, 0]]) {
      expect(() => s.at(x, y), `at(${x}, ${y})`).toThrow(/outside the 60 by 40 screenshot/);
    }
    expect(s.at(0, 0)).toBe(0x000000);
    expect(s.at(w - 1, h - 1)).toBe(0xffffff);
    // The review's two cases, then every edge, each one pixel over.
    const inside = { left: 18, top: 13, right: 42, bottom: 27 };
    const cases = [
      ['a picture box wrapping past the right edge (the review\'s)', () => pictureContrast(s, { left: 55, top: 12, right: 70, bottom: 18 })],
      ['a text box wholly past the right edge (the review\'s)', () => textContrast(s, { left: 65, top: 15, right: 80, bottom: 25 })],
      ['a text box one past the right edge', () => textContrast(s, { ...inside, right: w + 1 })],
      ['a text box one past the left edge', () => textContrast(s, { ...inside, left: -1 })],
      ['a text box whose row above is above the top', () => textContrast(s, { ...inside, top: 5 })],
      ['a text box whose row below is below the bottom', () => textContrast(s, { ...inside, bottom: 35 })],
      ['a picture box one past the right edge', () => pictureContrast(s, { ...inside, right: w + 1 })],
      ['a picture box one past the bottom', () => pictureContrast(s, { ...inside, bottom: h + 1 })],
      ['a picture box above the top', () => pictureContrast(s, { ...inside, top: -1 })],
      ['a picture whose pixel round it is left of the screenshot', () => pictureContrast(s, { ...inside, left: 5 })],
      ['an ink region one past the right edge', () => inkBox(s, { ...inside, right: w + 1 })],
      ['an ink region one past the bottom', () => inkBox(s, { ...inside, bottom: h + 1 })],
      ['an ink region left of the left edge', () => inkBox(s, { ...inside, left: -1 })],
      ['an ink region above the top', () => inkBox(s, { ...inside, top: -1 })],
      ['a solid colour past the right edge', () => solidColour(s, 50, 10, w, 20, () => true)],
      ['a solid colour past the bottom', () => solidColour(s, 10, 30, 20, h, () => true)],
      ['the commonest colour past the right edge', () => commonest(s, 50, 10, w + 1, 20)],
      ['an empty box (right before left)', () => textContrast(s, { left: 30, top: 15, right: 20, bottom: 25 })],
    ];
    for (const [what, measure] of cases) expect(measure, what).toThrow(/is not inside the 60 by 40 screenshot/);
    // The same boxes inside the screenshot are measured: the bar, black on
    // white, 21:1, and the ink found.
    expect(textContrast(s, inside).lowest).toBeCloseTo(21, 2);
    expect(pictureContrast(s, inside).lowest).toBeCloseTo(21, 2);
    expect(inkBox(s, { left: 15, top: 10, right: 45, bottom: 30 })).toMatchObject({ left: 20, top: 15, right: 40, bottom: 25 });
    // At the very edges, inside: the last column and the last row are read.
    expect(() => commonest(s, 0, 0, w, h)).not.toThrow();
    expect(() => solidColour(s, 0, 0, w - 1, h - 1, () => true)).not.toThrow();
  });
});

test.describe('no stop the VoiceOver spec expects holds a "/", which the transcript rows split on', () => {
  test('the screens\' titles, descriptions and defects, and every expected stop', () => {
    for (const slug of Object.keys(EXAMPLE_SCREENS)) {
      for (const s of [...screenStops(slug), ...EXPECTED_STOPS[slug]]) expect(s.includes('/'), `${slug}: "${s}"`).toBe(false);
    }
  });
});

for (const [when, put] of Object.entries(WHENS)) {
  test.describe(`pixels, ${when}`, () => {
    test.afterEach(async ({ page }) => restore(page));

    test('good-material: both lines 4.5:1 or more', async ({ page }) => {
      const slug = 'good-material';
      const { s } = await put(page, slug);
      for (const [name, t] of [['status', 'Your files are backed up.'], ['time', 'Last backup: today']]) {
        const m = await textOf(page, s, slug, name);
        report(slug, `"${t}"`, when, m);
        expectText(m, t);
      }
    });

    test('bad-hard-coded: the first line under 4.5:1 in dark mode and 4.5:1 or more in light; the second 4.5:1 or more in both', async ({ page }) => {
      const slug = 'bad-hard-coded';
      const { mode, s } = await put(page, slug);
      const status = await textOf(page, s, slug, 'status');
      report(slug, 'status', when, status);
      if (mode === 'dark') expectTextFails(status, 'Your files are backed up.');
      else expectText(status, 'Your files are backed up.');
      // The line is dark in both modes: Colors.black87 laid over the page.
      expect(luminance(status.colour), `the line is dark: ${status.text}`).toBeLessThan(0.02);
      const time = await textOf(page, s, slug, 'time');
      report(slug, 'time', when, time);
      expectText(time, 'Last backup: today');
    });

    test('good-cupertino: the tile\'s title and the line 4.5:1 or more', async ({ page }) => {
      const slug = 'good-cupertino';
      const { s } = await put(page, slug);
      const tile = textIn(s, inside(await rectOf(part(page, slug, 'tile'))));
      report(slug, 'tile', when, tile);
      expectText(tile, 'Wi-Fi');
      const line = await textOf(page, s, slug, 'line');
      report(slug, 'line', when, line);
      expectText(line, 'Connected to Home.');
    });

    test('bad-unresolved: the line under 4.5:1 in dark mode and 4.5:1 or more in light; the tile\'s title 4.5:1 or more in both', async ({ page }) => {
      const slug = 'bad-unresolved';
      const { mode, s } = await put(page, slug);
      const line = await textOf(page, s, slug, 'line');
      report(slug, 'line', when, line);
      expect(line.colour, `label's light colour, black: ${line.text}`).toBe(0x000000);
      if (mode === 'dark') expectTextFails(line, 'Connected to Home.');
      else expectText(line, 'Connected to Home.');
      const tile = textIn(s, inside(await rectOf(part(page, slug, 'tile'))));
      report(slug, 'tile', when, tile);
      expectText(tile, 'Wi-Fi');
    });

    test('good-tinted-image: the picture 3:1 or more against the page, the file name 4.5:1 or more', async ({ page }) => {
      const slug = 'good-tinted-image';
      const { s } = await put(page, slug);
      const p = pictureContrast(s, px(await rectOf(part(page, slug, 'picture'))));
      report(slug, 'picture', when, p);
      expect(p.lowest, `${NON_TEXT.sc}: the picture: ${p.text}`).toBeGreaterThanOrEqual(NON_TEXT.min);
      const f = await textOf(page, s, slug, 'file');
      expectText(f, 'report.pdf');
    });

    test('bad-image: the picture under 3:1 against the page in dark mode and 3:1 or more in light; the file name 4.5:1 or more in both', async ({ page }) => {
      const slug = 'bad-image';
      const { mode, s } = await put(page, slug);
      const p = pictureContrast(s, px(await rectOf(part(page, slug, 'picture'))));
      report(slug, 'picture', when, p);
      expect(p.colour, `the picture's own black: ${p.text}`).toBe(0x000000);
      if (mode === 'dark') expect(p.lowest, `${NON_TEXT.sc}: under it: ${p.text}`).toBeLessThan(NON_TEXT.min);
      else expect(p.lowest, `${NON_TEXT.sc}: ${p.text}`).toBeGreaterThanOrEqual(NON_TEXT.min);
      const f = await textOf(page, s, slug, 'file');
      expectText(f, 'report.pdf');
    });

    test('good-section-theme: the section in the mode\'s brightness, its text and its tile\'s title 4.5:1 or more on it', async ({ page }) => {
      const slug = 'good-section-theme';
      const { mode, s } = await put(page, slug);
      const text = await rectOf(part(page, slug, 'text'));
      const section = sectionColour(s, text);
      console.log(`V03 web ${slug} section ${when}: ${hex(section)}`);
      expect(luminance(section) < 0.05, `the section is ${hex(section)}`).toBe(mode === 'dark');
      const t = textContrast(s, px(text));
      report(slug, 'text', when, t);
      expect(t.under, 'measured on the section').toBe(section);
      expectText(t, 'Teal section');
      const tile = textIn(s, inside(await rectOf(part(page, slug, 'tile'))));
      report(slug, 'tile', when, tile);
      expect(tile.under, 'measured on the section').toBe(section);
      expectText(tile, 'Wi-Fi');
    });

    test('bad-forced-light: the section light in both modes, while the page follows the mode; its text 4.5:1 or more on it', async ({ page }) => {
      const slug = 'bad-forced-light';
      const { s } = await put(page, slug);
      const text = await rectOf(part(page, slug, 'text'));
      const section = sectionColour(s, text);
      console.log(`V03 web ${slug} section ${when}: ${hex(section)}`);
      expect(luminance(section), `the section is ${hex(section)}`).toBeGreaterThan(0.8);
      const t = textContrast(s, px(text));
      report(slug, 'text', when, t);
      expect(t.under).toBe(section);
      expectText(t, 'Teal section');
    });

    test('bad-half-theme: in dark mode the tile\'s title under 4.5:1 on the light section and the section\'s text 4.5:1 or more; in light both 4.5:1 or more', async ({ page }) => {
      const slug = 'bad-half-theme';
      const { mode, s } = await put(page, slug);
      const text = await rectOf(part(page, slug, 'text'));
      const section = sectionColour(s, text);
      expect(luminance(section), `the section is ${hex(section)}`).toBeGreaterThan(0.8);
      const tile = textIn(s, inside(await rectOf(part(page, slug, 'tile'))), { over: 2 });
      report(slug, 'tile', when, tile);
      expect(tile.under, 'measured on the section').toBe(section);
      if (mode === 'dark') {
        expect(tile.colour, `label's dark colour, white: ${tile.text}`).toBe(0xffffff);
        expectTextFails(tile, 'Wi-Fi');
      } else {
        expectText(tile, 'Wi-Fi');
      }
      const t = textContrast(s, px(text));
      report(slug, 'text', when, t);
      expectText(t, 'Teal section');
    });
  });
}

// What the VoiceOver spec expects above each example's "Example" heading
// (EXAMPLE_SCREENS in vo/v03_vo_walks.js): each screen must show those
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
// carried over from web_tests/s12_hiding_content.spec.js to V03's screens.
// V03's examples have one or two stops after the heading, and none is a
// switch; where S12's cases need a longer list with roles (a stop inserted
// after the second, one lost three from the end, a help message tied to a
// role), they are drawn on good-tinted-image's screen with a made-up
// content of four stops, MADE_UP, an image and a button among them; the
// transcript judge's cases use V03's own rows.
const MADE_UP = ['Uploaded image', 'report.pdf', 'Refresh button', 'Teal section'];
const IMAGE_HELP = 'You are currently on an image, inside of web content.';
const BUTTON_HELP = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space.';

// How the web VoiceOver spec judges one walk's stops (judgeWalk, S16's, on
// S08's judgeExampleWalk). The walks here are made up; VoiceOver is not
// used. Each test names every case it holds.
test.describe('the VoiceOver example walks are judged on every walk', () => {
  const own = screenStops('good-tinted-image');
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
  // walks: no V03 recording has been made.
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
  ];
  test(`a help message is left out only when tied to the stop before it, by position and spoken role (${helpCases.length} cases)`, () => {
    for (const [what, stops, positions, verdict] of helpCases) {
      expect(judgeWalk(stops, true, expected, own, positions).verdict, what).toBe(verdict);
    }
  });

  test('a reading\'s spoken role comes from its role part only, and a help message names its role', () => {
    const roles = [
      ['heading level 1 Picture drawn for a light page', 'heading'],
      ['heading level 2 Example', 'heading'],
      ['Uploaded image', 'image'],
      ['Refresh button', 'button'],
      ['report.pdf', null],
      ['Your files are backed up.', null],
      ['Defect: In dark mode the black picture is lost on the page.', null],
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

// S16's regression cases, carried over to S12's screens and here to V03's.
// VO_SLUG is the example the made-up walks are drawn on, with MADE_UP as
// its content (WALK_EXPECTED); WRONG_TITLE is another V03 example's title,
// read where VO_SLUG's is expected; TIED is a help message that the
// positions tie to the stop before it (helpAfterStop), at `after` in the
// whole screen of `slug`, a row of the transcript.
const VO_SLUG = 'good-tinted-image';
const WALK_EXPECTED = MADE_UP;
const WRONG_TITLE = `heading level 1 ${EXAMPLE_SCREENS['bad-image'][0]}`;
const TIED = {
  slug: 'good-tinted-image',
  after: screenStops('good-tinted-image').length + 1,
  help: IMAGE_HELP,
};
const VO_HELP_PREFIX = /^You are currently (?:on|in) /;
// The end witness's move back may read VoiceOver's help about the stop
// before the last (witnessBackHolds; S12's rule, the principal's decision
// of 2026-11-28): `pair` is a reading with a spoken role and a stop after
// it, `help` names that role, `wrongHelp` another; `row` is a transcript
// row whose stop before the last has that role.
const WITNESS = {
  row: 'good-tinted-image',
  help: IMAGE_HELP,
  wrongHelp: BUTTON_HELP,
  pair: ['Uploaded image', 'report.pdf'],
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

// The walk (collectWalk in web_tests/vo/v03_vo_walks.js), driven by made-up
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
// (judgeTranscript in web_tests/vo/v03_vo_walks.js), never skipped: every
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
  const transcript = (rowsFor, result = PASSED) => ['# V03 Dark and light themes: VoiceOver transcript (web, macOS)', '',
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

  test('the committed recording (docs/evidence/V03/voiceover-web.md) is right, every browser and row once', () => {
    // Never skipped: a missing file fails here.
    const text = readFileSync(new URL('../docs/evidence/V03/voiceover-web.md', import.meta.url), 'utf8');
    expect(judgeTranscript(text)).toEqual([]);
  });
});

// The web VoiceOver fixture's keeping of the Mac's VoiceOver state
// (withVoiceOverState in web_tests/vo/v03_vo_state.js), on doubles: a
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
});

// The appearance the web VoiceOver walks are made in (inLightMode,
// web_tests/vo/v03_vo_appearance.js): the first Codex review of pull
// request 225 found that nothing checked the transcript's "light mode". On
// doubles, every way it can go wrong; on the real page, that the witness
// tells a page drawn dark from one drawn light.
test.describe('the web VoiceOver walks are made in light mode, witnessed by the page as drawn, and put back', () => {
  // A page whose scheme can be set (or not, `stuck`), whose drawn colour
  // follows it (or is `forced`), and whose restore can fail.
  const fake = ({ scheme = 'light', stuck = false, forced = null, restoreFails = false } = {}) => {
    const state = { scheme, sets: [] };
    return {
      state,
      readScheme: async () => state.scheme,
      setScheme: async (s) => {
        state.sets.push(s);
        if (restoreFails && state.sets.length > 1) return;
        if (!stuck) state.scheme = s;
      },
      readPage: async () => forced ?? APPEARANCE_PAGE[state.scheme],
      wait: async () => {},
      timeout: 600,
    };
  };
  const run = async (f, body = async () => 'walked') => {
    let walked = false;
    try {
      const out = await inLightMode(f, async () => { walked = true; return body(); });
      return { ok: true, out, walked };
    } catch (e) {
      return { ok: false, message: e.message, cause: e.cause?.message, walked };
    }
  };

  test('light set, read back and drawn light: the walk runs, and the scheme it had is put back', async () => {
    for (const was of ['light', 'dark']) {
      const f = fake({ scheme: was });
      expect(await run(f), was).toEqual({ ok: true, out: 'walked', walked: true });
      expect(f.state.sets, was).toEqual(['light', was]);
      expect(f.state.scheme, was).toBe(was);
    }
  });

  test('a wrong appearance fails before any walk: an app drawn dark, a scheme that does not take, a page neither colour', async () => {
    const cases = [
      ['the scheme reads light and the page is drawn dark (an app forced dark)', fake({ forced: APPEARANCE_PAGE.dark }),
        /reads light and the page is drawn #121318, not light's #FBF8FF \(it is dark's\)/],
      ['the scheme does not take', fake({ scheme: 'dark', stuck: true }), /set light and reads dark/],
      ['the page drawn white (before the first frame)', fake({ forced: 0xffffff }), /drawn #FFFFFF, not light's #FBF8FF$/],
    ];
    for (const [what, f, message] of cases) {
      const r = await run(f);
      expect(r.ok, what).toBe(false);
      expect(r.walked, `${what}: no walk`).toBe(false);
      expect(r.message, what).toMatch(message);
    }
  });

  test('a scheme not put back fails the test, the walk\'s own failure kept as its cause', async () => {
    const passed = await run(fake({ scheme: 'dark', restoreFails: true }));
    expect(passed).toMatchObject({ ok: false, walked: true, message: 'the colour scheme was not put back to dark: it reads light' });
    const failed = await run(fake({ scheme: 'dark', restoreFails: true }), async () => { throw new Error('the walk failed'); });
    expect(failed).toMatchObject({ ok: false, message: 'the colour scheme was not put back to dark: it reads light', cause: 'the walk failed' });
    // A walk that fails with the scheme put back fails with its own error.
    const own = await run(fake(), async () => { throw new Error('the walk failed'); });
    expect(own).toMatchObject({ ok: false, message: 'the walk failed' });
  });

  test('on the real page the witness reads the page as drawn: light\'s colour in light, dark\'s in dark', async ({ page }) => {
    await open(page, 'good-material');
    await park(page);
    for (const mode of ['light', 'dark', 'light']) {
      await page.emulateMedia({ colorScheme: mode });
      expect(await appearanceScheme(page), mode).toBe(mode);
      await expect.poll(async () => hex(await appearancePage(page)), { message: `drawn ${mode}`, timeout: 10000 })
        .toBe(hex(APPEARANCE_PAGE[mode]));
      // The pixel tests' own page witness (pageColour, steadyIn) reads the
      // same, so neither holds for the other mode.
      expect(hex(pageColour(await shot(page))), `the pixel tests' witness in ${mode}`).toBe(hex(PAGE[mode]));
    }
    // And inLightMode on the real page, from dark: it walks in light and
    // puts dark back.
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(async () => hex(await appearancePage(page)), { timeout: 10000 }).toBe(hex(APPEARANCE_PAGE.dark));
    const seen = [];
    await inLightMode({
      readScheme: () => appearanceScheme(page),
      setScheme: (colorScheme) => page.emulateMedia({ colorScheme }),
      readPage: () => appearancePage(page),
      log: (line) => seen.push(line),
    }, async () => { seen.push(`walk in ${await appearanceScheme(page)}`); });
    expect(seen).toEqual([
      'colour scheme before: dark',
      'colour scheme set light: read light; the page drawn #FBF8FF',
      'walk in light',
      'colour scheme put back: dark (was dark)',
    ]);
    await page.emulateMedia({ colorScheme: 'light' });
  });
});

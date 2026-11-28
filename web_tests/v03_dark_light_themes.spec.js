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
  BROWSERS, EXAMPLE_HEADING, EXAMPLE_SCREENS, EXPECTED_STOPS, collectWalk, endRow, helpRole, judgeCollectedWalk, judgeExampleWalk, startRow,
  judgeTranscript, runWalks, screenStops, spokenRole, transcriptRow, unresolvedRow, VO_HELP,
} from './vo/v03_vo_walks.js';
import { voiceOverRunning, withVoiceOverState } from './vo/v03_vo_state.js';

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
  return { width, height, pixels: out, at: (x, y) => out[y * width + x] };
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
 * is a text pixel; the text's colour is the commonest text pixel; and the
 * contrast is the lowest, over every column with a pixel of exactly that
 * colour, of the text's colour against either colour round it there. More
 * than 20 text pixels are required. A text within 12 of what is round it is
 * not seen at 12: bad-half-theme's white title on its light section is
 * measured with `over` at 2 (the spec, section 6).
 */
function textContrast(s, box, { over = 12 } = {}) {
  const l = Math.floor(box.left), r = Math.ceil(box.right) - 1;
  const t = Math.floor(box.top), b = Math.ceil(box.bottom) - 1;
  const above = t - 6, below = b + 6;
  expect(above >= 0 && below < s.height, `box off the screen: ${JSON.stringify(box)}`).toBe(true);
  const counts = new Map();
  let textPixels = 0;
  for (let x = l; x <= r; x++) {
    const up = s.at(x, above), down = s.at(x, below);
    for (let y = t; y <= b; y++) {
      const c = s.at(x, y);
      if (diff(c, up) > over && diff(c, down) > over) {
        textPixels++;
        counts.set(c, (counts.get(c) ?? 0) + 1);
      }
    }
  }
  expect(textPixels, `no text found in ${JSON.stringify(box)}`).toBeGreaterThan(20);
  // The commonest; of two as common, the first met (the Map keeps the order
  // the pixels were met in), as the widget tests' reduce keeps the first.
  let colour = 0, most = -1;
  for (const [c, n] of counts) if (n > most) { colour = c; most = n; }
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
    text: `text ${hex(colour)}, lowest ${lowest.toFixed(2)}:1 over ${hex(under)} (${most} of ${textPixels} pixels the text colour)`,
  };
}

/**
 * The picture measure (_picture in the widget tests): the picture's colour
 * is the commonest colour in its rectangle `box` (pixels) that differs by
 * more than 12 in some channel from the colour round it, the pixel 6 to its
 * left at its vertical middle; its contrast is against that colour. More
 * than 20 such pixels are required.
 */
function pictureContrast(s, box) {
  const round = s.at(Math.floor(box.left) - 6, Math.round((box.top + box.bottom) / 2));
  const counts = new Map();
  let n = 0;
  for (let y = Math.floor(box.top); y < Math.ceil(box.bottom); y++) {
    for (let x = Math.floor(box.left); x < Math.ceil(box.right); x++) {
      const c = s.at(x, y);
      if (diff(c, round) > 12) { n++; counts.set(c, (counts.get(c) ?? 0) + 1); }
    }
  }
  expect(n, `no picture found in ${JSON.stringify(box)}`).toBeGreaterThan(20);
  let colour = 0, most = -1;
  for (const [c, k] of counts) if (k > most) { colour = c; most = k; }
  const q = ratio(colour, round);
  return { colour, lowest: q, under: round, text: `picture ${hex(colour)}, ${q.toFixed(2)}:1 over ${hex(round)} (${most} of ${n} pixels the picture colour)` };
}

/** The commonest colour of `region` (pixels, right and bottom excluded). */
function commonest(s, l, t, r, b) {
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
  const l = Math.max(0, Math.round(region.left)), t = Math.max(0, Math.round(region.top));
  const r = Math.min(s.width, Math.round(region.right)), b = Math.min(s.height, Math.round(region.bottom));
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
    const s = { width: w, height: h, pixels, at: (x, y) => pixels[y * w + x] };
    const box = { left: 10, top: 10, right: 50, bottom: 20 };
    expect(() => textContrast(s, box)).toThrow();
    const m = textContrast(s, box, { over: 2 });
    expect(m.colour).toBe(0xffffff);
    expect(m.lowest).toBeCloseTo(ratio(0xffffff, 0xf4fbf8), 4);
  });

  test('the picture measure takes the commonest colour unlike the ground to its left', () => {
    const w = 40, h = 20;
    const pixels = new Uint32Array(w * h).fill(0x121318);
    for (let y = 5; y < 15; y++) for (let x = 15; x < 25; x++) pixels[y * w + x] = 0x000000;
    const s = { width: w, height: h, pixels, at: (x, y) => pixels[y * w + x] };
    const m = pictureContrast(s, { left: 12, top: 2, right: 28, bottom: 18 });
    expect(m.colour).toBe(0x000000);
    expect(m.under).toBe(0x121318);
    expect(m.lowest).toBeCloseTo(1.13, 2);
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

test.describe('the stops the VoiceOver spec expects above each example', () => {
  for (const [slug, [title, ...lines]] of Object.entries(EXAMPLE_SCREENS)) {
    test(`${slug} shows its title and its lines`, async ({ page }) => {
      await open(page, slug);
      await expect(page.getByRole('heading', { name: title, exact: true, level: 1 })).toHaveCount(1);
      for (const line of lines) await expect(page.getByText(line, { exact: true })).toHaveCount(1);
    });
  }
});

const VO_HELP_PREFIX = /^You are currently (?:on|in) /;

// The VoiceOver judge (web_tests/vo/v03_vo_walks.js, S16's copy of S08's), on made-up
// walks. Each test names every case it holds, and fails on the first case
// whose verdict is not the one given, with the case's name.
test.describe('the VoiceOver example walks are judged on every walk', () => {
  // good-material's screen, with a made-up content of four stops, one of
  // them a button (as V12's made-up content has): the help-message
  // rule needs a stop with a role to tie a help message to.
  const own = screenStops('good-material');
  const expected = ['Your files are backed up.', 'Last backup: today', 'Refresh button', 'report.pdf'];
  const [fr, es, de, chosenLine] = expected;
  const HELP = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space.';
  const TEXT_FIELD_HELP = 'You are currently on a text field, inside of web content.';
  const HEADING_HELP = 'You are currently on a heading level 1, inside of web content.';
  const screen = (...content) => [...own, EXAMPLE_HEADING, ...content];
  const whole = screen(...expected);
  const n = whole.length;
  // One position per stop, each new but where `same` lists the stops (by
  // index) that are at the position of the stop before them.
  const at = (stops, same = []) => {
    const out = [];
    stops.forEach((_, i) => out.push(same.includes(i) ? out[i - 1] : `p${i}`));
    return out;
  };
  const check = (cases, judge) => {
    for (const [what, verdict, ...args] of cases) {
      expect(judge(...args).verdict, what).toBe(verdict);
    }
  };

  test('the judge: whole screens, wrong readings, short walks, and empty captures', () => {
    check([
      ['the whole screen, every stop in its place', 'complete', whole, true],
      ['a line read with another value', 'wrong', screen('Your files are not backed up.', es, de, chosenLine), true],
      ['a stop read in other words', 'wrong', screen(fr, es, de, 'report.doc'), true],
      ['a line missing', 'wrong', screen(fr, de, chosenLine), true],
      ['the last stop missing', 'wrong', screen(fr, es, de), true],
      ['the lines in another order', 'wrong', screen(es, fr, de, chosenLine), true],
      ['a stop after the last expected one', 'wrong', [...whole, 'Extra'], true],
      ['another example\'s screen', 'wrong', [...screenStops('bad-hard-coded'), EXAMPLE_HEADING, ...expected], true],
      ['an empty stop put in, so that every later stop comes late', 'wrong', screen('', ...expected), true],
      ['the title read as an empty phrase, every later stop right', 'incomplete', ['', ...own.slice(1), EXAMPLE_HEADING, ...expected], true],
      ['a line read as an empty phrase, every other stop right', 'incomplete', screen(fr, '', de, chosenLine), true],
      ['an empty first stop and a wrong reading later', 'wrong', ['', ...own.slice(1), EXAMPLE_HEADING, 'Your files are not backed up.', es, de, chosenLine], true],
      ['an empty first stop and a walk that reached the end short', 'wrong', ['', ...own.slice(1), EXAMPLE_HEADING, fr], true],
      ['an empty phrase after the last expected stop', 'wrong', [...whole, ''], true],
      ['every stop an empty phrase', 'incomplete', Array(n).fill(''), true],
      ['a help message with no positions recorded', 'wrong', [...whole, HELP], true],
      ['no title', 'wrong', [own[1], EXAMPLE_HEADING, ...expected], true],
      ['no heading', 'wrong', [...own, ...expected], true],
      ['an empty walk cut short', 'incomplete', [], false],
      ['a walk cut short after the heading', 'incomplete', screen(), false],
      ['every stop read, but the end not reached', 'incomplete', whole, false],
    ], (stops, reachedEnd) => judgeExampleWalk(stops, reachedEnd, expected, own));
  });

  test('a help message is left out only when tied to the stop before it, by position and spoken role', () => {
    check([
      ['help after the button\'s stop, at its position', 'complete',
        screen(fr, es, de, HELP, chosenLine), at(screen(fr, es, de, HELP, chosenLine), [own.length + 4])],
      ['help at a new position after the whole screen (an extra element)', 'wrong', [...whole, HELP], at([...whole, HELP])],
      ['a text field\'s help at a new position after the whole screen', 'wrong', [...whole, TEXT_FIELD_HELP], at([...whole, TEXT_FIELD_HELP])],
      ['button help after a text with no role, at its position', 'wrong', [...whole, HELP], at([...whole, HELP], [n])],
      ['help naming another role than the stop before it, at its position', 'wrong',
        screen(fr, TEXT_FIELD_HELP, es, de, chosenLine), at(screen(fr, TEXT_FIELD_HELP, es, de, chosenLine), [own.length + 2])],
      ['help in place of an expected stop', 'wrong', screen(fr, HELP, de, chosenLine), at(screen(fr, HELP, de, chosenLine))],
      ['help after an empty stop, at its position', 'wrong', screen(fr, '', HELP, de, chosenLine),
        at(screen(fr, '', HELP, de, chosenLine), [own.length + 3])],
      ['help with positions of the wrong length', 'wrong', screen(fr, HELP, es, de, chosenLine), at(whole)],
      ['help and a wrong reading', 'wrong', screen('Your files are not backed up.', HELP, es, de, chosenLine),
        at(screen('Your files are not backed up.', HELP, es, de, chosenLine), [own.length + 2])],
      // helpRole gives "heading level 1", which is not spokenRole's
      // "heading": a made-up heading help is not left out (S08's rule errs
      // toward failing).
      ['a heading help with its level after the title, at its position', 'wrong', [own[0], HEADING_HELP, ...whole.slice(1)],
        at([own[0], HEADING_HELP, ...whole.slice(1)], [1])],
      ['button help after the title heading, at its position', 'wrong', [own[0], HELP, ...whole.slice(1)],
        at([own[0], HELP, ...whole.slice(1)], [1])],
      ['no help message', 'complete', whole, at(whole)],
    ], (stops, positions) => judgeExampleWalk(stops, true, expected, own, positions));
  });

  test('a reading\'s spoken role comes from its role part only, and a help message names its role', () => {
    const roles = [
      ['heading level 1 Text in a fixed colour', 'heading'],
      ['heading level 2 Example', 'heading'],
      ['Refresh button', 'button'],
      ['Your files are backed up.', null],
      ['report.pdf', null],
      ['Good example for Dark and light themes. Material.', null],
      ['Defect: In dark mode the section stays light.', null],
      ['Uploaded image', 'image'],
    ];
    for (const [reading, role] of roles) expect(spokenRole(reading), reading).toBe(role);
    expect(helpRole(HELP)).toBe('button');
    expect(helpRole(TEXT_FIELD_HELP)).toBe('text field');
    expect(helpRole('Your files are backed up.')).toBe(null);
  });

  test('every screen: a bad example\'s own stops end with its defect, no screen has a custom solution note, and no expected stop is empty or help', () => {
    for (const slug of Object.keys(EXAMPLE_SCREENS)) {
      if (slug.startsWith('bad-')) expect(screenStops(slug).at(-1), slug).toMatch(/^Defect: /);
      expect(screenStops(slug).some((s) => s.startsWith('Custom solution')), slug).toBe(false);
    }
    for (const [slug, stops] of Object.entries(EXPECTED_STOPS)) {
      for (const s of stops) expect(s !== '' && !VO_HELP_PREFIX.test(s), `${slug}: "${s}"`).toBe(true);
    }
  });

  test('walks are made again only while incomplete, at most three, and every try is logged', async () => {
    const judge = (stops, reachedEnd) => judgeExampleWalk(stops, reachedEnd, expected, own);
    const right = { stops: whole, reachedEnd: true };
    const short = { stops: screen(fr), reachedEnd: false };
    const wrong = { stops: screen('Your files are not backed up.', es, de, chosenLine), reachedEnd: true };
    const emptyTitle = { stops: ['', ...own.slice(1), EXAMPLE_HEADING, ...expected], reachedEnd: true };
    const pastEnd = { stops: [...whole, ''], reachedEnd: true };
    const cases = [
      ['a wrong reading, then a right walk', [wrong, right], 'wrong', 1],
      ['a complete walk plus an empty stop past the end, then a right walk', [pastEnd, right], 'wrong', 1],
      ['an empty first stop, then a right walk', [emptyTitle, right], 'complete', 2],
      ['an empty first stop, then a wrong reading, then a right walk', [emptyTitle, wrong, right], 'wrong', 2],
      ['three empty captures, then a right walk', [emptyTitle, emptyTitle, emptyTitle, right], 'incomplete', 3],
      ['a short walk, then a wrong one, then a right one', [short, wrong, right], 'wrong', 2],
      ['a short walk, then a right one', [short, right], 'complete', 2],
      ['three short walks, then a right one', [short, short, short, right], 'incomplete', 3],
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
  const slug = 'good-material';
  const own = screenStops(slug);
  // good-material's screen with a made-up content of four stops: V03's
  // examples have two stops or one, and the regression cases below put an
  // element in after the second stop past the heading and lose the one
  // before the last, which need a longer screen (V12's had eight).
  const expected = ['Your files are backed up.', 'Last backup: today', 'report.pdf', 'Teal section'];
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

  test('made-up walks: a whole screen passes, and each fault fails or is not complete', async () => {
    const right = await drive(screen);
    expect(judge(right).verdict, 'the whole screen').toBe('complete');
    expect(right.witness.back).toEqual(screen.at(-2));
    expect(right.witness.forward).toEqual(screen.at(-1));
    expect(right.unresolved).toEqual([]);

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
      ['empty phrases with frozen bounds', await drive(screen, (c, el) => (c >= own.length
        ? { phrase: '', position: at(own.length) } : el)), 'wrong'],
      // The move back at the end reads the last element again where it is.
      ['a wrong witness: the move back reads the last stop', await drive(screen, (c, el, n) => (n === words.length + 3
        ? screen.at(-1) : el)), 'wrong'],
      ['a wrong witness: the move back reads an empty phrase', await drive(screen, (c, el, n) => (n === words.length + 3
        ? { phrase: '', position: at(words.length - 2) } : el)), 'wrong'],
      ['a wrong witness: the move forward reads another place', await drive(screen, (c, el, n) => (n === words.length + 4
        ? { phrase: expected.at(-1), position: '1, 1, 1, 1' } : el)), 'wrong'],
      // One stale read at an element mid-walk (the previous phrase and
      // bounds), then the walk moves on: that element is never a stop.
      ['one stale read at an unexpected element mid-walk', await drive(
        [...screen.slice(0, own.length + 2), { phrase: 'Extra', position: at(90) }, ...screen.slice(own.length + 2)],
        (c, el) => (el.phrase === 'Extra' ? screen[own.length + 1] : el)), 'incomplete'],
      // One empty read at an element mid-walk, at the previous bounds.
      ['one empty read at an unexpected element mid-walk', await drive(
        [...screen.slice(0, own.length + 2), { phrase: 'Extra', position: at(90) }, ...screen.slice(own.length + 2)],
        (c, el) => (el.phrase === 'Extra' ? { phrase: '', position: screen[own.length + 1].position } : el)), 'incomplete'],
      // A repeated heading mid-walk at the heading's bounds.
      ['the Example heading read again mid-walk at its bounds', await drive(
        [...screen.slice(0, own.length + 1), { phrase: EXAMPLE_HEADING, position: at(own.length) }, ...screen.slice(own.length + 1)]), 'incomplete'],
      // A walk that runs out of moves is wrong for good (judgeWalk, rule 4).
      ['a walk that runs out of moves', await drive(screen, undefined, 3), 'wrong'],
    ];
    for (const [what, walk, verdict] of cases) {
      expect(judge(walk).verdict, `${what}: ${JSON.stringify(walk)}`).toBe(verdict);
    }
  });

  // S12's regression cases, carried over to S16's screens, and here to V03's.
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

  test('the reviewer\'s frozen capture, with elements after the last expected stop, would pass without the witness, and fails with it', async () => {
    const elements = [...screen, { phrase: 'Extra line', position: at(80) }, extra];
    const walk = await drive(elements, (c, el) => (c >= screen.length ? screen.at(-1) : el));
    expect(walk.stops).toEqual(words);
    expect(judgeExampleWalk(walk.stops, true, expected, own).verdict).toBe('complete');
    expect(walk.witness.back).toEqual(screen.at(-1));
    expect(walk.problem).toMatch(/^the end is not witnessed/);
    expect(judge(walk).verdict).toBe('wrong');
  });

  test('a lost capture mid-walk (stale, or empty at the old bounds) is unresolved, and the walk is incomplete', async () => {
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
  });

  test('a lost capture of an expected stop is unresolved too, so the walk is walked again', async () => {
    const lostAt = heading + 2; // Last backup: today
    const walk = await drive(screen, losing(screen, lostAt));
    expect(walk.stops).toEqual(words.filter((_, i) => i !== lostAt));
    expect(walk.unresolved).toEqual([{ after: lostAt, phrase: words[lostAt - 1], position: at(lostAt - 1) }]);
    expect(judgeExampleWalk(walk.stops, true, expected, own).verdict).toBe('wrong');
    expect(judge(walk).verdict).toBe('incomplete');
  });

  test('a lost capture of the stop before the last fails the witness, and is wrong for good', async () => {
    const walk = await drive(screen, losing(screen, screen.length - 2));
    expect(walk.unresolved).toHaveLength(1);
    expect(walk.problem).toMatch(/^the end is not witnessed: a move back read/);
    expect(judge(walk).verdict).toBe('wrong');
  });

  // judgeWalk (web_tests/vo/v03_vo_walks.js): an unresolved read is a gap
  // in the walk, never a pass for what was captured around it.
  test('a wrong verdict wins over a gap, and a gap passes over at most the next expected stop', async () => {
    const wrongTitle = [{ phrase: 'heading level 1 Text in a fixed colour', position: at(0) }, ...screen.slice(1)];
    const extraFirst = [...screen.slice(0, heading + 1), extra, { phrase: 'Extra 2', position: at(91) }, ...screen.slice(heading + 1)];
    const cases = [
      ['a wrong title, then one stale read', await drive(wrongTitle, losing(wrongTitle, 2)), 'wrong'],
      ['a wrong title, then one empty read', await drive(wrongTitle, losing(wrongTitle, 2, 'empty')), 'wrong'],
      // An extra stop captured before the read that was lost.
      ['an extra stop before the lost read', await drive(extraFirst, losing(extraFirst, heading + 2)), 'wrong'],
      // A wrong stop captured after the gap.
      ['a wrong stop after the gap', await drive(
        [...screen.slice(0, heading + 1), extra, { phrase: 'Wrong', position: at(92) }, ...screen.slice(heading + 2)],
        losing([...screen.slice(0, heading + 1), extra], heading + 1)), 'wrong'],
      // A right prefix, one lost read, then the next expected stop (the
      // lost read was an extra element) or the one after it (the lost read
      // was the next expected stop): both stay incomplete.
      ['a right prefix, one lost extra element, then the next expected stop', await drive(injected, losing(injected, heading + 1)), 'incomplete'],
      ['a right prefix, one lost expected stop, then the one after it', await drive(screen, losing(screen, heading + 1)), 'incomplete'],
    ];
    for (const [what, walk, verdict] of cases) {
      expect(judge(walk).verdict, `${what}: ${JSON.stringify(walk.stops)} ${JSON.stringify(walk.unresolved)}`).toBe(verdict);
    }
  });

  // The fourth review's reproduction: the first capture reads a wrong title
  // at the start's bounds (Back's, which had not changed yet). Compared with
  // the start capture, its words are new, so it is a stop, judged wrong.
  test('a wrong first title at the start bounds is a stop, judged wrong, not a gap', async () => {
    const atStart = (c, el, n) => (n === 1 ? { phrase: 'heading level 1 Text in a fixed colour', position: START.position } : el);
    const elements = [{ phrase: 'x', position: START.position }, ...screen.slice(1)];
    const walk = await drive(elements, atStart);
    expect(walk.unresolved).toEqual([]);
    expect(walk.stops[0]).toBe('heading level 1 Text in a fixed colour');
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

  test('in the retry loop a wrong first title at the start bounds ends the example, and a clean retry is never made', async () => {
    const atStart = (c, el, n) => (n === 1 ? { phrase: 'heading level 1 Text in a fixed colour', position: START.position } : el);
    const walks = [await drive([{ phrase: 'x', position: START.position }, ...screen.slice(1)], atStart), await drive(screen)];
    let i = 0;
    let latest;
    const result = await runWalks(async () => { latest = walks[i++]; return latest; }, () => judge(latest));
    expect(result.verdict).toBe('wrong');
    expect(i).toBe(1);
  });

  test('in the retry loop a wrong walk with a gap ends the example, and a clean walk after it is never made', async () => {
    const wrongTitle = [{ phrase: 'heading level 1 Text in a fixed colour', position: at(0) }, ...screen.slice(1)];
    for (const as of ['stale', 'empty']) {
      const walks = [await drive(wrongTitle, losing(wrongTitle, 2, as)), await drive(screen)];
      let i = 0;
      let latest;
      const result = await runWalks(async () => { latest = walks[i++]; return latest; }, () => judge(latest));
      expect(result.verdict, as).toBe('wrong');
      expect(i, as).toBe(1);
    }
    // A walk that ran out of moves, then a clean one: wrong, one walk made.
    const walks = [await drive(screen, undefined, 3), await drive(screen)];
    let i = 0;
    let latest;
    const result = await runWalks(async () => { latest = walks[i++]; return latest; }, () => judge(latest));
    expect(result.verdict).toBe('wrong');
    expect(i).toBe(1);
    // A walk with a gap and nothing wrong, then a clean one: complete on the second.
    const healed = [await drive(injected, losing(injected, heading + 1)), await drive(screen)];
    i = 0;
    const again = await runWalks(async () => { latest = healed[i++]; return latest; }, () => judge(latest));
    expect(again).toMatchObject({ verdict: 'complete', walks: 2 });
  });

  test('an unchanged read at the true end is the end, through the witness, and logged', async () => {
    const walk = await drive(screen);
    expect(walk.reachedEnd).toBe(true);
    expect(unresolvedRow(slug, 1, walk.unresolved)).toBe(`| \`${slug}-walk-1-unresolved\` | none |`);
    expect(endRow(slug, 1, walk.witness)).toBe(
      `| \`${slug}-walk-1-end\` | back "${words.at(-2)}" at ${at(words.length - 2)} / forward "${words.at(-1)}" at ${at(words.length - 1)} |`);
    const lost = await drive(injected, losing(injected, heading + 1));
    expect(lost.reachedEnd).toBe(true);
    expect(lost.witness).toEqual({ back: screen.at(-2), forward: screen.at(-1) });
    expect(judge(lost).verdict).toBe('incomplete');
  });
});

// The committed web VoiceOver transcript, judged again from its rows alone
// (judgeTranscript in web_tests/vo/v03_vo_walks.js), never skipped: every
// browser and example once, walks in order, the last complete, with its end
// witness row and its unresolved-reads row. Made-up transcripts test the
// judge first.
test.describe('the web VoiceOver transcript is judged again from what it recorded', () => {
  const whole = (slug) => [...screenStops(slug), EXAMPLE_HEADING, ...EXPECTED_STOPS[slug]];
  const witness = (slug) => {
    const w = whole(slug);
    return { back: { phrase: w.at(-2), position: '10, 300, 300, 318' }, forward: { phrase: w.at(-1), position: '10, 320, 300, 338' } };
  };
  const BACK = { phrase: 'Back button', position: '10, 60, 300, 78' };
  const rowsOf = (slug, n = 1) => [transcriptRow(slug, n, whole(slug), 'complete', 'the whole screen, every stop in its place'),
    startRow(slug, n, BACK),
    endRow(slug, n, witness(slug)), unresolvedRow(slug, n, [])];
  const section = (browser, rows) => ['', `## ${browser}`, '', '| Example | Spoken, in order |', '| --- | --- |', ...rows];
  const transcript = (rowsFor) => ['# V03 Dark and light themes: VoiceOver transcript (web, macOS)', '',
    'Result: PASS', ...BROWSERS.flatMap((b) => section(b, rowsFor(b)))].join('\n');
  const right = () => Object.keys(EXAMPLE_SCREENS).flatMap((slug) => rowsOf(slug));
  const short = (slug) => [transcriptRow(slug, 1, whole(slug).slice(0, 3), 'incomplete', 'cut short'), startRow(slug, 1, BACK), unresolvedRow(slug, 1, [])];

  test('made-up transcripts: a right one passes, and each wrong one names its problem', () => {
    const firstRow = transcriptRow('good-material', 1, whole('good-material'), 'complete', 'x');
    const cases = [
      ['a whole walk of every example in both browsers', transcript(right), true],
      // A first walk that ran out of moves (no end row) is wrong for good,
      // and a complete second walk cannot rescue it.
      ['a first walk exhausted at the move limit, then a complete second', transcript(() => [...short('good-material'),
        ...rowsOf('good-material', 2), ...Object.keys(EXAMPLE_SCREENS).slice(1).flatMap((s) => rowsOf(s))]), false],
      ['an empty transcript', '', false],
      ['every end row removed', transcript(() => right().filter((r) => !r.includes('-end`'))), false],
      ['every unresolved-reads row removed', transcript(() => right().filter((r) => !r.includes('-unresolved`'))), false],
      ['an end row whose positions are one word', transcript(() => right().map((r) => (r.startsWith('| `good-material-walk-1-end`')
        ? '| `good-material-walk-1-end` | back "x" at here / forward "y" at here |' : r))), false],
      ['an end witness that read back the last stop', transcript(() => right().map((r) => (r.startsWith('| `good-material-walk-1-end`')
        ? endRow('good-material', 1, { back: witness('good-material').forward, forward: witness('good-material').forward }) : r))), false],
      ['an end witness that read back an empty phrase', transcript(() => right().map((r) => (r.startsWith('| `good-material-walk-1-end`')
        ? endRow('good-material', 1, { back: { phrase: '', position: '1, 2, 3, 4' }, forward: witness('good-material').forward }) : r))), false],
      ['the last walk with an unresolved read', transcript(() => right().map((r) => (r.startsWith('| `good-material-walk-1-unresolved`')
        ? unresolvedRow('good-material', 1, [{ after: 3, phrase: '', position: '1, 2, 3, 4' }]) : r))), false],
      ['eight copies of one row', transcript(() => Array(4).fill(firstRow)), false],
      ['one walk row twice', transcript(() => [...right(), firstRow]), false],
      ['an example missing in one browser', transcript((b) => (b === 'webkit' ? right().slice(3) : right())), false],
      ['a browser section missing', ['Result: PASS', ...section('chromium', right())].join('\n'), false],
      ['an unknown browser section', [transcript(right), ...section('firefox', [])].join('\n'), false],
      ['an unknown example', transcript(() => [...right(), transcriptRow('good-other', 1, whole('good-material'), 'complete', 'x')]), false],
      ['a malformed row', transcript(() => [...right(), '| `good-material-walk-x` | something |']), false],
      ['a row outside any section', [firstRow, transcript(right)].join('\n'), false],
      ['walk 2 with no walk 1', transcript(() => right().map((r) => r.replace('good-material-walk-1', 'good-material-walk-2'))), false],
      ['the last walk recorded wrong', transcript(() => right().map((r) => (r.startsWith('| `good-material-walk-1`') ? r.replace('(complete:', '(wrong:') : r))), false],
      ['the first recording\'s form, only what follows the heading', transcript(() => Object.keys(EXAMPLE_SCREENS).flatMap((slug) => [
        transcriptRow(slug, 1, EXPECTED_STOPS[slug], 'complete', 'x'), endRow(slug, 1, witness(slug)), unresolvedRow(slug, 1, [])])), false],
      ['another example\'s screen stops', transcript(() => right().map((r) => (r.startsWith('| `good-material-walk-1`')
        ? transcriptRow('good-material', 1, [...screenStops('bad-hard-coded'), EXAMPLE_HEADING, ...EXPECTED_STOPS['good-material']], 'complete', 'x') : r))), false],
      // S12's cases, carried over.
      ['a walk whose title is an empty phrase', transcript(() => right().map((r) => (r.startsWith('| `good-material-walk-1`')
        ? transcriptRow('good-material', 1, ['', ...whole('good-material').slice(1)], 'complete', 'x') : r))), false],
      ['an end witness whose move back read the right words at the last position', transcript(() => right().map((r) => (r.startsWith('| `good-material-walk-1-end`')
        ? endRow('good-material', 1, { back: { phrase: witness('good-material').back.phrase, position: witness('good-material').forward.position }, forward: witness('good-material').forward }) : r))), false],
      ['an end witness whose move forward read another stop', transcript(() => right().map((r) => (r.startsWith('| `good-material-walk-1-end`')
        ? endRow('good-material', 1, { back: witness('good-material').back, forward: { phrase: 'Extra', position: witness('good-material').forward.position } }) : r))), false],
      ['an end witness row twice', transcript(() => [...right(), endRow('good-material', 1, witness('good-material'))]), false],
      ['an end witness row for a walk that is not there', transcript(() => [...right(), endRow('good-material', 2, witness('good-material'))]), false],
      ['an unresolved-reads row twice', transcript(() => [...right(), unresolvedRow('good-material', 1, [])]), false],
      ['an unresolved-reads row for a walk that is not there', transcript(() => [...right(), unresolvedRow('good-material', 2, [])]), false],
      ['a first walk with no unresolved-reads row, walked again', transcript(() => [
        transcriptRow('good-material', 1, whole('good-material').slice(0, 3), 'incomplete', 'cut short'),
        ...rowsOf('good-material', 2), ...Object.keys(EXAMPLE_SCREENS).slice(1).flatMap((x) => rowsOf(x))]), false],
      ['a first walk with an unresolved read, witnessed at its end, recorded incomplete though its stops judge complete, then complete', transcript(() => [
        transcriptRow('good-material', 1, whole('good-material'), 'incomplete', 'unresolved'),
        startRow('good-material', 1, BACK),
        endRow('good-material', 1, witness('good-material')),
        unresolvedRow('good-material', 1, [{ after: 3, phrase: '', position: '1, 2, 3, 4' }]),
        ...rowsOf('good-material', 2), ...Object.keys(EXAMPLE_SCREENS).slice(1).flatMap((x) => rowsOf(x))]), true],
      // The fourth review's cases: an unresolved read hides no words.
      ['a first walk whose unresolved read after the start read a wrong title, then a clean walk', transcript(() => [
        transcriptRow('good-material', 1, whole('good-material').slice(1), 'incomplete', 'unresolved'),
        startRow('good-material', 1, BACK),
        endRow('good-material', 1, witness('good-material')),
        unresolvedRow('good-material', 1, [{ after: 0, phrase: 'heading level 1 Text in a fixed colour', position: BACK.position }]),
        ...rowsOf('good-material', 2), ...Object.keys(EXAMPLE_SCREENS).slice(1).flatMap((x) => rowsOf(x))]), false],
      ['an unresolved read mid-walk whose words differ from the stop before it', transcript(() => [
        transcriptRow('good-material', 1, whole('good-material'), 'incomplete', 'unresolved'),
        startRow('good-material', 1, BACK),
        endRow('good-material', 1, witness('good-material')),
        unresolvedRow('good-material', 1, [{ after: 3, phrase: 'Extra', position: '1, 2, 3, 4' }]),
        ...rowsOf('good-material', 2), ...Object.keys(EXAMPLE_SCREENS).slice(1).flatMap((x) => rowsOf(x))]), false],
      ['an unresolved read after the start that repeats the start, then complete', transcript(() => [
        transcriptRow('good-material', 1, whole('good-material'), 'incomplete', 'unresolved'),
        startRow('good-material', 1, BACK),
        endRow('good-material', 1, witness('good-material')),
        unresolvedRow('good-material', 1, [{ after: 0, phrase: BACK.phrase, position: BACK.position }]),
        ...rowsOf('good-material', 2), ...Object.keys(EXAMPLE_SCREENS).slice(1).flatMap((x) => rowsOf(x))]), true],
      ['every start row removed', transcript(() => right().filter((r) => !r.includes('-start`'))), false],
      ['a start row twice', transcript(() => [...right(), startRow('good-material', 1, BACK)]), false],
      ['a start row whose position is one word', transcript(() => right().map((r) => (r.startsWith('| `good-material-walk-1-start`')
        ? '| `good-material-walk-1-start` | "Back button" at here |' : r))), false],
      ['a first walk with an unresolved read recorded complete, then complete', transcript(() => [
        transcriptRow('good-material', 1, whole('good-material'), 'complete', 'x'),
        unresolvedRow('good-material', 1, [{ after: 3, phrase: '', position: '1, 2, 3, 4' }]),
        ...rowsOf('good-material', 2), ...Object.keys(EXAMPLE_SCREENS).slice(1).flatMap((x) => rowsOf(x))]), false],
      // judgeWalk's regressions in a transcript: each first walk fails the
      // transcript despite the complete second.
      ...[
        ['a wrong title, then one stale read', ['heading level 1 Text in a fixed colour', ...whole('good-material').slice(1)], 2],
        ['a wrong stop after the gap', [...whole('good-material').slice(0, 3), 'Extra', ...whole('good-material').slice(4)], 3],
      ].map(([what, stops, after]) => [`${what}, witnessed, then a complete walk`, transcript(() => [
        transcriptRow('good-material', 1, stops, 'incomplete', 'unresolved'),
        endRow('good-material', 1, witness('good-material')),
        unresolvedRow('good-material', 1, [{ after, phrase: 'x', position: '1, 2, 3, 4' }]),
        ...rowsOf('good-material', 2), ...Object.keys(EXAMPLE_SCREENS).slice(1).flatMap((x) => rowsOf(x))]), false]),
      ['an unresolved-reads row whose position is one word', transcript(() => right().map((r) => (r.startsWith('| `good-material-walk-1-unresolved`')
        ? '| `good-material-walk-1-unresolved` | after stop 3: "x" at here |' : r))), false],
      ['a wrong first walk followed by a complete one', transcript(() => [
        transcriptRow('good-material', 1, ['x'], 'wrong', 'x'), unresolvedRow('good-material', 1, []),
        ...rowsOf('good-material', 2), ...Object.keys(EXAMPLE_SCREENS).slice(1).flatMap((x) => rowsOf(x))]), false],
    ];
    for (const [what, text, ok] of cases) {
      const problems = judgeTranscript(text);
      expect(problems.length === 0, `${what}: ${problems.join('; ')}`).toBe(ok);
    }
  });

  test('the committed recording (docs/evidence/V03/voiceover-web.md) is right, every browser and example once', () => {
    // Never skipped: a missing file fails here. Recorded 2026-11-28.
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

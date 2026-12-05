// L3 for V05 Text scaling on web: what each example gives Chromium's
// accessibility tree, and what it draws at the browser's default text size,
// at twice it, and at 200% zoom as the page sees it.
// Spec: docs/specs/V05-text-scaling.md, section 6. Runs against the release
// build in build/web.
//
// The text size is the page's root font size, which Flutter's web engine
// takes as the text scale (`findBrowserTextScaleFactor`: the computed font
// size of the <html> element over 16; read in the pinned engine, and
// measured in the probe, docs/evidence/probes/v05/). A browser's own text
// size setting changes the same computed size; no Playwright call sets it,
// so the page's root font size stands in for it, set on the <html>
// element's style while the page runs, or by a style sheet in the page's
// head before any script runs (opened at it). Each test reads the computed
// root font size first, sets it, checks it, and puts it back and checks it.
//
// The witness that a size reached the screen is the screen's own
// description line, outside the example. At 16 px: its element's height in
// CSS pixels, 24 within 2 (one line of Material's bodyLarge, 16 on 24; the
// VoiceOver recording's textSizeWitness). At another size: what the line
// is drawn at, its tallest ink run in the screenshot over the same at 16
// px on the same page, within 5% of the size over 16 (sizeWitness). Its
// negative controls are real captures at the neighbouring sizes (12 and 20
// px against 16; 24, 28 and 36 px against 32) with the root font's
// reading held at the size claimed, so that only the rendered check can
// fail them ("the witness fails for a size that was not set").
//
// What a text is drawn at is read from Chromium's screenshots at a device
// scale factor of 2: the text's element rectangle; the page, the commonest
// colour in it; the ink, every pixel more than 40 from the page in some
// channel; its rows joined into runs across gaps of at most 3 rows. A text
// drawn as N lines shows N runs; the tallest run is a whole line's ink. The
// sampler throws on a pixel or a rectangle outside the screenshot.
//
// The scale each part is drawn at (scalesOf): its ink widths added up over
// the same at 16 px, for each text, the tile's title and subtitle apart,
// each of good-rich's two spans apart, and the button's label inside its
// fill. Each part's band (WEB_BANDS) is calibrated from captures: its edges
// halfway to the scales measured at the neighbouring sizes, whose real
// captures of every part, judged as the size claimed, must fall outside it
// (expectScales).
//
// Zoom: Playwright cannot use the browser's own zoom command. 200% zoom of a
// window 1280 by 800 changes what the page sees to a viewport of 640 by 400
// CSS pixels at a device pixel ratio of 2: a new page made so, against 1280
// by 800 at 1. Its witness: `devicePixelRatio` and `innerWidth` read in the
// page, and the description line's ink twice as many screenshot pixels high
// (zoomWitness), which fails at 100% (its negative control).
import { test, expect } from '@playwright/test';
import zlib from 'node:zlib';
import { readFileSync } from 'node:fs';
import { byId, technique } from './support/techniques.js';
import {
  BROWSERS, END_OF_GROUP, EXAMPLE_HEADING, EXAMPLE_SCREENS, EXPECTED_STOPS, GROUP_END_EXAMPLES, RECORDED_TESTS, TRANSCRIPT_ROWS,
  collectWalk, endRow, groupEnd, helpRole, judgeCollectedWalk, judgeExampleWalk, judgeOptions, judgeTranscript, judgeWalk,
  positionsRow, resultProblems, runWalks, screenStops,
  spokenRole, startRow, stopsOf, stopsText, textSizeReading, textSizeWitness, transcriptRow, unresolvedRow, witnessBackHolds,
} from './vo/v05_vo_walks.js';
import { quitVoiceOver, voiceOverRunning, withVoiceOverState } from './vo/v05_vo_state.js';

const exampleHeading = (page) => page.getByRole('heading', { name: 'Example', exact: true, level: 2 });
const { open } = technique('V05', { ready: exampleHeading, settle: 800 });

const DPR = 2;
test.use({ viewport: { width: 400, height: 800 }, deviceScaleFactor: DPR });

const part = (page, slug, name) => byId(page, `v05-${slug}-${name}`);

// --- Screenshots ---------------------------------------------------------------

const PNG_COLOUR_TYPES = { 0: 'greyscale', 2: 'RGB', 3: 'palette', 4: 'greyscale with alpha', 6: 'RGBA' };
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

/** A malformed or unsupported PNG. */
class PngError extends Error {}

/**
 * The bytes per pixel of a PNG whose IHDR chunk is `ihdr`: 3 for 8-bit
 * RGB, 4 for 8-bit RGBA, not interlaced. Throws for anything else, naming
 * it, rather than read the pixels with the wrong stride.
 */
function pngChannels(ihdr) {
  const [depth, colour, compression, filter, interlace] = ihdr.subarray(8, 13);
  const channels = { 2: 3, 6: 4 }[colour];
  if (!channels) {
    throw new PngError(`unsupported PNG colour type ${colour} (${PNG_COLOUR_TYPES[colour] ?? 'not a PNG colour type'}): only 2 (RGB) and 6 (RGBA) are read`);
  }
  if (depth !== 8) throw new PngError(`unsupported PNG bit depth ${depth}: only 8 is read`);
  if (compression !== 0) throw new PngError(`unsupported PNG compression method ${compression}: only 0 (deflate) is read`);
  if (filter !== 0) throw new PngError(`unsupported PNG filter method ${filter}: only 0 (adaptive) is read`);
  if (interlace !== 0) throw new PngError(`unsupported PNG interlace method ${interlace}: only 0 (none) is read`);
  return channels;
}

/**
 * A PNG's pixels as 0xRRGGBB; `at` throws outside the image. Every byte is
 * checked, so that a malformed file throws rather than give pixels it does
 * not hold: the signature; each chunk whole inside the file, with its CRC;
 * IHDR first, 13 bytes, a size of at least one pixel, and only what
 * pngChannels reads; one run of IDAT chunks; IEND last, empty, with
 * nothing after it; the inflated data exactly one filter byte and one row
 * per row of the image; each filter byte 0 to 4.
 */
function decodePng(buffer) {
  if (buffer.length < 8 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) throw new PngError('not a PNG: the signature is wrong');
  let pos = 8;
  let width = 0;
  let height = 0;
  let channels = 0;
  let ended = false;
  let idatRun = 'before';
  const idat = [];
  while (pos < buffer.length) {
    if (ended) throw new PngError(`${buffer.length - pos} bytes after IEND`);
    if (pos + 12 > buffer.length) throw new PngError(`a chunk at ${pos} is cut short: ${buffer.length - pos} bytes left`);
    const length = buffer.readUInt32BE(pos);
    const kind = buffer.toString('latin1', pos + 4, pos + 8);
    if (!/^[A-Za-z]{4}$/.test(kind)) throw new PngError(`a chunk at ${pos} has no type: ${JSON.stringify(kind)}`);
    if (pos + 12 + length > buffer.length) throw new PngError(`the ${kind} chunk at ${pos} runs ${pos + 12 + length - buffer.length} bytes past the file`);
    const body = buffer.subarray(pos + 8, pos + 8 + length);
    const crc = buffer.readUInt32BE(pos + 8 + length);
    if (zlib.crc32(buffer.subarray(pos + 4, pos + 8 + length)) !== crc) throw new PngError(`the ${kind} chunk at ${pos} fails its CRC`);
    if ((pos === 8) !== (kind === 'IHDR')) throw new PngError(pos === 8 ? `the first chunk is ${kind}, not IHDR` : 'a second IHDR');
    if (kind === 'IHDR') {
      if (length !== 13) throw new PngError(`IHDR is ${length} bytes, not 13`);
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      if (width === 0 || height === 0) throw new PngError(`the image is ${width} by ${height}`);
      channels = pngChannels(body);
    } else if (kind === 'IDAT') {
      if (idatRun === 'after') throw new PngError('IDAT chunks that are not one run');
      idatRun = 'in';
      idat.push(body);
    } else {
      if (idatRun === 'in') idatRun = 'after';
      if (kind === 'IEND') {
        if (length !== 0) throw new PngError(`IEND is ${length} bytes, not 0`);
        ended = true;
      } else if (kind[0] === kind[0].toUpperCase()) {
        throw new PngError(`a critical chunk this reader does not know: ${kind}`);
      }
    }
    pos += 12 + length;
  }
  if (!ended) throw new PngError('no IEND chunk');
  if (!idat.length) throw new PngError('no IDAT chunk');
  const stride = width * channels;
  let raw;
  try {
    raw = zlib.inflateSync(Buffer.concat(idat));
  } catch (e) {
    throw new PngError(`the pixel data does not inflate: ${e.message}`);
  }
  const want = height * (stride + 1);
  if (raw.length !== want) throw new PngError(`the pixel data inflates to ${raw.length} bytes, not ${want} (${height} rows of 1 + ${stride})`);
  const out = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    if (f > 4) throw new PngError(`row ${y} has filter type ${f}: only 0 to 4 exist`);
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x];
      const a = x >= channels ? out[y * stride + x - channels] : 0;
      const b = y > 0 ? out[(y - 1) * stride + x] : 0;
      const c = x >= channels && y > 0 ? out[(y - 1) * stride + x - channels] : 0;
      let p = v;
      if (f === 1) p = v + a;
      else if (f === 2) p = v + b;
      else if (f === 3) p = v + ((a + b) >> 1);
      else if (f === 4) {
        const q = a + b - c;
        const pa = Math.abs(q - a); const pb = Math.abs(q - b); const pc = Math.abs(q - c);
        p = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      }
      out[y * stride + x] = p & 255;
    }
  }
  return shotOf(width, height, (x, y) => {
    const o = y * stride + x * channels;
    return (out[o] << 16) | (out[o + 1] << 8) | out[o + 2];
  });
}

/** A screenshot of `width` by `height` whose pixel (x, y) is `read(x, y)`, refusing a pixel outside it. */
function shotOf(width, height, read) {
  return {
    width,
    height,
    at(x, y) {
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= width || y >= height) {
        throw new RangeError(`pixel (${x}, ${y}) is outside the ${width} by ${height} screenshot`);
      }
      return read(x, y);
    },
  };
}

const diff = (a, b) => Math.max(
  Math.abs(((a >> 16) & 255) - ((b >> 16) & 255)),
  Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)),
  Math.abs((a & 255) - (b & 255)));

/**
 * The ink in `box` (screenshot pixels, { left, top, right, bottom }) of
 * `s`: each run's height (`runs`) and ink width, leftmost to rightmost
 * pixel (`widths`), top to bottom; the tallest run; and `width`, the
 * runs' widths added up, a text's whole length of ink however it wraps.
 * Throws unless the box is non-empty and wholly inside the screenshot.
 */
function inkOf(s, box) {
  const l = Math.floor(box.left); const t = Math.floor(box.top);
  const r = Math.ceil(box.right); const b = Math.ceil(box.bottom);
  if (!(l < r && t < b && l >= 0 && t >= 0 && r <= s.width && b <= s.height)) {
    throw new RangeError(`${JSON.stringify(box)} is not inside the ${s.width} by ${s.height} screenshot`);
  }
  const counts = new Map();
  for (let y = t; y < b; y++) {
    for (let x = l; x < r; x++) {
      const v = s.at(x, y);
      counts.set(v, (counts.get(v) ?? 0) + 1);
    }
  }
  const page = [...counts.entries()].reduce((m, e) => (e[1] > m[1] ? e : m))[0];
  // Each row with ink: its index, and its leftmost and rightmost ink pixel.
  const rows = [];
  for (let y = t; y < b; y++) {
    let from = -1; let to = -1;
    for (let x = l; x < r; x++) {
      if (diff(s.at(x, y), page) > 40) {
        if (from < 0) from = x;
        to = x;
      }
    }
    if (from >= 0) rows.push([y, from, to]);
  }
  return { ...runsOf(rows), page };
}

/**
 * The rows with ink, each [y, leftmost, rightmost], top to bottom, joined
 * into runs across gaps of at most 3 rows: each run's height, first row
 * and width; the tallest run; and the widths added up.
 */
function runsOf(rows) {
  const runs = [];
  const widths = [];
  let start = -1; let last = -1; let left = Infinity; let right = -Infinity;
  const tops = [];
  const close = () => { runs.push(last - start + 1); tops.push(start); widths.push(right - left + 1); };
  for (const [y, from, to] of rows) {
    if (last >= 0 && y - last > 4) { close(); start = y; left = Infinity; right = -Infinity; }
    if (start < 0) start = y;
    last = y;
    left = Math.min(left, from); right = Math.max(right, to);
  }
  if (last >= 0) close();
  return { runs, tops, widths, tallest: Math.max(0, ...runs), width: widths.reduce((a, w) => a + w, 0) };
}

/**
 * `s` with the screenshot rows from `from` to `to` (not included) inside
 * `box` painted `colour`: a line of ink there taken away, or the part of
 * it in those rows. Throws unless the rows are inside the box.
 */
function erased(s, box, from, to, colour) {
  const l = Math.floor(box.left); const t = Math.floor(box.top);
  const r = Math.ceil(box.right); const b = Math.ceil(box.bottom);
  if (!(Number.isInteger(from) && Number.isInteger(to) && t <= from && from < to && to <= b)) {
    throw new RangeError(`rows ${from} to ${to} are not inside ${t} to ${b}`);
  }
  return shotOf(s.width, s.height, (x, y) => (x >= l && x < r && y >= from && y < to ? colour : s.at(x, y)));
}

// --- Whole: every line of a text drawn, none lost or cut -------------------------

/**
 * Whether `now`, a capture's ink, holds each of `parts` whole: a text, or
 * the title and the subtitle of a tile, in order. Each part is { name, h0,
 * w0, lo, hi, minLine, lastMin }: its tallest run and its ink width (its
 * runs' widths added up) where it is one line (h0, w0), the scale it is
 * drawn at now, from lo to hi (one value but for a text of two font sizes
 * on Android's curve), and how low a line of it may be, as a part of h0
 * times the scale (0.65; 0.4 for a line of good-rich's smaller span alone),
 * its last line in particular (lastMin). The runs are split among the
 * parts in order, each part one run or more; a split holds when each
 * part's widths add up to 0.88 to 1.1 times w0 times its scale, and each of
 * its runs is at least minLine (its last lastMin) and at most 1.15 times
 * h0 times its scale. A line lost takes its width with it: a word or more
 * (an eighth of the text or more here); a line cut takes its height (the
 * lowest whole line here, one without a descender, is about 0.8 of h0, the
 * good-rich line of its smaller span alone about 0.5). Gives null if some
 * split holds, else what the closest one lacked.
 */
function whole(now, parts) {
  const n = now.runs.length;
  const splits = [];
  const split = (from, i, acc) => {
    if (i === parts.length - 1) { if (from < n) splits.push([...acc, [from, n]]); return; }
    for (let to = from + 1; to < n; to++) split(to, i + 1, [...acc, [from, to]]);
  };
  split(0, 0, []);
  if (!splits.length) return `${n} runs for ${parts.length} parts: ${JSON.stringify(now.runs)}`;
  let why = '';
  for (const groups of splits) {
    const wrong = groups.map(([from, to], i) => {
      const { name, h0, w0, lo, hi, minLine = 0.65, lastMin = minLine } = parts[i];
      const width = now.widths.slice(from, to).reduce((a, w) => a + w, 0);
      if (width < 0.88 * lo * w0 || width > 1.1 * hi * w0) {
        return `${name}: ink ${width} wide, against ${w0} at one line times ${lo}${hi !== lo ? ` to ${hi}` : ''}`;
      }
      for (let k = from; k < to; k++) {
        const least = (k === to - 1 ? lastMin : minLine) * lo * h0;
        if (now.runs[k] < least || now.runs[k] > 1.15 * hi * h0) {
          return `${name}: a line ${now.runs[k]} high, against ${h0} at one line times ${lo}${hi !== lo ? ` to ${hi}` : ''} (at least ${least.toFixed(1)})`;
        }
      }
      return null;
    }).filter(Boolean);
    if (!wrong.length) return null;
    why = `${wrong.join('; ')} (runs ${JSON.stringify(now.runs)}, widths ${JSON.stringify(now.widths)})`;
  }
  return why;
}

/**
 * Asserts `capture` (inkOfElement's, with its screenshot) whole for
 * `parts`, and, as its negative controls, not whole with each of its lines
 * in turn painted out, or its lower half painted out, in the same
 * screenshot, through the same measure.
 */
function expectWholeAndControls(capture, parts, what) {
  expect(whole(capture, parts), `${what}: whole`).toBeNull();
  const controls = [];
  capture.runs.forEach((h, i) => {
    const top = capture.tops[i];
    controls.push([`line ${i + 1} taken away`, top, top + h]);
    controls.push([`line ${i + 1} cut to its upper half`, top + Math.ceil(h / 2), top + h]);
  });
  for (const [how, from, to] of controls) {
    const cut = inkOf(erased(capture.shot, capture.box, from, to, capture.page), capture.box);
    const why = whole(cut, parts);
    console.log(`V05 web whole ${what}, ${how}: ${why ?? 'passed'}`);
    expect(why, `${what}, ${how}: must not be whole: ${JSON.stringify(cut.runs)} ${JSON.stringify(cut.widths)}`).not.toBeNull();
  }
}

/** The parts of a text whose ink was `base` where it was one line, at `scale`. */
const onePart = (name, base, scale, more = {}) => {
  expect(base.runs.length, `${name}: one line to measure against: ${JSON.stringify(base.runs)}`).toBe(1);
  return [{ name, h0: base.runs[0], w0: base.widths[0], lo: scale, hi: scale, ...more }];
};

/** The tile's title and subtitle, from its ink where each was one line. */
const tileParts = (base, scale, scaleSubtitle = scale) => {
  expect(base.runs.length, `the tile: one line each to measure against: ${JSON.stringify(base.runs)}`).toBe(2);
  return [
    { name: 'title', h0: base.runs[0], w0: base.widths[0], lo: scale, hi: scale },
    { name: 'subtitle', h0: base.runs[1], w0: base.widths[1], lo: scaleSubtitle, hi: scaleSubtitle },
  ];
};

// --- The scale each part is drawn at, against the neighbouring sizes ---------------------

/**
 * The columns of `s` with ink in the rows from `top` to `top + h` (not
 * included) of `box`, against `page`, left to right. Throws outside the
 * screenshot, as `at` does.
 */
function inkColumns(s, box, top, h, page) {
  const l = Math.floor(box.left); const r = Math.ceil(box.right);
  const cols = [];
  for (let x = l; x < r; x++) {
    for (let y = top; y < top + h; y++) {
      if (diff(s.at(x, y), page) > 40) { cols.push(x); break; }
    }
  }
  return cols;
}

/**
 * `cols` (inkColumns) split at their widest gap: the ink widths left of it
 * and right of it. Throws if there is no gap.
 */
function splitAtWidestGap(cols) {
  let at = -1; let widest = 0;
  for (let i = 1; i < cols.length; i++) {
    const gap = cols[i] - cols[i - 1] - 1;
    if (gap > widest) { widest = gap; at = i; }
  }
  if (at < 0) throw new RangeError(`no gap in ${cols.length} columns of ink`);
  return [cols[at - 1] - cols[0] + 1, cols.at(-1) - cols[at] + 1];
}

/**
 * The ink widths of good-rich's two spans, "Arrives " at 14 and "Tuesday"
 * at 22, in a capture of the arrival line: one line split at its widest gap
 * (the space between them; no gap between letters is as wide), or two
 * lines, a span each. Throws for any other number of lines.
 */
function spanWidths(capture) {
  const { runs, tops, widths, shot, box, page } = capture;
  if (runs.length === 2) return [...widths];
  if (runs.length !== 1) throw new RangeError(`the arrival line in ${runs.length} lines: ${JSON.stringify(runs)}`);
  return splitAtWidestGap(inkColumns(shot, box, tops[0], runs[0], page));
}

/**
 * A filled button's label, from a capture of the button's element (whose
 * commonest colour, its `page`, is the button's fill): in each row, the
 * pixels more than 40 from the fill between the row's first and last pixel
 * of fill, so that the page round the button's round ends, and the edge
 * between them, are not read; the rows joined into runs as inkOf joins
 * them. (The button's side padding shrinks as the text grows, Material's
 * scaledPadding, so the label reaches into the round ends at large sizes.)
 * Throws if the box holds no label inside a fill.
 */
function labelInk(capture) {
  const { shot: s, box, page: fill } = capture;
  const l = Math.floor(box.left); const t = Math.floor(box.top);
  const r = Math.ceil(box.right); const b = Math.ceil(box.bottom);
  const isFill = (x, y) => diff(s.at(x, y), fill) <= 40;
  const rows = [];
  for (let y = t; y < b; y++) {
    let first = -1; let last = -1;
    for (let x = l; x < r; x++) if (isFill(x, y)) { if (first < 0) first = x; last = x; }
    let from = -1; let to = -1;
    for (let x = first + 1; first >= 0 && x < last; x++) if (!isFill(x, y)) { if (from < 0) from = x; to = x; }
    if (from >= 0) rows.push([y, from, to]);
  }
  if (!rows.length) throw new RangeError(`no label inside a fill in ${JSON.stringify(box)}`);
  return { ...runsOf(rows), page: fill };
}

/**
 * A tile's title and subtitle scales in `now` against `base`, where each
 * was one line: the runs split between the two where the title's scale over
 * the subtitle's is nearest `ratio` (1 here: one scale for both), each the
 * part's ink widths added up over its width at one line. A wrong split
 * moves a whole line from one to the other, a third or more of either.
 */
function tileScales(base, now, ratio = 1) {
  if (base.runs.length !== 2) throw new RangeError(`the tile at 16 px in ${base.runs.length} lines, not 2`);
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  let best = null;
  for (let k = 1; k < now.runs.length; k++) {
    const title = sum(now.widths.slice(0, k)) / base.widths[0];
    const subtitle = sum(now.widths.slice(k)) / base.widths[1];
    const off = Math.abs(Math.log(title / subtitle / ratio));
    if (!best || off < best.off) best = { off, title, subtitle };
  }
  if (!best) throw new RangeError(`the tile in ${now.runs.length} lines`);
  return { title: best.title, subtitle: best.subtitle };
}

/**
 * The scale each of `slug`'s parts is drawn at in `now` against `base`
 * (captures by element name, at 16 px and at the size judged): its ink
 * widths added up over the same at 16 px. A width is hundreds of pixels at
 * this device pixel ratio, where a height is a few tens (a pixel 2 to 4%).
 * Width counts each line's ink from its first pixel to its last: a space
 * lost where a line wraps, and letter spacing, which the text scale does
 * not scale, make it a few percent less than the scale; the bands
 * (WEB_BANDS) are calibrated from captures, so that holds the same at every
 * size judged.
 */
function scalesOf(slug, base, now) {
  if (slug === 'good-cupertino' || slug === 'bad-tile') return tileScales(base.tile, now.tile);
  if (slug === 'good-rich' || slug === 'bad-fitted') {
    if (slug === 'bad-fitted') return { arrival: now.arrival.width / base.arrival.width };
    const [a0, t0] = spanWidths(base.arrival);
    const [a, t] = spanWidths(now.arrival);
    return { Arrives: a / a0, Tuesday: t / t0 };
  }
  const out = {};
  for (const n of ['title', 'detail', 'count']) if (now[n]) out[n] = now[n].width / base[n].width;
  if (now.button) out.button = labelInk(now.button).width / labelInk(base.button).width;
  return out;
}

/**
 * Each part's band of scales, by the root size judged: from the captures
 * of the probe (docs/evidence/probes/v05/neighbours_web.txt), each edge
 * halfway between the scale measured at the size judged and the one
 * measured at its neighbour: 28 and 36 px for 32 px; for bad-clamped's
 * clamp at 1.3, Chromium's Large and Very Large, 20 px (bad-clamped's own
 * text below its clamp) and 24 px (good-material's, the same note
 * unclamped); for bad-fitted, only a top edge, halfway to good-rich's
 * arrival line at 20 px, the first size up. The spec, section 6, lists
 * each band and its margin.
 */
const WEB_BANDS = {
  'good-material title': [1.860, 2.104],
  'good-material detail': [1.800, 2.034],
  'good-material count': [1.847, 2.088],
  'good-material button': [1.850, 2.095],
  'good-cupertino title': [1.919, 2.179],
  'good-cupertino subtitle': [1.907, 2.171],
  'good-rich Arrives': [1.847, 2.085],
  'good-rich Tuesday': [1.859, 2.105],
  'bad-clamped title': [1.273, 1.396],
  'bad-clamped detail': [1.263, 1.382],
  'bad-clamped count': [1.267, 1.385],
  'bad-clamped button': [1.265, 1.386],
  'bad-fitted arrival': [0, 1.123],
};

const inBand = (m, [lo, hi]) => m >= lo && m <= hi;

/** A measure that failed: no ink in a text's box, no element, a label not read. */
class MeasureError extends Error {}

/** Whether `v` is a measurement: a finite number above 0. */
const isMeasured = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;

/**
 * `v`, refused (a MeasureError) unless it is a measurement (isMeasured): a
 * value that is NaN, infinite, 0 or less, or not a number is a measure that
 * failed, and every check here is false for NaN, so a control judged on it
 * would pass.
 */
function measured(v, what) {
  if (!isMeasured(v)) throw new MeasureError(`${what}: not measured (${v})`);
  return v;
}

/**
 * `r`, a reading (reading()), refused unless the description was found
 * once and both its element's height and its ink were measured: a control
 * that a witness must fail is judged only on a reading that was made.
 */
function measuredReading(r, what) {
  if (r?.found !== 1) throw new MeasureError(`${what}: the description found ${r?.found} times`);
  measured(r.description, `${what}: the description's height`);
  measured(r.width, `${what}: the description's ink width`);
  return r;
}

/**
 * `read()`, a witness, where a reading not yet made (a MeasureError) is
 * "not yet": for expect.poll's waits only, each followed by the witness
 * again outside it, which refuses such a reading.
 */
function notYet(read) {
  return async () => {
    try {
      return await read();
    } catch (e) {
      if (e instanceof MeasureError) return false;
      throw e;
    }
  };
}

/**
 * Logs every scale of `slug`'s parts in `caps` (captures by root size, 16
 * the base), then asserts each part in its band at `target`, and, the
 * negative controls, each part of each capture in `neighbours` (by root
 * size; `from` gives another example's captures for a size, { slug, caps },
 * read through `slug`'s own measure) outside it.
 */
function expectScales(slug, caps, target, neighbours, from = {}, bands = WEB_BANDS, madeUp = false) {
  const scales = scalesAt(slug, caps, target, neighbours, from);
  for (const part of Object.keys(scales[target])) {
    const band = bands[`${slug} ${part}`];
    const seen = [target, ...neighbours].map((px) => `${scales[px][part]?.toFixed(4)} at ${px}px${from[px] ? ` (${from[px].slug})` : ''}`);
    // Made-up captures log under another name, kept out of the probe's
    // scale lines (bands.py.txt reads "V05 web scale").
    console.log(`V05 web ${madeUp ? 'made-up ' : ''}scale ${slug} ${part}: ${seen.join(', ')}; band at ${target}px ${JSON.stringify(band)}`);
  }
  expect(scaleProblems(slug, target, neighbours, scales, bands), `${slug} at ${target}px and its neighbours`).toEqual([]);
}

/**
 * Each part's scale of `slug` at `target` and at each of `neighbours`
 * (`from` gives another example's captures for a size), each against its
 * capture at 16 px. Throws if a capture is missing or a part's measure
 * fails (a label that cannot be read, a line that cannot be split): a
 * measure that failed fails the test.
 */
function scalesAt(slug, caps, target, neighbours, from = {}) {
  const scales = {};
  for (const px of [target, ...neighbours]) {
    const c = from[px]?.caps ?? caps;
    if (!c[16] || !c[px]) throw new MeasureError(`${slug}: no capture at ${px}px`);
    scales[px] = scalesOf(slug, c[16], c[px]);
  }
  return scales;
}

/**
 * What is wrong with `scales` for `slug` at `target` against `bands`: each
 * part at `target` measured and in its band, and, the negative controls,
 * each part at each of `neighbours` measured and outside it. A part
 * missing at a neighbour, or one whose measure failed (NaN, 0 or less,
 * infinite, not a number), is a problem, never a control passed: inBand
 * is false for NaN, so a failed measure judged as a neighbour would
 * otherwise pass. Empty if all hold.
 */
function scaleProblems(slug, target, neighbours, scales, bands = WEB_BANDS) {
  const mine = scales[target];
  if (!mine || !Object.keys(mine).length) return [`${slug}: no part measured at ${target}px`];
  const problems = [];
  for (const [part, m] of Object.entries(mine)) {
    const band = bands[`${slug} ${part}`];
    if (!band) { problems.push(`no band for ${slug} ${part} at ${target}px`); continue; }
    if (!isMeasured(m)) { problems.push(`${slug} ${part} at ${target}px: not measured (${m})`); continue; }
    if (!inBand(m, band)) problems.push(`${slug} ${part} at ${target}px: ${m} not in ${JSON.stringify(band)}`);
    for (const px of neighbours) {
      const n = scales[px]?.[part];
      if (!isMeasured(n)) { problems.push(`${slug} ${part} at ${px}px, judged as ${target}px: not measured (${n})`); continue; }
      if (inBand(n, band)) problems.push(`${slug} ${part} at ${px}px, judged as ${target}px: ${n} must be outside ${JSON.stringify(band)}`);
    }
  }
  return problems;
}

/** The ink of `locator`'s element now, in a screenshot of the page at `dpr`. */
async function inkOfElement(page, locator, dpr = DPR) {
  await locator.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const box = await locator.boundingBox();
  if (!box) throw new RangeError('the element has no box on the screen');
  const s = decodePng(await page.screenshot());
  const px = { left: box.x * dpr, top: box.y * dpr, right: (box.x + box.width) * dpr, bottom: (box.y + box.height) * dpr };
  // Every element read here is a text: no ink in its box is a measure that
  // failed, never a text drawn at 0 (a control judged on it would pass).
  const ink = inkOf(s, px);
  if (!ink.runs.length) throw new MeasureError(`no ink in the element's box ${JSON.stringify(px)}`);
  measured(ink.width, 'the ink width of the element');
  measured(ink.tallest, 'the ink height of the element');
  // The screenshot and the box go with the ink, for whole's controls.
  return { ...ink, shot: s, box: px };
}

// --- The text size -----------------------------------------------------------------

const rootFont = (page) => page.evaluate(() => getComputedStyle(document.documentElement).fontSize);

/** Sets the root font size to `px` while the page runs, and checks it took. */
async function setRoot(page, px) {
  await page.evaluate((v) => { document.documentElement.style.fontSize = v; }, px === 16 ? '' : `${px}px`);
  await expect.poll(() => rootFont(page)).toBe(`${px}px`);
}

/** The description of `slug`'s screen, by its text. */
const description = (page, slug) => page.getByText(EXAMPLE_SCREENS[slug][1], { exact: true });

// Material's bodyLarge, the description's style, puts 0.5 logical pixels
// between letters, and the text scale does not scale it (Flutter scales a
// style's font size, not its letter spacing): measured, a 16 px line of
// 304 pixels at 1 is 588 at 32 px, 2 * (304 - 19.5) + 19.5, where 19.5 is
// its 39 gaps between letters.
const DESCRIPTION_LETTER_SPACING = 0.5;

/**
 * The description line's reading (textSizeReading in v05_vo_walks.js), and
 * its ink in a screenshot at the page's own device pixel ratio: `width`,
 * its lines' ink widths added up; `spacing`, the part of that width that is
 * letter spacing, which does not scale; and `ink`, the tallest run.
 */
async function reading(page, slug) {
  const text = EXAMPLE_SCREENS[slug][1];
  const r = await textSizeReading(page, text);
  if (r.found !== 1) return r;
  const dpr = await page.evaluate(() => devicePixelRatio);
  const ink = await inkOfElement(page, description(page, slug), dpr);
  return { ...r, ink: ink.tallest, width: ink.width, spacing: (text.length - 1) * DESCRIPTION_LETTER_SPACING * dpr };
}

// Each page's description ink width at 16 px, by slug: the calibration of
// the rendered witness (witness at 16 records it).
const BASE = new WeakMap();
const baseOf = (page, slug) => {
  const base = BASE.get(page)?.[slug];
  if (!base) throw new Error(`no 16 px capture of ${slug}'s description on this page to measure against`);
  return base;
};

// How far the scale drawn may be from the scale claimed: 5%. Root sizes
// 4 px apart differ by 12.5% or more at 32 px (28 px is 1.75, 36 px
// 2.25), so no neighbour's band meets 2's: 1.84 and 2.14 at their nearest,
// against 1.9 and 2.1. A line's ink is hundreds of pixels long, so a pixel
// at each end is under 1%; a space lost where the line wraps, about 2%.
const SCALE_BAND = 0.05;

/**
 * Whether a reading says the root font `px`. At 16: textSizeWitness, the
 * VoiceOver recording's (24 high within 2). Elsewhere: the root reads
 * `px`, and the scale the description is drawn at (drawnScale, against
 * its width at 16 px, `base`) is px / 16 within 5%. The rendered part is
 * what separates a neighbouring size; the root font alone is a setting
 * read back.
 */
function sizeWitness(r, px, base) {
  measuredReading(r, `the reading for ${px}px`);
  if (px === 16) return textSizeWitness(r);
  return r.rootFont === `${px}px` && drawnAt(r, base, px);
}

/** The scale the description is drawn at in `r`: its ink width less letter spacing, over the same at 16 px. */
const drawnScale = (r, base) => (r.width - r.spacing) / (base - r.spacing);

/**
 * Whether the description in `r` is drawn at px / 16, within SCALE_BAND.
 * A reading or a base that was not measured is refused (a MeasureError),
 * not "drawn at another size".
 */
function drawnAt(r, base, px) {
  const want = px / 16;
  measured(base - (r?.spacing ?? NaN), 'the description\'s ink width at 16 px, less its letter spacing');
  const drawn = measured(drawnScale(r, base), 'the description\'s drawn scale');
  return Math.abs(drawn - want) <= SCALE_BAND * want;
}

/** Waits for the witness of `px` on `slug`'s screen; at 16, records the description's ink. */
async function witness(page, slug, px) {
  const base = px === 16 ? undefined : baseOf(page, slug);
  await expect.poll(notYet(async () => sizeWitness(await reading(page, slug), px, base)), { timeout: 8000 }).toBe(true);
  const r = await reading(page, slug);
  expect(sizeWitness(r, px, base), `the witness of ${px}px held, and holds: ${JSON.stringify(r)}`).toBe(true);
  if (px === 16) BASE.set(page, { ...BASE.get(page), [slug]: r.width });
  console.log(`V05 web witness ${slug} at ${px}px: ${JSON.stringify(r)}${base ? `, drawn at ${drawnScale(r, base).toFixed(3)}` : ''}`);
}

/** Opens `slug` at the default size, witnessed; the size is put back after each test. */
async function openAt16(page, slug) {
  await open(page, slug);
  expect(await rootFont(page), 'the browser\'s default root font size').toBe('16px');
  await witness(page, slug, 16);
}

/**
 * Opens `slug` with the root font `px` set before any script runs (opened
 * at it), after a capture at 16 px on the same page to measure against.
 */
async function openedAt(page, slug, px) {
  await openAt16(page, slug);
  await page.route(/\/(index\.html)?(\?.*)?$/, async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace('<head>', `<head><style>html { font-size: ${px}px; }</style>`);
    await route.fulfill({ response, body });
  });
  await open(page, slug);
  await page.unroute(/\/(index\.html)?(\?.*)?$/);
  expect(await rootFont(page)).toBe(`${px}px`);
  await witness(page, slug, px);
}

test.afterEach(async ({ page }) => {
  // Put the root font size back, and check it: a page of its own per test,
  // so nothing outlives the test, but a size left changed would fail here.
  if (page.url().includes('/t/V05/')) {
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    const now = await rootFont(page);
    if (now !== '16px') {
      // A page opened at a size by its head's style sheet keeps it; the
      // next test gets a fresh page.
      expect(now).toMatch(/^\d+px$/);
    }
  }
});

const NOTE = [['title', 'Parcel delivered'], ['detail', 'Left with the neighbour at number 12.'], ['button', 'Track parcel'], ['count', 'Tracked: 0']];
const PARTS = {
  'good-material': NOTE,
  'good-cupertino': [['tile', 'Parcel delivered\nLeft with the neighbour at number 12.']],
  'good-rich': [['arrival', 'Arrives Tuesday']],
  'bad-clamped': NOTE,
  'bad-one-line': NOTE,
  'bad-fixed-height': NOTE,
  'bad-fitted': [['arrival', 'Arrives Tuesday']],
  'bad-tile': [['tile', 'Parcel delivered\nLeft with the neighbour at number 12.']],
};

// --- The measure and the witness on their own ---------------------------------------

test.describe('the measure', () => {
  test('the sampler refuses a pixel or a box outside the screenshot', () => {
    const s = shotOf(4, 3, () => 0xffffff);
    expect(s.at(3, 2)).toBe(0xffffff);
    for (const [x, y] of [[4, 0], [-1, 0], [0, 3], [0, -1], [4, 2], [1.5, 0]]) {
      expect(() => s.at(x, y), `(${x}, ${y})`).toThrow(RangeError);
    }
    // Positive controls: the whole screenshot, a box inside it, one pixel.
    for (const box of [{ left: 0, top: 0, right: 4, bottom: 3 }, { left: 1, top: 1, right: 3, bottom: 2 },
      { left: 3, top: 2, right: 4, bottom: 3 }]) {
      expect(inkOf(s, box).runs, JSON.stringify(box)).toEqual([]);
    }
    for (const box of [
      // Clipped by each edge: right, left, bottom, top.
      { left: 0, top: 0, right: 5, bottom: 3 }, { left: -1, top: 0, right: 2, bottom: 2 },
      { left: 0, top: 0, right: 4, bottom: 3.5 }, { left: 0, top: -0.5, right: 2, bottom: 2 },
      // Wholly beyond each edge.
      { left: 5, top: 0, right: 7, bottom: 2 }, { left: -3, top: 0, right: -1, bottom: 2 },
      { left: 0, top: 4, right: 2, bottom: 6 }, { left: 0, top: -3, right: 2, bottom: -1 },
      // Empty: no width, no height, inverted.
      { left: 1, top: 1, right: 1, bottom: 2 }, { left: 1, top: 1, right: 2, bottom: 1 },
      { left: 2, top: 2, right: 1, bottom: 1 },
      // Not a number, missing, or not finite.
      { left: NaN, top: 0, right: 2, bottom: 2 }, { top: 0, right: 2, bottom: 2 },
      { left: 0, top: 0, right: Infinity, bottom: 2 }]) {
      expect(() => inkOf(s, box), JSON.stringify(box)).toThrow(RangeError);
    }
    // Two lines of ink, rows 1 to 3 and 9 to 12, in a white 6 by 14 box.
    const ink = new Set([1, 2, 3, 9, 10, 11, 12]);
    const two = shotOf(6, 14, (x, y) => (x === 2 && ink.has(y) ? 0 : 0xffffff));
    const all = { left: 0, top: 0, right: 6, bottom: 14 };
    const twoInk = inkOf(two, all);
    expect([twoInk.runs, twoInk.tops, twoInk.widths]).toEqual([[3, 4], [1, 9], [1, 1]]);
    // A line taken away, and the lower half of one, through the same
    // measure; rows outside the box, or none, are refused.
    expect(inkOf(erased(two, all, 9, 13, twoInk.page), all).runs).toEqual([3]);
    expect(inkOf(erased(two, all, 11, 13, twoInk.page), all).runs).toEqual([3, 2]);
    for (const [from, to] of [[12, 15], [-1, 2], [3, 3], [1.5, 3]]) {
      expect(() => erased(two, all, from, to, twoInk.page), `${from} to ${to}`).toThrow(RangeError);
    }
  });

  // The part measures on made-up screenshots, as Android's and iOS's: a
  // line of two words split at its widest gap; a button's label read inside
  // its fill, where reading the whole box against the fill reads the page
  // round the button too (the control); a tile's runs split where its
  // title's and subtitle's scales agree.
  test('the part measures: a line split at its widest gap, a button\'s label inside its fill, a tile split where its scales agree', () => {
    const box = { left: 0, top: 0, right: 30, bottom: 10 };
    // Two words with a one-column seam inside each: x 2 to 7 and 12 to 19.
    const line = shotOf(30, 10, (x, y) => (((x >= 2 && x <= 7 && x !== 4 && y >= 2 && y <= 7)
      || (x >= 12 && x <= 19 && x !== 15 && y >= 1 && y <= 8)) ? 0 : 0xffffff));
    const c = { ...inkOf(line, box), shot: line, box };
    expect(spanWidths(c)).toEqual([6, 8]);
    expect(spanWidths({ ...c, runs: [5, 6], widths: [40, 50] })).toEqual([40, 50]);
    expect(() => spanWidths({ ...c, runs: [5, 6, 7], widths: [1, 2, 3] })).toThrow(RangeError);
    expect(() => splitAtWidestGap([3, 4, 5])).toThrow(RangeError);
    // A button: its fill rows 1 to 8, round at rows 1, 2, 7 and 8, and a
    // white label at x 3 to 26, rows 3 to 6, reaching into the round ends.
    const span = { 1: [4, 25], 8: [4, 25], 2: [2, 27], 7: [2, 27], 3: [1, 28], 4: [1, 28], 5: [1, 28], 6: [1, 28] };
    const button = shotOf(30, 10, (x, y) => {
      if (y >= 3 && y <= 6 && x >= 3 && x <= 26) return 0xffffff;
      return span[y] && x >= span[y][0] && x <= span[y][1] ? 0x515b92 : 0xfdf8ff;
    });
    const b = { ...inkOf(button, box), shot: button, box };
    expect(b.page).toBe(0x515b92);
    const label = labelInk(b);
    expect([label.runs, label.widths]).toEqual([[4], [24]]);
    expect([b.runs, b.widths]).toEqual([[10], [30]]);
    // A tile: one line of title, two of subtitle, each at 2; the other
    // split would give 4.5 and 0.75.
    expect(tileScales({ runs: [10, 10], widths: [100, 200] }, { runs: [20, 20, 20], widths: [200, 250, 150] })).toEqual({ title: 2, subtitle: 2 });
  });

  // No control passes because a measure failed. A valid capture at the
  // size claimed, with a neighbour's capture whose part cannot be measured
  // (a button whose label cannot be read), fails the scale check through
  // the same path as the browser tests (scalesAt, then scaleProblems);
  // the same neighbour with a readable label passes it (the positive
  // control). Each value a failed measure could leave (NaN, 0, less than
  // 0, infinite, null, undefined, not a number) is a problem, at the
  // neighbour and at the size claimed; and each witness refuses a reading
  // that was not made, where it would otherwise say "not this size".
  test('a neighbour whose part cannot be measured fails the scale check, and no witness passes a control on a failed reading', () => {
    const box = { left: 0, top: 0, right: 30, bottom: 10 };
    const span = { 1: [4, 25], 8: [4, 25], 2: [2, 27], 7: [2, 27], 3: [1, 28], 4: [1, 28], 5: [1, 28], 6: [1, 28] };
    const button = (label) => {
      const s = shotOf(30, 10, (x, y) => {
        if (label && y >= 3 && y <= 6 && x >= label[0] && x <= label[1]) return 0xffffff;
        return span[y] && x >= span[y][0] && x <= span[y][1] ? 0x515b92 : 0xfdf8ff;
      });
      return { ...inkOf(s, box), shot: s, box };
    };
    const whole = button([3, 26]);
    const narrow = button([9, 20]);
    const blank = button(null);
    expect(() => labelInk(blank)).toThrow(RangeError);
    const bands = { 'good-material button': [0.9, 1.1] };
    const caps = (neighbour) => ({ 16: { button: whole }, 32: { button: whole }, 28: { button: neighbour } });
    // The positive control: the label read at both, 24 and 12 wide.
    expect(scaleProblems('good-material', 32, [28], scalesAt('good-material', caps(narrow), 32, [28]), bands)).toEqual([]);
    expect(() => expectScales('good-material', caps(narrow), 32, [28], {}, bands, true)).not.toThrow();
    // The neighbour's label cannot be read: the check fails.
    expect(() => scalesAt('good-material', caps(blank), 32, [28])).toThrow(RangeError);
    expect(() => expectScales('good-material', caps(blank), 32, [28], {}, bands, true)).toThrow();
    // A missing capture fails too.
    expect(() => scalesAt('good-material', { 16: { button: whole }, 32: { button: whole } }, 32, [28])).toThrow(MeasureError);
    // Every value a failed measure could leave.
    for (const bad of [NaN, 0, -0.5, Infinity, -Infinity, null, undefined, '1.0']) {
      for (const scales of [{ 32: { button: 1 }, 28: { button: bad } }, { 32: { button: bad }, 28: { button: 0.5 } }]) {
        expect(scaleProblems('good-material', 32, [28], scales, bands), `${bad} in ${JSON.stringify(scales)}`).not.toEqual([]);
      }
    }
    expect(scaleProblems('good-material', 32, [28], { 32: { button: 1 }, 28: {} }, bands), 'missing at the neighbour').not.toEqual([]);
    expect(scaleProblems('good-material', 32, [28], { 32: { title: 1 }, 28: { title: 0.5 } }, bands), 'no band').not.toEqual([]);
    expect(scaleProblems('good-material', 32, [28], { 32: {} }, bands), 'nothing at the size claimed').not.toEqual([]);
    expect(scaleProblems('good-material', 32, [28], { 32: { button: 1 }, 28: { button: 0.5 } }, bands)).toEqual([]);
    // inBand alone is false for NaN: the reason the measure is checked first.
    expect(inBand(NaN, [0.9, 1.1])).toBe(false);
    // The witnesses: a reading not made is refused, where each would say
    // false, and a control judged on it would pass.
    const made = { rootFont: '32px', found: 1, description: 48, ink: 40, width: 569, spacing: 39 };
    expect(sizeWitness(made, 32, 304)).toBe(true);
    for (const r of [{ ...made, found: 0, description: null, width: undefined }, { ...made, width: 0 }, { ...made, width: NaN },
      { ...made, description: null }, undefined]) {
      expect(() => sizeWitness(r, 32, 304), JSON.stringify(r)).toThrow(MeasureError);
      expect(() => sizeWitness(r && { ...r, rootFont: '16px' }, 16), JSON.stringify(r)).toThrow(MeasureError);
    }
    expect(() => sizeWitness(made, 32, 0)).toThrow(MeasureError);
    expect(() => sizeWitness(made, 32, undefined)).toThrow(MeasureError);
    expect(() => measuredReading({ ...made, found: 2 }, 'two')).toThrow(MeasureError);
    // A poll's "not yet" is only a MeasureError; anything else still throws.
    return Promise.all([
      expect(notYet(() => sizeWitness({ ...made, width: 0 }, 32, 304))()).resolves.toBe(false),
      expect(notYet(() => { throw new RangeError('a real fault'); })()).rejects.toThrow(RangeError),
    ]);
  });

  // Each control is a real capture at another size with the root font's
  // reading held at the size claimed, so only the rendered check can fail
  // it: were that check deleted, the control would pass the witness and
  // this test would fail.
  test('the witness fails for a size that was not set, drawn at a neighbouring size', async ({ page }) => {
    const slug = 'good-material';
    await openAt16(page, slug);
    const base = baseOf(page, slug);
    const at16 = await reading(page, slug);
    expect(sizeWitness({ ...at16, rootFont: '32px' }, 32, base), `16 px said to be 32: ${JSON.stringify(at16)}`).toBe(false);
    // The neighbours of 16 px, Chromium's Small (12) and Large (20), against
    // the VoiceOver recording's witness, the root read as 16px.
    for (const px of [12, 20]) {
      await setRoot(page, px);
      await witness(page, slug, px);
      const r = await reading(page, slug);
      expect(textSizeWitness({ ...measuredReading(r, `${px} px`), rootFont: '16px' }), `${px} px said to be 16: ${JSON.stringify(r)}`).toBe(false);
    }
    // The neighbours of 32 px, each drawn and witnessed at its own size.
    for (const px of [24, 28, 36]) {
      await setRoot(page, px);
      await witness(page, slug, px);
      const r = await reading(page, slug);
      expect(sizeWitness({ ...r, rootFont: '32px' }, 32, base),
        `${px} px said to be 32: drawn at ${drawnScale(r, base).toFixed(3)}, ${JSON.stringify(r)}`).toBe(false);
    }
    await setRoot(page, 32);
    await witness(page, slug, 32);
    const at32 = await reading(page, slug);
    for (const px of [28, 36]) {
      expect(sizeWitness({ ...at32, rootFont: `${px}px` }, px, base), `32 px said to be ${px}: ${JSON.stringify(at32)}`).toBe(false);
    }
    // The VoiceOver spec's witness (textSizeWitness) fails at 32 px, also
    // with the root font's reading made 16 px: the line's height alone.
    expect(textSizeWitness(measuredReading(at32, '32 px'))).toBe(false);
    expect(textSizeWitness({ ...at32, rootFont: '16px' })).toBe(false);
    await setRoot(page, 16);
    await witness(page, slug, 16);
  });

  // PNGs made here: chunks with their CRCs, and rows filtered by the
  // standard's own predictors, written out here (not the reader's code).
  const chunk = (kind, body, crc) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(body.length, 0);
    head.write(kind, 4, 'latin1');
    const tail = Buffer.alloc(4);
    tail.writeUInt32BE(crc ?? zlib.crc32(Buffer.concat([head.subarray(4), body])), 0);
    return Buffer.concat([head, body, tail]);
  };
  const ihdrOf = ({ w = 2, h = 2, depth = 8, colour = 2, compression = 0, filter = 0, interlace = 0 } = {}) => {
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w, 0);
    ihdr.writeUInt32BE(h, 4);
    ihdr.set([depth, colour, compression, filter, interlace], 8);
    return ihdr;
  };
  /** `rows` of bytes (bpp bytes a pixel), each written with its filter type in `filters`. */
  const filtered = (rows, filters, bpp) => Buffer.concat(rows.map((row, y) => {
    const f = filters[y];
    const up = y > 0 ? rows[y - 1] : row.map(() => 0);
    const enc = row.map((v, x) => {
      const a = x >= bpp ? row[x - bpp] : 0;
      const b = up[x];
      const c = x >= bpp ? up[x - bpp] : 0;
      const pa = Math.abs(b - c); const pb = Math.abs(a - c); const pc = Math.abs(a + b - 2 * c);
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      const pred = [0, a, b, (a + b) >> 1, paeth][f];
      return (v - pred) & 255;
    });
    return Buffer.from([f, ...enc]);
  }));
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const pngOf = (ihdr, raw, extra = {}) => Buffer.concat([
    extra.signature ?? sig, chunk('IHDR', ihdr), ...(extra.before ?? []),
    ...(extra.idat ?? [chunk('IDAT', zlib.deflateSync(raw))]), ...(extra.after ?? []),
    ...(extra.end ?? [chunk('IEND', Buffer.alloc(0))]), extra.trailing ?? Buffer.alloc(0)]);

  test('the PNG reader reads every filter type, and refuses a malformed or unsupported file, naming what is wrong', async ({ page }) => {
    // Positive controls: a 3 by 5 RGB image and its RGBA twin, every row
    // filtered by a different type (0 None, 1 Sub, 2 Up, 3 Average, 4 Paeth).
    const pixels = [
      [0x102030, 0xf0e0d0, 0x7f8081], [0x000000, 0xffffff, 0x123456], [0xfedcba, 0x010203, 0x808080],
      [0x55aa55, 0xaa55aa, 0x0f0f0f], [0xc0ffee, 0xbada55, 0x00ff00]];
    const bytes = (bpp) => pixels.map((row) => row.flatMap((p) => [(p >> 16) & 255, (p >> 8) & 255, p & 255, ...(bpp === 4 ? [200] : [])]));
    for (const [colour, bpp] of [[2, 3], [6, 4]]) {
      const img = decodePng(pngOf(ihdrOf({ w: 3, h: 5, colour }), filtered(bytes(bpp), [0, 1, 2, 3, 4], bpp)));
      const read = [...Array(5)].map((_, y) => [...Array(3)].map((__, x) => img.at(x, y)));
      expect(read, `colour type ${colour}`).toEqual(pixels);
    }
    // And Chromium's own PNG encoder: a page of known colours.
    await page.setViewportSize({ width: 40, height: 20 });
    await page.setContent('<body style="margin:0"><div style="display:flex">'
      + '<div style="width:20px;height:20px;background:#123456"></div><div style="width:20px;height:20px;background:#fedcba"></div></div>');
    const real = decodePng(await page.screenshot());
    expect([real.width, real.height]).toEqual([80, 40]);
    expect([real.at(5, 5), real.at(75, 35)]).toEqual([0x123456, 0xfedcba]);

    const ok = ihdrOf();
    const raw = Buffer.alloc(2 * 7); // two rows: filter 0, then 2 RGB pixels
    const bad = [
      ['a wrong signature', pngOf(ok, raw, { signature: Buffer.from([137, 80, 78, 71, 13, 10, 26, 0]) }), 'the signature is wrong'],
      ['no signature at all', Buffer.from([137, 80]), 'the signature is wrong'],
      ['a chunk cut short', pngOf(ok, raw).subarray(0, 8 + 25 + 10), 'cut short'],
      ['a chunk running past the file', pngOf(ok, raw).subarray(0, 8 + 25 + 14), 'past the file'],
      ['a CRC that does not match', Buffer.concat([sig, chunk('IHDR', ok, 1234), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]), 'fails its CRC'],
      ['IHDR not first', Buffer.concat([sig, chunk('tEXt', Buffer.from('a')), chunk('IHDR', ok), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]), 'not IHDR'],
      ['IHDR of 12 bytes', Buffer.concat([sig, chunk('IHDR', ok.subarray(0, 12)), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]), 'IHDR is 12 bytes'],
      ['a second IHDR', pngOf(ok, raw, { before: [chunk('IHDR', ok)] }), 'a second IHDR'],
      ['no pixels: 0 wide', pngOf(ihdrOf({ w: 0 }), Buffer.alloc(2)), 'the image is 0 by 2'],
      ['compression method 1', pngOf(ihdrOf({ compression: 1 }), raw), 'compression method 1'],
      ['filter method 1', pngOf(ihdrOf({ filter: 1 }), raw), 'filter method 1'],
      ['interlace method 1', pngOf(ihdrOf({ interlace: 1 }), raw), 'interlace method 1'],
      ['bit depth 16', pngOf(ihdrOf({ depth: 16 }), raw), 'bit depth 16'],
      ['colour type 0, greyscale', pngOf(ihdrOf({ colour: 0 }), raw), 'colour type 0 (greyscale)'],
      ['colour type 3, palette', pngOf(ihdrOf({ colour: 3 }), raw), 'colour type 3 (palette)'],
      ['colour type 4', pngOf(ihdrOf({ colour: 4 }), raw), 'colour type 4 (greyscale with alpha)'],
      ['colour type 5', pngOf(ihdrOf({ colour: 5 }), raw), 'colour type 5 (not a PNG colour type)'],
      ['no IDAT', pngOf(ok, raw, { idat: [] }), 'no IDAT'],
      ['IDAT chunks that are not one run', pngOf(ok, raw, {
        idat: [chunk('IDAT', zlib.deflateSync(raw).subarray(0, 4)), chunk('tEXt', Buffer.from('a')), chunk('IDAT', zlib.deflateSync(raw).subarray(4))],
      }), 'not one run'],
      ['an unknown critical chunk', pngOf(ok, raw, { after: [chunk('ABCD', Buffer.alloc(1))] }), 'critical chunk'],
      ['no IEND', pngOf(ok, raw, { end: [] }), 'no IEND'],
      ['IEND not empty', pngOf(ok, raw, { end: [chunk('IEND', Buffer.alloc(1))] }), 'IEND is 1 bytes'],
      ['bytes after IEND', pngOf(ok, raw, { trailing: Buffer.alloc(3) }), '3 bytes after IEND'],
      ['pixel data that does not inflate', pngOf(ok, raw, { idat: [chunk('IDAT', Buffer.from([1, 2, 3]))] }), 'does not inflate'],
      // The finding: one pixel's data under a header of two, which read
      // the second pixel as black.
      ['one pixel short', pngOf(ihdrOf({ w: 2, h: 1 }), Buffer.from([0, 1, 2, 3])), 'inflates to 4 bytes, not 7'],
      ['a byte too many', pngOf(ok, Buffer.alloc(15)), 'inflates to 15 bytes, not 14'],
      ['filter type 5', pngOf(ok, Buffer.from([0, 1, 2, 3, 4, 5, 6, 5, 1, 2, 3, 4, 5, 6])), 'row 1 has filter type 5'],
    ];
    for (const [what, buffer, message] of bad) {
      expect(() => decodePng(buffer), what).toThrow(PngError);
      expect(() => decodePng(buffer), what).toThrow(message);
    }
    // Each malformed file is one change from a good one: the good one reads.
    expect(decodePng(pngOf(ok, raw)).at(1, 1)).toBe(0);
  });
});

test.describe('the VoiceOver recording\'s witness of the default size', () => {
  // The VoiceOver config's pages are Playwright's desktop ones, 1280 by 720
  // at 1: the witness must hold on every example's screen there, or a
  // recording could not start.
  test.use({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  for (const slug of Object.keys(EXAMPLE_SCREENS)) {
    test(`${slug}: textSizeWitness holds at 16 px and fails at 32 px`, async ({ page }) => {
      await open(page, slug);
      const at16 = await reading(page, slug);
      expect(textSizeWitness(at16), JSON.stringify(at16)).toBe(true);
      await witness(page, slug, 16);
      await setRoot(page, 32);
      // Once the line is drawn at 32 px (twice its ink at 16 px), the
      // witness of 16 px fails, also with the root's reading made 16px.
      await witness(page, slug, 32);
      const at32 = await reading(page, slug);
      expect(textSizeWitness(measuredReading(at32, `${slug} at 32 px`)), JSON.stringify(at32)).toBe(false);
      expect(textSizeWitness({ ...at32, rootFont: '16px' }), JSON.stringify(at32)).toBe(false);
      await setRoot(page, 16);
      await expect.poll(notYet(async () => textSizeWitness(await reading(page, slug))), { timeout: 8000 }).toBe(true);
    });
  }
});

// --- The tree ----------------------------------------------------------------------

test.describe('what each example gives the accessibility tree, at 16 px and at 32 px', () => {
  for (const [slug, parts] of Object.entries(PARTS)) {
    test(`${slug}: each part one element with its whole text, at both sizes`, async ({ page }) => {
      await openAt16(page, slug);
      for (const px of [16, 32]) {
        if (px === 32) {
          await setRoot(page, 32);
          await witness(page, slug, 32);
        }
        const ids = await page.locator(`[flt-semantics-identifier^="v05-${slug}-"]`).evaluateAll(
          (els) => els.map((e) => e.getAttribute('flt-semantics-identifier')));
        expect(ids, `${px}px: the parts, in order, and nothing else`).toEqual(parts.map(([name]) => `v05-${slug}-${name}`));
        for (const [name, label] of parts) {
          const el = part(page, slug, name);
          if (name === 'button') {
            await expect(el).toHaveRole('button');
            await expect(el).toHaveAccessibleName(label);
          } else {
            await expect(el).toHaveText(label, { useInnerText: true });
          }
        }
        await expect(page.getByRole('button')).toHaveCount(parts.some(([n]) => n === 'button') ? 2 : 1);
      }
    });
  }

  // The principal's decision of 2026-12-03 on "end of group" (V03's, in
  // v05_vo_walks.js as END_OF_GROUP) applies only where the example's last
  // element is inside a group on the web: the examples marked
  // (GROUP_END_EXAMPLES) are exactly those whose last part has a
  // role="group" ancestor.
  test('the examples marked for "end of group" are those whose last element is inside a group', async ({ page }) => {
    const inGroup = [];
    for (const [slug, parts] of Object.entries(PARTS)) {
      const [name] = parts.at(-1);
      await openAt16(page, slug);
      const found = await page.evaluate((id) => {
        const matches = document.querySelectorAll(`[flt-semantics-identifier="${id}"]`);
        if (matches.length !== 1) return `found ${matches.length}`;
        return matches[0].parentElement?.closest('[role="group"]') != null;
      }, `v05-${slug}-${name}`);
      expect(typeof found, `${slug}: ${found}`).toBe('boolean');
      if (found) inGroup.push(slug);
    }
    expect(inGroup.sort()).toEqual([...GROUP_END_EXAMPLES].sort());
  });
});

// --- Pixels at 16 px and at 32 px, and the sizes next to them -------------------------------

/**
 * Opens `slug` at 16 px and reads each of `names`' ink, then sets each root
 * size of `sizes` in turn (each witnessed) and reads them again: captures
 * by size, 16 among them.
 */
async function atSizes(page, slug, names, sizes) {
  await openAt16(page, slug);
  const caps = { 16: {} };
  for (const n of names) caps[16][n] = await inkOfElement(page, part(page, slug, n));
  for (const px of sizes) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await setRoot(page, px);
    await witness(page, slug, px);
    caps[px] = {};
    for (const n of names) caps[px][n] = await inkOfElement(page, part(page, slug, n));
  }
  for (const n of names) {
    console.log(`V05 web ${slug} ${n}: ${[16, ...sizes].map((px) => `runs ${caps[px][n].runs} widths ${caps[px][n].widths} at ${px}px`).join('; ')}`);
  }
  return caps;
}

/** Opens `slug` at 16 px, reads each part's ink, sets 32 px (witnessed), reads again: [at 16, at 32] by part. */
async function grown(page, slug, names) {
  const caps = await atSizes(page, slug, names, [32]);
  return Object.fromEntries(names.map((n) => [n, [caps[16][n], caps[32][n]]]));
}

const NOTE_NAMES = ['title', 'detail', 'button', 'count'];

test.describe('what each text is drawn at, from the pixels, at 16 px, at 32 px, and at the sizes next to them', () => {
  // Up to five sizes witnessed and read, on up to two pages a test.
  test.describe.configure({ timeout: 120_000 });

  // Each good example: every part drawn at 32 px's scale and whole there;
  // the negative controls are its real captures at 28 and 36 px, each part
  // judged as 32 px (outside its band), and its capture at 32 px with each
  // line painted out, or its lower half (not whole).
  test('good-material: each part drawn at 32 px\'s scale, not 28 or 36 px\'s, and whole; the detail wraps', async ({ page }) => {
    const caps = await atSizes(page, 'good-material', NOTE_NAMES, [28, 36, 32]);
    expectScales('good-material', caps, 32, [28, 36]);
    expect(caps[32].detail.runs.length).toBeGreaterThanOrEqual(2);
    for (const n of ['title', 'detail']) expectWholeAndControls(caps[32][n], onePart(n, caps[16][n], 2), `good-material ${n}`);
  });

  test('good-cupertino: the title and the subtitle drawn at 32 px\'s scale, not 28 or 36 px\'s, and whole; the subtitle wraps', async ({ page }) => {
    const caps = await atSizes(page, 'good-cupertino', ['tile'], [28, 36, 32]);
    expectScales('good-cupertino', caps, 32, [28, 36]);
    const tile = [caps[16].tile, caps[32].tile];
    expect(tile[0].runs.length, 'one line each at 16 px').toBe(2);
    expect(tile[1].runs.length).toBeGreaterThanOrEqual(3);
    // The title's and subtitle's line limits are 10 and 20: six lines of
    // ink in all leaves each at most five, half the title's limit or less
    // (the spec, section 5, Decisions).
    expect(tile[1].runs.length, `at most six lines in all at 32 px: ${tile[1].runs.length}`).toBeLessThanOrEqual(6);
    expectWholeAndControls(tile[1], tileParts(tile[0], 2), 'good-cupertino tile');
  });

  test('good-rich: each span drawn at 32 px\'s scale, not 28 or 36 px\'s, and the line whole', async ({ page }) => {
    const caps = await atSizes(page, 'good-rich', ['arrival'], [28, 36, 32]);
    expectScales('good-rich', caps, 32, [28, 36]);
    // A line of the smaller span alone is about half the line's height:
    // any line may be that low, but the last, which holds the larger.
    expectWholeAndControls(caps[32].arrival, onePart('arrival', caps[16].arrival, 2, { minLine: 0.4, lastMin: 0.65 }), 'good-rich arrival');
  });

  // The clamp at 1.3: each part drawn at 1.3 at 32 px. Its neighbours are
  // Chromium's Large and Very Large text sizes, 20 px (1.25: bad-clamped's
  // own note, below its clamp) and 24 px (1.5: good-material's note, the
  // same texts unclamped; bad-clamped's is clamped there).
  test('bad-clamped: each part stops at 1.3, not drawn at 20 or 24 px\'s scale', async ({ page }) => {
    const caps = await atSizes(page, 'bad-clamped', NOTE_NAMES, [20, 32]);
    const good = await atSizes(page, 'good-material', NOTE_NAMES, [24]);
    expectScales('bad-clamped', caps, 32, [20, 24], { 24: { slug: 'good-material', caps: good } });
  });

  // Not growing: its line at most the top of its band at 32 px; the
  // negative control is good-rich's arrival line at 20 px, the first size
  // up, through the same measure.
  test('bad-fitted: the arrival line does not grow; good-rich\'s at the first size up does', async ({ page }) => {
    const caps = await atSizes(page, 'bad-fitted', ['arrival'], [32]);
    const rich = await atSizes(page, 'good-rich', ['arrival'], [20]);
    expectScales('bad-fitted', caps, 32, [20], { 20: { slug: 'good-rich', caps: rich } });
  });

  // Each cut example against its good counterpart through the same measure
  // (the positive control): the counterpart's line wraps at 32 px, this
  // one's is one run. Drawn at the larger size: its line as high as the
  // counterpart's first line at 32 px; its own line at 16 px is not.
  test('bad-one-line: the detail is one line at 32 px, where good-material\'s wraps', async ({ page }) => {
    const good = (await grown(page, 'good-material', ['detail'])).detail;
    expect(good[1].runs.length).toBeGreaterThanOrEqual(2);
    const bad = (await grown(page, 'bad-one-line', ['detail'])).detail;
    expect(bad[0].runs.length).toBe(1);
    expect(bad[1].runs.length).toBe(1);
    const large = (ink) => ink.tallest >= 0.95 * good[1].runs[0];
    expect(large(bad[1]), `drawn at the larger size: ${bad[1].tallest} against ${good[1].runs[0]}`).toBe(true);
    expect(large(bad[0]), `its line at 16 px is not: ${bad[0].tallest}`).toBe(false);
  });

  // Clipped: one run, lower than a whole line at 32 px, in a box 20 high;
  // drawn at 32 px, its first line's ink as wide as good-material's first
  // line there (the same words), within 1%. Its own line at 16 px, unclipped
  // and one line, passes the height check but not the width.
  test('bad-fixed-height: the detail is clipped to its box at 32 px', async ({ page }) => {
    const good = (await grown(page, 'good-material', ['detail'])).detail;
    const bad = (await grown(page, 'bad-fixed-height', ['detail'])).detail;
    expect(bad[1].runs.length).toBe(1);
    expect(bad[1].tallest, `clipped: ${bad[1].tallest} against ${good[1].runs[0]}`).toBeLessThan(0.9 * good[1].runs[0]);
    const as32 = (ink) => Math.abs(ink.widths[0] - good[1].widths[0]) <= 0.01 * good[1].widths[0];
    expect(as32(bad[1]), `drawn at 32 px: ${bad[1].widths[0]} against ${good[1].widths[0]}`).toBe(true);
    expect(as32(bad[0]), `its line at 16 px is not: ${bad[0].widths[0]}`).toBe(false);
    const box = await part(page, 'bad-fixed-height', 'detail').boundingBox();
    expect(Math.abs(box.height - 20), `its box is 20 high: ${box.height}`).toBeLessThanOrEqual(1);
    // good-material's detail's box at 32 px, which grows with its text, is not.
    const goodHigh = (good[1].box.bottom - good[1].box.top) / DPR;
    expect(Math.abs(goodHigh - 20), `good-material's detail's box at 32 px: ${goodHigh}`).toBeGreaterThan(1);
  });

  // Cut: the title and the subtitle one line each at 32 px. Drawn at 32 px:
  // its title in good-cupertino's title band (whose neighbours fail it in
  // good-cupertino's test); its own tile at 16 px, also two lines, is not.
  test('bad-tile: the subtitle is one line at 32 px, where good-cupertino\'s wraps', async ({ page }) => {
    const good = (await grown(page, 'good-cupertino', ['tile'])).tile;
    expect(good[1].runs.length).toBeGreaterThanOrEqual(3);
    const bad = (await grown(page, 'bad-tile', ['tile'])).tile;
    expect(bad[1].runs.length, 'title and subtitle, one line each').toBe(2);
    const band = WEB_BANDS['good-cupertino title'];
    const title = (ink) => measured(ink.widths[0] / bad[0].widths[0], `bad-tile's title in ${JSON.stringify(ink.widths)}`);
    expect(inBand(title(bad[1]), band), `its title drawn at 32 px: ${title(bad[1])} in ${band}`).toBe(true);
    expect(inBand(title(bad[0]), band), 'its title at 16 px is not').toBe(false);
  });

  // Opened at 32 px, against changed to it: the same lines of the same
  // heights and widths; changed to 28 px gives others (the control). And
  // bad-clamped opened at 32 px: its detail in its clamp's band.
  test('opened at 32 px: good-material\'s detail is drawn as when changed to it', async ({ page }) => {
    const live = await atSizes(page, 'good-material', ['detail'], [28, 32]);
    const same = (a, b) => JSON.stringify([a.runs, a.widths]) === JSON.stringify([b.runs, b.widths]);
    await openedAt(page, 'good-material', 32);
    const opened = await inkOfElement(page, part(page, 'good-material', 'detail'));
    expect(same(opened, live[32].detail), `${JSON.stringify(opened.runs)} ${JSON.stringify(opened.widths)}`).toBe(true);
    expect(same(live[28].detail, live[32].detail), 'changed to 28 px, it is not').toBe(false);
    const clampedBase = await atSizes(page, 'bad-clamped', ['detail'], []);
    await openedAt(page, 'bad-clamped', 32);
    const clamped = await inkOfElement(page, part(page, 'bad-clamped', 'detail'));
    const m = clamped.width / clampedBase[16].detail.width;
    expect(inBand(m, WEB_BANDS['bad-clamped detail']), `bad-clamped's detail opened at 32 px: ${m}`).toBe(true);
  });

  test('the button counts at 32 px', async ({ page }) => {
    for (const slug of ['good-material', 'bad-clamped']) {
      await openAt16(page, slug);
      await setRoot(page, 32);
      await witness(page, slug, 32);
      await expect(part(page, slug, 'count')).toHaveText('Tracked: 0', { useInnerText: true });
      await part(page, slug, 'button').click();
      await expect(part(page, slug, 'count')).toHaveText('Tracked: 1', { useInnerText: true });
    }
  });
});

// --- 200% zoom, as the page sees it -------------------------------------------------------

test.describe('200% zoom, as the page sees it', () => {
  /**
   * A page of `slug` at `zoom` percent of a window 1280 by 800: a viewport
   * of 1280 by 800 CSS pixels over zoom / 100, at a device pixel ratio of
   * zoom / 100 (640 by 400 at 2 for 200%).
   */
  async function zoomed(browser, slug, zoom) {
    const context = await browser.newContext({
      baseURL: test.info().project.use.baseURL,
      viewport: { width: Math.round(128000 / zoom), height: Math.round(80000 / zoom) },
      deviceScaleFactor: zoom / 100,
    });
    const page = await context.newPage();
    await open(page, slug);
    expect(await rootFont(page)).toBe('16px');
    return { context, page };
  }

  /**
   * The witness of a zoom: the page's own size, and the description's ink
   * in screenshot pixels: its tallest run, and its width (one line here, at
   * every zoom tried: 640 CSS pixels and more hold it).
   */
  async function zoomReading(page, slug) {
    const seen = await page.evaluate(() => ({ dpr: devicePixelRatio, width: innerWidth }));
    const ink = await inkOfElement(page, page.getByText(EXAMPLE_SCREENS[slug][1], { exact: true }), seen.dpr);
    return { ...seen, ink: ink.tallest, inkWidth: ink.width, lines: ink.runs.length };
  }

  // Whether a reading `r` is of `zoom` percent, against the description's
  // ink width at 100% (`base`): the page's size, and the description drawn
  // in one line at zoom / 100 times as many pixels, within 5%. Zoom scales
  // letter spacing with the rest, so the width needs no correction. Chrome's
  // zoom steps next to 200% are 175% and 250%, 12.5% and 25% away.
  // A reading whose ink was not measured is refused, not "another zoom".
  const zoomWitness = (r, base, zoom) => {
    const drawn = measured(measured(r.inkWidth, 'the description\'s ink width') / measured(base, 'its width at 100%'), 'the zoom drawn');
    return r.dpr === zoom / 100 && r.width === Math.round(128000 / zoom) && r.lines === 1
      && Math.abs(drawn - zoom / 100) <= 0.05 * (zoom / 100);
  };

  // Each control is a real capture at a neighbouring zoom with the page's
  // own size held at the zoom claimed, so only the rendered check can fail
  // it: were that check deleted, the control would pass the witness.
  test('the zoom witness fails for a zoom that was not set, drawn at a neighbouring zoom', async ({ browser }) => {
    const slug = 'good-material';
    const at100 = await zoomed(browser, slug, 100);
    const r100 = await zoomReading(at100.page, slug);
    await at100.context.close();
    expect(zoomWitness(r100, r100.inkWidth, 100), JSON.stringify(r100)).toBe(true);
    const as200 = { dpr: 2, width: 640 };
    expect(zoomWitness({ ...r100, ...as200 }, r100.inkWidth, 200), `100% said to be 200%: ${JSON.stringify(r100)}`).toBe(false);
    for (const zoom of [175, 200, 250]) {
      const at = await zoomed(browser, slug, zoom);
      const r = await zoomReading(at.page, slug);
      await at.context.close();
      console.log(`V05 web zoom witness ${slug} at ${zoom}%: ${JSON.stringify(r)}, drawn at ${(r.inkWidth / r100.inkWidth).toFixed(3)}`);
      expect(zoomWitness(r, r100.inkWidth, zoom), `its own witness at ${zoom}%: ${JSON.stringify(r)}`).toBe(true);
      if (zoom !== 200) {
        expect(zoomWitness({ ...r, ...as200 }, r100.inkWidth, 200), `${zoom}% said to be 200%: ${JSON.stringify(r)}`).toBe(false);
      }
    }
  });

  /**
   * What is wrong with a text's ink `ink` at 200% zoom against `at100`, its
   * ink at 100%, or null: every text, the clamped and the fitted included,
   * is drawn at twice as many pixels, in as many lines (zoom scales the
   * page, not the text scale, and the 640 CSS pixels left are wide enough
   * for each line here). Its ink width is twice its width at 100% within 5%
   * (175% and 250% zoom are 12.5% and 25% away); its height, a few tens of
   * pixels, twice within 10%.
   */
  const zoomProblem = (ink, at100) => {
    // Unmeasured ink is refused (a MeasureError), not "a problem found".
    const wide = measured(measured(ink.width, 'the ink width') / measured(at100.width, 'its width at 100%'), 'the width drawn');
    const high = measured(measured(ink.tallest, 'the ink height') / measured(at100.tallest, 'its height at 100%'), 'the height drawn');
    if (Math.abs(wide - 2) > 0.1) return `${ink.width} wide against ${at100.width}: ${wide.toFixed(3)} times`;
    if (Math.abs(high - 2) > 0.2) return `${ink.tallest} high against ${at100.tallest}: ${high.toFixed(3)} times`;
    if (ink.runs.length !== at100.runs.length) return `${ink.runs.length} lines against ${at100.runs.length}`;
    return null;
  };

  /** Each text part's ink of `slug` in a page at `zoom` percent, with the root font `px`. */
  async function zoomInks(browser, slug, zoom, px = 16) {
    const at = await zoomed(browser, slug, zoom);
    if (px !== 16) await setRoot(at.page, px);
    const r = await zoomReading(at.page, slug);
    const inks = {};
    for (const n of PARTS[slug].map(([name]) => name).filter((name) => name !== 'button' && name !== 'count')) {
      inks[n] = await inkOfElement(at.page, part(at.page, slug, n), zoom / 100);
    }
    await at.context.close();
    return { r, inks };
  }

  // The negative controls, for every example and every text: its real
  // capture at 175% zoom, and at 200% zoom with the root font at 32 px (the
  // text scale grown with the zoom), each through zoomProblem, which must
  // find a problem.
  test('every example: nothing grows in the text scale, everything in pixels, and no text is cut; not so at 175%, nor with the text scale grown', async ({ browser }) => {
    test.setTimeout(480_000);
    for (const slug of Object.keys(PARTS)) {
      const at100 = await zoomInks(browser, slug, 100);
      const r100 = at100.r;
      expect(zoomWitness(r100, r100.inkWidth, 100), JSON.stringify(r100)).toBe(true);
      expect(zoomWitness(r100, r100.inkWidth, 200), 'the witness fails at 100%').toBe(false);
      const at200 = await zoomInks(browser, slug, 200);
      expect(zoomWitness(at200.r, r100.inkWidth, 200), `${slug}: ${JSON.stringify(at200.r)} against ${r100.inkWidth}`).toBe(true);
      const at175 = await zoomInks(browser, slug, 175);
      const grownToo = await zoomInks(browser, slug, 200, 32);
      for (const [n, ink100] of Object.entries(at100.inks)) {
        const seen = [['200%', at200], ['175%', at175], ['200% at 32 px', grownToo]]
          .map(([what, z]) => `${z.inks[n].runs} (${z.inks[n].width} wide) at ${what}: ${zoomProblem(z.inks[n], ink100) ?? 'none'}`);
        console.log(`V05 web zoom ${slug} ${n}: runs ${ink100.runs} (${ink100.width} wide) at 100%; ${seen.join('; ')}`);
        expect(zoomProblem(at200.inks[n], ink100), `${slug} ${n} at 200%`).toBeNull();
        expect(zoomProblem(at175.inks[n], ink100), `${slug} ${n} at 175%, judged as 200%`).not.toBeNull();
        expect(zoomProblem(grownToo.inks[n], ink100), `${slug} ${n} at 200% with the text at 32 px`).not.toBeNull();
      }
    }
  });
});

test.describe('no stop the VoiceOver spec expects holds a "/", which the transcript rows split on', () => {
  test('the screens\' titles, descriptions and defects, and every expected stop', () => {
    for (const slug of Object.keys(EXAMPLE_SCREENS)) {
      for (const s of [...screenStops(slug), ...EXPECTED_STOPS[slug]]) expect(s.includes('/'), `${slug}: "${s}"`).toBe(false);
    }
  });
});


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
// S12's (web_tests/vo/s12_vo_walks.js on main), by way of V03's
// (web_tests/vo/v03_vo_walks.js, pull request 225), and so are the tests
// below, carried over from V03's web tree spec to V05's screens. V05's
// examples have one to four stops after the heading, and none is a
// switch; where S12's cases need a longer list with roles (a stop inserted
// after the second, one lost three from the end, a help message tied to a
// role), they are drawn on good-rich's screen with a made-up
// content of four stops, MADE_UP, an image and a button among them; the
// transcript judge's cases use V05's own rows.
const MADE_UP = ['Uploaded image', 'report.pdf', 'Refresh button', 'Teal section'];
const IMAGE_HELP = 'You are currently on an image, inside of web content.';
const BUTTON_HELP = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space.';

// How the web VoiceOver spec judges one walk's stops (judgeWalk, S16's, on
// S08's judgeExampleWalk). The walks here are made up; VoiceOver is not
// used. Each test names every case it holds.
test.describe('the VoiceOver example walks are judged on every walk', () => {
  const own = screenStops('good-rich');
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
  // walks: no V05 recording has been made.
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
      ['heading level 1 Text shrunk to fit', 'heading'],
      ['heading level 2 Example', 'heading'],
      ['Uploaded image', 'image'],
      ['Refresh button', 'button'],
      ['report.pdf', null],
      ['Parcel delivered', null],
      ['Track parcel button', 'button'],
      ['Defect: The text is shrunk to fit its box and does not grow.', null],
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

// S16's regression cases, carried over to S12's screens, V03's, and here to V05's.
// VO_SLUG is the example the made-up walks are drawn on, with MADE_UP as
// its content (WALK_EXPECTED); WRONG_TITLE is another V05 example's title,
// read where VO_SLUG's is expected; TIED is a help message that the
// positions tie to the stop before it (helpAfterStop), at `after` in the
// whole screen of `slug`, a row of the transcript.
const VO_SLUG = 'good-rich';
const WALK_EXPECTED = MADE_UP;
const WRONG_TITLE = `heading level 1 ${EXAMPLE_SCREENS['bad-fitted'][0]}`;
const TIED = {
  slug: 'good-material',
  // The button's stop: after the screen's stops, the heading, the title
  // and the detail.
  after: screenStops('good-material').length + 3,
  help: BUTTON_HELP,
};
const VO_HELP_PREFIX = /^You are currently (?:on|in) /;
// The end witness's move back may read VoiceOver's help about the stop
// before the last (witnessBackHolds; S12's rule, the principal's decision
// of 2026-11-28): `pair` is a reading with a spoken role and a stop after
// it, `help` names that role, `wrongHelp` another; `row` is a transcript
// row whose stop before the last has that role.
const WITNESS = {
  row: 'good-material',
  help: BUTTON_HELP,
  wrongHelp: IMAGE_HELP,
  pair: ['Track parcel button', 'Tracked: 0'],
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

// The walk (collectWalk in web_tests/vo/v05_vo_walks.js), driven by made-up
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
// (judgeTranscript in web_tests/vo/v05_vo_walks.js), never skipped: every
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
  const transcript = (rowsFor, result = PASSED) => ['# V05 Text scaling: VoiceOver transcript (web, macOS)', '',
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

  test('the committed recording (docs/evidence/V05/voiceover-web.md) is right, every browser and row once', () => {
    // Never skipped: a missing file fails here.
    const text = readFileSync(new URL('../docs/evidence/V05/voiceover-web.md', import.meta.url), 'utf8');
    expect(judgeTranscript(text)).toEqual([]);
  });
});

// The web VoiceOver fixture's keeping of the Mac's VoiceOver state
// (withVoiceOverState in web_tests/vo/v05_vo_state.js), on doubles: a
// made-up VoiceOver whose process state is a variable, and whose start,
// stop, restart and quit do what each case says. No VoiceOver is started.
test.describe('the web VoiceOver fixture puts the Mac\'s VoiceOver back as it found it, and fails if it cannot', () => {
  /** A made-up Mac: `on` is whether a VoiceOver process is running. */
  function mac({ on, startFails = false, walkFails = false, stopFails = false, stopLeavesOn = false,
    stopRestoresUser = true, restartFails = false, quitFails = false, readFails = false,
    quitThrows = false, quitThrowsButQuits = false } = {}) {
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
    m.quit = async () => {
      m.calls.push('quit');
      if (quitThrowsButQuits) { m.on = false; throw new Error('VoiceOver could not be quit (killall VoiceOver: timed out)'); }
      if (quitThrows) throw new Error('VoiceOver could not be quit (killall VoiceOver: 2)');
      if (!quitFails) m.on = false;
    };
    m.reads = 0;
    m.run = () => withVoiceOverState({
      isRunning: m.isRunning, start: m.start, use: m.use, stop: m.stop, restart: m.restart, quit: m.quit,
      wait: async () => { m.reads++; return m.isRunning(); }, log: (l) => m.lines.push(l),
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

  test('a quit that throws is reported, and the state is read again after it', async () => {
    // killall failed and VoiceOver stayed on: both reported, and what was
    // read after the quit is what is reported.
    const stayed = mac({ on: false, stopLeavesOn: true, quitThrows: true });
    await expect(stayed.run()).rejects.toThrow(
      /VoiceOver not put back off: VoiceOver could not be quit \(killall VoiceOver: 2\); VoiceOver not put back: found off, left on/);
    expect(stayed.reads).toBe(2);
    expect(stayed.lines).toEqual(['found off', 'left on']);
    // killall timed out, though VoiceOver did quit: the error still fails
    // the test, and the read after it shows the state left.
    const went = mac({ on: false, stopLeavesOn: true, quitThrowsButQuits: true });
    await expect(went.run()).rejects.toThrow(/VoiceOver not put back off: VoiceOver could not be quit \(killall VoiceOver: timed out\)/);
    expect(went.reads).toBe(2);
    expect(went.lines).toEqual(['found off', 'left off']);
    expect(went.on).toBe(false);
  });

  test('quitVoiceOver: only killall\'s exit status 1 is nothing to quit; any other status, a signal or a timeout throws', () => {
    const calls = [];
    const exec = (error) => (file, args) => {
      calls.push([file, ...args].join(' '));
      if (error) throw Object.assign(new Error('exit'), error);
      return '';
    };
    expect(quitVoiceOver(exec(null))).toBeUndefined();
    expect(calls[0]).toBe('/usr/bin/killall VoiceOver');
    // No process named VoiceOver: nothing to quit.
    expect(quitVoiceOver(exec({ status: 1 }))).toBeUndefined();
    // Positive control above; each of these must throw.
    expect(() => quitVoiceOver(exec({ status: 2 }))).toThrow(/could not be quit \(killall VoiceOver: 2\)/);
    expect(() => quitVoiceOver(exec({ status: null, signal: 'SIGTERM', code: 'ETIMEDOUT' })))
      .toThrow(/could not be quit \(killall VoiceOver: timed out\)/);
    expect(() => quitVoiceOver(exec({ status: 1, signal: 'SIGKILL' }))).toThrow(/could not be quit/);
    expect(() => quitVoiceOver(exec({ status: undefined, code: 'ENOENT' }))).toThrow(/could not be quit/);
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

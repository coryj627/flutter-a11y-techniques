// L3 for V02 High contrast preference on web: each example's role and name
// in Chromium's accessibility tree, and the contrast of what Flutter draws,
// measured from Chromium's screenshots, light and dark, with and without
// the request for more contrast. Spec: docs/specs/V02-high-contrast.md.
// Runs against the release build in build/web.
//
// The request for more contrast on the web is forced colours: the engine
// sets MediaQueryData.highContrast from `(forced-colors: active)` and from
// nothing else (V12's FL-501; the engine's MediaQueryManager, read).
// Playwright emulates it (page.emulateMedia({ forcedColors })). Flutter
// draws into its own canvas, which the browser's forced colours do not
// recolour: what the page shows under forced colours is what the app chose
// to draw. `prefers-contrast: more` sets nothing (FL-501); it is tested here
// as the control that changes nothing.
//
// Every contrast is read from pixels, never from the theme, with V01's
// measures, copied from V01's web tree spec (web_tests/v01_colour_contrast.spec.js,
// on main since pull request 223): the text measure (textContrast), inkBox for a text that
// has no element of its own, the edge measure (edge), and the steady
// screenshot. The page is 400 by 800 at a device scale factor of 3, the
// widget tests' pixel ratio. Each test reads the colour scheme and the
// forced colours the page had first, sets both, checks that the media
// queries match and that the page is drawn in the mode's colour before it
// measures, and afterwards, pass or fail, sets back what it read and checks
// it again (openIn, restore).
//
// Witnesses that are not the measured pixels: the page's own media queries;
// the page's colour for the mode (which tells light from dark, not the
// request: it is the same with forced colours on and off); the request
// drawn on or off, read before every example is opened on good-material's
// field (openIn, v02_contrast_witness.js); for a good example, its colours changing;
// for a bad one, whose colours must not change, the good example of its
// kind measured in the same test with forced colours on, whose colours do;
// a hover by the mouse cursor Flutter sets on the page's body; keyboard
// focus by document.activeElement.
import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import { quitVoiceOver, voiceOverRunning, withVoiceOverState } from './vo/v02_vo_state.js';
import { frameTime, shotWithCaretOff } from './support/frame_time.js';
import { byId, technique } from './support/techniques.js';
import { capture, decodePng } from './vo/v02_png.js';
import {
  OFF_TEXT, ON_TEXT, WITNESS_COLOURS, WITNESS_FIELD, WITNESS_SLUG, contrastStateOf, darkestIn, readWitness, withClaimedAppearance,
} from './vo/v02_contrast_witness.js';
import {
  BROWSERS, END_OF_GROUP, ERROR_FIELD_PATTERN, GROUP_END_EXAMPLES, EXAMPLE_HEADING, EXAMPLE_SCREENS, EXPECTED_STOPS, FIELD_PATTERN, NAME_ONLY_FIELD_PATTERN, REREAD, TRANSCRIPT_ROWS,
  VO_HELP, collectWalk, expectedPasses, passResult, endRow, fieldForm, helpRole, isFieldWithHint, isMarkedField, judgeCollectedWalk, judgeExampleWalk,
  judgeOptions, judgeTranscript, judgeWalk, matchesStop, takeGroupEnd, positionsOf, positionsRow, readingOf, rereadAt, runWalks, screenStops,
  splitReadings, spokenRole, spokenText, startRow, stopsOf, stopsText, transcriptRow, unresolvedRow, walkLogLines,
  walkReadings, wholeScreen, witnessBackHolds, witnessForwardHolds,
} from './vo/v02_vo_walks.js';

// The example screen's own "Example" heading; the technique's page has
// "Good examples" and "Bad examples", so the name must match exactly.
const exampleHeading = (page) => page.getByRole('heading', { name: 'Example', exact: true, level: 2 });
const { open } = technique('V02', { ready: exampleHeading, settle: 800 });

const DPR = 3;
test.use({ viewport: { width: 400, height: 800 }, deviceScaleFactor: DPR });

const MODES = ['light', 'dark'];
/** The page's colour in each mode: the scheme's surface, which the request does not change. */
const PAGE = { light: 0xfbf8ff, dark: 0x121318 };
/** The part of the page every screenshot takes, in logical pixels. */
const CLIP = { x: 0, y: 0, width: 400, height: 520 };

const MATERIAL = ['good-material', 'bad-ignores-preference', 'bad-hovered-error'];
const BODY = 'We reply within two days.';
const control = (page, slug, name) => byId(page, `v02-${slug}-${name}`);

// --- Pixels: V01's, copied ---------------------------------------------------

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
 * The text measure (the spec, section 6, item 1; _textContrast in the
 * widget tests): `box` is the text's rectangle in the screenshot's pixels.
 * For each column the colours round the text are the pixels 6 above the box
 * and 6 below it; a pixel of the box that differs from both by more than 12
 * in some channel is a text pixel; the text's colour is the commonest text
 * pixel; and the contrast is the lowest, over every column with a pixel of
 * exactly that colour, of the text's colour against either colour round it
 * there. More than 20 text pixels are required.
 */
function textContrast(s, box) {
  const l = Math.floor(box.left), r = Math.ceil(box.right) - 1;
  const t = Math.floor(box.top), b = Math.ceil(box.bottom) - 1;
  const above = t - 6, below = b + 6;
  s.contains({ left: l, top: above, right: r + 1, bottom: below + 1 }, 'the text box with the rows 6 above and below it');
  const counts = new Map();
  let textPixels = 0;
  for (let x = l; x <= r; x++) {
    const up = s.at(x, above), down = s.at(x, below);
    for (let y = t; y <= b; y++) {
      const c = s.at(x, y);
      if (diff(c, up) > 12 && diff(c, down) > 12) {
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
  // Pixels of the text's colour whose four neighbours are that colour too:
  // the inside of a stroke, a solid area. On CI's Linux the glyphs are
  // anti-aliased otherwise than on the Mac (the coordinator, 2026-11-28),
  // so a text is judged by a threshold only where its strokes have such a
  // solid inside (judgedText).
  let solid = 0;
  for (let x = l + 1; x < r; x++) {
    for (let y = t + 1; y < b; y++) {
      if (s.at(x, y) === colour && s.at(x - 1, y) === colour && s.at(x + 1, y) === colour
        && s.at(x, y - 1) === colour && s.at(x, y + 1) === colour) solid++;
    }
  }
  return {
    colour, lowest, under, textPixels, core: most, solid,
    text: `text ${hex(colour)}, lowest ${lowest.toFixed(2)}:1 over ${hex(under)} (${most} of ${textPixels} pixels the text colour, ${solid} solid)`,
  };
}

/**
 * Whether a text's measure rests on a solid area: at least SOLID_PIXELS
 * pixels of its colour inside its strokes. A ratio or a colour read only
 * from anti-aliased glyph pixels differs between the Mac and CI's Linux,
 * so it is logged and not judged (the coordinator's rule of 2026-11-28).
 */
const SOLID_PIXELS = 6;
const judgedText = (m) => m.solid >= SOLID_PIXELS;

/** Expects a text's ratio to be `min` or more, where it is judged; logs it otherwise. */
function expectTextMin(m, min, what) {
  if (!judgedText(m)) {
    console.log(`V02 web not judged (no solid stroke): ${what}: ${m.text}`);
    return;
  }
  expect(m.lowest, `${what}: ${m.text}`).toBeGreaterThanOrEqual(min);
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
 * The rectangle of what is drawn in `region` (pixels): the pixels that
 * differ from the region's commonest colour by more than 12 in some
 * channel, joined into shapes (8-connected); shapes that touch the
 * region's edge, and lines (2 logical pixels or less across and 10 or more
 * long, or 3 or less wide and 14 or more tall) are left out. Null if
 * nothing is left.
 */
function inkBox(s, region) {
  const l = Math.max(0, Math.round(region.left)), t = Math.max(0, Math.round(region.top));
  const r = Math.min(s.width, Math.round(region.right)), b = Math.min(s.height, Math.round(region.bottom));
  const w = r - l, h = b - t;
  const background = commonest(s, l, t, r, b);
  const ink = new Uint8Array(w * h);
  for (let y = t; y < b; y++) for (let x = l; x < r; x++) ink[(y - t) * w + (x - l)] = diff(s.at(x, y), background) > 12 ? 1 : 0;
  const seen = new Uint8Array(w * h);
  let box = null, dropped = 0;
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
    if (touches || line) { dropped++; continue; }
    box = box
      ? { left: Math.min(box.left, l + x0), top: Math.min(box.top, t + y0), right: Math.max(box.right, l + x1 + 1), bottom: Math.max(box.bottom, t + y1 + 1) }
      : { left: l + x0, top: t + y0, right: l + x1 + 1, bottom: t + y1 + 1 };
  }
  return box && { ...box, background, dropped };
}

/** The text measure on the text found in `region` (logical) by inkBox. */
function textIn(s, region) {
  const box = inkBox(s, px(region));
  expect(box, `nothing drawn in ${JSON.stringify(region)}`).not.toBeNull();
  return textContrast(s, box);
}

/**
 * Whether no text cursor is drawn in `region` (logical): no column has a
 * run of pixels, differing from the region's commonest colour by more than
 * 12, 14 logical pixels or more tall. No letter of these texts is that tall.
 */
function caretFree(s, region) {
  const { left, top, right, bottom } = px(region);
  const l = Math.round(left), t = Math.round(top), r = Math.round(right), b = Math.round(bottom);
  const background = commonest(s, l, t, r, b);
  for (let x = l; x < r; x++) {
    let run = 0;
    for (let y = t; y < b; y++) {
      run = diff(s.at(x, y), background) > 12 ? run + 1 : 0;
      if (run >= 14 * DPR) return false;
    }
  }
  return true;
}

/**
 * A screenshot with no cursor drawn in any of `regions` (caretFree), the
 * frames' time moved on until there is one (shotWithCaretOff, which says
 * why a wait for the cursor to blink off can fail).
 */
const shotWithoutCaret = (page, regions) => shotWithCaretOff(page, {
  take: () => shot(page), free: (s) => regions.every((r) => caretFree(s, r)), label: 'V02 web',
});

/** The pixels of `regions` (logical) where `s` differs from `base` by more than `by` in some channel. */
function changedIn(s, base, regions, by = 12) {
  let n = 0;
  const seen = new Set();
  for (const region of regions) {
    const a = px(region);
    for (let y = Math.max(0, Math.floor(a.top)); y < Math.min(s.height, Math.ceil(a.bottom)); y++) {
      for (let x = Math.max(0, Math.floor(a.left)); x < Math.min(s.width, Math.ceil(a.right)); x++) {
        const i = y * s.width + x;
        if (seen.has(i)) continue;
        seen.add(i);
        if (diff(s.at(x, y), base.at(x, y)) > by) n++;
      }
    }
  }
  return n;
}

/**
 * A screenshot to measure: the later of two in a row, 250 ms apart, each
 * with no text cursor drawn in `caret` (logical regions), that agree in
 * every pixel of `regions` (logical), so that what is measured is no longer
 * moving. Fails if no two agree within 5 s.
 */
async function steadyShot(page, regions, caret = []) {
  const take = () => (caret.length ? shotWithoutCaret(page, caret) : shot(page));
  let last = await take();
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(250);
    const now = await take();
    if (changedIn(now, last, regions, 0) === 0) return now;
    last = now;
  }
  throw new Error(`what is measured did not stay still for 250 ms within 5 s: ${JSON.stringify(regions)}`);
}

/**
 * The edge measure (section 6, item 2; _edge in the widget tests): from the
 * pixel (x0, y0), outside the control, `steps` pixels in the direction
 * (dx, dy); the edge is the pixel on the way that contrasts most with the
 * first, and it is taken against the first (outside) and the last
 * (inside).
 */
function edge(s, x0, y0, dx, dy, steps) {
  x0 = Math.round(x0); y0 = Math.round(y0);
  s.at(x0 + dx * steps, y0 + dy * steps); // the walk's far end, inside
  const start = s.at(x0, y0);
  let e = start;
  for (let i = 1; i <= steps; i++) {
    const c = s.at(x0 + dx * i, y0 + dy * i);
    if (ratio(c, start) > ratio(e, start)) e = c;
  }
  const end = s.at(x0 + dx * steps, y0 + dy * steps);
  const outside = ratio(e, start), inside = ratio(e, end);
  return { start, edge: e, end, outside, inside, text: `edge ${hex(e)}: ${outside.toFixed(2)}:1 against ${hex(start)}, ${inside.toFixed(2)}:1 against ${hex(end)}` };
}

/** Expects the walk `e` to have begun on the page's colour. */
function expectOnPage(e, mode, what) {
  expect(hex(e.start), `${what}: the walk did not begin on the page (${e.text})`).toBe(hex(PAGE[mode]));
}

/** The pixels of `area` (logical) that are 3:1 or more against `against` (section 6, item 3). */
function marks(s, area, against) {
  const a = px(area);
  let n = 0;
  for (let y = Math.floor(a.top); y < Math.ceil(a.bottom); y++) {
    for (let x = Math.floor(a.left); x < Math.ceil(a.right); x++) if (ratio(s.at(x, y), against) >= 3) n++;
  }
  return n;
}



// --- The browser's colour scheme and forced colours, the mouse, the keyboard -----

/** Moves the mouse to the bottom right of the page, over nothing. */
const park = (page) => page.mouse.move(398, 798);

/** What the page's own media queries match now. */
const mediaOf = (page) => page.evaluate(() => ({
  scheme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  forced: matchMedia('(forced-colors: active)').matches ? 'active' : 'none',
  more: matchMedia('(prefers-contrast: more)').matches,
}));

/** page -> the media it had before openIn set them, and whether the example opened. */
const before = new WeakMap();

/**
 * Reads the browser's colour scheme and forced colours, sets them to `mode`
 * and `forced`, and witnesses on the rendered page that Flutter draws the
 * request as `forced` says: good-material opened from a fresh load with
 * these settings, its field's witness pixel (v02_contrast_witness.js) read
 * "on" with forced colours active and "off" without (the page's colour is
 * the same either way; the third review of pull request 226). Then opens
 * `slug`, from a fresh load, and checks that the media queries match and
 * that the page is drawn in the mode's colour. Every earlier setting of
 * the same page is kept as the one to put back.
 */
async function openIn(page, slug, mode, forced = 'none', { contrast = 'no-preference' } = {}) {
  if (!before.has(page)) before.set(page, { ...(await mediaOf(page)), opened: false });
  // Held here, not looked up again: a test that runs out of time has its
  // afterEach (restore) run while its body is still awaiting, and restore
  // takes the page's entry out of the map. A later look-up threw a
  // TypeError on CI (run 47498989319) after the timeout, which named the
  // wrong cause; the timeout fails the test either way.
  const was = before.get(page);
  // The frames' time is the browser's until shotWithoutCaret holds it.
  await frameTime(page);
  await page.emulateMedia({ colorScheme: mode, forcedColors: forced, contrast });
  await open(page, WITNESS_SLUG);
  was.opened = true;
  const want = forced === 'active' ? 'on' : 'off';
  await expect.poll(async () => (await readWitness(page, byId(page, WITNESS_FIELD), mode)).state, { message: `the request for more contrast is drawn ${want}` })
    .toBe(want);
  await open(page, slug);
  await park(page);
  const m = await mediaOf(page);
  expect(m.scheme, `the colour scheme media query matches ${mode}`).toBe(mode);
  expect(m.forced, `the forced-colors media query matches ${forced}`).toBe(forced);
  expect(m.more, `prefers-contrast: more matches ${contrast === 'more'}`).toBe(contrast === 'more');
  await expect.poll(async () => hex(pageColour(await shot(page))), { message: `the page is drawn ${mode}` }).toBe(hex(PAGE[mode]));
}

/**
 * Sets the colour scheme, forced colours and contrast back to the ones
 * openIn first read, and checks the media queries and, once an example had
 * opened, the page's colour. Run after every test, pass or fail.
 */
async function restore(page) {
  const was = before.get(page);
  if (!was) return;
  before.delete(page);
  await page.emulateMedia({ colorScheme: was.scheme, forcedColors: was.forced, contrast: was.more ? 'more' : 'no-preference' });
  const m = await mediaOf(page);
  expect(m, 'the media queries are back').toEqual({ scheme: was.scheme, forced: was.forced, more: was.more });
  if (was.opened) {
    await expect.poll(async () => hex(pageColour(await shot(page))), { message: `the page is drawn ${was.scheme} again` }).toBe(hex(PAGE[was.scheme]));
  }
}

/** Whether keyboard focus is on `locator`'s element or inside it. */
const hasFocus = (locator) => locator.evaluate((e) => e.contains(document.activeElement));

/** The mouse cursor Flutter has set for what is under the mouse ("text", "pointer", or ""). */
const cursorOf = (page) => page.evaluate(() => document.body.style.cursor);

/** Whether the element under the point (x, y) (logical) is `locator`'s element or inside it. */
const under = (locator, x, y) => locator.evaluate((e, [px0, py0]) => {
  const t = document.elementFromPoint(px0, py0);
  return t !== null && (t === e || e.contains(t));
}, [x, y]);

/** A strip along the left side of the control's rectangle `r` (logical): its outline, clear of its text. */
const leftStrip = (r) => ({ left: r.left - 2, top: r.top + 8, right: r.left + 3, bottom: Math.min(r.bottom, r.top + 48) - 8 });

/**
 * The hover witness, specific to the target (the reviews of V01 and V03,
 * 2026-12-03: Flutter's cursor is page-wide, and says nothing of which
 * control is hovered): the element under the mouse at (x, y) is the
 * target's own, and the target's outline (leftStrip) changed from `rest`,
 * a steady screenshot taken before the hover, while it has no focus, which
 * changes the outline as well. Returns what it found.
 */
async function hoverWitness(page, locator, x, y, rest, r) {
  const strip = leftStrip(r);
  const now = await steadyShot(page, [strip]);
  // Focus changes the outline too (the fourth review of pull request 226:
  // what else would satisfy the witness), so the target must not have it.
  return { under: await under(locator, x, y), changed: changedIn(now, rest, [strip], 12), focused: await hasFocus(locator) };
}

/**
 * The held-button gate (the fourth review of pull request 226: a press
 * focuses the button, and focus and hover stay after a press is let go, so
 * a fill changed from "only hovered" does not show a press still held).
 * The button `c` (rectangle `r`) is focused by Tab and then hovered, and
 * that state, steady, is the baseline. `check(s)` passes for a screenshot
 * `s` only while the button keeps focus and hover and its fill (`fillBox`,
 * inside the outline, left of the text) differs from the baseline in every
 * pixel by more than 12 in some channel: the press's own highlight and
 * splash, on top of focus and hover. `expectReleased()` waits for the fill
 * to come back to the baseline after the mouse button is let go.
 * Its negative controls (the test "the held gate refuses focus and hover
 * alone, and a press let go early"): the baseline state shot again, and a
 * press let go at once and shot after the same 2 s, both fail `check`.
 */
async function heldGate(page, c, r, fillBox) {
  expect(await focusByTab(page, c), 'Tab reaches the button').toBe(true);
  await page.mouse.move(r.cx, r.cy);
  await expect.poll(() => cursorOf(page)).toBe('pointer');
  expect(await under(c, r.cx, r.cy), 'the button is under the mouse').toBe(true);
  const base = await steadyShot(page, [fillBox]);
  const area = (() => { const a = px(fillBox); return (Math.ceil(a.right) - Math.floor(a.left)) * (Math.ceil(a.bottom) - Math.floor(a.top)); })();
  const check = async (s) => {
    const focus = await hasFocus(c);
    const hover = await under(c, r.cx, r.cy);
    const changed = changedIn(s, base, [fillBox], 12);
    return { ok: focus && hover && changed === area, focus, hover, changed, of: area };
  };
  const expectReleased = async () => {
    await expect.poll(async () => changedIn(await shot(page), base, [fillBox], 2), { message: 'the press let go: the fill back to focused and hovered', timeout: 5000 }).toBe(0);
  };
  return { base, check, expectReleased };
}

/** Presses Tab until focus is on `locator`, at most 12 times, the mouse off every control. */
async function focusByTab(page, locator) {
  await park(page);
  for (let i = 0; i < 12; i++) {
    const was = await page.evaluateHandle(() => document.activeElement);
    await page.keyboard.press('Tab');
    await page.waitForFunction((e) => document.activeElement !== e, was, { timeout: 1000 }).catch(() => {});
    await page.waitForTimeout(100);
    if (await hasFocus(locator)) return true;
  }
  return false;
}

/** What Chromium's accessibility tree has for `locator`'s element: role, name, properties. */
async function axOf(page, locator) {
  const cdp = await page.context().newCDPSession(page);
  await locator.evaluate((e) => e.setAttribute('data-v02-ax', ''));
  try {
    const { result } = await cdp.send('Runtime.evaluate', { expression: 'document.querySelector("[data-v02-ax]")' });
    const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { objectId: result.objectId, fetchRelatives: false });
    const n = nodes[0];
    return { role: n.role?.value, name: n.name?.value, props: Object.fromEntries((n.properties ?? []).map((p) => [p.name, p.value.value])) };
  } finally {
    await locator.evaluate((e) => e.removeAttribute('data-v02-ax'));
    await cdp.detach();
  }
}

// The regions, in logical pixels, that hold one text of a control, from the
// control's element's rectangle `r`, as V01's: an outlined field's floating
// label sits on its top edge; its hint is inside the 48-pixel box (seen in
// Chromium's screenshots); an error is below that box; a Cupertino field's label is above it and its
// placeholder inside it; a button's text inside its outline.
const outlinedLabel = (r) => ({ left: r.left - 2, top: r.top - 10, right: r.left + r.width / 2, bottom: r.top + 9 });
const outlinedHint = (r) => ({ left: r.left + 4, top: r.top + 6, right: r.right - 4, bottom: r.top + 42 });
const outlinedError = (r) => ({ left: r.left + 2, top: r.top + 50, right: r.right - 2, bottom: r.top + 70 });
const labelAbove = (r) => ({ left: r.left - 2, top: r.top - 25, right: r.left + r.width / 2, bottom: r.top - 2 });
const cupertinoInside = (r) => ({ left: r.left + 3, top: r.top + 3, right: r.right - 3, bottom: r.bottom - 3 });
const buttonInside = (r, x, y) => ({ left: r.left + x, top: r.top + y, right: r.right - x, bottom: r.bottom - y });

// --- What is measured ------------------------------------------------------

/** The texts' regions of `slug`'s example now, by name. */
async function regionsOf(page, slug) {
  const field = await rectOf(control(page, slug, 'email'));
  if (!MATERIAL.includes(slug)) return { field, regions: { label: labelAbove(field), placeholder: cupertinoInside(field) } };
  const send = await rectOf(control(page, slug, 'send'));
  const body = await rectOf(page.getByText(BODY, { exact: true }));
  const regions = { body, label: outlinedLabel(field), hint: outlinedHint(field), send: buttonInside(send, 12, 8) };
  if (slug === 'bad-hovered-error') regions.error = outlinedError(field);
  return { field, send, regions };
}

/** Every text and edge of `slug`'s example on a steady screenshot, logged. */
async function measure(page, slug, mode, tag) {
  const { field, send, regions } = await regionsOf(page, slug);
  const s = await steadyShot(page, Object.values(regions));
  const texts = {};
  for (const [k, r] of Object.entries(regions)) {
    texts[k] = k === 'body' ? textContrast(s, px(r)) : textIn(s, r);
  }
  const edges = {};
  if (MATERIAL.includes(slug)) {
    edges['field edge'] = edge(s, (field.left - 4) * DPR, (field.top + 24) * DPR, 1, 0, 10 * DPR);
    edges['button outline'] = edge(s, (send.left - 2) * DPR, send.cy * DPR, 1, 0, 10 * DPR);
  } else {
    edges['field edge'] = edge(s, (field.left - 2) * DPR, field.cy * DPR, 1, 0, 6 * DPR);
  }
  for (const [k, e] of Object.entries(edges)) expect(hex(e.start), `${tag} ${k}: the walk begins on the page (${e.text})`).toBe(hex(PAGE[mode]));
  const m = { texts, edges };
  console.log(`V02 web ${tag}: ${Object.entries(texts).map(([k, t]) => `"${k}" ${t.text}`).join('; ')}; ${Object.entries(edges).map(([k, e]) => `${k} ${e.text}`).join('; ')}`);
  return m;
}

/** Opens `slug` in `mode` with forced colours `forced` and measures it. */
async function measured(page, slug, mode, forced) {
  await openIn(page, slug, mode, forced);
  return measure(page, slug, mode, `${slug} ${mode} forced=${forced}`);
}

/**
 * The largest difference, in any channel, between two measures of one
 * example: every edge, and every text judged in both (a solid stroke in
 * each, judgedText); an edge is a solid line three pixels wide or more.
 */
const changedBy = (a, b) => {
  const pairs = [
    ...Object.keys(a.texts).filter((k) => judgedText(a.texts[k]) && judgedText(b.texts[k])).map((k) => [a.texts[k].colour, b.texts[k].colour]),
    ...Object.keys(a.edges).map((k) => [a.edges[k].edge, b.edges[k].edge]),
  ];
  expect(pairs.length, 'something solid to compare').toBeGreaterThan(0);
  return Math.max(0, ...pairs.map(([x, y]) => diff(x, y)));
};

// --- Tests --------------------------------------------------------------

// Every test's time budget, 90 s, sized from measurement. On CI's Linux
// runner, which runs the whole web suite (V01's included) on two workers,
// V02's tests took up to 2.95 times their time on this Mac (run
// 47498989319), and V01's states three to four times (V01's spec). The
// slowest V02 test here takes 13.9 s (good-material's button focused,
// hovered and held; the held gate's controls 12.5 s, the tree's roles
// 11.7 s), so 4 times that is 56 s. Four variants of one test that took
// 24.4 s here ran out of Playwright's default 30 s there; that test is now
// one a control (below).
test.describe.configure({ timeout: 90_000 });

test.describe('the measure', () => {
  test('the contrast ratio is WCAG\'s, on known pairs', () => {
    expect(ratio(0x000000, 0xffffff)).toBeCloseTo(21, 2);
    expect(ratio(0x767676, 0xffffff)).toBeCloseTo(4.54, 2);
    expect(ratio(0x949494, 0xffffff)).toBeCloseTo(3.03, 2);
    expect(ratio(0xffffff, 0xffffff)).toBe(1);
  });

  test('the pixel accessor refuses a pixel or a rectangle outside the capture', () => {
    const s = capture(3, 2, [0, 1, 2, 3, 4, 5]);
    expect(s.at(2, 1)).toBe(5);
    for (const [x, y] of [[-1, 0], [3, 0], [0, 2], [0, -1], [0.5, 0]]) expect(() => s.at(x, y), `(${x}, ${y})`).toThrow(RangeError);
    s.contains({ left: 0, top: 0, right: 3, bottom: 2 }, 'the whole capture');
    expect(() => s.contains({ left: 1, top: 0, right: 4, bottom: 2 }, 'one column out')).toThrow(RangeError);
    expect(() => capture(3, 2, [0, 1, 2])).toThrow(RangeError);
  });

  test('on a made-up picture inkBox leaves out a line and a cursor, and the text measure gives the text\'s ratio', () => {
    const w = 60 * DPR, h = 30 * DPR;
    const px0 = new Uint32Array(w * h).fill(0xffffff);
    for (let y = 10 * DPR; y < 16 * DPR; y++) for (let x = 20 * DPR; x < 40 * DPR; x++) px0[y * w + x] = 0x767676;
    for (let x = 0; x < w; x++) px0[2 * w + x] = 0x000000;
    const s = capture(w, h, px0);
    const box = inkBox(s, { left: 0, top: 0, right: w, bottom: h });
    expect(box).toMatchObject({ left: 20 * DPR, top: 10 * DPR, right: 40 * DPR, bottom: 16 * DPR });
    expect(textContrast(s, box).lowest).toBeCloseTo(4.54, 2);
  });
});

test.describe('roles and names in Chromium\'s accessibility tree, with and without forced colours', () => {
  test.afterEach(async ({ page }) => restore(page));
  const NAMES = {
    'good-material': 'Email', 'bad-ignores-preference': 'Email', 'bad-hovered-error': 'Email Not valid',
    'good-cupertino': 'Email Required', 'bad-no-contrast-variant': 'Email Required',
  };
  for (const forced of ['none', 'active']) {
    test(`each example's field and button (forced colours ${forced})`, async ({ page }) => {
      for (const [slug, name] of Object.entries(NAMES)) {
        await openIn(page, slug, 'light', forced);
        const field = await axOf(page, control(page, slug, 'email').locator('input'));
        expect(field.role, `${slug}: the field's role`).toBe('textbox');
        expect(field.name, `${slug}: the field's name`).toBe(name);
        if (MATERIAL.includes(slug)) {
          const send = await axOf(page, control(page, slug, 'send'));
          expect([send.role, send.name], `${slug}: the button`).toEqual(['button', 'Send']);
          await expect(page.getByText(BODY, { exact: true })).toHaveCount(1);
        }
        await expect(page.getByRole('textbox')).toHaveCount(1);
      }
    });
  }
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

for (const mode of MODES) {
  test.describe(`without and with forced colours, ${mode}`, () => {
    test.afterEach(async ({ page }) => restore(page));

    for (const slug of ['good-material', 'good-cupertino']) {
      test(`${slug}: without them every text 4.5:1 or more and every edge 3:1 or more; with them every text 7:1 or more, none weaker, every edge 3:1 or more and changed`, async ({ page }) => {
        const off = await measured(page, slug, mode, 'none');
        const on = await measured(page, slug, mode, 'active');
        for (const [k, t] of Object.entries(off.texts)) expectTextMin(t, 4.5, `1.4.3: ${slug} ${k}`);
        for (const [k, e] of Object.entries(off.edges)) expect(e.outside, `1.4.11: ${slug} ${k}: ${e.text}`).toBeGreaterThanOrEqual(3);
        for (const [k, t] of Object.entries(on.texts)) {
          expectTextMin(t, 7, `7:1: ${slug} ${k}`);
          if (judgedText(t) && judgedText(off.texts[k])) {
            expect(t.lowest, `${slug} ${k}: no weaker`).toBeGreaterThanOrEqual(off.texts[k].lowest - 0.05);
          }
        }
        for (const [k, e] of Object.entries(on.edges)) {
          expect(e.outside, `1.4.11: ${slug} ${k}: ${e.text}`).toBeGreaterThanOrEqual(3);
          expect(diff(e.edge, off.edges[k].edge), `${slug} ${k} changed`).toBeGreaterThan(2);
        }
        for (const k of slug === 'good-material' ? ['label', 'hint', 'send'] : ['placeholder']) {
          if (judgedText(on.texts[k]) && judgedText(off.texts[k])) {
            expect(diff(on.texts[k].colour, off.texts[k].colour), `${slug} ${k} changed`).toBeGreaterThan(2);
          }
        }
      });
    }

    for (const [bad, good] of [['bad-ignores-preference', 'good-material'], ['bad-no-contrast-variant', 'good-cupertino']]) {
      test(`${bad}: with forced colours every colour is as without them; ${good}, the witness, changes`, async ({ page }) => {
        const off = await measured(page, bad, mode, 'none');
        const on = await measured(page, bad, mode, 'active');
        // Defect: the request changes nothing drawn.
        expect(changedBy(off, on), `${bad}: a colour changed`).toBe(0);
        for (const [k, t] of Object.entries(on.texts)) expectTextMin(t, 4.5, `1.4.3: ${bad} ${k}`);
        const goodOff = await measured(page, good, mode, 'none');
        const goodOn = await measured(page, good, mode, 'active');
        expect(changedBy(goodOff, goodOn), `${good} changed with the same media`).toBeGreaterThan(2);
      });
    }

    test('bad-hovered-error: at rest every text 4.5:1 or more, and with forced colours the label, the error and the edge 7:1 or more', async ({ page }) => {
      const off = await measured(page, 'bad-hovered-error', mode, 'none');
      const on = await measured(page, 'bad-hovered-error', mode, 'active');
      for (const [k, t] of [...Object.entries(off.texts), ...Object.entries(on.texts)]) {
        expectTextMin(t, 4.5, `1.4.3: ${k}`);
      }
      for (const k of ['label', 'error']) expectTextMin(on.texts[k], 7, k);
      expect(on.edges['field edge'].outside).toBeGreaterThanOrEqual(7);
    });

    // bad-hovered-error's defect: with forced colours, the mouse over the
    // field (witnessed by Flutter's "text" cursor on the page), the label
    // and the edge are drawn in onErrorContainer, about 1:1 against the
    // page (FL-522). Written to fail when either reaches 1.5:1. Without
    // forced colours, the same hover is the positive control.
    test('bad-hovered-error: hovered, with forced colours the label and the edge about 1:1, and without them 4.5:1 and 3:1 or more', async ({ page }) => {
      for (const forced of ['active', 'none']) {
        await openIn(page, 'bad-hovered-error', mode, forced);
        const field = await rectOf(control(page, 'bad-hovered-error', 'email'));
        const label = outlinedLabel(field);
        const restShot = await steadyShot(page, [label, leftStrip(field)]);
        const box = inkBox(restShot, px(label));
        expect(box, 'the label is drawn at rest').not.toBeNull();
        await page.mouse.move(field.cx, field.top + 24);
        await expect.poll(() => cursorOf(page), { message: 'the mouse is over the field' }).toBe('text');
        const hover = await hoverWitness(page, control(page, 'bad-hovered-error', 'email'), field.cx, field.top + 24, restShot, field);
        expect(hover.under, 'the field is the element under the mouse').toBe(true);
        expect(hover.changed, 'the field\'s outline changed with the hover').toBeGreaterThan(0);
        expect(hover.focused, 'the field hovered, not focused').toBe(false);
        const s = await steadyShot(page, [label, field]);
        let strongest = 1;
        for (let y = Math.floor(box.top); y < Math.ceil(box.bottom); y++) {
          for (let x = Math.floor(box.left); x < Math.ceil(box.right); x++) strongest = Math.max(strongest, ratio(s.at(x, y), PAGE[mode]));
        }
        const e = edge(s, (field.left - 4) * DPR, (field.top + 24) * DPR, 1, 0, 10 * DPR);
        console.log(`V02 web bad-hovered-error hovered ${mode} forced=${forced}: label strongest pixel ${strongest.toFixed(2)}:1; ${e.text}`);
        if (forced === 'active') {
          expect(strongest, 'the hovered label, FL-522').toBeLessThan(1.5);
          expect(e.outside, `the hovered edge, FL-522: ${e.text}`).toBeLessThan(1.5);
        } else {
          const m = textContrast(s, box);
          expectTextMin(m, 4.5, '1.4.3: the hovered label');
          expect(e.outside, `1.4.11: the hovered edge: ${e.text}`).toBeGreaterThanOrEqual(3);
        }
        await park(page);
        await expect.poll(() => cursorOf(page), { message: 'the mouse is off the field' }).not.toBe('text');
      }
    });

    // The rendered-page witness's own negative control: a page drawn in
    // this mode is not the other mode's page, and a claim of the other
    // scheme does not match the media queries.
    test('the rendered-page witness refuses the other mode', async ({ page }) => {
      await openIn(page, 'good-material', mode, 'none');
      const other = mode === 'light' ? 'dark' : 'light';
      expect(hex(pageColour(await shot(page))), `a ${mode} page read as ${other}`).not.toBe(hex(PAGE[other]));
      expect((await mediaOf(page)).scheme).not.toBe(other);
    });

    // The hover witness's own negative control: the mouse on the button,
    // the field's witness fails (it is not under the mouse, and its outline
    // did not change), and the button's holds; a focus alone changes the
    // field's outline but fails as a hover (focused, not under the mouse);
    // and the focus witness's: the button focused, the field's outline as
    // at rest.
    test('a hover on the button is no hover of the field, and a focus is neither', async ({ page }) => {
      await openIn(page, 'good-material', mode, 'none');
      const field = control(page, 'good-material', 'email');
      const send = control(page, 'good-material', 'send');
      const f = await rectOf(field);
      const b = await rectOf(send);
      const rest = await steadyShot(page, [leftStrip(f), leftStrip(b)]);
      await page.mouse.move(b.cx, b.cy);
      await expect.poll(() => cursorOf(page)).toBe('pointer');
      const onField = await hoverWitness(page, field, b.cx, b.cy, rest, f);
      expect(onField, 'the field, with the button hovered').toEqual({ under: false, changed: 0, focused: false });
      const onSend = await hoverWitness(page, send, b.cx, b.cy, rest, b);
      expect(onSend.under && onSend.changed > 0 && !onSend.focused, `the button hovered: ${JSON.stringify(onSend)}`).toBe(true);
      await park(page);
      // A focus with no hover changes the outline too, so the witness
      // needs "not focused" as well as the change: Tab to the field, the
      // mouse off it, and its witness says changed but focused.
      expect(await focusByTab(page, field), 'Tab reaches the field').toBe(true);
      const focusedOnly = await hoverWitness(page, field, 398, 798, rest, f);
      expect(focusedOnly.changed > 0 && focusedOnly.focused && !focusedOnly.under, `the field focused, not hovered: ${JSON.stringify(focusedOnly)}`).toBe(true);
      // The focus witness's own negative control: Tab on to the button, and
      // the field's outline is back as at rest, with no focus.
      expect(await focusByTab(page, send), 'Tab reaches the button').toBe(true);
      const fieldNow = await steadyShot(page, [leftStrip(f)]);
      expect(changedIn(fieldNow, rest, [leftStrip(f)], 12), 'the field\'s outline, with the button focused').toBe(0);
      expect(await hasFocus(field), 'the field, with the button focused').toBe(false);
    });

    // The held gate's negative controls, with and without forced colours:
    // focus and hover alone (the baseline shot again after the same 2 s),
    // and a press let go at once, shot after the same 2 s, both fail it; a
    // press held passes it and is let go back to the baseline.
    for (const forced of ['none', 'active']) {
      test(`the held gate refuses focus and hover alone, and a press let go early (forced colours ${forced})`, async ({ page }) => {
        await openIn(page, 'good-material', mode, forced);
        const c = control(page, 'good-material', 'send');
        const r = await rectOf(c);
        const fillBox = { left: r.left + 4, top: r.cy - 2, right: r.left + 8, bottom: r.cy + 2 };
        const g = await heldGate(page, c, r, fillBox);
        await page.waitForTimeout(2000);
        const idle = await g.check(await steadyShot(page, [fillBox]));
        expect(idle.ok, `focus and hover alone: ${JSON.stringify(idle)}`).toBe(false);
        expect(idle.focus && idle.hover, 'focus and hover kept').toBe(true);
        await page.mouse.down();
        await page.mouse.up();
        await page.waitForTimeout(2000);
        const early = await g.check(await steadyShot(page, [fillBox]));
        expect(early.ok, `a press let go before the shot: ${JSON.stringify(early)}`).toBe(false);
        expect(early.focus && early.hover, 'focus and hover kept after the early release').toBe(true);
        await page.mouse.down();
        await page.waitForTimeout(2000);
        const held = await g.check(await steadyShot(page, [fillBox]));
        expect(held.ok, `a press held: ${JSON.stringify(held)}`).toBe(true);
        await page.mouse.up();
        await g.expectReleased();
        console.log(`V02 web held gate ${mode} forced=${forced}: idle ${JSON.stringify(idle)}; early ${JSON.stringify(early)}; held ${JSON.stringify(held)}`);
        await park(page);
      });
    }

    // States: each control of good-material focused (Tab), hovered, and
    // the button with a mouse button held 2 s, with and without forced
    // colours. Each state has its own witness, never the measured text:
    // focus, the element's DOM focus; hovered, Flutter's cursor on the page
    // and, for the button, its fill (a point inside its outline, clear of
    // the text, a solid area) changed from rest; held, heldGate: from a
    // baseline of the button focused and hovered, its fill changed in every
    // pixel while held and back on release. Each text 7:1 or more
    // with them and 4.5:1 or more without; the focused field's edge 3:1 or
    // more. good-cupertino's placeholder with the field focused.
    //
    // One test a control. As one test for both controls it took 24.4 s on
    // this Mac and ran out of Playwright's default 30 s in all four
    // variants on CI (run 47498989319). Split, the field takes 9.0 s and
    // the button 13.9 s here (light and dark, with and without forced
    // colours, 2026-12-05), within the file's budget (above) at CI's
    // slowest ratio and more.
    for (const forced of ['none', 'active']) {
      const min = forced === 'active' ? 7 : 4.5;
      for (const [id, texts] of [['email', ['label', 'hint']], ['send', ['send']]]) {
        test(`good-material ${id}: ${id === 'send' ? 'its text focused, hovered, and held' : 'its texts focused and hovered'} (forced colours ${forced})`, async ({ page }) => {
          await openIn(page, 'good-material', mode, forced);
          const { regions } = await regionsOf(page, 'good-material');
          const c = control(page, 'good-material', id);
          const r = await rectOf(c);
          // Focused: DOM focus on the control, and its outline drawn
          // changed from rest, as Flutter draws its own focus (DOM focus
          // alone can be on a semantics element Flutter does not draw as
          // focused; the fourth review of pull request 226).
          await park(page);
          const unfocused = await steadyShot(page, [leftStrip(r)]);
          expect(await focusByTab(page, c), `Tab reaches ${id}`).toBe(true);
          let s = await steadyShot(page, [...texts.map((k) => regions[k]), leftStrip(r)], id === 'email' ? [regions.hint] : []);
          expect(changedIn(s, unfocused, [leftStrip(r)], 12), `${id}'s outline drawn focused`).toBeGreaterThan(0);
          for (const k of texts) {
            const m = textIn(s, regions[k]);
            console.log(`V02 web good-material ${id} focused ${mode} forced=${forced} ${k}: ${m.text}`);
            expectTextMin(m, min, `${id} focused ${k}`);
          }
          if (id === 'email') {
            const e = edge(s, (r.left - 4) * DPR, (r.top + 24) * DPR, 1, 0, 10 * DPR);
            expect(e.outside, `1.4.11: the focused field's edge: ${e.text}`).toBeGreaterThanOrEqual(3);
          }
          await page.goto('about:blank');
          await openIn(page, 'good-material', mode, forced);
          // The button's fill at rest: a point inside its outline, left of
          // the text, in the middle of its height.
          const fillAt = [Math.round((r.left + 6) * DPR), Math.round(r.cy * DPR)];
          const fillBox = { left: r.left + 4, top: r.cy - 2, right: r.left + 8, bottom: r.cy + 2 };
          const restShot = await steadyShot(page, [fillBox, leftStrip(r)]);
          const rest = restShot.at(...fillAt);
          // Hovered: the target under the mouse, its outline changed.
          await page.mouse.move(r.cx, r.cy);
          await expect.poll(() => cursorOf(page)).toBe(id === 'email' ? 'text' : 'pointer');
          const hover = await hoverWitness(page, c, r.cx, r.cy, restShot, r);
          expect(hover.under, `${id} is the element under the mouse`).toBe(true);
          expect(hover.changed, `${id}'s outline changed with the hover`).toBeGreaterThan(0);
          expect(hover.focused, `${id} hovered, not focused`).toBe(false);
          s = await steadyShot(page, [...texts.map((k) => regions[k]), fillBox]);
          if (id === 'send') expect(s.at(...fillAt), 'the hovered button\'s fill changed from rest').not.toBe(rest);
          const hovered = s.at(...fillAt);
          for (const k of texts) {
            const m = textIn(s, regions[k]);
            console.log(`V02 web good-material ${id} hovered ${mode} forced=${forced} ${k}: ${m.text}`);
            expectTextMin(m, min, `${id} hovered ${k}`);
          }
          if (id === 'send') {
            // Held 2 s, against a baseline of the button focused and
            // hovered (heldGate): the press must add its own change to
            // that, and take it away again on release.
            const g = await heldGate(page, c, r, fillBox);
            const fh = textIn(await steadyShot(page, [regions.send, fillBox]), regions.send);
            console.log(`V02 web good-material send focused and hovered ${mode} forced=${forced}: ${fh.text}`);
            expectTextMin(fh, min, 'send focused and hovered');
            await page.mouse.down();
            await page.waitForTimeout(2000);
            s = await steadyShot(page, [regions.send, fillBox]);
            const held = await g.check(s);
            console.log(`V02 web good-material send held ${mode} forced=${forced}: ${JSON.stringify(held)}`);
            expect(held.ok, `the button held: ${JSON.stringify(held)}`).toBe(true);
            const m = textIn(s, regions.send);
            console.log(`V02 web good-material send held ${mode} forced=${forced}: ${m.text}`);
            if (mode === 'light' && forced === 'none') {
              // FL-524: Material stacks the focus, hover and press overlays
              // and the splash; written to fail when that changes, so that
              // the entry is updated.
              expect(judgedText(m), `send held: ${m.text}`).toBe(true);
              expect(m.lowest, `FL-524, send held: ${m.text}`).toBeLessThan(4.5);
              expect(m.lowest, `FL-524, send held: ${m.text}`).toBeGreaterThan(4.0);
            } else {
              expectTextMin(m, min, 'send held');
            }
            await page.mouse.up();
            await g.expectReleased();
          }
          await park(page);
        });
      }

      test(`good-cupertino: the placeholder with the field focused (forced colours ${forced})`, async ({ page }) => {
        await openIn(page, 'good-cupertino', mode, forced);
        const { regions } = await regionsOf(page, 'good-cupertino');
        const c = control(page, 'good-cupertino', 'email');
        expect(await focusByTab(page, c)).toBe(true);
        const s = await steadyShot(page, [regions.placeholder], [regions.placeholder]);
        const m = textIn(s, regions.placeholder);
        console.log(`V02 web good-cupertino focused ${mode} forced=${forced}: ${m.text}`);
        expectTextMin(m, min, 'good-cupertino focused placeholder');
      });
    }
  });
}

test.describe('forced colours turned on and off while the example is open', () => {
  test.afterEach(async ({ page }) => restore(page));
  for (const [slug, follows] of [['good-material', true], ['good-cupertino', true], ['bad-ignores-preference', false], ['bad-no-contrast-variant', false]]) {
    test(`${slug} ${follows ? 'follows' : 'draws the same colours'}`, async ({ page }) => {
      await openIn(page, slug, 'light', 'none');
      const before0 = await measure(page, slug, 'light', `${slug} live before`);
      await page.emulateMedia({ forcedColors: 'active' });
      expect((await mediaOf(page)).forced).toBe('active');
      if (follows) {
        await expect.poll(async () => changedBy(before0, await measure(page, slug, 'light', `${slug} live on`)), { timeout: 5000 })
          .toBeGreaterThan(2);
      } else {
        await page.waitForTimeout(1500);
        expect(changedBy(before0, await measure(page, slug, 'light', `${slug} live on`))).toBe(0);
      }
      await page.emulateMedia({ forcedColors: 'none' });
      expect((await mediaOf(page)).forced).toBe('none');
      await expect.poll(async () => changedBy(before0, await measure(page, slug, 'light', `${slug} live off`)), { timeout: 5000 })
        .toBe(0);
    });
  }
});

// FL-501 (V12's): `prefers-contrast: more` sets nothing, so good-material
// draws its colours without the request; the page's own media query matches
// it. Forced colours, in the same test, is the control that does change
// the example. Written to fail when the engine reads prefers-contrast.
test('prefers-contrast: more leaves good-material as without it, and forced colours, the control, changes it', async ({ page }) => {
  try {
    const off = await measured(page, 'good-material', 'light', 'none');
    await page.goto('about:blank');
    await openIn(page, 'good-material', 'light', 'none', { contrast: 'more' });
    const more = await measure(page, 'good-material', 'light', 'good-material light prefers-contrast more');
    expect(changedBy(off, more), 'prefers-contrast: more changed a colour').toBe(0);
    await page.goto('about:blank');
    const forced = await measured(page, 'good-material', 'light', 'active');
    expect(changedBy(off, forced)).toBeGreaterThan(2);
  } finally {
    await restore(page);
  }
});

// The web VoiceOver walk's witness that the request for more contrast is off
// (v02_contrast_witness.js; the third review of pull request 226): in
// Chromium, at the VoiceOver config's viewport and scale, the witness reads
// "off" with forced colours none and "on" with them active, so the off
// assertion rejects the on state. WebKit is not installed on CI (Chromium
// only), so this spec does not launch it: the VoiceOver gate itself reads
// the witness "on" with forced colours active before it reads "off", in
// whichever browser it walks, before every walk (the fourth review). Its
// colours on known pixels, and a pixel that is neither, judged on made-up
// values.
test.describe('the web VoiceOver walk\'s contrast witness tells off from on', () => {
  test('on made-up colours: off, on, and neither', () => {
    expect(contrastStateOf(OFF_TEXT)).toBe('off');
    expect(contrastStateOf(0x4a4a53)).toBe('off');
    expect(contrastStateOf(ON_TEXT)).toBe('on');
    expect(contrastStateOf(0x050505)).toBe('on');
    expect(contrastStateOf(0x2b2c34), 'the outline on, a darkest pixel that is neither').toBeNull();
    expect(contrastStateOf(0x767680), 'the outline off').toBeNull();
    expect(contrastStateOf(0x1b1b21), 'the body text').toBeNull();
    const s = capture(4, 3, [0xfbf8ff, 0xfbf8ff, 0x767680, 0xfbf8ff, 0xfbf8ff, OFF_TEXT, 0x9a9aa0, 0xfbf8ff, 0xfbf8ff, 0xfbf8ff, 0xfbf8ff, 0xfbf8ff]);
    expect(darkestIn(s, { left: 0, top: 0, right: 4, bottom: 3 })).toEqual({ darkest: OFF_TEXT, n: 12 });
    expect(darkestIn(s, { left: 2, top: 0, right: 4, bottom: 1 })).toEqual({ darkest: 0x767680, n: 2 });
    expect(() => darkestIn(s, { left: 0, top: 0, right: 5, bottom: 3 })).toThrow(RangeError);
    const d = capture(3, 1, [0x121318, WITNESS_COLOURS.dark.off, 0x908f9a]);
    expect(darkestIn(d, { left: 0, top: 0, right: 3, bottom: 1 }, { lightest: true }).darkest).toBe(WITNESS_COLOURS.dark.off);
    expect(contrastStateOf(WITNESS_COLOURS.dark.off, 'dark')).toBe('off');
    expect(contrastStateOf(WITNESS_COLOURS.dark.on, 'dark')).toBe('on');
    expect(contrastStateOf(WITNESS_COLOURS.dark.off, 'light'), 'a dark mode colour read in light mode').toBeNull();
    expect(contrastStateOf(0xe4e1e9, 'dark'), 'the dark body text').toBeNull();
  });

  for (const [name, device] of [['chromium', 'Desktop Chrome']]) {
    test(`in ${name}, at the VoiceOver config's viewport, light and dark: off without forced colours, on with them, each refusing the other`, async ({ playwright, baseURL }) => {
      const browser = await playwright[name].launch();
      try {
        const context = await browser.newContext({ ...playwright.devices[device], baseURL });
        const page = await context.newPage();
        for (const mode of MODES) {
          const read = {};
          for (const forced of ['none', 'active']) {
            await page.goto('about:blank');
            await page.emulateMedia({ colorScheme: mode, forcedColors: forced, contrast: 'no-preference' });
            await page.goto(`/#/t/V02/${WITNESS_SLUG}`, { waitUntil: 'load' });
            await expect(exampleHeading(page)).toBeVisible({ timeout: 20000 });
            const field = byId(page, WITNESS_FIELD);
            await expect.poll(async () => (await readWitness(page, field, mode)).state, { timeout: 10000 }).not.toBeNull();
            await page.waitForTimeout(600);
            read[forced] = await readWitness(page, field, mode);
            console.log(`V02 web contrast witness ${name} ${mode} forced=${forced}: ${mode === 'dark' ? 'lightest' : 'darkest'} ${hex(read[forced].darkest)} (${read[forced].area}), read ${read[forced].state}`);
          }
          expect(read.none.state, `${name} ${mode}: the witness with forced colours none`).toBe('off');
          expect(read.active.state, `${name} ${mode}: the witness with forced colours active (the off assertion must reject it)`).toBe('on');
        }
        await context.close();
      } finally {
        await browser.close();
      }
    });
  }

  // withClaimedAppearance, the VoiceOver spec's own gate, with a made-up walk:
  // it reads the witness "on" with forced colours active, sets the claimed
  // state, reads it "off", opens the example, walks, and puts the media
  // back. On a page whose media queries say "off" while forced colours are
  // in fact active (the third review's case: the queries and the page's
  // colour satisfied, Flutter drawing the request), it fails at the "off"
  // witness and never walks; on a page where forced colours never take, so
  // the witness could not tell (the fourth review's), it fails at the "on"
  // control and never walks.
  const openGoodCupertino = (page) => async () => {
    await page.goto('/#/t/V02/good-cupertino', { waitUntil: 'load' });
    await expect(exampleHeading(page)).toBeVisible({ timeout: 20000 });
  };

  test('the VoiceOver spec\'s gate passes with the request off, walks once, and puts the media back', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark', forcedColors: 'active', contrast: 'more' });
    const lines = [];
    let walked = 0;
    await withClaimedAppearance(page, (l) => lines.push(l), openGoodCupertino(page), async () => { walked++; });
    expect(walked).toBe(1);
    expect(lines.some((l) => l.startsWith(`witness: ${WITNESS_SLUG}'s field drawn with darkest #000000`) && l.endsWith('the request on')), lines.join('\n')).toBe(true);
    expect(lines.some((l) => l.startsWith(`witness: ${WITNESS_SLUG}'s field drawn with darkest #46464F`) && l.endsWith('the request off')), lines.join('\n')).toBe(true);
    expect(await mediaOf(page)).toEqual({ scheme: 'dark', forced: 'active', more: true });
    await page.emulateMedia({ colorScheme: 'light', forcedColors: 'none', contrast: 'no-preference' });
  });

  test('the VoiceOver spec\'s gate rejects the request drawn on behind media queries that say off, and never walks', async ({ page }) => {
    const lying = new Proxy(page, {
      get(target, key) {
        if (key === 'emulateMedia') return (o) => target.emulateMedia({ ...o, forcedColors: 'active' });
        if (key === 'evaluate') return () => Promise.resolve({ scheme: 'light', forced: 'none', more: false });
        const v = target[key];
        return typeof v === 'function' ? v.bind(target) : v;
      },
    });
    let walked = 0;
    try {
      await expect(withClaimedAppearance(lying, () => {}, openGoodCupertino(page), async () => { walked++; }))
        .rejects.toThrow(/the request for more contrast is drawn off/);
      expect(walked).toBe(0);
      expect((await mediaOf(page)).forced, 'forced colours were in fact active').toBe('active');
    } finally {
      await page.emulateMedia({ colorScheme: 'light', forcedColors: 'none', contrast: 'no-preference' });
    }
  });

  test('the VoiceOver spec\'s gate rejects a browser whose witness never reads the request on, and never walks', async ({ page }) => {
    const blind = new Proxy(page, {
      get(target, key) {
        if (key === 'emulateMedia') return (o) => target.emulateMedia({ ...o, forcedColors: 'none' });
        const v = target[key];
        return typeof v === 'function' ? v.bind(target) : v;
      },
    });
    let walked = 0;
    try {
      await expect(withClaimedAppearance(blind, () => {}, openGoodCupertino(page), async () => { walked++; }))
        .rejects.toThrow(/the request for more contrast is drawn on/);
      expect(walked).toBe(0);
    } finally {
      await page.emulateMedia({ colorScheme: 'light', forcedColors: 'none', contrast: 'no-preference' });
    }
  });
});

// S16's tests of its walk and judge (web_tests/s16_language_page_parts.spec.js
// on main), with the S08 to S12 judge update's (s12_hiding_content.spec.js on
// branch origin/web-vo-judges-s08-s12): the positions row, a stop's " / "
// escaped, both wordings of VoiceOver's help message, and the end witness's
// move back reading that help, as V01's spec has them (web_tests/v01_colour_contrast.spec.js,
// on main since pull request 223). VO_SLUG is the example whose screen the made-up walks
// are drawn on, with MADE_UP as its content (V01's tiles: four stops, three
// of them buttons, which the help-message rule needs, as V12's spec does on
// its own screens); WRONG_TITLE is another V02 example's title, read where VO_SLUG's is expected; TIED is a help message
// that the positions tie to the stop before it (helpAfterStop), at `after`
// in the whole screen of `slug`.
const VO_SLUG = 'bad-ignores-preference';
const MADE_UP = ['Calendar view', 'Day button', 'Week current item button', 'Month button'];
const WRONG_TITLE = `heading level 1 ${EXAMPLE_SCREENS['bad-hovered-error'][0]}`;
const BUTTON_HELP = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space.';
const TIED = {
  slug: VO_SLUG,
  // Its field, the stop before its last: the screen's own stops, the
  // heading, the text, the field.
  after: screenStops(VO_SLUG).length + 2,
  help: 'You are currently on a text field, inside of web content.',
};
// The end witness's move back may read VoiceOver's help about the stop
// before the last (witnessBackHolds; the principal's decision of
// 2026-11-28): `pair` is a reading with a spoken role and a stop after it,
// `help` names that role, `wrongHelp` another; `row` is the transcript row
// whose stop before the last is `pair`'s first.
const WITNESS = {
  row: 'good-material',
  help: 'You are currently on a text field, inside of web content.',
  wrongHelp: BUTTON_HELP,
  pair: [readingOf(EXPECTED_STOPS['good-material'][1]), 'Send button'],
};

// How the web VoiceOver spec judges one walk's stops (judgeWalk, S16's, on
// S08's judgeExampleWalk). The walks here are made up; VoiceOver is not
// used. Each test names every case it holds, and fails on the first case
// whose verdict is not the one given, with the case's name.
test.describe('the VoiceOver example walks are judged on every walk', () => {
  const own = screenStops(VO_SLUG);
  const expected = MADE_UP;
  const [calendar, day, week, month] = expected;
  const TEXT_FIELD_HELP = 'You are currently on a text field, inside of web content.';
  const HEADING_HELP = 'You are currently on a heading level 1, inside of web content.';
  // VoiceOver's other wording, as S08's ninth web recording read it.
  const IN_BUTTON_HELP = 'You are currently in a button, inside of web content.';
  const IN_GROUP_HELP = 'You are currently in a empty group.';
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
      ['a tile read without its role', 'wrong', screen(calendar, 'Day', week, month), true],
      ['the chosen tile read without its state', 'wrong', screen(calendar, day, 'Week button', month), true],
      ['a stop read in other words', 'wrong', screen('Calendar views', day, week, month), true],
      ['a tile missing', 'wrong', screen(calendar, day, month), true],
      ['the last stop missing', 'wrong', screen(calendar, day, week), true],
      ['the tiles in another order', 'wrong', screen(calendar, week, day, month), true],
      ['a stop after the last expected one', 'wrong', [...whole, 'Extra'], true],
      ['another example\'s screen', 'wrong', [...screenStops('bad-hovered-error'), EXAMPLE_HEADING, ...expected], true],
      ['an empty stop put in, so that every later stop comes late', 'wrong', screen('', ...expected), true],
      ['the title read as an empty phrase, every later stop right', 'incomplete', ['', ...own.slice(1), EXAMPLE_HEADING, ...expected], true],
      ['a tile read as an empty phrase, every other stop right', 'incomplete', screen(calendar, '', week, month), true],
      ['an empty first stop and a wrong reading later', 'wrong', ['', ...own.slice(1), EXAMPLE_HEADING, calendar, 'Day', week, month], true],
      ['an empty first stop and a walk that reached the end short', 'wrong', ['', ...own.slice(1), EXAMPLE_HEADING, calendar], true],
      ['an empty phrase after the last expected stop', 'wrong', [...whole, ''], true],
      ['every stop an empty phrase', 'incomplete', Array(n).fill(''), true],
      ['a help message with no positions recorded', 'wrong', [...whole, BUTTON_HELP], true],
      ['no title', 'wrong', [...own.slice(1), EXAMPLE_HEADING, ...expected], true],
      ['no defect', 'wrong', [own[0], own[1], EXAMPLE_HEADING, ...expected], true],
      ['no heading', 'wrong', [...own, ...expected], true],
      // A walk that ran out of moves is wrong (judgeWalk, rule 4): with 40
      // moves it can only have gone on past the screen.
      ['an empty walk that ran out of moves', 'wrong', [], false],
      ['a walk that ran out of moves after the heading', 'wrong', screen(), false],
      ['every stop read, but the end not reached', 'wrong', whole, false],
    ], (stops, reachedEnd) => judgeWalk(stops, reachedEnd, expected, own));
  });

  test('a help message, in either wording, is left out only when tied to the stop before it, by position and spoken role', () => {
    const h = own.length + 1; // the index of the first stop after the heading
    check([
      ['help after the last tile\'s stop, at its position', 'complete',
        screen(calendar, day, week, month, BUTTON_HELP), at(screen(calendar, day, week, month, BUTTON_HELP), [h + 4])],
      ['help after the chosen tile\'s stop, at its position', 'complete',
        screen(calendar, day, week, BUTTON_HELP, month), at(screen(calendar, day, week, BUTTON_HELP, month), [h + 3])],
      ['help in the other wording after Day\'s stop, at its position', 'complete',
        screen(calendar, day, IN_BUTTON_HELP, week, month), at(screen(calendar, day, IN_BUTTON_HELP, week, month), [h + 2])],
      ['"in a empty group" after Day\'s stop, at its position (the roles differ)', 'wrong',
        screen(calendar, day, IN_GROUP_HELP, week, month), at(screen(calendar, day, IN_GROUP_HELP, week, month), [h + 2])],
      ['help in the other wording at a new position after the whole screen', 'wrong', [...whole, IN_BUTTON_HELP], at([...whole, IN_BUTTON_HELP])],
      ['help at a new position after the whole screen (an extra element)', 'wrong', [...whole, BUTTON_HELP], at([...whole, BUTTON_HELP])],
      ['a text field\'s help at a new position after the whole screen', 'wrong', [...whole, TEXT_FIELD_HELP], at([...whole, TEXT_FIELD_HELP])],
      ['button help after a text with no role, at its position', 'wrong', screen(calendar, BUTTON_HELP, day, week, month),
        at(screen(calendar, BUTTON_HELP, day, week, month), [h + 1])],
      ['help naming another role than the stop before it, at its position', 'wrong',
        screen(calendar, day, TEXT_FIELD_HELP, week, month), at(screen(calendar, day, TEXT_FIELD_HELP, week, month), [h + 2])],
      ['help in place of an expected stop', 'wrong', screen(calendar, day, BUTTON_HELP, month), at(screen(calendar, day, BUTTON_HELP, month))],
      ['help after an empty stop, at its position', 'wrong', screen(calendar, '', BUTTON_HELP, week, month),
        at(screen(calendar, '', BUTTON_HELP, week, month), [h + 2])],
      ['help with positions of the wrong length', 'wrong', screen(calendar, day, BUTTON_HELP, week, month), at(whole)],
      ['help and a wrong reading', 'wrong', screen(calendar, 'Day', BUTTON_HELP, week, month),
        at(screen(calendar, 'Day', BUTTON_HELP, week, month), [h + 2])],
      // helpRole gives "heading level 1", which is not spokenRole's
      // "heading": a made-up heading help is not left out (the rule errs
      // toward failing).
      ['a heading help with its level after the title, at its position', 'wrong', [own[0], HEADING_HELP, ...whole.slice(1)],
        at([own[0], HEADING_HELP, ...whole.slice(1)], [1])],
      ['button help after the title heading, at its position', 'wrong', [own[0], BUTTON_HELP, ...whole.slice(1)],
        at([own[0], BUTTON_HELP, ...whole.slice(1)], [1])],
      ['no help message', 'complete', whole, at(whole)],
    ], (stops, positions) => judgeWalk(stops, true, expected, own, positions));
  });

  test('a reading\'s spoken role comes from its role part only, and a help message, in either wording, names its role', () => {
    const roles = [
      ['heading level 1 Theme that ignores the request', 'heading'],
      ['heading level 2 Example', 'heading'],
      ['Week current item button', 'button'],
      ['Send button', 'button'],
      ['Send me updates unchecked checkbox', 'checkbox'],
      ['Day Not selected radio button, 1 of 3', 'radio button'],
      ['Calendar view radio group', 'radio group'],
      ['end of Calendar view radio group', null],
      ['Email edit text', 'text field'],
      ['Email Required edit text', 'text field'],
      ['Calendar view', null],
      ['Harbour', null],
      ['We reply within two days.', null],
      ['Good example for High contrast preference. Material.', null],
      ['Defect: Asking for more contrast changes nothing.', null],
      ['Email Not valid edit text', 'text field'],
    ];
    for (const [reading, role] of roles) expect(spokenRole(reading), reading).toBe(role);
    expect(helpRole(BUTTON_HELP)).toBe('button');
    expect(helpRole(TEXT_FIELD_HELP)).toBe('text field');
    expect(helpRole(IN_BUTTON_HELP)).toBe('button');
    expect(helpRole(IN_GROUP_HELP)).toBe('group');
    expect(helpRole('Calendar view')).toBe(null);
    for (const help of [BUTTON_HELP, TEXT_FIELD_HELP, IN_BUTTON_HELP, IN_GROUP_HELP]) expect(VO_HELP.test(help), help).toBe(true);
    expect(VO_HELP.test('You are currently at the top.')).toBe(false);
  });
});

// How the walks are made again (runWalks), judged by judgeWalk as the
// VoiceOver spec's walks are, and the screens and lists every judge reads.
test.describe('the VoiceOver walks are made again only while incomplete', () => {
  const own = screenStops(VO_SLUG);
  const expected = MADE_UP;
  const whole = [...own, EXAMPLE_HEADING, ...expected];

  test('every screen: a bad example\'s own stops end with its defect, no screen has a custom solution note, and no expected stop is empty, help, or anything a recorded phrase cannot be', () => {
    for (const slug of Object.keys(EXAMPLE_SCREENS)) {
      if (slug.startsWith('bad-')) expect(screenStops(slug).at(-1), slug).toMatch(/^Defect: /);
      expect(screenStops(slug).some((s) => s.startsWith('Custom solution')), slug).toBe(false);
    }
    for (const [row, { expected: stops, screen }] of Object.entries(TRANSCRIPT_ROWS)) {
      // A recorded phrase is spokenText's: no line break, no white space
      // doubled or at either end. A marked text field's sample reading is
      // one, and is the stop (matchesStop).
      for (const entry of [...screen, ...stops]) {
        const s = readingOf(entry);
        expect(s !== '' && !VO_HELP.test(s) && spokenText(s) === s && matchesStop(s, entry), `${row}: "${s}"`).toBe(true);
      }
    }
    expect(Object.keys(EXPECTED_STOPS)).toEqual(Object.keys(EXAMPLE_SCREENS));
    expect(Object.keys(TRANSCRIPT_ROWS)).toEqual(Object.keys(EXAMPLE_SCREENS));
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

// The walk (collectWalk in web_tests/vo/v02_vo_walks.js), driven by made-up
// screens and captures: a screen is a list of elements, each a phrase at a
// position; `next` and `previous` move a cursor over it, and `capture`
// reads what a capture function makes of the element the cursor is on.
test.describe('the VoiceOver walk keeps every unchanged read and needs a witness for its end', () => {
  const slug = VO_SLUG;
  const own = screenStops(slug);
  const expected = MADE_UP;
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
      // walk fails for good: the help rule cannot leave it out.
      ['a help message at the last element\'s position, after its reading', await drive(screen, (c, el, n) => (
        n > words.length && c === words.length - 1 ? { phrase: TIED.help, position: at(words.length - 1) } : el)), 'wrong'],
    ];
    for (const [what, walk, verdict] of cases) {
      expect(judge(walk).verdict, `${what}: ${JSON.stringify(walk)}`).toBe(verdict);
    }
  });

  test('the reviewer\'s frozen capture, with elements after the last expected stop, would pass without the witness, and fails with it', async () => {
    const elements = [...screen, { phrase: 'Week current item button', position: at(80) }, extra];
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
    // gap makes the walk incomplete, walked again. Three from the end, so
    // that neither of the last two, which the witness reads, is the one lost.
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
// (judgeTranscript in web_tests/vo/v02_vo_walks.js), never skipped: every
// browser and row once, walks in order, the last complete, each walk with
// its start, positions and unresolved-reads rows and the last with its end
// witness row. Made-up transcripts test the judge first.
test.describe('the web VoiceOver transcript is judged again from what it recorded', () => {
  const rows = Object.keys(TRANSCRIPT_ROWS);
  const R = rows[0];
  // A row's whole screen as a made-up walk reads it (a marked text field
  // read as its sample, readingOf).
  const whole = (row) => wholeScreen(TRANSCRIPT_ROWS[row].expected, TRANSCRIPT_ROWS[row].screen).map(readingOf);
  const pos = (i) => `318, ${251 + 40 * i}, 1011, ${271 + 40 * i}`;
  const placesOf = (stops) => stops.map((_, i) => pos(i));
  const witnessOf = (stops) => ({ back: { phrase: stops.at(-2), position: pos(stops.length - 2) }, forward: { phrase: stops.at(-1), position: pos(stops.length - 1) } });
  const BACK = { phrase: '', position: '30, 147, 70, 187' };
  // A walk's rows as the VoiceOver spec logs them; `end` false leaves out
  // the end row, as for a walk that ran out of moves.
  const walkRows = (row, n, stops, verdict, { end = true, unresolved = [], positions = placesOf(stops), start = BACK } = {}) => [
    transcriptRow(row, n, stops, verdict, 'x'), startRow(row, n, start), positionsRow(row, n, positions),
    // The end row read where the positions row recorded the last two
    // stops: an end witness holds only there (the sixth review).
    ...(end ? [endRow(row, n, {
      back: { phrase: stops.at(-2), position: positions.at(-2) }, forward: { phrase: stops.at(-1), position: positions.at(-1) },
    })] : []), unresolvedRow(row, n, unresolved)];
  const rowsOf = (row, n = 1) => walkRows(row, n, whole(row), 'complete');
  const section = (browser, lines) => ['', `## ${browser}`, '', '| Example | Spoken, in order |', '| --- | --- |', ...lines];
  const transcript = (rowsFor) => ['# V02 High contrast preference: VoiceOver transcript (web, macOS)', '',
    passResult(), ...BROWSERS.flatMap((b) => section(b, rowsFor(b)))].join('\n');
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
    expect(helped[TIED.after], 'TIED.after is the stop the help is about').toBe(readingOf(EXPECTED_STOPS[VO_SLUG][1]));
    const exhausted = Array.from({ length: 20 }, (_, i) => w[i % w.length]);
    const cases = [
      ['a whole walk of every row in both browsers', transcript(right), true],
      // The result line (the coordinator's rule of 2026-11-28): exactly
      // one, a pass, counting every browser and example.
      ['no result line', transcript(right).replace(`${passResult()}\n`, ''), false],
      ['the result recorded FAIL, every walk complete', transcript(right).replace(passResult(),
        `Result: FAIL (${expectedPasses()} passed (2.0m))`), false],
      ['the result line twice', transcript(right).replace(passResult(), `${passResult()}\n${passResult()}`), false],
      ['a pass and a fail', transcript(right).replace(passResult(), `${passResult()}\nResult: FAIL (1 failed (2.0m))`), false],
      ['a pass counting one too few', transcript(right).replace(passResult(),
        `Result: PASS (${expectedPasses() - 1} passed (2.0m))`), false],
      ['a pass with a flaky test', transcript(right).replace(passResult(),
        `Result: PASS (${expectedPasses() - 1} passed (2.0m); 1 flaky)`), false],
      ['a pass with no summary', transcript(right).replace(passResult(), 'Result: PASS'), false],
      ['an empty transcript', '', false],
      ['sixteen copies of one walk row', transcript(() => Array(8).fill(one)), false],
      ['sixteen copies of one walk\'s rows', transcript(() => Array(8).fill(rowsOf(R)).flat()), false],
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
      ['a browser section missing', [passResult(), ...section('chromium', right())].join('\n'), false],
      ['an unknown browser section', [transcript(right), ...section('firefox', [])].join('\n'), false],
      ['an unknown example', transcript(() => [...right(), ...walkRows('good-other', 1, w, 'complete')]), false],
      ['a malformed row', transcript(() => [...right(), `| \`${R}-walk-x\` | something |`]), false],
      ['a row outside any section', [one, transcript(right)].join('\n'), false],
      ['walk 2 with no walk 1', transcript(() => right().map((r) => r.replace(`${R}-walk-1`, `${R}-walk-2`))), false],
      ['the last walk recorded wrong', replaced('', transcriptRow(R, 1, w, 'wrong', 'x')), false],
      ['the last walk recorded incomplete', replaced('', transcriptRow(R, 1, w, 'incomplete', 'x')), false],
      ['the old form, only what follows the heading', transcript(() => rows.flatMap((row) =>
        walkRows(row, 1, TRANSCRIPT_ROWS[row].expected.map(readingOf), 'complete'))), false],
      ['another row\'s screen stops', replaced('', transcriptRow(R, 1, [...TRANSCRIPT_ROWS[rows.at(-1)].screen, ...w.slice(h)], 'complete', 'x')), false],
      ['a walk whose title is an empty phrase', replaced('', transcriptRow(R, 1, ['', ...w.slice(1)], 'complete', 'x')), false],
      ['a stop past the end, empty', transcript(() => rows.flatMap((row) => (row === R ? walkRows(R, 1, [...w, ''], 'complete') : rowsOf(row)))), false],
      // A button read without its role.
      ['the Send button read without its role', transcript(() => rows.flatMap((row) => (row === 'bad-hovered-error'
        ? walkRows(row, 1, whole(row).map((s) => (s === 'Send button' ? 'Send' : s)), 'complete') : rowsOf(row)))), false],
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
      // An unresolved read is an unchanged read.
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
    ];
    for (const [what, text, ok] of cases) {
      const problems = judgeTranscript(text);
      expect(problems.length === 0, `${what}: ${problems.join('; ') || 'no problems'}`).toBe(ok);
    }
  });

  test('the end witness\'s move back: the stop before the last, or VoiceOver\'s help about it, in either wording, at exactly its recorded position', async () => {
    const [a, b] = WITNESS.pair;
    const at = (i) => `318, ${251 + 40 * i}, 1011, ${271 + 40 * i}`;
    const stops = ['heading level 2 Example', a, b];
    const positions = [at(0), at(1), at(2)];
    const inHelp = WITNESS.help.replace(/^You are currently on /, 'You are currently in ');
    const cases = [
      ['the stop before the last, read again', { phrase: a, position: at(1) }, positions, true],
      ['help naming its role, at its recorded position', { phrase: WITNESS.help, position: at(1) }, positions, true],
      ['help in the other wording naming its role, at its recorded position', { phrase: inHelp, position: at(1) }, positions, true],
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
      ['the same in the other wording', helpEnd(inHelp, wp.at(-2)), true],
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

  // The Cupertino fields' names hold a line break: the page's aria-label is
  // "Email\nRequired". tool/voiceover_web.py reads each console line
  // "V02VO <browser> <row> | <text>" to the end of the line only (its
  // regular expression, `^V02VO (\S+) (\S+) \| (.*)$` with re.M, copied in
  // toolRows), so a phrase holding a line break would cut its row in two.
  // The walk records every phrase through spokenText; this test drives the
  // collector with captures that hold line breaks, prints the lines as the
  // VoiceOver spec does (walkLogLines), turns them into the transcript as
  // the tool does, and judges it.
  test('a phrase with a line break (the Cupertino field\'s "Email\\nRequired") survives the walk\'s console row and the transcript row', async () => {
    const toolRows = (log) => {
      const out = new Map();
      for (const [, browser, slug, spoken] of log.matchAll(/^V02VO (\S+) (\S+) \| (.*)$/gm)) out.set(`${browser} ${slug}`, spoken);
      return BROWSERS.flatMap((b) => section(b, [...out].filter(([k]) => k.startsWith(`${b} `))
        .map(([k, spoken]) => `| \`${k.slice(b.length + 1)}\` | ${spoken} |`)));
    };
    const transcriptOf = (log) => ['# V02 High contrast preference: VoiceOver transcript (web, macOS)', '', passResult(), ...toolRows(log)].join('\n');
    const raw = (s) => s.replace('Email Required', 'Email\nRequired');
    expect(raw(readingOf(EXPECTED_STOPS['good-cupertino'][0])), 'the field\'s name as the page has it').toBe('Email\nRequired edit text');
    expect(spokenText('Email\nRequired  edit text\n')).toBe('Email Required edit text');
    // One walk of every example in both browsers, each capture made as the
    // VoiceOver spec makes it, from raw phrases with the page's line break,
    // through `record`.
    const walkLog = async (record) => {
      const lines = [];
      for (const b of BROWSERS) {
        for (const row of rows) {
          const words = whole(row);
          let cursor = -1;
          const latest = await collectWalk({
            next: async () => { cursor = Math.min(cursor + 1, words.length - 1); },
            previous: async () => { cursor = Math.max(cursor - 1, 0); },
            capture: async () => ({ phrase: record(raw(words[cursor])), position: pos(cursor) }),
            start: { phrase: '', position: '30, 147, 70, 187' },
            whole: wholeScreen(TRANSCRIPT_ROWS[row].expected, TRANSCRIPT_ROWS[row].screen),
          });
          const judged = judgeCollectedWalk(latest, TRANSCRIPT_ROWS[row].expected, TRANSCRIPT_ROWS[row].screen);
          lines.push(...walkLogLines(b, row, 1, judged, latest));
        }
      }
      return lines.join('\n');
    };
    const log = await walkLog(spokenText);
    expect(log.split('\n').every((l) => l.startsWith('V02VO ')), 'every printed line is a row').toBe(true);
    expect(log).toContain('| heading level 1 Cupertino grey with a contrast variant / Good example for High contrast preference. Cupertino. / heading level 2 Example / Email Required edit text (complete:');
    expect(judgeTranscript(transcriptOf(log))).toEqual([]);
    // The control: phrases recorded with their line break. The cut rows
    // lose the rest of their walk, and the transcript fails.
    const cut = await walkLog((s) => s);
    expect(cut.split('\n').some((l) => !l.startsWith('V02VO ')), 'a line break cuts a row').toBe(true);
    expect(judgeTranscript(transcriptOf(cut)).length).toBeGreaterThan(0);
  });

  test('the committed recording (docs/evidence/V02/voiceover-web.md) is right, every browser and row once', () => {
    // Never skipped: a missing file fails here, with what to do.
    const file = new URL('../docs/evidence/V02/voiceover-web.md', import.meta.url);
    expect(fs.existsSync(file),
      'docs/evidence/V02/voiceover-web.md is missing: the web VoiceOver recording has not been made yet '
      + '(python3 tool/voiceover_web.py V02, run by the principal only)').toBe(true);
    expect(judgeTranscript(fs.readFileSync(file, 'utf8'))).toEqual([]);
  });
});

// --- "end of group" after the last expected stop ----------------------------
//
// S17's rule (the principal's decision of 2026-12-03; s17_vo_walks.js and
// its tree spec on S17's branch, read, not imported): VoiceOver sometimes
// announces "end of group" as its cursor leaves the screen's content group,
// after the last expected stop, at the page's own bounds. On the examples
// whose last element is inside a group (GROUP_END_EXAMPLES, measured here
// in the page's elements), one such final stop is recorded and not judged,
// with its own end witness; anything else is judged as before. What such a
// row no longer proves: whether VoiceOver announces leaving the group.
test.describe('a trailing "end of group" is recorded and not judged, only by its rule', () => {
  test('the last element of each example marked for "end of group" is inside a group, and the marked set is every example whose last element is', async ({ page }) => {
    const inGroup = [];
    for (const slug of Object.keys(EXPECTED_STOPS)) {
      await open(page, slug);
      const last = MATERIAL.includes(slug) ? control(page, slug, 'send') : control(page, slug, 'email').locator('input');
      if (await last.evaluate((e) => e.closest('[role="group"]') !== null)) inGroup.push(slug);
    }
    expect(new Set(inGroup)).toEqual(GROUP_END_EXAMPLES);
    expect([...GROUP_END_EXAMPLES].every((slug) => Object.hasOwn(EXPECTED_STOPS, slug))).toBe(true);
  });

  const slug = 'good-material';
  const own = screenStops(slug);
  const expected = EXPECTED_STOPS[slug];
  const whole = wholeScreen(expected, own);
  const words = whole.map(readingOf);
  const P = (i) => `318, ${251 + 40 * i}, 1011, ${271 + 40 * i}`;
  const PAGE_BOUNDS = '22, 139, 1302, 859';
  const START = { phrase: '', position: '30, 147, 70, 187' };
  const HELP = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space.';
  const screenOf = (list) => list.map((phrase, i) => ({ phrase, position: P(i) }));
  const withEnd = (elements, phrase = END_OF_GROUP) => [...elements, { phrase, position: PAGE_BOUNDS }];
  /** A walk of `elements`; `reads({ cursor, phase })` may give another capture. */
  const drive = (elements, reads = () => undefined, w = whole) => {
    let cursor = -1;
    let phase = 'walk';
    return collectWalk({
      next: async () => { if (phase === 'back') phase = 'forward'; cursor = Math.min(cursor + 1, elements.length - 1); },
      previous: async () => { phase = 'back'; cursor = Math.max(cursor - 1, 0); },
      capture: async () => reads({ cursor, phase }) ?? elements[cursor],
      start: START,
      whole: w,
    });
  };
  const marked = judgeOptions(slug);
  const judge = (walk, options = marked) => judgeCollectedWalk(walk, expected, own, options);

  test('the judge and the collector: one final "end of group" passes on a marked example; anything else is wrong', async () => {
    expect(marked).toEqual({ endOfGroup: true });
    const right = await drive(withEnd(screenOf(words)));
    expect(right.stops).toEqual([...words, END_OF_GROUP]);
    expect(right.witness).toEqual({ back: { phrase: words.at(-1), position: P(words.length - 1) }, forward: { phrase: END_OF_GROUP, position: PAGE_BOUNDS } });
    const cases = [
      ['the whole screen, then "end of group"', right, marked, 'complete'],
      ['the whole screen with no "end of group" (as before)', await drive(screenOf(words)), marked, 'complete'],
      ['"end of group" on an example not marked', right, { endOfGroup: false }, 'wrong'],
      ['another phrase after the last expected stop', await drive(withEnd(screenOf(words), 'end of list')), marked, 'wrong'],
      ['"end of group" twice', await drive(withEnd(withEnd(screenOf(words)))), marked, 'wrong'],
      ['"end of group" mid-walk', await drive(screenOf([...words.slice(0, -1), END_OF_GROUP, words.at(-1)])), marked, 'wrong'],
      ['"end of group" with the last expected stop missing', await drive(withEnd(screenOf(words.slice(0, -1)))), marked, 'wrong'],
      ['help text in its place', await drive(withEnd(screenOf(words), HELP)), marked, 'wrong'],
      ['the witness back at another position', await drive(withEnd(screenOf(words)),
        ({ phase }) => (phase === 'back' ? { phrase: words.at(-1), position: P(70) } : undefined)), marked, 'wrong'],
      ['the witness forward with another phrase', await drive(withEnd(screenOf(words)),
        ({ phase }) => (phase === 'forward' ? { phrase: 'end of list', position: PAGE_BOUNDS } : undefined)), marked, 'wrong'],
    ];
    for (const [what, walk, options, verdict] of cases) {
      expect(judge(walk, options).verdict, `${what}: ${JSON.stringify(walk.stops)} ${walk.problem ?? ''}`).toBe(verdict);
    }
    expect(judge(right).reason).toMatch(/then "end of group", recorded, not judged$/);
    // A lost read after "end of group", or a witness the walk does not have.
    expect(takeGroupEnd(marked, [...words, END_OF_GROUP], [...words.map((_, i) => P(i)), PAGE_BOUNDS], [words.length + 1], [], right.witness, whole))
      .toHaveProperty('wrong');
    expect(takeGroupEnd(marked, [...words, END_OF_GROUP], [...words.map((_, i) => P(i)), PAGE_BOUNDS], [], [], null, whole))
      .toHaveProperty('wrong');
  });

  test('the retry loop: a walk ending in "end of group" is complete on its first walk; one with "end of group" twice ends the example', async () => {
    const right = await drive(withEnd(screenOf(words)));
    const twice = await drive(withEnd(withEnd(screenOf(words))));
    for (const [what, walks, verdict, made] of [['once', [right], 'complete', 1], ['twice, then a right walk', [twice, right], 'wrong', 1]]) {
      let i = 0;
      let latest;
      const result = await runWalks(async () => { latest = walks[i++]; return latest; }, () => judge(latest));
      expect(result.verdict, what).toBe(verdict);
      expect(i, what).toBe(made);
    }
  });

  test('the transcript judge applies the same rule from the rows', async () => {
    const rowsOf = async (b, s, walk) => walkLogLines(b, s, 1, judgeCollectedWalk(walk, EXPECTED_STOPS[s], screenStops(s), judgeOptions(s)), walk);
    const walkOf = (s) => {
      const list = wholeScreen(EXPECTED_STOPS[s], screenStops(s)).map(readingOf);
      return { list, plain: screenOf(list) };
    };
    const transcriptOf = async (special, at = slug) => {
      const lines = [];
      for (const b of BROWSERS) {
        for (const s of Object.keys(EXPECTED_STOPS)) {
          const walk = b === 'chromium' && s === at ? await special() : await drive(walkOf(s).plain);
          lines.push(...await rowsOf(b, s, walk));
        }
      }
      const out = new Map();
      for (const [, b, row, spoken] of lines.join('\n').matchAll(/^V02VO (\S+) (\S+) \| (.*)$/gm)) out.set(`${b} ${row}`, spoken);
      return ['# V02 High contrast preference: VoiceOver transcript (web, macOS)', '', passResult(),
        ...BROWSERS.flatMap((b) => ['', `## ${b}`, '', '| Example | Spoken, in order |', '| --- | --- |',
          ...[...out].filter(([k]) => k.startsWith(`${b} `)).map(([k, spoken]) => `| \`${k.slice(b.length + 1)}\` | ${spoken} |`)]),
      ].join('\n');
    };
    // Recorded "complete" whatever it judged, so that the transcript judge decides alone.
    const forced = (walk) => async () => walk;
    const asComplete = (text) => text.split('\n').map((l) => (/^\| `[a-z-]+-walk-\d+` \|/.test(l)
      ? l.replace(/ \((?:complete|wrong|incomplete): .*\) \|$/, ' (complete: x) |') : l)).join('\n');
    const right = await drive(withEnd(screenOf(words)));
    expect(judgeTranscript(await transcriptOf(forced(right)))).toEqual([]);
    const wrongs = [
      ['"end of group" twice', await drive(withEnd(withEnd(screenOf(words))))],
      ['another phrase after the last stop', await drive(withEnd(screenOf(words), 'end of list'))],
      ['"end of group" with the last expected stop missing', await drive(withEnd(screenOf(words.slice(0, -1))))],
    ];
    for (const [what, walk] of wrongs) {
      expect(judgeTranscript(asComplete(await transcriptOf(forced(walk)))).length, what).toBeGreaterThan(0);
    }
    // The end row's move back at another position than the last expected stop's.
    const moved = (await transcriptOf(forced(right))).replace(
      `back "${words.at(-1)}" at ${P(words.length - 1)} / forward "${END_OF_GROUP}"`,
      `back "${words.at(-1)}" at ${P(70)} / forward "${END_OF_GROUP}"`);
    expect(judgeTranscript(moved).some((p) => p.includes(END_OF_GROUP))).toBe(true);

    // The first web recording's good-cupertino walk (2026-12-03): the
    // field read "Email Required edit text", then "end of group"; the move
    // back read the field's other form, "Email Required Required edit
    // text", at the field's recorded position. A marked field's other form
    // is its witness at exactly that position, and nowhere else.
    const cup = 'good-cupertino';
    const cupWhole = wholeScreen(EXPECTED_STOPS[cup], screenStops(cup));
    const cupWords = cupWhole.map(readingOf);
    const field = cupWords.length - 1;
    const OTHER = 'Email Required Required edit text';
    const backAs = (position) => ({ phase }) => (phase === 'back' ? { phrase: OTHER, position } : undefined);
    const cupAt = await drive(withEnd(screenOf(cupWords)), backAs(P(field)), cupWhole);
    const cupAway = await drive(withEnd(screenOf(cupWords)), backAs(P(70)), cupWhole);
    const cupJudge = (walk) => judgeCollectedWalk(walk, EXPECTED_STOPS[cup], screenStops(cup), judgeOptions(cup)).verdict;
    expect(cupAt.witness.back).toEqual({ phrase: OTHER, position: P(field) });
    expect(cupJudge(cupAt), 'the other form at the field\'s recorded position').toBe('complete');
    expect(cupJudge(cupAway), 'the other form at another position').toBe('wrong');
    const cupRows = (await transcriptOf(forced(cupAt), cup)).replace(
      /\| `good-cupertino-walk-1` \| (.*) \((?:complete|wrong|incomplete): .*\) \|/, '| `good-cupertino-walk-1` | $1 (complete: x) |');
    expect(judgeTranscript(cupRows), 'the transcript, the other form at the field\'s position').toEqual([]);
    const cupMoved = cupRows.replace(`back "${OTHER}" at ${P(field)}`, `back "${OTHER}" at ${P(70)}`);
    expect(judgeTranscript(cupMoved).length, 'the transcript, the other form at another position').toBeGreaterThan(0);
    // good-material's last stop is a button: no other form is its witness.
    const gmOther = await drive(withEnd(screenOf(words)),
      ({ phase }) => (phase === 'back' ? { phrase: 'Send', position: P(words.length - 1) } : undefined));
    expect(judge(gmOther).verdict, 'a button\'s other words at its position').toBe('wrong');
  });
});

// --- The web VoiceOver text fields ------------------------------------------
//
// V01's rules (the header of web_tests/vo/v02_vo_walks.js): every V02 field is
// one stop, judged by its field pattern; such a field read again in a form of
// a field pattern at exactly its position is a re-read, not a stop, marked on
// the positions row; the end witness on a field may read "" or another form of
// it forward, at exactly its position, and, back, the stop before the last in
// its other form only when that stop is a field, at exactly its position.
// Nothing else is relaxed. V01's own cases, on V02's screens; V01's test of
// its first recording's rows has no V02 counterpart (V02 has no recording
// yet), and V01's field with no hint has none either (every V02 field has a
// hint, a placeholder, or an error).
//
// Each case is a made-up walk through collectWalk and judgeCollectedWalk,
// then the same walk's rows (walkLogLines, as the tool writes them),
// recorded "complete" whatever it judged, in a transcript of right walks,
// through judgeTranscript, which must come to the same verdict from the rows
// alone. Never skipped.
test.describe('the text fields: one stop by a field pattern, a same-position re-read, and the end witness on a field', () => {
  const P = (i) => `318, ${251 + 40 * i}, 1011, ${271 + 40 * i}`;
  const START = { phrase: '', position: '30, 147, 70, 187' };
  const ER = 'Email Required edit text';
  const ERR = 'Email Required Required edit text';
  const EE = 'Email Not valid edit text';
  const ERE = 'Email Required Not valid Required edit text';
  const WRONG_FORMS = ['Email Required Required Required edit text', 'Email edit', 'Email Required edit text button'];
  const HINTED = ['good-material', 'good-cupertino', 'bad-ignores-preference', 'bad-no-contrast-variant'];
  const allOf = (slug) => wholeScreen(EXPECTED_STOPS[slug], screenStops(slug));
  const fieldAt = (slug) => allOf(slug).findIndex(isMarkedField);
  const headingAt = (slug) => screenStops(slug).length;
  const elementsOf = (slug) => allOf(slug).map((e, i) => ({ phrase: readingOf(e), position: P(i) }));
  const withAfter = (slug, after, extra) => {
    const els = elementsOf(slug);
    return [...els.slice(0, after + 1), extra, ...els.slice(after + 1)];
  };
  const walkOn = (slug, reads = () => undefined, elements = elementsOf(slug)) => {
    let cursor = -1;
    let phase = 'walk';
    const visits = new Map();
    return collectWalk({
      next: async () => {
        if (phase === 'back') phase = 'forward';
        cursor = Math.min(cursor + 1, elements.length - 1);
      },
      previous: async () => { phase = 'back'; cursor = Math.max(cursor - 1, 0); },
      capture: async () => {
        const visit = (visits.get(cursor) ?? 0) + 1;
        visits.set(cursor, visit);
        return reads({ cursor, visit, phase }) ?? elements[cursor];
      },
      start: START,
      whole: allOf(slug),
    });
  };
  const readAs = (index, phrase) => ({ cursor }) => (cursor === index ? { phrase, position: P(index) } : undefined);
  const witnessReads = (side, capture) => ({ phase }) => (phase === side ? capture : undefined);
  const transcriptOf = (lines) => {
    const out = new Map();
    for (const [, b, row, spoken] of lines.join('\n').matchAll(/^V02VO (\S+) (\S+) \| (.*)$/gm)) out.set(`${b} ${row}`, spoken);
    return ['# V02 High contrast preference: VoiceOver transcript (web, macOS)', '', passResult(),
      ...BROWSERS.flatMap((b) => ['', `## ${b}`, '', '| Example | Spoken, in order |', '| --- | --- |',
        ...[...out].filter(([k]) => k.startsWith(`${b} `)).map(([k, spoken]) => `| \`${k.slice(b.length + 1)}\` | ${spoken} |`)]),
    ].join('\n');
  };
  const transcriptProblems = async (slug, walk) => {
    const lines = [];
    for (const b of BROWSERS) {
      for (const s of Object.keys(EXPECTED_STOPS)) {
        const w = b === 'chromium' && s === slug ? walk : await walkOn(s);
        lines.push(...walkLogLines(b, s, 1, { verdict: 'complete', reason: 'x' }, w));
      }
    }
    return judgeTranscript(transcriptOf(lines));
  };
  const check = async (cases) => {
    for (const [what, slug, walking, verdict] of cases) {
      const walk = await walking;
      const judged = judgeCollectedWalk(walk, EXPECTED_STOPS[slug], screenStops(slug));
      expect(judged.verdict, `${what}: ${judged.reason}: ${JSON.stringify(walkReadings(walk).readings)}`).toBe(verdict);
      const problems = await transcriptProblems(slug, walk);
      expect(problems.length === 0, `${what}, from the transcript's rows: ${problems.join('; ') || 'no problems'}`)
        .toBe(verdict === 'complete');
    }
  };

  test('every field is a field-pattern stop, by its own pattern', async () => {
    const marked = Object.entries(EXPECTED_STOPS).flatMap(([slug, list]) => list
      .map((entry, i) => [slug, i, entry]).filter(([, , entry]) => typeof entry !== 'string'));
    expect(marked.map(([slug, i, entry]) => [slug, i, entry.kind, String(entry.pattern)])).toEqual([
      ['good-material', 1, 'text field with a hint', String(FIELD_PATTERN)],
      ['good-cupertino', 0, 'text field with a hint', String(FIELD_PATTERN)],
      ['bad-ignores-preference', 1, 'text field with a hint', String(NAME_ONLY_FIELD_PATTERN)],
      ['bad-hovered-error', 1, 'text field with a hint', String(ERROR_FIELD_PATTERN)],
      ['bad-no-contrast-variant', 0, 'text field with a hint', String(FIELD_PATTERN)],
    ]);
    expect(String(FIELD_PATTERN)).toBe('/^Email( Required){0,2} edit text$/');
    expect(String(ERROR_FIELD_PATTERN)).toBe('/^Email( Required)? Not valid( Not valid( Required)?| Required( Not valid)?)? edit text$/');
    expect(String(NAME_ONLY_FIELD_PATTERN)).toBe('/^(Email( Required){0,2} edit text|Email Required)$/');
    const hint = EXPECTED_STOPS['good-cupertino'][0];
    for (const form of ['Email edit text', ER, ERR, 'Email\nRequired edit text', ' Email  Required edit text ']) {
      expect(matchesStop(form, hint), form).toBe(true);
    }
    for (const form of ['', ...WRONG_FORMS, 'email edit text', 'Required edit text', 'Email Required', EE]) {
      expect(matchesStop(form, hint), form).toBe(false);
    }
    const error = EXPECTED_STOPS['bad-hovered-error'][1];
    // The first web recording read "Email Required Not valid Not valid edit
    // text" in both browsers: the label with focus, then the description.
    for (const form of [EE, ERE, 'Email Required Not valid edit text', 'Email\nNot valid edit text',
      'Email Required Not valid Not valid edit text', 'Email Not valid Not valid edit text',
      'Email Required Not valid Not valid Required edit text', 'Email Required Not valid Required Not valid edit text']) {
      expect(matchesStop(form, error), form).toBe(true);
    }
    for (const form of ['', 'Email edit text', ER, ERR, 'Email Not valid', 'Email Enter an email edit text',
      'Email Not valid Not valid Not valid edit text', 'Email Required Not valid Not valid Not valid edit text',
      'Email Required Required Not valid edit text', 'Email Required Not valid Required Required edit text',
      'Not valid Email edit text', 'Email Not valid Not valid', 'Email Not valid edit text button']) {
      expect(matchesStop(form, error), form).toBe(false);
    }
    // No other field takes the error's forms.
    for (const form of ['Email Required Not valid Not valid edit text', EE]) expect(matchesStop(form, hint), form).toBe(false);
    expect(fieldForm(EE) && fieldForm(ER) && !fieldForm('Send button')).toBe(true);
    await check(Object.keys(EXPECTED_STOPS).map((slug) => [`${slug}, its right walk`, slug, walkOn(slug), 'complete']));
  });

  test('a field is one stop in any of its forms; any other form, and a heading read with a word repeated, is wrong', async () => {
    const cases = [];
    for (const slug of HINTED) {
      const f = fieldAt(slug);
      for (const form of ['Email edit text', ER, ERR]) cases.push([`${slug}: the field read "${form}"`, slug, walkOn(slug, readAs(f, form)), 'complete']);
      for (const form of [...WRONG_FORMS, EE]) cases.push([`${slug}: the field read "${form}"`, slug, walkOn(slug, readAs(f, form)), 'wrong']);
    }
    const e = fieldAt('bad-hovered-error');
    for (const form of [EE, ERE]) cases.push([`bad-hovered-error: the field read "${form}"`, 'bad-hovered-error', walkOn('bad-hovered-error', readAs(e, form)), 'complete']);
    for (const form of ['Email edit text', ERR]) cases.push([`bad-hovered-error: the field read "${form}", without its error`, 'bad-hovered-error', walkOn('bad-hovered-error', readAs(e, form)), 'wrong']);
    for (const slug of ['good-material', 'good-cupertino']) {
      cases.push([`${slug}: the heading read "heading level 2 Example Example"`, slug,
        walkOn(slug, readAs(headingAt(slug), 'heading level 2 Example Example')), 'wrong']);
    }
    await check(cases);
  });

  test('a field read again at exactly its position is that stop read again; anything else is a stop', async () => {
    const cup = 'bad-no-contrast-variant';
    const f = fieldAt(cup);
    // As V01's first recording read a Cupertino field in Chromium: one form,
    // then the other at the same position, and that form again for the
    // witness's move forward.
    const reread = await walkOn(cup, ({ cursor, visit }) => (cursor === f && visit > 1 ? { phrase: ERR, position: P(f) } : undefined));
    expect(reread.rereads).toEqual([{ after: f + 1, phrase: ERR, position: P(f) }]);
    expect(reread.stops).toEqual(allOf(cup).map(readingOf));
    expect(reread.witness.forward).toEqual({ phrase: ERR, position: P(f) });
    const { readings, places } = walkReadings(reread);
    expect(readings).toEqual([...allOf(cup).map(readingOf), ERR]);
    expect(places.at(-1)).toBe(rereadAt(P(f)));
    expect(positionsRow(cup, 1, places)).toBe(`| \`${cup}-walk-1-positions\` | ${[...reread.positions, `${REREAD}${P(f)}`].join(' / ')} |`);
    expect(splitReadings(readings, positionsOf(places.join(' / ')))).toEqual(
      { stops: reread.stops, positions: reread.positions, rereads: reread.rereads });
    const gm = 'good-material';
    const g = fieldAt(gm);
    const he = 'bad-hovered-error';
    const h = fieldAt(he);
    await check([
      ['a Cupertino field\'s same-position re-read', cup, reread, 'complete'],
      ['the field read in one form, the other, and the first again, all at its position', cup,
        walkOn(cup, ({ cursor, visit }) => (cursor === f && visit === 2 ? { phrase: ERR, position: P(f) } : undefined)), 'complete'],
      ['good-material\'s field read again in another form at its position, mid-walk', gm,
        walkOn(gm, undefined, withAfter(gm, g, { phrase: 'Email edit text', position: P(g) })), 'complete'],
      ['bad-hovered-error\'s field read again in its focused form at its position, mid-walk', he,
        walkOn(he, undefined, withAfter(he, h, { phrase: ERE, position: P(h) })), 'complete'],
      ['a second field reading at another position, after the last stop', cup,
        walkOn(cup, undefined, withAfter(cup, f, { phrase: ERR, position: P(99) })), 'wrong'],
      ['a second field reading at another position, mid-walk', gm,
        walkOn(gm, undefined, withAfter(gm, g, { phrase: ERR, position: P(98) })), 'wrong'],
      ['"Email Required Required Required edit text" at the field\'s position after it', gm,
        walkOn(gm, undefined, withAfter(gm, g, { phrase: WRONG_FORMS[0], position: P(g) })), 'wrong'],
      ['a field form at the position of a stop that is no field', gm,
        walkOn(gm, undefined, withAfter(gm, g - 1, { phrase: 'Email edit text', position: P(g - 1) })), 'wrong'],
      ['a field form at the heading\'s position after it', cup,
        walkOn(cup, undefined, withAfter(cup, headingAt(cup), { phrase: ER, position: P(headingAt(cup)) })), 'wrong'],
    ]);
  });

  test('the end witness on a field: forward "" or a form of it at exactly its position; back, the other form only for a field at its position', async () => {
    const cup = 'good-cupertino';
    const cf = fieldAt(cup);
    const bad = 'bad-no-contrast-variant';
    const bf = fieldAt(bad);
    const gm = 'good-material';
    const lastAt = (slug) => P(allOf(slug).length - 1);
    await check([
      ['bad-no-contrast-variant: forward "" at the field\'s position', bad, walkOn(bad, witnessReads('forward', { phrase: '', position: P(bf) })), 'complete'],
      ['bad-no-contrast-variant: forward "" at another position', bad, walkOn(bad, witnessReads('forward', { phrase: '', position: P(50) })), 'wrong'],
      ['bad-no-contrast-variant: forward the other form at its position', bad, walkOn(bad, witnessReads('forward', { phrase: ERR, position: P(bf) })), 'complete'],
      ['bad-no-contrast-variant: forward the other form at another position', bad, walkOn(bad, witnessReads('forward', { phrase: ERR, position: P(50) })), 'wrong'],
      ['bad-no-contrast-variant: forward "Email Required Required Required edit text" at its position', bad,
        walkOn(bad, witnessReads('forward', { phrase: WRONG_FORMS[0], position: P(bf) })), 'wrong'],
      // No leniency for any other last stop.
      ['good-material: forward "" on its last stop, a button, at its position', gm,
        walkOn(gm, witnessReads('forward', { phrase: '', position: lastAt(gm) })), 'wrong'],
      ['bad-hovered-error: forward "" on its last stop, a button, at its position', 'bad-hovered-error',
        walkOn('bad-hovered-error', witnessReads('forward', { phrase: '', position: lastAt('bad-hovered-error') })), 'wrong'],
      // The move back: good-material's stop before the last is its field.
      ['good-material: back the field\'s other form at its recorded position', gm,
        walkOn(gm, witnessReads('back', { phrase: 'Email edit text', position: P(fieldAt(gm)) })), 'complete'],
      ['good-material: back the field\'s other form at another position', gm,
        walkOn(gm, witnessReads('back', { phrase: 'Email edit text', position: P(50) })), 'wrong'],
      ['good-material: back "Email Required Required Required edit text" at its position', gm,
        walkOn(gm, witnessReads('back', { phrase: WRONG_FORMS[0], position: P(fieldAt(gm)) })), 'wrong'],
      ['good-material: back "" at the field\'s position', gm, walkOn(gm, witnessReads('back', { phrase: '', position: P(fieldAt(gm)) })), 'wrong'],
      ['good-cupertino: back a field form at the heading\'s position (its stop before the last, no field)', cup,
        walkOn(cup, witnessReads('back', { phrase: ER, position: P(headingAt(cup)) })), 'wrong'],
    ]);
    const stops = [EXAMPLE_HEADING, ER];
    const positions = [P(0), P(1)];
    expect(witnessForwardHolds({ phrase: '', position: P(1) }, stops, positions)).toBe(false);
    expect(witnessForwardHolds({ phrase: ER, position: P(1) }, stops, positions)).toBe(true);
    expect(witnessForwardHolds({ phrase: '', position: P(1) }, stops, positions, allOf(bad))).toBe(true);
    expect(witnessForwardHolds({ phrase: '', position: P(1) }, stops, undefined, allOf(bad))).toBe(false);
    expect(witnessBackHolds({ phrase: ERR, position: P(0) }, [ER, 'Send button'], positions)).toBe(false);
    expect(witnessBackHolds({ phrase: ERR, position: P(0) }, [ER, 'Send button'], positions, allOf(gm))).toBe(true);
    expect(cf).toBe(headingAt(cup) + 1);
  });

  // V01's condition, kept here (the principal's decision for V02,
  // 2026-12-03): only stops marked as fields in EXPECTED_STOPS get the
  // field rules; every other stop of every example is judged exactly.
  test('only the marked field stops get the field rules; every other stop is judged exactly', () => {
    for (const [slug, expected] of Object.entries(EXPECTED_STOPS)) {
      const fields = expected.filter(isMarkedField);
      expect(fields.length, `${slug}: one marked field`).toBe(1);
      for (const entry of [...screenStops(slug), EXAMPLE_HEADING, ...expected].filter((e) => !isMarkedField(e))) {
        const words = readingOf(entry);
        expect(matchesStop(words, entry), `${slug}: "${words}" exactly`).toBe(true);
        for (const near of [`${words} Required`, `${words} ${words}`, words.toLowerCase() === words ? `${words}.` : words.toLowerCase(), 'Email edit text', '']) {
          expect(matchesStop(near, entry), `${slug}: "${near}" for "${words}"`).toBe(false);
        }
      }
    }
  });

  // The first review of pull request 226: matched by any field pattern, a
  // re-read or an end witness could invent the error on a normal field or
  // lose it on the field in error and still pass. Each is matched by
  // matchesStop against the one field expected there; both directions, in
  // the collector and from the transcript's rows.
  test('a re-read and an end witness are forms of the one field expected there, never of another field\'s pattern', async () => {
    const he = 'bad-hovered-error';
    const gm = 'good-material';
    const cup = 'good-cupertino';
    const h = fieldAt(he);
    const g = fieldAt(gm);
    const c = fieldAt(cup);
    const EREE = 'Email Required Not valid Not valid edit text';
    const LOSES_ERROR = ['Email edit text', ERR];
    const INVENTS_ERROR = [EE, EREE];
    // The collector: such a reading at the field's position is no re-read
    // but a second stop; on a witness, the end is not witnessed.
    const cases = [];
    for (const f of LOSES_ERROR) {
      cases.push([`${he}: its field read again as "${f}" at its position`, he, walkOn(he, undefined, withAfter(he, h, { phrase: f, position: P(h) })), 'wrong']);
      cases.push([`${he}: the move back read "${f}" at its field's position`, he, walkOn(he, witnessReads('back', { phrase: f, position: P(h) })), 'wrong']);
    }
    for (const f of INVENTS_ERROR) {
      cases.push([`${gm}: its field read again as "${f}" at its position`, gm, walkOn(gm, undefined, withAfter(gm, g, { phrase: f, position: P(g) })), 'wrong']);
      cases.push([`${gm}: the move back read "${f}" at its field's position`, gm, walkOn(gm, witnessReads('back', { phrase: f, position: P(g) })), 'wrong']);
      cases.push([`${cup}: the move forward read "${f}" at its field's position`, cup, walkOn(cup, witnessReads('forward', { phrase: f, position: P(c) })), 'wrong']);
    }
    // The same field's own other forms still hold.
    cases.push([`${he}: its field read again as "${EREE}"`, he, walkOn(he, undefined, withAfter(he, h, { phrase: EREE, position: P(h) })), 'complete']);
    cases.push([`${he}: the move back read "${EREE}" at its field's position`, he, walkOn(he, witnessReads('back', { phrase: EREE, position: P(h) })), 'complete']);
    cases.push([`${gm}: the move back read "${ERR}" at its field's position`, gm, walkOn(gm, witnessReads('back', { phrase: ERR, position: P(g) })), 'complete']);
    cases.push([`${cup}: the move forward read "${ERR}" at its field's position`, cup, walkOn(cup, witnessReads('forward', { phrase: ERR, position: P(c) })), 'complete']);
    await check(cases);

    // The transcript judge, from rows a lenient collector would have
    // written: a re-read marked "re-read <bounds>" at the field's position
    // in the other field's form is wrong; in the field's own form, right.
    const reread = async (slug, at, phrase) => {
      const walk = await walkOn(slug);
      return { ...walk, rereads: [{ after: at + 1, phrase, position: P(at) }] };
    };
    const forced = [
      ...LOSES_ERROR.map((f) => [`${he} re-read as "${f}"`, he, h, f, false]),
      ...INVENTS_ERROR.map((f) => [`${gm} re-read as "${f}"`, gm, g, f, false]),
      [`${he} re-read as "${EREE}"`, he, h, EREE, true],
      [`${gm} re-read as "${ERR}"`, gm, g, ERR, true],
    ];
    for (const [what, slug, at, phrase, right] of forced) {
      const walk = await reread(slug, at, phrase);
      expect(judgeCollectedWalk(walk, EXPECTED_STOPS[slug], screenStops(slug)).verdict, what).toBe(right ? 'complete' : 'wrong');
      const problems = await transcriptProblems(slug, walk);
      expect(problems.length === 0, `${what}, from the rows: ${problems.join('; ') || 'no problems'}`).toBe(right);
    }

    // The committed recording, its end rows changed: good-material's move
    // back given the error, bad-hovered-error's stripped of it.
    const recorded = fs.readFileSync(new URL('../docs/evidence/V02/voiceover-web.md', import.meta.url), 'utf8');
    expect(judgeTranscript(recorded)).toEqual([]);
    const endBack = (slug, from, to) => {
      const line = recorded.split('\n').find((l) => l.startsWith(`| \`${slug}-walk-1-end\` | back "${from}"`));
      expect(line, `${slug}'s end row`).toBeTruthy();
      return recorded.replace(line, line.replace(`back "${from}"`, `back "${to}"`));
    };
    for (const [what, text] of [
      ['good-material\'s move back given the error', endBack('good-material', ERR, EE)],
      ['good-material\'s move back as the field in error with focus', endBack('good-material', ERR, EREE)],
      ['bad-hovered-error\'s move back without its error', endBack('bad-hovered-error', EREE, ERR)],
      ['bad-hovered-error\'s move back as "Email edit text"', endBack('bad-hovered-error', EREE, 'Email edit text')],
    ]) {
      expect(judgeTranscript(text).length, what).toBeGreaterThan(0);
    }
  });

  // The fifth web recording (2026-12-04): in Chromium, bad-ignores-preference's
  // field read "Email Required", its name with focus and no role (FL-142's
  // Chromium form), and the move back read it "Email Required Required edit
  // text" at the same position. A form of that one field, at its place and
  // position; anywhere else, wrong.
  test('"Email Required" is a form of bad-ignores-preference\'s field only, at its place and position', async () => {
    const NAME = 'Email Required';
    const bi = 'bad-ignores-preference';
    const b = fieldAt(bi);
    const asRecorded = ({ cursor, phase }) => (cursor === b ? { phrase: phase === 'back' ? ERR : NAME, position: P(b) } : undefined);
    const cases = [
      [`${bi}: the field read "${NAME}"`, bi, walkOn(bi, readAs(b, NAME)), 'complete'],
      [`${bi}: the field read "${NAME}", the move back "${ERR}" at its position, as recorded`, bi, walkOn(bi, asRecorded), 'complete'],
      [`${bi}: the field read "${NAME}" again at its position`, bi, walkOn(bi, undefined, withAfter(bi, b, { phrase: NAME, position: P(b) })), 'complete'],
      // The same phrase at another field.
      ...['good-material', 'good-cupertino', 'bad-hovered-error', 'bad-no-contrast-variant'].map((slug) => [
        `${slug}: its field read "${NAME}"`, slug, walkOn(slug, readAs(fieldAt(slug), NAME)), 'wrong']),
      ['good-material: the move back read "Email Required" at its field\'s position', 'good-material',
        walkOn('good-material', witnessReads('back', { phrase: NAME, position: P(fieldAt('good-material')) })), 'wrong'],
      // The same phrase at another place or position of the same walk.
      [`${bi}: the paragraph read "${NAME}"`, bi, walkOn(bi, readAs(b - 1, NAME)), 'wrong'],
      [`${bi}: the button read "${NAME}"`, bi, walkOn(bi, readAs(b + 1, NAME)), 'wrong'],
      [`${bi}: "${NAME}" after the field at another position`, bi, walkOn(bi, undefined, withAfter(bi, b, { phrase: NAME, position: P(40) })), 'wrong'],
      [`${bi}: the field read "${NAME}", the move back "${ERR}" at another position`, bi,
        walkOn(bi, ({ cursor, phase }) => (cursor === b ? { phrase: phase === 'back' ? ERR : NAME, position: phase === 'back' ? P(40) : P(b) } : undefined)), 'wrong'],
    ];
    await check(cases);

    // The recording itself, from its rows: its result line a pass and the
    // walk recorded complete, the transcript judge finds nothing wrong; the
    // same reading moved to good-material's Chromium walk, it fails.
    const probe = fs.readFileSync(new URL('../docs/evidence/probes/v02/voiceover-web-round5-fail.md.txt', import.meta.url), 'utf8');
    const row = probe.split('\n').find((l) => l.startsWith(`| \`${bi}-walk-1\` | `) && l.includes(`/ ${NAME} / Send button (wrong: `));
    expect(row, 'the fifth recording\'s Chromium row').toBeTruthy();
    const passed = probe.replace(/^Result: FAIL.*$/m, passResult('5.1m'))
      .replace(row, row.replace(/\(wrong: .*\) \|$/, '(complete: the whole screen, every stop in its place) |'));
    expect(judgeTranscript(passed)).toEqual([]);
    const gmRow = passed.split('\n').find((l) => l.startsWith('| `good-material-walk-1` | ') && l.includes(`/ ${ERR} / Send button`));
    expect(gmRow, 'good-material\'s Chromium row').toBeTruthy();
    expect(judgeTranscript(passed.replace(gmRow, gmRow.replace(`/ ${ERR} / Send button`, `/ ${NAME} / Send button`))).length,
      'good-material\'s field read "Email Required"').toBeGreaterThan(0);
  });

  // The sixth review of pull request 226: the move back was accepted by its
  // words alone, the stop before the last read word for word, at any
  // position but the last stop's. An end witness holds only at the recorded
  // position (S17's rule), for every stop kind: a field in either of its
  // forms, and a plain stop.
  test('the end witness\'s move back holds only at the recorded position, whatever it reads', async () => {
    const NAME = 'Email Required';
    const AWAY = '900, 900, 950, 950';
    const bi = 'bad-ignores-preference';
    const b = fieldAt(bi);
    const gm = 'good-material';
    const g = fieldAt(gm);
    const named = ({ cursor, phase }) => (cursor === b ? { phrase: NAME, position: phase === 'back' ? AWAY : P(b) } : undefined);
    const cases = [
      // Codex's case: the field read "Email Required", and the move back
      // the same words away from it.
      [`${bi}: the field and the move back "${NAME}", the move back at ${AWAY}`, bi, walkOn(bi, named), 'wrong'],
      [`${bi}: the field and the move back "${NAME}", both at its position`, bi,
        walkOn(bi, ({ cursor }) => (cursor === b ? { phrase: NAME, position: P(b) } : undefined)), 'complete'],
      [`${bi}: the field "${NAME}", the move back "${ERR}" at ${AWAY}`, bi,
        walkOn(bi, ({ cursor, phase }) => (cursor === b ? { phrase: phase === 'back' ? ERR : NAME, position: phase === 'back' ? AWAY : P(b) } : undefined)), 'wrong'],
      // A field in its own words, away from it.
      [`${gm}: the move back "${ERR}", the field's own words, at ${AWAY}`, gm, walkOn(gm, witnessReads('back', { phrase: ERR, position: AWAY })), 'wrong'],
      [`${gm}: the move back "${ERR}" at the position of the stop before the field`, gm,
        walkOn(gm, witnessReads('back', { phrase: ERR, position: P(g - 1) })), 'wrong'],
      [`${gm}: the move back "${ERR}" at its position`, gm, walkOn(gm, witnessReads('back', { phrase: ERR, position: P(g) })), 'complete'],
    ];
    await check(cases);

    // From the rows: the committed recording passes, and each of its end
    // rows' moves back, moved away from the recorded position of the stop
    // before the last with its words kept, fails: a field (Chromium's
    // Material walks), a field read "Email Required" (Codex's case, its walk
    // made so), and a plain stop (WebKit's Cupertino walks end on the
    // heading before the field).
    const recorded = fs.readFileSync(new URL('../docs/evidence/V02/voiceover-web.md', import.meta.url), 'utf8');
    expect(judgeTranscript(recorded)).toEqual([]);
    const moved = (text, browser, slug) => {
      const at = text.indexOf(`## ${browser}`);
      const line = text.slice(at).split('\n').find((l) => l.startsWith(`| \`${slug}-walk-1-end\` | back "`));
      expect(line, `${browser} ${slug}'s end row`).toBeTruthy();
      return text.slice(0, at) + text.slice(at).replace(line, line.replace(/^(\| `[^`]+` \| back ".*" at )[\d, ]+( \/ forward )/, `$1${AWAY}$2`));
    };
    const cases2 = [
      ['chromium', 'good-material'], ['chromium', bi], ['chromium', 'bad-hovered-error'],
      ['webkit', 'good-material'], ['webkit', 'good-cupertino'], ['webkit', 'bad-no-contrast-variant'],
    ];
    for (const [browser, slug] of cases2) {
      expect(judgeTranscript(moved(recorded, browser, slug)).length, `${browser} ${slug}'s move back moved to ${AWAY}`).toBeGreaterThan(0);
    }
    // Codex's case from the rows: Chromium's bad-ignores-preference walk with
    // the field and the move back both read "Email Required"; at the field's
    // position it holds, moved away it fails.
    const chromium = recorded.indexOf('## chromium');
    const rowOf = (prefix) => recorded.slice(chromium).split('\n').find((l) => l.startsWith(`| \`${bi}-walk-1${prefix}\` | `));
    const walkRow = rowOf('');
    const endRowText = rowOf('-end');
    expect(walkRow.includes(`/ ${ERR} / Send button`) || walkRow.includes(`/ ${NAME} / Send button`), walkRow).toBe(true);
    const asName = recorded.slice(0, chromium) + recorded.slice(chromium)
      .replace(walkRow, walkRow.replace(`/ ${ERR} / Send button`, `/ ${NAME} / Send button`))
      .replace(endRowText, endRowText.replace(/back "[^"]*"/, `back "${NAME}"`));
    expect(judgeTranscript(asName)).toEqual([]);
    expect(judgeTranscript(moved(asName, 'chromium', bi)).length, `"${NAME}" read back at ${AWAY}`).toBeGreaterThan(0);
  });

  test('judgeWalk takes a re-read only of a field, at exactly its recorded position', () => {
    const judge = (slug, rereads, { positions = allOf(slug).map((_, i) => P(i)), gaps = [] } = {}) => judgeWalk(
      allOf(slug).map(readingOf), true, EXPECTED_STOPS[slug], screenStops(slug), positions, gaps, rereads).verdict;
    const gm = 'good-material';
    const g = fieldAt(gm) + 1; // the field, as "after stop K"
    const cases = [
      ['a re-read of good-material\'s field at its position', judge(gm, [{ after: g, phrase: ER, position: P(g - 1) }]), 'complete'],
      ['the same, with a gap before it', judge(gm, [{ after: g, phrase: ER, position: P(g - 1) }], { gaps: [1] }), 'incomplete'],
      ['a re-read at another position', judge(gm, [{ after: g, phrase: ER, position: P(70) }]), 'wrong'],
      ['a re-read with no positions recorded', judge(gm, [{ after: g, phrase: ER, position: P(g - 1) }], { positions: null }), 'wrong'],
      ['a re-read in a form no field has', judge(gm, [{ after: g, phrase: WRONG_FORMS[2], position: P(g - 1) }]), 'wrong'],
      ['a re-read of a stop that is no field (the paragraph)', judge(gm, [{ after: g - 1, phrase: ER, position: P(g - 2) }]), 'wrong'],
      ['a re-read before any stop', judge(gm, [{ after: 0, phrase: ER, position: START.position }]), 'wrong'],
      ['a re-read after a stop the walk does not have', judge(gm, [{ after: 99, phrase: ER, position: P(98) }]), 'wrong'],
    ];
    for (const [what, verdict, want] of cases) expect(verdict, what).toBe(want);
  });
});

// The web VoiceOver fixture's keeping of the Mac's VoiceOver state, V12's
// regressions copied
// (withVoiceOverState in web_tests/vo/v02_vo_state.js), on doubles: a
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

  // Codoki's review of pull request 226: killall exits 1 when no VoiceOver
  // process is left, which is nothing to quit, as pgrep's 1 is "none"; any
  // other failure (another status, or none at all, as a timeout gives) still
  // throws.
  test('the quit is killall VoiceOver: sent, nothing to quit, and a failure', () => {
    const calls = [];
    const exec = (status) => (file, args) => {
      calls.push([file, ...args].join(' '));
      if (status === 0) return '';
      const e = new Error('exit'); e.status = status; throw e;
    };
    expect(quitVoiceOver(exec(0))).toBe(true);
    expect(quitVoiceOver(exec(1))).toBe(false);
    expect(() => quitVoiceOver(exec(2))).toThrow(/could not be quit \(killall VoiceOver: 2\)/);
    expect(() => quitVoiceOver(exec(null))).toThrow(/could not be quit/);
    expect(calls[0]).toBe('/usr/bin/killall VoiceOver');
  });

  // The race the quit's 1 is for, through withVoiceOverState: VoiceOver
  // read on after the stop, gone by itself before the kill. The quit finds
  // nothing, the state is read again, off, and the test passes. A quit that
  // fails otherwise fails the test, and the state is still read again.
  test('a VoiceOver that quits by itself before the kill is put back with no error; a quit that fails is reported after a fresh read', async () => {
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
    on = false;
    expect(await run(1)).toBe(false);
    expect(on).toBe(false);
    expect(lines.slice(-1)).toEqual(['left off']);
    on = false; lines.length = 0; reads.length = 0;
    await expect(run(2)).rejects.toThrow(/VoiceOver not put back off: VoiceOver could not be quit \(killall VoiceOver: 2\)/);
    expect(reads.length, 'read before, after the stop, and again after the failed quit').toBe(3);
    expect(lines.slice(-1)).toEqual(['left off']);
  });
});

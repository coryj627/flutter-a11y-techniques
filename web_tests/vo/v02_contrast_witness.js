// V02's rendered witness that the request for more contrast is off (the
// third review of pull request 226: the page's colour, #FBF8FF, is the same
// with forced colours on and off, so it cannot tell the two apart). Shared by
// V02's web VoiceOver spec, which establishes it before every walk, first
// reading it "on" with forced colours active as its own control in that
// browser, and its tree spec, which shows in Chromium (CI's one browser)
// that it tells the two states apart. No other technique imports it.
//
// What it reads: `good-material`, opened from a fresh load, draws its field's
// label and hint in the scheme's `onSurfaceVariant`: in light mode #46464F
// with the request off and #000000 with it on, in dark mode #C7C5D0 off and
// #FFFFFF on (forced colours in Chromium and WebKit;
// `docs/evidence/probes/v02/web_tests.txt`, and the tree spec's test of
// this witness); its outline is #767680 off and #2B2C34 on in light mode.
// The witness is the pixel in and round the field that stands furthest from
// the page: the darkest in light mode, the lightest in dark. Text is only
// ever blended towards the page at its edges, never past its own colour, so
// that pixel is the text's colour wherever one pixel is wholly covered.
// The tree spec also uses it in openIn, before every example it opens.
import { expect } from '@playwright/test';
import { decodePng } from './v02_png.js';

/** The witness's example, and its field's identifier. */
export const WITNESS_SLUG = 'good-material';
export const WITNESS_FIELD = 'v02-good-material-email';

/** The colours the witness pixel is, off and on, in each mode. */
export const WITNESS_COLOURS = {
  light: { off: 0x46464f, on: 0x000000 },
  dark: { off: 0xc7c5d0, on: 0xffffff },
};
export const OFF_TEXT = WITNESS_COLOURS.light.off;
export const ON_TEXT = WITNESS_COLOURS.light.on;

/** How far, in any channel, the darkest pixel may be from the colour it is judged to be. */
export const WITNESS_TOLERANCE = 8;

const channels = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const lum = (c) => { const [r, g, b] = channels(c); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const near = (a, b, by) => channels(a).every((v, i) => Math.abs(v - channels(b)[i]) <= by);
export const hex = (c) => `#${c.toString(16).padStart(6, '0').toUpperCase()}`;

/**
 * The darkest pixel of `s` (a decoded capture, v02_png.js) inside `box`
 * (device pixels, right and bottom exclusive), or the lightest with
 * `lightest`, and how many pixels it read.
 */
export function darkestIn(s, box, { lightest = false } = {}) {
  s.contains(box, 'the witness area');
  let darkest = lightest ? 0x000000 : 0xffffff, n = 0;
  for (let y = box.top; y < box.bottom; y++) {
    for (let x = box.left; x < box.right; x++) {
      const c = s.at(x, y);
      if (lightest ? lum(c) > lum(darkest) : lum(c) < lum(darkest)) darkest = c;
      n++;
    }
  }
  return { darkest, n };
}

/** 'off' or 'on' for a witness pixel in `mode`, or null for neither. */
export function contrastStateOf(darkest, mode = 'light') {
  const { off, on } = WITNESS_COLOURS[mode];
  if (near(darkest, off, WITNESS_TOLERANCE)) return 'off';
  if (near(darkest, on, WITNESS_TOLERANCE)) return 'on';
  return null;
}

/**
 * Reads the witness on `page`, which must show WITNESS_SLUG in `mode`: the
 * field's rectangle with 12 logical pixels above it (its floating label
 * sits on its top edge), clear of the page's edges, from a screenshot at
 * the page's own scale. Returns { darkest, state, area }; `darkest` is the
 * lightest pixel in dark mode.
 */
export async function readWitness(page, field, mode = 'light') {
  const b = await field.boundingBox();
  if (b === null) throw new Error('the witness field is not on the page');
  const shot = decodePng(await page.screenshot());
  const scale = shot.width / page.viewportSize().width;
  const box = {
    left: Math.max(0, Math.floor((b.x - 4) * scale)),
    top: Math.max(0, Math.floor((b.y - 12) * scale)),
    right: Math.min(shot.width, Math.ceil((b.x + b.width + 4) * scale)),
    bottom: Math.min(shot.height, Math.ceil((b.y + b.height + 4) * scale)),
  };
  const { darkest, n } = darkestIn(shot, box, { lightest: mode === 'dark' });
  return { darkest, state: contrastStateOf(darkest, mode), area: `${box.right - box.left} by ${box.bottom - box.top} device pixels, ${n} read` };
}

/** The page's light colour: the app's scheme's surface, which forced colours do not change. */
export const LIGHT_PAGE = 0xFBF8FF;

/** The media queries the walk's claims rest on. */
export const mediaOf = (page) => page.evaluate(() => ({
  scheme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  forced: matchMedia('(forced-colors: active)').matches ? 'active' : 'none',
  more: matchMedia('(prefers-contrast: more)').matches,
}));

/** The page's colour as drawn: the bottom right of the viewport, where nothing else is drawn. */
export async function drawnPage(page) {
  const s = decodePng(await page.screenshot());
  return s.at(s.width - 3, s.height - 3);
}

/**
 * The appearance and the preference the walk claims (light, no forced
 * colours, no contrast preference: the request for more contrast off),
 * set, not left to Playwright's defaults, and witnessed on the rendered
 * page before the walk (the reviews of V01 and V03, 2026-12-03, and the
 * third review of pull request 226):
 * - the witness's control: WITNESS_SLUG (good-material) opened from a
 *   fresh load with forced colours active reads the request drawn on, its
 *   darkest pixel #000000, in this browser, before every walk;
 * - the request off: WITNESS_SLUG opened again from a fresh load with the
 *   claimed settings, and its field drawn in the standard scheme's
 *   colours, the darkest pixel in and round it #46464F (readWitness,
 *   above). The page's colour alone cannot tell: it is #FBF8FF either way.
 * - then `open` loads the walked example, from a fresh load (about:blank
 *   first), and the media queries match and the page is drawn in the light
 *   page colour, which tells light from dark.
 * Put back after the walk, pass or fail, and checked. Logged on a
 * `V02VOMEDIA` line, which the transcript tool does not read.
 */
export async function withClaimedAppearance(page, log, open, walk) {
  const was = await mediaOf(page);
  const field = page.locator(`[flt-semantics-identifier="${WITNESS_FIELD}"]`);
  // Opens WITNESS_SLUG from a fresh load and reads the witness until it
  // says `want`. A cold load of the app can take longer than expect's 5 s
  // when other pages are loading at once.
  const witness = async (want) => {
    await page.goto('about:blank');
    await page.goto(`/#/t/V02/${WITNESS_SLUG}`, { waitUntil: 'load' });
    await expect(page.getByRole('heading', { name: 'Example', exact: true, level: 2 })).toBeVisible({ timeout: 20000 });
    await expect.poll(async () => (await readWitness(page, field)).state, { message: `the request for more contrast is drawn ${want}` }).toBe(want);
    const w = await readWitness(page, field);
    log(`witness: ${WITNESS_SLUG}'s field drawn with darkest ${hex(w.darkest)} (${w.area}), the request ${want}`);
  };
  try {
    // The witness's own control, in this browser and this run: with
    // forced colours active it must read the request drawn on, so that
    // "off" below is a reading that could have been "on" (the fourth
    // review of pull request 226: the tree spec's check in WebKit cannot
    // run on CI, which has Chromium only).
    await page.emulateMedia({ colorScheme: 'light', forcedColors: 'active', contrast: 'no-preference' });
    await witness('on');
    await page.emulateMedia({ colorScheme: 'light', forcedColors: 'none', contrast: 'no-preference' });
    expect(await mediaOf(page), 'the media queries the walk claims').toEqual({ scheme: 'light', forced: 'none', more: false });
    await witness('off');
    await page.goto('about:blank');
    await open();
    expect(await mediaOf(page), 'the media queries the walk claims, on the example').toEqual({ scheme: 'light', forced: 'none', more: false });
    await expect.poll(async () => hex(await drawnPage(page)), { message: 'the page is drawn light' }).toBe(hex(LIGHT_PAGE));
    log(`set: light, forced colours none, no contrast preference; drawn page ${hex(await drawnPage(page))}`);
    await walk();
  } finally {
    await page.emulateMedia({ colorScheme: was.scheme, forcedColors: was.forced, contrast: was.more ? 'more' : 'no-preference' });
    const back = await mediaOf(page);
    log(`put back: ${JSON.stringify(back)} (was ${JSON.stringify(was)})`);
    expect(back, 'the media queries are back as they were').toEqual(was);
  }
}

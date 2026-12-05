// The appearance V03's web VoiceOver walks are made in, set and witnessed.
// V03's own file; no other technique imports it.
//
// The transcript says the walks are made in light mode. The first Codex
// review of pull request 225 found that nothing checked it: an app drawn
// dark would give the same speech. So before each walk the page's colour
// scheme is set light and read back (the page's own media query), and the
// page as drawn is witnessed light: the colour of a pixel near the
// viewport's bottom right corner, where only the page is drawn, in a
// screenshot, is the light page's (#FBF8FF), not the dark one's
// (#121318). That is a witness other than the setting. Afterwards the
// scheme the page had is put back and read back. A failed witness or a
// failed restore fails the test; the walk's own failure is kept beside a
// failed restore. web_tests/v03_dark_light_themes.spec.js tests this on
// doubles and on the real page, light and dark.
import zlib from 'node:zlib';

/** The app's page colour in each mode (the widget tests' and the probes'). */
export const PAGE = { light: 0xfbf8ff, dark: 0x121318 };

const hex = (c) => `#${c.toString(16).padStart(6, '0').toUpperCase()}`;
const diff = (a, b) => Math.max(
  Math.abs(((a >> 16) & 255) - ((b >> 16) & 255)),
  Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)),
  Math.abs((a & 255) - (b & 255)),
);

/**
 * The colour of the pixel in the middle of a PNG of 8-bit RGB or RGBA, not
 * interlaced, as the browsers' screenshots are (the tree spec's decoder,
 * cut to one pixel).
 */
export function middlePixel(buffer) {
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
  const want = Math.floor(height / 2);
  let prev = new Uint8Array(stride);
  for (let y = 0; y <= want; y++) {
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
    prev = line;
  }
  const o = Math.floor(width / 2) * channels;
  return (prev[o] << 16) | (prev[o + 1] << 8) | prev[o + 2];
}

/** The page's colour scheme as its own media query reads it. */
export const readScheme = (page) => page.evaluate(
  () => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

/** The page as drawn: the pixel 8 CSS pixels in from the viewport's bottom right corner. */
export async function readPage(page) {
  const { width, height } = page.viewportSize();
  return middlePixel(await page.screenshot({ clip: { x: width - 12, y: height - 12, width: 8, height: 8 } }));
}

/**
 * Runs `body` with the page in light mode: `setScheme('light')`, then the
 * scheme read back light (`readScheme`) and the page as drawn witnessed
 * light (`readPage`, within 2 in every channel of PAGE.light), each waited
 * for, at most `timeout` ms. Afterwards, however `body` ends, the scheme
 * read before is set again and read back. Throws, before `body`, on a
 * scheme or a page that is not light, naming what was read; after it, on a
 * scheme not put back, keeping `body`'s own error as its cause.
 */
export async function inLightMode({ readScheme: scheme, setScheme, readPage: drawn, log = () => {}, wait = (ms) => new Promise((r) => setTimeout(r, ms)), timeout = 5000 }, body) {
  const was = await scheme();
  log(`colour scheme before: ${was}`);
  let failure = null;
  try {
    await setScheme('light');
    let now = await scheme();
    let colour = await drawn();
    for (let waited = 0; (now !== 'light' || diff(colour, PAGE.light) > 2) && waited < timeout; waited += 200) {
      await wait(200);
      now = await scheme();
      colour = await drawn();
    }
    log(`colour scheme set light: read ${now}; the page drawn ${hex(colour)}`);
    if (now !== 'light') throw new Error(`the colour scheme was set light and reads ${now}`);
    if (diff(colour, PAGE.light) > 2) {
      throw new Error(`the colour scheme reads light and the page is drawn ${hex(colour)}, not light's ${hex(PAGE.light)}`
        + (diff(colour, PAGE.dark) <= 2 ? ' (it is dark\'s)' : ''));
    }
    return await body();
  } catch (e) {
    failure = e;
    throw e;
  } finally {
    let back;
    try {
      await setScheme(was);
      back = await scheme();
    } catch (e) {
      back = `unread (${e.message})`;
    }
    log(`colour scheme put back: ${back} (was ${was})`);
    if (back !== was) {
      const restore = new Error(`the colour scheme was not put back to ${was}: it reads ${back}`);
      if (failure) restore.cause = failure;
      // eslint-disable-next-line no-unsafe-finally
      throw restore;
    }
  }
}

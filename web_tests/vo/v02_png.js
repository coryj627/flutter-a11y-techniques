// V02's PNG decoder (V14's, by way of V01), shared by V02's tree spec and
// its web VoiceOver spec, which reads the rendered page's colour as the
// witness of the appearance its recording claims. V04's tree spec reads its
// pictures with it.
import zlib from 'node:zlib';

/** Decodes a PNG of 8-bit RGB or RGBA, not interlaced, as Chromium writes (V14's). */
export function decodePng(buffer) {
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
  return capture(width, height, out);
}


/**
 * A capture of `width` by `height` pixels, `out` 0xRRGGBB row by row, with
 * its accessor: a pixel outside the capture, or a fractional one, throws
 * (flat indexing would read it from another row, or read nothing); and
 * `contains`, which throws unless a pixel rectangle ({ left, top, right,
 * bottom }) lies wholly inside it.
 */
export function capture(width, height, out) {
  if (out.length !== width * height) throw new RangeError(`${out.length} pixels for a ${width} by ${height} capture`);
  const at = (x, y) => {
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= width || y >= height) {
      throw new RangeError(`pixel (${x}, ${y}) is outside the ${width} by ${height} capture`);
    }
    return out[y * width + x];
  };
  const contains = (r, what) => {
    if (!(r.left >= 0 && r.top >= 0 && r.right <= width && r.bottom <= height)) {
      throw new RangeError(`${what}, ${JSON.stringify(r)}, is not inside the ${width} by ${height} capture`);
    }
  };
  return { width, height, at, contains };
}

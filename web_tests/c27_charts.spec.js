// L3 for C27 Charts on web: what the page's semantics elements and
// Chromium's accessibility tree expose for each chart, what the button
// changes, and, from Chromium's screenshots, the colours and shapes of what
// is drawn, light and dark. Spec: docs/specs/C27-charts.md. Runs against
// the release build in build/web.
import { test, expect } from '@playwright/test';
import { byId, exampleHeading, tabTo, technique } from './support/techniques.js';
import { decodePng } from './vo/v02_png.js';

const { open } = technique('C27', { ready: exampleHeading, settle: 600 });

// Every test on a page as wide as a phone, at three pixels to the CSS pixel,
// so that a bar's top is a sharp edge in a screenshot.
test.use({ viewport: { width: 400, height: 900 }, deviceScaleFactor: 3 });

const LEGEND = 'The dashed line is the target, 40 orders. Red, hatched bars are below it.';
// Without the target's number, in bad-colour-in-alternative alone.
const LEGEND_WITHOUT_NUMBER = 'The dashed line is the target. Red, hatched bars are below it.';
const POINTS_2025 = [
  'Q1, 20 orders, below target', 'Q2, 35 orders, below target', 'Q3, 50 orders', 'Q4, 80 orders',
];
const POINTS_2024 = [
  'Q1, 45 orders', 'Q2, 15 orders, below target', 'Q3, 60 orders', 'Q4, 30 orders, below target',
];
const LINE_POINTS = [
  'Q1, this year 20, last year 45 orders', 'Q2, this year 35, last year 15 orders',
  'Q3, this year 50, last year 60 orders', 'Q4, this year 80, last year 30 orders',
];
const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'];
const texts = (list) => list.map((t) => `text | ${t}`);
const BUTTON = 'button | Show the other year';
const YEAR = {
  2025: ['Orders in 2025', 'Q4 had the most orders.'],
  2024: ['Orders in 2024', 'Q3 had the most orders.'],
};
// What the bars show, Q1 to Q4.
const BARS = { 2025: [20, 35, 50, 80], 2024: [45, 15, 60, 30] };

/**
 * Every node of Chromium's accessibility tree after the "Example" heading
 * that a screen reader can stop on, in order, as "role | name": the page's
 * texts, and anything with a role of its own. A text inside a node already
 * listed is its name and is left out.
 */
async function exampleNodes(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  const all = new Map(nodes.map((n) => [n.nodeId, n]));
  const out = [];
  let on = false;
  const visit = (n) => {
    if (!n) return;
    const role = n.role?.value;
    const name = (n.name?.value ?? '').trim();
    if (!n.ignored) {
      if (role === 'heading' && name === 'Example') {
        on = true;
        return;
      }
      if (on && role === 'StaticText') {
        out.push(`text | ${name}`);
        return;
      }
      if (on && !['generic', 'none', 'InlineTextBox'].includes(role)) {
        out.push(`${role} | ${name}`);
        return;
      }
    }
    for (const c of n.childIds ?? []) visit(all.get(c));
  };
  visit(nodes.find((n) => !n.parentId));
  expect(on, 'the Example heading').toBe(true);
  return out;
}

const pointOf = (page, slug, q) => byId(page, `c27-${slug}-point-${q}`);
const button = (page, slug) => byId(page, `c27-${slug}-switch`);
const title = (page, slug) => byId(page, `c27-${slug}-title`);

test.describe('good examples', () => {
  for (const [slug, points] of [['good-data-points', POINTS_2025], ['good-series-shapes', LINE_POINTS]]) {
    test(`${slug}: each point is one text that says its quarter and its number, with no role and no tab stop, in a row`, async ({ page }) => {
      await open(page, slug);
      const boxes = [];
      for (const [i, q] of QUARTERS.entries()) {
        const point = pointOf(page, slug, q);
        await expect(point).toHaveCount(1);
        await expect(point).toHaveText(points[i]);
        for (const attr of ['role', 'aria-label', 'tabindex']) {
          await expect(point, attr).not.toHaveAttribute(attr, /.*/);
        }
        boxes.push(await point.boundingBox());
      }
      // Each in its own quarter of the chart's width, left to right, all on
      // one line and of one height.
      for (let i = 1; i < boxes.length; i++) {
        expect(boxes[i].x).toBeGreaterThanOrEqual(boxes[i - 1].x + boxes[i - 1].width - 1);
        expect(Math.abs(boxes[i].y - boxes[0].y)).toBeLessThan(1);
        expect(Math.abs(boxes[i].height - boxes[0].height)).toBeLessThan(1);
      }
    });
  }

  test('good-data-points: the title, its point, the four quarters in order, the marks\' meaning, and the button', async ({ page }) => {
    await open(page, 'good-data-points');
    expect(await exampleNodes(page)).toEqual([...texts([...YEAR[2025], ...POINTS_2025, LEGEND]), BUTTON]);
  });

  test('good-series-shapes: the title, the four quarters in order with both series named, and the key', async ({ page }) => {
    await open(page, 'good-series-shapes');
    expect(await exampleNodes(page)).toEqual(
      texts(['Orders, this year and last year', ...LINE_POINTS, 'This year', 'Last year']),
    );
  });

  test('good-data-points: Tab goes to Back and the button, and never to a point', async ({ page }) => {
    await open(page, 'good-data-points');
    const stops = [];
    for (let i = 0; i < 2; i++) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(150);
      stops.push(await page.evaluate(() => document.activeElement?.textContent.trim() ?? ''));
    }
    expect(stops).toEqual(['Back', 'Show the other year']);
  });

  for (const [how, press] of [
    ['a click', (page) => button(page, 'good-data-points').click()],
    ['Tab and Enter', async (page) => {
      expect(await tabTo(page, button(page, 'good-data-points'))).toBe(true);
      await page.keyboard.press('Enter');
    }],
    ['Tab and Space', async (page) => {
      expect(await tabTo(page, button(page, 'good-data-points'))).toBe(true);
      await page.keyboard.press('Space');
    }],
  ]) {
    test(`good-data-points: after ${how} on the button every bar and every point is the other year's`, async ({ page }) => {
      await open(page, 'good-data-points');
      expect(await barsOf(page, 'good-data-points')).toEqual(BARS[2025]);
      await press(page);
      await expect(title(page, 'good-data-points')).toHaveText('Orders in 2024', { timeout: 3000 });
      expect(await exampleNodes(page)).toEqual([...texts([...YEAR[2024], ...POINTS_2024, LEGEND]), BUTTON]);
      await page.waitForTimeout(500);
      expect(await barsOf(page, 'good-data-points')).toEqual(BARS[2024]);
    });
  }
});

test.describe('bad examples have their defect', () => {
  test('bad-nothing-exposed: the text above the chart, then the text under it, and nothing between', async ({ page }) => {
    await open(page, 'bad-nothing-exposed');
    expect(await exampleNodes(page)).toEqual(texts([...YEAR[2025], LEGEND]));
    // Nor is there a role, a label or an image anywhere for the chart.
    await expect(page.getByRole('img')).toHaveCount(0);
  });

  test('bad-bare-values: four numbers, none with its quarter', async ({ page }) => {
    await open(page, 'bad-bare-values');
    expect(await exampleNodes(page)).toEqual(
      texts([...YEAR[2025], '20 orders, below target', '35 orders, below target', '50 orders', '80 orders', LEGEND]),
    );
  });

  test('bad-colour-only: the points are as good-series-shapes has them', async ({ page }) => {
    await open(page, 'bad-colour-only');
    expect(await exampleNodes(page)).toEqual(
      texts(['Orders, this year and last year', ...LINE_POINTS, 'This year', 'Last year']),
    );
  });

  test('bad-colour-in-alternative: red bars are below the target, and no point says it is one', async ({ page }) => {
    await open(page, 'bad-colour-in-alternative');
    expect(await exampleNodes(page)).toEqual(
      texts([...YEAR[2025], 'Q1, 20 orders', 'Q2, 35 orders', 'Q3, 50 orders', 'Q4, 80 orders', LEGEND_WITHOUT_NUMBER]),
    );
  });

  test('bad-stale-points: after the button the title and the bars are 2024\'s and the points still 2025\'s', async ({ page }) => {
    await open(page, 'bad-stale-points');
    expect(await exampleNodes(page)).toEqual([...texts([...YEAR[2025], ...POINTS_2025, LEGEND]), BUTTON]);
    expect(await barsOf(page, 'bad-stale-points')).toEqual(BARS[2025]);
    // The same click is what brings the points up to date in
    // good-data-points, above: that test is this one's positive control.
    await button(page, 'bad-stale-points').click();
    await expect(title(page, 'bad-stale-points')).toHaveText('Orders in 2024', { timeout: 3000 });
    await page.waitForTimeout(500);
    expect(await exampleNodes(page)).toEqual([...texts([...YEAR[2024], ...POINTS_2025, LEGEND]), BUTTON]);
    expect(await barsOf(page, 'bad-stale-points')).toEqual(BARS[2024]);
  });
});

// --- Pixels -----------------------------------------------------------------

const PAGE = { light: 0xfbf8ff, dark: 0x121318 };

/** A screenshot: `at(x, y)` is the colour, 0xRRGGBB, at that CSS pixel. */
async function shoot(page) {
  const scale = await page.evaluate(() => window.devicePixelRatio);
  const image = decodePng(await page.screenshot());
  // A pixel off the screenshot throws (capture, vo/v02_png.js).
  return { at: (x, y) => image.at(Math.floor(x * scale), Math.floor(y * scale)) };
}

/** The chart's box: from its first point's to its last one's. */
async function chartBox(page, slug) {
  const first = await pointOf(page, slug, 'Q1').boundingBox();
  const last = await pointOf(page, slug, 'Q4').boundingBox();
  return { x: first.x, y: first.y, width: last.x + last.width - first.x, height: first.height };
}

/**
 * The number of orders each bar is as tall as, measured on `shot`: from the
 * bottom of the chart up to the highest row of pixels, as wide as the bar,
 * that is drawn from side to side. A hatched bar's outline is such a row,
 * and its hatching is not; nor are the target's dashes. 80 orders are the
 * chart's full height. A quarter with no such row gives 0.
 */
const barHeights = (shot, box, bg = PAGE.light) => QUARTERS.map((_, i) => {
  const slot = box.width / 4;
  const xs = [];
  for (let x = box.x + slot * i + 10; x < box.x + slot * (i + 1) - 10; x += 1 / 3) xs.push(x);
  const bottom = box.y + box.height;
  for (let y = box.y + 1 / 6; y < bottom; y += 1 / 3) {
    if (xs.every((x) => shot.at(x, y) !== bg)) return Math.round(((bottom - y) / box.height) * 80);
  }
  return 0;
});
const barsOf = async (page, slug) => barHeights(await shoot(page), await chartBox(page, slug));

function luminance(c) {
  const lin = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin((c >> 16) & 255) + 0.7152 * lin((c >> 8) & 255) + 0.0722 * lin(c & 255);
}
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const THIS_YEAR = [20, 35, 50, 80];
const LAST_YEAR = [45, 15, 60, 30];

test.describe('what is drawn, from Chromium\'s screenshots', () => {
  // The measuring itself: a bar left at the other year's height shows,
  // whichever side of the target both heights are on.
  test('a drawing with one bar at the old height is not taken for the new one', async () => {
    const box = { x: 0, y: 0, width: 320, height: 120 };
    const drawing = (orders) => ({
      at: (x, y) => {
        const inBar = x % 80 >= 8 && x % 80 < 72;
        return inBar && y >= 120 * (1 - orders[Math.floor(x / 80)] / 80) ? 0x4055a9 : PAGE.light;
      },
    });
    expect(barHeights(drawing([45, 15, 60, 30]), box)).toEqual(BARS[2024]);
    expect(barHeights(drawing([45, 35, 60, 30]), box)).toEqual([45, 35, 60, 30]);
  });

  for (const scheme of ['light', 'dark']) {
    for (const [slug, shapes] of [['good-series-shapes', true], ['bad-colour-only', false]]) {
      test(`${slug}, ${scheme}: a red and a green line, each 3:1 or more on the page and under 3:1 apart, ${shapes ? 'with round and square markers' : 'both with round markers and solid'}`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await open(page, slug);
        const shot = await shoot(page);
        expect(shot.at(2, 450), 'the page in this mode').toBe(PAGE[scheme]);
        const box = await chartBox(page, slug);
        const marks = (orders) => orders.map((o, i) => ({
          x: box.x + (box.width * (i + 0.5)) / 4,
          y: box.y + 8 + (box.height - 16) * (1 - o / 80),
        }));
        const square = (p, colour) => [[-5, -5], [-5, 5], [5, -5], [5, 5]]
          .every(([dx, dy]) => shot.at(p.x + dx, p.y + dy) === colour);
        const drawn = (a, b, colour) => {
          const length = Math.hypot(b.x - a.x, b.y - a.y);
          let on = 0;
          let all = 0;
          for (let d = 12; d < length - 12; d += 0.5) {
            all++;
            if (shot.at(a.x + ((b.x - a.x) * d) / length, a.y + ((b.y - a.y) * d) / length) === colour) on++;
          }
          return on / all;
        };
        const now = marks(THIS_YEAR);
        const then = marks(LAST_YEAR);
        const red = shot.at(now[0].x, now[0].y);
        const green = shot.at(then[0].x, then[0].y);
        for (const p of now) {
          expect(shot.at(p.x, p.y)).toBe(red);
          expect(square(p, red)).toBe(false);
        }
        for (const p of then) {
          expect(shot.at(p.x, p.y)).toBe(green);
          expect(square(p, green)).toBe(shapes);
        }
        expect(ratio(red, PAGE[scheme])).toBeGreaterThanOrEqual(3);
        expect(ratio(green, PAGE[scheme])).toBeGreaterThanOrEqual(3);
        expect(red).not.toBe(green);
        expect(ratio(red, green)).toBeLessThan(3);
        expect(drawn(now[0], now[1], red)).toBeGreaterThan(0.85);
        const dashed = drawn(then[0], then[1], green);
        if (shapes) {
          expect(dashed).toBeGreaterThan(0.3);
          expect(dashed).toBeLessThan(0.8);
        } else {
          expect(dashed).toBeGreaterThan(0.85);
        }
      });
    }

    test(`good-data-points, ${scheme}: a bar below the target is hatched, one on it solid, each 3:1 or more on the page`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await open(page, 'good-data-points');
      const shot = await shoot(page);
      const bg = PAGE[scheme];
      expect(shot.at(2, 450), 'the page in this mode').toBe(bg);
      const box = await chartBox(page, 'good-data-points');
      for (const [i, orders] of THIS_YEAR.entries()) {
        const slot = box.width / 4;
        const counts = new Map();
        let all = 0;
        const top = Math.max(box.y + box.height * (1 - orders / 80) + 4, box.y + box.height / 2 + 4);
        for (let y = top; y < box.y + box.height - 4; y += 1 / 3) {
          for (let x = box.x + slot * i + 12; x < box.x + slot * (i + 1) - 12; x += 1 / 3) {
            const c = shot.at(x, y);
            counts.set(c, (counts.get(c) ?? 0) + 1);
            all++;
          }
        }
        const share = (counts.get(bg) ?? 0) / all;
        counts.delete(bg);
        const [colour] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
        expect(ratio(colour, bg)).toBeGreaterThanOrEqual(3);
        if (orders < 40) {
          expect(share, `Q${i + 1} is hatched`).toBeGreaterThan(0.2);
          expect(share, `Q${i + 1} is hatched`).toBeLessThan(0.8);
        } else {
          expect(share, `Q${i + 1} is solid`).toBe(0);
          expect(counts.size, `Q${i + 1} is one colour`).toBe(1);
        }
      }
    });
  }
});

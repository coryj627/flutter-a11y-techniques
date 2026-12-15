// L4 on web for C05 Accordion: what VoiceOver on macOS speaks for each
// example, with both sections closed and again after Shipping has been
// opened by a click. Needs Guidepup's setup and macOS automation
// permissions on the machine. Run through `python3 tool/voiceover_web.py
// C05`, which also writes the transcript.
//
// No test in this file is retried by the runner (the configure call
// below): the shared config retries a failed test twice, and a retry that
// passes makes the run pass, so a wrong reading on a first attempt would be
// hidden. Each test retries instead, itself, only a walk cut short before
// the end of the screen with every stop right so far (runWalks and
// judgeExampleWalk in c05_vo_walks.js, which
// web_tests/c05_accordion.spec.js tests on made-up walks). Every walk must
// read the whole screen, the title, the description (and a bad example's
// defect), the "Example" heading, and every expected stop after it, each in
// its place: a wrong stop, or a walk that reached the end with any expected
// stop not read, fails the test for good, and every try is logged, so every
// attempt is in the transcript.
//
// One final "end of group" straight after the last expected stop is
// recorded and not judged, the principal's decision of 2026-12-03, on every
// walk, closed and open (the owner's decision of 2026-12-15, choice A; which
// examples end inside a group on the web, GROUP_END_EXAMPLES in
// c05_vo_walks.js, is measured by the tree spec as a record, not a gate),
// and only with its own end witness: the walks are taken with walkToEndWitnessed, or
// stopsToEndWitnessed with a move back, and judged by judgeWalk
// (judgeWithGroupEnd around judgeExampleWalk). A walk that ended on "end of
// group" logs its end witness in its row. Anything else after the last
// expected stop still fails for good.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, cursorBounds, lastPhrase, stopsToEndWitnessed, untilQuiet, walkToEndWitnessed } from './vo_helpers.js';
import { judgeWalk, record, runWalks, screenStops } from './c05_vo_walks.js';

test.describe.configure({ retries: 0 });

const SHIPPING_TEXT = 'Orders ship in two days.';
const SHIPPING_ACTION = 'Track a parcel button';
const COUNT = 'Presses: 0';

// The SDK tiles' hint, as VoiceOver read it on a macOS browser. These
// readings hold only there: both tiles add the touch instruction only where
// Flutter finds iOS or macOS (from navigator.platform), and
// CupertinoExpansionTile gives no hint at all elsewhere (the tree spec
// tests each platform). VoiceOver on macOS always runs on the macOS one.
const CLOSED_TILE = (name) => `${name} Collapsed double tap to expand button`;
const OPEN_HINT = 'Expanded double tap to collapse';

// What VoiceOver is expected to say for a header, by what it is.
// The fourth and fifth recordings (the fifth is docs/evidence/C05/voiceover-web.md) heard every
// reading below, closed and open, in Chromium and WebKit. Before it, the
// first (docs/evidence/probes/c05/voiceover-web-round1-fail.md.txt) heard
// them for the good examples and the hand-built bad ones, and the two SDK
// tiles' closed readings; the second
// (docs/evidence/probes/c05/voiceover-web-round2-fail.md.txt) heard
// bad-expansion-tile open as well.
const collapsed = (name) => `${name} collapsed button`;
const expanded = (name) => `${name} expanded button`;
const inHeading = (reading) => `heading level 3 ${reading}`;

// slug -> every stop after the "Example" heading, to the end of the screen,
// closed and after Shipping has been opened.
const EXAMPLES = {
  ...Object.fromEntries(['good-material', 'good-cupertino', 'good-custom'].map((slug) => [slug, {
    closed: [inHeading(collapsed('Shipping')), inHeading(collapsed('Returns')), COUNT],
    open: [inHeading(expanded('Shipping')), SHIPPING_TEXT, SHIPPING_ACTION, inHeading(collapsed('Returns')), COUNT],
  }])),
  // Bad examples: the defect must be audible where the web shows it.
  'bad-no-state': {
    closed: [inHeading('Shipping button'), inHeading('Returns button'), COUNT],
    open: [inHeading('Shipping button'), SHIPPING_TEXT, SHIPPING_ACTION, inHeading('Returns button'), COUNT],
  },
  'bad-heading-on-button': {
    closed: ['heading level 3 Shipping', 'heading level 3 Returns', COUNT],
    open: ['heading level 3 Shipping', SHIPPING_TEXT, SHIPPING_ACTION, 'heading level 3 Returns', COUNT],
  },
  'bad-no-heading': {
    closed: [collapsed('Shipping'), collapsed('Returns'), COUNT],
    open: [expanded('Shipping'), SHIPPING_TEXT, SHIPPING_ACTION, collapsed('Returns'), COUNT],
  },
  // The defect is in where Tab goes, which this walk does not use.
  'bad-hidden-panel': {
    closed: [inHeading(collapsed('Shipping')), inHeading(collapsed('Returns')), COUNT],
    open: [inHeading(expanded('Shipping')), SHIPPING_TEXT, SHIPPING_ACTION, inHeading(collapsed('Returns')), COUNT],
  },
  // A button on the web (FL-006); the defect, no button role, is on
  // Android and iOS. The state is in its description, the tile's hint,
  // which on a macOS browser is "Collapsed" and a touch instruction (on
  // Linux and Windows "Collapsed" alone; the tree spec): closed, as the
  // first recording heard it in Chromium and WebKit
  // (docs/evidence/probes/c05/voiceover-web-round1-fail.md.txt); open, as
  // the second heard it (voiceover-web-round2-fail.md.txt).
  'bad-expansion-tile': {
    closed: [CLOSED_TILE('Shipping'), CLOSED_TILE('Returns'), COUNT],
    open: [`Shipping ${OPEN_HINT} button`, SHIPPING_TEXT, CLOSED_TILE('Returns'), COUNT],
  },
  // The defect is the keyboard (see the tree spec). On a macOS browser,
  // the only one where this tile gives a description (on Linux and Windows
  // it has none, so nothing gives its state; the tree spec), the same
  // description as bad-expansion-tile, closed, as heard. Open, the header
  // and its panel's text are one button (the tree spec), as the third
  // recording heard in Chromium and the fourth in both browsers.
  'bad-cupertino-expansion-tile': {
    closed: [CLOSED_TILE('Shipping'), CLOSED_TILE('Returns'), COUNT],
    open: [`Shipping ${SHIPPING_TEXT} ${OPEN_HINT} button`, CLOSED_TILE('Returns'), COUNT],
  },
};

const tile = (slug) => slug.endsWith('expansion-tile');

/**
 * walkToEndWitnessed (vo_helpers.js), with its first click made with the mouse at
 * the "Example" heading's place instead of Playwright's checked click on
 * the heading, as walkFromBack's `clickAtPoint` does for FL-029.
 *
 * Why: once a section of `CupertinoExpansionTile` has been opened, an empty
 * element the size of the view lies over the page in the semantics DOM and
 * takes pointer events (FL-029, extended; measured without VoiceOver in
 * docs/evidence/probes/c05/click_probe.txt). A checked click on the heading
 * there is refused (the probe: "intercepts pointer events", then its
 * timeout). In the second recording this example's test ran into the
 * test's timeout after its closed walk, with no open walk logged
 * (docs/evidence/probes/c05/voiceover-web-round2-fail.md.txt); its output
 * does not say which step was running.
 * The click is only there to bring keyboard focus into the page; focus is
 * then put on Back as walkToEnd does, and the walk is walkToEndWitnessed's,
 * step for step (stopsToEndWitnessed over VoiceOver's last phrase and cursor
 * position, with one move back and one forward at the end, its end witness).
 */
async function walkToEndClickingAtPoint(page, voiceOver, browserName, max = 40) {
  await activateBrowser(browserName);
  await page.bringToFront();
  const heading = page.getByRole('heading', { name: 'Example', exact: true, level: 2 });
  const box = await heading.boundingBox();
  if (!box) throw new Error(`The "Example" heading has no box to click on ${page.url()}`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.getByRole('button', { name: 'Back' }).focus();
  const { phrase, quiet } = await untilQuiet({
    read: lastPhrase, sleep: (ms) => page.waitForTimeout(ms), quietMs: 2000, limitMs: 10000 });
  if (!quiet) {
    throw new Error(`VoiceOver did not go quiet within 10 seconds of focusing Back; it last said "${phrase}"`);
  }
  const read = async () => ({ phrase: await lastPhrase(), position: await cursorBounds() });
  const step = async () => { await voiceOver.next(); return read(); };
  const back = async () => { await voiceOver.previous(); return read(); };
  return stopsToEndWitnessed(step, back, await cursorBounds(), max);
}

/**
 * Walks the screen until a walk is complete or wrong, at most three times,
 * logging each try as `<label>-walk-<n>` with its verdict (record in
 * c05_vo_walks.js): the stops after the "Example" heading for a complete
 * walk, every stop for any other, and the end witness of a walk that ended
 * on "end of group".
 */
async function read(page, voiceOver, browserName, label, expected, screen, { clickAtPoint = false } = {}) {
  const walk = clickAtPoint ? walkToEndClickingAtPoint : walkToEndWitnessed;
  const { verdict, reason, walks } = await runWalks(
    () => walk(page, voiceOver, browserName, 40),
    (stops, reachedEnd, taken) => judgeWalk(taken, label, expected, screen),
    { log: (n, stops, judged, taken) => console.log(record(browserName, label, n, taken, judged)) });
  expect(verdict, `${label}, walk ${walks}: ${reason}`).toBe('complete');
}

/** Loads the example `slug` and waits for its count. */
async function load(page, slug) {
  await page.goto(`/#/t/C05/${slug}`, { waitUntil: 'load' });
  await expect(page.locator(`[flt-semantics-identifier="c05-${slug}-count"]`)).toBeVisible();
  await page.waitForTimeout(600);
}

for (const [slug, { closed, open }] of Object.entries(EXAMPLES)) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    await load(page, slug);
    await read(page, voiceOver, browserName, slug, closed, screenStops(slug));
    // bad-cupertino-expansion-tile: its open walk is made on a fresh load,
    // so that it is the first walk on that page. In a WebKit probe of this
    // example (docs/evidence/probes/c05/voiceover-web-round3-probe.md.txt,
    // four ways of starting, two walks each on one load), every first walk
    // walked the page, closed and open alike, and three of the four second
    // walks did not: twice the start left VoiceOver's cursor where the
    // walk before had ended, and once, with the click at a point, the
    // first move went to the page's web area. That last start looked like
    // the good ones (the same phrase and the same cursor position), so no
    // check at the start would have told it apart, and none is made. The
    // fresh load changes only where the walk starts. It is not a second
    // try at a reading: the walk is judged as every walk is, a wrong
    // reading fails the test for good with no further walk (runWalks), and
    // only a walk cut short with every stop right so far is walked again.
    if (slug === 'bad-cupertino-expansion-tile') {
      await page.goto('about:blank');
      await load(page, slug);
    }
    const header = tile(slug)
      ? page.getByRole('button', { name: 'Shipping', exact: true })
      : page.locator(`[flt-semantics-identifier="c05-${slug}-shipping"]`);
    await header.click();
    // The walk must end with the panel's text read, so a reading from
    // before the click cannot pass.
    await expect(page.getByText(SHIPPING_TEXT).or(page.getByRole('button', { name: new RegExp(SHIPPING_TEXT) }))).toHaveCount(1);
    // Open, the Cupertino tile leaves an empty element over the page that
    // takes pointer events (see walkToEndClickingAtPoint).
    await read(page, voiceOver, browserName, `${slug}-open`, open, screenStops(slug),
      { clickAtPoint: slug === 'bad-cupertino-expansion-tile' });
  });
}

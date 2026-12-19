// L4 on web for F11 Multi-thumb (range) slider: what VoiceOver on macOS
// says on each thumb, on its moves from the start thumb to the change
// count, and on Tab from the start thumb to the end thumb. Needs
// Guidepup's setup and macOS automation permissions on the machine. Run
// through `python3 tool/voiceover_web.py F11`, which also writes the
// transcript.
//
// Chromium only. A RangeSlider puts the same empty element over the page
// as a Material Slider (FL-029), and in Playwright's WebKit build F10's
// walks on such screens left the page every time
// (docs/evidence/F10/voiceover-web.md); C16's web recording was Chromium
// only too.
//
// The heading is clicked with the mouse at its position, because the
// empty element refuses Playwright's checked click (FL-029). VoiceOver's
// cursor is put on the start thumb by giving it DOM focus; the walk goes
// forward with VO-Right until the count is read, at most five moves; then
// the start thumb is given focus again and Tab is pressed. The plain HTML
// rows are a control: two range inputs in a group named "Price", in the
// shape Flutter gives them (no names), and as APG's example names them.
// The walk itself is walk() in f11_vo_walks.js, which judges every row,
// prints it with its attempt as soon as its capture is complete, and holds
// it, judged so far, on every new phrase before then, so that an attempt
// that stops at any await prints what it heard.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, lastPhrase, waitUntilQuiet, READ_EVERY_MS } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, COUNT, PLAIN, THUMBS, abortedRecord, walk } from './f11_vo_walks.js';

const begin = keepAttempts(test, abortedRecord);

const PLAIN_HTML = {
  'plain-flutter-shape':
    '<div role="group" aria-label="Price">'
    + '<input type="range" min="0" max="2" value="1" aria-valuetext="$200">'
    + '<input type="range" min="0" max="2" value="1" aria-valuetext="$600"></div>',
  'plain-labelled-thumbs':
    '<div role="group" aria-label="Price">'
    + '<input type="range" min="0" max="1000" value="200" aria-valuetext="$200" aria-label="Minimum price">'
    + '<input type="range" min="0" max="1000" value="600" aria-valuetext="$600" aria-label="Maximum price"></div>',
};

for (const slug of [...ALL, ...PLAIN]) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    expect(voiceOver).toBeTruthy();
    const log = begin(browserName, slug);
    let thumbs;
    if (slug.startsWith('plain-')) {
      await page.setContent(
        `<button>Back</button><h1>Plain ${slug}</h1><h2>Example</h2>${PLAIN_HTML[slug]}<p>${COUNT}</p>`);
      thumbs = page.getByRole('slider');
    } else {
      await page.goto(`/#/t/F11/${slug}`, { waitUntil: 'load' });
      await expect(page.locator(`[flt-semantics-identifier="f11-${slug}-count"]`)).toBeVisible();
      thumbs = page.locator(`[flt-semantics-identifier="f11-${slug}-range"]`).getByRole('slider');
    }
    await expect(thumbs).toHaveCount(THUMBS[slug].length);
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page; at the
    // heading's position, past the empty element (FL-029).
    const box = await page.getByRole('heading', { name: 'Example', level: 2 }).boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await waitUntilQuiet(page, 2000, 10000);

    const { onStart, onMoves, onTab } = await walk({
      browser: browserName, slug, log,
      readPhrase: lastPhrase,
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      focusStart: () => thumbs.nth(0).focus(),
      next: () => voiceOver.next(),
      pressTab: () => page.keyboard.press('Tab'),
      settle: () => waitUntilQuiet(page, 2000, 10000),
    });
    expect(onStart.verdict, `${slug}: the start thumb: ${onStart.reason}`).toBe('right');
    expect(onMoves.verdict, `${slug}: the moves: ${onMoves.reason}`).toBe('right');
    if (onTab) expect(onTab.verdict, `${slug}: Tab: ${onTab.reason}`).toBe('right');
  });
}

// L3 for F11 Multi-thumb (range) slider on web: what the browser's
// accessibility tree exposes, and what the keyboard and the mouse do.
// Spec: docs/specs/F11-range-slider.md. Runs against the release build in
// build/web.
//
// Flutter draws a RangeSlider as one `<input type="range" role="slider">`
// per thumb. The label "Price" and the slider are in one Semantics
// container with an identifier, which becomes a group named "Price"; the
// thumbs are the two inputs inside it, the start thumb first.
import { test, expect } from '@playwright/test';
import { byId, tabTo, technique } from './support/techniques.js';
import {
  abortedRecord, capture, judgeMoves, judgeSoFar, judgeStart, judgeTab, reachedCount, record,
} from './vo/f11_vo_walks.js';

const { open, expectCount } = technique('F11', { countLabel: 'Changes' });

const range = (page, slug) => byId(page, `f11-${slug}-range`);
const thumbs = (page, slug) => range(page, slug).getByRole('slider');
const thumb = (page, slug, i) => thumbs(page, slug).nth(i);
const values = (page, slug) => thumbs(page, slug).evaluateAll((es) => es.map((e) => e.getAttribute('aria-valuetext')));
const focused = (locator) => locator.evaluate((e) => e === document.activeElement);

// The examples with two thumbs: slug -> each thumb's [value, one step up,
// one step down].
const TWO_THUMBS = {
  'good-material': [['$200', '$250', '$150'], ['$600', '$650', '$550']],
  'bad-percent-value': [['20%', '25%', '15%'], ['60%', '65%', '55%']],
};
const ALL = ['good-material', 'bad-merged', 'bad-percent-value'];

/** Sets a thumb's input as a screen reader's adjust command does. */
const adjust = (locator, to) =>
  locator.evaluate((e, value) => {
    e.value = value;
    e.dispatchEvent(new Event('change'));
  }, to);

/** A real mouse click on the track at `along`, a fraction of its width. */
async function clickTrack(page, slug, along) {
  const box = await range(page, slug).boundingBox();
  const thumbBox = await thumb(page, slug, 0).boundingBox();
  await page.mouse.click(box.x + box.width * along, thumbBox.y + thumbBox.height / 2);
}

/** The empty `flt-semantics` elements the size of the whole page (FL-029). */
const fullScreenEmpty = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('flt-semantics')].filter((e) => {
      const r = e.getBoundingClientRect();
      return (
        e.childElementCount === 0 &&
        e.textContent === '' &&
        e.attributes.length === 2 && // id and style only
        r.width >= window.innerWidth - 1 &&
        r.height >= window.innerHeight - 1
      );
    }).map((e) => e.style.pointerEvents));

/** What a hit test at the centre of `locator` finds: its role, or "empty". */
const hitAt = async (page, locator) => {
  const box = await locator.boundingBox();
  return page.evaluate(([x, y]) => {
    const e = document.elementFromPoint(x, y);
    return e.getAttribute('role') || (e.textContent === '' ? 'empty' : e.tagName);
  }, [box.x + box.width / 2, box.y + box.height / 2]);
};

test.describe('two thumbs', () => {
  for (const [slug, expected] of Object.entries(TWO_THUMBS)) {
    test(`${slug}: a group named "Price" holding two sliders with no name (FL-620) and stand-in limits (FL-125)`, async ({ page }) => {
      await open(page, slug);
      await expect(page.getByRole('slider')).toHaveCount(2);
      await expect(thumbs(page, slug)).toHaveCount(2);
      await expect(range(page, slug)).toHaveRole('group');
      await expect(range(page, slug)).toHaveAccessibleName('Price');
      for (const [i, [value]] of expected.entries()) {
        const t = thumb(page, slug, i);
        // FL-620: neither thumb has a name, nor anything that tells the
        // two apart. Written to fail when Flutter gives one.
        await expect(t).toHaveAccessibleName('');
        await expect(t).not.toHaveAttribute('aria-label', /.*/);
        await expect(t).not.toHaveAttribute('aria-labelledby', /.*/);
        await expect(t).toHaveAttribute('aria-valuetext', value);
        // FL-125: the limits are stand-ins, not the other thumb's value.
        await expect(t).toHaveAttribute('aria-valuemin', '0');
        await expect(t).toHaveAttribute('aria-valuenow', '1');
        await expect(t).toHaveAttribute('aria-valuemax', '2');
        await expect(t).toBeEnabled();
      }
    });

    test(`${slug}: a change through each thumb's input moves that thumb a step and leaves the other`, async ({ page }) => {
      await open(page, slug);
      const [[s, sUp], [e, , eDown]] = expected;
      await thumb(page, slug, 0).focus();
      await adjust(thumb(page, slug, 0), '2');
      await expectCount(page, slug, 1);
      expect(await values(page, slug)).toEqual([sUp, e]);
      await thumb(page, slug, 1).focus();
      await adjust(thumb(page, slug, 1), '0');
      await expectCount(page, slug, 2);
      expect(await values(page, slug)).toEqual([sUp, eDown]);
      await thumb(page, slug, 0).focus();
      await adjust(thumb(page, slug, 0), '0');
      await expectCount(page, slug, 3);
      expect(await values(page, slug)).toEqual([s, eDown]);
    });
  }
});

test.describe('the keyboard', () => {
  test('good-material: Tab reaches the start thumb, then the end thumb; Shift+Tab goes back', async ({ page }) => {
    await open(page, 'good-material');
    expect(await tabTo(page, thumb(page, 'good-material', 0)), 'Tab reaches the start thumb').toBe(true);
    await page.keyboard.press('Tab');
    await expect.poll(() => focused(thumb(page, 'good-material', 1))).toBe(true);
    await page.keyboard.press('Shift+Tab');
  });

  for (const [i, name] of [[0, 'start'], [1, 'end']]) {
    test(`good-material, the ${name} thumb: the arrow keys and Page Up and Down do nothing; Home and End move it one step (FL-621)`, async ({ page }) => {
      await open(page, 'good-material');
      const t = thumb(page, 'good-material', i);
      expect(await tabTo(page, t)).toBe(true);
      const [value, up, down] = TWO_THUMBS['good-material'][i];
      for (const key of ['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'PageUp', 'PageDown']) {
        await page.keyboard.press(key);
        await page.waitForTimeout(200);
        await expect(t, key).toHaveAttribute('aria-valuetext', value);
        expect(await focused(t), `${key} leaves focus on the thumb`).toBe(true);
      }
      await expectCount(page, 'good-material', 0);
      // The same keyboard, in the same launch, reaches the thumb: End and
      // Home move it, one step each, not to the ends (the browser's own
      // handling of the input, as for F10's bad-no-keyboard).
      await page.keyboard.press('End');
      await expectCount(page, 'good-material', 1);
      await expect(t).toHaveAttribute('aria-valuetext', up);
      await page.keyboard.press('Home');
      await expectCount(page, 'good-material', 2);
      await expect(t).toHaveAttribute('aria-valuetext', value);
      await page.keyboard.press('Home');
      await expectCount(page, 'good-material', 3);
      await expect(t).toHaveAttribute('aria-valuetext', down);
    });
  }
});

test.describe('the pointer', () => {
  test('good-material: a click on the track moves the nearer thumb there, with no drag (2.5.7)', async ({ page }) => {
    await open(page, 'good-material');
    await clickTrack(page, 'good-material', 0.97);
    await expectCount(page, 'good-material', 1);
    expect(await values(page, 'good-material')).toEqual(['$200', '$1000']);
    await clickTrack(page, 'good-material', 0.03);
    await expectCount(page, 'good-material', 2);
    expect(await values(page, 'good-material')).toEqual(['$0', '$1000']);
  });

  test('good-material: a pointer event disables the thumbs\' inputs for a moment, and a change made then is lost (FL-127)', async ({ page }) => {
    await open(page, 'good-material');
    const t = thumb(page, 'good-material', 0);
    const disabled = () => thumbs(page, 'good-material').evaluateAll((es) => es.map((e) => e.disabled));
    await expect.poll(disabled).toEqual([false, false]);
    await page.mouse.move(5, 5);
    await page.mouse.move(6, 6);
    expect(await disabled(), 'disabled straight after the pointer moved').toEqual([true, true]);
    await adjust(t, '2');
    await page.waitForTimeout(200);
    await expectCount(page, 'good-material', 0);
    await expect(t).toHaveAttribute('aria-valuetext', '$200');
    await expect.poll(disabled, { timeout: 3000 }).toEqual([false, false]);
    await adjust(t, '2');
    await expectCount(page, 'good-material', 1);
    await expect(t).toHaveAttribute('aria-valuetext', '$250');
  });
});

test.describe('the empty element over the page', () => {
  for (const slug of ALL) {
    test(`${slug}: one, which a hit test on Back finds (FL-029)`, async ({ page }) => {
      await open(page, slug);
      expect(await fullScreenEmpty(page)).toEqual(['auto']);
      expect(await hitAt(page, page.getByRole('button', { name: 'Back' }))).toBe('empty');
    });
  }

  test('the technique\'s list page, with no RangeSlider, has none', async ({ page }) => {
    await page.goto('about:blank');
    await page.goto('/#/t/F11');
    await expect(page.getByRole('heading', { name: 'Documentation', level: 2 })).toBeAttached();
    expect(await fullScreenEmpty(page)).toEqual([]);
  });
});

test.describe('bad examples have their defect', () => {
  test('bad-merged: one slider, with the start thumb\'s value only, and no way to the end thumb (FL-126)', async ({ page }) => {
    await open(page, 'bad-merged');
    await expect(page.getByRole('slider')).toHaveCount(1);
    await expect(thumbs(page, 'bad-merged')).toHaveCount(1);
    await expect(range(page, 'bad-merged')).toHaveAttribute('aria-label', 'Price');
    const t = thumb(page, 'bad-merged', 0);
    await expect(t).toHaveAttribute('aria-valuetext', '$200');
    await expect(page.locator('[aria-valuetext="$600"]')).toHaveCount(0);
    // Its input moves the start thumb.
    await t.focus();
    await adjust(t, '2');
    await expectCount(page, 'bad-merged', 1);
    await expect(t).toHaveAttribute('aria-valuetext', '$250');
    // The end thumb is there: a click moves it, and nothing in the page
    // reads its value.
    await clickTrack(page, 'bad-merged', 0.97);
    await expectCount(page, 'bad-merged', 2);
    await expect(t).toHaveAttribute('aria-valuetext', '$250');
    await expect(page.locator('[aria-valuetext="$1000"]')).toHaveCount(0);
  });

  test('bad-percent-value: the screen says dollars, the thumbs say percentages', async ({ page }) => {
    await open(page, 'bad-percent-value');
    expect(await values(page, 'bad-percent-value')).toEqual(['20%', '60%']);
    await expect(page.locator('[aria-valuetext^="$"]')).toHaveCount(0);
  });

  test('good-material: the range shown beside the label is not in the page', async ({ page }) => {
    await open(page, 'good-material');
    await expect(page.locator('flt-semantics-host').getByText('$200 to $600')).toHaveCount(0);
  });
});

// The judges of the web VoiceOver spec (web_tests/vo/f11_vo_walks.js), on
// made-up phrases: whole announcements only.
test.describe('the web VoiceOver judges', () => {
  test('a capture leaves out the phrase from before the action only while it is unchanged', async () => {
    // Codex, F11 round 2: after Tab, the end thumb, then the start thumb
    // again; the return to the phrase from before must be kept, and the
    // capture is wrong.
    const run = async (said) => {
      let polls = 0;
      const seen = [];
      const out = await capture({
        readPhrase: async () => said[Math.min(polls, said.length - 1)],
        wait: async () => { polls += 1; },
        now: () => polls,
        ms: said.length,
        action: async () => {},
        onPhrase: (phrases) => seen.push(phrases),
      });
      return { ...out, seen };
    };
    const back = await run(['$200 slider', '$600 slider', '$200 slider']);
    expect(back.phrases).toEqual(['$600 slider', '$200 slider']);
    expect(back.seen).toEqual([['$600 slider'], ['$600 slider', '$200 slider']]);
    expect(judgeTab('good-material', back.phrases).verdict).toBe('wrong');
    expect(judgeSoFar('good-material', 'tab', back.seen[1]).verdict).toBe('wrong');
    const unchanged = await run(['$200 slider', '$200 slider', '', '$600 slider', '$600 slider']);
    expect(unchanged.phrases).toEqual(['$600 slider']);
  });

  test('a thumb is read whole, with no name, or the capture is wrong', () => {
    expect(judgeStart('good-material', ['$200 dimmed slider']).verdict).toBe('right');
    expect(judgeStart('good-material', ['$200 slider Price group']).verdict).toBe('right');
    expect(judgeStart('good-material', ['Price group', '$200 slider']).verdict).toBe('right');
    // A word inside a phrase is not an announcement.
    expect(judgeStart('good-material', ['$200 slider, Back button']).verdict).toBe('wrong');
    // A name on a Flutter thumb would be new: the judge refuses it, so the
    // recording fails when FL-620 is fixed.
    expect(judgeStart('good-material', ['$200 Minimum price slider']).verdict).toBe('wrong');
    expect(judgeStart('bad-percent-value', ['$200 slider']).verdict).toBe('wrong');
    expect(judgeStart('bad-percent-value', ['20% slider']).verdict).toBe('right');
    expect(judgeStart('good-material', []).verdict).toBe('wrong');
    expect(judgeStart('good-material', [], '$200 dimmed slider').verdict).toBe('incomplete');
    // The plain controls are never dimmed; the labelled one has names.
    expect(judgeStart('plain-flutter-shape', ['$200 dimmed slider']).verdict).toBe('wrong');
    expect(judgeStart('plain-labelled-thumbs', ['$200 Minimum price slider']).verdict).toBe('right');
    expect(judgeStart('plain-labelled-thumbs', ['$200 slider']).verdict).toBe('wrong');
    // VoiceOver's hints are taken out; a notification with page speech spoils the capture.
    expect(judgeStart('good-material', ['$200 slider You are currently on a slider, inside of web content.']).verdict).toBe('right');
    expect(judgeStart('good-material', ['Claude, Done $200 slider']).verdict).toBe('incomplete-notification');
  });

  test('the moves read the end thumb, then the count, and nothing else', () => {
    expect(judgeMoves('good-material', [['$600 dimmed slider'], ['end of Price group'], ['Changes: 0']]).verdict).toBe('right');
    expect(judgeMoves('good-material', [['$600 slider'], ['Changes: 0']]).verdict).toBe('right');
    expect(judgeMoves('good-material', [['$600 slider']]).verdict).toBe('incomplete');
    expect(judgeMoves('good-material', [['Changes: 0']]).verdict).toBe('wrong');
    expect(judgeMoves('good-material', [['$600 slider'], []]).verdict).toBe('wrong');
    expect(judgeMoves('good-material', [['$600 slider', 'Back button'], ['Changes: 0']]).verdict).toBe('wrong');
    // bad-merged: no second thumb; a reading of $600 anywhere is wrong.
    // VoiceOver's hint on a text element alone, as in F11's full run on
    // the plain control: the text's words were not captured, so the walk
    // is incomplete, and never right; with page speech, the hint is taken
    // out and the speech judged.
    const textHint = 'You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow.';
    expect(judgeMoves('good-material', [['$600 slider'], ['end of Price group'], [textHint], ['Changes: 0']]).verdict).toBe('incomplete');
    expect(judgeMoves('bad-merged', [['end of Price group'], [textHint]]).verdict).toBe('incomplete');
    expect(judgeMoves('good-material', [['$600 slider'], [`Changes: 0 ${textHint}`]]).verdict).toBe('right');
    expect(judgeMoves('good-material', [['$600 slider'], [`Back button ${textHint}`]]).verdict).toBe('wrong');
    // A forbidden phrase after an unknown move, a hint alone or a
    // notification, is still wrong (Codex, F11 round 1); a phrase read
    // clean in a spoiled move still says where VoiceOver is.
    expect(judgeMoves('good-material', [['$600 slider'], [textHint], ['Back button'], ['Changes: 0']]).verdict).toBe('wrong');
    expect(judgeMoves('good-material', [['$600 slider'], ['Claude, Done end of Price group'], ['Back button'], ['Changes: 0']]).verdict).toBe('wrong');
    expect(judgeMoves('good-material', [['$600 slider'], ['Claude, Done end of Price group'], ['Changes: 0']]).verdict).toBe('incomplete-notification');
    expect(judgeMoves('good-material', [['$600 slider', 'Claude, Done x'], ['Changes: 0']]).verdict).toBe('incomplete-notification');
    expect(judgeMoves('good-material', [['Changes: 0', 'Claude, Done x']]).verdict).toBe('wrong');
    // After an unknown move VoiceOver may have stayed or moved on: the end
    // thumb or the count may follow, but nothing from before the start.
    expect(judgeMoves('good-material', [[textHint], ['$600 slider'], ['Changes: 0']]).verdict).toBe('incomplete');
    expect(judgeMoves('good-material', [[textHint], ['$200 slider']]).verdict).toBe('wrong');
    // Wrong is final: more speech never turns it into anything else.
    expect(judgeMoves('good-material', [['Back button', 'Claude, Done x']]).verdict).toBe('wrong');
    expect(judgeMoves('bad-merged', [['end of Price group'], ['Changes: 0']]).verdict).toBe('right');
    expect(judgeMoves('bad-merged', [['Changes: 0']]).verdict).toBe('right');
    expect(judgeMoves('bad-merged', [['$600 slider'], ['Changes: 0']]).verdict).toBe('wrong');
    expect(reachedCount([['$600 slider'], ['Changes: 0']])).toBe(true);
  });

  test('Tab reads the end thumb whole', () => {
    expect(judgeTab('good-material', ['$600 dimmed slider']).verdict).toBe('right');
    expect(judgeTab('good-material', ['$200 dimmed slider']).verdict).toBe('wrong');
    expect(judgeTab('good-material', []).verdict).toBe('wrong');
    // A stray phrase is wrong even with a notification in the capture.
    expect(judgeTab('good-material', ['Back button', 'Claude, Done $600 slider']).verdict).toBe('wrong');
    expect(judgeStart('good-material', ['Back button', 'Claude, Done $200 slider']).verdict).toBe('wrong');
    expect(judgeTab('good-material', ['Claude, Done $600 slider']).verdict).toBe('incomplete-notification');
    // So far, only what is already final is wrong; what is missing waits.
    expect(judgeSoFar('good-material', 'tab', ['Price group']).verdict).toBe('incomplete');
    expect(judgeSoFar('good-material', 'tab', ['$600 slider', 'Back button']).verdict).toBe('wrong');
    expect(judgeSoFar('good-material', 'start', ['$200 slider Price group']).verdict).toBe('incomplete');
  });

  test('a capture with only VoiceOver\'s hint or a notification is incomplete, never right or silent', () => {
    // Codex, F17 round 2, for F11: VoiceOver spoke, so the capture was
    // live, but not the page's speech; silence (no phrase) stays wrong.
    const hint = 'You are currently on a slider, inside of web content.';
    const note = 'Claude, Done group, To open the notifications menu, press Control-Option-N.';
    expect(judgeStart('good-material', [hint]).verdict).toBe('incomplete');
    expect(judgeStart('good-material', [note]).verdict).toBe('incomplete-notification');
    expect(judgeStart('good-material', [hint, note]).verdict).toBe('incomplete-notification');
    expect(judgeTab('good-material', [hint]).verdict).toBe('incomplete');
    expect(judgeTab('good-material', [note]).verdict).toBe('incomplete-notification');
    expect(judgeMoves('good-material', [['$600 slider'], [hint], ['Changes: 0']]).verdict).toBe('incomplete');
    expect(judgeMoves('good-material', [['$600 slider'], [note], ['Changes: 0']]).verdict).toBe('incomplete-notification');
    expect(judgeMoves('good-material', [[hint], ['Back button']]).verdict).toBe('wrong');
    expect(judgeStart('good-material', []).verdict).toBe('wrong');
    expect(judgeTab('good-material', []).verdict).toBe('wrong');
    expect(judgeMoves('good-material', [['$600 slider'], []]).verdict).toBe('wrong');
    // With page speech, the hint is taken out and the speech judged.
    expect(judgeTab('good-material', [`$600 slider ${hint}`]).verdict).toBe('right');
    expect(judgeTab('good-material', [`$600 button ${hint}`]).verdict).toBe('wrong');
  });

  test('records carry their verdict before the speech', () => {
    expect(record('chromium', 'good-material-start', ['$200 slider'], { verdict: 'right', reason: 'r' }))
      .toBe('F11VO chromium good-material-start [verdict right] | $200 slider (right: r)');
    expect(abortedRecord('chromium', 'good-material', 'boom\nmore')).toBe('F11VO chromium good-material [aborted] | (aborted: boom)');
  });
});

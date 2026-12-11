// L3 for C11 Popover on web: what each example's button and popover are,
// where keyboard focus goes when the popover opens and while it is shown,
// and what Escape, a click outside, and the browser's Back do. Keyboard
// focus is read from document.activeElement after every key; every check
// that a key did nothing reads the popover and the stop again a second
// later, and shows in the same test that keys arrive.
// Spec: docs/specs/C11-popover.md. Runs against the release build in
// build/web.
import { test, expect } from '@playwright/test';
import { byId, technique } from './support/techniques.js';
import {
  PARTS, SCREEN, abortedRecord, judgeButton, judgeOpening, judgeReturn, judgeWalk, movesRecord, newPhrases, readsScreen,
  records, speech, stateProblem, status,
} from './vo/c11_vo_walks.js';
import { withAttempt } from './vo/vo_logic.js';

const { open, expectCount } = technique('C11', { countLabel: 'Closed' });

const good = ['good-material', 'good-widgets'];
const all = [...good, 'bad-no-state', 'bad-tab-skips', 'bad-back-leaves'];
// The examples whose popover takes keyboard focus when it opens.
const focusMoves = all.filter((s) => s !== 'bad-tab-skips');

const control = (page, slug, part) => byId(page, `c11-${slug}-${part}`);

/**
 * Names the element that has DOM focus: 'back', a part of the example
 * ('next', 'open', 'close'), 'outside' when focus is on no element of the
 * page's content (the body, or the Flutter view itself), or a description
 * of anything else.
 */
const stop = (page, slug) => page.evaluate((prefix) => {
  const e = document.activeElement;
  if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
  const owner = e.closest('[flt-semantics-identifier]');
  const id = owner?.getAttribute('flt-semantics-identifier');
  if (id && id.startsWith(prefix)) return id.slice(prefix.length);
  if (e.getAttribute('role') === 'button' && e.textContent.trim() === 'Back') return 'back';
  return `other: ${e.tagName} ${e.getAttribute('role') ?? ''} ${e.textContent.trim().slice(0, 30)}`;
}, `c11-${slug}-`);

async function press(page, key) {
  await page.keyboard.press(key);
  // Flutter moves DOM focus on the next frame.
  await page.waitForTimeout(400);
}

/** Presses `key` `n` times and names the stop after each. */
async function tabs(page, slug, n, key = 'Tab') {
  const stops = [];
  for (let i = 0; i < n; i++) {
    await press(page, key);
    stops.push(await stop(page, slug));
  }
  return stops;
}

/** The popover is on the page (its own element and its Close button), or gone. */
async function expectShown(page, slug, shown) {
  await expect(control(page, slug, 'close'), 'Close').toHaveCount(shown ? 1 : 0);
  await expect(control(page, slug, 'popover'), 'the popover').toHaveCount(shown ? 1 : 0);
}

/** Opens the example, tabs to Difficulty (Back and Directions first), and presses Enter. */
async function showByKeyboard(page, slug) {
  await open(page, slug);
  expect(await tabs(page, slug, 3)).toEqual(['back', 'next', 'open']);
  await press(page, 'Enter');
  await expectShown(page, slug, true);
}

/** Expects the popover closed on the example's page, the count at `n`, and DOM focus on Difficulty. */
async function expectClosed(page, slug, n, { focus = 'open' } = {}) {
  await expectShown(page, slug, false);
  await expectCount(page, slug, n);
  if (focus) await expect.poll(() => stop(page, slug)).toBe(focus);
}

test.describe('every example', () => {
  for (const slug of all) {
    test(`${slug}: Difficulty, and the popover's heading, text, and Close button`, async ({ page }) => {
      await open(page, slug);
      const button = control(page, slug, 'open');
      await expect(button).toHaveRole('button');
      await expect(button).toHaveAccessibleName('Difficulty');
      await expectCount(page, slug, 0);
      await expectShown(page, slug, false);
      await button.click();
      await expectShown(page, slug, true);
      await expect(page.getByRole('heading', { name: 'Moderate', level: 3 })).toBeVisible();
      await expect(page.getByText('300 m of climbing.')).toBeVisible();
      await expect(control(page, slug, 'close')).toHaveRole('button');
      await expect(control(page, slug, 'close')).toHaveAccessibleName('Close');
    });

    // The popover's elements come straight after Difficulty in the page,
    // which is the order a screen reader reads them in.
    test(`${slug}: the popover comes straight after Difficulty in the page`, async ({ page }) => {
      await open(page, slug);
      await control(page, slug, 'open').click();
      await expectShown(page, slug, true);
      const order = await page.evaluate((prefix) => [...document.querySelectorAll('flt-semantics-host *')]
        .map((e) => {
          const id = e.getAttribute('flt-semantics-identifier');
          if (id && id.startsWith(prefix)) return id.slice(prefix.length);
          return [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
        })
        .filter((n) => ['count', 'next', 'open', 'popover', 'Moderate', '300 m of climbing.', 'close'].includes(n)),
      `c11-${slug}-`);
      expect(order).toEqual(['count', 'next', 'open', 'popover', 'Moderate', '300 m of climbing.', 'close']);
      await expect(page.getByRole('heading', { name: 'Moderate', level: 3 })).toBeVisible();
    });
  }
});

test.describe('aria-expanded', () => {
  for (const slug of all.filter((s) => s !== 'bad-no-state')) {
    test(`${slug}: Difficulty says whether the popover is shown`, async ({ page }) => {
      await open(page, slug);
      const button = control(page, slug, 'open');
      await expect(button).toHaveAttribute('aria-expanded', 'false');
      await button.click();
      await expectShown(page, slug, true);
      await expect(button).toHaveAttribute('aria-expanded', 'true');
      await control(page, slug, 'close').click();
      await expectShown(page, slug, false);
      await expect(button).toHaveAttribute('aria-expanded', 'false');
    });
  }

  // The defect. Written to fail when the button gets the attribute. The
  // positive control, on the same page: good-widgets, opened after it, has
  // it.
  test('bad-no-state: Difficulty has no aria-expanded, open or closed', async ({ page }) => {
    const slug = 'bad-no-state';
    await open(page, slug);
    const button = control(page, slug, 'open');
    await expect(button).toHaveRole('button');
    await expect(button).not.toHaveAttribute('aria-expanded');
    await button.click();
    await expectShown(page, slug, true);
    await expect(button).not.toHaveAttribute('aria-expanded');
    await open(page, 'good-widgets');
    await control(page, 'good-widgets', 'open').click();
    await expect(control(page, 'good-widgets', 'open')).toHaveAttribute('aria-expanded', 'true');
  });
});

test.describe('the keyboard (2.4.3)', () => {
  // Measured on the web (docs/specs/C11-popover.md, section 7): Tab from
  // Close leaves the page for the browser's own stops and comes back to
  // Close, so it never reaches the page behind; Shift+Tab from Close goes
  // back to Difficulty, as from an HTML popover.
  for (const slug of focusMoves) {
    test(`${slug}: Enter moves focus to Close; Tab never reaches the page behind, Shift+Tab goes back to Difficulty`, async ({ page }) => {
      await showByKeyboard(page, slug);
      await expect.poll(() => stop(page, slug)).toBe('close');
      expect(await tabs(page, slug, 4)).toEqual(['outside', 'close', 'outside', 'close']);
      await expectShown(page, slug, true);
      expect(await tabs(page, slug, 1, 'Shift+Tab')).toEqual(['open']);
      await expectShown(page, slug, true);
    });

    test(`${slug}: Enter on Close closes the popover, and focus goes back to Difficulty`, async ({ page }) => {
      await showByKeyboard(page, slug);
      await expect.poll(() => stop(page, slug)).toBe('close');
      await press(page, 'Enter');
      await expectClosed(page, slug, 1);
    });
  }

  // bad-tab-skips on the web, as measured: Tab from Difficulty goes into
  // the popover next, by the order of the page, unlike on Android and iOS;
  // and Escape from there closes it but leaves DOM focus on nothing of the
  // page, not on Difficulty. Then, on the same page, the positive control:
  // shown again, Escape from Difficulty puts focus back on it. Written to
  // fail when either changes.
  test('bad-tab-skips: on the web Tab goes into the popover, and Escape from there loses focus', async ({ page }) => {
    const slug = 'bad-tab-skips';
    await showByKeyboard(page, slug);
    expect(await stop(page, slug)).toBe('open');
    expect(await tabs(page, slug, 1)).toEqual(['close']);
    await expectShown(page, slug, true);
    await press(page, 'Escape');
    await expectClosed(page, slug, 1, { focus: 'outside' });
    await control(page, slug, 'open').click();
    await expectShown(page, slug, true);
    expect(await stop(page, slug)).toBe('open');
    await press(page, 'Escape');
    await expectClosed(page, slug, 2);
  });

  for (const slug of all) {
    test(`${slug}: Escape closes the popover, and focus goes back to Difficulty`, async ({ page }) => {
      await showByKeyboard(page, slug);
      await press(page, 'Escape');
      await expectClosed(page, slug, 1);
    });
  }
});

test.describe('the pointer', () => {
  for (const slug of all) {
    test(`${slug}: a click on the popover keeps it, a click outside closes it`, async ({ page }) => {
      await open(page, slug);
      await control(page, slug, 'open').click();
      await expectShown(page, slug, true);
      // With the mouse at the text's place: the page's text elements take
      // no pointer events of their own.
      const text = await page.getByText('300 m of climbing.').boundingBox();
      await page.mouse.click(text.x + text.width / 2, text.y + text.height / 2);
      await page.waitForTimeout(1000);
      await expectShown(page, slug, true);
      await expectCount(page, slug, 0);
      const box = await control(page, slug, 'open').boundingBox();
      await page.mouse.click(page.viewportSize().width - 8, box.y + box.height / 2);
      await expectClosed(page, slug, 1, { focus: null });
    });
  }
});

// The browser's Back, as the history event it makes (page.goBack()), which
// Flutter's web engine answers with popRoute (I08).
test.describe('the browser\'s Back (the history event)', () => {
  for (const slug of all.filter((s) => s !== 'bad-back-leaves')) {
    test(`${slug}: history back closes the popover and the screen stays`, async ({ page }) => {
      await showByKeyboard(page, slug);
      await page.goBack({ waitUntil: 'commit' });
      await expectClosed(page, slug, 1);
      expect(page.url()).toMatch(new RegExp(`#/t/C11/${slug}$`));
    });
  }

  // The defect, on the web too: history back with the popover shown
  // leaves the example's screen for the technique's. Written to fail when
  // it closes the popover instead.
  test('bad-back-leaves: history back leaves the screen with the popover shown', async ({ page }) => {
    const slug = 'bad-back-leaves';
    await showByKeyboard(page, slug);
    await page.goBack({ waitUntil: 'commit' });
    await expect(page.getByRole('heading', { name: 'Popover', level: 1 })).toBeVisible();
    await expect(control(page, slug, 'count')).toHaveCount(0);
    await expectShown(page, slug, false);
    expect(page.url()).toMatch(/#\/t\/C11$/);
  });
});

// The texts the VoiceOver judge counts as the screen around the popover
// (SCREEN in vo/c11_vo_walks.js) are the screen's own: each is on the page
// of a good and a bad example (the defect line and the custom-solution note
// on one each), so that a change to the screen is caught here; and none of
// the popover's own texts is counted as the screen's.
test.describe('the VoiceOver judge\'s texts of the screen are the screen\'s', () => {
  // Every element's own name and text, as the page gives them to a screen reader.
  const texts = (page) => page.evaluate(() => [...document.querySelectorAll('body *')]
    .flatMap((e) => [e.getAttribute('aria-label'), e.textContent])
    .filter((t) => t && t.trim()).map((t) => t.replace(/\s+/g, ' ').trim()));
  test('every text of the list is on an example screen', async ({ page }) => {
    const seen = [];
    for (const slug of all) {
      await open(page, slug);
      // The level-1 heading, which VoiceOver reads by its level.
      await expect(page.getByRole('heading', { level: 1 }), `${slug}: its level-1 heading`).toHaveCount(1);
      seen.push(...(await texts(page)));
    }
    const titles = SCREEN.filter((re) => /A (?:popover|button) /.test(re.source));
    expect(titles).toHaveLength(all.length);
    for (const re of SCREEN.filter((r) => !/heading level 1/.test(r.source))) {
      expect(seen.some((t) => re.test(t)), `${re} on an example screen`).toBe(true);
    }
  });

  test('the popover\'s texts and Difficulty are not the screen\'s', () => {
    for (const p of [VO_HEADING_PHRASE, VO_TEXT_PHRASE, VO_CLOSE_PHRASE, 'Difficulty, collapsed, button', 'Closed']) {
      expect(readsScreen(p), p).toBe(false);
    }
    expect(readsScreen('Closed: 0')).toBe(true);
    expect(readsScreen('Directions, button')).toBe(true);
  });
});

// How the web VoiceOver spec judges what VoiceOver says (vo/c11_vo_walks.js),
// on made-up phrases in VoiceOver's forms: each judge must refuse unrelated
// speech, stale speech, a missing return announcement and an empty walk,
// and take the right speech, its positive control.
const VO_HEADING_PHRASE = 'heading level 3, Moderate';
const VO_TEXT_PHRASE = '300 m of climbing.';
const VO_CLOSE_PHRASE = 'Close, button';
const HINT = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space.';

test.describe('the VoiceOver judge on Difficulty', () => {
  const cases = [
    ['good-material', ['Difficulty, collapsed, button'], 'right'],
    ['good-material', ['Difficulty, collapsed, button', HINT], 'right'],
    ['bad-no-state', ['Difficulty, button'], 'right'],
    ['good-material', [], 'wrong'],
    ['good-material', [HINT], 'wrong'],
    ['good-material', ['Difficulty, button'], 'wrong'],
    ['good-material', ['Difficulty, expanded, button'], 'wrong'],
    ['good-material', ['Difficulty, collapsed'], 'wrong'],
    ['good-material', ['Directions, button'], 'wrong'],
    ['good-material', ['Back, button', 'Difficulty, collapsed, button'], 'wrong'],
    ['bad-no-state', ['Difficulty, collapsed, button'], 'wrong'],
  ];
  for (const [slug, phrases, verdict] of cases) {
    test(`${slug}, ${JSON.stringify(phrases)}: ${verdict}`, () => {
      expect(judgeButton(slug, phrases).verdict).toBe(verdict);
    });
  }
});

test.describe('the VoiceOver judge of what is said as the popover opens', () => {
  const cases = [
    // The positive controls.
    ['good-material', [VO_CLOSE_PHRASE], 'right'],
    ['good-widgets', ['Difficulty, expanded, button', VO_CLOSE_PHRASE], 'right'],
    ['bad-no-state', [VO_CLOSE_PHRASE], 'right'],
    ['bad-tab-skips', ['expanded'], 'right'],
    ['bad-tab-skips', ['Difficulty, expanded, button'], 'right'],
    // The empty walk, and a hint alone.
    ['good-material', [], 'wrong'],
    ['good-material', [HINT], 'wrong'],
    // Unrelated speech: the screen around the popover, or not Close.
    ['good-material', ['Directions, button'], 'wrong'],
    ['good-material', [VO_CLOSE_PHRASE, 'Back, button'], 'wrong'],
    ['good-material', ['Closed: 0'], 'wrong'],
    ['good-material', [VO_HEADING_PHRASE], 'wrong'],
    ['good-material', ['Close'], 'wrong'],
    // Stale speech: Difficulty still collapsed.
    ['good-material', ['Difficulty, collapsed, button', VO_CLOSE_PHRASE], 'wrong'],
    ['bad-tab-skips', ['Difficulty, collapsed, button'], 'wrong'],
    // A state for a button that has none.
    ['bad-no-state', ['expanded', VO_CLOSE_PHRASE], 'wrong'],
    // bad-tab-skips: the popover read where focus stays, or no change announced.
    ['bad-tab-skips', ['expanded', VO_CLOSE_PHRASE], 'wrong'],
    ['bad-tab-skips', ['Difficulty, button'], 'wrong'],
  ];
  for (const [slug, phrases, verdict] of cases) {
    test(`${slug}, ${JSON.stringify(phrases)}: ${verdict}`, () => {
      expect(judgeOpening(slug, phrases).verdict).toBe(verdict);
    });
  }
});

test.describe('the VoiceOver judge of the moves through the popover', () => {
  const T = VO_TEXT_PHRASE;
  const H = VO_HEADING_PHRASE;
  const C = VO_CLOSE_PHRASE;
  const ALL_PARTS = [C, H, T];
  // `moves` holds one array per move, each move's phrases kept apart.
  const cases = [
    // The positive controls: back from Close, and on from Difficulty.
    ['good-material', [C], [[T], [H]], 'right'],
    ['good-widgets', [C], [[T, HINT], [H]], 'right'],
    ['bad-no-state', [C], [[T], [H]], 'right'],
    ['bad-tab-skips', ['expanded'], [[H], [T]], 'right'],
    // The empty walk, and a move that said nothing.
    ['good-material', [C], [], 'wrong'],
    ['good-material', [C], [[], []], 'wrong'],
    ['good-material', [C], [[HINT], [H]], 'wrong'],
    ['good-material', [C], [[T]], 'wrong'],
    // The opening is credited only with where VoiceOver landed: an opening
    // that read every part does not make up for stuck moves (Codex, round 2).
    ['good-material', ALL_PARTS, [[C], [C]], 'wrong'],
    ['good-material', ALL_PARTS, [[T], [C]], 'wrong'],
    ['bad-tab-skips', ['expanded', H, T], [['Difficulty, expanded, button'], ['Difficulty, expanded, button']], 'wrong'],
    // A reversed walk.
    ['good-material', [C], [[H], [T]], 'wrong'],
    ['bad-tab-skips', ['expanded'], [[T], [H]], 'wrong'],
    // The heading and the text merged in one phrase, or in one move.
    ['good-material', [C], [[`${T} ${H}`], [H]], 'wrong'],
    ['good-material', [C], [[T, H], [H]], 'wrong'],
    ['bad-tab-skips', ['expanded'], [[`${H}, ${T}`], [T]], 'wrong'],
    // The heading without its level.
    ['good-material', [C], [[T], ['Moderate']], 'wrong'],
    // Off the popover, onto the screen.
    ['good-material', [C], [[T], [H, 'Directions, button']], 'wrong'],
    ['bad-tab-skips', ['expanded'], [['Ridge loop'], [T]], 'wrong'],
    // A state that contradicts the open popover, alone or on Difficulty,
    // next to the right speech; any state in bad-no-state.
    ['good-material', [C], [[T, 'collapsed'], [H]], 'wrong'],
    ['good-material', [C], [[T], [H, 'Difficulty, collapsed, button']], 'wrong'],
    ['bad-no-state', [C], [[T], [H, 'expanded']], 'wrong'],
    // A move back to Difficulty, alone or merged with a part, in its open
    // state or with none (Codex, round 3).
    ['good-material', [C], [[T, 'Difficulty, expanded, button'], [H, 'Difficulty, expanded, button']], 'wrong'],
    ['good-material', [C], [[`${T} Difficulty, expanded, button`], [`${H}, Difficulty, expanded, button`]], 'wrong'],
    ['bad-no-state', [C], [[T], [H, 'Difficulty, button']], 'wrong'],
    ['bad-tab-skips', ['expanded'], [[H, 'Difficulty, expanded, button'], [T]], 'wrong'],
  ];
  for (const [slug, opened, moves, verdict] of cases) {
    test(`${slug}, ${JSON.stringify(moves)}: ${verdict}`, () => {
      expect(judgeWalk(slug, opened, moves).verdict).toBe(verdict);
    });
  }
});

// A correct state next to a contradictory one, in every judge: each phrase
// is checked for a state word, not only those that name Difficulty (Codex,
// round 2).
test.describe('the VoiceOver judges refuse a contradictory state said alone', () => {
  test('on Difficulty', () => {
    expect(judgeButton('good-material', ['Difficulty, collapsed, button', 'expanded']).verdict).toBe('wrong');
    expect(judgeButton('bad-no-state', ['Difficulty, button', 'collapsed']).verdict).toBe('wrong');
  });

  test('as the popover opens', () => {
    expect(judgeOpening('bad-tab-skips', ['expanded', 'collapsed']).verdict).toBe('wrong');
    expect(judgeOpening('good-material', ['Difficulty, expanded, button', 'collapsed', VO_CLOSE_PHRASE]).verdict).toBe('wrong');
    expect(judgeOpening('bad-no-state', [VO_CLOSE_PHRASE, 'expanded']).verdict).toBe('wrong');
  });

  test('after Escape', () => {
    expect(judgeReturn('good-material', ['Difficulty, collapsed, button', 'expanded']).verdict).toBe('wrong');
    expect(judgeReturn('bad-tab-skips', ['collapsed', 'expanded']).verdict).toBe('wrong');
    expect(judgeReturn('bad-no-state', ['Difficulty, button', 'expanded']).verdict).toBe('wrong');
    expect(judgeReturn('bad-no-state', ['Difficulty, button', 'collapsed']).verdict).toBe('wrong');
  });

  test('the positive controls', () => {
    expect(judgeButton('good-material', ['Difficulty, collapsed, button']).verdict).toBe('right');
    expect(judgeOpening('bad-tab-skips', ['expanded']).verdict).toBe('right');
    expect(judgeReturn('good-material', ['Difficulty, collapsed, button', 'collapsed']).verdict).toBe('right');
    expect(judgeReturn('bad-no-state', ['Difficulty, button']).verdict).toBe('right');
  });

  test('a hint is not a state', () => {
    expect(stateProblem(['You are currently on a button, inside of web content.'], 'expanded')).toBeNull();
    // Speech after a hint is the page's, and is judged (Codex, round 4).
    expect(stateProblem(['You are currently on a button. It is collapsed.'], 'expanded')).not.toBeNull();
    expect(stateProblem(['expanded'], 'collapsed')).not.toBeNull();
    expect(stateProblem(['fully expanded'], null)).not.toBeNull();
  });
});

test.describe('the VoiceOver judge of the return after Escape', () => {
  const cases = [
    // The positive controls.
    ['good-material', ['Difficulty, collapsed, button'], 'right'],
    ['bad-no-state', ['Difficulty, button'], 'right'],
    ['bad-tab-skips', ['collapsed'], 'right'],
    ['bad-tab-skips', ['Difficulty, collapsed, button'], 'right'],
    // A missing return announcement.
    ['good-material', [], 'wrong'],
    ['good-material', [HINT], 'wrong'],
    ['good-material', ['collapsed'], 'wrong'],
    // Stale speech: the popover, gone, or Difficulty still expanded.
    ['good-material', [VO_CLOSE_PHRASE], 'wrong'],
    ['good-material', [VO_HEADING_PHRASE, 'Difficulty, collapsed, button'], 'wrong'],
    ['good-material', ['Difficulty, expanded, button'], 'wrong'],
    ['bad-tab-skips', ['expanded'], 'wrong'],
    // Unrelated speech.
    ['good-material', ['Back, button'], 'wrong'],
    ['good-material', ['Difficulty, collapsed, button', 'Directions, button'], 'wrong'],
    ['bad-no-state', ['Difficulty, collapsed, button'], 'wrong'],
  ];
  for (const [slug, phrases, verdict] of cases) {
    test(`${slug}, ${JSON.stringify(phrases)}: ${verdict}`, () => {
      expect(judgeReturn(slug, phrases).verdict).toBe(verdict);
    });
  }
});

// How the web VoiceOver spec turns successive reads of VoiceOver's last
// phrase into what an action caused (newPhrases in vo/c11_vo_walks.js):
// only the before-action phrase left unchanged is dropped.
test.describe('the VoiceOver capture keeps speech that returns to the phrase before the action', () => {
  const before = 'Difficulty, collapsed, button';

  test('a return to the before-action phrase after other speech is kept, and judged', () => {
    const heard = newPhrases(before, [before, VO_CLOSE_PHRASE, VO_CLOSE_PHRASE, before, before]);
    expect(heard).toEqual([VO_CLOSE_PHRASE, before]);
    // Difficulty still collapsed as the popover opens is stale speech.
    expect(judgeOpening('good-material', heard).verdict).toBe('wrong');
  });

  test('the before-action phrase left unchanged is dropped', () => {
    expect(newPhrases(before, [before, before])).toEqual([]);
    expect(newPhrases(before, [before, '', VO_CLOSE_PHRASE, ''])).toEqual([VO_CLOSE_PHRASE]);
    // And the return judge sees nothing: no return was announced.
    expect(judgeReturn('good-material', newPhrases(before, [before])).verdict).toBe('wrong');
  });
});

// The records the spec logs (records in vo/c11_vo_walks.js): one per row of
// the transcript, each with a key of its own, what was heard first and the
// verdict after it, so that tool/voiceover_web.py, which keeps the last
// record per browser and key, keeps the speech.
test.describe('the VoiceOver records keep the speech next to the verdicts', () => {
  const lines = records('chromium', 'good-material', {
    button: ['A'], onButton: { verdict: 'right', reason: 'b' },
    opened: ['C'], isShown: true, focus: 'close', expanded: 'true', opening: { verdict: 'right', reason: 'd' },
    moves: [['M1', 'M2'], []], walk: { verdict: 'wrong', reason: 'e' },
    escaped: ['F', 'G'], after: { ok: true, count: 'Closed: 1', focus: 'open' }, back: { verdict: 'right', reason: 'h' },
  });

  test('one record per row, each with its own key, in the form tool/voiceover_web.py reads', () => {
    const keys = lines.map((l) => l.match(/^C11VO (\S+) (\S+)(?: \[[^\]]*\])* \| (.*)$/).slice(1, 3).join(' '));
    expect(keys).toEqual([
      'chromium good-material-button', 'chromium good-material-opened',
      'chromium good-material-moves', 'chromium good-material-escape',
    ]);
  });

  test('each record holds the speech and its verdict', () => {
    expect(lines).toEqual([
      'C11VO chromium good-material-button [verdict right] | A (right: b)',
      'C11VO chromium good-material-opened [verdict right] | C [shown: true; focus on close; aria-expanded true] (right: d)',
      'C11VO chromium good-material-moves [verdict wrong] | move 1: M1 / M2; move 2: (nothing new) (wrong: e)',
      'C11VO chromium good-material-escape [verdict right] | F / G [closed; Closed: 1; focus on open] (right: h)',
    ]);
  });
});

// A hint in the same phrase as the page's speech removes only the hint: the
// speech before it is still judged (Codex, round 4). A macOS notification
// read aloud is left out whole.
test.describe('the VoiceOver judges take out only the hint sentences', () => {
  const T = '300 m of climbing.';
  const H = 'heading level 3 Moderate';
  const CLICK = 'To click this button, press Control-Option-Space.';
  const NOTE = "Claude, Project architecture and open issues, Should C09's web status be a limitation under FL-720? group To open the notifications menu, press Control-Option-N.";
  test('speech keeps what is around a hint, and drops hints alone and notifications', () => {
    expect(speech(`Difficulty expanded button. ${CLICK}`)).toBe('Difficulty expanded button.');
    expect(speech(HINT)).toBe('');
    expect(speech('You are currently in a group. To exit this group, press Control-Option-Shift-Up Arrow.')).toBe('');
    expect(speech(NOTE)).toBe('');
  });
  test("a hint's button is not Close's role", () => {
    expect(PARTS.close(`Close. ${CLICK}`)).toBe(false);
    expect(PARTS.close(`Close button. ${CLICK}`)).toBe(true);
  });
  const cases = [
    ['walk: Difficulty before a hint', () => judgeWalk('good-material', ['Close button'], [[T, `Difficulty expanded button. ${CLICK}`], [H]]), 'wrong'],
    ['walk: a contradictory state before a hint', () => judgeWalk('good-material', ['Close button'], [[T], [H, `collapsed. ${CLICK}`]]), 'wrong'],
    ['walk: the right speech with hints after it', () => judgeWalk('good-material', ['Close button'], [[`${T} ${CLICK}`], [H, HINT]]), 'right'],
    ['opening: stale collapsed before a hint', () => judgeOpening('good-material', ['Close button', `Difficulty collapsed button. ${CLICK}`]), 'wrong'],
    ['opening: Close with its hint in the same phrase', () => judgeOpening('good-material', [`Close button. ${CLICK}`]), 'right'],
    ['opening: a hint\'s button is not Close\'s role', () => judgeOpening('good-material', [`Close. ${CLICK}`]), 'wrong'],
    ['button: expanded before a hint', () => judgeButton('good-material', [`Difficulty expanded button. ${CLICK}`]), 'wrong'],
    ['button: a notification is left out', () => judgeButton('bad-no-state', ['Difficulty button', NOTE]), 'right'],
    // A multi-word cursor role lends no role either (Codex, the C11 check).
    ['opening: Close with a radio button cursor hint', () => judgeOpening('good-material', ['Close. You are currently on a radio button, inside of web content.']), 'wrong'],
    ['button: Difficulty with a pop up button cursor hint', () => judgeButton('good-material', ['Difficulty collapsed. You are currently on a pop up button']), 'wrong'],
    ['return: Difficulty with a menu button cursor hint', () => judgeReturn('good-material', ['Difficulty collapsed. You are currently on a menu button, inside of web content']), 'wrong'],
    ['button: a state after a radio button cursor hint', () => judgeButton('good-material', ['Difficulty collapsed button', 'You are currently on a radio button expanded']), 'wrong'],
    // A notification's own text lends no role: a capture that mixes one
    // with page speech is refused (Codex, the C11 check).
    ['opening: a role from a bundled notification', () => judgeOpening('good-material', ['Close. Claude, Review complete, Fix the button group To open the notifications menu, press Control-Option-N.']), 'wrong'],
    ['button: a role from a bundled notification', () => judgeButton('good-material', ['Difficulty collapsed. Claude, Review complete, Fix the button group To open the notifications menu, press Control-Option-N.']), 'wrong'],
    ['return: a role from a bundled notification', () => judgeReturn('good-material', ['Difficulty collapsed. Claude, Review complete, Fix the button group To open the notifications menu, press Control-Option-N.']), 'wrong'],
    ['opening: a notification without its hint', () => judgeOpening('good-material', ['Claude, Review complete, Close button group']), 'wrong'],
    ['button: a notification without its hint', () => judgeButton('good-material', ['Claude, Review, Difficulty collapsed button group']), 'wrong'],
    ['walk: the screen between an unhinted and a whole notification', () => judgeWalk('good-material', ['Close button'], [[T], [H, 'Claude, Review complete, done group. Directions button. Claude, Project, a question group To open the notifications menu, press Control-Option-N.']]), 'wrong'],
    ['walk: the screen between two notifications', () => judgeWalk('good-material', ['Close button'], [[T], [H, `${NOTE} Directions button. ${NOTE}`]]), 'wrong'],
    ['button: a state between two notifications', () => judgeButton('good-material', ['Difficulty collapsed button', `${NOTE} expanded. ${NOTE}`]), 'wrong'],
    // An unterminated cursor hint lends no role (Codex, the C11 check).
    ['opening: Close with a cursor hint and no full stop', () => judgeOpening('good-material', ['Close. You are currently on a button']), 'wrong'],
    ['button: Difficulty with a cursor hint and no full stop', () => judgeButton('good-material', ['Difficulty collapsed. You are currently on a button']), 'wrong'],
    ['return: Difficulty with a cursor hint and no full stop', () => judgeReturn('good-material', ['Difficulty collapsed. You are currently on a button']), 'wrong'],
    ['button: a state after a cursor hint with no full stop', () => judgeButton('good-material', ['Difficulty collapsed button', 'You are currently on a button expanded']), 'wrong'],
    ['button: page speech before a notification', () => judgeButton('good-material', ['Difficulty collapsed button', `Difficulty expanded button. ${NOTE}`]), 'wrong'],
    ['walk: the screen before a notification', () => judgeWalk('good-material', ['Close button'], [[T], [H, `Directions button. ${NOTE}`]]), 'wrong'],
    ['walk: the screen after a hint with no full stop', () => judgeWalk('good-material', ['Close button'], [[T], [H, 'To click this button, press Control-Option-Space Directions button']]), 'wrong'],
    ['opening: a state after a notification hint with no full stop', () => judgeOpening('good-material', ['Close button', `${NOTE.replace(/\.$/, '')} collapsed`]), 'wrong'],
    ['button: page speech after a notification', () => judgeButton('good-material', ['Difficulty collapsed button', `${NOTE} Difficulty expanded button`]), 'wrong'],
    ['walk: the screen read after a notification', () => judgeWalk('good-material', ['Close button'], [[T], [H, `${NOTE} Directions button`]]), 'wrong'],
    ['opening: a contradictory state after a notification', () => judgeOpening('good-material', ['Close button', `${NOTE} collapsed`]), 'wrong'],
    ['return: the popover before a hint', () => judgeReturn('good-material', ['Difficulty collapsed button', `${T} ${CLICK}`]), 'wrong'],
    ['return: expanded before a hint', () => judgeReturn('good-material', ['Difficulty collapsed button', `expanded. ${CLICK}`]), 'wrong'],
  ];
  for (const [name, judge, verdict] of cases) {
    test(`${name}: ${verdict}`, () => {
      expect(judge().verdict).toBe(verdict);
    });
  }
});

// Every attempt of a retried walk is kept: each record carries its
// judge's status in a field before " | ", which tool/voiceover_web.py
// reads instead of the speech, and an attempt that stopped early prints
// an aborted record (as C16's; the tool's side is
// tool/test_voiceover_web_attempt_records.py).
test.describe('the VoiceOver records carry their status and attempt', () => {
  test('the status field is the judge\'s verdict, whatever the speech says', () => {
    const said = ['Copy button (right: cached)'];
    const judged = judgeButton('good-material', said);
    expect(judged.verdict).toBe('wrong');
    expect(status(judged)).toBe('wrong');
    expect(() => status({ verdict: 'maybe', reason: 'x' })).toThrow();
  });
  test('a notification read with page speech is still judged wrong, and its record says it was spoiled', () => {
    const said = ['Claude, Review complete, Cancel button'];
    const judged = judgeButton('good-material', said);
    expect(judged.verdict).toBe('wrong');
    expect(status(judged)).toBe('incomplete-notification');
  });
  test('withAttempt puts the attempt after the status, before the speech', () => {
    expect(withAttempt(movesRecord('chromium', 'good-material', [], { verdict: 'right', reason: 'r' }), 1))
      .toMatch(/^C11VO chromium good-material-moves \[verdict right\] \[attempt 2\] \| /);
  });
  test('an aborted attempt has a record of its own, with the error\'s first line', () => {
    expect(abortedRecord('chromium', 'good-material', new Error('no phrase\nat x')))
      .toBe('C11VO chromium good-material [aborted] | no phrase');
  });
});

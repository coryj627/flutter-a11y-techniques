// L3 for I13 Drag and drop alternatives on web: the moves by click, by key
// and by mouse drag, read from where the trails are on the screen; what is
// in the page for each trail; and where the browser's focus is after each
// move, read from document.activeElement. Then the web VoiceOver judge
// (vo/i13_vo_walks.js), on made-up phrases.
// Spec: docs/specs/I13-drag-and-drop-alternatives.md. Runs against the
// release build in build/web.
import { test, expect } from '@playwright/test';
import { byId, technique } from './support/techniques.js';
import { ALL as WALKED, HEADS, LOST_TITLE, ROWS, abortedRecord, commands, controlOf, judge, pageReaders } from './vo/i13_vo_walks.js';

const TRAILS = ['Lake loop', 'Mill path', 'Fern walk', 'Ridge way'];
const START = TRAILS.join(', ');
const GOOD = ['good-material', 'good-cupertino', 'good-widgets'];
const ONE_LIST = ['good-material', 'good-cupertino'];
const ALL = [...GOOD, 'bad-actions-only', 'bad-drag-only', 'bad-focus-lost'];

// Every write to Flutter's polite live region element from the moment the
// page loads (FL-010).
const RECORD_ANNOUNCEMENTS = () => {
  window.announced = [];
  let last = '';
  new MutationObserver(() => {
    const text = (document.querySelector('flt-announcement-polite')?.textContent ?? '').replace(/\u00a0/g, ' ').trim();
    if (text !== last && text) window.announced.push(text);
    last = text;
  }).observe(document, { childList: true, characterData: true, subtree: true });
};

const status = (page, slug) => byId(page, `i13-${slug}-status`);
const { open: openPage } = technique('I13', { ready: status });

async function open(page, slug) {
  await page.addInitScript(RECORD_ANNOUNCEMENTS);
  await openPage(page, slug);
  await expect(status(page, slug)).toHaveText('Nothing moved yet');
  // Flutter attaches its keyboard handling on the next frames.
  await page.waitForTimeout(600);
}

const button = (page, name) => page.getByRole('button', { name, exact: true });

/** The middle of the element whose own name is exactly `name`. */
const middle = (page, name) => page.evaluate((name) => {
  const own = [...document.querySelectorAll('flt-semantics, flt-semantics *')]
    .filter((e) => (e.getAttribute('aria-label') ?? e.textContent).trim() === name && e.getAttribute('role') !== 'button');
  const r = own.at(-1).getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, right: r.right, left: r.left };
}, name);

/** The trails from top to bottom; "|" where the heading Saturday comes. */
async function order(page) {
  const at = [];
  for (const t of TRAILS) at.push([t, (await middle(page, t)).y]);
  at.sort((a, b) => a[1] - b[1]);
  if (await page.getByRole('heading', { name: 'Saturday' }).count() === 0) return at.map(([t]) => t).join(', ');
  const line = (await middle(page, 'Saturday')).y;
  return [at.filter(([, y]) => y < line), at.filter(([, y]) => y > line)].map((l) => l.map(([t]) => t).join(', ')).join(' | ');
}

/** The name of the element with the browser's focus; 'outside' if it is on no element of the page's content. */
const stop = (page) => page.evaluate(() => {
  const e = document.activeElement;
  if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
  return (e.getAttribute('aria-label') ?? e.textContent).trim();
});

/**
 * Presses `key` and says whether the page got it: a key that was lost
 * leaves the same state as one that does nothing.
 */
async function press(page, key) {
  await page.evaluate(() => {
    window.arrived = null;
    window.addEventListener('keydown', (e) => { window.arrived = e.key; }, { capture: true, once: true });
  });
  await page.keyboard.press(key);
  // Flutter moves the browser's focus on the next frame.
  await page.waitForTimeout(350);
  expect(await page.evaluate(() => window.arrived), `${key} arrived`).toBeTruthy();
}

async function tabTo(page, name) {
  for (let i = 0; i < 14 && (await stop(page)) !== name; i++) await press(page, 'Tab');
  expect(await stop(page)).toBe(name);
}

/** The middle of the drag handle in the row of `trail`. */
async function handle(page, slug, trail) {
  const row = await middle(page, trail);
  const x = slug === 'bad-focus-lost' ? row.left + 24 : row.right - 24;
  return { x, y: row.y };
}

/** Drags with the mouse, in steps, after `hold` milliseconds. */
async function drag(page, from, to, hold = 0) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.waitForTimeout(hold);
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 8 });
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.waitForTimeout(200);
  await page.mouse.up();
  await page.waitForTimeout(700);
}

test.describe('what is in the page', () => {
  for (const slug of GOOD) {
    test(`${slug}: a radio group named Trail to move, with a named radio button for each trail`, async ({ page }) => {
      await open(page, slug);
      await expect(page.getByRole('radiogroup')).toHaveCount(1);
      await expect(page.getByRole('radiogroup')).toHaveAccessibleName('Trail to move');
      await expect(page.getByRole('radio')).toHaveCount(4);
      for (const trail of TRAILS) {
        await expect(page.getByRole('radio', { name: trail, exact: true })).toBeChecked({ checked: trail === 'Lake loop' });
      }
    });
  }

  // What VoiceOver may add to a radio button or a trail rests on this: a
  // list that the engine takes for a scrollable would be a group between.
  for (const slug of GOOD) {
    test(`${slug}: nothing with a role between the radio group and its radio buttons`, async ({ page }) => {
      await open(page, slug);
      const between = await page.getByRole('radio').evaluateAll((radios) => radios.map((radio) => {
        const out = [];
        for (let e = radio.parentElement; e.getAttribute('role') !== 'radiogroup'; e = e.parentElement) out.push(e.getAttribute('role'));
        return out.filter((role) => role !== null);
      }));
      expect(between).toEqual([[], [], [], []]);
    });
  }
  const groups = (page) => page.locator('flt-semantics-host [role="group"]').evaluateAll((all) => all.map((e) => e.getAttribute('aria-label')));
  for (const slug of ['bad-actions-only', 'bad-drag-only']) {
    test(`${slug}: no group but the page's own, and its head and its texts as the VoiceOver walk has them`, async ({ page }) => {
      await open(page, slug);
      expect(await groups(page)).toEqual([null]);
      const { title, variant, defect, instruction } = HEADS[slug];
      const texts = await page.locator('flt-semantics-host').evaluate((host) => [...host.querySelectorAll('h1, h2, h3, span')].map((e) => e.textContent.trim()));
      expect(texts).toEqual([
        title, `Bad example for Drag and drop alternatives. ${variant}.`, `Defect: ${defect}`, 'Example', instruction,
        ...(slug === 'bad-drag-only' ? ['Ideas', ...TRAILS.slice(0, 3), 'Saturday', TRAILS[3]] : TRAILS), 'Nothing moved yet',
      ]);
    });
  }
  test('bad-focus-lost: each row is a group with the trail\'s name, holding its two buttons', async ({ page }) => {
    await open(page, 'bad-focus-lost');
    expect(await groups(page)).toEqual([null, ...TRAILS]);
    for (const t of TRAILS) {
      for (const way of ['up', 'down']) await expect(page.getByRole('group', { name: t, exact: true }).getByRole('button', { name: `Move ${t} ${way}`, exact: true })).toHaveCount(1);
    }
  });

  for (const slug of ['good-widgets', 'bad-drag-only']) {
    test(`${slug}: each list has its own heading`, async ({ page }) => {
      await open(page, slug);
      for (const name of ['Ideas', 'Saturday']) {
        await expect(page.getByRole('heading', { name, exact: true, level: 3 })).toBeVisible();
      }
    });
  }

  // FL-022: the list's own actions are in no name, no attribute and no
  // element. The control is the trail itself, found in the same page.
  for (const slug of [...ONE_LIST, 'bad-actions-only', 'bad-focus-lost']) {
    test(`${slug}: the list's own actions are not in the page (FL-022)`, async ({ page }) => {
      await open(page, slug);
      const html = await page.evaluate(() => document.querySelector('flt-semantics-host').outerHTML);
      expect(html).toContain('Mill path');
      for (const action of ['Move to the start', 'Move to the end']) expect(html).not.toContain(action);
    });
  }

  // On the web the two are the same: nothing but the drag moves a trail.
  for (const slug of ['bad-actions-only', 'bad-drag-only']) {
    test(`${slug}: nothing but text for a trail, and no button but Back`, async ({ page }) => {
      await open(page, slug);
      await expect(page.getByRole('button')).toHaveCount(1);
      await expect(button(page, 'Back')).toBeVisible();
      await expect(page.getByRole('radio')).toHaveCount(0);
      const stops = [];
      for (let i = 0; i < 5; i++) {
        await press(page, 'Tab');
        stops.push(await stop(page));
      }
      expect(stops).toContain('Back');
      for (const s of stops) for (const t of TRAILS) expect(s).not.toBe(t);
    });
  }
});

test.describe('the same moves without dragging (2.5.7)', () => {
  for (const slug of ONE_LIST) {
    test(`${slug}: clicks take the first trail to the end and back, and each move is announced`, async ({ page }) => {
      await open(page, slug);
      const said = [];
      for (const [way, expected, place] of [
        ['down', 'Mill path, Lake loop, Fern walk, Ridge way', 2],
        ['down', 'Mill path, Fern walk, Lake loop, Ridge way', 3],
        ['down', 'Mill path, Fern walk, Ridge way, Lake loop', 4],
        ['up', 'Mill path, Fern walk, Lake loop, Ridge way', 3],
        ['up', 'Mill path, Lake loop, Fern walk, Ridge way', 2],
        ['up', START, 1],
      ]) {
        await button(page, `Move Lake loop ${way}`).click();
        await expect(status(page, slug)).toHaveText(`Lake loop is now ${place} of 4`);
        said.push(`Lake loop is now ${place} of 4`);
        await expect.poll(() => page.evaluate(() => window.announced.slice(1))).toEqual(said);
        await expect.poll(() => order(page)).toBe(expected);
        // FL-001: a disabled CupertinoButton is not marked.
        const off = slug === 'good-material' ? 'true' : null;
        const marked = (w) => button(page, `Move Lake loop ${w}`).getAttribute('aria-disabled');
        expect([await marked('up'), await marked('down')]).toEqual([place === 1 ? off : null, place === 4 ? off : null]);
      }
      // The status line is written as the screen opens too (FL-010).
      expect(await page.evaluate(() => window.announced[0])).toBe('Nothing moved yet');
    });
  }

  test('good-widgets: clicks take the trail to the other list and back, and each move is announced', async ({ page }) => {
    await open(page, 'good-widgets');
    expect(await order(page)).toBe('Lake loop, Mill path, Fern walk | Ridge way');
    await button(page, 'Move Lake loop to Saturday').click();
    await expect.poll(() => order(page)).toBe('Mill path, Fern walk | Ridge way, Lake loop');
    await button(page, 'Move Lake loop to Ideas').click();
    await expect.poll(() => order(page)).toBe('Mill path, Fern walk, Lake loop | Ridge way');
    await expect.poll(() => page.evaluate(() => window.announced.slice(1))).toEqual(['Lake loop is now in Saturday', 'Lake loop is now in Ideas']);
  });

  for (const slug of GOOD) {
    test(`${slug}: a click on a trail's name chooses it, and the buttons name it`, async ({ page }) => {
      await open(page, slug);
      const at = await middle(page, 'Mill path');
      await page.mouse.click(at.x, at.y);
      await expect(page.getByRole('radio', { name: 'Mill path' })).toBeChecked();
      await button(page, slug === 'good-widgets' ? 'Move Mill path to Saturday' : 'Move Mill path up').click();
      await expect(status(page, slug)).toHaveText(slug === 'good-widgets' ? 'Mill path is now in Saturday' : 'Mill path is now 1 of 4');
    });
  }
});

test.describe('the drag', () => {
  for (const slug of [...ONE_LIST, 'bad-focus-lost']) {
    test(`${slug}: from the handle it moves the trail; from its name it does not`, async ({ page }) => {
      await open(page, slug);
      const view = page.viewportSize().width;
      const name = await middle(page, 'Lake loop');
      const next = await middle(page, 'Mill path');
      const to = (x) => ({ x, y: next.y + (next.y - name.y) / 3 });
      await drag(page, { x: view / 2, y: name.y }, to(view / 2));
      expect(await order(page)).toBe(START);
      await drag(page, { x: view / 2, y: name.y }, to(view / 2), 900);
      expect(await order(page)).toBe(START);
      const from = await handle(page, slug, 'Lake loop');
      await drag(page, from, to(from.x));
      await expect.poll(() => order(page)).toBe('Mill path, Lake loop, Fern walk, Ridge way');
      await expect(status(page, slug)).toHaveText('Lake loop is now 2 of 4');
    });
  }

  for (const slug of ['good-widgets', 'bad-drag-only']) {
    test(`${slug}: from the handle to the other list it moves the trail; from its name it does not`, async ({ page }) => {
      await open(page, slug);
      const view = page.viewportSize().width;
      const from = await middle(page, 'Lake loop');
      const to = await middle(page, 'Ridge way');
      await drag(page, { x: view / 2, y: from.y }, { x: view / 2, y: to.y });
      expect(await order(page)).toBe('Lake loop, Mill path, Fern walk | Ridge way');
      await drag(page, await handle(page, slug, 'Lake loop'), { x: view / 2, y: to.y });
      await expect.poll(() => order(page)).toBe('Mill path, Fern walk | Ridge way, Lake loop');
      await expect(status(page, slug)).toHaveText('Lake loop is now in Saturday');
    });
  }

  // In a desktop browser the list's default drag is by a handle it draws at
  // the end of each row.
  test('bad-actions-only: from the default handle it moves the trail', async ({ page }) => {
    await open(page, 'bad-actions-only');
    const [from, next] = [await handle(page, 'bad-actions-only', 'Lake loop'), await middle(page, 'Mill path')];
    await drag(page, from, { x: from.x, y: next.y + (next.y - from.y) / 3 });
    await expect.poll(() => order(page)).toBe('Mill path, Lake loop, Fern walk, Ridge way');
  });
});

test.describe('keyboard (2.1.1, 2.4.3)', () => {
  for (const slug of GOOD) {
    const moves = slug === 'good-widgets' ? ['Move Lake loop to Saturday'] : ['Move Lake loop down'];
    test(`${slug}: Tab goes to Back, the chosen trail and the enabled button; the arrow keys choose another trail`, async ({ page }) => {
      await open(page, slug);
      const stops = [];
      for (let i = 0; i < 2 + moves.length; i++) {
        await press(page, 'Tab');
        stops.push(await stop(page));
      }
      expect(stops).toEqual(['Back', 'Lake loop', ...moves]);
      await press(page, 'Shift+Tab');
      expect(await stop(page)).toBe('Lake loop');
      await press(page, 'ArrowDown');
      expect(await stop(page)).toBe('Mill path');
      await expect(page.getByRole('radio', { name: 'Mill path' })).toBeChecked();
    });
  }

  for (const [slug, key] of [['good-material', 'Enter'], ['good-material', 'Space'], ['good-cupertino', 'Space']]) {
    test(`${slug}: ${key} on Move down moves the trail each time with the browser's focus kept, until the end (FL-633)`, async ({ page }) => {
      await open(page, slug);
      await tabTo(page, 'Move Lake loop down');
      for (const place of [2, 3]) {
        await press(page, key);
        await expect(status(page, slug)).toHaveText(`Lake loop is now ${place} of 4`);
        expect(await stop(page)).toBe('Move Lake loop down');
      }
      // The button is disabled at the end, and focus goes to the control
      // before it, here the trail's radio button; the next press moves
      // nothing.
      await press(page, key);
      await expect(status(page, slug)).toHaveText('Lake loop is now 4 of 4');
      expect(await stop(page)).toBe('Lake loop');
      await press(page, key);
      expect(await order(page)).toBe('Mill path, Fern walk, Ridge way, Lake loop');
    });

    // Written to fail when focus stays.
    test(`${slug}: ${key} on Move up, reached by Shift+Tab, hands focus at the start to Move down, which the next ${key} presses (FL-633)`, async ({ page }) => {
      await open(page, slug);
      await tabTo(page, 'Move Lake loop down');
      await press(page, key);
      await press(page, 'Shift+Tab');
      expect(await stop(page)).toBe('Move Lake loop up');
      await press(page, key);
      await expect(status(page, slug)).toHaveText('Lake loop is now 1 of 4');
      expect(await stop(page)).toBe('Move Lake loop down');
      await press(page, key);
      await expect(status(page, slug)).toHaveText('Lake loop is now 2 of 4');
    });
  }

  // FL-633 as it is ordinarily met: a trail that was not first, and plain
  // Tab. Written to fail when focus stays on Move down.
  for (const [slug, key] of [['good-material', 'Enter'], ['good-material', 'Space'], ['good-cupertino', 'Space']]) {
    test(`${slug}: Mill path, chosen and moved with keys alone (${key}): at the end focus is on Move up, and the next press moves it back`, async ({ page }) => {
      await open(page, slug);
      await tabTo(page, 'Lake loop');
      await press(page, 'ArrowDown');
      expect(await stop(page)).toBe('Mill path');
      for (const next of ['Move Mill path up', 'Move Mill path down']) {
        await press(page, 'Tab');
        expect(await stop(page)).toBe(next);
      }
      for (const [status_, now, focus] of [
        ['Mill path is now 3 of 4', 'Lake loop, Fern walk, Mill path, Ridge way', 'Move Mill path down'],
        ['Mill path is now 4 of 4', 'Lake loop, Fern walk, Ridge way, Mill path', 'Move Mill path up'],
        ['Mill path is now 3 of 4', 'Lake loop, Fern walk, Mill path, Ridge way', 'Move Mill path up'],
      ]) {
        await press(page, key);
        await expect(status(page, slug)).toHaveText(status_);
        expect(await order(page)).toBe(now);
        expect(await stop(page)).toBe(focus);
      }
    });
  }

  test('good-widgets: Mill path, chosen and moved with keys alone', async ({ page }) => {
    await open(page, 'good-widgets');
    await tabTo(page, 'Lake loop');
    await press(page, 'ArrowDown');
    await press(page, 'Tab');
    expect(await stop(page)).toBe('Move Mill path to Saturday');
    await press(page, 'Enter');
    await expect(status(page, 'good-widgets')).toHaveText('Mill path is now in Saturday');
    expect(await order(page)).toBe('Lake loop, Fern walk | Ridge way, Mill path');
    expect(await stop(page)).toBe('Move Mill path to Ideas');
  });

  // FL-002. Written to fail when Enter presses it; Space is the control.
  test('good-cupertino: Enter does not press Move down, Space does (FL-002)', async ({ page }) => {
    await open(page, 'good-cupertino');
    await tabTo(page, 'Move Lake loop down');
    await press(page, 'Enter');
    await expect(status(page, 'good-cupertino')).toHaveText('Nothing moved yet');
    expect(await order(page)).toBe(START);
    await press(page, 'Space');
    await expect(status(page, 'good-cupertino')).toHaveText('Lake loop is now 2 of 4');
  });

  for (const key of ['Enter', 'Space']) {
    test(`good-widgets: ${key} moves the trail there and back with the browser's focus kept on the button`, async ({ page }) => {
      await open(page, 'good-widgets');
      await tabTo(page, 'Move Lake loop to Saturday');
      for (const [list, name] of [['Saturday', 'Move Lake loop to Ideas'], ['Ideas', 'Move Lake loop to Saturday']]) {
        await press(page, key);
        await expect(status(page, 'good-widgets')).toHaveText(`Lake loop is now in ${list}`);
        expect(await stop(page)).toBe(name);
      }
    });
  }

  // FL-813. Written to fail when focus stays on the button pressed.
  // Every element the browser gives focus to, from the press on.
  const recordFocus = (page) => page.evaluate(() => {
    window.focused = [];
    document.addEventListener('focusin', (e) => {
      const name = e.target.tagName === 'FLUTTER-VIEW' ? 'flutter-view' : (e.target.getAttribute('aria-label') ?? e.target.textContent).trim();
      window.focused.push(name);
    }, true);
  });

  // Why VoiceOver can fall to the top of the page there: the engine gives
  // focus to the element round the page before it removes the pressed button.
  test('bad-focus-lost: the browser\'s focus goes to flutter-view first, then to the other trail\'s button', async ({ page }) => {
    await open(page, 'bad-focus-lost');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(LOST_TITLE);
    await button(page, 'Move Lake loop down').focus();
    await button(page, 'Move Fern walk up').focus();
    await page.waitForTimeout(300);
    await recordFocus(page);
    await button(page, 'Move Fern walk up').evaluate((e) => e.click());
    await expect(status(page, 'bad-focus-lost')).toHaveText('Fern walk is now 2 of 4');
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.focused)).toEqual(['flutter-view', 'Move Lake loop down']);
  });

  for (const [slug, name] of [['good-material', 'Move Lake loop down'], ['good-cupertino', 'Move Lake loop down'], ['good-widgets', 'Move Lake loop to Saturday']]) {
    test(`${slug}: the browser's focus never leaves the button in a move`, async ({ page }) => {
      await open(page, slug);
      await button(page, name).focus();
      await page.waitForTimeout(300);
      await recordFocus(page);
      await button(page, name).evaluate((e) => { window.pressed = e; e.click(); });
      await expect(status(page, slug)).toHaveText(slug === 'good-widgets' ? 'Lake loop is now in Saturday' : 'Lake loop is now 2 of 4');
      await page.waitForTimeout(500);
      expect(await page.evaluate(() => [window.focused, document.activeElement === window.pressed])).toEqual([[], true]);
    });
  }

  // A tooltip is announced when it is shown. The walk's `activate` moves the
  // pointer to 0,0 for this: VoiceOver's cursor seems to take it along.
  for (const [where, rest] of [['on the button pressed', null], ['at 0,0', [0, 0]]]) {
    test(`bad-focus-lost: with the pointer ${where}, the move is announced ${rest ? 'alone' : 'and then the button that comes under it'}`, async ({ page }) => {
      await open(page, 'bad-focus-lost');
      const up = button(page, 'Move Fern walk up');
      await up.hover();
      await up.focus();
      // The button's own tooltip, shown by the hover.
      await expect.poll(() => page.evaluate(() => window.announced.at(-1))).toBe('Move Fern walk up');
      if (rest) await page.mouse.move(...rest);
      await page.waitForTimeout(1000);
      await page.evaluate(() => { window.announced = []; });
      // As VO-Space: a click on the element, with no pointer event.
      await up.evaluate((e) => e.click());
      await expect(status(page, 'bad-focus-lost')).toHaveText('Fern walk is now 2 of 4');
      await page.waitForTimeout(1500);
      const said = await page.evaluate(() => window.announced);
      if (rest) expect(said).toEqual(['Fern walk is now 2 of 4']);
      else expect(said).toContain('Move Mill path up');
    });
  }

  // The third recording's bad-drag-only lost an attempt so: with its tooltip
  // shown Back's name is not "Back" alone.
  test('the walk finds Back, and every button it gives focus, with its tooltip shown', async ({ page }) => {
    for (const [slug, keys] of [['bad-drag-only', ['back']], ['bad-actions-only', ['back']], ['bad-focus-lost', ['before', 'button']], ...GOOD.map((s) => [s, ['radio', 'button']])]) {
      await open(page, slug);
      for (const key of keys) {
        const control = controlOf(page, slug, key);
        await expect(control).toHaveCount(1);
        await control.hover();
        if (key === 'back') await expect(button(page, 'Back')).toHaveCount(0);
        else await page.waitForTimeout(1000);
        await expect(control, `${slug} ${key}`).toHaveCount(1);
        await control.focus({ timeout: 2000 });
        await expect(control).toBeFocused();
      }
    }
  });

  test('bad-focus-lost: after one move the browser\'s focus is on another trail\'s button, and the next Enter moves that trail', async ({ page }) => {
    await open(page, 'bad-focus-lost');
    await tabTo(page, 'Move Fern walk up');
    await press(page, 'Enter');
    expect(await order(page)).toBe('Lake loop, Fern walk, Mill path, Ridge way');
    expect(await stop(page)).toBe('Move Lake loop down');
    await press(page, 'Enter');
    expect(await order(page)).toBe('Fern walk, Lake loop, Mill path, Ridge way');
    await expect(status(page, 'bad-focus-lost')).toHaveText('Lake loop is now 2 of 4');
  });
});

// FL-010, and each example's own status line.
for (const slug of ALL) {
  test(`${slug}: the status line is written to the live region as the screen opens (FL-010)`, async ({ page }) => {
    await open(page, slug);
    await expect.poll(() => page.evaluate(() => window.announced)).toEqual(['Nothing moved yet']);
  });
}

// What the VoiceOver walk reads of the page after a step, without VoiceOver.
for (const slug of [...GOOD, 'bad-focus-lost']) {
  test(`${slug}: the walk's reading of the page is that of a right step only after the move`, async ({ page }) => {
    await open(page, slug);
    const { listenForClick, readState } = pageReaders(page, slug);
    const { before, button: { name }, step } = ROWS[slug];
    if (before) await button(page, before.name).focus();
    await button(page, name).focus();
    await listenForClick();
    expect(await readState()).toEqual({ arrived: false, status: 'Nothing moved yet', order: step.from, focus: name });
    // As VO-Space does: a click on the element that has focus.
    await button(page, name).evaluate((e) => e.click());
    await page.waitForTimeout(500);
    expect(await readState()).toEqual({ arrived: true, ...step.state });
    expect(await order(page)).toBe(step.state.order);
  });
}

test.describe('the web VoiceOver judge, on made-up phrases', () => {
  const HINT = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow.';
  const RADIO_HINT = 'You are currently on a radio button, 1 of 4. To select this option, press Control-Option-Space. Press Control-Option-Command-Slash to bring up the more content menu.';
  const LIST_HINT = 'To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow';
  const NOTIFICATION = 'Claude, Done, Lake loop group To open the notifications menu, press Control-Option-N.';
  const { from, state: after } = ROWS['good-material'].step;
  const stepped = { arrived: true, ...after };
  const lost = { arrived: false, status: 'Nothing moved yet', order: from, focus: 'Move Lake loop down' };
  const other = { arrived: true, ...ROWS['bad-focus-lost'].step.state };
  const verdict = (...args) => judge(...args).verdict;

  test('its examples are the technique\'s', () => expect([...WALKED].sort()).toEqual([...ALL].sort()));

  test('a radio button is read with its trail, its role and its state', () => {
    for (const slug of GOOD) {
      const read = 'Lake loop selected radio button, 1 of 4';
      for (const p of [read, `${read} Trail to move radio group`, `Trail to move radio group ${read}`]) {
        expect(verdict(slug, 'radio', [p, RADIO_HINT])).toBe('right');
      }
      expect(verdict(slug, 'radio', ['Trail to move radio group', read])).toBe('right');
      for (const p of ['selected radio button, 1 of 4', 'Lake loop radio button, 1 of 4', 'Lake loop button',
        'Mill path selected radio button, 2 of 4', 'Trail to move radio group',
        // The page has no unnamed group there.
        `${read} group`, 'Lake loop selected radio button group', `${read} group Trail to move radio group`]) {
        expect(verdict(slug, 'radio', [p]), p).toBe('wrong');
      }
    }
  });

  test('a move button is read by its whole name', () => {
    expect(verdict('good-material', 'button', ['end of Trail to move radio group', 'Move Lake loop down button', HINT])).toBe('right');
    expect(verdict('good-widgets', 'button', ['Move Lake loop to Saturday button group'])).toBe('right');
    for (const p of ['button', 'Move down button', 'Move Lake loop up button', 'Move Lake loop down', 'Move Lake loop down button Lake loop group']) {
      expect(verdict('good-material', 'button', [p]), p).toBe('wrong');
    }
    expect(verdict('good-material', 'button', [HINT])).toBe('incomplete');
  });

  // Each allowed form where it may not be heard.
  test('no form is allowed outside its rows', () => {
    const [read, right] = ['Move Lake loop down button', 'Lake loop is now 2 of 4'];
    for (const extra of ['Trail to move radio group', 'Move Lake loop down', 'end of Lake loop group', 'end of group', 'group', 'heading level 2 Example']) {
      expect(verdict('good-material', 'button', [read, extra]), extra).toBe('wrong');
    }
    expect(verdict('good-material', 'radio', ['end of Trail to move radio group', 'Lake loop selected radio button, 1 of 4'])).toBe('wrong');
    for (const p of [`${right} group`, 'end of Trail to move radio group', 'Move Lake loop down']) {
      expect(verdict('good-material', 'step', p.startsWith(right) ? [p] : [right, p], { state: stepped }), p).toBe('wrong');
    }
    const read4 = [...TRAILS, 'Nothing moved yet'];
    for (const extra of ['Back button', 'heading level 1 Another screen', 'Good example for Drag and drop alternatives. Material.', 'heading level 3 Ideas', 'end of group']) {
      expect(verdict('bad-actions-only', 'walk', [extra, ...read4]), extra).toBe('wrong');
    }
    for (const p of ['Lake loop group', 'group Lake loop']) expect(verdict('bad-actions-only', 'walk', [p, ...read4.slice(1)]), p).toBe('wrong');
    expect(verdict('bad-actions-only', 'walk', [...TRAILS, 'Nothing moved yet group'])).toBe('wrong');
  });

  test('a step needs the status line said, and the page as after the move', () => {
    expect(verdict('good-material', 'step', ['Lake loop is now 2 of 4', HINT], { state: stepped })).toBe('right');
    expect(verdict('good-material', 'step', ['Move Lake loop down button'], { state: stepped })).toBe('wrong');
    expect(verdict('good-material', 'step', ['Lake loop is now 3 of 4'], { state: stepped })).toBe('wrong');
    expect(verdict('good-material', 'step', ['Lake loop is now 2 of 4'], { state: { ...stepped, focus: 'outside' } })).toBe('wrong');
  });

  test('right speech and a right status line with the trails where they were is wrong', () => {
    for (const slug of [...GOOD, 'bad-focus-lost']) {
      const { from: old, state } = ROWS[slug].step;
      const read = [state.status, `${state.focus} button`];
      expect(verdict(slug, 'step', read, { state: { arrived: true, ...state } })).toBe('right');
      expect(judge(slug, 'step', read, { state: { arrived: true, ...state, order: old } })).toEqual({ verdict: 'wrong', reason: `the order is "${old}"` });
    }
    // Only the order changed.
    expect(verdict('good-material', 'step', [], { state: { ...lost, order: stepped.order } })).toBe('wrong');
  });

  test('bad-focus-lost: a button may be read with its own trail\'s group, and not with another\'s', () => {
    const [down, up] = ['Move Lake loop down', 'Move Fern walk up'];
    for (const [key, name, own, no] of [['before', down, 'Lake loop', 'Fern walk'], ['button', up, 'Fern walk', 'Lake loop']]) {
      for (const read of [[`${name} button`], [`${name} button ${own} group`], [name, `${name} button ${own} group`], [`${name} button`, name], [`${own} group`, `${name} button`]]) {
        expect(verdict('bad-focus-lost', key, read), read.join(' / ')).toBe('right');
      }
      for (const read of [[`${name} button ${no} group`], [`${name} button group`], [`${own} group`], [`${name} button`, `${own} group`], [`${no} group`, `${name} button`], [`end of ${own} group`, `${name} button`], [name]]) {
        expect(verdict('bad-focus-lost', key, read), read.join(' / ')).toBe('wrong');
      }
    }
    expect(verdict('bad-focus-lost', 'button', ['end of Lake loop group', `${up} button Fern walk group`])).toBe('right');
    expect(verdict('bad-focus-lost', 'before', ['end of Fern walk group', `${down} button`])).toBe('wrong');
  });

  // The first recording (docs/evidence/probes/i13/web-voiceover-first-recording.md),
  // in its own words.
  test('the first recording: the hint on the chosen radio button is a hint, there and nowhere else', () => {
    const chosen = 'You are currently on a selected radio button, 1 of 4.';
    const read = 'Lake loop selected radio button, 1 of 4 Trail to move radio group';
    for (const slug of GOOD) {
      expect(verdict(slug, 'radio', [read], { late: [chosen] })).toBe('right');
      expect(verdict(slug, 'radio', [read, chosen])).toBe('right');
      // Never the announcement.
      expect(verdict(slug, 'radio', [chosen])).toBe('incomplete');
      expect(verdict(slug, 'radio', [], { late: [chosen] })).toBe('incomplete');
      // On the button it is a hint of the row before, and nothing else.
      const button = `${ROWS[slug].button.name} button`;
      expect(verdict(slug, 'button', [chosen, button])).toBe('right');
      expect(verdict(slug, 'button', [button, chosen])).toBe('wrong');
      expect(verdict(slug, 'button', [button], { late: [chosen] })).toBe('wrong');
      const { state } = ROWS[slug].step;
      expect(verdict(slug, 'step', [state.status, chosen], { state: { arrived: true, ...state } })).toBe('wrong');
    }
    expect(verdict('bad-actions-only', 'walk', [...TRAILS, chosen, 'Nothing moved yet'])).toBe('wrong');
    expect(verdict('bad-focus-lost', 'button', ['Move Fern walk up button', chosen])).toBe('wrong');
    expect(verdict('bad-focus-lost', 'step', ['Back', chosen], { state: other })).toBe('wrong');
    // No other word goes with it, before the row's own words or after.
    const dimmed = 'You are currently on a dimmed radio button, 1 of 4.';
    for (const phrases of [[read, dimmed], [dimmed, read]]) expect(verdict('good-material', 'radio', phrases)).toBe('wrong');
  });

  const [said, read, tip, top] = ['Fern walk is now 2 of 4', 'Move Lake loop down button Lake loop group', 'Move Lake loop down', `Back ${LOST_TITLE}`];

  // And the second's (web-voiceover-second-recording.md, beside it).
  test('both recordings: bad-focus-lost\'s step is right where the new place was heard, and incomplete where it was not', () => {
    for (const phrases of [[read, said, tip, HINT], ['group', said, tip, HINT]]) {
      expect(judge('bad-focus-lost', 'step', phrases, { state: other }), phrases.join(' / '))
        .toEqual({ verdict: 'right', reason: 'focus is on another trail\'s button; VoiceOver said the new place, and ended on "Move Lake loop down"' });
    }
    for (const [end, phrases] of [['Back', ['Back', HINT]], [tip, [top, read, 'Back', tip, HINT]], [tip, ['group', read, 'Back', tip, HINT]]]) {
      expect(judge('bad-focus-lost', 'step', phrases, { state: other }), phrases.join(' / '))
        .toEqual({ verdict: 'incomplete', reason: `VoiceOver ended on "${end}", and the new place was not heard` });
      // Nor does what is said later supply it.
      expect(verdict('bad-focus-lost', 'step', phrases, { state: other, late: [said] })).toBe('incomplete');
    }
  });

  // The third's (web-voiceover-third-recording.md): VoiceOver at the top, on what is round Back.
  test('the third recording: "Back and 1 more item and 1 more item group" is the top of the page in bad-focus-lost\'s step, and nowhere else', () => {
    const round = 'Back and 1 more item and 1 more item group';
    const inStep = (phrases, more) => judge('bad-focus-lost', 'step', phrases, { state: other, ...more });
    expect(inStep([round, said, tip, HINT])).toEqual({ verdict: 'right', reason: 'focus is on another trail\'s button; VoiceOver said the new place, and ended on "Move Lake loop down"' });
    // An end too.
    expect(inStep([said, round, HINT])).toEqual({ verdict: 'right', reason: `focus is on another trail's button; VoiceOver said the new place, and ended on "${round}"` });
    expect(inStep([said, tip], { late: [round] }).verdict).toBe('right');
    expect(inStep([read, 'Back', round, tip, HINT])).toEqual({ verdict: 'incomplete', reason: 'VoiceOver ended on "Move Lake loop down", and the new place was not heard' });
    expect(inStep([round]).verdict).toBe('incomplete');
    // Once, in these words, and not if focus stayed.
    expect(inStep([round, said, round]).verdict).toBe('wrong');
    expect(inStep([round, said, tip], { late: [round] }).verdict).toBe('wrong');
    expect(inStep([round, said, tip], { state: { ...other, focus: 'Move Fern walk up' } }).verdict).toBe('wrong');
    for (const p of ['Back and 2 more items and 1 more item group', 'Back and 1 more item and 2 more items group', 'Back and 1 more item group', 'Back and 1 more item and 1 more item',
      'and 1 more item and 1 more item group', 'Lake loop and 1 more item and 1 more item group', `${round} group`, `${LOST_TITLE} and 1 more item and 1 more item group`]) {
      expect(inStep([p, said, tip]).verdict, p).toBe('wrong');
    }
    let rows = 0;
    for (const [slug, all] of Object.entries(ROWS)) for (const [key, row] of Object.entries(all)) {
      if (row.free) continue;
      rows += 1;
      const more = row.state ? { state: { arrived: true, ...row.state } } : {};
      const right = row.state ? [row.state.status] : { radio: ['Lake loop selected radio button'], walk: [...TRAILS, 'Nothing moved yet'] }[key] ?? [`${row.name} button`];
      for (const phrases of [[round], [round, ...right], [...right, round]]) {
        expect(verdict(slug, key, phrases, more), `${slug}-${key}: ${phrases.join(' / ')}`).toBe('wrong');
      }
      expect(verdict(slug, key, right, { ...more, late: [round] }), `${slug}-${key}, late`).toBe('wrong');
    }
    expect(rows).toBe(13);
  });

  test('bad-focus-lost: a button of which only its tooltip and a button\'s hint were heard is incomplete, never right', () => {
    const reason = 'only the button\'s tooltip and the hint for a button were heard: it was reached, and its own words may be lost';
    for (const [key, own, trail] of [['before', 'Move Lake loop down', 'Lake loop'], ['button', 'Move Fern walk up', 'Fern walk']]) {
      const heard = (phrases, more) => judge('bad-focus-lost', key, phrases, more);
      for (const hint of [HINT, 'You are currently on a button, group.']) {
        for (const [phrases, late] of [[[own, hint], []], [[own], [hint]], [[`${own} ${hint}`], []], [[`${trail} group`, own, hint], []], [[own], [`${own} button`, hint]], [[own, hint], [`${own} button ${trail} group`]]]) {
          expect(heard(phrases, { late }), [...phrases, '|', ...late].join(' / ')).toEqual({ verdict: 'incomplete', reason });
        }
      }
      // With no hint once the wait is over, a hint for another role, one
      // that came before the tooltip, or none for a button.
      for (const [phrases, late] of [[[own], []], [[own], [`${own} button`]], [[HINT, own], []], [[own, SLIDER], []], [[own], [SLIDER]], [[own, HINT, SLIDER], []], [[own, HINT], [SLIDER]],
        [[own, SLIDER, HINT], []], [[own, 'You are currently on a group.'], []], [[own, NOTIFICATION], ['Back', HINT]]]) {
        expect(heard(phrases, { late }).verdict, [...phrases, '|', ...late].join(' / ')).toBe('wrong');
      }
      // Anything false with it, and a name that is not its tooltip.
      for (const p of ['Back', 'group', own.replace('Move', 'Shift'), 'Move Mill path up button', `${own} link`, 'Back and 1 more item and 1 more item group']) {
        expect(heard([own, p, HINT]).verdict, p).toBe('wrong');
        expect(heard([own, HINT], { late: [p] }).verdict, `late: ${p}`).toBe('wrong');
        expect(heard([p, HINT]).verdict, `alone: ${p}`).toBe('wrong');
      }
      // The hint may still come; silence is not final, and a fault is.
      expect(heard([own], { settled: false }).verdict).toBe('incomplete');
      expect(heard([own, SLIDER], { settled: false }).verdict).toBe('wrong');
      expect(heard([own, `${own} button`, HINT]).verdict).toBe('right');
    }
    // A good example's button has no such row.
    for (const slug of GOOD) expect(verdict(slug, 'button', [ROWS[slug].button.name, HINT])).toBe('wrong');
  });

  test('why an attempt stopped is told in fixed words, as Playwright words its errors, with no speech', () => {
    const why = (message) => abortedRecord('chromium', 'bad-drag-only', message).replace('I13VO chromium bad-drag-only [aborted] | ', '');
    for (const [message, words] of [
      ['TimeoutError: locator.focus: Timeout 10000ms exceeded.\nCall log:\n  - waiting for getByRole(\'button\', { name: \'ZEBRA\', exact: true })', 'locator.focus: Timeout 10000ms exceeded'],
      ['\u001b[31mTest timeout of 420000ms exceeded.\u001b[39m', 'Test timeout of 420000ms exceeded'],
      ['Error: VoiceOver cannot be started', 'VoiceOver could not be started'],
      ['Error: VoiceOver not running', 'VoiceOver was not running'],
      ['Error: VoiceOver already running', 'VoiceOver was already running'],
      ['Error: VoiceOver unable to move', 'VoiceOver did not take a command'],
      ['Error: VoiceOver unable to perform action', 'VoiceOver did not take a command'],
      ['Error: AppleScript failed: ZEBRA', 'AppleScript failed (its output not recorded)'],
      ['Error: Command failed: /usr/bin/osascript -e ZEBRA', 'the browser could not be brought to the front'],
      ['Error: locator.focus: Target page, context or browser has been closed\nZEBRA', 'the page or the browser was closed'],
      ['Error: page.evaluate: Target crashed', 'the page or the browser was closed'],
      ['Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost/ZEBRA', 'the page could not be opened'],
      ['Error: expect(locator).toBeFocused() failed\n\nExpected: ZEBRA', 'a check of the page failed: toBeFocused'],
      ['Error: bad-focus-lost-step: "ZEBRA" may not be heard here\n\nexpect(received).toBe(expected)', 'the row bad-focus-lost-step was not right: it says why'],
      ['the test interrupted', 'the test interrupted'],
      ['Error: ZEBRA: VoiceOver cannot be started', 'stopped on an error not recorded here (it may quote speech; see the run log)'],
      ['Error: good-material-zebra: ZEBRA', 'stopped on an error not recorded here (it may quote speech; see the run log)'],
      ['ZEBRA', 'stopped on an error not recorded here (it may quote speech; see the run log)'],
    ]) expect(why(message), message).toBe(words);
  });

  // flutter-view, which has DOM focus for a moment, read by its role.
  test('a lone "group" may be heard once in bad-focus-lost\'s step, before the control where focus lands, and nowhere else', () => {
    for (const phrases of [['group', said, read], [said, 'group', tip], ['Back', 'group', said, tip], ['group', 'Lake loop group', read, said]]) {
      expect(verdict('bad-focus-lost', 'step', phrases, { state: other }), phrases.join(' / ')).toBe('right');
    }
    for (const phrases of [['group', 'group', said, read], [read, 'group', said], [said, tip, 'group'], [said, 'Lake loop group', 'group', read], ['group group', said, read], ['end of group', said, read]]) {
      expect(verdict('bad-focus-lost', 'step', phrases, { state: other }), phrases.join(' / ')).toBe('wrong');
      expect(verdict('bad-focus-lost', 'step', phrases, { complete: false }), phrases.join(' / ')).toBe('wrong');
    }
    expect(verdict('bad-focus-lost', 'step', [said, read], { state: other, late: ['group'] })).toBe('wrong');
    // It is not where VoiceOver ends, and says nothing of where focus is.
    for (const phrases of [['group'], ['group', said]]) expect(verdict('bad-focus-lost', 'step', phrases, { state: other })).toBe('incomplete');
    expect(verdict('bad-focus-lost', 'step', ['group', said, read], { state: { ...other, focus: 'Move Fern walk up' } })).toBe('wrong');
    let rows = 0;
    for (const [slug, all] of Object.entries(ROWS)) for (const [key, row] of Object.entries(all)) {
      if (row.free) continue;
      rows += 1;
      const more = row.state ? { state: { arrived: true, ...row.state } } : {};
      const right = row.state ? [row.state.status] : { radio: ['Lake loop selected radio button'], walk: [...TRAILS, 'Nothing moved yet'] }[key] ?? [`${row.name} button`];
      expect(verdict(slug, key, right, more), `${slug}-${key}`).toBe('right');
      for (const phrases of [['group'], ['group', ...right], [...right, 'group']]) {
        expect(verdict(slug, key, phrases, more), `${slug}-${key}: ${phrases.join(' / ')}`).toBe('wrong');
      }
      expect(verdict(slug, key, right, { ...more, late: ['group'] }), `${slug}-${key}, late`).toBe('wrong');
    }
    expect(rows).toBe(13);
  });

  test('bad-focus-lost: a step is wrong if focus stayed, or if anything is read that is not on the way', () => {
    const pressed = 'Move Fern walk up';
    const kept = { ...other, focus: pressed };
    for (const phrases of [['Back'], [top, read, 'Back', tip], [read, said, tip], [said, `${pressed} button`], [said]]) {
      expect(verdict('bad-focus-lost', 'step', phrases, { state: kept }), `focus kept: ${phrases.join(' / ')}`).toBe('wrong');
    }
    for (const focus of ['outside', 'Back', 'Move Mill path up']) {
      expect(verdict('bad-focus-lost', 'step', [read, said, tip], { state: { ...other, focus } }), `focus on ${focus}`).toBe('wrong');
    }
    expect(verdict('bad-focus-lost', 'step', ['Back'], { state: { ...other, order: from } })).toBe('wrong');
    expect(verdict('bad-focus-lost', 'step', ['Back'], { state: { ...other, status: 'Lake loop is now 2 of 4' } })).toBe('wrong');
    for (const p of [pressed, `${pressed} button`, `${pressed} button Fern walk group`, 'Move Mill path up', 'Move Lake loop down button Fern walk group',
      'Fern walk group', 'end of Lake loop group', LOST_TITLE, `heading level 1 ${LOST_TITLE}`, 'Back group', 'Fern walk is now 3 of 4', 'button']) {
      for (const phrases of [[p], [read, said, p], [p, read, said], ['Back', p]]) {
        expect(verdict('bad-focus-lost', 'step', phrases, { state: other }), phrases.join(' / ')).toBe('wrong');
        expect(verdict('bad-focus-lost', 'step', phrases, { complete: false }), phrases.join(' / ')).toBe('wrong');
      }
      expect(verdict('bad-focus-lost', 'step', [read, said], { state: other, late: [p] }), `late: ${p}`).toBe('wrong');
    }
    // Each phrase once.
    for (const p of ['Back', top, said, read, tip]) {
      expect(verdict('bad-focus-lost', 'step', [p, read === p ? tip : read, p], { state: other }), `twice: ${p}`).toBe('wrong');
    }
  });

  test('bad-focus-lost: a step is complete only when it was heard where VoiceOver ended', () => {
    for (const phrases of [[said], [HINT], [said, HINT], [said, 'Lake loop group'], ['Back', 'end of Fern walk group'], [NOTIFICATION]]) {
      expect(verdict('bad-focus-lost', 'step', phrases, { state: other }), phrases.join(' / ')).toBe('incomplete');
    }
    // What is said later does not supply it.
    expect(verdict('bad-focus-lost', 'step', [said], { state: other, late: [read] })).toBe('incomplete');
    expect(verdict('bad-focus-lost', 'step', [], { state: other })).toBe('wrong');
    expect(verdict('bad-focus-lost', 'step', ['Back'], { state: other, complete: false })).toBe('incomplete');
    for (const phrases of [[said, 'end of Fern walk group', 'Lake loop group', read], ['Back button', said], [`Back ${top}`, said, 'Back']]) {
      expect(verdict('bad-focus-lost', 'step', phrases, { state: other }), phrases.join(' / ')).toBe('right');
    }
  });

  test('bad-focus-lost: where VoiceOver ends is judged over the late speech too, and only to make a step worse', () => {
    const late = (phrases, after) => judge('bad-focus-lost', 'step', phrases, { state: other, late: after });
    for (const p of ['Lake loop group', 'end of Fern walk group']) {
      for (const after of [[p], [HINT, p], [p, HINT], ['Back', p], [NOTIFICATION, p], [p, NOTIFICATION]]) {
        const got = late(['Back button', said, tip], after);
        expect(got.verdict, after.join(' / ')).toBe('incomplete');
        expect(got.reason, after.join(' / ')).toBe(after.includes(NOTIFICATION) ? 'a notification was heard, record again' : 'where VoiceOver ended was not heard');
      }
    }
    // The end that is told is the last one.
    expect(late([said, tip], ['Back', HINT])).toEqual({ verdict: 'right', reason: 'focus is on another trail\'s button; VoiceOver said the new place, and ended on "Back"' });
    expect(late([said, tip], ['end of Fern walk group', read])).toEqual({ verdict: 'right', reason: `focus is on another trail's button; VoiceOver said the new place, and ended on "${read}"` });
    for (const after of [[HINT], [NOTIFICATION], []]) expect(late([said, tip], after).verdict).toBe('right');
    // It supplies nothing, and what is wrong stays wrong.
    expect(late([said], [read]).verdict).toBe('incomplete');
    expect(late([read], [said, tip]).verdict).toBe('incomplete');
    expect(late([said, tip], ['Move Fern walk up button']).verdict).toBe('wrong');
  });

  test('the good examples: the top of the page is wrong in every row', () => {
    for (const slug of GOOD) {
      for (const [key, row] of Object.entries(ROWS[slug])) {
        const more = key === 'step' ? { state: { arrived: true, ...row.state } } : {};
        const right = { radio: 'Lake loop selected radio button', button: `${row.name} button`, step: row.state?.status }[key];
        expect(verdict(slug, key, [right], more), `${slug}-${key}`).toBe('right');
        for (const p of ['Back', 'Back button', top, 'Back Reorderable list with move buttons']) {
          for (const phrases of [[p], [p, right], [right, p]]) {
            expect(verdict(slug, key, phrases, more), `${slug}-${key}: ${phrases.join(' / ')}`).toBe('wrong');
          }
          expect(verdict(slug, key, [right], { ...more, late: [p] }), `${slug}-${key}, late: ${p}`).toBe('wrong');
        }
      }
    }
  });

  test('good-widgets: the button\'s new name may be said by itself after the move, and only there', () => {
    const { state } = ROWS['good-widgets'].step;
    const at = { state: { arrived: true, ...state } };
    for (const phrases of [[state.status, 'Move Lake loop to Ideas'], ['Move Lake loop to Ideas', state.status], [state.status, 'Move Lake loop to Ideas button']]) {
      expect(verdict('good-widgets', 'step', phrases, at), phrases.join(' / ')).toBe('right');
    }
    expect(verdict('good-widgets', 'step', [state.status, 'Move Lake loop to Saturday'], at)).toBe('wrong');
    expect(verdict('good-widgets', 'step', ['Move Lake loop to Ideas'], at)).toBe('wrong');
    expect(verdict('good-widgets', 'button', ['Move Lake loop to Saturday'])).toBe('wrong');
  });

  // A hint names the role of the element VoiceOver is on.
  const on = (role) => `You are currently on a ${role}, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow.`;
  const SLIDER = 'You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.';
  const RIGHT = {
    radio: [['good-material', 'radio', ['Lake loop selected radio button, 1 of 4']], ['selected radio button', 'radio button', 'radio button, group', 'radio group', 'group'], 'button'],
    button: [['good-material', 'button', ['Move Lake loop down button']], ['button', 'button, group', 'group'], 'radio button'],
    step: [['good-material', 'step', ['Lake loop is now 2 of 4'], { state: stepped }], ['button', 'button, group', 'group'], 'selectable text'],
    inRow: [['bad-focus-lost', 'button', ['Move Fern walk up button Fern walk group']], ['button', 'button, group', 'group'], 'text field'],
    lost: [['bad-focus-lost', 'step', ['Fern walk is now 2 of 4', 'Move Lake loop down button'], { state: other }], ['button', 'button, group', 'group'], 'menu item'],
    walk: [['bad-actions-only', 'walk', [...TRAILS, 'Nothing moved yet']], ['selectable text', 'text element'], 'button'],
  };

  test('a hint after the row\'s own words, or late, that names a role the row does not have is wrong', () => {
    for (const [name, [[slug, key, said, more = {}], own, not]] of Object.entries(RIGHT)) {
      for (const role of own) {
        expect(verdict(slug, key, [...said, on(role)], more), `${name}: ${role}`).toBe('right');
        expect(verdict(slug, key, said, { ...more, late: [on(role)] }), `${name}: ${role}, late`).toBe('right');
      }
      const bad = [SLIDER, on(not), 'To toggle this switch, press Control-Option-Space.', 'You are currently on a list. To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow'];
      for (const hint of bad) {
        for (const [how, phrases, late] of [['after', [...said, hint], []], ['with', [...said.slice(0, -1), `${said.at(-1)} ${hint}`], []], ['late', said, [hint]]]) {
          expect(verdict(slug, key, phrases, { ...more, late }), `${name}, ${how}: ${hint}`).toBe('wrong');
          expect(verdict(slug, key, phrases, { ...more, late, complete: false }), `${name}, ${how}, not finished: ${hint}`).toBe('wrong');
        }
        // Before the row's own words it may be the hint of the row before.
        expect(verdict(slug, key, [hint, ...said], more), `${name}, before: ${hint}`).toBe('right');
        expect(verdict(slug, key, [`${hint}${hint.endsWith('.') ? '' : '.'} ${said[0]}`, ...said.slice(1)], more), `${name}, before, in one phrase: ${hint}`).toBe('right');
      }
    }
  });

  test('a row with only a hint is incomplete, late or not, in every row and whatever role the hint names', () => {
    for (const [slug, all] of Object.entries(ROWS)) for (const [key, row] of Object.entries(all)) {
      const more = row.state ? { state: { arrived: true, ...row.state } } : {};
      for (const hint of [HINT, SLIDER, 'You are currently on a selected radio button, 1 of 4.']) {
        const name = `${slug}-${key}: ${hint}`;
        expect(verdict(slug, key, [hint], more), name).toBe('incomplete');
        expect(verdict(slug, key, [hint], { ...more, late: [hint] }), `${name}, twice`).toBe('incomplete');
        for (const late of [[hint], [NOTIFICATION, hint], [hint, NOTIFICATION]]) {
          expect(verdict(slug, key, [], { ...more, late }), `${name}, late`).toBe('incomplete');
          // No page speech after it makes it right, and the wrong one wrong.
          expect(verdict(slug, key, [], { ...more, late: [...late, 'Mill path button'] }), `${name}, late, and speech`).toBe('wrong');
        }
      }
      // Silence is wrong, but not while a hint can still come.
      expect(verdict(slug, key, [], more), `${slug}-${key}, silent`).toBe('wrong');
      expect(verdict(slug, key, [], { ...more, late: [NOTIFICATION] }), `${slug}-${key}, silent, and a notification`).toBe('wrong');
      expect(verdict(slug, key, [], { ...more, settled: false }), `${slug}-${key}, silent so far`).toBe('incomplete');
      expect(verdict(slug, key, [], { ...more, settled: false, late: ['Mill path button'] }), `${slug}-${key}, not settled`).toBe('wrong');
      // What the page shows to be wrong stays so.
      if (row.state) expect(verdict(slug, key, [], { state: { ...more.state, focus: 'outside' }, late: [HINT] })).toBe('wrong');
    }
    for (const hint of [HINT, SLIDER, on('list'), on('button, group'), on('alert dialog')]) {
      for (const [slug, key] of [['good-material', 'radio'], ['good-material', 'button'], ['bad-focus-lost', 'before'], ['bad-actions-only', 'walk']]) {
        expect(verdict(slug, key, [hint]), `${key}: ${hint}`).toBe('incomplete');
        expect(verdict(slug, key, [hint], { late: [SLIDER] }), `${key}: ${hint}, and one late`).toBe('incomplete');
      }
    }
  });

  test('a silent row after a hint that it would give too is incomplete, and any other silent row wrong', () => {
    const chosen = 'You are currently on a selected radio button, 1 of 4.';
    const equal = { radio: [chosen, on('radio group')], button: [HINT, on('button, group')], before: [HINT], walk: [on('selectable text'), on('heading level 2')], step: [HINT] };
    for (const [slug, all] of Object.entries(ROWS)) for (const [key, row] of Object.entries(all)) {
      const more = row.state ? { state: { arrived: true, ...row.state } } : {};
      // After a step of a good example nothing gives a hint.
      const want = key === 'step' && slug !== 'bad-focus-lost' ? 'wrong' : 'incomplete';
      for (const before of equal[key]) {
        expect(verdict(slug, key, [], { ...more, before }), `${slug}-${key} after ${before}`).toBe(want);
        expect(verdict(slug, key, [], { ...more, before, late: [NOTIFICATION] }), `${slug}-${key} after ${before}`).toBe(want);
        expect(verdict(slug, key, [], { ...more, before, late: ['Mill path button'] })).toBe('wrong');
      }
      for (const before of [null, '', 'before', SLIDER, `Lake loop ${equal[key][0]}`, `${equal[key][0]} ${SLIDER}`, NOTIFICATION]) {
        expect(verdict(slug, key, [], { ...more, before }), `${slug}-${key} after ${before}`).toBe('wrong');
      }
      if (row.state) expect(verdict(slug, key, [], { before: HINT, state: { ...more.state, focus: 'outside' } })).toBe('wrong');
    }
  });

  test('in a walk a hint may name a text or a heading level the walk has, and no other role', () => {
    const read = ['heading level 3 Ideas', 'Lake loop', 'Mill path', 'Fern walk', 'heading level 3 Saturday', 'Ridge way', 'Nothing moved yet'];
    const after = (i, role) => verdict('bad-drag-only', 'walk', [...read.slice(0, i + 1), on(role), ...read.slice(i + 1)]);
    // The hint may be the one of the next stop, before its own words (F11's
    // and F06's probes heard that on right pages).
    for (const [i, role, want] of [[0, 'heading level 3', 'right'], [0, 'heading level 2', 'right'], [0, 'selectable text', 'right'],
      [1, 'selectable text', 'right'], [1, 'heading level 3', 'right'], [3, 'heading level 3', 'right'], [1, 'heading level 4', 'wrong'],
      [1, 'button', 'wrong'], [1, 'group', 'wrong'], [1, 'link', 'wrong'], [1, 'list', 'wrong']]) {
      expect(after(i, role), `${read[i]}: ${role}`).toBe(want);
    }
    // This page has no heading of level 3.
    expect(verdict('bad-actions-only', 'walk', ['Lake loop', on('heading level 3'), ...TRAILS.slice(1), 'Nothing moved yet'])).toBe('wrong');
  });

  test('a sentence on how to act names a role too, whatever the word', () => {
    const act = (what) => `To ${what}, press Control-Option-Space.`;
    for (const [slug, key, said] of [['bad-actions-only', 'walk', [...TRAILS, 'Nothing moved yet']], ['good-material', 'button', ['Move Lake loop down button']]]) {
      for (const what of ['click this link', 'open this combo box', 'move between items in this table', 'adjust the stepper', 'choose this menu item']) {
        expect(verdict(slug, key, [...said, act(what)]), `${key}: ${what}`).toBe('wrong');
        expect(verdict(slug, key, said, { late: [act(what)] }), `${key}, late: ${what}`).toBe('wrong');
      }
      for (const what of ['exit this web area', 'exit this group', 'interact with items in this group']) {
        expect(verdict(slug, key, [...said, act(what)]), `${key}: ${what}`).toBe('right');
      }
    }
    expect(verdict('bad-actions-only', 'walk', [...TRAILS, act('click this button'), 'Nothing moved yet'])).toBe('wrong');
    expect(verdict('good-material', 'button', ['Move Lake loop down button', act('click this button')])).toBe('right');
  });

  test('a required phrase that a later one passed over is wrong at once; only a notification between the two excuses it', () => {
    const title = 'heading level 1 Reorderable list as it comes';
    const [lake, mill, fern, ridge, end] = [...TRAILS, 'Nothing moved yet'];
    const mixed = (p) => `${p} ${NOTIFICATION}`;
    const both = (phrases) => [false, true].map((complete) => verdict('bad-actions-only', 'walk', phrases, { complete })).join();
    for (const phrases of [
      [lake, fern], [title, mill], [lake, fern, ridge, end],
      [NOTIFICATION, title, lake, fern], [mixed(title), lake, fern], [NOTIFICATION, lake, fern, ridge, end],
      [lake, fern, NOTIFICATION], [lake, fern, ridge, NOTIFICATION, end], [lake, fern, ridge, mixed(end)],
      [lake, NOTIFICATION, mill, ridge],
    ]) expect(both(phrases), phrases.join(' / ')).toBe('wrong,wrong');
    for (const between of [[NOTIFICATION], [mixed('Something')], [mixed(mill)]]) {
      expect(both([lake, ...between, fern, ridge, end]), between[0]).toBe(`incomplete,incomplete`);
    }
    // Missing at the end: wrong only when the row is complete, and excused
    // only by a notification since the last phrase met.
    expect(both([lake, mill, fern, ridge])).toBe('incomplete,wrong');
    expect(both([NOTIFICATION, lake, mill, fern, ridge])).toBe('incomplete,wrong');
    expect(both([lake, mill, fern, ridge, NOTIFICATION])).toBe('incomplete,incomplete');
    // Late, it is no better.
    expect(verdict('bad-actions-only', 'walk', [lake, mill, fern, NOTIFICATION], { late: [end] })).toBe('incomplete');
    expect(verdict('bad-actions-only', 'walk', [lake, mill, NOTIFICATION, fern], { late: [end], complete: false })).toBe('wrong');
    // With two orders allowed, a phrase is passed over only if it is in both.
    expect(verdict('good-material', 'step', ['Move Lake loop down button'], { complete: false })).toBe('incomplete');
  });

  test('no beginning of an allowed reading is wrong before the row is complete', () => {
    for (const [slug, rows] of Object.entries(ROWS)) {
      for (const [key, row] of Object.entries(rows)) {
        for (const list of row.lists ?? [row.free.map((form) => ({ form }))]) {
          // A phrase of each item, from its form: optional parts left out.
          const said = list.map(({ form }) => form.source.replace(/\(\?:[^()]*(?:\([^()]*\)[^()]*)*\)\?/g, '').replace(/[\^$\\]/g, ''));
          for (let n = 0; n <= said.length; n++) {
            const got = judge(slug, key, said.slice(0, n), { complete: false });
            expect(got.verdict, `${slug}-${key}: ${said.slice(0, n).join(' / ')}: ${got.reason}`).toBe('incomplete');
          }
        }
      }
    }
  });

  test('a lost activation is incomplete, but not when focus is elsewhere', () => {
    expect(verdict('good-material', 'step', [], { state: lost })).toBe('incomplete');
    expect(verdict('good-material', 'step', [], { state: { ...lost, focus: 'outside' } })).toBe('wrong');
  });

  test('a move that no click was seen for is judged as a move', () => {
    const state = { ...stepped, arrived: false };
    expect(verdict('good-material', 'step', [], { state })).toBe('wrong');
    expect(verdict('good-material', 'step', ['Move Lake loop down button'], { state })).toBe('wrong');
    expect(verdict('good-material', 'step', ['Lake loop is now 2 of 4'], { state })).toBe('right');
  });

  test('what is wrong is wrong beside a notification; a notification alone proves nothing', () => {
    const mixed = `Move Lake loop down button ${NOTIFICATION}`;
    expect(verdict('good-material', 'button', [mixed])).toBe('incomplete');
    expect(verdict('good-material', 'button', [mixed, 'Back button'])).toBe('wrong');
    expect(verdict('good-material', 'step', [mixed], { state: { ...stepped, focus: 'outside' } })).toBe('wrong');
    expect(verdict('good-material', 'button', [NOTIFICATION])).toBe('incomplete');
  });

  test('a finished capture that is silent is wrong, but not after a hint alone, which may be the row before\'s', () => {
    expect(verdict('good-material', 'button', [])).toBe('wrong');
    expect(verdict('good-material', 'button', [HINT])).toBe('incomplete');
    // After a move that arrived too: the words before it may be lost.
    expect(verdict('good-material', 'step', [], { state: stepped })).toBe('wrong');
    expect(verdict('good-material', 'step', [HINT], { state: stepped })).toBe('incomplete');
    // But not when the button was read and the new place was not.
    expect(verdict('good-material', 'step', ['Move Lake loop down button', HINT], { state: stepped })).toBe('wrong');
    expect(verdict('good-material', 'button', [HINT, 'Move Lake loop down button'])).toBe('right');
  });

  test('the order counts, and a phrase said twice is wrong, also after a notification', () => {
    const two = ['Lake loop is now 2 of 4', 'Move Lake loop down button'];
    expect(verdict('good-material', 'step', two, { state: stepped })).toBe('right');
    expect(verdict('good-material', 'step', [two[1], two[0]], { state: stepped })).toBe('right');
    const mixed = `Lake loop is now 2 of 4 ${NOTIFICATION}`;
    for (const first of [[], [NOTIFICATION], [mixed]]) {
      expect(verdict('good-material', 'step', [...first, two[0], two[1], two[0]], { state: stepped })).toBe('wrong');
      expect(verdict('bad-actions-only', 'walk', [...first, 'Mill path', 'Lake loop', 'Fern walk', 'Ridge way', 'Nothing moved yet'])).toBe('wrong');
    }
  });

  test('a new place that is said although nothing moved is wrong', () => {
    expect(verdict('good-material', 'step', ['Lake loop is now 2 of 4'], { state: lost })).toBe('wrong');
  });

  test('both commands of the walks are given without Guidepup\'s own reads', async () => {
    const sent = [];
    const command = commands({ act: async (o) => sent.push(['act', o]), next: async (o) => sent.push(['next', o]) });
    await command.activate();
    await command.next();
    expect(sent).toEqual([['act', { capture: false }], ['next', { capture: false }]]);
  });

  test('late speech makes a row worse and never supplies what is missing', () => {
    expect(verdict('good-material', 'button', ['Move Lake loop down button'], { late: ['Back button'] })).toBe('wrong');
    expect(verdict('good-material', 'step', ['Move Lake loop down button'], { late: ['Lake loop is now 2 of 4'], state: stepped })).toBe('wrong');
    expect(verdict('good-material', 'button', ['Move Lake loop down button'], { late: ['Move Lake loop down button'] })).toBe('wrong');
    expect(verdict('good-material', 'button', ['Move Lake loop down button'], { late: [HINT] })).toBe('right');
    expect(verdict('good-material', 'button', ['Move Lake loop down button'], { late: [NOTIFICATION] })).toBe('right');
    // Read together with something else, a notification may hide what that was.
    expect(verdict('good-material', 'button', ['Move Lake loop down button'], { late: [`Move Lake loop down ${NOTIFICATION}`] })).toBe('incomplete');
  });

  test('a walk reads every trail and no control', () => {
    const [actions, lists] = ['bad-actions-only', 'bad-drag-only'].map((slug) => {
      const { title, variant, defect, instruction } = HEADS[slug];
      return [`heading level 1 ${title}`, `Bad example for Drag and drop alternatives. ${variant}.`, `Defect: ${defect}`, 'heading level 2 Example', instruction,
        ...(slug === 'bad-drag-only' ? ['heading level 3 Ideas', ...TRAILS.slice(0, 3), 'heading level 3 Saturday', TRAILS[3]] : TRAILS), 'Nothing moved yet'];
    });
    for (const [slug, read] of [['bad-actions-only', actions], ['bad-drag-only', lists]]) {
      expect(verdict(slug, 'walk', read)).toBe('right');
      // The page's head may be read, in its order: it is not required.
      expect(verdict(slug, 'walk', read.slice(5))).toBe('right');
      expect(verdict(slug, 'walk', [read[1], read[0], ...read.slice(2)])).toBe('wrong');
      expect(verdict(slug, 'walk', read.filter((p) => p !== 'Fern walk'))).toBe('wrong');
      expect(verdict(slug, 'walk', read.slice(0, -1))).toBe('wrong');
      expect(verdict(slug, 'walk', [...read, 'Lake loop button'])).toBe('wrong');
    }
  });

  test('a hint is no speech of the page, with one key command or with two', () => {
    for (const hint of [LIST_HINT, `${LIST_HINT}.`, `You are currently on a list, inside of web content. ${LIST_HINT}.`]) {
      expect(verdict('good-material', 'button', [hint, 'Move Lake loop down button']), hint).toBe('right');
      expect(verdict('good-material', 'button', [`${hint} Move Lake loop down button`]), hint).toBe('right');
      expect(verdict('good-material', 'button', [`${hint} Back button`]), hint).toBe('wrong');
    }
  });

  test('every list of every row requires something, and the same as the row\'s other lists', () => {
    const required = (list) => list.filter((i) => i.required).map((i) => i.form.source).sort();
    const free = [];
    for (const [slug, rows] of Object.entries(ROWS)) for (const [key, { lists, ends }] of Object.entries(rows)) {
      if (!lists) {
        // Judged by its state and by where VoiceOver ends.
        free.push(`${slug}-${key}`);
        expect(ends.length).toBeGreaterThan(0);
        continue;
      }
      expect(required(lists[0]).length).toBeGreaterThan(0);
      for (const list of lists) expect(required(list)).toEqual(required(lists[0]));
    }
    expect(free).toEqual(['bad-focus-lost-step']);
  });
});

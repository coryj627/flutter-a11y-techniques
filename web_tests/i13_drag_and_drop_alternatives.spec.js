// L3 for I13 Drag and drop alternatives on web: the moves by click, by key
// and by mouse drag, read from where the trails are on the screen; what is
// in the page for each trail; and where the browser's focus is after each
// move, read from document.activeElement. Then the web VoiceOver judge
// (vo/i13_vo_walks.js), on made-up phrases.
// Spec: docs/specs/I13-drag-and-drop-alternatives.md. Runs against the
// release build in build/web.
import { test, expect } from '@playwright/test';
import { byId, technique } from './support/techniques.js';
import { ALL as WALKED, ROWS, commands, judge, recordRow } from './vo/i13_vo_walks.js';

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

test.describe('the web VoiceOver judge, on made-up phrases', () => {
  const HINT = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow.';
  const RADIO_HINT = 'You are currently on a radio button, 1 of 4. To select this option, press Control-Option-Space. Press Control-Option-Command-Slash to bring up the more content menu.';
  const NOTIFICATION = 'Claude, Done, Lake loop group To open the notifications menu, press Control-Option-N.';
  const stepped = { arrived: true, status: 'Lake loop is now 2 of 4', focus: 'Move Lake loop down' };
  const lost = { arrived: false, status: 'Nothing moved yet', focus: 'Move Lake loop down' };
  const verdict = (...args) => judge(...args).verdict;

  test('its examples are the technique\'s', () => expect([...WALKED].sort()).toEqual([...ALL].sort()));

  test('a radio button is read with its trail, its role and its state', () => {
    for (const p of ['Lake loop selected radio button, 1 of 4', 'Lake loop selected radio button, 1 of 4 Trail to move radio group']) {
      expect(verdict('good-material', 'radio', [p, RADIO_HINT])).toBe('right');
    }
    for (const p of ['selected radio button, 1 of 4', 'Lake loop radio button, 1 of 4', 'Lake loop button', 'Mill path selected radio button, 2 of 4']) {
      expect(verdict('good-material', 'radio', [p])).toBe('wrong');
    }
    expect(verdict('good-material', 'radio', ['Trail to move radio group'])).toBe('wrong');
  });

  test('a move button is read by its whole name', () => {
    expect(verdict('good-material', 'button', ['end of Trail to move radio group', 'Move Lake loop down button', HINT])).toBe('right');
    expect(verdict('good-widgets', 'button', ['Move Lake loop to Saturday button group'])).toBe('right');
    for (const p of ['button', 'Move down button', 'Move Lake loop up button', 'Move Lake loop down']) {
      expect(verdict('good-material', 'button', [p])).toBe('wrong');
    }
    expect(verdict('good-material', 'button', [HINT])).toBe('incomplete');
  });

  test('a step needs the status line said, and focus where it is expected', () => {
    expect(verdict('good-material', 'step', ['Lake loop is now 2 of 4', HINT], { state: stepped })).toBe('right');
    expect(verdict('good-material', 'step', ['Move Lake loop down button'], { state: stepped })).toBe('wrong');
    expect(verdict('good-material', 'step', ['Lake loop is now 2 of 4'], { state: { ...stepped, focus: 'outside' } })).toBe('wrong');
    expect(verdict('good-material', 'step', ['Lake loop is now 3 of 4'], { state: stepped })).toBe('wrong');
  });

  test('bad-focus-lost: right only with focus on the other trail\'s button', () => {
    const state = { arrived: true, status: 'Fern walk is now 2 of 4', focus: 'Move Lake loop down' };
    expect(verdict('bad-focus-lost', 'step', ['Fern walk is now 2 of 4', 'Move Lake loop down button'], { state })).toBe('right');
    expect(verdict('bad-focus-lost', 'step', ['Fern walk is now 2 of 4'], { state: { ...state, focus: 'Move Fern walk up' } })).toBe('wrong');
  });

  test('a lost activation is incomplete, but not when focus is elsewhere', () => {
    expect(verdict('good-material', 'step', [], { state: lost })).toBe('incomplete');
    expect(verdict('good-material', 'step', [], { state: { ...lost, focus: 'outside' } })).toBe('wrong');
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
    // After a move that arrived, a hint shows that VoiceOver spoke, and not
    // of the new place.
    expect(verdict('good-material', 'step', [], { state: stepped })).toBe('wrong');
    expect(verdict('good-material', 'step', [HINT], { state: stepped })).toBe('wrong');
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

  /**
   * Runs the step row with a command that takes `takes` ms and fails if
   * `fails`. `says` lists what VoiceOver says, [ms since the command was
   * given, phrase]; the command, the reads and the waits move the clock. Returns the verdict,
   * null if the row threw, the error, and the last record held or printed.
   */
  const slowStep = async (says, { fails = false, takes = 2000 } = {}) => {
    let t = 0;
    let sent = null;
    let over = false;
    const records = [];
    // Lets whatever else is due run first, as a real wait or read does.
    const tick = () => new Promise((done) => { setImmediate(done); });
    const act = async () => {
      sent = t;
      for (; t < sent + takes && !over; t += 1) await tick();
      if (fails) throw new Error('AppleScript failed');
    };
    let row = null;
    let error = null;
    try {
      row = await recordRow({
        browser: 'chromium', slug: 'good-material', key: 'step', before: 'a phrase', act,
        read: async () => { await tick(); t += 20; return says.filter(([at]) => sent !== null && t >= sent + at).at(-1)?.[1] ?? 'a phrase'; },
        // The command can end, or fail, within a wait.
        wait: async (ms) => { t += ms; await tick(); await tick(); }, readState: async () => stepped,
        log: { hold: (_, line) => records.push(line), print: (line) => records.push(line) }, ms: 3000, now: () => t,
      });
    } catch (e) { error = e; }
    over = true;
    return { verdict: row?.verdict ?? null, error, record: records.at(-1) };
  };
  const PLACE = 'Lake loop is now 2 of 4';

  test('what VoiceOver says and replaces while a command runs is seen', async () => {
    expect((await slowStep([[100, 'Back button'], [1000, PLACE]])).verdict).toBe('wrong');
    expect((await slowStep([[100, PLACE], [1000, HINT]])).verdict).toBe('right');
    expect((await slowStep([[100, HINT], [1000, PLACE]])).verdict).toBe('right');
  });

  test('the listening time is counted from the end of the command', async () => {
    const row = await slowStep([[4800, PLACE]]);
    expect(row.verdict).toBe('right');
    expect(row.record).not.toContain('later: ');
  });

  test('a command that fails leaves what was heard held, and its error is thrown', async () => {
    const bad = await slowStep([[100, 'Back button'], [1000, PLACE]], { fails: true });
    expect(bad.error.message).toBe('AppleScript failed');
    expect(bad.record).toContain('[verdict wrong]');
    // Said as it fails, whether a read or a wait is under way: the read
    // after that hears it.
    for (let takes = 2000; takes < 2080; takes += 10) {
      expect((await slowStep([[takes, 'Back button']], { fails: true, takes })).record, `${takes} ms`).toContain('[verdict wrong]');
    }
    const good = await slowStep([[100, PLACE]], { fails: true });
    expect(good.error.message).toBe('AppleScript failed');
    expect(good.record).toContain('[verdict incomplete]');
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
  });

  test('a walk reads every trail and no control', () => {
    const read = ['Put the trails in the order you will walk them. Drag a trail to move it.', ...TRAILS, 'Nothing moved yet'];
    expect(verdict('bad-actions-only', 'walk', read)).toBe('right');
    expect(verdict('bad-actions-only', 'walk', read.filter((p) => p !== 'Fern walk'))).toBe('wrong');
    expect(verdict('bad-actions-only', 'walk', [...read, 'Lake loop button'])).toBe('wrong');
    const lists = ['Plan your Saturday. Drag a trail to the other list by its handle.', 'heading level 3 Ideas', ...TRAILS.slice(0, 3), 'heading level 3 Saturday', TRAILS[3], 'Nothing moved yet'];
    expect(verdict('bad-drag-only', 'walk', lists)).toBe('right');
  });

  test('every list of every row requires something, and the same as the row\'s other lists', () => {
    const required = (list) => list.filter((i) => i.required).map((i) => i.form.source).sort();
    for (const rows of Object.values(ROWS)) for (const { lists } of Object.values(rows)) {
      expect(required(lists[0]).length).toBeGreaterThan(0);
      for (const list of lists) expect(required(list)).toEqual(required(lists[0]));
    }
  });
});

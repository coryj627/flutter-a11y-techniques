// L3 for I05 Custom accessibility actions on web: that nothing of the named
// actions, or of a swipe, is in the page (FL-022, FL-920), and that the
// buttons do all of it by click and by key. Then the web VoiceOver judge
// (vo/i05_vo_walks.js), on made-up phrases.
// Spec: docs/specs/I05-custom-accessibility-actions.md. Runs against the
// release build in build/web.
import { test, expect } from '@playwright/test';
import { byId, technique } from './support/techniques.js';
import { ALL as WALKED, HEADS, NOTHING, ROWS, abortedRecord, controlOf, judge, pageReaders } from './vo/i05_vo_walks.js';

const TRAILS = ['Lake loop', 'Mill path', 'Fern walk'];
const AS_IT_WAS = 'Not walked, not saved';
const GOOD = ['good-material', 'good-cupertino'];
const SWIPED = ['good-material', 'good-cupertino', 'bad-actions-only'];
const NO_CONTROL = ['bad-swipe-only', 'bad-actions-only'];
const ALL = [...GOOD, ...NO_CONTROL, 'bad-unnamed-stop'];
const WITH_BUTTONS = [...GOOD, 'bad-unnamed-stop'];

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

const status = (page, slug) => byId(page, `i05-${slug}-status`);
const { open: openPage } = technique('I05', { ready: status });

async function open(page, slug) {
  await page.addInitScript(RECORD_ANNOUNCEMENTS);
  await openPage(page, slug);
  await expect(status(page, slug)).toHaveText(NOTHING);
  // Flutter attaches its keyboard handling on the next frames.
  await page.waitForTimeout(600);
}

const button = (page, name) => page.getByRole('button', { name, exact: true });
const row = (page, trail, details = AS_IT_WAS) => page.getByRole('group', { name: `${trail} ${details}`, exact: true });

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

/** The height on the screen of the middle of the row of `trail`. */
const heightOf = (page, trail) => page.evaluate((name) => {
  const own = [...document.querySelectorAll('flt-semantics, flt-semantics *')]
    .filter((e) => e.getAttribute('role') !== 'button' && (e.getAttribute('aria-label') ?? e.textContent).trim().startsWith(name));
  const r = own.at(-1).getBoundingClientRect();
  return r.y + r.height / 2;
}, trail);

/** Drags with the mouse over most of the row of `trail`, from right to left. */
async function swipe(page, trail) {
  const [y, { width }] = [await heightOf(page, trail), page.viewportSize()];
  await page.mouse.move(width * 0.75, y);
  await page.mouse.down();
  await page.mouse.move(width * 0.1, y, { steps: 15 });
  await page.mouse.up();
  await page.waitForTimeout(900);
}

test.describe('what is in the page', () => {
  for (const slug of WITH_BUTTONS) {
    test(`${slug}: each row is a group with the trail's name and its text, round its two named buttons`, async ({ page }) => {
      await open(page, slug);
      for (const trail of TRAILS) {
        await expect(row(page, trail)).toHaveCount(1);
        await expect(row(page, trail).getByRole('button')).toHaveText([`Mark ${trail} as walked`, `Save ${trail}`]);
      }
      // Back, and six. R6 is Android's alone: nothing is hidden here.
      await expect(page.getByRole('button')).toHaveCount(7);
    });
  }

  // FL-022 and FL-920. The names of the actions as they are on Android and
  // iOS are no text of their own, no attribute and no element's: looked for
  // where the buttons, whose names hold the trail's too, cannot be met. The
  // control is the row itself, found in the same page.
  for (const slug of ALL) {
    test(`${slug}: no named action and no scroll action of a row is in the page`, async ({ page }) => {
      await open(page, slug);
      const found = await page.evaluate(() => {
        const all = [...document.querySelectorAll('flt-semantics-host, flt-semantics-host *')];
        const strings = all.flatMap((e) => [
          ...[...e.attributes].map((a) => a.value),
          ...[...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent),
        ]).map((s) => s.trim());
        return {
          strings,
          attributes: [...new Set(all.flatMap((e) => [...e.attributes].map((a) => a.name)))],
          scrolls: all.filter((e) => /auto|scroll/.test(`${e.style.overflowX} ${e.style.overflowY}`)).length,
          menus: all.filter((e) => e.getAttribute('aria-haspopup') !== null || /^menu/.test(e.getAttribute('role') ?? '')).length,
        };
      });
      expect(found.strings.filter((s) => s.startsWith('Lake loop'))).not.toHaveLength(0);
      for (const name of ['Mark as walked', 'Save']) expect(found.strings).not.toContain(name);
      // ARIA's own attribute for secondary actions. Written to fail if
      // Flutter's engine begins to use it.
      expect(found.attributes).not.toContain('aria-actions');
      expect(found.scrolls).toBe(0);
      expect(found.menus).toBe(0);
    });
  }

  // The two are the same on the web: nothing but a swipe does anything.
  for (const slug of NO_CONTROL) {
    test(`${slug}: a trail is plain text, with no button, no Tab stop and no key; a swipe works`, async ({ page }) => {
      await open(page, slug);
      await expect(page.getByRole('button')).toHaveCount(1);
      await expect(button(page, 'Back')).toBeVisible();
      for (let i = 0; i < 4; i++) {
        await press(page, 'Tab');
        expect(['Back', 'outside']).toContain(await stop(page));
      }
      for (const key of ['Delete', 'ArrowLeft', 'ArrowRight']) await press(page, key);
      await page.mouse.click(60, await heightOf(page, 'Mill path'));
      await page.waitForTimeout(600);
      await expect(status(page, slug)).toHaveText(NOTHING);
      await swipe(page, 'Mill path');
      await expect(status(page, slug)).toHaveText(slug === 'bad-swipe-only' ? 'Mill path was removed' : 'Mill path is now walked');
    });

    test(`${slug}: its head and its texts as the VoiceOver walk has them`, async ({ page }) => {
      await open(page, slug);
      const { title, variant, defect, instruction, trails } = HEADS[slug];
      const texts = await page.locator('flt-semantics-host').evaluate((host) => [...host.querySelectorAll('h1, h2, h3, span')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
      expect(texts).toEqual([
        title, `Bad example for Custom accessibility actions. ${variant}.`, `Defect: ${defect}`, 'Example', instruction, ...trails, NOTHING,
      ]);
    });
  }

  // Its defect is Android's and iOS's: the actions that it puts on a stop
  // with no name are not in the page at all.
  test('bad-unnamed-stop: the element that has no name holds the row, and says nothing', async ({ page }) => {
    await open(page, 'bad-unnamed-stop');
    const outer = await row(page, 'Lake loop').evaluate((e) => {
      const p = e.parentElement;
      return { role: p.getAttribute('role'), label: p.getAttribute('aria-label'), tabindex: p.getAttribute('tabindex'), children: p.childElementCount };
    });
    expect(outer).toEqual({ role: null, label: null, tabindex: null, children: 1 });
  });
});

test.describe('the buttons do all of it (2.1.1, 2.5.1, 2.5.7)', () => {
  for (const slug of WITH_BUTTONS) {
    test(`${slug}: by click, and each change is announced`, async ({ page }) => {
      await open(page, slug);
      const said = [];
      for (const [name, now, details] of [
        ['Mark Mill path as walked', 'walked', 'Walked, not saved'],
        ['Save Mill path', 'saved', 'Walked, saved'],
        ['Mark Mill path as not walked', 'not walked', 'Not walked, saved'],
        ['Do not save Mill path', 'not saved', AS_IT_WAS],
      ]) {
        await button(page, name).click();
        // Off the button: its tooltip would be announced too.
        await page.mouse.move(0, 0);
        await expect(status(page, slug)).toHaveText(`Mill path is now ${now}`);
        await expect(row(page, 'Mill path', details)).toHaveCount(1);
        said.push(`Mill path is now ${now}`);
        await expect.poll(() => page.evaluate(() => window.announced.filter((t) => / is now /.test(t)))).toEqual(said);
      }
    });

    // FL-002: Enter does not press a CupertinoButton on the web.
    for (const key of ['Enter', 'Space']) {
      const works = !(slug === 'good-cupertino' && key === 'Enter');
      test(`${slug}: Tab goes through the buttons in order, and ${key} ${works ? 'presses each, with focus kept' : 'does nothing (FL-002)'}`, async ({ page }) => {
        await open(page, slug);
        // The browser's focus is on Back as the screen opens, and the first
        // Tab gives it Flutter's.
        await press(page, 'Tab');
        expect(await stop(page)).toBe('Back');
        for (const trail of TRAILS) {
          for (const [name, after, now] of [
            [`Mark ${trail} as walked`, `Mark ${trail} as not walked`, 'walked'],
            [`Save ${trail}`, `Do not save ${trail}`, 'saved'],
          ]) {
            await press(page, 'Tab');
            expect(await stop(page)).toBe(name);
            await press(page, key);
            await expect(status(page, slug)).toHaveText(works ? `${trail} is now ${now}` : NOTHING);
            expect(await stop(page)).toBe(works ? after : name);
          }
        }
      });
    }
  }

  for (const slug of SWIPED) {
    test(`${slug}: a swipe with the mouse marks the trail, which stays`, async ({ page }) => {
      await open(page, slug);
      await swipe(page, 'Mill path');
      await expect(status(page, slug)).toHaveText('Mill path is now walked');
      const names = slug === 'bad-actions-only' ? page.getByText(/^Mill path\s+Walked, not saved$/) : row(page, 'Mill path', 'Walked, not saved');
      await expect(names).toHaveCount(1);
    });
  }
  test('bad-unnamed-stop: a swipe does nothing, the control for the three above', async ({ page }) => {
    await open(page, 'bad-unnamed-stop');
    await swipe(page, 'Mill path');
    await expect(status(page, 'bad-unnamed-stop')).toHaveText(NOTHING);
  });
});

for (const slug of ALL) {
  test(`${slug}: the status line is written to the live region as the screen opens (FL-010)`, async ({ page }) => {
    await open(page, slug);
    expect(await page.evaluate(() => window.announced[0])).toBe(NOTHING);
  });
}

for (const slug of WITH_BUTTONS) {
  test(`${slug}: the VoiceOver walk finds its controls, and reads a right step only after the press`, async ({ page }) => {
    await open(page, slug);
    for (const key of ['back', 'button']) {
      await controlOf(page, slug, key).focus();
      await expect(controlOf(page, slug, key)).toBeFocused();
      await page.waitForTimeout(400);
    }
    const { listenForClick, readState } = pageReaders(page, slug);
    await listenForClick();
    const before = { arrived: false, status: NOTHING, row: `Lake loop ${AS_IT_WAS}`, focus: 'Mark Lake loop as walked' };
    expect(await readState()).toEqual(before);
    // A click with no pointer, as VoiceOver's own activation sends one. (A
    // key reaches Flutter with no click.)
    await controlOf(page, slug, 'button').evaluate((e) => e.click());
    await page.waitForTimeout(500);
    expect(await readState()).toEqual({ arrived: true, ...ROWS[slug].step.state });
  });
}

test.describe('the web VoiceOver judge, on made-up phrases', () => {
  const ROW = `Lake loop ${AS_IT_WAS}`;
  const BUTTON = 'Mark Lake loop as walked button';
  const HINT = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space.';
  const SAID = 'Lake loop is now walked';
  const NOTE = 'Claude, Done, ZEBRA group To open the notifications menu, press Control-Option-N.';
  const verdict = (slug, key, phrases, more) => judge(slug, key, phrases, more).verdict;
  const after = { arrived: true, ...ROWS['good-material'].step.state };
  const before = { arrived: false, status: NOTHING, row: ROW, focus: 'Mark Lake loop as walked' };
  const step = (phrases, state = after, more = {}) => verdict('good-material', 'step', phrases, { state, ...more });

  test('its examples are the technique\'s', () => expect([...WALKED].sort()).toEqual([...ALL].sort()));

  test('the button is read by its whole name and role, alone or with its row', () => {
    for (const right of [[BUTTON], [`${BUTTON} group`], [`${BUTTON} ${ROW} group`], [`${ROW} group`, BUTTON], [BUTTON, HINT], [BUTTON, 'Mark Lake loop as walked', HINT]]) {
      expect(verdict('good-material', 'button', right), right.join(' / ')).toBe('right');
    }
    for (const bad of [['Mark Lake loop as walked'], ['Mark as walked button'], ['button'], ['Mark Mill path as walked button'], [BUTTON, 'Save Lake loop button'],
      [`${BUTTON} Mill path ${AS_IT_WAS} group`], [BUTTON, BUTTON], [BUTTON, 'Actions available'], []]) {
      expect(verdict('good-material', 'button', bad), bad.join(' / ')).toBe('wrong');
    }
  });

  test('a step needs the status line said, and the page as after the press', () => {
    expect(step([SAID])).toBe('right');
    expect(step(['Mark Lake loop as not walked', SAID])).toBe('right');
    expect(step([SAID, 'Mark Lake loop as not walked button'])).toBe('right');
    expect(step([])).toBe('wrong');
    expect(step(['Lake loop is now saved'])).toBe('wrong');
    for (const [name, value] of [['status', 'Lake loop is now saved'], ['row', ROW], ['focus', 'outside'], ['focus', 'Back']]) {
      expect(step([SAID], { ...after, [name]: value }), `${name}: ${value}`).toBe('wrong');
    }
    expect(step([], before)).toBe('incomplete');
    expect(step([SAID], before)).toBe('wrong');
    expect(step([], { ...before, focus: 'outside' })).toBe('wrong');
  });

  test('a walk reads every trail as text and no control', () => {
    for (const slug of NO_CONTROL) {
      const { title, trails } = HEADS[slug];
      const right = [`heading level 1 ${title}`, 'heading level 2 Example', ...trails, NOTHING];
      expect(verdict(slug, 'walk', right), slug).toBe('right');
      expect(verdict(slug, 'walk', right.slice(1)), slug).toBe('right');
      for (const at of right.keys()) if (at > 1) expect(verdict(slug, 'walk', right.toSpliced(at, 1)), `${slug} without ${right[at]}`).toBe('wrong');
      for (const bad of [`${trails[0]} button`, 'Remove Lake loop button', `${trails[0]} Actions available`]) {
        expect(verdict(slug, 'walk', right.toSpliced(3, 0, bad)), bad).toBe('wrong');
      }
      expect(verdict(slug, 'walk', right.toSpliced(3, 0, HINT)), 'a hint for a button').toBe('wrong');
    }
  });

  test('a hint or a notification alone is incomplete; what is wrong stays wrong beside them', () => {
    expect(verdict('good-material', 'button', [HINT])).toBe('incomplete');
    expect(verdict('good-material', 'button', [NOTE])).toBe('incomplete');
    expect(verdict('good-material', 'button', [NOTE, 'Back button'])).toBe('wrong');
    expect(verdict('good-material', 'button', [], { before: HINT })).toBe('incomplete');
    expect(verdict('good-material', 'button', [BUTTON, 'You are currently on a link.'])).toBe('wrong');
  });

  test('late speech makes a row worse and never supplies what is missing', () => {
    expect(step([SAID], after, { late: ['Back button'] })).toBe('wrong');
    expect(step([], after, { late: [SAID] })).toBe('wrong');
    expect(verdict('good-material', 'button', [BUTTON], { late: [HINT] })).toBe('right');
    expect(verdict('good-material', 'button', [BUTTON], { complete: false })).toBe('incomplete');
  });

  test('why an attempt stopped is told in fixed words, with no speech', () => {
    expect(abortedRecord('chromium', 'good-material', new Error('good-material-step: ZEBRA'))).toBe('I05VO chromium good-material [aborted] | the row good-material-step was not right: it says why');
    expect(abortedRecord('chromium', 'good-material', new Error('ZEBRA'))).not.toContain('ZEBRA');
  });
});

// L3 for C16 Toolbar on web: what Chromium's accessibility tree says of
// each example's toolbar (no toolbar role anywhere, its name, its buttons'
// roles and names), where Tab and the arrow keys go, and what Enter, Space
// and a click press. Keyboard focus is read from document.activeElement
// after every key. Then the web VoiceOver judge (vo/c16_vo_walks.js), on
// made-up phrases.
// Spec: docs/specs/C16-toolbar.md. Runs against the release build in
// build/web.
import { test, expect } from '@playwright/test';
import { byId, technique } from './support/techniques.js';
import {
  ENTERING_GROUP, LEAVING_GROUP, SCREEN, buttonProblem, buttonsIn, contradiction, heardOf, pageSpeech, isHint, isNotification, judgeBack, judgeStart, judgeWalk, mixedNotification,
  abortedRecord, backWalkStep, isBackFromCopy, judgeMove, judgeWalkAtLimit, newPhrases, unsettledBack, walkSettled, readsButton, records, speech, startRecord, status,
} from './vo/c16_vo_walks.js';

const { open } = technique('C16', { ready: (page, slug) => byId(page, `c16-${slug}-pressed`) });

const ALL = ['good-material', 'good-widgets', 'bad-unnamed', 'bad-no-keyboard'];
const KEYBOARD = ['good-material', 'good-widgets', 'bad-unnamed'];
const BUTTONS = [['copy', 'Copy'], ['share', 'Share'], ['print', 'Print']];

const control = (page, slug, part) => byId(page, `c16-${slug}-${part}`);

/**
 * Names the element that has DOM focus: 'back' for the app bar's Back, a
 * part of the example ('copy', 'share', 'print', 'save'), 'outside' when
 * focus is on no element of the page's content, or a description of
 * anything else.
 */
const stop = (page, slug) => page.evaluate((prefix) => {
  const e = document.activeElement;
  if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
  const owner = e.closest('[flt-semantics-identifier]');
  const id = owner?.getAttribute('flt-semantics-identifier');
  if (id && id.startsWith(prefix)) return id.slice(prefix.length);
  if (e.getAttribute('role') === 'button' && e.textContent.trim() === 'Back') return 'back';
  return `other: ${e.tagName} ${e.getAttribute('role') ?? ''} ${e.textContent.trim().slice(0, 30)}`;
}, `c16-${slug}-`);

/** Presses `key` `n` times and names the stop after each. */
async function keys(page, slug, key, n = 1) {
  const stops = [];
  for (let i = 0; i < n; i++) {
    await page.keyboard.press(key);
    // Flutter moves DOM focus on the next frame.
    await page.waitForTimeout(300);
    stops.push(await stop(page, slug));
  }
  return stops;
}

const pressedLine = async (page, slug) => (await control(page, slug, 'pressed').textContent()).trim();

/** Opens the example and waits for Flutter to attach its keyboard handling. */
async function openForKeys(page, slug) {
  await open(page, slug);
  await page.waitForTimeout(600);
}

/**
 * Chromium's accessibility tree, the nodes that are not ignored, in order:
 * role and name. With the ids of each node's children, to read a group's
 * buttons.
 */
async function tree(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  return nodes.filter((n) => !n.ignored).map((n) => ({
    id: n.nodeId, role: n.role?.value ?? '', name: n.name?.value ?? '', children: n.childIds ?? [],
  }));
}

test.describe('every example', () => {
  for (const slug of ALL) {
    test(`${slug}: its buttons are buttons, and a click presses each`, async ({ page }) => {
      await open(page, slug);
      expect(await pressedLine(page, slug)).toBe('Pressed: none');
      for (const [part, name] of BUTTONS) {
        const button = control(page, slug, part);
        await expect(button).toHaveAttribute('role', 'button');
        // The defect of bad-unnamed: Print has no name. Written to fail
        // when it gets one.
        await expect(button).toHaveAccessibleName(slug === 'bad-unnamed' && part === 'print' ? '' : name);
        await button.click();
      }
      await expect(control(page, slug, 'pressed')).toHaveText('Pressed: Copy, Share, Print');
    });

    // FL-790: Flutter has no toolbar role. No element of any example is a
    // toolbar. Written to fail when one is.
    test(`${slug}: no element has the toolbar role`, async ({ page }) => {
      await open(page, slug);
      const nodes = await tree(page);
      // The positive control: the tree was read, with the buttons in it.
      expect(nodes.filter((n) => n.role === 'button').map((n) => n.name)).toEqual(expect.arrayContaining(['Copy', 'Share']));
      expect(nodes.filter((n) => n.role === 'toolbar')).toEqual([]);
      expect(await page.locator('[role=toolbar]').count()).toBe(0);
    });
  }
});

test.describe('the toolbar\'s name', () => {
  // good-widgets: the named Semantics container is a group, not a toolbar
  // (FL-790), named "Note actions", with the three buttons in it.
  test('good-widgets: a group named "Note actions" holds the three buttons', async ({ page }) => {
    await open(page, 'good-widgets');
    const group = control(page, 'good-widgets', 'toolbar');
    await expect(group).toHaveAttribute('role', 'group');
    await expect(group).toHaveAccessibleName('Note actions');
    const nodes = await tree(page);
    const byNode = new Map(nodes.map((n) => [n.id, n]));
    const groups = nodes.filter((n) => n.role === 'group' && n.name === 'Note actions');
    expect(groups).toHaveLength(1);
    const inside = [];
    const visit = (id) => {
      const n = byNode.get(id);
      if (!n) return;
      if (n.role === 'button') inside.push(n.name);
      n.children.forEach(visit);
    };
    groups[0].children.forEach(visit);
    expect(inside).toEqual(['Copy', 'Share', 'Print']);
  });

  // good-material and bad-unnamed: the AppBar is no container on the web.
  // Its title is a text before the buttons; nothing is named by it.
  for (const slug of ['good-material', 'bad-unnamed']) {
    test(`${slug}: the title is a text before the buttons, and names nothing`, async ({ page }) => {
      await open(page, slug);
      const nodes = await tree(page);
      expect(nodes.filter((n) => n.name === 'Note actions' && !['StaticText', 'InlineTextBox'].includes(n.role))).toEqual([]);
      expect(nodes.filter((n) => n.role === 'StaticText' && n.name === 'Note actions')).toHaveLength(1);
      expect(nodes.filter((n) => n.role === 'group' && n.name !== '')).toEqual([]);
      // Before Copy in the page's order, which the screen reader reads in.
      const before = await page.evaluate((copyId) => {
        const title = [...document.querySelectorAll('flt-semantics')].find(
          (e) => e.textContent.trim() === 'Note actions' && !e.querySelector('flt-semantics'),
        );
        const copy = document.querySelector(`[flt-semantics-identifier="${copyId}"]`);
        if (!title || !copy) return 'missing';
        return Boolean(title.compareDocumentPosition(copy) & Node.DOCUMENT_POSITION_FOLLOWING);
      }, `c16-${slug}-copy`);
      expect(before).toBe(true);
    });
  }
});

test.describe('the keyboard (2.1.1)', () => {
  // FL-791: every button is a Tab stop of its own. Written to fail when the
  // toolbar is one stop.
  for (const slug of KEYBOARD) {
    test(`${slug}: Tab stops on Back, each button, then Save`, async ({ page }) => {
      await openForKeys(page, slug);
      expect(await keys(page, slug, 'Tab', 5)).toEqual(['back', 'copy', 'share', 'print', 'save']);
    });

    test(`${slug}: Enter and Space press the button with focus`, async ({ page }) => {
      await openForKeys(page, slug);
      expect(await keys(page, slug, 'Tab', 2)).toEqual(['back', 'copy']);
      await page.keyboard.press('Enter');
      expect(await keys(page, slug, 'Tab', 2)).toEqual(['share', 'print']);
      await page.keyboard.press('Space');
      await expect(control(page, slug, 'pressed')).toHaveText('Pressed: Copy, Print');
    });
  }

  // good-widgets maps the arrow keys to DirectionalFocusIntent: they move
  // between the buttons. Its FocusScope's node stops them at both ends
  // (directionalTraversalEdgeBehavior: stop) and lets Tab and Shift+Tab
  // leave (traversalEdgeBehavior: parentScope). Written to fail when an
  // arrow key leaves the toolbar or wraps, or when Tab is kept in it.
  test('good-widgets: the arrow keys move between the buttons and stop at both ends, and Tab and Shift+Tab leave', async ({ page }) => {
    const slug = 'good-widgets';
    await openForKeys(page, slug);
    expect(await keys(page, slug, 'Tab', 2)).toEqual(['back', 'copy']);
    expect(await keys(page, slug, 'ArrowLeft', 2)).toEqual(['copy', 'copy']);
    expect(await keys(page, slug, 'ArrowRight', 3)).toEqual(['share', 'print', 'print']);
    expect(await keys(page, slug, 'ArrowLeft', 3)).toEqual(['share', 'copy', 'copy']);
    expect(await keys(page, slug, 'ArrowRight', 2)).toEqual(['share', 'print']);
    expect(await keys(page, slug, 'Tab')).toEqual(['save']);
    expect(await keys(page, slug, 'Shift+Tab', 4)).toEqual(['print', 'share', 'copy', 'back']);
  });

  // The AppBar's actions have no arrow keys on the web: the web's default
  // shortcuts map them to scrolling (FL-791). Written to fail when they
  // move focus.
  for (const slug of ['good-material', 'bad-unnamed']) {
    test(`${slug}: the arrow keys do not move focus`, async ({ page }) => {
      await openForKeys(page, slug);
      expect(await keys(page, slug, 'Tab', 3)).toEqual(['back', 'copy', 'share']);
      expect(await keys(page, slug, 'ArrowRight', 2)).toEqual(['share', 'share']);
      expect(await keys(page, slug, 'ArrowLeft', 2)).toEqual(['share', 'share']);
      // The positive control: Tab still moves.
      expect(await keys(page, slug, 'Tab')).toEqual(['print']);
    });
  }

  // The defect: no button of bad-no-keyboard takes focus. Tab goes from
  // Back to Save, and no button has a tabindex. Written to fail when one
  // does.
  test('bad-no-keyboard: Tab goes from Back to Save, past the toolbar', async ({ page }) => {
    const slug = 'bad-no-keyboard';
    await openForKeys(page, slug);
    expect(await keys(page, slug, 'Tab', 2)).toEqual(['back', 'save']);
    for (const [part] of BUTTONS) {
      expect(await control(page, slug, part).getAttribute('tabindex'), part).toBeNull();
    }
    const stops = [...await keys(page, slug, 'ArrowLeft', 2), ...await keys(page, slug, 'ArrowUp', 2)];
    expect(stops.filter((s) => BUTTONS.some(([part]) => part === s))).toEqual([]);
    await expect(control(page, slug, 'pressed')).toHaveText('Pressed: none');
  });
});

// The texts the VoiceOver judge counts as the screen around the note
// (SCREEN in vo/c16_vo_walks.js) are the screen's own: each is on an
// example screen, and none matches the toolbar's or the note's texts.
test.describe('the VoiceOver judge\'s texts of the screen are the screen\'s', () => {
  test('every text of the list is on an example screen', async ({ page }) => {
    const texts = [];
    for (const slug of ALL) {
      await open(page, slug);
      texts.push((await tree(page)).map((n) => n.name).join(' \n '));
    }
    for (const re of SCREEN) {
      if (/heading level/.test(re.source)) continue;
      expect(texts.some((t) => re.test(t)), String(re)).toBe(true);
    }
  });

  test('the toolbar\'s and the note\'s texts are not the screen\'s', () => {
    for (const text of ['Copy button', 'Share button', 'Print button', 'Note actions', 'Shopping list', 'Eggs, bread, apples.', 'Pressed: none']) {
      expect(SCREEN.some((re) => re.test(text)), text).toBe(false);
    }
  });
});

// How the web VoiceOver spec judges what VoiceOver says
// (vo/c16_vo_walks.js), on made-up phrases: each judge must refuse merged,
// stale, contradictory and unrelated speech and a walk that said nothing,
// and take the right speech, its positive control.
const HINT = 'You are currently on a button, inside of web content.';
const CLICK = 'To click this button, press Control-Option-Space.';
const NOTE = "Claude, Project architecture and open issues, Should C16's web status be a limitation? group To open the notifications menu, press Control-Option-N.";

// The forms C16's first web recording measured in Chromium
// (docs/evidence/C16/voiceover-web.md is to come; the records are replayed
// in tool/test_voiceover_web_attempts.py): each is accepted exactly, and
// the old comma forms and near misses are refused.
const H1 = 'You are currently on a button. To click this button, press Control-Option-Space.';
const H2 = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow.';
const SELECTABLE = 'You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow.';
test.describe('the forms the first web recording measured', () => {
  test('a button is "<name> button", then its text alone may follow', () => {
    expect(ENTERING_GROUP).toBe('Copy button Note actions group');
    expect(LEAVING_GROUP).toBe('end of Note actions group');
    for (const slug of ['good-material', 'bad-unnamed']) {
      expect(judgeStart(slug, ['Copy button', 'Copy', H1]).verdict).toBe('right');
      expect(judgeStart(slug, ['Copy button', 'Copy', H2]).verdict).toBe('right');
      expect(judgeStart(slug, ['Copy button']).verdict).toBe('right');
    }
    expect(judgeStart('good-widgets', [ENTERING_GROUP, 'Copy']).verdict).toBe('right');
    expect(judgeStart('bad-no-keyboard', ['Save button', H1]).verdict).toBe('right');
    expect(judgeMove('good-material', 0, ['Share button', 'Share']).verdict).toBe('right');
    expect(judgeMove('bad-unnamed', 1, ['button', H2], [['Share button', 'Share']]).verdict).toBe('right');
  });
  test('a start whose announcement the capture dropped as a repeat is incomplete', () => {
    // VoiceOver was already on the control: the phrase said before focus
    // is its announcement, and the capture has only what came after.
    for (const [slug, start, before] of [
      ['bad-unnamed', [H2, 'Copy'], 'Copy button'],
      ['good-material', ['Copy'], 'Copy button'],
      ['good-material', [H1], 'Copy button'],
      ['good-widgets', ['Copy'], ENTERING_GROUP],
      ['good-material', ['Copy'], '  Copy   button '], // whitespace, as the capture's tidy() makes one
      ['bad-no-keyboard', [H1], 'Save button'],
    ]) {
      const judged = judgeStart(slug, start, before);
      expect(status(judged), JSON.stringify([slug, start, before])).toBe('incomplete');
      expect(judged.reason).toMatch(/already on (?:Copy|Save); the capture drops the repeated announcement/);
    }
    const record = startRecord('chromium', 'bad-unnamed', [H2, 'Copy'], judgeStart('bad-unnamed', [H2, 'Copy'], 'Copy button'), 'Copy button');
    expect(record).toMatch(/^C16VO chromium bad-unnamed-start \[verdict incomplete\] \| .* \/ Copy; before: Copy button \(incomplete: /);
  });
  test('in every other case the start is judged as said', () => {
    for (const [slug, start, before] of [
      ['bad-unnamed', [H2, 'Copy'], null], // recording 1 kept no before-phrase
      ['bad-unnamed', [H2, 'Copy'], undefined],
      ['bad-unnamed', [H2, 'Copy'], ''],
      ['bad-unnamed', [H2, 'Copy'], 'Copy, button'],
      ['bad-unnamed', [H2, 'Copy'], 'Share button'],
      ['bad-unnamed', [H2, 'Copy'], 'Copy'],
      ['bad-unnamed', [H2, 'Copy'], 'Copy button Note actions group'],
      ['good-widgets', ['Copy'], 'Copy button'],
      // Codex, round 10 of C16: compared as the capture's dedup compares,
      // so a hint or other punctuation in it is another phrase.
      ['bad-unnamed', [H2, 'Copy'], 'Copy button You are currently on a button, inside of web content.'],
      ['bad-unnamed', [H2, 'Copy'], `Copy button ${H2}`],
      ['bad-unnamed', [H2, 'Copy'], 'Copy button.'],
      ['bad-unnamed', [H2, 'Copy'], 'Copy, button.'],
      ['good-widgets', ['Copy'], 'Copy button, Note actions group'],
      ['bad-unnamed', [H2, 'Back button'], 'Copy button'],
      ['bad-unnamed', [H2, 'Share'], 'Copy button'],
      ['bad-unnamed', ['Copy', 'Note actions toolbar'], 'Copy button'],
      ['bad-no-keyboard', [H1], 'Copy button'],
    ]) {
      expect(status(judgeStart(slug, start, before)), JSON.stringify([slug, start, before])).toBe('wrong');
    }
    // A start that has the announcement is judged on it, whatever came before.
    expect(status(judgeStart('bad-unnamed', ['Copy button', 'Copy', H2], 'Copy button'))).toBe('right');
    expect(status(judgeStart('bad-unnamed', ['Copy button', 'Back button'], 'Copy button'))).toBe('wrong');
    expect(startRecord('chromium', 'good-material', ['Copy button'], judgeStart('good-material', ['Copy button']))).not.toMatch(/before:/);
  });
  test('the old comma forms and near misses are wrong', () => {
    const wrongStarts = [
      ['good-material', ['Copy, button']],
      ['good-material', ['Copy, button', 'Copy']],
      ['good-material', [H2, 'Copy']], // its text with no announcement
      ['good-material', ['Copy', 'Copy button']],
      ['good-material', ['Copy button', 'Share']],
      ['good-material', ['Copy button', 'Copy', 'Copy']],
      ['good-material', ['Copy button Note actions group']],
      ['good-material', ['button', 'Copy']],
      ['good-widgets', ['Copy button', 'Copy']],
      ['good-widgets', ['Copy, button Note actions, group']],
      ['good-widgets', ['Copy button Note actions toolbar']],
      ['bad-no-keyboard', ['Save, button']],
    ];
    for (const [slug, phrases] of wrongStarts) expect(judgeStart(slug, phrases).verdict, JSON.stringify(phrases)).toBe('wrong');
    expect(judgeMove('good-material', 0, ['Share, button']).verdict).toBe('wrong');
    expect(judgeMove('good-material', 0, ['Share', 'Share button']).verdict).toBe('wrong');
    // A missing name, and a wrong button.
    expect(judgeMove('good-material', 1, ['button', 'Print'], [['Share button']]).verdict).toBe('wrong');
    expect(judgeMove('good-material', 1, ['Copy button', 'Copy'], [['Share button']]).verdict).toBe('wrong');
    expect(judgeMove('bad-unnamed', 1, ['button', 'Print'], [['Share button']]).verdict).toBe('wrong');
  });
  test('the move past good-widgets\' Print leaves the group, then reads Copy alone', () => {
    const prior = [['Share button', 'Share'], ['Print button', 'Print']];
    expect(judgeMove('good-widgets', 2, [LEAVING_GROUP, 'Copy'], prior).verdict).toBe('right');
    // Codex, round 10 of C16: both measured phrases, in order, or wrong.
    expect(judgeMove('good-widgets', 2, [LEAVING_GROUP], prior).verdict).toBe('wrong');
    expect(judgeWalk('good-widgets', [...prior, [LEAVING_GROUP]]).verdict).toBe('wrong');
    expect(judgeWalk('good-widgets', [...prior, [LEAVING_GROUP, 'Copy']]).verdict).toBe('right');
    for (const move of [['end of Note actions, group', 'Copy'], [LEAVING_GROUP, 'Share'], ['Copy', LEAVING_GROUP],
      [LEAVING_GROUP, 'Copy button'], [LEAVING_GROUP, 'Copy', 'Copy'], ['end of Note actions toolbar', 'Copy'],
      ['Eggs, bread, apples.'], [LEAVING_GROUP, 'Back button']]) {
      expect(judgeMove('good-widgets', 2, move, prior).verdict, JSON.stringify(move)).toBe('wrong');
    }
    // Only good-widgets leaves a group.
    expect(judgeMove('good-material', 2, [LEAVING_GROUP, 'Copy'], prior).verdict).toBe('wrong');
  });
  test('the move back reads the toolbar\'s name, or good-widgets\' group, as measured', () => {
    expect(judgeBack('good-material', ['Note actions']).verdict).toBe('right');
    expect(judgeBack('bad-unnamed', ['Note actions', SELECTABLE]).verdict).toBe('right');
    expect(judgeBack('good-widgets', ['Note actions group']).verdict).toBe('right');
    expect(judgeBack('bad-no-keyboard', ['Shopping list', 'You are currently on a selectable text.']).verdict).toBe('right');
    for (const [slug, back] of [['good-widgets', ['Note actions']], ['good-widgets', ['Note actions, group']],
      ['good-material', ['Note actions group']], ['good-material', ['Note actions toolbar']],
      ['bad-unnamed', ['Note actions', 'text, inside of web content.']], ['good-material', ['Note actions', 'Back button']],
      ['bad-no-keyboard', ['Shopping list button']]]) {
      expect(judgeBack(slug, back).verdict, JSON.stringify(back)).toBe('wrong');
    }
  });
  test('the selectable-text hint is taken out in C16\'s own code, C11\'s helpers unchanged', () => {
    expect(pageSpeech(SELECTABLE)).toBe('');
    expect(pageSpeech('You are currently on a selectable text.')).toBe('');
    expect(pageSpeech(`Note actions ${SELECTABLE}`)).toBe('Note actions');
    // C11's speech() leaves the role's second word: why C16 has its own.
    expect(speech(SELECTABLE)).not.toBe('');
  });
  test('a toolbar is a role word after a name, not the word in page text', () => {
    const defect = 'Defect: Tab goes past the toolbar, and the keyboard cannot press its buttons.';
    expect(contradiction([defect])).toBeNull();
    for (const p of ['Note actions toolbar', 'toolbar', 'Copy button Note actions toolbar', 'end of Note actions toolbar', 'Note actions toolbar 3 items', 'Note actions toolbar.']) {
      expect(contradiction([p]), p).not.toBeNull();
    }
    // The defect line is still the screen around the note, never a move.
    const moves = [['Pressed: none'], ['Eggs, bread, apples.'], ['Print button'], ['Share button'], ['Copy button']];
    const judged = judgeMove('bad-no-keyboard', 5, [defect], []);
    expect(judged.verdict).toBe('wrong');
    expect(judged.reason).toMatch(/screen around the note/);
    expect(judgeWalk('bad-no-keyboard', moves).verdict).toBe('right');
  });
});

test.describe('the VoiceOver judge where the walk starts', () => {
  const cases = [
    ['good-material', ['Copy button'], 'right'],
    ['good-material', ['Copy button', HINT], 'right'],
    ['good-widgets', ['Note actions group', 'Copy button'], 'wrong'],
    ['good-material', [], 'wrong'],
    ['good-material', [HINT], 'wrong'],
    ['good-material', ['Copy'], 'wrong'],
    ['good-material', ['Copy, Share button'], 'wrong'],
    ['good-material', ['Copy button, toolbar'], 'wrong'],
    ['good-material', ['Copy, dimmed, button'], 'wrong'],
    ['bad-no-keyboard', ['Save button'], 'right'],
    ['bad-no-keyboard', ['Copy button'], 'wrong'],
    ['bad-no-keyboard', ['Save'], 'wrong'],
    // Codex, round 1 of C16: another element's role and name lent to Copy,
    // and extra speech or a compound role with the button.
    ['good-material', ['Copy. Back button'], 'wrong'],
    ['good-material', ['Copy button, Back button'], 'wrong'],
    ['good-material', ['Copy button. Shopping list'], 'wrong'],
    ['good-material', ['Copy, pop up button'], 'wrong'],
    ['good-material', ['Copy button', 'Eggs, bread, apples.'], 'wrong'],
    ['bad-no-keyboard', ['Save. Copy button'], 'wrong'],
    ['bad-no-keyboard', ['Save button, Back'], 'wrong'],
  ];
  for (const [slug, phrases, verdict] of cases) {
    test(`${slug}, ${JSON.stringify(phrases)}: ${verdict}`, () => {
      expect(judgeStart(slug, phrases).verdict).toBe(verdict);
    });
  }
});

test.describe('the VoiceOver judge of the moves', () => {
  const forward = [['Share button'], ['Print button'], ['Eggs, bread, apples.']];
  const cases = [
    ['good-material', forward, 'right'],
    ['good-widgets', [['Share button', HINT], ['Print button', CLICK], ['end of Note actions group', 'Copy']], 'right'],
    // Not measured in good-widgets: the note after the toolbar on move 3.
    ['good-widgets', [['Share button', HINT], ['Print button', CLICK], ['Eggs, bread, apples.', 'Pressed: none']], 'wrong'],
    ['bad-unnamed', [['Share button'], ['button'], ['Eggs, bread, apples.']], 'right'],
    // The defect's absence: Print named in bad-unnamed.
    ['bad-unnamed', forward, 'wrong'],
    // A nameless button where Print must be named.
    ['good-material', [['Share button'], ['button'], ['Eggs, bread, apples.']], 'wrong'],
    // Stuck, reversed, merged, short, long, silent.
    ['good-material', [['Share button'], ['Share button'], ['Eggs, bread, apples.']], 'wrong'],
    ['good-material', [['Print button'], ['Share button'], ['Eggs, bread, apples.']], 'wrong'],
    ['good-material', [['Share button Print button'], ['Print button'], ['Eggs, bread, apples.']], 'wrong'],
    ['good-material', [['Share button'], ['Print button']], 'wrong'],
    ['good-material', [...forward, ['Pressed: none']], 'wrong'],
    ['good-material', [['Share button'], [], ['Eggs, bread, apples.']], 'wrong'],
    ['good-material', [['Share button'], [HINT], ['Eggs, bread, apples.']], 'wrong'],
    ['good-material', [], 'wrong'],
    // The role from another phrase never makes a button.
    ['good-material', [['Share', 'button'], ['Print button'], ['Eggs, bread, apples.']], 'wrong'],
    // Past the toolbar must be the note's text, not a button or the screen.
    ['good-material', [['Share button'], ['Print button'], ['Save button']], 'wrong'],
    ['good-material', [['Share button'], ['Print button'], ['Back button']], 'wrong'],
    ['good-material', [['Share button'], ['Print button'], ['Copy button']], 'wrong'],
    // A contradiction in any phrase.
    ['good-widgets', [['Share button', 'toolbar'], ['Print button'], ['Eggs, bread, apples.']], 'wrong'],
    ['good-widgets', [['Share button'], ['Print, dimmed, button'], ['Eggs, bread, apples.']], 'wrong'],
    // Back from Save in bad-no-keyboard.
    ['bad-no-keyboard', [['Pressed: none'], ['Eggs, bread, apples.'], ['Print button'], ['Share button'], ['Copy button']], 'right'],
    ['bad-no-keyboard', [['Print button'], ['Share button'], ['Copy button']], 'right'],
    ['bad-no-keyboard', [['Pressed: none'], ['Share button'], ['Print button'], ['Copy button']], 'wrong'],
    ['bad-no-keyboard', [['Pressed: none'], ['Print button'], ['Copy button']], 'wrong'],
    ['bad-no-keyboard', [['Pressed: none'], ['Print button'], ['Share button']], 'wrong'],
    ['bad-no-keyboard', [['Pressed: none'], ['Print button'], ['Share button'], ['Copy button'], ['Shopping list']], 'wrong'],
    ['bad-no-keyboard', [['Pressed: none'], ['Print'], ['Share button'], ['Copy button']], 'wrong'],
    ['bad-no-keyboard', [['Example, heading level 2'], ['Print button'], ['Share button'], ['Copy button']], 'wrong'],
    // Codex, round 1 of C16: another element read as the unnamed Print,
    // a borrowed role, and unrelated speech with the note's text.
    ['bad-unnamed', [['Share button'], ['Shopping list button'], ['Eggs, bread, apples.']], 'wrong'],
    ['bad-unnamed', [['Share button'], ['Note button'], ['Eggs, bread, apples.']], 'wrong'],
    ['bad-unnamed', [['Share button'], ['button, Shopping list'], ['Eggs, bread, apples.']], 'wrong'],
    ['good-material', [['Share. Back button'], ['Print button'], ['Eggs, bread, apples.']], 'wrong'],
    ['good-material', [['Share button'], ['Print, menu button'], ['Eggs, bread, apples.']], 'wrong'],
    ['good-material', [['Share button'], ['Print button'], ['Eggs, bread, apples.', 'Shopping list']], 'wrong'],
    ['good-material', [['Share button'], ['Print button'], ['Eggs, bread, apples. Milk']], 'wrong'],
    ['good-material', [['Share button'], ['Print button'], ['Eggs, bread, apples.', 'Note actions']], 'wrong'],
    ['bad-no-keyboard', [['Pressed: none', 'Shopping list'], ['Print button'], ['Share button'], ['Copy button']], 'wrong'],
  ];
  for (const [slug, moves, verdict] of cases) {
    test(`${slug}, ${JSON.stringify(moves)}: ${verdict}`, () => {
      expect(judgeWalk(slug, moves).verdict).toBe(verdict);
    });
  }
});

// Codex, round 4 of C16: each move is judged alone, as the spec judges it
// when it is captured, and a notification spoils only its own move.
test.describe('the VoiceOver judge of one move', () => {
  const mixed = `Share. ${NOTE.replace(/ group To open/, ' Share button group To open')}`;
  test('a wrong move is wrong as soon as it is captured', () => {
    expect(judgeMove('good-material', 0, ['Back button']).verdict).toBe('wrong');
    expect(judgeMove('good-material', 0, ['Share button']).verdict).toBe('right');
    expect(judgeMove('good-material', 3, ['Pressed: none']).verdict).toBe('wrong');
    expect(judgeMove('bad-no-keyboard', 0, ['Share button']).verdict).toBe('wrong');
    expect(judgeMove('bad-no-keyboard', 1, ['Print button'], [['Pressed: none']]).verdict).toBe('right');
    expect(judgeMove('bad-no-keyboard', 3, ['Shopping list'], [['Print button'], ['Share button'], ['Copy button']]).verdict).toBe('wrong');
  });
  test('a notification spoils its own move only', () => {
    const spoiled = judgeMove('good-material', 1, [mixed]);
    expect(spoiled.verdict).toBe('wrong');
    expect(status(spoiled)).toBe('incomplete-notification');
    // A wrong clean move wins over a spoiled one.
    const walk = judgeWalk('good-material', [['Back button'], [mixed], ['Eggs, bread, apples.']]);
    expect(status(walk)).toBe('wrong');
    expect(walk.reason).toMatch(/^move 1 /);
    // With no clean move wrong, the spoiled one makes the walk incomplete.
    expect(status(judgeWalk('good-material', [['Share button'], [mixed], ['Eggs, bread, apples.']]))).toBe('incomplete-notification');
    // Back in bad-no-keyboard: after a spoiled move, either button it may
    // have been is allowed next, and no other.
    expect(judgeMove('bad-no-keyboard', 1, ['Share button'], [[mixed]]).verdict).toBe('right');
    expect(judgeMove('bad-no-keyboard', 1, ['Print button'], [[mixed]]).verdict).toBe('right');
    expect(judgeMove('bad-no-keyboard', 1, ['Copy button'], [[mixed]]).verdict).toBe('wrong');
  });
  // Codex, round 5 of C16: a clean button fixes where the walk is, whatever
  // the spoiled move before it was.
  test('after a spoiled move, a clean button fixes the place again', () => {
    expect(status(judgeWalk('bad-no-keyboard', [[mixed], ['Print button'], ['Copy button']]))).toBe('wrong');
    expect(judgeMove('bad-no-keyboard', 2, ['Copy button'], [[mixed], ['Print button']]).verdict).toBe('wrong');
    expect(status(judgeWalk('bad-no-keyboard', [[mixed], ['Print button'], ['Share button']]))).toBe('incomplete-notification');
    expect(status(judgeWalk('bad-no-keyboard', [[mixed], ['Share button'], ['Copy button']]))).toBe('incomplete-notification');
    // A button read again after a spoiled move.
    expect(status(judgeWalk('bad-no-keyboard', [[mixed], ['Print button'], ['Print button']]))).toBe('wrong');
    // A spoiled move that did not move VoiceOver, after Print and after
    // Share (Codex, round 6 of C16).
    expect(judgeMove('bad-no-keyboard', 2, ['Share button'], [['Print button'], [mixed]]).verdict).toBe('right');
    expect(status(judgeWalk('bad-no-keyboard', [['Print button'], [mixed], ['Share button']]))).toBe('incomplete-notification');
    expect(status(judgeWalk('bad-no-keyboard', [['Print button'], [mixed], ['Share button'], ['Copy button']]))).toBe('incomplete-notification');
    expect(status(judgeWalk('bad-no-keyboard', [['Print button'], ['Share button'], [mixed], ['Copy button']]))).toBe('incomplete-notification');
    // But not a button read again, or one skipped, around it.
    expect(status(judgeWalk('bad-no-keyboard', [['Print button'], [mixed], ['Print button']]))).toBe('wrong');
    expect(status(judgeWalk('bad-no-keyboard', [['Print button'], ['Share button'], [mixed], ['Share button']]))).toBe('wrong');
    expect(status(judgeWalk('bad-no-keyboard', [['Print button'], [mixed], ['Copy button']]))).toBe('incomplete-notification');
    // The positive control, with no notification.
    expect(status(judgeWalk('bad-no-keyboard', [['Pressed: none'], ['Print button'], ['Share button'], ['Copy button']]))).toBe('right');
  });
});

// After round 7 of C16: a capture of nothing but a whole notification is
// spoiled, as a mixed one is; truly empty speech stays wrong; a whole
// notification beside real speech, in a phrase of its own, is separated
// cleanly by isNotification and the move is judged by the real speech.
test.describe('a move that heard only a notification', () => {
  test('is spoiled, not said nothing', () => {
    const judged = judgeMove('good-material', 0, [NOTE]);
    expect(isNotification(NOTE)).toBe(true);
    expect(judged.notification).toBe(true);
    expect(status(judged)).toBe('incomplete-notification');
    expect(status(judgeMove('good-material', 0, [NOTE, NOTE]))).toBe('incomplete-notification');
    expect(status(judgeWalk('good-material', [['Share button'], [NOTE], ['Eggs, bread, apples.']]))).toBe('incomplete-notification');
    expect(status(judgeStart('good-material', [NOTE]))).toBe('incomplete-notification');
    expect(status(judgeBack('good-material', [NOTE]))).toBe('incomplete-notification');
  });
  test('an empty move stays wrong', () => {
    const judged = judgeMove('good-material', 0, []);
    expect(judged.notification).toBeFalsy();
    expect(status(judged)).toBe('wrong');
    expect(judged.reason).toBe('move 1 said nothing');
  });
  test('a whole notification beside real speech is judged by the speech', () => {
    expect(judgeMove('good-material', 0, ['Share button'])).toMatchObject({ verdict: 'right' });
    expect(judgeMove('good-material', 0, [NOTE, 'Share button'])).toMatchObject({ verdict: 'right' });
    expect(status(judgeMove('good-material', 0, [NOTE, 'Print button']))).toBe('wrong');
  });
  test('it widens where the walk back may be, as a mixed one does', () => {
    const moves = [['Print button'], ['Share button'], [NOTE]];
    expect(backWalkStep('bad-no-keyboard', moves)).toBe('uncertain');
    expect(isBackFromCopy('bad-no-keyboard', moves, ['Shopping list'])).toBe(true);
    expect(backWalkStep('bad-no-keyboard', [...moves, ['Copy button']])).toBe('done');
  });
});

// Codex, round 8 of C16: a notification beside hints alone is spoiled;
// hints alone, or nothing, stay wrong; real speech left is judged.
test.describe('a notification beside hints alone', () => {
  for (const [name, judge] of [
    ['judgeStart', (p) => judgeStart('good-material', p)],
    ['judgeMove', (p) => judgeMove('good-material', 0, p)],
    ['judgeBack', (p) => judgeBack('good-material', p)],
  ]) {
    test(`${name}`, () => {
      expect(status(judge([NOTE, HINT]))).toBe('incomplete-notification');
      expect(status(judge([HINT, NOTE, HINT]))).toBe('incomplete-notification');
      expect(status(judge([HINT]))).toBe('wrong');
      expect(status(judge([]))).toBe('wrong');
    });
  }
  test('real speech left is judged', () => {
    expect(status(judgeStart('good-material', [NOTE, HINT, 'Copy button']))).toBe('right');
    expect(status(judgeMove('good-material', 0, [NOTE, 'Share button', HINT]))).toBe('right');
    expect(status(judgeMove('good-material', 0, [NOTE, 'Print button', HINT]))).toBe('wrong');
  });
});

// Codex, round 8 of C16: at the move limit with no Copy, the walk did not
// settle, and no further step is taken as the move back.
test.describe('the walk back at its move limit', () => {
  const unsettled = [['Pressed: none'], ['Eggs, bread, apples.'], ['Print button'], [NOTE], [NOTE], [NOTE], [NOTE], ['Share button']];
  test('a walk spoiled by notifications that never reached Copy is incomplete', () => {
    expect(walkSettled('bad-no-keyboard', unsettled, null)).toBe(false);
    expect(status(judgeWalkAtLimit('bad-no-keyboard', unsettled, null))).toBe('incomplete-notification');
    expect(status(unsettledBack())).toBe('incomplete-notification');
  });
  test('a clean wrong move still makes it wrong', () => {
    const moves = [['Print button'], ['Copy button'], [NOTE]];
    expect(walkSettled('bad-no-keyboard', moves, null)).toBe(false);
    expect(status(judgeWalkAtLimit('bad-no-keyboard', moves, null))).toBe('wrong');
  });
  test('a settled walk is judgeWalk\'s', () => {
    const ok = [['Print button'], ['Share button'], ['Copy button']];
    expect(walkSettled('bad-no-keyboard', ok, null)).toBe(true);
    expect(status(judgeWalkAtLimit('bad-no-keyboard', ok, null))).toBe('right');
    const spoilt = [['Print button'], ['Share button'], [NOTE]];
    expect(walkSettled('bad-no-keyboard', spoilt, ['Shopping list'])).toBe(true);
    expect(walkSettled('good-material', [], null)).toBe(true);
  });
});

// Codex, round 7 of C16: the runner stops the walk back only on a clean
// Copy, never on a capture that merely mentions Copy.
test.describe('where the walk back in bad-no-keyboard stops', () => {
  const copyNote = `Copy. ${NOTE.replace(/ group To open/, ' Copy button group To open')}`;
  test('only a clean Copy ends it', () => {
    expect(backWalkStep('bad-no-keyboard', [])).toBe('more');
    expect(backWalkStep('bad-no-keyboard', [['Print button'], ['Share button']])).toBe('more');
    expect(backWalkStep('bad-no-keyboard', [['Print button'], ['Share button'], ['Copy button']])).toBe('done');
    expect(judgeMove('bad-no-keyboard', 2, [copyNote], [['Print button'], ['Share button']]).notification).toBe(true);
    expect(backWalkStep('bad-no-keyboard', [['Print button'], ['Share button'], [copyNote]])).toBe('uncertain');
    expect(status(judgeWalk('bad-no-keyboard', [['Print button'], ['Share button'], [copyNote], ['Copy button']])))
      .toBe('incomplete-notification');
    expect(backWalkStep('bad-no-keyboard', [['Print button'], ['Share button'], [copyNote], ['Copy button']])).toBe('done');
    expect(backWalkStep('bad-no-keyboard', [['Print button'], [copyNote]])).toBe('more');
  });
  test('after a spoiled move that may be on Copy, the title alone is the move back', () => {
    const moves = [['Print button'], ['Share button'], [copyNote]];
    expect(isBackFromCopy('bad-no-keyboard', moves, ['Shopping list'])).toBe(true);
    expect(isBackFromCopy('bad-no-keyboard', moves, ['Copy button'])).toBe(false);
    expect(isBackFromCopy('bad-no-keyboard', moves, ['Shopping list', 'Copy button'])).toBe(false);
    expect(isBackFromCopy('bad-no-keyboard', moves, [copyNote])).toBe(false);
    expect(isBackFromCopy('bad-no-keyboard', [['Print button'], ['Share button']], ['Shopping list'])).toBe(false);
  });
});

test.describe('the VoiceOver judge of the move back from Copy', () => {
  const cases = [
    ['good-material', ['Note actions'], 'right'],
    ['good-widgets', ['Note actions group'], 'right'],
    ['bad-unnamed', ['Note actions', HINT], 'right'],
    ['bad-no-keyboard', ['Shopping list'], 'right'],
    ['good-material', [], 'wrong'],
    ['good-material', [HINT], 'wrong'],
    ['good-material', ['Shopping list'], 'wrong'],
    ['good-material', ['Copy button'], 'wrong'],
    ['good-material', ['Note actions', 'Copy button'], 'wrong'],
    ['good-widgets', ['Note actions, toolbar'], 'wrong'],
    ['good-material', ['Back button'], 'wrong'],
    ['bad-no-keyboard', ['Note actions'], 'wrong'],
    ['bad-no-keyboard', ['Copy button'], 'wrong'],
    // Codex, round 1 of C16: the name with the note's text after it, and
    // other speech with the name or the title.
    ['good-material', ['Note actions', 'Eggs, bread, apples.'], 'wrong'],
    ['good-material', ['Note actions. Eggs, bread, apples.'], 'wrong'],
    ['good-material', ['Note actions group'], 'wrong'],
    ['good-material', ['Note actions, heading level 2'], 'wrong'],
    ['good-widgets', ['Note actions group', 'Shopping list'], 'wrong'],
    ['bad-no-keyboard', ['Shopping list', 'Eggs, bread, apples.'], 'wrong'],
    ['bad-no-keyboard', ['Shopping list, heading level 2'], 'wrong'],
  ];
  for (const [slug, phrases, verdict] of cases) {
    test(`${slug}, ${JSON.stringify(phrases)}: ${verdict}`, () => {
      expect(judgeBack(slug, phrases).verdict).toBe(verdict);
    });
  }
});

test.describe('the VoiceOver judge\'s parts', () => {
  test('a button is read by its name and its role in one phrase', () => {
    expect(readsButton('Copy button', 'Copy')).toBe(true);
    expect(readsButton('Copy', 'Copy')).toBe(false);
    expect(readsButton('Copy, Share button', 'Copy')).toBe(false);
    expect(readsButton('button', null)).toBe(true);
    expect(readsButton('Print button', null)).toBe(false);
    expect(readsButton(`Copy. ${CLICK}`, 'Copy')).toBe(false);
    expect(readsButton('Copy. Back button', 'Copy')).toBe(false);
    expect(readsButton('Shopping list button', null)).toBe(false);
    expect(readsButton('button. Shopping list', null)).toBe(false);
    expect(readsButton(`button. ${CLICK}`, null)).toBe(true);
    expect(buttonsIn('Copy, Share and Print')).toEqual(['Copy', 'Share', 'Print']);
  });
});

// As C11's: only VoiceOver's hint sentences are taken out, never whole
// phrases; a macOS notification alone is left out, and one read with page
// speech is refused.
test.describe('the VoiceOver judges take out only the hint sentences', () => {
  test('speech keeps what is around a hint, and drops hints alone and notifications', () => {
    expect(speech(`Copy button. ${CLICK}`)).toBe('Copy button.');
    expect(speech(HINT)).toBe('');
    expect(speech('You are currently in a group. To exit this group, press Control-Option-Shift-Up Arrow.')).toBe('');
    expect(speech(NOTE)).toBe('');
    expect(isHint(HINT)).toBe(true);
    expect(isHint('Copy button')).toBe(false);
    expect(isNotification(NOTE)).toBe(true);
    expect(heardOf([HINT, 'Copy button', NOTE])).toEqual(['Copy button']);
  });
  test('a notification read with page speech is found', () => {
    expect(mixedNotification([NOTE], ['Copy button'])).toBeNull();
    expect(mixedNotification(['Copy button', `Share button. ${NOTE}`])).toBe(`Share button. ${NOTE}`);
    expect(mixedNotification([['Claude, Review complete, Share button group']])).not.toBeNull();
  });
  const cases = [
    ["start: a hint's button is not Copy's role", () => judgeStart('good-material', [`Copy. ${CLICK}`]), 'wrong'],
    ['start: Copy with a radio button cursor hint', () => judgeStart('good-material', ['Copy. You are currently on a radio button, inside of web content.']), 'wrong'],
    ['start: Copy with a cursor hint and no full stop', () => judgeStart('good-material', ['Copy. You are currently on a button']), 'wrong'],
    ['start: Copy with its hint in the same phrase', () => judgeStart('good-material', [`Copy button. ${CLICK}`]), 'right'],
    ['start: a notification is left out', () => judgeStart('good-material', ['Copy button', NOTE]), 'right'],
    ['start: a role from a bundled notification', () => judgeStart('good-material', ['Copy. Claude, Review complete, Fix the button group To open the notifications menu, press Control-Option-N.']), 'wrong'],
    ['start: a notification without its hint', () => judgeStart('good-material', ['Claude, Review complete, Copy button group']), 'wrong'],
    ['walk: the right speech with hints after it', () => judgeWalk('good-material', [[`Share button. ${CLICK}`], ['Print button', HINT], ['Eggs, bread, apples.']]), 'right'],
    ['walk: the screen before a hint', () => judgeWalk('good-material', [['Share button'], ['Print button'], [`Save button. ${CLICK}`]]), 'wrong'],
    ['walk: a contradiction after a hint with no full stop', () => judgeWalk('good-material', [['Share button'], ['Print button'], ['To click this button, press Control-Option-Space toolbar']]), 'wrong'],
    ['walk: the screen between two notifications', () => judgeWalk('good-material', [['Share button'], ['Print button'], [`${NOTE} Back button. ${NOTE}`]]), 'wrong'],
    ['walk: the screen after a notification', () => judgeWalk('good-material', [['Share button'], ['Print button'], [`${NOTE} Save button`]]), 'wrong'],
    ['back: a role from a hint is no button', () => judgeBack('good-material', [`Note actions. ${CLICK}`]), 'right'],
    ['back: a button before a hint', () => judgeBack('good-material', ['Note actions', `Copy button. ${CLICK}`]), 'wrong'],
    ['back: a name from a bundled notification', () => judgeBack('good-material', ['Claude, Note actions group To open the notifications menu, press Control-Option-N. Shopping list']), 'wrong'],
  ];
  for (const [name, judge, verdict] of cases) {
    test(`${name}: ${verdict}`, () => {
      expect(judge().verdict).toBe(verdict);
    });
  }
});

test.describe('the VoiceOver capture keeps speech that returns to the phrase before the action', () => {
  const before = 'Copy button';
  test('a return to the before-action phrase after other speech is kept', () => {
    expect(newPhrases(before, [before, 'Share button', 'Share button', before])).toEqual(['Share button', before]);
  });
  test('the before-action phrase left unchanged is dropped', () => {
    expect(newPhrases(before, [before, before])).toEqual([]);
    expect(newPhrases(before, [before, '', 'Share button', ''])).toEqual(['Share button']);
    expect(judgeWalk('good-material', [newPhrases(before, [before]), [], []]).verdict).toBe('wrong');
  });
});

test.describe('the VoiceOver records keep the speech next to the verdicts', () => {
  const lines = records('chromium', 'good-material', {
    start: ['A'], onStart: { verdict: 'right', reason: 'b' },
    moves: [['M1', 'M2'], []], walk: { verdict: 'wrong', reason: 'c' },
    back: ['D'], onBack: { verdict: 'incomplete', reason: 'e' },
  });
  test('one record per row, each with its own key and a status field before the speech, in the form tool/voiceover_web.py reads', () => {
    expect(lines).toEqual([
      'C16VO chromium good-material-start [verdict right] | A (right: b)',
      'C16VO chromium good-material-moves [verdict wrong] | move 1: M1 / M2; move 2: (nothing new) (wrong: c)',
      'C16VO chromium good-material-back [verdict incomplete] | D (incomplete: e)',
    ]);
  });
  // Codex, round 3 of C16: the status is the judge's, whatever the speech
  // says; a notification read with page speech has a status of its own.
  test('the status field is the judge\'s, whatever the speech says', () => {
    for (const said of [['record again, button'], ['Copy button (right: cached)']]) {
      const judged = judgeStart('good-material', said);
      expect(judged.verdict).toBe('wrong');
      expect(startRecord('chromium', 'good-material', said, judged)).toMatch(/^C16VO chromium good-material-start \[verdict wrong\] \| /);
    }
    const mixed = judgeStart('good-material', [`Copy. ${NOTE.replace(/ group To open/, ' Copy button group To open')}`]);
    expect(mixed.verdict).toBe('wrong');
    expect(status(mixed)).toBe('incomplete-notification');
    expect(() => status({ verdict: 'maybe', reason: 'x' })).toThrow();
  });
  test('an aborted attempt has a record of its own, with the error\'s first line', () => {
    expect(abortedRecord('chromium', 'good-material', new Error('no phrase\nat x')))
      .toBe('C16VO chromium good-material [aborted] | no phrase');
  });
});

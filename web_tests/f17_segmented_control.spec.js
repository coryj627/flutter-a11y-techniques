// L3 for F17 Segmented control on web: what Chromium's accessibility tree
// and the DOM say of each example (the group and its name, each segment's
// role, name and state), where Tab and the arrow keys go, and what Space,
// Enter and a click choose. Keyboard focus is read from
// document.activeElement after every key.
// Spec: docs/specs/F17-segmented-control.md. Runs against the release build
// in build/web.
import { test, expect } from '@playwright/test';
import { byId, technique } from './support/techniques.js';
import * as walks from './vo/f17_vo_walks.js';

const { open } = technique('F17', { ready: (page, slug) => byId(page, `f17-${slug}-chosen`) });

const VIEWS = [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']];
const STYLES = [['bold', 'Bold'], ['italic', 'Italic'], ['underline', 'Underline']];
const VIEW_BUTTONS = ['good-material', 'bad-group-unnamed'];
const STYLE_BUTTONS = ['good-multi', 'bad-icons-unnamed'];
const ALL = ['good-material', 'good-multi', 'good-cupertino', 'bad-icons-unnamed', 'bad-group-unnamed', 'bad-toggle-buttons'];

const options = (slug) => (STYLE_BUTTONS.includes(slug) ? STYLES : slug === 'bad-toggle-buttons' ? VIEWS.slice(0, 3) : VIEWS);

/**
 * The element of the segment `value`: by the identifier inside its label in
 * a SegmentedButton (it joins the segment's node), by its role and name in
 * the others, whose segments have no identifier (FL-007).
 */
function segment(page, slug, value) {
  if (VIEW_BUTTONS.includes(slug) || STYLE_BUTTONS.includes(slug)) return byId(page, `f17-${slug}-${value}`);
  const name = options(slug).find(([v]) => v === value)[1];
  const role = slug === 'bad-toggle-buttons' ? 'checkbox' : 'button';
  return page.getByRole(role, { name, exact: true });
}

const chosenLine = (page, slug) => byId(page, `f17-${slug}-chosen`);

/**
 * Names the element that has DOM focus: 'back' for the app bar's Back, a
 * segment's value, 'outside' when focus is on no element of the page's
 * content, or a description of anything else.
 */
const stop = (page, slug, opts) => page.evaluate(([prefix, opts]) => {
  const e = document.activeElement;
  if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
  const owner = e.closest('[flt-semantics-identifier]');
  const id = owner?.getAttribute('flt-semantics-identifier');
  if (id && id.startsWith(prefix) && !id.endsWith('-group')) return id.slice(prefix.length);
  const name = (e.getAttribute('aria-label') ?? e.textContent).trim();
  if (e.getAttribute('role') === 'button' && name === 'Back') return 'back';
  const found = opts.find(([, n]) => n === name);
  if (found) return found[0];
  return `other: ${e.tagName} ${e.getAttribute('role') ?? ''} ${name.slice(0, 30)}`;
}, [`f17-${slug}-`, opts]);

/** Presses `key` `n` times and names the stop after each. */
async function keys(page, slug, key, n = 1) {
  const stops = [];
  for (let i = 0; i < n; i++) {
    await page.keyboard.press(key);
    // Flutter moves DOM focus on the next frame.
    await page.waitForTimeout(300);
    stops.push(await stop(page, slug, options(slug)));
  }
  return stops;
}

/** Opens the example and waits for Flutter to attach its keyboard handling. */
async function openForKeys(page, slug) {
  await open(page, slug);
  await page.waitForTimeout(600);
}

/**
 * Chromium's accessibility tree, the nodes that are not ignored, in order:
 * role and name, with the ids of each node's children.
 */
async function tree(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  return nodes.filter((n) => !n.ignored).map((n) => ({
    id: n.nodeId, role: n.role?.value ?? '', name: n.name?.value ?? '', children: n.childIds ?? [],
  }));
}

/** The roles and names under the node `root`, depth first. */
function under(nodes, root) {
  const byNode = new Map(nodes.map((n) => [n.id, n]));
  const found = [];
  const visit = (id) => {
    const n = byNode.get(id);
    if (!n) return;
    if (['button', 'checkbox', 'radio', 'radiogroup', 'group'].includes(n.role)) found.push(`${n.role} ${n.name}`.trim());
    n.children.forEach(visit);
  };
  root.children.forEach(visit);
  return found;
}

test.describe('the group and its name', () => {
  // The label and the control in Semantics(container: true): a group named
  // by the label, holding the segments. good-cupertino's own radio group
  // sits inside it with no name (FL-046).
  for (const slug of ['good-material', 'good-multi', 'good-cupertino', 'bad-icons-unnamed', 'bad-toggle-buttons']) {
    const label = STYLE_BUTTONS.includes(slug) ? 'Text style' : 'Calendar view';
    test(`${slug}: a group named "${label}" holds the segments`, async ({ page }) => {
      await open(page, slug);
      const group = byId(page, `f17-${slug}-group`);
      await expect(group).toHaveAttribute('role', 'group');
      await expect(group).toHaveAccessibleName(label);
      const nodes = await tree(page);
      const groups = nodes.filter((n) => n.role === 'group' && n.name === label);
      expect(groups).toHaveLength(1);
      const role = slug === 'bad-toggle-buttons' ? 'checkbox' : 'button';
      const names = options(slug).map(([, n]) => (slug === 'bad-icons-unnamed' ? role : `${role} ${n}`));
      expect(under(nodes, groups[0])).toEqual([...(slug === 'good-cupertino' ? ['radiogroup'] : []), ...names]);
      // No other element bears the label.
      expect(nodes.filter((n) => n.name === label && !['StaticText', 'InlineTextBox'].includes(n.role))).toHaveLength(1);
    });
  }

  // The defect of bad-group-unnamed: no element groups the segments, and
  // "Calendar view" is a text before them that names nothing. Written to
  // fail when a named group holds them.
  test('bad-group-unnamed: no group holds the segments, and the label names nothing', async ({ page }) => {
    await open(page, 'bad-group-unnamed');
    const nodes = await tree(page);
    // The screen's own unnamed group holds the whole page; no named group
    // and no radio group are there.
    expect(nodes.filter((n) => n.role === 'radiogroup' || (n.role === 'group' && n.name !== ''))).toEqual([]);
    expect(nodes.filter((n) => n.name === 'Calendar view' && !['StaticText', 'InlineTextBox'].includes(n.role))).toEqual([]);
    expect(nodes.filter((n) => n.role === 'StaticText' && n.name === 'Calendar view')).toHaveLength(1);
    // The positive control: the tree was read, with the segments in it.
    expect(nodes.filter((n) => n.role === 'button').map((n) => n.name)).toEqual(expect.arrayContaining(['Day', 'Week']));
  });
});

test.describe('each segment: role, name and state (4.1.2)', () => {
  // A segment chosen one at a time is a button with aria-current, never a
  // radio with aria-checked (FL-680); a segment of several at once is the
  // same, aria-current (FL-201). Written to fail when a segment gets
  // another role or aria-checked, aria-pressed or aria-selected.
  for (const slug of [...VIEW_BUTTONS, ...STYLE_BUTTONS, 'good-cupertino']) {
    const on = STYLE_BUTTONS.includes(slug) ? 'italic' : 'week';
    test(`${slug}: each segment is a button with aria-current, true only on the chosen one`, async ({ page }) => {
      await open(page, slug);
      expect(await page.getByRole('radio').count()).toBe(0);
      for (const [value, name] of options(slug)) {
        const el = segment(page, slug, value);
        await expect(el).toHaveAttribute('role', 'button');
        // The defect of bad-icons-unnamed: no name. Written to fail when a
        // segment gets one.
        await expect(el).toHaveAccessibleName(slug === 'bad-icons-unnamed' ? '' : name);
        await expect(el).toHaveAttribute('aria-current', value === on ? 'true' : 'false');
        for (const attr of ['aria-checked', 'aria-pressed', 'aria-selected']) {
          expect(await el.getAttribute(attr), `${value} ${attr}`).toBeNull();
        }
      }
    });
  }

  // The defect of bad-toggle-buttons: each segment is a checkbox, the role
  // of a choice of several, for a choice of one. Written to fail when they
  // are anything else.
  test('bad-toggle-buttons: each segment is a checkbox, Week checked', async ({ page }) => {
    await open(page, 'bad-toggle-buttons');
    await expect(page.getByRole('checkbox')).toHaveCount(3);
    for (const [value, name] of options('bad-toggle-buttons')) {
      const el = segment(page, 'bad-toggle-buttons', value);
      await expect(el).toHaveAttribute('role', 'checkbox');
      await expect(el).toHaveAccessibleName(name);
      await expect(el).toHaveAttribute('aria-checked', value === 'week' ? 'true' : 'false');
    }
    expect(await page.getByRole('radio').count()).toBe(0);
  });

  for (const slug of ALL) {
    test(`${slug}: a click chooses a segment`, async ({ page }) => {
      await open(page, slug);
      if (STYLE_BUTTONS.includes(slug)) {
        await segment(page, slug, 'bold').click();
        await expect(chosenLine(page, slug)).toHaveText('Chosen: Bold, Italic');
        await expect(segment(page, slug, 'bold')).toHaveAttribute('aria-current', 'true');
        await segment(page, slug, 'italic').click();
        await expect(chosenLine(page, slug)).toHaveText('Chosen: Bold');
      } else {
        await segment(page, slug, 'day').click();
        await expect(chosenLine(page, slug)).toHaveText('Chosen: Day');
        const attr = slug === 'bad-toggle-buttons' ? 'aria-checked' : 'aria-current';
        await expect(segment(page, slug, 'day')).toHaveAttribute(attr, 'true');
        await expect(segment(page, slug, 'week')).toHaveAttribute(attr, 'false');
      }
    });
  }
});

test.describe('a disabled segment', () => {
  test('good-material: Year is disabled and takes no focus', async ({ page }) => {
    await open(page, 'good-material');
    const year = segment(page, 'good-material', 'year');
    await expect(year).toHaveAttribute('aria-disabled', 'true');
    expect(await year.getAttribute('tabindex')).toBeNull();
  });

  // FL-682: Year, in disabledChildren, is not reported as disabled: no
  // aria-disabled. It takes no focus, and a click does nothing. Written to
  // fail when it is reported disabled.
  test('good-cupertino: Year is not reported as disabled, and a click does nothing', async ({ page }) => {
    await open(page, 'good-cupertino');
    const year = segment(page, 'good-cupertino', 'year');
    await expect(year).toHaveAttribute('role', 'button');
    expect(await year.getAttribute('aria-disabled')).toBeNull();
    await expect(year).toBeEnabled();
    expect(await year.getAttribute('tabindex')).toBeNull();
    await year.click();
    await page.waitForTimeout(500);
    await expect(chosenLine(page, 'good-cupertino')).toHaveText('Chosen: Week');
    // The positive control, through the same path.
    await segment(page, 'good-cupertino', 'month').click();
    await expect(chosenLine(page, 'good-cupertino')).toHaveText('Chosen: Month');
  });
});

test.describe('the keyboard', () => {
  // A SegmentedButton: each enabled segment is a Tab stop, and the arrow
  // keys do nothing to focus or to the choice (FL-681): the web's default
  // shortcuts scroll. Space and Enter choose. Written to fail when the
  // control becomes one stop or the arrow keys move.
  for (const slug of [...VIEW_BUTTONS, ...STYLE_BUTTONS]) {
    const multi = STYLE_BUTTONS.includes(slug);
    const order = multi ? ['bold', 'italic', 'underline'] : ['day', 'week', 'month'];
    test(`${slug}: Tab stops on each segment, and the arrow keys do nothing`, async ({ page }) => {
      await openForKeys(page, slug);
      expect(await keys(page, slug, 'Tab', 4)).toEqual(['back', ...order]);
      const before = await chosenLine(page, slug).textContent();
      expect(await keys(page, slug, 'ArrowLeft', 2)).toEqual([order[2], order[2]]);
      expect(await keys(page, slug, 'ArrowRight')).toEqual([order[2]]);
      expect(await keys(page, slug, 'ArrowDown')).toEqual([order[2]]);
      expect(await chosenLine(page, slug).textContent()).toBe(before);
      // The positive control: Shift+Tab still moves.
      expect(await keys(page, slug, 'Shift+Tab')).toEqual([order[1]]);
    });

    test(`${slug}: Space and Enter choose the segment with focus`, async ({ page }) => {
      await openForKeys(page, slug);
      expect(await keys(page, slug, 'Tab', 2)).toEqual(['back', order[0]]);
      await page.keyboard.press('Space');
      await expect(chosenLine(page, slug)).toHaveText(multi ? 'Chosen: Bold, Italic' : 'Chosen: Day');
      expect(await keys(page, slug, 'Tab', 2)).toEqual([order[1], order[2]]);
      await page.keyboard.press('Enter');
      await expect(chosenLine(page, slug)).toHaveText(multi ? 'Chosen: Bold, Italic, Underline' : 'Chosen: Month');
    });
  }

  // good-cupertino: one Tab stop, on the chosen segment; the arrow keys
  // choose and go round, past Year; Space and Enter on the chosen one change
  // nothing; Shift+Tab leaves. As a radio group.
  test('good-cupertino: one Tab stop, and the arrow keys choose and go round', async ({ page }) => {
    const slug = 'good-cupertino';
    await openForKeys(page, slug);
    expect(await keys(page, slug, 'Tab', 2)).toEqual(['back', 'week']);
    expect(await keys(page, slug, 'ArrowRight')).toEqual(['month']);
    await expect(chosenLine(page, slug)).toHaveText('Chosen: Month');
    expect(await keys(page, slug, 'ArrowRight')).toEqual(['day']);
    await expect(chosenLine(page, slug)).toHaveText('Chosen: Day');
    expect(await keys(page, slug, 'ArrowLeft')).toEqual(['month']);
    expect(await keys(page, slug, 'ArrowDown')).toEqual(['day']);
    expect(await keys(page, slug, 'ArrowUp')).toEqual(['month']);
    await page.keyboard.press('Space');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    await expect(chosenLine(page, slug)).toHaveText('Chosen: Month');
    expect(await keys(page, slug, 'Shift+Tab')).toEqual(['back']);
    expect(await keys(page, slug, 'Tab')).toEqual(['month']);
  });

  test('bad-toggle-buttons: Tab stops on each segment, and Space chooses', async ({ page }) => {
    const slug = 'bad-toggle-buttons';
    await openForKeys(page, slug);
    expect(await keys(page, slug, 'Tab', 4)).toEqual(['back', 'day', 'week', 'month']);
    await page.keyboard.press('Space');
    await expect(chosenLine(page, slug)).toHaveText('Chosen: Month');
  });
});

// The judge of the VoiceOver walk (web_tests/vo/f17_vo_walks.js), on
// made-up phrases: no VoiceOver, no browser page.
test.describe('the VoiceOver judge', () => {
  // The move after the change, as F17's recordings heard it, and with
  // nothing heard.
  const live = (slug) => walks.judgeLive(slug, walks.backForms(slug));
  const notLive = (slug) => walks.judgeLive(slug, []);

  test('each place accepts its measured forms whole, and nothing more', async () => {
    for (const slug of walks.ALL) {
      const start = walks.startForms(slug);
      expect(walks.judgeStart(slug, start.slice(0, 1)).verdict, slug).toBe('right');
      expect(walks.judgeStart(slug, [`${start[0]}. You are currently on a button, inside of web content.`]).verdict, slug).toBe('right');
      // Another element's words in the same phrase.
      expect(walks.judgeStart(slug, [`${start[0]} Back button`]).verdict, slug).toBe('wrong');
      expect(walks.judgeStart(slug, []).verdict, slug).toBe('wrong');
      expect(walks.judgeBack(slug, walks.backForms(slug)).verdict, slug).toBe('right');
      expect(walks.judgeBack(slug, ['Example heading level 2']).verdict, slug).toBe('wrong');
      const moves = walks.segments(slug).map((_, k) => walks.moveForms(slug, k));
      expect(walks.judgeMoves(slug, moves).verdict, slug).toBe('right');
      // Fewer moves than segments, each right so far: incomplete; each
      // move one off, however many: wrong (a wrong move is final).
      expect(walks.judgeMoves(slug, moves.slice(0, -1)).verdict, slug).toBe('incomplete');
      expect(walks.judgeMoves(slug, moves.slice(1)).verdict, slug).toBe('wrong');
      expect(walks.judgeMoves(slug, [...moves.slice(0, -1), ['Chosen: Week']]).verdict, slug).toBe('wrong');
      // The moves one off, as the first recording's were: wrong.
      expect(walks.judgeMoves(slug, [...moves.slice(1), moves[0]]).verdict, slug).toBe('wrong');
    }
  });

  test('the chosen segment is read with its state, the others without', async () => {
    expect(walks.moveForms('good-material', 1)).toEqual(['Week current item button']);
    expect(walks.moveForms('good-material', 0)).toEqual(['Day button']);
    expect(walks.moveForms('good-material', 3)).toEqual(['Year dimmed button', 'This item is dimmed']);
    expect(walks.moveForms('good-cupertino', 3)).toEqual(['Year button']);
    expect(walks.moveForms('good-multi', 1)).toEqual(['Italic Italic', 'Italic']);
    expect(walks.judgeStart('good-multi', ['Bold button Text style group', 'Bold Bold', 'Bold']).verdict).toBe('right');
    expect(walks.judgeStart('good-multi', ['Bold button Text style group', 'Italic Italic']).verdict).toBe('wrong');
    // The tooltip's phrases come only besides the announcement with the
    // group VoiceOver enters, never in its place (Codex, F17 round 3).
    expect(walks.judgeStart('good-multi', ['Bold']).verdict).toBe('wrong');
    expect(walks.judgeStart('good-multi', ['Bold Bold', 'Bold']).verdict).toBe('wrong');
    expect(walks.judgeStart('good-multi', ['Bold button Text style group']).verdict).toBe('right');
    // A move is the name twice, then the name: the name alone is not enough.
    expect(walks.judgeMoves('good-multi', [['Bold Bold', 'Bold'], ['Italic'], ['Underline Underline', 'Underline']]).verdict)
      .toBe('wrong');
    expect(walks.judgeMoves('good-multi', [['Bold Bold'], ['Italic Italic'], ['Underline Underline']]).verdict).toBe('right');
    // bad-group-unnamed's two measured announcements are alternatives, each
    // the name and role.
    expect(walks.judgeStart('bad-group-unnamed', ['Day button']).verdict).toBe('right');
    expect(walks.judgeStart('bad-group-unnamed', ['Day button group']).verdict).toBe('right');
    expect(walks.judgeStart('bad-group-unnamed', ['group']).verdict).toBe('wrong');
    // "<name> <name>" is measured only on good-multi, whose segments are
    // named by their tooltips: wrong on any other example's first segment.
    expect(walks.judgeStart('good-material', ['Day button Calendar view group', 'Day Day']).verdict).toBe('wrong');
    expect(walks.judgeStart('good-cupertino', ['Day button Calendar view group', 'Day Day']).verdict).toBe('wrong');
    expect(walks.judgeStart('bad-icons-unnamed', ['button Text style group', 'Bold Bold']).verdict).toBe('wrong');
    expect(walks.judgeMoves('good-material', [['Day Day'], ['Week current item button'], ['Month button'],
      ['Year dimmed button']]).verdict).toBe('wrong');
    expect(walks.moveForms('bad-icons-unnamed', 1)).toEqual(['current item button']);
    expect(walks.moveForms('bad-toggle-buttons', 1)).toEqual(['Week checked checkbox']);
    expect(walks.judgeMoves('good-material', [['Day button'], ['Week button'], ['Month button'], ['Year dimmed button']]).verdict).toBe('wrong');
    // VoiceOver's hint after a disabled button, "This item is dimmed.", is
    // accepted only on a SegmentedButton's Year, where it was measured, and
    // only with Year's announcement.
    const dimmed = 'You are currently on a button. This item is dimmed.';
    for (const slug of ['good-material', 'bad-group-unnamed']) {
      expect(walks.judgeMoves(slug, [['Day button'], ['Week current item button'], ['Month button'],
        ['Year dimmed button', dimmed]]).verdict, slug).toBe('right');
      expect(walks.judgeMoves(slug, [['Day button'], ['Week current item button'], ['Month button'],
        [dimmed]]).verdict, slug).toBe('wrong');
      expect(walks.judgeMoves(slug, [['Day button'], ['Week current item button'], ['Month button'],
        ['Year dimmed button', 'This item is dimmed. Day button']]).verdict, slug).toBe('wrong');
    }
    // On an enabled segment, on good-cupertino's Year (not reported
    // disabled, FL-682), on the first segment, or on the change: wrong.
    expect(walks.judgeMoves('good-material', [['Day button', dimmed], ['Week current item button'], ['Month button'],
      ['Year dimmed button']]).verdict).toBe('wrong');
    expect(walks.judgeMoves('good-cupertino', [['Day button'], ['Week current item button'], ['Month button'],
      ['Year button', dimmed]]).verdict).toBe('wrong');
    expect(walks.judgeStart('good-material', ['Day button Calendar view group', dimmed]).verdict).toBe('wrong');
    expect(walks.judgeChange('good-material', [dimmed], 'Chosen: Day', live('good-material')).verdict).toBe('wrong');
    expect(walks.judgeChange('bad-toggle-buttons', ['checked', dimmed], 'Chosen: Day', live('bad-toggle-buttons')).verdict).toBe('wrong');
  });

  test('a radio button, a position or "dimmed" is wrong anywhere', async () => {
    for (const phrase of ['Day radio button', 'Day button 1 of 4', 'Year dimmed button']) {
      expect(walks.judgeStart('good-material', [phrase]).verdict, phrase).toBe('wrong');
    }
  });

  test('a notification spoils a capture; it is never right', async () => {
    const note = 'Claude, Done, The task finished group To open the notifications menu, press Control-Option-N.';
    const first = walks.startForms('good-material')[0];
    expect(walks.status(walks.judgeStart('good-material', [note]))).toBe('incomplete-notification');
    expect(walks.status(walks.judgeStart('good-material', [`${first} Claude, Done`]))).toBe('incomplete-notification');
    // A whole notification beside the page's speech is left out.
    expect(walks.judgeStart('good-material', [note, first]).verdict).toBe('right');
  });

  test('the change is judged only when the segment was chosen and the capture was live', async () => {
    for (const slug of walks.ALL) {
      const multi = slug === 'good-multi' || slug === 'bad-icons-unnamed';
      const chosen = multi ? 'Chosen: Bold, Italic' : 'Chosen: Day';
      const said = walks.changeForms(slug);
      expect(walks.judgeChange(slug, said, chosen, live(slug)).verdict, slug).toBe('right');
      expect(walks.judgeChange(slug, said, multi ? 'Chosen: Italic' : 'Chosen: Week', live(slug)).verdict, slug).toBe('incomplete');
      expect(walks.judgeChange(slug, said, chosen, notLive(slug)).verdict, slug).toBe('incomplete');
    }
    // Nothing is said for a segment whose state is aria-current (FL-680):
    // an announcement makes the row wrong, to be looked at again.
    expect(walks.judgeChange('good-material', ['Day current item button'], 'Chosen: Day', live('good-material')).verdict).toBe('wrong');
    expect(walks.judgeChange('good-material', ['You are currently on a button.'], 'Chosen: Day', live('good-material')).verdict).toBe('right');
    // The checkbox says "checked", the positive control.
    expect(walks.judgeChange('bad-toggle-buttons', [], 'Chosen: Day', live('bad-toggle-buttons')).verdict).toBe('wrong');
  });

  test('wrong speech stays wrong whatever follows it', async () => {
    const note = 'Claude, Done, The task finished group To open the notifications menu, press Control-Option-N.';
    const mixed = 'Day button Claude, Done';
    // A wrong phrase, then a notification read with page speech: still wrong.
    expect(walks.status(walks.judgeStart('good-material', ['Day radio button', mixed]))).toBe('wrong');
    expect(walks.status(walks.judgeMoves('good-material', [[mixed], ['Back button'], ['Month button'],
      ['Year dimmed button']]))).toBe('wrong');
    // An announced change stays wrong when the segment was not chosen or
    // the capture after it was not heard.
    expect(walks.judgeChange('good-material', ['Day current item button'], 'Chosen: Week', live('good-material')).verdict).toBe('wrong');
    expect(walks.judgeChange('good-material', ['Day current item button'], 'Chosen: Day', notLive('good-material')).verdict).toBe('wrong');
    // A capture still running: only what is already wrong counts.
    expect(walks.judgeSoFar('good-material', 'start', ['You are currently on a button.']).verdict).toBe('incomplete');
    expect(walks.judgeSoFar('good-material', 'start', ['Back button']).verdict).toBe('wrong');
    expect(walks.judgeSoFar('good-material', 'change', ['Day current item button']).verdict).toBe('wrong');
    expect(walks.status(walks.judgeSoFar('good-material', 'back', [note]))).toBe('incomplete-notification');
    expect(walks.judgeMoves('good-material', [['Day button'], ['You are currently on a button.']], { lastOpen: true }).verdict)
      .toBe('incomplete');
    expect(walks.judgeMoves('good-material', [['Day button'], ['Back button']], { lastOpen: true }).verdict).toBe('wrong');
  });

  test('the move after the change shows the capture was live only when it reads the group', async () => {
    const note = 'Claude, Done, The task finished group To open the notifications menu, press Control-Option-N.';
    for (const slug of walks.ALL) {
      expect(live(slug).verdict, slug).toBe('right');
      expect(walks.judgeLive(slug, [...walks.backForms(slug), 'You are currently on a group, inside of web content.']).verdict, slug)
        .toBe('right');
      expect(walks.judgeLive(slug, ['You are currently on a group, inside of web content.']).verdict, slug).toBe('incomplete');
      expect(walks.status(walks.judgeLive(slug, [note])), slug).toBe('incomplete-notification');
      expect(walks.judgeLive(slug, ['Example heading level 2']).verdict, slug).toBe('wrong');
    }
    const said = [];
    expect(walks.judgeChange('good-material', said, 'Chosen: Day', walks.judgeLive('good-material', [note])).verdict).not.toBe('right');
    expect(walks.judgeChange('good-material', said, 'Chosen: Day', walks.judgeLive('good-material', ['You are currently on a group.'])).verdict)
      .toBe('incomplete');
    // A wrong move after the change is wrong, whatever the line read, and
    // after a change capture that a notification spoiled: never weaker
    // than what was held (Codex, F12 round 4).
    expect(walks.judgeChange('good-material', ['Day button Claude, Done'], 'Chosen: Day',
      walks.judgeLive('good-material', ['Example heading level 2'])).verdict).toBe('wrong');
    expect(walks.status(walks.judgeChange('good-material', ['Day button Claude, Done'], 'Chosen: Day', live('good-material'))))
      .toBe('incomplete-notification');
    expect(walks.judgeChange('good-material', said, 'Chosen: Week', walks.judgeLive('good-material', ['Example heading level 2'])).verdict)
      .toBe('wrong');
  });

  test('records carry their status before the speech', async () => {
    const line = walks.record('chromium', 'good-material-start', ['x (right: y)'], { verdict: 'wrong', reason: 'z' });
    expect(line).toMatch(/^F17VO chromium good-material-start \[verdict wrong\] \| /);
    expect(walks.newPhrases('a', ['a', '', 'b', 'b', 'c'])).toEqual(['b', 'c']);
  });
});

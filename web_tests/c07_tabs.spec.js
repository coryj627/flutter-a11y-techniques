// L3 for C07 Tabs on web: what Chromium's accessibility tree and the DOM say
// of each example (the tab list, each tab's role, name and state, the
// panel), where Tab and the arrow keys go, and what Space, Enter and a click
// open. Keyboard focus is read from document.activeElement after every key.
// Spec: docs/specs/C07-tabs.md. Runs against the release build in build/web.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { byId, technique } from './support/techniques.js';
import * as walks from './vo/c07_vo_walks.js';

const { open, expectCount } = technique('C07', { countLabel: 'Activations' });

/** Each section: its id, the tab's name, and the panel's texts and button. */
const SECTIONS = {
  overview: ['Overview', 'About Fern', 'A shared garden diary.', 'Next meeting: 14 May.', 'Follow Fern'],
  activity: ['Activity', 'This week', 'Two beds were planted.', 'One tap was mended.', 'Add a note'],
  files: ['Files', 'Shared files', 'Garden plan, 2 pages.', 'Seed list, 1 page.', 'Upload a file'],
  messages: ['Messages, 3 new', 'New messages', 'Three are not read yet.', 'The newest is from Robin.', 'Write a message'],
  people: ['People', 'Members', 'Six people garden here.', 'Robin keeps the keys.', 'Invite someone'],
};
const TAB_BARS = ['good-material', 'good-scrollable-icons', 'bad-panel-merged'];
const sections = (slug) => (slug === 'good-scrollable-icons'
  ? ['overview', 'messages', 'activity', 'files', 'people'] : ['overview', 'activity', 'files']);
const shown = (id) => `Showing: ${SECTIONS[id][0].split(',')[0]}`;

/** The element of the tab `id`: a tab by its role and name, else a button by its. */
function tab(page, slug, id) {
  if (slug === 'bad-no-selected-state') return byId(page, `c07-${slug}-${id}`).locator('[role="button"]').or(byId(page, `c07-${slug}-${id}`)).last();
  return page.getByRole(TAB_BARS.includes(slug) ? 'tab' : 'button', { name: SECTIONS[id][0], exact: true });
}
const showing = (page, slug) => byId(page, `c07-${slug}-showing`);

/** Names the element with DOM focus: 'back', a section's id, 'action' (the panel's button), 'outside', or a description. */
const stop = (page, slug) => page.evaluate(([names, actions]) => {
  const e = document.activeElement;
  if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
  const name = (e.getAttribute('aria-label') ?? e.textContent).trim();
  if (e.getAttribute('role') === 'button' && name === 'Back') return 'back';
  if (names[name]) return names[name];
  if (actions.includes(name)) return 'action';
  return `other: ${e.tagName} ${e.getAttribute('role') ?? ''} ${name.slice(0, 30)}`;
}, [Object.fromEntries(sections(slug).map((id) => [SECTIONS[id][0], id])), sections(slug).map((id) => SECTIONS[id][4])]);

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

/** Opens the example and waits for Flutter to attach its keyboard handling. */
async function openForKeys(page, slug) {
  await open(page, slug);
  await page.waitForTimeout(600);
}

/** Chromium's accessibility tree: the nodes that are not ignored, in order. */
async function tree(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  const prop = (n, name) => n.properties?.find((p) => p.name === name)?.value?.value;
  return nodes.filter((n) => !n.ignored).map((n) => ({
    id: n.nodeId, role: n.role?.value ?? '', name: n.name?.value ?? '', level: prop(n, 'level'), children: n.childIds ?? [],
  }));
}

/** "role name" for what is under the node `root`, depth first; a heading with its level. Unnamed groups are left out. */
function under(nodes, root) {
  const byNode = new Map(nodes.map((n) => [n.id, n]));
  const found = [];
  const visit = (id) => {
    const n = byNode.get(id);
    if (!n) return;
    if (n.role === 'StaticText') { found.push(`text ${n.name}`); return; }
    if (n.role === 'heading') { found.push(`heading ${n.level} ${n.name}`); return; }
    if (['button', 'tab', 'tablist', 'tabpanel'].includes(n.role)) {
      found.push(`${n.role} ${n.name}`.trim());
      if (n.role === 'button' || n.role === 'tab') return;
    }
    n.children.forEach(visit);
  };
  root.children.forEach(visit);
  return found;
}

/** What lies between the node `outer` and `inner` inside it, from the outside in: 'role "name"' for each. */
function between(nodes, outer, inner) {
  const parents = new Map(nodes.flatMap((n) => n.children.map((c) => [c, n])));
  const found = [];
  for (let n = parents.get(inner.id); n?.id !== outer.id; n = parents.get(n.id)) {
    if (!n) throw new Error(`${inner.role} is not in ${outer.role} "${outer.name}"`);
    found.unshift(`${n.role} "${n.name}"`);
  }
  return found;
}

test.describe('the tab list and its tabs (4.1.2)', () => {
  for (const slug of TAB_BARS) {
    test(`${slug}: an unnamed tab list, in a group named "Project Fern", holds a tab for each section`, async ({ page }) => {
      await open(page, slug);
      const nodes = await tree(page);
      const lists = nodes.filter((n) => n.role === 'tablist');
      expect(lists).toHaveLength(1);
      // FL-851: no name. Written to fail when a TabBar's list gets one.
      expect(lists[0].name).toBe('');
      expect(under(nodes, lists[0])).toEqual(sections(slug).map((id) => `tab ${SECTIONS[id][0]}`));
      const groups = nodes.filter((n) => n.role === 'group' && n.name === 'Project Fern');
      expect(groups).toHaveLength(1);
      expect(under(nodes, groups[0])[0]).toBe('tablist');
      // What VoiceOver enters on the way to a tab, which the walk's start
      // form rests on (web_tests/vo/c07_vo_walks.js): the group, then the
      // scroll view's, with no name, then the list.
      expect(between(nodes, groups[0], lists[0])).toEqual(['group ""']);
    });

    test(`${slug}: aria-selected is true on the open tab and false on the others, and no tab has aria-controls`, async ({ page }) => {
      await open(page, slug);
      for (const on of sections(slug).slice(0, 2)) {
        await tab(page, slug, on).click();
        await expect(showing(page, slug)).toHaveText(shown(on));
        for (const id of sections(slug)) {
          const el = tab(page, slug, id);
          await expect(el).toHaveAttribute('aria-selected', id === on ? 'true' : 'false');
          expect(await el.getAttribute('aria-controls'), id).toBeNull();
        }
      }
    });
  }

  // The defect of bad-no-selected-state: nothing on any button says which
  // panel is open. A text button has no tab role either, which cannot be
  // separated here. Written to fail when a button gets a state.
  test('bad-no-selected-state: no button has a state, and there is no tab', async ({ page }) => {
    const slug = 'bad-no-selected-state';
    await open(page, slug);
    for (const id of sections(slug)) {
      const el = page.getByRole('button', { name: SECTIONS[id][0], exact: true });
      await expect(el).toHaveCount(1);
      for (const attr of ['aria-selected', 'aria-current', 'aria-pressed', 'aria-checked', 'aria-expanded']) {
        expect(await el.getAttribute(attr), `${id} ${attr}`).toBeNull();
      }
    }
    expect(await page.getByRole('tab').count()).toBe(0);
  });

  // CupertinoTabBar on the web: buttons, by their tap alone (FL-006), with
  // aria-current and no tab role (FL-854), in no tab list, and a panel that
  // is no tab panel. The place is the button's description, not its name.
  test('bad-cupertino-tab-bar: each tab is a button with aria-current and its place as the description, and nothing is a tab, a tab list or a tab panel', async ({ page }) => {
    const slug = 'bad-cupertino-tab-bar';
    await open(page, slug);
    for (const role of ['tab', 'tablist', 'tabpanel']) expect(await page.getByRole(role).count(), role).toBe(0);
    for (const [i, id] of sections(slug).entries()) {
      await expect(tab(page, slug, id)).toHaveAttribute('aria-current', id === 'overview' ? 'true' : 'false');
      await expect(tab(page, slug, id)).toHaveAttribute('aria-description', `Tab ${i + 1} of 3`);
    }
    // The panel: a named group, which ends just before the first tab.
    const nodes = await tree(page);
    const group = nodes.filter((n) => n.role === 'group' && n.name === 'Overview');
    expect(group).toHaveLength(1);
    expect(under(nodes, group[0])).toEqual(['heading 3 About Fern', 'text A shared garden diary.', 'text Next meeting: 14 May.', 'button Follow Fern']);
    // What VoiceOver enters on the way to the panel's button, which the
    // walk's start form rests on (web_tests/vo/c07_vo_walks.js): the named
    // group, then its scroll view's, with no name.
    const button = nodes.find((n) => n.role === 'button' && n.name === 'Follow Fern');
    expect(between(nodes, group[0], button)).toEqual(['group ""']);
  });

  // FL-854: opening a CupertinoTabBar's tab replaces its element, so where
  // VoiceOver's cursor then is has to be heard (web_tests/vo/c07_vo_walks.js);
  // a TabBar's keeps its own, the control. Written to fail when either
  // changes.
  for (const slug of ['good-material', 'bad-cupertino-tab-bar']) {
    const kept = slug === 'good-material';
    test(`${slug}: the element of a tab that is opened is ${kept ? 'kept' : 'replaced'}`, async ({ page }) => {
      await open(page, slug);
      const before = await tab(page, slug, 'files').elementHandle();
      await tab(page, slug, 'files').click();
      await expect(showing(page, slug)).toHaveText(shown('files'));
      await expect(tab(page, slug, 'files')).toHaveAttribute(kept ? 'aria-selected' : 'aria-current', 'true');
      expect(await before.evaluate((e) => e.isConnected)).toBe(kept);
    });
  }
});

test.describe('the panel (1.3.1)', () => {
  // bad-no-selected-state too: its one defect is its buttons.
  for (const slug of ['good-material', 'good-scrollable-icons', 'bad-no-selected-state']) {
    test(`${slug}: one tab panel, named by its tab, its heading, texts and button apart`, async ({ page }) => {
      await open(page, slug);
      for (const id of sections(slug)) {
        const [name, heading, first, second, action] = SECTIONS[id];
        await tab(page, slug, id).click();
        await expect(showing(page, slug)).toHaveText(shown(id));
        await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
        await expect(page.getByRole('tabpanel')).toHaveCount(1);
        const nodes = await tree(page);
        const panel = nodes.find((n) => n.role === 'tabpanel');
        expect(panel.name).toBe(name.split(',')[0]);
        expect(under(nodes, panel)).toEqual([`heading 3 ${heading}`, `text ${first}`, `text ${second}`, `button ${action}`]);
      }
    });
  }

  // FL-853: the name is the app's (aria-label); no aria-labelledby points at
  // the tab, and the panel itself is no Tab stop.
  test('good-material: the panel is named by aria-label, not aria-labelledby, and has no tabindex', async ({ page }) => {
    await open(page, 'good-material');
    const panel = page.getByRole('tabpanel');
    await expect(panel).toHaveAttribute('aria-label', 'Overview');
    expect(await panel.getAttribute('aria-labelledby')).toBeNull();
    expect(await panel.getAttribute('tabindex')).toBeNull();
  });

  // The defect of bad-panel-merged: the heading and the texts are the
  // panel's name, and there is no heading. Written to fail when the page's
  // parts are apart, or the panel is named by its tab.
  test('bad-panel-merged: the heading and the texts are the panel\'s name, and there is no heading', async ({ page }) => {
    const slug = 'bad-panel-merged';
    await open(page, slug);
    for (const id of sections(slug)) {
      const [, heading, first, second, action] = SECTIONS[id];
      await tab(page, slug, id).click();
      await expect(showing(page, slug)).toHaveText(shown(id));
      // The new panel first, then the old one's end: both are there while
      // the page slides, and only the old one before it starts to.
      await expect(page.getByRole('tabpanel', { name: new RegExp(`^${heading}`) })).toHaveCount(1);
      await expect(page.getByRole('tabpanel')).toHaveCount(1);
      const nodes = await tree(page);
      const panel = nodes.find((n) => n.role === 'tabpanel');
      expect(panel.name.replace(/\s+/g, ' ')).toBe(`${heading} ${first} ${second}`);
      // The panel's button, a node of its own, is the positive control.
      expect(under(nodes, panel)).toEqual([`button ${action}`]);
      expect(nodes.filter((n) => n.role === 'heading').map((n) => n.name)).not.toContain(heading);
    }
  });
});

test.describe('opening a panel', () => {
  for (const slug of [...TAB_BARS, 'bad-no-selected-state', 'bad-cupertino-tab-bar']) {
    test(`${slug}: a click on each tab opens its panel, and the panel's button works`, async ({ page }) => {
      await open(page, slug);
      for (const id of [...sections(slug)].reverse()) {
        await tab(page, slug, id).click();
        await expect(showing(page, slug)).toHaveText(shown(id));
      }
      await page.getByRole('button', { name: 'Follow Fern' }).click();
      await expectCount(page, slug, 1);
    });
  }
});

test.describe('the keyboard', () => {
  // FL-852: each tab is a Tab stop, and the arrow keys, Home and End do
  // nothing. Written to fail when the list becomes one stop, or they move.
  for (const slug of [...TAB_BARS, 'bad-no-selected-state']) {
    test(`${slug}: Tab stops on each tab, then in the panel; the arrow keys, Home and End do nothing`, async ({ page }) => {
      await openForKeys(page, slug);
      const ids = sections(slug);
      expect(await keys(page, slug, 'Tab', 2)).toEqual(['back', ids[0]]);
      for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'End', 'Home']) {
        expect(await keys(page, slug, key), key).toEqual([ids[0]]);
      }
      await expect(showing(page, slug)).toHaveText('Showing: Overview');
      // The positive control: Tab still moves.
      expect(await keys(page, slug, 'Tab', ids.length)).toEqual([...ids.slice(1), 'action']);
      await page.keyboard.press('Space');
      await expectCount(page, slug, 1);
    });

    test(`${slug}: Space and Enter open the tab with focus, and focus stays on it`, async ({ page }) => {
      await openForKeys(page, slug);
      const ids = sections(slug);
      expect(await keys(page, slug, 'Tab', 3)).toEqual(['back', ids[0], ids[1]]);
      expect(await keys(page, slug, 'Space')).toEqual([ids[1]]);
      await expect(showing(page, slug)).toHaveText(shown(ids[1]));
      expect(await keys(page, slug, 'Tab')).toEqual([ids[2]]);
      expect(await keys(page, slug, 'Enter')).toEqual([ids[2]]);
      await expect(showing(page, slug)).toHaveText(shown(ids[2]));
    });
  }

  // The defect of bad-cupertino-tab-bar (FL-854). Written to fail when a tab
  // takes focus. The panel's button, a stop, is the positive control.
  test('bad-cupertino-tab-bar: Tab never reaches a tab', async ({ page }) => {
    const slug = 'bad-cupertino-tab-bar';
    await openForKeys(page, slug);
    const stops = await keys(page, slug, 'Tab', 6);
    expect(stops.slice(0, 2)).toEqual(['back', 'action']);
    expect(stops.filter((s) => sections(slug).includes(s))).toEqual([]);
    for (const id of sections(slug)) expect(await tab(page, slug, id).getAttribute('tabindex'), id).toBeNull();
    await expect(showing(page, slug)).toHaveText('Showing: Overview');
  });
});

// The judge of the VoiceOver walk (web_tests/vo/c07_vo_walks.js), on
// made-up phrases: no VoiceOver, no browser page. The walk itself is run by
// tool/test_voiceover_web_c07.py.
test.describe('the VoiceOver judge', () => {
  const NOTE = 'Claude, Done, The task finished group To open the notifications menu, press Control-Option-N.';
  // Each example has a group.
  const HINT = 'You are currently on a group, inside of web content.';
  // As the recording has it on the last tab.
  const PLACED = 'You are currently on a tab, 3 of 3. To select this option, press Control-Option-Space.';
  const live = (slug) => walks.judgeLive(slug, walks.liveForms(slug));
  const line = (slug) => `Showing: ${walks.last(slug).name}`;
  const movesOf = (slug) => Array.from({ length: walks.tabMoves(slug) }, (_, i) => walks.moveForms(slug, i));

  test('VoiceOver\'s own help is taken out whole, whatever role it names, and page speech beside it is kept', async () => {
    const other = 'You are currently on a radio button, 3 of 5. To select this option, press Control-Option-Space. Press Control-Option-Command-Slash to bring up the more content menu.';
    const here = [HINT, PLACED, 'You are currently on a selected tab, 1 of 3.', 'You are currently in a tab panel.',
      'You are currently on a heading level 3.', 'You are currently on a selectable text.',
      'You are currently on a tab, 3 of 3. To select this option, press Control-Option-Space. Press Control-Option-Command-Slash to bring up the more content menu. To exit this web area, press Control-Option-Shift-Up Arrow.'];
    const notHere = [other, 'You are currently on a selected radio button, 1 of 4.', 'You are currently on a selectable list item.',
      'You are currently on a selectable list item, inside of web content.', 'You are currently on a button, group, inside of web content.',
      'You are currently on a heading level 2, inside of a dialog.', 'You are currently on a tab, inside of a dialog.', 'You are currently on a heading level 2.',
      'You are currently on a list, inside of web content. To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow',
      'To start interacting with the slider, press Control-Option-Shift-Down Arrow.'];
    const [form] = walks.backForms();
    for (const help of [...here, ...notHere]) {
      expect(walks.speech(help), help).toBe('');
      expect(walks.isHint(help), help).toBe(true);
      expect(walks.speech(`Back button ${help}`), help).toBe('Back button');
      expect(walks.isHint(`Back button ${help}`), help).toBe(false);
      expect(walks.judgeBack('good-material', [`Back button ${help}`]).verdict, help).toBe('wrong');
      // One that names a role no stop of the example has is wrong: with the
      // row's words, before or after them, alone, or late.
      const ours = here.includes(help);
      for (const heard of [[form, help], [help, form], [`${form} ${help}`], { phrases: [form], late: [help] }]) {
        expect(walks.judgeBack('good-material', heard).verdict, help).toBe(ours ? 'right' : 'wrong');
      }
      expect(walks.judgeBack('good-material', [help]).verdict, help).toBe(ours ? 'incomplete' : 'wrong');
      if (!ours) expect(walks.judgeBack('good-material', [help]).reason, help).toContain('names what is not here');
    }
    // At the start, before the first stop's words, it may be of where
    // VoiceOver was before; after them it is not.
    const [start] = walks.startForms('good-material');
    expect(walks.judgeStart('good-material', [other, start]).verdict).toBe('right');
    expect(walks.judgeStart('good-material', [other]).verdict).toBe('incomplete');
    expect(walks.judgeStart('good-material', [start, other]).verdict).toBe('wrong');
    for (const phrase of ['', NOTE, 'Files button']) expect(walks.isHint(phrase), phrase).toBe(false);
  });

  test('a hint names only what an example has', async () => {
    const at = (slug, role) => walks.hintFault(slug, `You are currently on a ${role}.`) === null;
    for (const slug of walks.ALL) {
      expect(at(slug, 'tab') && at(slug, 'selected tab'), slug).toBe(TAB_BARS.includes(slug));
      expect(at(slug, 'button'), slug).toBe(!TAB_BARS.includes(slug));
      expect(at(slug, 'tab panel'), slug).toBe(slug !== 'bad-cupertino-tab-bar');
      expect(at(slug, 'heading level 3'), slug).toBe(!['bad-cupertino-tab-bar', 'bad-panel-merged'].includes(slug));
      // The page's title, where the last move of bad-cupertino-tab-bar goes, and its texts.
      expect(at(slug, 'heading level 1'), slug).toBe(slug === 'bad-cupertino-tab-bar');
      expect(at(slug, 'selectable text'), slug).toBe(slug !== 'bad-panel-merged');
      for (const role of ['tab group', 'tab button', 'selected', 'text', 'list item']) expect(at(slug, role), `${slug} ${role}`).toBe(false);
    }
    expect(walks.hintFault('bad-no-selected-state', PLACED)).not.toBeNull();
    expect(walks.hintFault('bad-no-selected-state', 'To select this option, press Control-Option-Space.')).not.toBeNull();
  });

  test('each place accepts its forms whole, and nothing more', async () => {
    for (const slug of walks.ALL) {
      for (const form of walks.startForms(slug)) expect(walks.judgeStart(slug, [form, HINT]).verdict, form).toBe('right');
      expect(walks.judgeStart(slug, [`${walks.startForms(slug)[0]} Back button`]).verdict, slug).toBe('wrong');
      expect(walks.judgeStart(slug, []).verdict, slug).toBe('wrong');
      // Only the hint was caught: the reader missed the words.
      expect(walks.judgeStart(slug, [HINT]).verdict, slug).toBe('incomplete');
      const moves = movesOf(slug);
      expect(walks.judgeTabs(slug, moves).verdict, slug).toBe('right');
      expect(walks.judgeTabs(slug, moves.slice(0, -1)).verdict, slug).toBe('incomplete');
      expect(walks.judgeTabs(slug, moves.slice(1)).verdict, slug).toBe('wrong');
      expect(walks.judgeTabs(slug, [...moves, ['x']]).verdict, slug).toBe('wrong');
      // A move that heard only a hint is never right; one that heard nothing is wrong.
      expect(walks.judgeTabs(slug, [moves[0], [HINT], ...moves.slice(2)]).verdict, slug).toBe('incomplete');
      expect(walks.judgeTabs(slug, [moves[0], [], ...moves.slice(2)]).verdict, slug).toBe('wrong');
      expect(walks.judgeTabs(slug, [moves[0], [HINT], ['Back button']]).verdict, slug).toBe('wrong');
    }
  });

  test('the group\'s name is required where focus enters it, and on the way back', async () => {
    for (const slug of walks.ALL) {
      const group = slug === 'bad-cupertino-tab-bar' ? 'Overview group' : 'Project Fern group';
      for (const form of walks.startForms(slug)) {
        expect(form.endsWith(` ${group}`), form).toBe(true);
        expect(walks.judgeStart(slug, [form.slice(0, -group.length - 1)]).verdict, form).toBe('wrong');
      }
    }
    for (const slug of walks.ALL.filter((s) => walks.rows(s).includes('back'))) {
      expect(walks.backForms(slug), slug).toEqual(['Project Fern group']);
      expect(walks.judgeBack(slug, ['tab group']).verdict, slug).toBe('wrong');
    }
  });

  test('the open tab is read with its state, and a tab bar\'s tabs with their role and place', async () => {
    expect(walks.moveForms('good-material', 0)).toEqual(['Overview selected tab, 1 of 3']);
    expect(walks.moveForms('good-scrollable-icons', 1)).toEqual(['Messages, 3 new tab, 2 of 5']);
    expect(walks.moveForms('bad-no-selected-state', 0)).toEqual(['Overview button']);
    // Out of the panel, a named group, first. The place is the button's
    // description, read between its name and its state.
    expect(walks.moveForms('bad-cupertino-tab-bar', 0)).toEqual(['end of Overview group']);
    expect(walks.moveForms('bad-cupertino-tab-bar', 1)).toEqual(['Overview Tab 1 of 3 current item button']);
    expect(walks.moveForms('bad-cupertino-tab-bar', 2)).toEqual(['Activity Tab 2 of 3 button']);
    expect(walks.judgeTabs('good-material', [['Overview tab 1 of 3']]).verdict).toBe('wrong');
    expect(walks.judgeTabs('bad-no-selected-state', [['Overview selected button']]).verdict).toBe('wrong');
  });

  test('the panel is read by its parts in order, one a move, and nothing else', async () => {
    for (const slug of walks.ALL.filter((s) => walks.rows(s).includes('panel'))) {
      const parts = walks.panelParts(slug).map((p) => [p]);
      expect(parts[1], slug).toEqual(['end of Project Fern group']);
      expect(parts[2][0].endsWith(' tab panel'), slug).toBe(true);
      expect(walks.judgePanel(slug, parts).verdict, slug).toBe('right');
      expect(walks.panelEnded(slug, parts), slug).toBe(true);
      expect(walks.panelEnded(slug, parts.slice(0, -1)), slug).toBe(false);
      expect(walks.judgePanel(slug, parts.slice(0, -1)).verdict, slug).toBe('incomplete');
      expect(walks.judgePanel(slug, [parts[0], ...parts.slice(2)]).verdict, `${slug}: the group's end missing`).toBe('wrong');
      // An unnamed group, before the panel and in place of it.
      expect(walks.judgePanel(slug, [parts[0], ['group'], ...parts.slice(1)]).verdict, slug).toBe('wrong');
      expect(walks.judgePanel(slug, [parts[0], parts[1], ['group'], ...parts.slice(2)]).verdict, slug).toBe('wrong');
      expect(walks.judgePanel(slug, [parts[0], []]).verdict, slug).toBe('wrong');
      // A move that heard only a hint: the rest may follow, and the row is never right.
      for (let i = 0; i < parts.length; i++) {
        const missed = parts.map((p, k) => (k === i ? [HINT] : p));
        expect(walks.judgePanel(slug, missed).verdict, `${slug}: part ${i} missed`).toBe('incomplete');
        expect(walks.panelEnded(slug, missed.slice(0, i + 1)), slug).toBe(true);
        expect(walks.judgePanel(slug, [...missed.slice(0, i + 1), ['Back button']]).verdict, slug).toBe('wrong');
      }
    }
    const parts = walks.panelParts('good-material').map((p) => [p]);
    expect(walks.judgePanel('good-material', [...parts.slice(0, 3), ['group'], ...parts.slice(3)]).verdict).toBe('wrong');
    // The words of one part said twice in one move are still that part.
    expect(walks.judgePanel('good-material', [parts[0], parts[1], [...parts[2], ...parts[2]], ...parts.slice(3)]).verdict).toBe('right');
    // A notification may hide a part; the row is then never right.
    const spoiled = walks.judgePanel('good-material', [parts[0], [NOTE], ...parts.slice(2)]);
    expect(walks.status(spoiled)).toBe('incomplete-notification');
    expect(walks.status(walks.judgePanel('good-material', [parts[0], [NOTE], ['Back button']]))).toBe('wrong');
  });

  test('nothing is said of a tab list, or of a group with no name, at the first stop', async () => {
    for (const slug of walks.ALL) {
      const forms = walks.startForms(slug);
      expect(forms, slug).toHaveLength(1);
      const [stop, group] = forms[0].split(/ (?=Project Fern|Overview group)/);
      for (const unnamed of ['tab group', 'group', 'tab group group']) {
        expect(walks.judgeStart(slug, [`${stop} ${unnamed} ${group}`]).verdict, `${slug} ${unnamed}`).toBe('wrong');
      }
    }
  });

  test('the change is judged only when the tab opened and the capture was live', async () => {
    for (const slug of walks.ALL) {
      const said = walks.changeForms(slug).slice(0, 1);
      const judge = (phrases, showing, after) => walks.judgeChange(slug, phrases, showing, after, { baseline: HINT }).verdict;
      expect(judge(said, line(slug), live(slug)), slug).toBe('right');
      expect(judge(said, line(slug), walks.judgeLive(slug, [HINT])), slug).toBe('incomplete');
      expect(judge(said, line(slug), walks.judgeLive(slug, ['Back button'])), slug).toBe('wrong');
      expect(judge(['Back button'], 'Showing: Overview', null), slug).toBe('wrong');
      // Nothing said and nothing opened: the press may not have arrived.
      expect(judge([], 'Showing: Overview', live(slug)), slug).toBe('incomplete');
      for (const unread of [null, '']) expect(judge(said, unread, live(slug)), slug).toBe('incomplete');
    }
    // Only bad-no-selected-state's change may, and must, say nothing.
    for (const slug of walks.ALL) {
      const silent = (after, said = [], baseline = HINT) => walks.judgeChange(slug, said, line(slug), after, { baseline }).verdict;
      const mute = slug === 'bad-no-selected-state';
      expect(silent(live(slug)), slug).toBe(mute ? 'right' : 'wrong');
      expect(silent(live(slug), { phrases: [], late: walks.changeForms(slug) }), slug).toBe(mute ? 'right' : 'wrong');
      expect(silent(live(slug), [HINT]), slug).toBe(mute ? 'right' : 'incomplete');
      expect(silent(walks.judgeLive(slug, [HINT])), slug).toBe('incomplete');
      expect(silent(live(slug), [], 'Files button'), slug).toBe(mute ? 'incomplete' : 'wrong');
      expect(silent(live(slug), ['Back button']), slug).toBe('wrong');
      // The whole tab again, with its state, was not heard.
      expect(silent(live(slug), [walks.tabForm(slug, walks.tabs(slug).length - 1, true)]), slug).toBe('wrong');
    }
    expect(walks.judgeChange('bad-no-selected-state', ['selected'], line('bad-no-selected-state'), live('bad-no-selected-state')).verdict).toBe('wrong');
  });

  test('in bad-cupertino-tab-bar VoiceOver has no action for the tab, and is then no longer on the bar', async () => {
    const slug = 'bad-cupertino-tab-bar';
    const said = ['no action available button'];
    const after = ['heading level 1 CupertinoTabBar and the keyboard'];
    const judge = (phrases, showing, move) => walks.status(walks.judgeChange(slug, phrases, showing, walks.judgeLive(slug, move), { baseline: HINT }));
    expect(judge(said, line(slug), after)).toBe('right');
    expect(judge(['selected'], line(slug), after)).toBe('wrong');
    expect(judge(said, line(slug), ['Activity Tab 2 of 3 button'])).toBe('wrong');
    // No announcement of a change: with nothing opened, the press did nothing.
    expect(judge(said, 'Showing: Overview', after)).toBe('incomplete');
    expect(judge(said, 'Showing: Activity', after)).toBe('wrong');
    expect(judge([NOTE], line(slug), after)).toBe('incomplete-notification');
    expect(judge(said, line(slug), [NOTE])).toBe('incomplete-notification');
  });

  test('a line that names another section, or "selected" with nothing opened, is wrong before anything incomplete', async () => {
    for (const slug of walks.ALL) {
      const other = walks.tabs(slug)[1].split(',')[0];
      const said = walks.changeForms(slug);
      for (const phrases of [said.slice(0, 1), [], [NOTE]]) {
        expect(walks.status(walks.judgeChange(slug, phrases, `Showing: ${other}`, null, { baseline: HINT })), slug).toBe('wrong');
      }
      for (const form of TAB_BARS.includes(slug) ? said : []) {
        for (const phrases of [[form], [form, NOTE], [`${form} Claude, Done`, form]]) {
          expect(walks.status(walks.judgeChange(slug, phrases, 'Showing: Overview', null, { baseline: HINT })), slug).toBe('wrong');
        }
      }
    }
  });

  test('silence is told from a repeat only after VoiceOver\'s own hint, or an empty read', async () => {
    const slug = 'bad-no-selected-state';
    const judge = (phrases, baseline) => walks.judgeChange(slug, phrases, line(slug), live(slug), { baseline });
    for (const baseline of [PLACED, HINT, '']) expect(judge([], baseline).verdict, `after "${baseline}"`).toBe('right');
    for (const baseline of ['Files button', NOTE, undefined, null]) {
      expect(judge([], baseline).verdict, `after "${baseline}"`).toBe('incomplete');
    }
    expect(judge([], 'Files button').reason).toContain('a repeat could not be told from silence');
    for (const baseline of ['Files button', '']) expect(judge(['Files button'], baseline).verdict).toBe('wrong');
  });

  test('what is said after a capture ended makes its row worse, and never supplies what it missed', async () => {
    const slug = 'good-material';
    const [form] = walks.startForms(slug);
    const late = (phrases, ...more) => ({ phrases, late: more });
    expect(walks.judgeStart(slug, late([form], HINT, NOTE)).verdict).toBe('right');
    expect(walks.judgeStart(slug, late([form], 'Back button')).verdict).toBe('wrong');
    expect(walks.judgeStart(slug, late([HINT], form)).verdict).toBe('incomplete');
    expect(walks.judgeStart(slug, late([], form)).verdict).toBe('wrong');
    expect(walks.status(walks.judgeStart(slug, late([form], `${form} Claude, Done`)))).toBe('incomplete-notification');
    const moves = movesOf(slug);
    expect(walks.judgeTabs(slug, [...moves.slice(0, -1), late(moves.at(-1), HINT)]).verdict).toBe('right');
    expect(walks.judgeTabs(slug, [...moves.slice(0, -1), late(moves.at(-1), 'Back button')]).verdict).toBe('wrong');
    const parts = walks.panelParts(slug).map((p) => [p]);
    expect(walks.judgePanel(slug, [...parts.slice(0, -1), late(parts.at(-1), HINT)]).verdict).toBe('right');
    expect(walks.judgePanel(slug, [...parts.slice(0, -1), late(parts.at(-1), 'Back button')]).verdict).toBe('wrong');
    // The next part before the move to it, or an earlier one again.
    expect(walks.judgePanel(slug, [late(parts[0], ...parts[1]), ...parts.slice(1)]).verdict).toBe('wrong');
    expect(walks.judgePanel(slug, [parts[0], late(parts[1], ...parts[0]), ...parts.slice(2)]).verdict).toBe('wrong');
    // The part a move missed, said late: the row stays incomplete.
    expect(walks.judgePanel(slug, [parts[0], late([HINT], ...parts[1]), ...parts.slice(2)]).verdict).toBe('incomplete');
    const change = (heard, after = live(slug)) => walks.judgeChange(slug, heard, line(slug), after, { baseline: HINT }).verdict;
    expect(change(late(['selected'], HINT))).toBe('right');
    expect(change(late(['selected'], 'Back button'))).toBe('wrong');
    expect(change(late([], 'Back button'))).toBe('wrong');
    expect(change(late(['selected']), walks.judgeLive(slug, late(walks.liveForms(slug), 'Back button')))).toBe('wrong');
    const bad = 'bad-no-selected-state';
    expect(walks.judgeChange(bad, late([], 'selected'), line(bad), live(bad), { baseline: HINT }).verdict).toBe('wrong');
  });

  test('a capture that ended wrong stays wrong, whatever is said after it', async () => {
    for (const slug of walks.ALL) {
      const [form] = walks.startForms(slug);
      const kinds = [[NOTE], [`${form} Claude, Done`], [HINT], [form]];
      for (const said of kinds) {
        const silent = { phrases: [], late: said };
        expect(walks.status(walks.judgeStart(slug, silent)), `${slug} ${said}`).toBe('wrong');
        const moves = movesOf(slug);
        expect(walks.status(walks.judgeTabs(slug, [moves[0], silent, ...moves.slice(2)])), `${slug} ${said}`).toBe('wrong');
        if (!walks.rows(slug).includes('panel')) continue;
        expect(walks.status(walks.judgeBack(slug, silent)), `${slug} ${said}`).toBe('wrong');
        const parts = walks.panelParts(slug).map((p) => [p]);
        expect(walks.status(walks.judgePanel(slug, [parts[0], silent])), `${slug} ${said}`).toBe('wrong');
      }
    }
  });

  test('a notification spoils a capture, and never hides wrong speech', async () => {
    const first = walks.startForms('good-material')[0];
    expect(walks.status(walks.judgeStart('good-material', [NOTE]))).toBe('incomplete-notification');
    expect(walks.status(walks.judgeStart('good-material', [`${first} Claude, Done`]))).toBe('incomplete-notification');
    expect(walks.judgeStart('good-material', [NOTE, first]).verdict).toBe('right');
    expect(walks.status(walks.judgeStart('good-material', ['Back button', `${first} Claude, Done`]))).toBe('wrong');
  });

  test('the recording, judged again, comes out as recorded', async () => {
    const text = readFileSync(new URL('../docs/evidence/C07/voiceover-web.md', import.meta.url), 'utf8');
    const heard = (cell) => {
      const phrases = cell === '(nothing new)' ? [] : cell.split(' / ');
      return { phrases: phrases.filter((p) => !p.startsWith('later: ')), late: phrases.filter((p) => p.startsWith('later: ')).map((p) => p.slice(7)) };
    };
    const again = [];
    for (const [, key, cell] of text.matchAll(/^\| `([a-z0-9-]+)` \| (.*) \|$/gm)) {
      const [, slug, row] = /^(.*)-([a-z]+)$/.exec(key);
      const [, spoken, verdict, reason] = /^(.*?) \((right|wrong|incomplete): (.*)\)$/.exec(cell);
      const moves = () => spoken.split('; ').map((m) => heard(m.replace(/^move \d+: /, '')));
      let judged;
      if (row === 'change') {
        const [, said, showing, after] = /^(.*); then (.*); a move after: (.*)$/.exec(spoken);
        // The last phrase before the change, in the tabs' row.
        const before = new RegExp(`${slug}-tabs\` \\| (.*) \\(right`).exec(text)[1].split(' / ').at(-1).replace('later: ', '');
        judged = walks.judgeChange(slug, heard(said), showing, walks.judgeLive(slug, heard(after)), { baseline: before });
      } else {
        judged = { start: () => walks.judgeStart(slug, heard(spoken)), back: () => walks.judgeBack(slug, heard(spoken)),
          tabs: () => walks.judgeTabs(slug, moves()), panel: () => walks.judgePanel(slug, moves()) }[row]();
      }
      again.push(key);
      expect(judged.verdict, key).toBe(verdict);
      // Recorded before that change was judged.
      if (key !== 'bad-cupertino-tab-bar-change') expect(judged.reason, key).toBe(reason);
    }
    expect(again).toEqual(walks.ALL.flatMap((slug) => walks.rows(slug).map((row) => `${slug}-${row}`)));
  });
});

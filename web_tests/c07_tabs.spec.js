// L3 for C07 Tabs on web: what Chromium's accessibility tree and the DOM say
// of each example (the tab list, each tab's role, name and state, the
// panel), where Tab and the arrow keys go, and what Space, Enter and a click
// open. Keyboard focus is read from document.activeElement after every key.
// Spec: docs/specs/C07-tabs.md. Runs against the release build in build/web.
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
  // aria-current and no tab role (FL-854).
  test('bad-cupertino-tab-bar: each tab is a button with aria-current, and there is no tab role', async ({ page }) => {
    const slug = 'bad-cupertino-tab-bar';
    await open(page, slug);
    expect(await page.getByRole('tab').count()).toBe(0);
    for (const id of sections(slug)) {
      await expect(tab(page, slug, id)).toHaveAttribute('aria-current', id === 'overview' ? 'true' : 'false');
    }
  });
});

test.describe('the panel (1.3.1)', () => {
  for (const slug of ['good-material', 'good-scrollable-icons']) {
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
// made-up phrases: no VoiceOver, no browser page.
test.describe('the VoiceOver judge', () => {
  const NOTE = 'Claude, Done, The task finished group To open the notifications menu, press Control-Option-N.';
  const HINT = 'You are currently on a tab, inside of web content.';
  const live = (slug) => walks.judgeLive(slug, walks.liveForms(slug));
  const line = (slug) => `Showing: ${walks.last(slug).name}`;

  test('each place accepts its forms whole, and nothing more', async () => {
    for (const slug of walks.ALL) {
      for (const form of walks.startForms(slug)) expect(walks.judgeStart(slug, [form, HINT]).verdict, form).toBe('right');
      expect(walks.judgeStart(slug, [`${walks.startForms(slug)[0]} Back button`]).verdict, slug).toBe('wrong');
      expect(walks.judgeStart(slug, []).verdict, slug).toBe('wrong');
      expect(walks.judgeStart(slug, [HINT]).verdict, slug).toBe('wrong');
      const moves = walks.tabs(slug).map((_, i) => walks.moveForms(slug, i));
      expect(walks.judgeTabs(slug, moves).verdict, slug).toBe('right');
      expect(walks.judgeTabs(slug, moves.slice(0, -1)).verdict, slug).toBe('incomplete');
      expect(walks.judgeTabs(slug, moves.slice(1)).verdict, slug).toBe('wrong');
      expect(walks.judgeTabs(slug, [...moves, ['x']]).verdict, slug).toBe('wrong');
    }
  });

  test('the open tab is read with its state, and a tab bar\'s tabs with their role and place', async () => {
    expect(walks.moveForms('good-material', 0)).toEqual(['Overview selected tab 1 of 3']);
    expect(walks.moveForms('good-scrollable-icons', 1)).toEqual(['Messages, 3 new tab 2 of 5']);
    expect(walks.moveForms('bad-no-selected-state', 0)).toEqual(['Overview button']);
    expect(walks.moveForms('bad-cupertino-tab-bar', 0)).toEqual(['Overview current item button']);
    expect(walks.judgeTabs('good-material', [['Overview tab 1 of 3']]).verdict).toBe('wrong');
    expect(walks.judgeTabs('bad-no-selected-state', [['Overview selected button']]).verdict).toBe('wrong');
  });

  test('the panel is read by its parts in order; an unnamed group never stands in for one', async () => {
    for (const slug of walks.ALL.filter((s) => walks.rows(s).includes('panel'))) {
      const parts = walks.panelParts(slug).map((p) => [p]);
      expect(walks.judgePanel(slug, parts).verdict, slug).toBe('right');
      expect(walks.panelDone(slug, parts), slug).toBe(true);
      expect(walks.judgePanel(slug, parts.slice(0, -1)).verdict, slug).toBe('incomplete');
      expect(walks.judgePanel(slug, [parts[0], ...parts.slice(2), ['Back button']]).verdict, slug).toBe('wrong');
      // The group before the panel, in place of it, and in place of every part.
      expect(walks.judgePanel(slug, [parts[0], ['group'], ...parts.slice(1)]).verdict, slug).toBe('wrong');
      expect(walks.judgePanel(slug, [...parts.slice(0, 1), ...Array(6).fill(['group'])]).verdict, slug).toBe('wrong');
      expect(walks.judgePanel(slug, [parts[0], []]).verdict, slug).toBe('wrong');
    }
    const parts = walks.panelParts('good-material').map((p) => [p]);
    expect(walks.judgePanel('good-material', [...parts.slice(0, 2), ['group'], ...parts.slice(2)]).verdict).toBe('right');
    expect(walks.judgePanel('good-material', [...parts.slice(0, 2), ...Array(5).fill(['group'])]).verdict).toBe('wrong');
    // A notification may hide a part; the row is then never right.
    const spoiled = walks.judgePanel('good-material', [parts[0], [NOTE], ...parts.slice(2)]);
    expect(walks.status(spoiled)).toBe('incomplete-notification');
    expect(walks.status(walks.judgePanel('good-material', [parts[0], [NOTE], ['Back button']]))).toBe('wrong');
  });

  test('the change is judged only when the tab opened and the capture was live', async () => {
    for (const slug of walks.ALL) {
      const said = walks.changeForms(slug).slice(0, 1);
      expect(walks.judgeChange(slug, said, line(slug), live(slug)).verdict, slug).toBe('right');
      expect(walks.judgeChange(slug, said, 'Showing: Overview', live(slug)).verdict, slug).toBe('incomplete');
      expect(walks.judgeChange(slug, said, line(slug), walks.judgeLive(slug, [HINT])).verdict, slug).toBe('incomplete');
      expect(walks.judgeChange(slug, said, line(slug), walks.judgeLive(slug, ['Back button'])).verdict, slug).toBe('wrong');
      expect(walks.judgeChange(slug, ['Back button'], 'Showing: Overview', null).verdict, slug).toBe('wrong');
    }
    expect(walks.judgeChange('good-material', [], line('good-material'), live('good-material')).verdict).toBe('wrong');
    expect(walks.judgeChange('bad-no-selected-state', ['selected'], line('bad-no-selected-state'), live('bad-no-selected-state')).verdict).toBe('wrong');
  });

  test('a notification spoils a capture, and never hides wrong speech', async () => {
    const first = walks.startForms('good-material')[0];
    expect(walks.status(walks.judgeStart('good-material', [NOTE]))).toBe('incomplete-notification');
    expect(walks.status(walks.judgeStart('good-material', [`${first} Claude, Done`]))).toBe('incomplete-notification');
    expect(walks.judgeStart('good-material', [NOTE, first]).verdict).toBe('right');
    expect(walks.status(walks.judgeStart('good-material', ['Back button', `${first} Claude, Done`]))).toBe('wrong');
  });
});

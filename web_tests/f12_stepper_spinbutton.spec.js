// L3 for F12 Stepper / spinbutton on web: what Chromium's accessibility
// tree says of each example (two buttons and a text box or a text, never a
// spinbutton or a slider, no aria-valuemin or aria-valuemax), the field's
// value in the page, the keys, where DOM focus goes when a step button is
// disabled at its limit, and what Flutter writes to its live region
// elements. Keyboard focus is read from document.activeElement after every
// key. Then the web VoiceOver judge (vo/f12_vo_walks.js), on made-up
// phrases.
// Spec: docs/specs/F12-stepper-spinbutton.md. Runs against the release
// build in build/web.
import { test, expect } from '@playwright/test';
import { byId, technique } from './support/techniques.js';
import {
  abortedRecord, captureHeld, holdStep, judgeButton, judgeStep, judgeStepFocus, judgeStepSpeech, recordStep, status,
} from './vo/f12_vo_walks.js';

// Every write to Flutter's live region elements from the moment the page
// loads, the opening one included (FL-010): an observer on the document
// that reads both elements whenever anything changes.
const RECORD_ANNOUNCEMENTS = () => {
  window.announced = [];
  const last = { polite: '', assertive: '' };
  const read = () => {
    for (const politeness of ['polite', 'assertive']) {
      const element = document.querySelector(`flt-announcement-${politeness}`);
      if (!element) continue;
      const text = element.textContent.replace(/\u00a0/g, ' ').trim();
      if (text !== last[politeness]) {
        last[politeness] = text;
        window.announced.push({ politeness, text, at: performance.now() });
      }
    }
  };
  new MutationObserver(read).observe(document, { childList: true, characterData: true, subtree: true });
};

const { open: openPage } = technique('F12', { ready: (page, slug) => byId(page, `f12-${slug}-up`) });

async function open(page, slug) {
  await page.addInitScript(RECORD_ANNOUNCEMENTS);
  await openPage(page, slug);
  // Flutter attaches its keyboard handling on the next frames.
  await page.waitForTimeout(600);
}

const ALL = ['good-material', 'good-cupertino', 'good-live-value', 'bad-unnamed-buttons', 'bad-silent-value'];
const FIELDS = ['good-material', 'good-cupertino', 'bad-unnamed-buttons'];
const VALUES = ['good-live-value', 'bad-silent-value'];
const NAMES = {
  'good-material': ['Decrease quantity', 'Increase quantity'],
  'good-cupertino': ['Decrease quantity', 'Increase quantity'],
  'good-live-value': ['Decrease tickets', 'Increase tickets'],
  'bad-unnamed-buttons': ['', ''],
  'bad-silent-value': ['Decrease tickets', 'Increase tickets'],
};

const part = (page, slug, name) => byId(page, `f12-${slug}-${name}`);
/** A step button: the element with the button role at or inside its identifier. */
const button = (page, slug, name) => part(page, slug, name).locator('xpath=descendant-or-self::*[@role="button"]').first();
const input = (page, slug) => part(page, slug, 'field').locator('input');

/** The texts written to the polite live region element, empty ones left out. */
const politeTexts = (page) => page.evaluate(() => window.announced.filter((a) => a.politeness === 'polite' && a.text).map((a) => a.text));

/**
 * Names the element that has DOM focus: 'back' for the app bar's Back, a
 * part of the example ('down', 'field', 'up'), 'outside' when focus is on
 * no element of the page's content, or a description of anything else.
 */
const stop = (page, slug) => page.evaluate((prefix) => {
  const e = document.activeElement;
  if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
  const owner = e.closest('[flt-semantics-identifier]');
  const id = owner?.getAttribute('flt-semantics-identifier');
  if (id && id.startsWith(prefix)) return id.slice(prefix.length);
  if (e.getAttribute('role') === 'button' && e.textContent.trim() === 'Back') return 'back';
  return `other: ${e.tagName} ${e.getAttribute('role') ?? ''} ${e.textContent.trim().slice(0, 30)}`;
}, `f12-${slug}-`);

async function press(page, key) {
  await page.keyboard.press(key);
  // Flutter moves DOM focus on the next frame.
  await page.waitForTimeout(300);
}

async function tabToPart(page, slug, name) {
  for (let i = 0; i < 8; i++) {
    if ((await stop(page, slug)) === name) return;
    await press(page, 'Tab');
  }
  expect(await stop(page, slug)).toBe(name);
}

/** Chromium's accessibility tree, the nodes that are not ignored: role, name, value, and the range properties. */
async function tree(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  return nodes.filter((n) => !n.ignored).map((n) => {
    const prop = (name) => n.properties?.find((p) => p.name === name)?.value?.value;
    return {
      role: n.role?.value ?? '', name: n.name?.value ?? '', value: n.value?.value,
      valuemin: prop('valuemin'), valuemax: prop('valuemax'), disabled: prop('disabled') ?? false,
    };
  });
}

test.describe('what each example exposes (4.1.2)', () => {
  for (const slug of ALL) {
    test(`${slug}: two buttons and a ${FIELDS.includes(slug) ? 'text box' : 'text'}; no spinbutton, no slider, no range (FL-630, FL-631)`, async ({ page }) => {
      await open(page, slug);
      const [down, up] = NAMES[slug];
      // The defect of bad-unnamed-buttons: no name. Written to fail when
      // the buttons get one.
      await expect(button(page, slug, 'down')).toHaveAccessibleName(down);
      await expect(button(page, slug, 'up')).toHaveAccessibleName(up);
      const nodes = await tree(page);
      // The positive control: the tree was read, with the example in it.
      expect(nodes.filter((n) => n.role === 'button').map((n) => n.name)).toEqual(expect.arrayContaining(['Back', down, up]));
      expect(nodes.filter((n) => ['spinbutton', 'slider'].includes(n.role))).toEqual([]);
      expect(nodes.filter((n) => n.valuemin !== undefined || n.valuemax !== undefined)).toEqual([]);
      expect(await page.locator('[role=spinbutton], [aria-valuemin], [aria-valuemax], input[type=number], input[type=range]').count()).toBe(0);
      if (FIELDS.includes(slug)) {
        // TextInputType.number is a text input (FL-162).
        await expect(input(page, slug)).toHaveAttribute('type', 'text');
        await expect(input(page, slug)).toHaveAccessibleName('Quantity');
        expect(nodes.filter((n) => n.role === 'textbox').map((n) => n.name)).toEqual(['Quantity']);
      } else {
        await expect(part(page, slug, 'value')).toHaveText('Tickets: 4');
        expect(nodes.filter((n) => n.role === 'textbox')).toEqual([]);
      }
    });
  }

  // FL-632: the field's <input> holds no value until it is first focused,
  // and keeps the value it had when it lost focus. Increase's
  // aria-disabled, set at the maximum, is the positive control: the app's
  // value changed while the page's did not. Written to fail when the
  // <input> follows the value.
  for (const slug of ['good-material', 'bad-unnamed-buttons']) {
    test(`${slug}: the field's value is not in the page until it is focused, and stale after (FL-632)`, async ({ page }) => {
      await open(page, slug);
      await expect(input(page, slug)).toHaveValue('');
      expect((await tree(page)).find((n) => n.role === 'textbox').value).toBeUndefined();
      await button(page, slug, 'up').click();
      await expect(button(page, slug, 'up')).toHaveAttribute('aria-disabled', 'true');
      await expect(input(page, slug)).toHaveValue('');
      await input(page, slug).focus();
      await expect(input(page, slug)).toHaveValue('5');
      await expect.poll(async () => (await tree(page)).find((n) => n.role === 'textbox').value).toBe('5');
      await button(page, slug, 'down').click();
      await button(page, slug, 'down').click();
      await expect(button(page, slug, 'up')).not.toHaveAttribute('aria-disabled', 'true');
      await expect(input(page, slug)).toHaveValue('5');
      expect((await tree(page)).find((n) => n.role === 'textbox').value).toBe('5');
      // Focused again, it takes the value the app has: 3.
      await input(page, slug).focus();
      await expect(input(page, slug)).toHaveValue('3');
    });
  }

  test('good-cupertino: the field\'s value is not in the page until it is focused (FL-632)', async ({ page }) => {
    await open(page, 'good-cupertino');
    await expect(input(page, 'good-cupertino')).toHaveValue('');
    await input(page, 'good-cupertino').focus();
    await expect(input(page, 'good-cupertino')).toHaveValue('4');
  });
});

test.describe('disabled at a limit', () => {
  for (const slug of ['good-material', 'good-live-value', 'bad-unnamed-buttons', 'bad-silent-value']) {
    test(`${slug}: Increase is disabled at the maximum and Decrease at the minimum`, async ({ page }) => {
      await open(page, slug);
      await expect(button(page, slug, 'up')).not.toHaveAttribute('aria-disabled', 'true');
      await button(page, slug, 'up').click();
      await expect(button(page, slug, 'up')).toHaveAttribute('aria-disabled', 'true');
      expect((await tree(page)).find((n) => n.role === 'button' && n.name === NAMES[slug][1] && NAMES[slug][1] !== '')?.disabled ?? true).toBe(true);
      for (let i = 0; i < 4; i++) await button(page, slug, 'down').click();
      await expect(button(page, slug, 'down')).toHaveAttribute('aria-disabled', 'true');
      await expect(button(page, slug, 'up')).not.toHaveAttribute('aria-disabled', 'true');
    });
  }

  // A typed value beyond a limit: the step out is disabled and the step
  // back goes to the limit, so no button moves the value against its name
  // (Codex, F12 round 1, finding 2). Both directions; the field is read
  // focused (FL-632). good-cupertino's disabled button is not marked
  // (FL-001): the click on it is the check.
  for (const slug of FIELDS) {
    for (const [typed, outward, inward, after] of [['49', 'up', 'down', '5'], ['0', 'down', 'up', '1']]) {
      test(`${slug}: typed ${typed}, the step out is disabled and the step in goes to ${after}`, async ({ page }) => {
        await open(page, slug);
        await input(page, slug).focus();
        await press(page, 'End');
        await press(page, 'Backspace');
        await page.keyboard.type(typed);
        await expect(input(page, slug)).toHaveValue(typed);
        if (slug !== 'good-cupertino') {
          await expect(button(page, slug, outward)).toHaveAttribute('aria-disabled', 'true');
        }
        await expect(button(page, slug, inward)).not.toHaveAttribute('aria-disabled', 'true');
        // A pointer click at its centre, which Playwright would refuse on an
        // element marked aria-disabled without force.
        await button(page, slug, outward).click({ force: true });
        await input(page, slug).focus();
        await expect(input(page, slug), 'the step out').toHaveValue(typed);
        await button(page, slug, inward).click();
        await input(page, slug).focus();
        await expect(input(page, slug), 'the step in').toHaveValue(after);
      });
    }
  }

  // FL-001: a disabled CupertinoButton says nothing of it. The positive
  // control: the field, focused after the press, holds 5, the maximum.
  test('good-cupertino: Increase at the maximum is not marked disabled (FL-001)', async ({ page }) => {
    await open(page, 'good-cupertino');
    await button(page, 'good-cupertino', 'up').click();
    await input(page, 'good-cupertino').focus();
    await expect(input(page, 'good-cupertino')).toHaveValue('5');
    await expect(button(page, 'good-cupertino', 'up')).not.toHaveAttribute('aria-disabled', 'true');
    const nodes = await tree(page);
    expect(nodes.find((n) => n.role === 'button' && n.name === 'Increase quantity').disabled).toBe(false);
  });
});

test.describe('keyboard', () => {
  for (const slug of ALL) {
    const order = FIELDS.includes(slug) ? ['back', 'down', 'field', 'up'] : ['back', 'down', 'up'];
    test(`${slug}: Tab goes ${order.join(', ')}: three stops, not one`, async ({ page }) => {
      await open(page, slug);
      await page.locator('body').click({ position: { x: 1, y: 1 } });
      const stops = [];
      for (let i = 0; i < order.length; i++) {
        await press(page, 'Tab');
        stops.push(await stop(page, slug));
      }
      expect(stops).toEqual(order);
    });
  }

  // FL-631: in the field the arrow keys, Home, End, Page Up and Page Down
  // do not step the value: Increase, which the maximum would disable, stays
  // enabled. The positive control: typing 5 disables it.
  test('good-material: in the field no key steps the value; typing sets it (FL-631)', async ({ page }) => {
    const slug = 'good-material';
    await open(page, slug);
    await input(page, slug).focus();
    for (const key of ['ArrowUp', 'ArrowUp', 'PageUp', 'End', 'Home', 'ArrowDown', 'PageDown']) {
      await press(page, key);
      await expect(input(page, slug), key).toHaveValue('4');
      await expect(button(page, slug, 'up'), key).not.toHaveAttribute('aria-disabled', 'true');
      expect(await stop(page, slug), key).toBe('field');
    }
    await press(page, 'End');
    await press(page, 'Backspace');
    await page.keyboard.type('5');
    await expect(button(page, slug, 'up')).toHaveAttribute('aria-disabled', 'true');
    await expect(input(page, slug)).toHaveValue('5');
  });

  // On a step button the arrow keys, Home and End do nothing (FL-631):
  // the value stays 4 (Increase enabled) and focus stays. The positive
  // control: Enter there steps to the maximum.
  test('good-material: on Increase the arrow keys, Home and End do not step the value (FL-631)', async ({ page }) => {
    const slug = 'good-material';
    await open(page, slug);
    await tabToPart(page, slug, 'up');
    for (const key of ['ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']) {
      await press(page, key);
      await expect(button(page, slug, 'up'), key).not.toHaveAttribute('aria-disabled', 'true');
      expect(await stop(page, slug), key).toBe('up');
    }
    await press(page, 'Enter');
    await expect(button(page, slug, 'up')).toHaveAttribute('aria-disabled', 'true');
  });

  // FL-633: Enter on Increase reaches the maximum and disables it; DOM
  // focus goes to the control focused before it. In the examples with a
  // field that is the field; in the others it is Decrease, and the next
  // Enter presses it. Written to fail when focus stays on Increase. The
  // positive control is the first Enter, which steps with focus left on
  // Increase.
  for (const slug of ['good-material', 'good-live-value', 'bad-unnamed-buttons', 'bad-silent-value']) {
    const field = FIELDS.includes(slug);
    test(`${slug}: Enter on Increase at the limit hands focus to the ${field ? 'field' : 'Decrease button, which the next Enter presses'} (FL-633)`, async ({ page }) => {
      await open(page, slug);
      await button(page, slug, 'down').click();
      await tabToPart(page, slug, 'up');
      await press(page, 'Enter');
      expect(await stop(page, slug)).toBe('up');
      await expect(button(page, slug, 'up')).not.toHaveAttribute('aria-disabled', 'true');
      await press(page, 'Enter');
      await expect(button(page, slug, 'up')).toHaveAttribute('aria-disabled', 'true');
      if (field) {
        expect(await stop(page, slug)).toBe('field');
        await expect(input(page, slug)).toHaveValue('5');
      } else {
        expect(await stop(page, slug)).toBe('down');
        await expect(part(page, slug, 'value')).toHaveText('Tickets: 5');
        await press(page, 'Enter');
        await expect(part(page, slug, 'value')).toHaveText('Tickets: 4');
        expect(await stop(page, slug)).toBe('down');
      }
    });
  }

  // FL-002: Enter does not press a CupertinoButton. Space does, and with
  // it the same hand-off at the limit (FL-633): to the field.
  test('good-cupertino: Enter on Increase does nothing (FL-002); Space steps to the limit and hands focus to the field (FL-633)', async ({ page }) => {
    const slug = 'good-cupertino';
    await open(page, slug);
    await tabToPart(page, slug, 'up');
    await press(page, 'Enter');
    expect(await stop(page, slug)).toBe('up');
    await press(page, 'Space');
    expect(await stop(page, slug)).toBe('field');
    await expect(input(page, slug)).toHaveValue('5');
  });
});

test.describe('the value after a step (4.1.2, 4.1.3)', () => {
  // The steps here are made with the keyboard. A pointer would hover the
  // button and show its tooltip, which Flutter also writes to the polite
  // live region element (RawTooltip calls SemanticsService.tooltip; C12's
  // ground, not this technique's).
  const stepKey = (slug) => (slug === 'good-cupertino' ? 'Space' : 'Enter');

  // good-live-value's text is a live region: Flutter writes it to the
  // polite live region element when the screen opens (FL-010) and after
  // every step, then empties the element (FL-012's timer).
  test('good-live-value: each step is written to the polite live region, and the opening value too (FL-010)', async ({ page }) => {
    const slug = 'good-live-value';
    await open(page, slug);
    expect(await politeTexts(page)).toEqual(['Tickets: 4']);
    await tabToPart(page, slug, 'down');
    await press(page, 'Enter');
    await expect(part(page, slug, 'value')).toHaveText('Tickets: 3');
    await expect.poll(() => politeTexts(page)).toEqual(['Tickets: 4', 'Tickets: 3']);
    await press(page, 'Tab');
    expect(await stop(page, slug)).toBe('up');
    await press(page, 'Enter');
    await expect.poll(() => politeTexts(page)).toEqual(['Tickets: 4', 'Tickets: 3', 'Tickets: 4']);
    // Each was emptied after it was written: the element ends empty.
    await expect.poll(() => page.evaluate(() => window.announced.filter((a) => a.politeness === 'polite').at(-1).text)).toBe('');
    const writes = await page.evaluate(() => window.announced.filter((a) => a.politeness === 'polite'));
    expect(writes.map((a) => a.text)).toEqual(['Tickets: 4', '', 'Tickets: 3', '', 'Tickets: 4', '']);
    // FL-012's timer: each is emptied after it was written, about 300 ms
    // later on an idle machine. The times are when the observer saw each
    // change, and a loaded CI runner has shown a gap of 110 ms, so only the
    // order and a loose upper limit are asserted.
    for (let i = 0; i < writes.length; i += 2) {
      expect(writes[i + 1].at - writes[i].at).toBeGreaterThan(0);
      expect(writes[i + 1].at - writes[i].at).toBeLessThan(2000);
    }
  });

  // The defect of bad-silent-value, and the field examples: a step writes
  // nothing. The positive control: the value on the page changed, in the
  // same launch.
  for (const slug of ['bad-silent-value', 'good-material', 'good-cupertino', 'bad-unnamed-buttons']) {
    test(`${slug}: a step writes nothing to the live region elements`, async ({ page }) => {
      await open(page, slug);
      await tabToPart(page, slug, 'down');
      await press(page, stepKey(slug));
      await page.waitForTimeout(800);
      if (VALUES.includes(slug)) {
        await expect(part(page, slug, 'value')).toHaveText('Tickets: 3');
      } else {
        await input(page, slug).focus();
        await expect(input(page, slug)).toHaveValue('3');
      }
      expect(await page.evaluate(() => window.announced.filter((a) => a.text))).toEqual([]);
    });
  }
});

// How the web VoiceOver spec judges what VoiceOver says
// (vo/f12_vo_walks.js), on made-up phrases: no VoiceOver, no browser.
test.describe('the web VoiceOver judge', () => {
  const HINT = 'You are currently on a button, inside of web content. To click this button, press Control-Option-Space.';
  const NOTE = 'Claude, Done, The task finished group To open the notifications menu, press Control-Option-N.';

  test('a step button is right only when read whole as itself', () => {
    expect(judgeButton('good-material', 'down', ['Decrease quantity, button', HINT]).verdict).toBe('right');
    // Its tooltip read again as a second item (FL-008).
    expect(judgeButton('good-material', 'down', ['Decrease quantity button', 'Decrease quantity']).verdict).toBe('right');
    expect(judgeButton('good-material', 'down', ['Decrease quantity']).verdict).toBe('wrong');
    expect(judgeButton('good-material', 'down', ['Increase quantity button']).verdict).toBe('wrong');
    expect(judgeButton('good-material', 'up', ['Increase quantity button', 'Quantity edit text']).verdict).toBe('wrong');
    expect(judgeButton('good-material', 'up', []).verdict).toBe('incomplete');
    // Decrease, the first control the walk focuses, may be read with the
    // group VoiceOver enters; Increase may not, nor "group" alone.
    expect(judgeButton('good-material', 'down', ['Decrease quantity button group', 'Decrease quantity']).verdict).toBe('right');
    expect(judgeButton('good-material', 'up', ['Increase quantity button group']).verdict).toBe('wrong');
    expect(judgeButton('good-material', 'down', ['Decrease quantity group']).verdict).toBe('wrong');
    expect(judgeButton('bad-unnamed-buttons', 'down', ['button group']).verdict).toBe('right');
    // bad-unnamed-buttons' defect: "button" alone. A name makes it wrong.
    expect(judgeButton('bad-unnamed-buttons', 'up', ['button']).verdict).toBe('right');
    expect(judgeButton('bad-unnamed-buttons', 'up', ['Increase quantity button']).verdict).toBe('wrong');
    // A notification read with page speech spoils the capture.
    const mixed = judgeButton('good-material', 'down', [`Decrease quantity button ${NOTE}`]);
    expect(status(mixed)).toBe('incomplete-notification');
    expect(judgeButton('good-material', 'down', [NOTE, 'Decrease quantity button']).verdict).toBe('right');
  });

  test('after the step: the value, the focus hand-off, and nothing else', () => {
    const atDown = { value: '5', focus: 'down' };
    expect(judgeStep('good-live-value', ['Tickets: 5', 'Decrease tickets, button'], atDown).verdict).toBe('right');
    // Decrease's name alone: Flutter's announcement of its tooltip as it
    // gets focus, the first recording's only reading of it.
    expect(judgeStep('good-live-value', ['Tickets: 5', 'Decrease tickets'], atDown).verdict).toBe('right');
    expect(judgeStep('good-live-value', ['Decrease tickets button'], atDown).verdict).toBe('wrong');
    expect(judgeStep('good-live-value', ['Tickets: 5'], atDown).verdict).toBe('incomplete');
    expect(judgeStep('good-live-value', ['Tickets: 5', 'Increase tickets'], atDown).verdict).toBe('wrong');
    // bad-silent-value's defect: the value is not said. Said, it is wrong.
    expect(judgeStep('bad-silent-value', ['Decrease tickets button'], atDown).verdict).toBe('right');
    expect(judgeStep('bad-silent-value', ['Tickets: 5', 'Decrease tickets button'], atDown).verdict).toBe('wrong');
    expect(judgeStep('bad-silent-value', [], atDown).verdict).toBe('incomplete');
    // FL-633: focus must have gone to the control before Increase, which
    // in this walk is Decrease, the field examples included.
    expect(judgeStep('bad-silent-value', ['Decrease tickets button'], { value: '5', focus: 'up' }).verdict).toBe('wrong');
    expect(judgeStep('good-material', ['Decrease quantity'], { value: '5', focus: 'field' }).verdict).toBe('wrong');
    expect(judgeStep('bad-silent-value', ['Decrease tickets button'], { value: '4', focus: 'down' }).verdict).toBe('wrong');
    // The fields' value is not said (R4).
    expect(judgeStep('good-material', ['Decrease quantity'], atDown).verdict).toBe('right');
    expect(judgeStep('good-material', ['5 Quantity edit text', 'Decrease quantity'], atDown).verdict).toBe('wrong');
    expect(judgeStep('good-cupertino', ['Decrease quantity button'], atDown).verdict).toBe('right');
    // bad-unnamed-buttons' Decrease: "button" alone; its name would be wrong.
    expect(judgeStep('bad-unnamed-buttons', ['button'], atDown).verdict).toBe('right');
    expect(judgeStep('bad-unnamed-buttons', ['Decrease quantity button'], atDown).verdict).toBe('wrong');
  });

  // The name alone is the tooltip Flutter announces for an IconButton; a
  // CupertinoButton has none, and was never heard name-only (Codex, F12
  // round 1, finding 3). Its Decrease must be read whole as a button.
  test('the name alone passes only for an IconButton with a tooltip', () => {
    const atDown = { value: '5', focus: 'down' };
    expect(judgeStep('good-cupertino', ['Decrease quantity'], atDown).verdict).toBe('wrong');
    expect(judgeStep('good-cupertino', ['Decrease quantity button'], atDown).verdict).toBe('right');
    expect(judgeButton('good-cupertino', 'down', ['Decrease quantity button', 'Decrease quantity']).verdict).toBe('wrong');
    expect(judgeButton('good-cupertino', 'up', ['Increase quantity button', 'Increase quantity']).verdict).toBe('wrong');
    expect(judgeButton('good-material', 'down', ['Decrease quantity button', 'Decrease quantity']).verdict).toBe('right');
    expect(judgeStep('good-material', ['Decrease quantity'], atDown).verdict).toBe('right');
    expect(judgeStep('bad-silent-value', ['Decrease tickets'], atDown).verdict).toBe('right');
  });

  // Codex, F12 round 4: a verdict printed last can never be weaker than one
  // already held. Focus and value are observed apart from the speech, so
  // their failures come before an incomplete or spoiled speech verdict; a
  // clean phrase that may not be heard is wrong even beside a phrase mixed
  // with a notification.
  test('wrong is final: focus, value and clean phrases before incomplete or spoiled speech', () => {
    const HINT_ONLY = 'You are currently on a button. To click this button, press Control-Option-Space.';
    for (const phrases of [[], [HINT_ONLY]]) {
      expect(judgeStep('good-material', phrases, { value: '5', focus: 'outside' }).verdict).toBe('wrong');
      expect(judgeStep('good-material', phrases, { value: '4', focus: 'down' }).verdict).toBe('wrong');
      expect(judgeStep('good-material', phrases, { value: '5', focus: 'down' }).verdict).toBe('incomplete');
    }
    const spoiledStep = judgeStep('good-material', [`Decrease quantity ${NOTE}`], { value: '5', focus: 'outside' });
    expect(spoiledStep.verdict).toBe('wrong');
    expect(status(spoiledStep)).toBe('wrong');
    // A clean phrase that may not be heard stays wrong beside a mixed one.
    const mixedThenWrong = judgeButton('good-material', 'down', [`Decrease quantity button ${NOTE}`, 'Increase quantity button']);
    expect(status(mixedThenWrong)).toBe('wrong');
    const wrongThenMixed = judgeStepSpeech('bad-silent-value', ['Tickets: 5', `Decrease tickets button ${NOTE}`]);
    expect(status(wrongThenMixed)).toBe('wrong');
    // A notification mixed in, and nothing clean wrong: spoiled, as before.
    expect(status(judgeButton('good-material', 'down', [`Decrease quantity button ${NOTE}`, 'Decrease quantity']))).toBe('incomplete-notification');
  });

  // Codex, F12 round 4, the rule itself: over every speech shape, focus and
  // value, the verdict printed last (judgeStep) is never weaker than one
  // held before it (judgeStepSpeech, judgeStepFocus): wrong stays wrong, a
  // notification stays at least spoiled.
  test('the printed step verdict is never weaker than a held one', () => {
    const HINT_ONLY = 'You are currently on a button. To click this button, press Control-Option-Space.';
    const shapes = [[], [HINT_ONLY], ['Decrease quantity'], ['Increase quantity button'], [`Decrease quantity ${NOTE}`],
      [`Decrease quantity ${NOTE}`, 'Increase quantity button'], ['Decrease quantity', NOTE]];
    const rank = (j) => (j.notification ? 2 : j.verdict === 'wrong' ? 3 : 1);
    for (const phrases of shapes) {
      for (const focus of ['down', 'outside']) {
        for (const value of ['5', '4']) {
          const last = judgeStep('good-material', phrases, { value, focus });
          for (const held of [judgeStepSpeech('good-material', phrases), judgeStepFocus('good-material', phrases, focus)]) {
            if (rank(held) >= 2) expect([phrases, focus, value, rank(last)]).toEqual([phrases, focus, value, Math.max(rank(last), rank(held))]);
            if (held.verdict === 'wrong' && !held.notification) expect(last.verdict).toBe('wrong');
          }
        }
      }
    }
  });

  // Codex, F12 round 4 (a): an aborted record carries no speech, which no
  // judge has read: assertCaptureIsLive's error quotes VoiceOver's last
  // phrase, which may be anything VoiceOver said, the app's or not.
  test('an aborted record quotes no speech', () => {
    const error = new Error(`VoiceOver capture is not live: last phrase stayed "${NOTE}" after moving the cursor\nat x`);
    const record = abortedRecord('chromium', 'bad-silent-value', error);
    expect(record).toBe('F12VO chromium bad-silent-value [aborted] | VoiceOver capture is not live (speech not recorded)');
    // Quotes inside the phrase, and line breaks, change nothing: no text of
    // the error is copied (Codex, F12 round 5).
    for (const phrase of ['a "ZEBRA" b "QUOKKA" c', "it's 'ZEBRA'", 'Done\nZEBRA\nQUOKKA']) {
      for (const message of [`VoiceOver capture is not live: last phrase stayed "${phrase}" after moving the cursor`,
        `VoiceOver did not go quiet within 10 seconds of focusing Back; it last said "${phrase}"`,
        `AppleScript failed: ${phrase}`, `${phrase}: anything`]) {
        const line = abortedRecord('chromium', 'bad-silent-value', message);
        expect(line).not.toMatch(/ZEBRA|QUOKKA/);
      }
    }
  });

  // Codex, F12 round 2: every reading is held, judged so far, before the
  // wait that follows it, so a wait that throws cannot drop what was heard.
  test('a forbidden phrase is held as soon as it is read, before the next wait', async () => {
    const log = { held: new Map(), hold(k, l) { this.held.set(k, l); }, print() {} };
    const readings = ['Decrease tickets button', 'Tickets: 5'];
    let r = 0;
    let waits = 0;
    await expect(captureHeld({
      before: 'Example', act: async () => {}, read: async () => readings[r++], ms: 60000, every: 50,
      wait: async () => { if (++waits === 2) throw new Error('closed'); },
      onPhrases: holdStep(log, 'chromium', 'bad-silent-value'),
    })).rejects.toThrow('closed');
    expect(log.held.get('step')).toMatch(/^F12VO chromium bad-silent-value-step \[verdict wrong\] \| Decrease tickets button \/ Tickets: 5 /);
    // The live value still to come is not asked for mid-capture.
    holdStep(log, 'chromium', 'good-live-value')(['Decrease tickets']);
    expect(log.held.get('step')).toMatch(/\[verdict incomplete\]/);
    expect(judgeStepSpeech('good-live-value', ['Decrease tickets'], { complete: false }).verdict).toBe('right');
    expect(judgeStepSpeech('good-live-value', ['Decrease tickets']).verdict).toBe('wrong');
  });

  // Codex, F12 round 1, finding 1: the speech is judged on its own as soon
  // as it is captured, and a wrong verdict is held, so a read of the page
  // that fails after it cannot turn a wrong attempt into an aborted one.
  test('a wrong step capture is held before the page is read', async () => {
    const lines = [];
    const log = { held: new Map(), hold(k, l) { this.held.set(k, l); }, print(l, k) { this.held.delete(k); lines.push(l); } };
    const fails = async () => { throw new Error('the page could not be read'); };
    await expect(recordStep({ browser: 'chromium', slug: 'good-live-value', phrases: ['Tickets: 5', 'Increase tickets'], readFocus: fails, readValue: fails, log }))
      .rejects.toThrow('the page could not be read');
    expect(lines).toEqual([]);
    expect(log.held.get('step')).toMatch(/^F12VO chromium good-live-value-step \[verdict wrong\] \| .*\[value not read; focus on not read\]/);
    // Right speech and a failed read: held as incomplete, never right.
    log.held.clear();
    await expect(recordStep({ browser: 'chromium', slug: 'good-live-value', phrases: ['Tickets: 5', 'Decrease tickets'], readFocus: fails, readValue: fails, log })).rejects.toThrow();
    expect(log.held.get('step')).toMatch(/\[verdict incomplete\]/);
    // A read that works prints the full verdict in place of the held one.
    log.held.clear();
    const step = await recordStep({ browser: 'chromium', slug: 'good-live-value', phrases: ['Tickets: 5', 'Decrease tickets'], readFocus: async () => 'down', readValue: async () => '5', log });
    expect(step.verdict).toBe('right');
    expect(log.held.size).toBe(0);
    expect(lines[0]).toMatch(/\[verdict right\]/);
    // Codex, F12 round 3: focus is judged and held before the value is
    // read, so a wrong focus survives a value read that throws.
    log.held.clear();
    await expect(recordStep({ browser: 'chromium', slug: 'good-live-value', phrases: ['Tickets: 5', 'Decrease tickets'], readFocus: async () => 'outside', readValue: fails, log })).rejects.toThrow();
    expect(log.held.get('step')).toMatch(/\[verdict wrong\] \| .*\[value not read; focus on outside\] \(wrong: DOM focus went to outside/);
    // The speech alone: wrong for a phrase that is not allowed, whatever the page.
    expect(judgeStepSpeech('bad-silent-value', ['Tickets: 5', 'Decrease tickets button']).verdict).toBe('wrong');
    expect(judgeStepSpeech('good-live-value', ['Decrease tickets']).verdict).toBe('wrong');
    expect(judgeStepSpeech('good-material', []).verdict).toBe('incomplete');
  });
});

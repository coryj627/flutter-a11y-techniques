// L3 for F04 Autofill and input purpose on web: what the browser is told
// about the purpose of each field. Spec:
// docs/specs/F04-autofill-input-purpose.md. Runs against the release build
// in build/web.
//
// On the web a field's purpose is its `<input>`'s `autocomplete` token (H98).
// Flutter writes a field's first autofill hint as `autocomplete`, `name` and
// `id` when editing starts, and its semantics code then sets
// `autocomplete="off"` again on every update of the field's node, except on
// an obscured field and on one with the email keyboard type (FL-161, engine
// source read). So the attributes are read before the field is focused,
// while it is edited, after typing, and after focus has left. Chromium's
// accessibility tree carries no autocomplete property, even for a plain
// `<input autocomplete="email">` (docs/evidence/probes/f04/web.txt), so the
// DOM is the only place the purpose can be read.
import { test, expect } from '@playwright/test';
import { byId, technique, tabTo } from './support/techniques.js';
import {
  EXAMPLE, EXPECTED, abortedRecord, heardOf, isHint, judgeWalk, newPhrases, record,
} from './vo/f04_vo_walks.js';

// Flutter attaches its text editing a moment after the tree appears.
const { open, expectCount } = technique('F04', { countLabel: 'Changes', settle: 600 });

const input = (page, id) => byId(page, id).locator('input');

/** The attributes that carry a purpose, as the page has them. */
const ATTRS = ['type', 'inputmode', 'autocomplete', 'name', 'id'];
async function attrs(locator) {
  return locator.evaluate((el, names) => Object.fromEntries(
    names.filter((n) => el.hasAttribute(n)).map((n) => [n, el.getAttribute(n)])), ATTRS);
}

async function edit(page, locator) {
  await locator.click();
  await page.waitForTimeout(300);
  await expect(locator).toBeFocused();
}

async function leave(page, locator) {
  await page.getByRole('button', { name: 'Back' }).focus();
  await page.waitForTimeout(300);
  await expect(locator).not.toBeFocused();
}

/** What a form element and loose inputs the page has, outside Flutter's tree. */
const formsAndLooseInputs = (page) => page.evaluate(() => ({
  forms: document.querySelectorAll('form').length,
  loose: [...document.querySelectorAll('input, textarea')].filter((el) => !el.closest('flt-semantics')).length,
}));

// slug -> fields: id, name, and the attributes before and while editing. The
// attributes stay as they are while editing after typing and after leaving.
// FL-161: `autocomplete` is "off" on every field that is not obscured,
// whatever its hint, except one with the email keyboard type; the hint's
// token is written as `name` and `id` only. Written to fail when a hint
// reaches `autocomplete`.
const OFF = { type: 'text', autocomplete: 'off' };
const EMAIL = { type: 'text', inputmode: 'email', autocomplete: 'email' };
const named = (base, token) => ({ ...base, name: token, id: token });
const FIELDS = {
  'good-address': [
    { id: 'f04-good-address-name', name: 'Full name', before: OFF, editing: named(OFF, 'name') },
    { id: 'f04-good-address-street', name: 'Street address', before: OFF, editing: named(OFF, 'street-address') },
    // AutofillHints.addressCity and addressState have no web value, so the
    // example gives the web the HTML tokens themselves.
    { id: 'f04-good-address-city', name: 'City', before: OFF, editing: named(OFF, 'address-level2') },
    { id: 'f04-good-address-region', name: 'State or region', before: OFF, editing: named(OFF, 'address-level1') },
    { id: 'f04-good-address-postal', name: 'Postal code', before: OFF, editing: named(OFF, 'postal-code') },
  ],
  'good-new-account': [
    { id: 'f04-good-new-account-email', name: 'Email', before: EMAIL, editing: named(EMAIL, 'email') },
    // An obscured field keeps its hint once editing has started; before,
    // nothing says it is a new password (FL-161).
    { id: 'f04-good-new-account-password', name: 'New password', before: { type: 'password', autocomplete: 'off' },
      editing: named({ type: 'password', autocomplete: 'new-password' }, 'new-password') },
  ],
  'good-one-time-code': [
    { id: 'f04-good-one-time-code-code', name: 'Verification code', before: OFF, editing: named(OFF, 'one-time-code') },
  ],
  'good-cupertino': [
    { id: 'f04-good-cupertino-given', name: 'Given name', before: OFF, editing: named(OFF, 'given-name') },
    { id: 'f04-good-cupertino-family', name: 'Family name', before: OFF, editing: named(OFF, 'family-name') },
  ],
  // The defect: no hint, so not even `name` while editing.
  'bad-autofill-off': [
    { id: 'f04-bad-autofill-off-postal', name: 'Postal code', before: OFF, editing: OFF },
  ],
  // The defect: the full name's token on a family name field.
  'bad-wrong-hint': [
    { id: 'f04-bad-wrong-hint-family', name: 'Family name', before: OFF, editing: named(OFF, 'name') },
  ],
  // The defect is not in the attributes: they are good-new-account's. See
  // the group tests below.
  'bad-no-group': [
    { id: 'f04-bad-no-group-email', name: 'Email', before: EMAIL, editing: named(EMAIL, 'email') },
    { id: 'f04-bad-no-group-password', name: 'New password', before: { type: 'password', autocomplete: 'off' },
      editing: named({ type: 'password', autocomplete: 'new-password' }, 'new-password') },
  ],
};

test.describe('every field', () => {
  for (const [slug, fields] of Object.entries(FIELDS)) {
    test(`${slug}: a named text box, and what says its purpose before, while and after editing`, async ({ page }) => {
      await open(page, slug);
      for (const field of fields) {
        const box = input(page, field.id);
        await expect(box).toHaveRole('textbox');
        await expect(box).toHaveAccessibleName(field.name);
        expect(await attrs(box), `${field.id} before editing`).toEqual(field.before);
        await edit(page, box);
        expect(await attrs(box), `${field.id} while editing`).toEqual(field.editing);
        await page.keyboard.type('ab', { delay: 40 });
        expect(await attrs(box), `${field.id} after typing`).toEqual(field.editing);
        await leave(page, box);
        expect(await attrs(box), `${field.id} after leaving`).toEqual(field.editing);
      }
      await expectCount(page, slug, 2 * fields.length);
    });

    test(`${slug}: Tab reaches every field in order`, async ({ page }) => {
      await open(page, slug);
      for (const field of fields) {
        expect(await tabTo(page, input(page, field.id)), field.id).toBe(true);
      }
    });
  }

  test('good-address: Enter on a field whose action is "next" moves to the next field', async ({ page }) => {
    await open(page, 'good-address');
    await edit(page, input(page, 'f04-good-address-city'));
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    await expect(input(page, 'f04-good-address-region')).toBeFocused();
  });

  test('good-new-account: Create account acts, and what was typed stays in a password input', async ({ page }) => {
    await open(page, 'good-new-account');
    const password = input(page, 'f04-good-new-account-password');
    await edit(page, password);
    await page.keyboard.type('fake-pw-1', { delay: 30 });
    await expect(password).toHaveAttribute('type', 'password');
    await expect(page.getByText('fake-pw-1')).toHaveCount(0);
    await byId(page, 'f04-good-new-account-create').click();
    await expect(byId(page, 'f04-good-new-account-created')).toHaveText('Accounts created: 1');
  });
});

// Every token a field is given is one the browser knows: a plain `<input>`
// given the token as its `autocomplete` reads it back (the IDL attribute),
// where an unknown token reads back as "". The control is the raw hint
// `addressCity`, which Flutter would write for AutofillHints.addressCity on
// the web (docs/evidence/probes/f04/web.txt), read the same way.
test('every token written is one the browser knows; the untranslated addressCity is not', async ({ page }) => {
  const reads = (token) => page.evaluate((t) => {
    const probe = document.createElement('input');
    probe.setAttribute('autocomplete', t);
    return probe.autocomplete;
  }, token);
  await open(page, 'good-address');
  expect(await reads('addressCity'), 'control').toBe('');
  for (const [slug, fields] of Object.entries(FIELDS)) {
    for (const field of fields) {
      if (field.editing.name === undefined) continue;
      expect(await reads(field.editing.name), `${slug} ${field.id}`).toBe(field.editing.name);
    }
  }
});

// FL-600: with the semantics tree on, an AutofillGroup gives the page no
// form and no inputs for the group's other fields, so the browser sees each
// field alone: a group and no group look the same. The control is a plain
// form on a page of its own, which the same count finds. Written to fail
// when a form appears.
test.describe('autofill groups (FL-600)', () => {
  test('control: the count finds a plain HTML form and its inputs', async ({ page }) => {
    await page.setContent('<form><input autocomplete="email"><input type="password" autocomplete="new-password"></form><input>');
    expect(await formsAndLooseInputs(page)).toEqual({ forms: 1, loose: 3 });
  });

  for (const [slug, ids] of [
    ['good-address', ['f04-good-address-name', 'f04-good-address-postal']],
    ['good-new-account', ['f04-good-new-account-email', 'f04-good-new-account-password']],
    ['bad-no-group', ['f04-bad-no-group-email', 'f04-bad-no-group-password']],
  ]) {
    test(`${slug}: no form and no other input, before or while a field is edited`, async ({ page }) => {
      await open(page, slug);
      expect(await formsAndLooseInputs(page), 'before editing').toEqual({ forms: 0, loose: 0 });
      for (const id of ids) {
        const box = input(page, id);
        await edit(page, box);
        await page.keyboard.type('ab', { delay: 40 });
        expect(await formsAndLooseInputs(page), `${id} while editing`).toEqual({ forms: 0, loose: 0 });
        expect(await box.evaluate((el) => el.form), `${id} is in no form`).toBeNull();
      }
    });
  }
});

// How the web VoiceOver spec judges a walk (vo/f04_vo_walks.js), on made-up
// phrases: it must refuse a merged, stale, empty, short, notified or
// unrelated walk, and take the right one, its positive control.
test.describe('the web VoiceOver judge', () => {
  const HINT = 'You are currently on a text field, inside of web content. To enter text in this field, type.';
  const NOTE = 'Claude, Build finished group, To open the notifications menu, press Control-Option-N.';
  const BEFORE = [['heading level 1 Address fields that name their purpose'], ['Good example for Autofill and input purpose. Material.']];
  const right = (slug) => [...BEFORE, [EXAMPLE], ...EXPECTED[slug].map((p) => [p])];

  test('every example\'s right walk is right, with or without hints', () => {
    for (const slug of Object.keys(EXPECTED)) {
      expect(judgeWalk(slug, right(slug), true).verdict, slug).toBe('right');
      const hinted = right(slug).map((stop) => [...stop, HINT]);
      expect(judgeWalk(slug, hinted, true).verdict, `${slug} with hints`).toBe('right');
    }
  });

  test('a hint is only VoiceOver\'s own sentences', () => {
    expect(isHint(HINT)).toBe(true);
    // A password input's, as F04's first recording heard it.
    const SECURE = 'You are currently on a text field, inside of web content. To enter text in this field, type. '
      + 'This is a secure text field. Text typed into this field will not be displayed and will not be spoken by '
      + 'VoiceOver. To exit this web area, press Control-Option-Shift-Up Arrow.';
    expect(isHint(SECURE)).toBe(true);
    expect(judgeWalk('bad-no-group', right('bad-no-group').map((stop) => [...stop, SECURE]), true).verdict).toBe('right');
    expect(isHint('This is a secure text field. New password')).toBe(false);
    expect(isHint('Full name edit text')).toBe(false);
    expect(isHint(`Full name edit text. ${HINT}`)).toBe(false);
    expect(heardOf(['  Full name   edit text ', HINT, ''])).toEqual(['Full name edit text']);
  });

  test('a stop where only the help was caught is incomplete, unless another stop is wrong', () => {
    const SELECTABLE = 'You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow.';
    const walk = right('good-new-account');
    const at = walk.findIndex((s) => s[0] === 'Accounts created: 0');
    const missed = walk.map((s, i) => (i === at ? [SELECTABLE] : s));
    expect(judgeWalk('good-new-account', missed, true).verdict).toBe('incomplete');
    // Nothing at all is not help: still wrong.
    expect(judgeWalk('good-new-account', walk.map((s, i) => (i === at ? [] : s)), true).verdict).toBe('wrong');
    // A plainly wrong stop elsewhere wins.
    const email = walk.findIndex((s) => s[0] === 'Email edit text');
    const both = missed.map((s, i) => (i === email ? ['Email'] : s));
    expect(judgeWalk('good-new-account', both, true).verdict).toBe('wrong');
    // A missing stop is still wrong.
    expect(judgeWalk('good-new-account', missed.filter((_, i) => i !== email), true).verdict).toBe('wrong');
  });

  test('a stop that is not exactly its phrase is wrong', () => {
    const walk = right('good-address');
    const at = walk.findIndex((s) => s[0] === 'City edit text');
    const variants = {
      merged: ['City edit text State or region edit text'],
      split: ['City', 'edit text'],
      extra: ['City edit text', 'Changes: 0'],
      empty: [],
      stale: ['Street address edit text'],
      other: ['Town edit text'],
      'name only': ['City'],
    };
    for (const [name, stop] of Object.entries(variants)) {
      const walkWith = walk.map((s, i) => (i === at ? stop : s));
      expect(judgeWalk('good-address', walkWith, true).verdict, name).toBe('wrong');
    }
  });

  test('a stop missing or added is wrong', () => {
    const walk = right('bad-no-group');
    expect(judgeWalk('bad-no-group', walk.slice(0, -1), true).verdict).toBe('wrong');
    expect(judgeWalk('bad-no-group', [...walk, ['Back button']], true).verdict).toBe('wrong');
    // good-new-account's walk is not bad-no-group's.
    expect(judgeWalk('bad-no-group', right('good-new-account'), true).verdict).toBe('wrong');
  });

  test('after the count only a repeat of it, a hint, or "end of group" may come', () => {
    const walk = right('good-one-time-code');
    const SELECTABLE = 'You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow.';
    // The measured endings of the first recording: the count's help, then
    // the count again; and "end of group" with a help message.
    expect(judgeWalk('good-one-time-code', [...walk, [SELECTABLE], ['Changes: 0']], true).verdict).toBe('right');
    expect(judgeWalk('good-one-time-code', [...walk, ['end of group', 'You are currently on a group, inside of web content.']], true).verdict)
      .toBe('right');
    expect(judgeWalk('good-one-time-code', [...walk, []], true).verdict).toBe('right');
    // Anything else after the count is wrong, a field or a merged count.
    expect(judgeWalk('good-one-time-code', [...walk, ['Verification code edit text']], true).verdict).toBe('wrong');
    expect(judgeWalk('good-one-time-code', [...walk, ['Changes: 0 end of group']], true).verdict).toBe('wrong');
    // A count before the fields does not end the walk early.
    const early = [...walk.slice(0, 3), ['Changes: 0'], ...walk.slice(3)];
    expect(judgeWalk('good-one-time-code', early, true).verdict).toBe('wrong');
  });

  test('a walk that did not reach the end, or the heading, or heard a notification, is incomplete', () => {
    expect(judgeWalk('good-cupertino', right('good-cupertino'), false).verdict).toBe('incomplete');
    expect(judgeWalk('good-cupertino', right('good-cupertino').filter((s) => s[0] !== EXAMPLE), true).verdict)
      .toBe('incomplete');
    expect(judgeWalk('good-cupertino', [], true).verdict).toBe('incomplete');
    const noted = right('good-cupertino').map((s, i) => (i === 4 ? [...s, NOTE] : s));
    expect(judgeWalk('good-cupertino', noted, true).verdict).toBe('incomplete-notification');
  });

  test('new phrases keep each change, and drop empty reads and the phrase from before', () => {
    expect(newPhrases('Back button', ['Back button', '', 'City edit text', 'City edit text', HINT, '']))
      .toEqual(['City edit text', HINT]);
    expect(newPhrases('x', ['', ''])).toEqual([]);
  });

  test('records carry the slug and verdict before the speech', () => {
    const stops = [['City edit text', HINT], []];
    expect(record('webkit', 'good-address', stops, { verdict: 'wrong' }))
      .toBe(`F04VO webkit good-address [verdict wrong] | City edit text + ${HINT} / (nothing)`);
    expect(abortedRecord('chromium', 'bad-wrong-hint', 'Error:  timed\nout'))
      .toBe('F04VO chromium bad-wrong-hint [aborted] | Error: timed out');
  });
});

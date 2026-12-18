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
    // FL-600: AutofillHints.addressCity and addressState have no web token;
    // the hint is written as it is, which is no token at all.
    { id: 'f04-good-address-city', name: 'City', before: OFF, editing: named(OFF, 'addressCity') },
    { id: 'f04-good-address-region', name: 'State or region', before: OFF, editing: named(OFF, 'addressState') },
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

// FL-600: the token Flutter writes for a hint it does not translate is not
// one a browser knows. A plain `<input>` given each field's token as its
// `autocomplete` shows how the browser reads it: an unknown token reads
// back as "" (the IDL attribute). Postal code's is the control, a token the
// browser knows. Written to fail when Flutter writes `address-level2` and
// `address-level1` for the city and the state.
test('good-address: the city and state tokens are not autocomplete tokens; the postal code token is (FL-600)', async ({ page }) => {
  await open(page, 'good-address');
  const read = {};
  for (const part of ['city', 'region', 'postal']) {
    const box = input(page, `f04-good-address-${part}`);
    await edit(page, box);
    read[part] = await box.evaluate((el) => {
      const probe = document.createElement('input');
      probe.setAttribute('autocomplete', el.name);
      return { token: el.name, browserReads: probe.autocomplete };
    });
  }
  expect(read).toEqual({
    city: { token: 'addressCity', browserReads: '' },
    region: { token: 'addressState', browserReads: '' },
    postal: { token: 'postal-code', browserReads: 'postal-code' },
  });
});

// FL-601: with the semantics tree on, an AutofillGroup gives the page no
// form and no inputs for the group's other fields, so the browser sees each
// field alone: a group and no group look the same. The control is a plain
// form on a page of its own, which the same count finds. Written to fail
// when a form appears.
test.describe('autofill groups (FL-601)', () => {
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

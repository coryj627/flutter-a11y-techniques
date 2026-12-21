// L3 for F05 Redundant entry on web: the fields, the box or switch that
// copies the shipping address, the second step that carries the order
// number, and what the page has as each field's value. Spec:
// docs/specs/F05-redundant-entry.md. Runs against the release build in
// build/web.
//
// A value the app puts in a field (initialValue, or a controller's text set
// by the copy) is not in the page until the field is focused: the field's
// `<input>` has an empty value, and so has Chromium's accessibility tree.
// Flutter's web engine writes a field's text into its `<input>` only while
// the field is being edited (FL-632, recorded in F12; engine source read,
// `semantics/text_field.dart`). So each filled field is read before it is
// focused, written to fail when Flutter starts writing the value, and again
// once it is focused, where the value is there: that proves the app did
// fill it.
import { test, expect } from '@playwright/test';
import { byId, technique, tabTo } from './support/techniques.js';

// Flutter attaches its text editing a moment after the tree appears.
const { open, expectCount } = technique('F05', { countLabel: 'Changes', settle: 600 });

const STREET = '12 Test Lane';
const POSTAL = 'TE1 1ST';
const ORDER = 'ORD-0042';
const STEP_TITLE = 'Step 2 of 2: Confirm your return';
const SAME = 'Billing address same as shipping address';

const input = (page, id) => byId(page, id).locator('input');

/** Clicks into the field and types, as a person does. */
async function typeInto(page, id, text) {
  await input(page, id).click();
  await page.waitForTimeout(300);
  await expect(input(page, id)).toBeFocused();
  await page.keyboard.type(text);
  await page.waitForTimeout(300);
  await expect(input(page, id)).toHaveValue(text);
}

/** The value Chromium's accessibility tree has for the text box named `name`. */
async function axValue(page, name) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  const found = nodes.filter((n) => n.role?.value === 'textbox' && n.name?.value === name);
  expect(found, `text boxes named "${name}"`).toHaveLength(1);
  return found[0].value?.value ?? '';
}

/** Focuses the field's input with Tab from the element before it. */
async function tabInto(page, id) {
  expect(await tabTo(page, input(page, id)), `Tab reached ${id}`).toBe(true);
  // WebKit wrote the value 50 ms after focus in the probe; Chromium at once.
  await page.waitForTimeout(300);
}

const ADDRESS = (slug) => ({
  shipStreet: `f05-${slug}-ship-street`,
  shipPostal: `f05-${slug}-ship-postal`,
  same: `f05-${slug}-same`,
  billStreet: `f05-${slug}-bill-street`,
  billPostal: `f05-${slug}-bill-postal`,
});

// The role the "same as shipping" control has: a checkbox in Material, a
// switch in Cupertino.
const SAME_ROLE = { 'good-same-as-shipping': 'checkbox', 'good-cupertino': 'switch' };

for (const slug of ['good-same-as-shipping', 'good-cupertino']) {
  const id = ADDRESS(slug);
  const role = SAME_ROLE[slug];

  test(`${slug}: four named text boxes and a ${role}, not checked`, async ({ page }) => {
    await open(page, slug);
    for (const name of ['Shipping street address', 'Shipping postal code', 'Billing street address', 'Billing postal code']) {
      await expect(page.getByRole('textbox', { name, exact: true })).toHaveCount(1);
    }
    const same = page.getByRole(role, { name: SAME, exact: true });
    await expect(same).toHaveCount(1);
    await expect(same).toHaveAttribute('aria-checked', 'false');
  });

  test(`${slug}: ticking copies the typed address; the billing fields are empty in the page until focused (FL-632)`, async ({ page }) => {
    await open(page, slug);
    await typeInto(page, id.shipStreet, STREET);
    await typeInto(page, id.shipPostal, POSTAL);
    // One change a key.
    await expectCount(page, slug, STREET.length + POSTAL.length);
    await page.getByRole(role, { name: SAME, exact: true }).click();
    await page.waitForTimeout(300);
    await expect(page.getByRole(role, { name: SAME, exact: true })).toHaveAttribute('aria-checked', 'true');
    // FL-632 (recorded in F12): the copy is not in the page. Written to fail when Flutter
    // writes the value into the input.
    await expect(input(page, id.billStreet)).toHaveValue('');
    await expect(input(page, id.billPostal)).toHaveValue('');
    expect(await axValue(page, 'Billing street address')).toBe('');
    // The copy is not typing: no change is counted for it.
    await expectCount(page, slug, STREET.length + POSTAL.length);
    // Focused, each field has the copied value: the app did fill it.
    await tabInto(page, id.billStreet);
    await expect(input(page, id.billStreet)).toHaveValue(STREET);
    expect(await axValue(page, 'Billing street address')).toBe(STREET);
    await tabInto(page, id.billPostal);
    await expect(input(page, id.billPostal)).toHaveValue(POSTAL);
    expect(await axValue(page, 'Billing postal code')).toBe(POSTAL);
    // The field kept the value after focus moved on.
    await expect(input(page, id.billStreet)).toHaveValue(STREET);
  });

  test(`${slug}: Tab reaches the fields and the ${role} in order, and Space on it copies`, async ({ page }) => {
    await open(page, slug);
    await typeInto(page, id.shipStreet, STREET);
    await typeInto(page, id.shipPostal, POSTAL);
    const same = byId(page, id.same);
    await page.keyboard.press('Tab');
    await page.waitForTimeout(150);
    // The focused element is the control itself or inside its identified
    // element.
    expect(await same.evaluate((e) => e.contains(document.activeElement) || e === document.activeElement)).toBe(true);
    await expect(page.getByRole(role, { name: SAME, exact: true })).toHaveAttribute('aria-checked', 'false');
    await page.keyboard.press('Space');
    await page.waitForTimeout(300);
    await expect(page.getByRole(role, { name: SAME, exact: true })).toHaveAttribute('aria-checked', 'true');
    await tabInto(page, id.billStreet);
    await expect(input(page, id.billStreet)).toHaveValue(STREET);
    await tabInto(page, id.billPostal);
    await expect(input(page, id.billPostal)).toHaveValue(POSTAL);
  });

  test(`${slug}: the copied address can be edited, and unticking leaves it`, async ({ page }) => {
    await open(page, slug);
    await typeInto(page, id.shipStreet, STREET);
    await typeInto(page, id.shipPostal, POSTAL);
    await page.getByRole(role, { name: SAME, exact: true }).click();
    await page.waitForTimeout(300);
    await input(page, id.billStreet).click();
    await page.waitForTimeout(300);
    await page.keyboard.press('End');
    await page.keyboard.type(' B');
    await page.waitForTimeout(300);
    await expect(input(page, id.billStreet)).toHaveValue(`${STREET} B`);
    await page.getByRole(role, { name: SAME, exact: true }).click();
    await page.waitForTimeout(300);
    await expect(page.getByRole(role, { name: SAME, exact: true })).toHaveAttribute('aria-checked', 'false');
    await tabInto(page, id.billPostal);
    await expect(input(page, id.billPostal)).toHaveValue(POSTAL);
  });
}

/** Types the order number into the first step of `slug` and opens the second with Enter on Next. */
async function toStepTwo(page, slug) {
  await typeInto(page, `f05-${slug}-order`, ORDER);
  // One change a key: the keys reached the field.
  await expectCount(page, slug, ORDER.length);
  expect(await tabTo(page, byId(page, `f05-${slug}-next`)), 'Tab reached Next').toBe(true);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: STEP_TITLE, level: 1 })).toBeVisible();
  await page.waitForTimeout(600);
}

// The order field of the second step. The control (good-steps) and the
// defect (bad-asks-again) go through the same steps, the same keys.
const CARRIED = { 'good-steps': ORDER, 'bad-asks-again': '' };

for (const [slug, carried] of Object.entries(CARRIED)) {
  test(`${slug}: Enter on Next opens the second step, focus on its Back button; the order number is ${carried ? 'carried' : 'asked for again'}`, async ({ page }) => {
    await open(page, slug);
    await expectCount(page, slug, 0);
    await toStepTwo(page, slug);
    // The route took focus: Back has it (S06).
    const back = page.getByRole('button', { name: 'Back' });
    await expect(back).toBeFocused();
    const order = `f05-${slug}-confirm-order`;
    await expect(page.getByRole('textbox', { name: 'Order number', exact: true })).toHaveCount(1);
    await expect(page.getByRole('textbox', { name: 'Reason for return', exact: true })).toHaveCount(1);
    // FL-632 (recorded in F12): before focus the page has no value, carried or not.
    await expect(input(page, order)).toHaveValue('');
    expect(await axValue(page, 'Order number')).toBe('');
    await tabInto(page, order);
    await expect(input(page, order)).toHaveValue(carried);
    expect(await axValue(page, 'Order number')).toBe(carried);
    // Nothing else on the step holds the number either.
    const elsewhere = await page.evaluate((text) => [...document.querySelectorAll('flt-semantics')]
      .filter((e) => e.children.length === 0 || e.getAttribute('aria-label'))
      .some((e) => (e.getAttribute('aria-label') ?? e.textContent).includes(text)), ORDER);
    expect(elsewhere).toBe(false);
  });

  test(`${slug}: Back returns to the first step with focus on Next and the number kept`, async ({ page }) => {
    await open(page, slug);
    await toStepTwo(page, slug);
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('heading', { name: STEP_TITLE, level: 1 })).toHaveCount(0);
    await page.waitForTimeout(600);
    await expect(byId(page, `f05-${slug}-next`)).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(300);
    await expect(input(page, `f05-${slug}-order`)).toBeFocused();
    await expect(input(page, `f05-${slug}-order`)).toHaveValue(ORDER);
  });
}

test('good-steps: the carried number can be corrected, and the request sent', async ({ page }) => {
  await open(page, 'good-steps');
  await toStepTwo(page, 'good-steps');
  await tabInto(page, 'f05-good-steps-confirm-order');
  await expect(input(page, 'f05-good-steps-confirm-order')).toHaveValue(ORDER);
  // Tab selects the whole value; typing replaces it.
  await page.keyboard.type('ORD-0043');
  await page.waitForTimeout(300);
  await expect(input(page, 'f05-good-steps-confirm-order')).toHaveValue('ORD-0043');
  await byId(page, 'f05-good-steps-send').click();
  await expect(byId(page, 'f05-good-steps-sent')).toHaveText('Requests sent: 1');
});

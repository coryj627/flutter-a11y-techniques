// L3 for I06 Action labels on web: what the browser's accessibility tree
// exposes. Spec: docs/specs/I06-action-labels.md. Runs against the release
// build in build/web.
//
// On the web nothing of a label for a tap or a long press is in the page
// (FL-911): the web is a limitation for this reason, and no defect of the
// bad examples can be seen here. Each control is a button with its name, and
// its actions work. The tests are written to fail when a label comes into
// the page.
import { test, expect } from '@playwright/test';
import { byId, tabTo, technique } from './support/techniques.js';

const { open, expectCount } = technique('I06', { countLabel: 'Actions' });

// slug -> the control's name, what a tap does, and every label the code sets
// in the state the example opens in and in the one after.
const EXAMPLES = {
  'good-button': ['Order 1042', 'order details shown', ['show order details']],
  'good-long-press': ['Ana Ruiz Lunch on Friday?', 'message opened', ['open message', 'pin message', 'unpin message']],
  'good-state': ['Downloads Paused', 'downloads resumed', ['resume downloads', 'pause downloads']],
  'good-cupertino': ['Visa ending 4242', 'payment card changed', ['change payment card']],
  'bad-label-lost': ['Order 1042', 'order details shown', ['show order details']],
  'bad-gesture-in-label': ['Order 1042', 'order details shown', ['double-tap to show order details']],
  'bad-sentence-label': ['Order 1042', 'order details shown', ['Shows the order details.']],
  'bad-stale-label': ['Downloads', 'downloads resumed', ['resume downloads', 'pause downloads']],
  'bad-long-press-unlabelled': ['Ana Ruiz Lunch on Friday?', 'message opened', ['open message']],
};
const HELD = ['good-long-press', 'bad-long-press-unlabelled'];
// The button beside the long press is named as the long press's label is.
const PIN = /^(Pin|Unpin) message$/;

const control = (page, slug) => page.getByRole('button', { name: EXAMPLES[slug][0], exact: true });
const last = (page, slug) => byId(page, `i06-${slug}-last`);

/** Everything the page gives assistive technology: each text and attribute under the semantics host. */
const everything = (page) => page.evaluate(() => {
  const out = [];
  const visit = (root) => {
    for (const e of root.querySelectorAll('*')) {
      for (const a of e.attributes) if (a.name !== 'style') out.push(a.value);
      for (const n of e.childNodes) if (n.nodeType === Node.TEXT_NODE) out.push(n.textContent);
      if (e.shadowRoot) visit(e.shadowRoot);
    }
  };
  visit(document.querySelector('flt-semantics-host'));
  return out.map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
});

/** No element has a label of `slug`, as a whole or in something longer; the example's own prose about it is left out. */
async function expectNoLabel(page, slug) {
  const given = (await everything(page)).filter((s) => !PIN.test(s) && !/Double-tap|double tap/.test(s));
  // The positive control: the control's own name is among what was read.
  expect(given.join(' | ')).toContain(EXAMPLES[slug][0].split(' ')[0]);
  for (const label of EXAMPLES[slug][2]) {
    expect(given.filter((s) => s.toLowerCase().includes(label.toLowerCase())), `"${label}" in the page (FL-911)`).toEqual([]);
  }
}

for (const [slug, [name, did]] of Object.entries(EXAMPLES)) {
  test.describe(slug, () => {
    test(`a button named "${name}" with no description, and its label is nowhere in the page (FL-911)`, async ({ page }) => {
      await open(page, slug);
      await expect(control(page, slug)).toHaveCount(1);
      await expect(control(page, slug)).toHaveAccessibleDescription('');
      await expect(control(page, slug)).not.toHaveAttribute('title', /./);
      await expectNoLabel(page, slug);
      await control(page, slug).click();
      await expect(last(page, slug)).toHaveText(`Last action: ${did}`);
      await expectCount(page, slug, 1);
      await expectNoLabel(page, slug);
    });
  });
}

test.describe('the keyboard', () => {
  for (const slug of ['good-button', 'good-long-press', 'good-state', 'good-cupertino']) {
    test(`${slug}: Tab reaches it, and Enter and Space act`, async ({ page }) => {
      await open(page, slug);
      // Flutter attaches its key handling late (docs/technique-guide.md).
      await page.waitForTimeout(600);
      expect(await tabTo(page, byId(page, {
        'good-button': 'i06-good-button-order',
        'good-long-press': 'i06-good-long-press-message',
        'good-state': 'i06-good-state-downloads',
        'good-cupertino': 'i06-good-cupertino-card',
      }[slug]))).toBe(true);
      await page.keyboard.press('Space');
      await expectCount(page, slug, 1);
      await page.keyboard.press('Enter');
      if (slug === 'good-cupertino') {
        // FL-002: Enter does not press a CupertinoButton. Written to fail
        // when it does. Space after it is the positive control.
        await page.waitForTimeout(600);
        await expectCount(page, slug, 1);
        await page.keyboard.press('Space');
      }
      await expectCount(page, slug, 2);
    });
  }

  test('good-long-press: the button pins the message with Enter', async ({ page }) => {
    await open(page, 'good-long-press');
    await page.waitForTimeout(600);
    expect(await tabTo(page, byId(page, 'i06-good-long-press-pin'))).toBe(true);
    await page.keyboard.press('Enter');
    await expect(last(page, 'good-long-press')).toHaveText('Last action: message pinned');
    await expect(page.getByRole('button', { name: 'Unpin message' })).toHaveCount(1);
  });
});

for (const slug of HELD) {
  test(`${slug}: a long press with the mouse pins the message`, async ({ page }) => {
    await open(page, slug);
    const box = await control(page, slug).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(900);
    await page.mouse.up();
    await expect(last(page, slug)).toHaveText('Last action: message pinned');
    await expectCount(page, slug, 1);
    await expect(page.getByRole('button', { name: 'Ana Ruiz Lunch on Friday? Pinned', exact: true })).toHaveCount(1);
  });
}

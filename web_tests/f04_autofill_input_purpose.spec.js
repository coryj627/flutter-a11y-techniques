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
  BUTTON_HELP, EXPECTED, EXPECTED_STOPS, FIELD_HELP, GROUP_HELP, LATE, SECURE_HELP, TEXT_HELP, abortedRecord, holdWalk, judgeSoFar,
  judgeWalk, newPhrases, record, speechOf,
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
    // The value reached the input, and the input hides it.
    await expect(password).toHaveValue('fake-pw-1');
    await expect(password).toHaveAttribute('type', 'password');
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
    // And an input in it has its form, as the editing check below reads it.
    expect(await page.locator('input').first().evaluate((el) => el.form !== null)).toBe(true);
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
// unrelated walk, and take the right one, its positive control. The walk
// itself, with failures injected at each await, is tested in
// tool/test_voiceover_web_f04.py.
test.describe('the web VoiceOver judge', () => {
  const [FIELD] = FIELD_HELP;
  const [SECURE] = SECURE_HELP;
  const [TEXT] = TEXT_HELP;
  const [GROUP] = GROUP_HELP;
  const NOTE = 'Claude, Build finished group, To open the notifications menu, press Control-Option-N.';
  const right = (slug) => EXPECTED[slug].map((p) => [p]);
  const index = (slug, phrase) => EXPECTED[slug].indexOf(phrase);
  /** Each stop with the help heard on its kind of stop. */
  const helped = (slug) => right(slug).map((stop) => {
    const [p] = stop;
    if (p.endsWith(' secure text field')) return [p, SECURE];
    if (p.endsWith(' edit text')) return [p, FIELD];
    if (p.startsWith('Changes:') || p.startsWith('Accounts created:')) return [p, TEXT];
    return stop;
  });
  const verdict = (slug, stops, end = true) => judgeWalk(slug, stops, end).verdict;
  const at = (slug, phrase, stop, walk = right(slug)) => walk.map((s, i) => (i === index(slug, phrase) ? stop : s));

  test('every example\'s right walk is right, with or without its help', () => {
    for (const slug of Object.keys(EXPECTED)) {
      expect(verdict(slug, right(slug)), slug).toBe('right');
      expect(verdict(slug, helped(slug)), `${slug} with help`).toBe('right');
      // Both forms of a field's help, as Chromium gave them.
      const both = helped(slug).map((s) => (s[1] === FIELD ? [...s, FIELD_HELP[1]] : s));
      expect(verdict(slug, both), `${slug} with both forms`).toBe('right');
    }
  });

  test('every stop is judged, the page\'s opening too', () => {
    expect(verdict('good-address', at('good-address', 'heading level 2 Example', ['heading level 2 Examples']))).toBe('wrong');
    expect(verdict('good-address', at('good-address', 'Good example for Autofill and input purpose. Material.', [])))
      .toBe('wrong');
    // good-cupertino's opening is not good-address's.
    expect(verdict('good-cupertino', [...right('good-address').slice(0, 3), ...right('good-cupertino').slice(3)]))
      .toBe('wrong');
  });

  test('help is taken out only on the kind of stop it was heard on', () => {
    expect(speechOf(['  Full name   edit text ', FIELD, ''], FIELD_HELP)).toEqual(['Full name edit text']);
    const swap = (slug, phrase, help) => at(slug, phrase, [phrase, help]);
    expect(verdict('bad-no-group', swap('bad-no-group', 'New password secure text field', FIELD))).toBe('wrong');
    expect(verdict('bad-no-group', swap('bad-no-group', 'Email edit text', SECURE))).toBe('wrong');
    expect(verdict('good-address', swap('good-address', 'City edit text', TEXT))).toBe('wrong');
    expect(verdict('good-new-account', swap('good-new-account', 'Create account button', FIELD))).toBe('wrong');
    expect(verdict('good-address', swap('good-address', 'Changes: 0', FIELD))).toBe('wrong');
    expect(verdict('good-address', swap('good-address', 'heading level 2 Example', TEXT))).toBe('wrong');
    // A button's help, as WebKit gave it late: on the button only.
    expect(verdict('good-new-account', at('good-new-account', 'Create account button',
      ['Create account button', `${LATE}${BUTTON_HELP[0]}`]))).toBe('right');
    expect(verdict('good-new-account', swap('good-new-account', 'Create account button', BUTTON_HELP[0]))).toBe('right');
    expect(verdict('good-new-account', swap('good-new-account', 'Email edit text', BUTTON_HELP[0]))).toBe('wrong');
    expect(verdict('good-new-account', swap('good-new-account', 'Accounts created: 0', BUTTON_HELP[0]))).toBe('wrong');
    expect(verdict('good-new-account', at('good-new-account', 'Create account button', [BUTTON_HELP[0]]))).toBe('wrong');
    // The same help on its own kind of stop: right.
    expect(verdict('bad-no-group', swap('bad-no-group', 'New password secure text field', SECURE))).toBe('right');
    // Help that was never heard, of any kind, is speech.
    expect(verdict('good-address', swap('good-address', 'City edit text', 'You are currently on a text field.'))).toBe('wrong');
  });

  test('a stop on text where only its help was caught is incomplete, unless another stop is wrong', () => {
    const missed = at('good-new-account', 'Accounts created: 0', [TEXT]);
    expect(verdict('good-new-account', missed)).toBe('incomplete');
    // Nothing at all is not help: wrong.
    expect(verdict('good-new-account', at('good-new-account', 'Accounts created: 0', []))).toBe('wrong');
    // Only on text, where it was heard: a field or a button with help alone is wrong.
    expect(verdict('good-new-account', at('good-new-account', 'Email edit text', [FIELD]))).toBe('wrong');
    expect(verdict('good-new-account', at('good-new-account', 'Create account button', [TEXT]))).toBe('wrong');
    // A plainly wrong stop elsewhere, before or after it, wins.
    expect(verdict('good-new-account', at('good-new-account', 'Email edit text', ['Email'], missed))).toBe('wrong');
    expect(verdict('good-new-account', [...missed, ['Back button']])).toBe('wrong');
    // A missing stop is still wrong.
    expect(verdict('good-new-account', missed.filter((_, i) => i !== index('good-new-account', 'Email edit text'))))
      .toBe('wrong');
    // The count's stop with its help alone, then the count again: incomplete.
    expect(verdict('good-one-time-code', [...right('good-one-time-code').slice(0, -1), [TEXT], ['Changes: 0']]))
      .toBe('incomplete');
  });

  test('a stop that is not exactly its phrase is wrong', () => {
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
      expect(verdict('good-address', at('good-address', 'City edit text', stop)), name).toBe('wrong');
    }
  });

  test('a stop missing or added is wrong', () => {
    const walk = right('bad-no-group');
    expect(verdict('bad-no-group', walk.slice(0, -1))).toBe('wrong');
    expect(verdict('bad-no-group', [...walk, ['Back button']])).toBe('wrong');
    expect(verdict('bad-no-group', right('good-new-account'))).toBe('wrong');
  });

  test('after the count only the count, its help, or one "end of group" with a group\'s help may come', () => {
    const walk = right('good-one-time-code');
    // The measured endings: the count's help, then the count again; and
    // "end of group" with a group's help.
    expect(verdict('good-one-time-code', [...walk, [TEXT], ['Changes: 0']])).toBe('right');
    expect(verdict('good-one-time-code', [...walk, ['end of group', GROUP]])).toBe('right');
    expect(verdict('good-one-time-code', [...walk, ['Changes: 0', TEXT], [NOTE, TEXT]])).toBe('incomplete-notification');
    for (const [name, extra] of Object.entries({
      field: [['Verification code edit text']],
      merged: [['Changes: 0 end of group']],
      nothing: [[]],
      'two group ends': [['end of group'], ['end of group']],
      'group help on the count': [['Changes: 0', GROUP]],
      'group help alone': [[GROUP]],
      // Codex, F04 round 1: help of two kinds with no speech.
      'group help then text help': [[GROUP, TEXT]],
      'text help then group help': [[TEXT, GROUP]],
      'text help with "end of group"': [['end of group', TEXT]],
      'a notification and group help': [[NOTE, GROUP]],
      'a notification and both helps': [[NOTE, TEXT, GROUP]],
      'field help': [[FIELD]],
    })) {
      expect(verdict('good-one-time-code', [...walk, ...extra]), name).toBe('wrong');
    }
    // "end of group" before the count is wrong: it is allowed only after it.
    expect(verdict('good-one-time-code', [...walk.slice(0, -1), ['end of group'], walk[walk.length - 1]])).toBe('wrong');
    const early = [...walk.slice(0, -2), ['Changes: 0'], ...walk.slice(-2)];
    expect(verdict('good-one-time-code', early)).toBe('wrong');
  });

  test('a late phrase may only be its stop\'s help', () => {
    const late = (phrase, extra) => at('good-address', phrase, [phrase, `${LATE}${extra}`]);
    expect(verdict('good-address', late('City edit text', FIELD))).toBe('right');
    expect(verdict('good-address', late('Changes: 0', TEXT))).toBe('right');
    expect(verdict('good-address', late('City edit text', 'State or region edit text'))).toBe('wrong');
    expect(verdict('good-address', late('City edit text', TEXT))).toBe('wrong');
    expect(verdict('good-address', late('Changes: 0', 'Back button'))).toBe('wrong');
    expect(verdict('good-address', late('Changes: 0', GROUP))).toBe('wrong');
    // A late phrase cannot mend a stop that was wrong when its move ended.
    expect(verdict('good-address', at('good-address', 'City edit text', [`${LATE}City edit text`]))).toBe('wrong');
    expect(verdict('good-address', at('good-address', 'City edit text', [FIELD, `${LATE}City edit text`]))).toBe('wrong');
  });

  test('a walk that did not reach the end, or heard a notification, is incomplete', () => {
    expect(verdict('good-cupertino', right('good-cupertino'), false)).toBe('incomplete');
    expect(verdict('good-cupertino', right('good-cupertino').slice(0, -1), false)).toBe('incomplete');
    expect(verdict('good-cupertino', [], false)).toBe('incomplete');
    const noted = right('good-cupertino').map((s, i) => (i === 4 ? [...s, NOTE] : s));
    expect(verdict('good-cupertino', noted)).toBe('incomplete-notification');
    expect(verdict('good-cupertino', right('good-cupertino').map((s, i) => (i === 4 ? [NOTE] : s))))
      .toBe('incomplete-notification');
  });

  test('a wrong walk stays wrong whatever else happened', () => {
    const bad = at('good-cupertino', 'Given name edit text', ['Given name']);
    expect(verdict('good-cupertino', bad, false)).toBe('wrong');
    expect(verdict('good-cupertino', bad.map((s, i) => (i === 5 ? [...s, NOTE] : s)))).toBe('wrong');
    expect(verdict('good-cupertino', [...bad.slice(0, -1), [TEXT], ['Changes: 0']])).toBe('wrong');
  });

  test('a walk still going is wrong only once nothing later can undo it', () => {
    const walk = right('good-address');
    const city = index('good-address', 'City edit text');
    // Right so far, the last stop still growing: pending.
    expect(judgeSoFar('good-address', walk.slice(0, city)).verdict).toBe('pending');
    expect(judgeSoFar('good-address', [...walk.slice(0, city), []]).verdict).toBe('pending');
    expect(judgeSoFar('good-address', [...walk.slice(0, city), [FIELD]]).verdict).toBe('pending');
    // Missing stops are not judged until the walk is over.
    expect(judgeSoFar('good-address', walk.slice(0, -1)).verdict).toBe('pending');
    // A wrong phrase on the growing stop, or on one before it: wrong.
    expect(judgeSoFar('good-address', [...walk.slice(0, city), ['Town edit text']]).verdict).toBe('wrong');
    expect(judgeSoFar('good-address', [...walk.slice(0, city), ['City edit text', 'x']]).verdict).toBe('wrong');
    expect(judgeSoFar('good-address', [...walk.slice(0, city), [], ['State or region edit text']]).verdict).toBe('wrong');
    // Codex, F04 round 1: a stop whose move is done, with no speech or only
    // a field's help, is wrong at once.
    expect(judgeSoFar('good-address', [...walk.slice(0, city), []], false).verdict).toBe('wrong');
    expect(judgeSoFar('good-address', [...walk.slice(0, city), [FIELD]], false).verdict).toBe('wrong');
    expect(judgeSoFar('good-address', [...walk.slice(0, city), ['City edit text']], false).verdict).toBe('pending');
    // Codex, F04 round 2: after the count, a group's help alone may still be
    // followed by "end of group" while its stop grows; done without it, it
    // is wrong. Help of both kinds can never fit, growing or not.
    const [G, T] = [GROUP_HELP[0], TEXT_HELP[0]];
    expect(judgeSoFar('good-address', [...walk, [G]]).verdict).toBe('pending');
    expect(judgeSoFar('good-address', [...walk, [NOTE, G]]).verdict).toBe('pending');
    expect(judgeSoFar('good-address', [...walk, [G, 'end of group']]).verdict).toBe('pending');
    expect(judgeSoFar('good-address', [...walk, [G]], false).verdict).toBe('wrong');
    expect(judgeWalk('good-address', [...walk, [G]], true).verdict).toBe('wrong');
    expect(judgeWalk('good-address', [...walk, [G, 'end of group']], true).verdict).toBe('right');
    for (const tail of [[G, T], [T, G], [G, NOTE, T]]) {
      expect(judgeSoFar('good-address', [...walk, tail]).verdict, JSON.stringify(tail)).toBe('wrong');
    }
    expect(judgeSoFar('good-address', [...walk, ['Changes: 0', G]]).verdict).toBe('wrong');
    expect(judgeSoFar('good-address', [...walk, ['end of group', T]]).verdict).toBe('wrong');
  });

  test('a held wrong is definitive: nothing later in the walk turns it back', () => {
    // Codex, F04 round 2, the mirror of "wrong is final", checked over every
    // stop of every walk: whatever a growing stop has heard (up to two
    // phrases from a vocabulary of the walk's phrases, every help, "end of
    // group", a notification and a stray), if the walk so far is wrong then
    // one more phrase in that stop, the stop completing, a late phrase, a
    // further stop and the walk's end all leave it wrong.
    const NOTICE = 'Claude, Build finished group, To open the notifications menu, press Control-Option-N.';
    const helps = [...FIELD_HELP, ...SECURE_HELP, ...TEXT_HELP, ...GROUP_HELP, ...BUTTON_HELP];
    const failures = [];
    let wrongs = 0;
    for (const slug of Object.keys(EXPECTED_STOPS)) {
      const walk = right(slug);
      const count = walk[walk.length - 1];
      const vocab = [...new Set([...EXPECTED[slug], ...helps, 'end of group', NOTICE, 'Back button'])];
      const seqs = [[], ...vocab.map((a) => [a]), ...vocab.flatMap((a) => vocab.map((b) => [a, b]))];
      const prefixes = [...walk.map((_, i) => walk.slice(0, i)), walk, [...walk, ['end of group', GROUP_HELP[0]]],
        [...walk, count]];
      for (const prefix of prefixes) {
        for (const seq of seqs) {
          const stops = [...prefix, seq];
          if (judgeSoFar(slug, stops).verdict !== 'wrong') continue;
          wrongs += 1;
          const later = [
            ...vocab.map((x) => [`+ ${x}`, judgeSoFar(slug, [...prefix, [...seq, x]])]),
            ['done', judgeSoFar(slug, stops, false)],
            ['late help', judgeSoFar(slug, [...prefix, [...seq, `${LATE}${GROUP_HELP[0]}`]], false)],
            ['then a stop', judgeSoFar(slug, [...stops, count])],
            ['ended', judgeWalk(slug, stops, true)],
            ['cut short', judgeWalk(slug, stops, false)],
          ];
          for (const [what, judged] of later) {
            if (judged.verdict !== 'wrong') {
              failures.push(`${slug} after ${prefix.length} stops, ${JSON.stringify(seq)}, ${what}: ${judged.verdict}`);
            }
          }
        }
      }
    }
    expect(failures.slice(0, 10)).toEqual([]);
    expect(wrongs).toBeGreaterThan(10000);
  });

  test('holdWalk holds a wrong walk\'s record under "walk", and nothing else', () => {
    const held = new Map();
    const log = { hold: (key, line) => held.set(key, line) };
    const walk = right('good-address');
    holdWalk({ browser: 'chromium', slug: 'good-address', stops: walk.slice(0, 5), log });
    expect(held.size).toBe(0);
    holdWalk({ browser: 'chromium', slug: 'good-address', stops: [...walk.slice(0, 4), ['Town edit text']], log });
    expect(held.get('walk')).toMatch(/^F04VO chromium good-address \[verdict wrong\] \| .* \/ Town edit text$/);
  });

  test('new phrases keep each change, and drop empty reads and the phrase from before', () => {
    expect(newPhrases('Back button', ['Back button', '', 'City edit text', 'City edit text', FIELD, '']))
      .toEqual(['City edit text', FIELD]);
    expect(newPhrases('x', ['', ''])).toEqual([]);
  });

  test('records carry the slug and verdict before the speech', () => {
    const stops = [['City edit text', FIELD], []];
    expect(record('webkit', 'good-address', stops, { verdict: 'wrong' }))
      .toBe(`F04VO webkit good-address [verdict wrong] | City edit text + ${FIELD} / (nothing)`);
    expect(abortedRecord('chromium', 'bad-wrong-hint', 'Error:  timed\nout'))
      .toBe('F04VO chromium bad-wrong-hint [aborted] | Error: timed out');
  });
});

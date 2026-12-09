// How web_tests/vo/c14_menu_button_vo.spec.js judges what VoiceOver says in
// each example: on Sort before it is activated, as the menu opens, on the
// moves through the menu, and after Escape. Kept apart from the spec, with
// no VoiceOver and no browser, so that web_tests/c14_menu_button.spec.js
// can test it on made-up phrases in CI, as C11's c11_vo_walks.js is.
//
// Each phrase is judged alone, never the phrases joined, so a name in one
// phrase and a role in another cannot pass for an item. The forms below are
// VoiceOver's in Chromium as C08's, I08's and C11's recordings heard them
// ("<name>, button", a state word after the name); "<name>, menu item" is
// how VoiceOver reads role=menuitem.
//
// What is judged is what the examples give, which is the limitation
// (docs/specs/C14-menu-button.md): no example's Sort says that it opens a
// menu (FL-775), so "pop-up" or "menu" on Sort is wrong, and a test fails
// when Flutter gives it; the items of MenuAnchor and CupertinoMenuAnchor
// are buttons, not menu items (FL-776).

export const ALL = ['good-anchor', 'good-popup', 'good-cupertino', 'bad-no-autofocus', 'bad-popup-child'];

/** The examples whose menu is a PopupMenuButton's: role=menu, items role=menuitem. */
export const POPUPS = ['good-popup', 'bad-popup-child'];

/** The examples whose first item takes DOM focus when the menu opens. */
export const AUTOFOCUS = ['good-anchor', 'good-cupertino'];

export const ITEMS = ['Name', 'Date', 'Size'];

const EXPANDED = /\bexpanded\b/i;
const COLLAPSED = /\bcollapsed\b/i;
const BUTTON = /\bbutton\b/i;
const MENU_ITEM = /\bmenu ?item\b/i;
/** What VoiceOver says for aria-haspopup: "pop-up button", "menu pop-up". */
const POPUP = /\bpop-?up\b/i;

/**
 * VoiceOver's own hints, which it reads after a pause on an element: where
 * the cursor is ("You are currently on a button, inside of web content."),
 * and how to act on it ("To click this button, press Control-Option-Space.").
 * Each is matched as a whole sentence, so that only the hint is removed
 * from a phrase and any speech before or after it is still judged.
 */
const HINT_SENTENCES = [
  /You are currently (?:on|in)\b[^.]*\.?/g,
  /\bTo [^.,]+, press Control-Option[^.]*\.?/g,
];

/**
 * A macOS notification read aloud while the recording runs: it is not the
 * page's speech, so the whole phrase is left out.
 */
export const isNotification = (phrase) => /\bTo open the notifications menu, press Control-Option-N\b/.test(phrase);

/**
 * The page's speech in `phrase`: the phrase with VoiceOver's hint sentences
 * taken out and trimmed, or '' for a hint alone or a notification.
 */
export function speech(phrase) {
  if (isNotification(phrase)) return '';
  let out = phrase;
  for (const re of HINT_SENTENCES) out = out.replace(re, ' ');
  return out.replace(/\s+/g, ' ').trim();
}

/** The page's speech in `phrases`, hints taken out, phrases with none dropped. */
export const heardOf = (phrases) => phrases.map(speech).filter((p) => p !== '');

/**
 * The texts of the example screen around the menu, other than Sort, which
 * is judged on its own: the app bar's Back button, a level-1 heading, the
 * examples' titles (lib/techniques/c14_menu_button/c14_menu_button.dart),
 * the line that says whether it is a good or a bad example, a bad
 * example's defect, the "Example" heading, and the card's own texts
 * (_Photos in lib/techniques/c14_menu_button/examples.dart): "Trip photos",
 * the status line, and Share.
 */
export const SCREEN = [
  /\bBack\b/,
  /\bheading level 1\b/i,
  /\bMenuAnchor with focus on its first item\b/,
  /\bPopupMenuButton with an icon\b/,
  /\bCupertinoMenuAnchor with focus on its first item\b/,
  /\bMenuAnchor as it comes\b/,
  /\bPopupMenuButton with a child\b/,
  /\b(?:Good|Bad) example for Menu and menu button\b/i,
  /\bDefect\b/,
  /\bExample\b/,
  /\bTrip photos\b/,
  /\bSorted by\b/,
  /\bShare\b/,
];

/** Whether `phrase` reads the screen around the menu (SCREEN). */
export const readsScreen = (raw) => { const p = speech(raw); return p !== '' && SCREEN.some((re) => re.test(p)); };

/** The items `phrase` names. */
export const itemsIn = (raw) => { const p = speech(raw); return ITEMS.filter((i) => new RegExp(`\\b${i}\\b`).test(p)); };

/**
 * Whether `phrase` reads the item `name` with the role the example gives
 * it: "menu item" in a PopupMenuButton's menu, "button" in an anchor's,
 * which gives no menu item role (FL-776).
 */
export function item(raw, slug, name) {
  const p = speech(raw);
  if (!new RegExp(`\\b${name}\\b`).test(p) || itemsIn(p).length !== 1) return false;
  return POPUPS.includes(slug) ? MENU_ITEM.test(p) : BUTTON.test(p) && !MENU_ITEM.test(p);
}

/** Sort's state before activation and after Escape: "collapsed" for a PopupMenuButton, none for an anchor. */
const closedState = (slug) => (POPUPS.includes(slug) ? 'collapsed' : null);

/** Sort's name: bad-popup-child's has "Show menu", its tooltip, with it. */
const sortName = (slug) => (slug === 'bad-popup-child' ? /\bShow menu\b.*\bSort\b|\bSort\b.*\bShow menu\b/ : /\bSort\b/);

/**
 * Whether `phrase` reads Sort as a button, in `state`: 'collapsed', or
 * null (no state word: an anchor's button has none, FL-776); never as a
 * pop-up (FL-775).
 */
export function sort(raw, slug, state) {
  const p = speech(raw);
  if (p === '' || !sortName(slug).test(p) || !BUTTON.test(p) || POPUP.test(p)) return false;
  if (itemsIn(p).length > 0) return false;
  const e = EXPANDED.test(p);
  const c = COLLAPSED.test(p);
  if (state === 'collapsed') return c && !e;
  return !e && !c;
}

/**
 * The first of `phrases`, its hints left out, that says a state that is
 * not `state`, with why, or null. Every phrase is looked at, since
 * VoiceOver announces a change of state with the word alone. Where the
 * button has no state (`state` null), either word is wrong; with the menu
 * open, Sort is out of the page (a PopupMenuButton's, FL-777) or has no
 * state (an anchor's), so either word is wrong there too.
 */
export function stateProblem(phrases, state) {
  for (const p of heardOf(phrases)) {
    const e = EXPANDED.test(p);
    const c = COLLAPSED.test(p);
    if (state === null && (e || c)) return `a state was said where there is none: "${p}"`;
    if (state === 'collapsed' && e) return `"expanded" was said with the menu closed: "${p}"`;
  }
  return null;
}

/** Whether `phrase` says that Sort opens a menu, which no example's does (FL-775). */
const saysPopup = (raw) => POPUP.test(speech(raw));

const said = (phrases) => phrases.join(' / ');
const wrong = (reason) => ({ verdict: 'wrong', reason });
const right = (reason) => ({ verdict: 'right', reason });

/**
 * Judges what VoiceOver says when its cursor is put on Sort, before it is
 * activated: something said, nothing of the screen around it or of the
 * menu, no state word but "collapsed" for a PopupMenuButton (none for an
 * anchor), nothing that says it opens a menu, and Sort read as a button.
 */
export function judgeButton(slug, phrases) {
  const heard = heardOf(phrases);
  if (heard.length === 0) return wrong('nothing was said on Sort');
  const other = heard.find((p) => readsScreen(p) || itemsIn(p).length > 0);
  if (other) return wrong(`something other than Sort was read: "${other}"`);
  const popup = heard.find(saysPopup);
  if (popup) return wrong(`Sort was said to open a menu, which no widget gives (FL-775): "${popup}"`);
  const state = closedState(slug);
  const contradiction = stateProblem(heard, state);
  if (contradiction) return wrong(contradiction);
  const off = heard.find((p) => /\bSort\b/.test(p) && !sort(p, slug, state));
  if (off) return wrong(`Sort was not read as a button${state ? `, ${state}` : ' with no state'}: "${off}"`);
  return heard.some((p) => sort(p, slug, state))
    ? right(`Sort, a button${state ? `, ${state}` : ', with no state'}`)
    : wrong(`Sort was never read: ${said(heard)}`);
}

/**
 * Judges what VoiceOver says as the menu opens, after its activation of
 * Sort and before any move:
 *
 * - nothing of the screen around the menu, and no state word: an anchor's
 *   Sort has none, and a PopupMenuButton's has left the page (FL-777);
 * - where DOM focus moves to the first item (AUTOFOCUS), something must
 *   have been said, and Name read as a button, and no other item;
 * - in a PopupMenuButton's menu DOM focus is on no item (FL-780):
 *   something must have been said, of the menu ("menu", or an item as a
 *   menu item), and no item but Name;
 * - in bad-no-autofocus, DOM focus stays on Sort (FL-778): no item may be
 *   read. What is said, if anything, can only be Sort again: VoiceOver is
 *   not told that a menu opened, which is the defect, and silence is what
 *   it is measured to give. The spec's own checks show that the menu did
 *   open, and the moves that it can be reached.
 */
export function judgeOpening(slug, opened) {
  const heard = heardOf(opened);
  const behind = heard.find(readsScreen);
  if (behind) return wrong(`the screen around the menu was read as it opened: "${behind}"`);
  const contradiction = stateProblem(heard, null);
  if (contradiction) return wrong(contradiction);
  if (slug === 'bad-no-autofocus') {
    const inside = heard.find((p) => itemsIn(p).length > 0);
    if (inside) return wrong(`an item was read, where focus stays on Sort: "${inside}"`);
    const other = heard.find((p) => !sort(p, slug, null));
    if (other) return wrong(`something other than Sort was read: "${other}"`);
    return right(heard.length ? 'Sort again; nothing of the menu' : 'nothing: no item was read');
  }
  if (heard.length === 0) return wrong('nothing was said as the menu opened');
  const stray = heard.find((p) => itemsIn(p).some((i) => i !== 'Name'));
  if (stray) return wrong(`an item other than the first was read as the menu opened: "${stray}"`);
  const stale = heard.find((p) => /\bSort\b/.test(p));
  if (stale) return wrong(`Sort was read as the menu opened: "${stale}"`);
  if (AUTOFOCUS.includes(slug)) {
    return heard.some((p) => item(p, slug, 'Name'))
      ? right('Name was read as a button')
      : wrong(`Name was not read as a button: ${said(heard)}`);
  }
  return heard.some((p) => /\bmenu\b/i.test(p) || item(p, slug, 'Name'))
    ? right('the menu was read')
    : wrong(`nothing of the menu was read: ${said(heard)}`);
}

/**
 * The items each move must read, one a move, in order: on from Name to
 * Date and Size (VO-Right) where focus went to Name (AUTOFOCUS); on from
 * Sort to Name and Date in bad-no-autofocus, whose items come after Sort
 * in the page; Name and Date by Tab in a PopupMenuButton's menu, where the
 * arrow keys do nothing (FL-779) and DOM focus is on no item.
 */
export const walkOrder = (slug) => (AUTOFOCUS.includes(slug) ? ['Date', 'Size'] : ['Name', 'Date']);

/**
 * Judges the moves through the open menu. `moves` holds one array per
 * move, the phrases that move caused, kept apart; each is judged alone:
 *
 * - there must be as many moves as walkOrder has items, and each must have
 *   said something;
 * - no phrase may read the screen around the menu, or Sort, or say a state;
 * - the n-th move must read the n-th item of walkOrder with the example's
 *   role (item), and no other item: a stuck, reversed or merged walk is
 *   wrong.
 */
export function judgeWalk(slug, moves) {
  const order = walkOrder(slug);
  if (moves.length !== order.length) return wrong(`${moves.length} moves were made, not ${order.length}`);
  for (const [i, move] of moves.entries()) {
    const heard = heardOf(move);
    const n = i + 1;
    if (heard.length === 0) return wrong(`move ${n} said nothing`);
    const behind = heard.find(readsScreen);
    if (behind) return wrong(`move ${n} read the screen around the menu: "${behind}"`);
    const trigger = heard.find((p) => /\bSort\b/.test(p));
    if (trigger) return wrong(`move ${n} read Sort, which is outside the menu: "${trigger}"`);
    const contradiction = stateProblem(heard, null);
    if (contradiction) return wrong(`move ${n}: ${contradiction}`);
    const merged = heard.find((p) => itemsIn(p).length > 1);
    if (merged) return wrong(`move ${n} read ${itemsIn(merged).join(' and ')} in one phrase: "${merged}"`);
    const want = order[i];
    const other = heard.find((p) => itemsIn(p).some((x) => x !== want));
    if (other) return wrong(`move ${n} read ${itemsIn(other)[0]}, not ${want}: "${other}"`);
    if (!heard.some((p) => item(p, slug, want))) {
      return wrong(`move ${n} did not read ${want} as a ${POPUPS.includes(slug) ? 'menu item' : 'button'}: ${said(heard)}`);
    }
  }
  return right(`read, one a move: ${order.join(', then ')}`);
}

/**
 * Judges what VoiceOver says after Escape: the return to Sort must be
 * announced, and nothing else read: nothing of the menu, which is gone,
 * nothing of the screen around it, no state but "collapsed" for a
 * PopupMenuButton (none for an anchor), and Sort read as a button.
 *
 * In bad-no-autofocus the moves have put VoiceOver, and DOM focus with it,
 * on an item that keyboard focus never reached: Escape from there closes
 * the menu, as the web spec measures with Tab, and leaves DOM focus on
 * nothing of the page, so nothing brings VoiceOver back to Sort (FL-778,
 * the defect's consequence). There nothing said, or Sort, is right; the
 * menu, the screen, or a state is still wrong.
 */
export function judgeReturn(slug, escaped) {
  const heard = heardOf(escaped);
  if (heard.length === 0) {
    return slug === 'bad-no-autofocus'
      ? right('nothing: DOM focus left the page with the menu (FL-778)')
      : wrong('nothing was said after Escape: no return to Sort was announced');
  }
  const inside = heard.find((p) => itemsIn(p).length > 0);
  if (inside) return wrong(`the menu was read after Escape: "${inside}"`);
  const behind = heard.find(readsScreen);
  if (behind) return wrong(`the screen around the menu was read after Escape: "${behind}"`);
  const state = closedState(slug);
  const contradiction = stateProblem(heard, state);
  if (contradiction) return wrong(contradiction);
  const off = heard.find((p) => /\bSort\b/.test(p) && !sort(p, slug, state));
  if (off) return wrong(`Sort was not read as a button${state ? `, ${state}` : ' with no state'}: "${off}"`);
  if (heard.some((p) => sort(p, slug, state))) return right(`back on Sort${state ? `, ${state}` : ''}`);
  return wrong(`the return to Sort was not announced: ${said(heard)}`);
}

/**
 * Where DOM focus may be once Escape has closed the menu: on Sort, or, in
 * bad-no-autofocus, also on nothing of the page, where VoiceOver's moves
 * took DOM focus to an item (judgeReturn).
 */
export const focusAfterEscape = (slug) => (slug === 'bad-no-autofocus' ? ['open', 'outside'] : ['open']);

/**
 * The phrases an action caused, from `observations`, the successive reads
 * of VoiceOver's last phrase after the action, given `before`, the read
 * just before it. Only speech left unchanged from before the action is
 * dropped: once something else has been heard, a return to the
 * before-action phrase is new speech and is kept. As C11's.
 */
export function newPhrases(before, observations) {
  const out = [];
  let last = before;
  for (const now of observations) {
    if (!now) continue;
    if (now !== last) out.push(now);
    last = now;
  }
  return out;
}

/**
 * The log records of one example's VoiceOver run, one per row of the
 * transcript, each with a key of its own (`<slug>-button`, `<slug>-opened`,
 * `<slug>-moves`, `<slug>-escape`), since tool/voiceover_web.py keeps the
 * last record per browser and key. Each holds what was heard, what the page
 * showed, and the verdict after it.
 */
export function records(browser, slug, { button, onButton, opened, isShown, focus, opening, moves, walk, escaped, after, back }) {
  const s = (phrases) => phrases.join(' / ') || '(nothing new)';
  const closed = after ? `${after.ok ? 'closed' : 'not closed'}; ${after.status}; focus on ${after.focus}` : '';
  return [
    `C14VO ${browser} ${slug}-button | ${s(button)} (${onButton.verdict}: ${onButton.reason})`,
    `C14VO ${browser} ${slug}-opened | ${s(opened)} [shown: ${isShown}; focus on ${focus}] (${opening.verdict}: ${opening.reason})`,
    `C14VO ${browser} ${slug}-moves | ${moves.map((m, i) => `move ${i + 1}: ${s(m)}`).join('; ') || '(no moves)'} (${walk.verdict}: ${walk.reason})`,
    `C14VO ${browser} ${slug}-escape | ${s(escaped)} [${closed}] (${back.verdict}: ${back.reason})`,
  ];
}

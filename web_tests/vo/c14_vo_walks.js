// How web_tests/vo/c14_menu_button_vo.spec.js judges what VoiceOver says in
// each example: on Sort before it is activated, as the menu opens, on the
// moves through the menu, and after Escape. Kept apart from the spec, with
// no VoiceOver and no browser, so that web_tests/c14_menu_button.spec.js
// can test it on made-up phrases in CI, as C11's c11_vo_walks.js is.
//
// Each phrase is judged alone and whole: it must be one of the forms of the
// element it must be (sortForm, itemForm, MENU_FORM), so a name in one
// phrase and a role in another, or a role borrowed from another element,
// cannot pass. VoiceOver's hints and macOS notifications are handled by
// exact copies of C11's helpers (HINT_SENTENCES to isHint), and every judge
// refuses a capture that mixes a notification with page speech first.

export const ALL = ['good-anchor', 'good-popup', 'good-cupertino', 'bad-no-autofocus', 'bad-popup-child'];

/** The examples whose menu is a PopupMenuButton's: role=menu, items role=menuitem. */
export const POPUPS = ['good-popup', 'bad-popup-child'];

/** The examples whose first item takes DOM focus when the menu opens. */
export const AUTOFOCUS = ['good-anchor', 'good-cupertino'];

export const ITEMS = ['Name', 'Date', 'Size'];

const EXPANDED = /\bexpanded\b/i;
const COLLAPSED = /\bcollapsed\b/i;
/** What VoiceOver says for aria-haspopup: "pop-up button", "menu pop-up". */
const POPUP = /\bpop-?up\b/i;

// From here to isHint: copied whole from web_tests/vo/c11_vo_walks.js
// (origin/c11-popover); keep the two the same.

/**
 * VoiceOver's own hints, which it reads after a pause on an element: where
 * the cursor is ("You are currently on a button, inside of web content.",
 * "You are currently in a group."), and how to act on it ("To click this
 * button, press Control-Option-Space."). Each is matched as a whole
 * sentence, so that only the hint is removed from a phrase and any speech
 * before or after it in the same phrase is still judged (Codex, round 4).
 */
const HINT_SENTENCES = [
  // Where the cursor is, in its exact shape: the role VoiceOver names (its
  // multi-word roles first, then one word, or a heading's level), and where it is ("inside of web content"),
  // with or without its full stop. Bounded, so that page speech after a hint
  // with no full stop is kept, and the hint's role word never lends a role
  // to it (Codex, review round 5 of C09, and the C11 check after it).
  /You are currently (?:on|in) (?:a|an) (?:heading level \d|(?:radio|pop up|menu|toggle|disclosure triangle|tab) button|(?:secure )?text field|search (?:field|text field)|check ?box|combo box|list box|menu (?:item|bar)|tab group|web (?:area|content)|alert dialog|[a-z]+)(?:, inside of (?:a |an )?(?:web content|web area|dialog|alert dialog|group|[a-z]+))?\.?/g,
  // How to act, up to the exact key command, so that speech after a
  // command with no full stop is kept (Codex, review round 5 of C09).
  /\bTo [^.,]+, press Control-Option(?:-[A-Za-z]+)+(?: Arrow)?\.?/g,
];

/**
 * A macOS notification from Claude, the one app that notifies while a
 * recording runs, as VoiceOver reads it: "Claude, <title>, <text> group To
 * open the notifications menu, press Control-Option-N." Not the page's
 * speech: left out whole, but only in that shape, from the app's name to
 * the hint. Page speech before or after it leaves the phrase to be judged,
 * its hint sentence alone taken out, and the match never crosses one
 * notification's hint or sender into another's (Codex, review rounds 4 to 6 of C09).
 */
export const isNotification = (phrase) => /^Claude, (?:(?!To open the notifications menu|Claude, )[^])*\bgroup,? To open the notifications menu, press Control-Option-N\.?\s*$/.test(phrase);

/**
 * The first phrase in `lists` (arrays of phrases, nested or not) that holds a
 * notification's hint or its sender ("Claude, ", with or without the hint;
 * Codex, round 8 of C09) but is not a notification alone: page speech and a
 * notification read together, which cannot be told apart safely, since the
 * notification's own text can lend a role or a state. Every judge refuses
 * such a capture, and the example is to be recorded again (Codex, the C11
 * check after round 6 of C09).
 */
export function mixedNotification(...lists) {
  return lists.flat(Infinity).find(
    (p) => typeof p === 'string' && /To open the notifications menu, press Control-Option-N|\bClaude, /.test(p) && !isNotification(p),
  ) ?? null;
}
// `notification` marks the capture as spoiled, not a reading of the page:
// its record says so in a field of its own (status), which no speech can
// fake. The verdict is unchanged. As C16's.
const mixedVerdict = (p) => ({ verdict: 'wrong', notification: true, reason: `a notification was read together with page speech, record again: "${p}"` });

// The notification hint anywhere else in a phrase: page speech may be
// bundled with it, so such a phrase is not dropped but judged, with the
// hint sentence alone taken out (as C09's judge, Codex round 4 of C09).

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
 * Whether `phrase` is nothing but VoiceOver's hints (or a notification):
 * its "button" never counts as Difficulty's or Close's role.
 */
export const isHint = (phrase) => speech(phrase) === '';

/**
 * The texts of the example screen around the menu, other than Sort, which
 * is judged on its own: the app bar's Back button, a level-1 heading, the
 * examples' titles (lib/techniques/c14_menu_button/c14_menu_button.dart),
 * the line that says whether it is a good or a bad example, a bad
 * example's defect, the "Example" heading, and the card's own texts
 * (_Photos in lib/techniques/c14_menu_button/examples.dart): "Trip photos",
 * the status line, and Share. Used for the reasons the judges give; what
 * they accept is only the forms below.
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
 * The page's speech in `phrase` as one announcement to compare whole: its
 * hints taken out (speech), commas and full stops as spaces, white space
 * as one space. VoiceOver's last phrase comes with or without commas.
 */
export const announcement = (raw) => speech(raw).replace(/[,.]/g, ' ').replace(/\s+/g, ' ').trim();

// The whole announcements each element may be read as, in VoiceOver's form
// in Chromium: the name, the state if any, then the role ("Shipping
// collapsed button" in C26's recording, "Share trip button" in C08's), and
// for a menu item its place if VoiceOver gives it ("1 of 3"). A phrase is
// accepted only if it is one of the forms for the element it must be, so a
// role is always the named element's own, and a phrase that reads anything
// more, or two elements at once, is refused. These are what the examples
// give, the limitation (docs/specs/C14-menu-button.md): Sort never says
// that it opens a menu (FL-775), and an anchor's items are buttons, not
// menu items (FL-776). The PopupMenuButton forms below are the ones C14's
// first web recording measured (docs/evidence/C14/voiceover-web.md), each
// accepted exactly and nothing looser.

/**
 * Where Chromium's tree puts each item of a PopupMenuButton's menu, and so
 * the place VoiceOver says: the web engine's `aria-owns` on the menu names
 * the items shown by the menu's last update, on the Mac the recordings
 * are made on only its first (on CI's runner none: FL-776), so Chromium
 * moves Name out of the items' group to after it. The menu's children are then the group and Name, and the
 * group's are Date and Size: Name is "2 of 2", Date "1 of 2", Size "2 of
 * 2", not 1, 2 and 3 of 3 (FL-776; the tree is asserted by C14's web spec,
 * and VoiceOver said "Name menu item (2 of 2) menu" in C14's second web
 * recording). The default places of the judges, and the ones their
 * tests use; the walk itself judges against the places of the tree it
 * reads (placesFromTree), since how many items the menu owns depends on
 * frame timing. A fix of FL-776 shows in C14's web spec, which asserts the
 * tree, not here.
 */
export const POPUP_PLACES = { Name: '2 of 2', Date: '1 of 2', Size: '2 of 2' };

/**
 * The places Chromium's tree gives a PopupMenuButton's items, as the walk
 * reads that tree (Accessibility.getFullAXTree) while the menu is open:
 * `menu`, the menu's children, and `group`, the children of the items'
 * group, each a list of shapes, "group" or "menuitem Name". An item's place
 * is where it is among its parent's children, as VoiceOver says it: Name
 * "2 of 2" when the menu's children are the group and Name. Which items
 * the menu owns, and so the places, depends on frame timing (FL-776): none
 * gives 1, 2 and 3 of 3, Name alone POPUP_PLACES, Name and Date 2 and 3 of
 * 3 and Size 1 of 1. So the judge takes the places from the tree of the
 * walk, never from an earlier one, and the record shows them. Null when an
 * item is in neither list, or in both, or twice: the tree is not one the
 * judge can place items in, and the walk is judged wrong.
 */
export function placesFromTree({ menu = [], group = [] } = {}) {
  const places = {};
  for (const name of ITEMS) {
    const shape = `menuitem ${name}`;
    const where = [menu, group].map((list) => list.filter((x) => x === shape).length);
    if (where[0] + where[1] !== 1) return null;
    const list = where[0] ? menu : group;
    places[name] = `${list.indexOf(shape) + 1} of ${list.length}`;
  }
  return places;
}

/** The places as the record shows them: "Name 2 of 2, Date 1 of 2, Size 2 of 2". */
export const placesText = (places) => (places ? ITEMS.map((n) => `${n} ${places[n]}`).join(', ') : 'not read');

/**
 * An item's place, as VoiceOver may say it after the role, with or without
 * brackets: optional, but when said it must be the one the tree gives,
 * `places` in a PopupMenuButton's menu (placesFromTree; POPUP_PLACES when
 * none is given). An anchor's items are buttons,
 * which have none.
 */
const place = (name, places = POPUP_PLACES) => `(?: (?:\\(${places[name]}\\)|${places[name]}))?`;

/**
 * Sort's name. In bad-popup-child it is "Show menu Sort", its FL-401
 * defect: the button's text holds its tooltip and then its child's text,
 * on two lines, and the name is that text (Chromium's name source
 * "contents"; no aria-label, no description).
 */
const SORT_NAME = (slug) => (slug === 'bad-popup-child' ? 'Show menu Sort' : 'Sort');

/**
 * What VoiceOver reads after a PopupMenuButton's Sort, as a phrase of its
 * own, measured: the first line of the button's own text, its static text
 * read again: "Sort" in good-popup, "Show menu" in bad-popup-child. Not a
 * tooltip or a description: the button has neither (Chromium's tree). An
 * anchor's Sort, whose text is the same but which has no aria-expanded,
 * was read without it.
 */
export const sortTextForm = (slug) => (slug === 'bad-popup-child' ? /^Show menu$/ : POPUPS.includes(slug) ? /^Sort$/ : null);

/**
 * The modal barrier of a PopupMenuButton's menu, "Dismiss menu", where
 * VoiceOver lands as the menu opens (read once with its role, "group") and
 * which it reads on the way out after Escape. Measured.
 */
export const BARRIER_FORM = /^Dismiss menu(?: group)?$/;

/** Sort closed: "collapsed" for a PopupMenuButton's, no state for an anchor's (FL-776). */
export const sortForm = (slug) => new RegExp(`^${SORT_NAME(slug)}${POPUPS.includes(slug) ? ' collapsed' : ''} button$`);

/** An item, `name`: a menu item in a PopupMenuButton's menu, a button in an anchor's (FL-776). */
export const itemForm = (slug, name, places = POPUP_PLACES) =>
  new RegExp(POPUPS.includes(slug) ? `^${name} menu item${place(name, places)}$` : `^${name} button$`);

/**
 * A PopupMenuButton's menu announced as such: "menu", its label before it,
 * and its count after it, optional, but when said the menu's own,
 * ITEMS.length.
 */
export const MENU_FORM = new RegExp(`^(?:Popup menu )?menu(?: with ${ITEMS.length} items| ${ITEMS.length} items)?$`);

/**
 * The first move into a PopupMenuButton's menu, measured: the item, then
 * the menu container VoiceOver has entered, "menu", with the menu's own
 * count if it is said. Accepted on that move only.
 */
export const enteringForm = (name, places = POPUP_PLACES) => new RegExp(`^${name} menu item${place(name, places)}(?: menu(?: with ${ITEMS.length} items| ${ITEMS.length} items)?)?$`);

/** Share, the control the capture check after Escape puts VoiceOver on. */
export const SHARE_FORM = /^Share button$/;

/** Whether `raw` is one of `forms`, compared whole. */
const isOneOf = (raw, forms) => { const a = announcement(raw); return forms.some((re) => re.test(a)); };

const said = (phrases) => phrases.join(' / ');
const wrong = (reason) => ({ verdict: 'wrong', reason });
const right = (reason) => ({ verdict: 'right', reason });

/** Why `phrase`, which is none of the forms wanted, is wrong. */
function why(phrase, what) {
  if (POPUP.test(phrase)) return `Sort was said to open a menu, which no widget gives (FL-775): "${phrase}"`;
  if (EXPANDED.test(phrase) || COLLAPSED.test(phrase)) return `a state was said that ${what} does not have: "${phrase}"`;
  if (itemsIn(phrase).length > 1) return `${itemsIn(phrase).join(' and ')} were read in one phrase: "${phrase}"`;
  if (readsScreen(phrase)) return `the screen around the menu was read: "${phrase}"`;
  return `"${phrase}" is not ${what}, read whole`;
}

/** The first of `heard` that is none of `forms`, or undefined. */
const firstOther = (heard, forms) => heard.find((p) => !isOneOf(p, forms));

/**
 * What is wrong with `heard` as VoiceOver's reading of Sort, closed, or
 * null: every phrase Sort read whole as a button (sortForm), at least one,
 * and for a PopupMenuButton's, its text read again (sortTextForm) only
 * right after such a phrase.
 */
function sortProblem(slug, heard) {
  if (heard.length === 0) return 'Sort was not read';
  const text = sortTextForm(slug);
  for (const [i, p] of heard.entries()) {
    if (isOneOf(p, [sortForm(slug)])) continue;
    if (text && isOneOf(p, [text]) && i > 0 && isOneOf(heard[i - 1], [sortForm(slug)])) continue;
    return why(p, `Sort read whole as a button${POPUPS.includes(slug) ? ', collapsed, then its text' : ''}`);
  }
  return null;
}

/**
 * Judges what VoiceOver says when its cursor is put on Sort, before it is
 * activated: something said, and every phrase Sort read whole as a button,
 * "collapsed" for a PopupMenuButton's, no state for an anchor's.
 */
export function judgeButton(slug, phrases) {
  { const mixed = mixedNotification(phrases); if (mixed) return mixedVerdict(mixed); }
  const heard = heardOf(phrases);
  if (heard.length === 0) return wrong('nothing was said on Sort');
  const problem = sortProblem(slug, heard);
  if (problem) return wrong(problem);
  if (slug === 'bad-popup-child') return right('Sort read as "Show menu Sort", a button, collapsed: its name holds the tooltip (FL-401)');
  return right(`Sort, a button${POPUPS.includes(slug) ? ', collapsed' : ', with no state'}`);
}

/**
 * Judges what VoiceOver says as the menu opens, after its activation of
 * Sort and before any move. Every phrase must be one of the forms of where
 * DOM focus goes:
 *
 * - the first item (AUTOFOCUS): Name read as a button, at least once;
 * - a PopupMenuButton's menu, where DOM focus is on no item (FL-780):
 *   VoiceOver lands on the menu's barrier, "Dismiss menu", as measured,
 *   and nothing else. This is the measured gap, named in the reason, as
 *   C10's judge names its drag handle; if VoiceOver ever reads Name or the
 *   menu here, the measurement has changed, and the judge fails so that
 *   FL-780 is looked at again;
 * - bad-no-autofocus, where DOM focus stays on Sort (FL-778): Sort read as
 *   a button, or nothing. VoiceOver is not told that a menu opened, which
 *   is the defect; the spec's own checks show that the menu did open.
 */
export function judgeOpening(slug, opened) {
  { const mixed = mixedNotification(opened); if (mixed) return mixedVerdict(mixed); }
  const heard = heardOf(opened);
  if (slug === 'bad-no-autofocus') {
    const other = firstOther(heard, [sortForm(slug)]);
    if (other) return wrong(why(other, 'Sort as a button, where focus stays on it'));
    return right(heard.length ? 'Sort again; nothing of the menu' : 'nothing: no item was read');
  }
  if (heard.length === 0) return wrong('nothing was said as the menu opened');
  if (POPUPS.includes(slug)) {
    const other = firstOther(heard, [BARRIER_FORM]);
    if (other) {
      if (itemsIn(other).length || isOneOf(other, [MENU_FORM])) {
        return wrong(`VoiceOver read the menu as it opened, not its barrier as measured; look at FL-780 again: "${other}"`);
      }
      return wrong(why(other, 'the menu\'s barrier, "Dismiss menu", as measured'));
    }
    return right('the measured gap: VoiceOver landed on the menu\'s barrier, "Dismiss menu", not on the menu or Name, with DOM focus on no item (FL-780)');
  }
  const other = firstOther(heard, [itemForm(slug, 'Name')]);
  if (other) return wrong(why(other, 'Name as a button'));
  return right('Name was read as a button');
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
 * move, the phrases that move caused, kept apart. There must be as many
 * moves as walkOrder has items; each must say something, and every phrase
 * of the n-th move must be the n-th item of walkOrder read whole in the
 * example's role (itemForm): a stuck, reversed, merged or borrowed-role
 * reading, or anything else said, is wrong. In a PopupMenuButton's menu
 * `places` are the items' places in Chromium's tree as the walk read it
 * (placesFromTree), and a place said must be that one; null, a tree the
 * items could not be placed in, makes the walk wrong.
 */
export function judgeWalk(slug, moves, places = POPUP_PLACES) {
  { const mixed = mixedNotification(moves); if (mixed) return mixedVerdict(mixed); }
  if (POPUPS.includes(slug) && !places) return wrong("the items' places could not be read from Chromium's tree");
  const order = walkOrder(slug);
  if (moves.length !== order.length) return wrong(`${moves.length} moves were made, not ${order.length}`);
  for (const [i, move] of moves.entries()) {
    const bad = judgeMove(slug, i, move, places);
    if (bad) return bad;
  }
  const own = (name) => `${ITEMS.indexOf(name) + 1} of ${ITEMS.length}`;
  const off = POPUPS.includes(slug) ? order.find((name) => places[name] !== own(name)) : undefined;
  const gap = off ? `; the measured gap: the places are the ones Chromium's tree gives (${placesText(places)}), not the items' own (FL-776)` : '';
  return right(`read, one a move: ${order.join(', then ')}${gap}`);
}

/**
 * What judgeWalk finds wrong with move `i` (0-based) on its own, or null:
 * judgeWalk applies it to every move, so a move it finds wrong makes the
 * walk wrong, whatever the other moves say. It does not look for a
 * notification; judgeWalk does that first, over the whole walk. The spec
 * uses it to keep a wrong move that a later step's failure would
 * otherwise lose (Codex, round 1 of the attempt records).
 */
export function judgeMove(slug, i, move, places = POPUP_PLACES) {
  const order = walkOrder(slug);
  if (i >= order.length) return wrong(`${i + 1} moves were made, not ${order.length}`);
  const role = POPUPS.includes(slug) ? 'menu item' : 'button';
  const heard = heardOf(move);
  const n = i + 1;
  if (heard.length === 0) return wrong(`move ${n} said nothing`);
  // The first move into a PopupMenuButton's menu may name the menu
  // after the item, as measured; no other move may.
  if (POPUPS.includes(slug) && !places) return wrong("the items' places could not be read from Chromium's tree");
  const forms = POPUPS.includes(slug) && i === 0 ? [enteringForm(order[i], places)] : [itemForm(slug, order[i], places)];
  const other = firstOther(heard, forms);
  if (other) return wrong(`move ${n}: ${why(other, `${order[i]} as a ${role}`)}`);
  return null;
}

/**
 * What the spec holds after each move, to be printed if the attempt stops
 * before its walk is done, or null: the verdict judgeWalk would give the
 * walk whatever the moves still to come say. A notification read with page
 * speech spoils the walk whatever else it holds, so judgeWalk's spoiled
 * verdict comes first; otherwise the first move judgeMove finds wrong,
 * which judgeWalk would find too. (Codex, rounds 1 and 2 of the attempt
 * records.)
 */
export function walkSoFar(slug, moves, places = POPUP_PLACES) {
  if (mixedNotification(moves)) return judgeWalk(slug, moves, places);
  for (const [i, move] of moves.entries()) {
    const bad = judgeMove(slug, i, move, places);
    if (bad) return bad;
  }
  return null;
}

/**
 * Judges what VoiceOver says after Escape (`escaped`), with where DOM
 * focus was once the menu closed (`focus`, as the spec's focusOn reads it)
 * and what VoiceOver said when its cursor was then put on Share
 * (`control`), a later action that must give fresh speech, so that a
 * capture that stopped cannot pass for silence.
 *
 * - The control must be Share read whole as a button.
 * - With focus back on Sort, Sort must be read as on it before activation
 *   (sortProblem): a missing return announcement is wrong. For a
 *   PopupMenuButton's, the menu's barrier, "Dismiss menu", must come
 *   first, as measured on the way out (FL-780), and only before Sort.
 * - In bad-no-autofocus, VoiceOver's moves took DOM focus to an item that
 *   keyboard focus never reached; Escape from there closes the menu and
 *   leaves DOM focus on nothing of the page (FL-778, as the web spec
 *   measures with Tab). With focus there, nothing may be said: this is the
 *   expected result, provisional until C14's web recording shows it.
 * - Focus anywhere else is wrong.
 */
export function judgeReturn(slug, escaped, { focus, control }) {
  { const mixed = mixedNotification(escaped, control); if (mixed) return mixedVerdict(mixed); }
  const check = heardOf(control);
  if (check.length === 0) return wrong('nothing was said when VoiceOver was put on Share after Escape: the capture may have stopped');
  const notShare = firstOther(check, [SHARE_FORM]);
  if (notShare) return wrong(`the capture check after Escape: ${why(notShare, 'Share as a button')}`);
  const heard = heardOf(escaped);
  if (focus === 'open') {
    if (heard.length === 0) return wrong('nothing was said after Escape: no return to Sort was announced');
    let start = 0;
    if (POPUPS.includes(slug)) while (start < heard.length && isOneOf(heard[start], [BARRIER_FORM])) start++;
    // A PopupMenuButton's way out, as measured and as FL-780 says: the
    // barrier, "Dismiss menu", read again before Sort. Required.
    if (POPUPS.includes(slug) && start === 0) {
      return wrong(`the barrier ("Dismiss menu") was not read before Sort on the way out (FL-780): ${said(heard)}`);
    }
    // Leaving the popup's barrier, VoiceOver can end its first phrase on
    // Sort with " group", the container it left (as C10's return to Change
    // order): one trailing " group", on that phrase only, after the barrier
    // only, and only on Sort's own whole form (the third recording).
    const back = heard.slice(start);
    // On the phrase as judged (announcement: punctuation and hints out).
    const first = back.length > 0 ? announcement(back[0]) : '';
    if (start > 0 && first.endsWith(' group') && sortForm(slug).test(first.slice(0, -' group'.length))) {
      back[0] = first.slice(0, -' group'.length);
    }
    const problem = sortProblem(slug, back);
    if (problem) return wrong(problem === 'Sort was not read' ? `the return to Sort was not announced: ${said(heard)}` : problem);
    return right(`back on Sort${POPUPS.includes(slug) ? ', collapsed' : ''}${start ? ', after the barrier' : ''}`);
  }
  if (slug === 'bad-no-autofocus' && focus === 'outside') {
    if (heard.length > 0) return wrong(`with DOM focus on nothing of the page, something was read after Escape: "${heard[0]}"`);
    return right('provisional: nothing, as DOM focus left the page with the menu (FL-778); Share was read after it');
  }
  return wrong(`DOM focus after Escape was on ${focus}, not Sort`);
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
 * The statuses a record may carry in its `[verdict …]` field, which
 * tool/voiceover_web.py reads instead of the text after " | ", where the
 * speech is: right, wrong, incomplete, and incomplete-notification for a
 * capture spoiled by a notification read with page speech (mixedVerdict). As
 * C16's (STATUSES in c16_vo_walks.js).
 */
export const STATUSES = ['right', 'wrong', 'incomplete', 'incomplete-notification'];

/** The status of a judgement, for its record's `[verdict …]` field. */
export function status(judged) {
  const s = judged.notification ? 'incomplete-notification' : judged.verdict;
  if (!STATUSES.includes(s)) throw new Error(`not a verdict: ${s}`);
  return s;
}

const shownOf = (phrases) => phrases.join(' / ') || '(nothing new)';

/**
 * One judged row's log record, `C14VO <browser> <key> [verdict <status>] |
 * <what was heard> [<state>] (<verdict>: <reason>)`: the status is a field
 * before the separator, so the speech after it cannot change how the tool
 * classes the row. `state`, where there is one, is what was read from the
 * page. The spec prints the record, with its attempt (withAttempt), as soon
 * as the row is judged, before the next step, which may fail (as C16's).
 */
const judgedRecord = (browser, key, shown, state, judged) =>
  `C14VO ${browser} ${key} [verdict ${status(judged)}] | ${shown}${state ? ` [${state}]` : ''} (${judged.verdict}: ${judged.reason})`;

/**
 * The record of an attempt that stopped before it was done, under the
 * walk's own key, with the error's first line: tool/voiceover_web.py lists
 * it as incomplete. As C16's.
 */
export const abortedRecord = (browser, slug, error) =>
  `C14VO ${browser} ${slug} [aborted] | ${String(error?.message ?? error).split('\n')[0]}`;

/** The record of what was said on Sort, judged by judgeButton. */
export const buttonRecord = (browser, slug, button, onButton) =>
  judgedRecord(browser, `${slug}-button`, shownOf(button), '', onButton);

/** The record of what was said as the menu opened, judged by judgeOpening. */
export const openedRecord = (browser, slug, opened, { isShown, focus }, opening) =>
  judgedRecord(browser, `${slug}-opened`, shownOf(opened), `shown: ${isShown}; focus on ${focus}`, opening);

/**
 * The record of the moves, each move's phrases kept apart, judged by
 * judgeWalk; `tree`, where given, the items' places and the menu's
 * aria-owns as the walk read them in a PopupMenuButton's menu.
 */
export const movesRecord = (browser, slug, moves, walk, tree = null) =>
  judgedRecord(browser, `${slug}-moves`, moves.map((m, i) => `move ${i + 1}: ${shownOf(m)}`).join('; ') || '(no moves)',
    tree ? `places: ${placesText(tree.places)}; aria-owns: "${tree.owns}"` : '', walk);

/**
 * The record of what was said after Escape, with what was then said on
 * Share, the capture check, judged by judgeReturn.
 */
export function escapeRecord(browser, slug, escaped, after, control, back) {
  const closed = after ? `${after.ok ? 'closed' : 'not closed'}; ${after.status}; focus on ${after.focus}` : '';
  return judgedRecord(browser, `${slug}-escape`, shownOf(escaped), `${closed}; then on Share: ${shownOf(control ?? [])}`, back);
}

/**
 * The log records of one example's VoiceOver run, one per row of the
 * transcript, each with a key of its own (`<slug>-button`,
 * `<slug>-opened`, `<slug>-moves`, `<slug>-escape`), as buttonRecord,
 * openedRecord, movesRecord and escapeRecord write them. The spec prints
 * each as soon as its row is judged; this is their order.
 */
export function records(browser, slug, { button, onButton, opened, isShown, focus, opening, moves, walk, escaped, after, control, back }) {
  return [
    buttonRecord(browser, slug, button, onButton),
    openedRecord(browser, slug, opened, { isShown, focus }, opening),
    movesRecord(browser, slug, moves, walk),
    escapeRecord(browser, slug, escaped, after, control, back),
  ];
}

// How web_tests/vo/v06_reflow_adaptive_layout_vo.spec.js walks, judges and
// repeats its VoiceOver walks, and how web_tests/v06_reflow_adaptive_layout.spec.js
// judges
// the committed transcript again. Kept apart from the spec, with no VoiceOver
// and no browser, so that the web tree spec can test it on made-up walks in
// CI. The screens, the expected stops and spokenRole's roles are V06's own;
// everything else is a copy of V03's v03_vo_walks.js (branch
// v03-dark-light-themes, pull request 225), itself S12's s12_vo_walks.js on main, as the S08 to
// S12 judge update has it (pull request 222: S16's walk and judge with the
// positions row, the "/" escape in a stop, the help message in both
// wordings and as the end witness's move back; read, not imported: that
// file is another technique's). Added to it: judgeTranscript requires the
// transcript's one result line, a pass for every browser and example
// (resultProblems), so that a recording whose walks completed and whose
// VoiceOver cleanup then failed, which tool/voiceover_web.py writes with
// "Result: FAIL", cannot pass.
//
// What a walk can show: VoiceOver's last phrase is text. A layout is drawn,
// not spoken, so no V06 defect is in it: these lists judge words, and a
// bad example's parts are expected to read as its good counterpart's do.
// What is cut off or scrolls sideways is judged by
// web_tests/v06_reflow_adaptive_layout.spec.js, from the page's elements and
// Chromium's screenshots. The walks are made at the VoiceOver config's
// viewport, which the VoiceOver spec reads in the page before each walk.
//
// Each command to VoiceOver, the presses' included, waits until VoiceOver has
// given its help for the stop before, or for a limit made from that stop's
// length (speech_end.js, used by voiceOverWalks below). And each awaited call
// has an end of its own (v06_vo_session.js): one that fails or hangs stops the
// walk, which is judged by what it had heard, incomplete at best, and made
// again.

import { wordsIn } from './speech_end.js';
import { VO_HELP } from './vo_logic.js';
import { WITHHELD, isNotification, parted, withheld } from './v06_vo_notifications.js';
import { STOPPED, Stopped, WAIT_MS, bounds } from './v06_vo_session.js';
import { PRESS_EXAMPLE, isPressLine, pressProblems, runPresses, withoutJoin } from './v06_vo_presses.js';

/** The heading every example screen has, as VoiceOver reads it. */
export const EXAMPLE_HEADING = 'heading level 2 Example';

/**
 * What each V06 example screen shows above its "Example" heading, as
 * VoiceOver reads it: the screen's title as a level 1 heading, the line
 * that says whether it is a good or a bad example, and a bad example's
 * defect (ExampleScreen in lib/app/screens.dart, with the titles and
 * defects of lib/techniques/v06_reflow_adaptive_layout/v06_reflow_adaptive_layout.dart).
 * No V06 example is a custom solution, so no screen has the custom solution
 * note. web_tests/v06_reflow_adaptive_layout.spec.js checks that each screen
 * shows these texts, so that a change to them is caught.
 */
export const EXAMPLE_SCREENS = {
  'good-wrap': ['Tags that wrap', 'Good example for Reflow and adaptive layout. Material.'],
  'good-expanded': ['Line that wraps beside an icon', 'Good example for Reflow and adaptive layout. Widgets layer.'],
  'good-scrolling-table': ['Table that scrolls sideways', 'Good example for Reflow and adaptive layout. Material.'],
  'good-navigation-by-width': ['Navigation chosen by width', 'Good example for Reflow and adaptive layout. Material.'],
  'good-text-spacing': ['Paragraph that grows', 'Good example for Reflow and adaptive layout. Widgets layer.'],
  'bad-scroll-row': [
    'Tags in a sideways scroll', 'Bad example for Reflow and adaptive layout. Material.',
    'Defect: On a narrow screen the tags scroll sideways.',
  ],
  'bad-fixed-width': [
    'Line with a fixed width', 'Bad example for Reflow and adaptive layout. Widgets layer.',
    'Defect: On a narrow screen the line is cut off.',
  ],
  'bad-extended-rail': [
    'Rail that is always wide', 'Bad example for Reflow and adaptive layout. Material.',
    'Defect: On a narrow screen the page text is cut off.',
  ],
  'bad-fixed-height': [
    'Paragraph of fixed height', 'Bad example for Reflow and adaptive layout. Widgets layer.',
    'Defect: With more text spacing its last line is cut off.',
  ],
};

const TAGS = ['Vegan', 'No nuts', 'Organic', 'Low salt', 'Low fat'];
const LINE = 'Your order ships on Monday and arrives in three days.';
const HOME = 'Home: your recent orders and the items you saved.';
const PARAGRAPH = 'Delivery is free on orders over 20 pounds. Orders placed by noon ship today.';
// The table as VoiceOver read it in both browsers in the first recording
// (2026-12-04, docs/evidence/probes/v06/voiceover-web-2026-12-04-fail.md.txt):
// the table, each header with its column, each cell with its header and
// column, the first cell of a row with the row's place, and "end of table"
// at the table's bounds. Then the two buttons under it, added on 2026-12-24,
// at the end of the screen, each its name and its role. All as the committed
// recording (2026-12-25, docs/evidence/V06/voiceover-web.md) read it in both
// browsers.
const TABLE = [
  'table 4 columns, 3 rows',
  'Item column 1 of 4', 'Qty column 2 of 4', 'Price column 3 of 4', 'Total column 4 of 4',
  'row 2 of 3 Item Apples column 1 of 4', 'Qty 3 column 2 of 4', 'Price 0.50 column 3 of 4', 'Total 1.50 column 4 of 4',
  'row 3 of 3 Item Pears column 1 of 4', 'Qty 2 column 2 of 4', 'Price 0.75 column 3 of 4', 'Total 1.50 column 4 of 4',
  'end of table',
  'Scroll left button', 'Scroll right button',
];
/**
 * VoiceOver's own help for a table, with its placeholder as it was said:
 * both browsers' walks of 2026-12-25 read it as a phrase of its own after the
 * table's words
 * (docs/evidence/probes/v06/voiceover-web-2026-12-25-fail.md.txt), the first
 * that waited long enough. speech_end.js does not know it, and waits to its
 * limit there. It is help only so: this sentence, whole and alone, after the
 * table's own words (`marked`). Anything else is a stop's words.
 */
export const TABLE_HELP = 'To navigate the cells within this table press @VOModifier(), and then Up Arrow, Down Arrow, Left Arrow, or Right Arrow.';
// The bar's destinations are tabs in a tab list (role tab, aria-selected):
// VoiceOver read the selected one as "selected tab" and each with its
// place, ", 1 of 3". The rail's are buttons named with their place, "Tab 1
// of 3"; the selected one has aria-current (the engine writes a selected
// state on any role but row and tab as aria-current: FL-201's mechanism),
// read "current item". Both as the first recording read them, in both
// browsers.
const BAR = ['Home selected tab, 1 of 3', 'Search tab, 2 of 3', 'Profile tab, 3 of 3'];
const RAIL = ['Home Tab 1 of 3 current item button', 'Search Tab 2 of 3 button', 'Profile Tab 3 of 3 button'];

// slug -> everything VoiceOver speaks (web_tests/vo/v06_reflow_adaptive_layout_vo.spec.js,
// which judges each walk against it) after the "Example" heading, to the
// end of the screen, in order, one entry for each element its cursor stops
// on. Each text its words, a tab its name, state and role, a button its name
// and role. All of it was heard, in both browsers, in the committed
// recording (2026-12-25, docs/evidence/V06/voiceover-web.md). Each bad
// example reads as its good counterpart, but for the rail's destinations: a
// layout is not spoken.
export const EXPECTED_STOPS = {
  'good-wrap': TAGS,
  'good-expanded': [LINE],
  'good-scrolling-table': TABLE,
  'good-navigation-by-width': [HOME, ...BAR],
  'good-text-spacing': [PARAGRAPH],
  'bad-scroll-row': TAGS,
  'bad-fixed-width': [LINE],
  'bad-extended-rail': [...RAIL, HOME],
  'bad-fixed-height': [PARAGRAPH],
};

/** A page's snapshot: Back, the title, and in one group the screen's lines, the "Example" heading and `lines`. */
const pageOf = (slug, ...lines) => {
  const [title, ...own] = EXAMPLE_SCREENS[slug];
  return ['- button "Back"', `- heading "${title}" [level=1]`, '- group:',
    ...[textLine(own.join(' ')), '- heading "Example" [level=2]', ...lines].map((line) => `  ${line}`)].join('\n');
};
/** A text's line, in quotes where YAML needs them. */
const textLine = (text) => `- text: ${text.includes(': ') ? `"${text}"` : text}`;
const TAGS_SHOWN = TAGS.join(' ');

/**
 * slug -> the whole of its page, as Playwright's `ariaSnapshot()` of the body
 * gives it: roles, names, states, nesting, order and count. The same in
 * headless Chromium and WebKit, on every load, with Back focused and with the
 * row scrolled (docs/evidence/probes/v06/web_pages.txt). The tree spec holds
 * them against the page. VoiceOver is walked only on such a page, and it is
 * still that one after the walk (judgeExample).
 *
 * What the snapshot does not show: where one text ends and the next begins; an
 * element that has a name or can take focus but has no role and no text. The
 * tree spec looks for the latter on each of these pages, and there is none;
 * and it holds the page's parts one by one besides.
 */
export const EXPECTED_PAGES = {
  'good-wrap': pageOf('good-wrap', textLine(TAGS_SHOWN)),
  'good-expanded': pageOf('good-expanded', textLine(LINE)),
  'good-scrolling-table': pageOf('good-scrolling-table',
    '- group:',
    '  - table:',
    '    - row "Item Qty Price Total":',
    ...['Item', 'Qty', 'Price', 'Total'].map((cell) => `      - columnheader "${cell}"`),
    ...[['Apples', '3', '0.50', '1.50'], ['Pears', '2', '0.75', '1.50']].flatMap((row) => [
      `    - row "${row.join(' ')}":`, ...row.map((cell) => `      - cell "${cell}"`)]),
    '- button "Scroll left"',
    '- button "Scroll right"'),
  'good-navigation-by-width': pageOf('good-navigation-by-width',
    textLine(HOME),
    '- tablist:', '  - tab "Home" [selected]', '  - tab "Search"', '  - tab "Profile"'),
  'good-text-spacing': pageOf('good-text-spacing', textLine(PARAGRAPH)),
  'bad-scroll-row': pageOf('bad-scroll-row', `- group: ${TAGS_SHOWN}`),
  'bad-fixed-width': pageOf('bad-fixed-width', textLine(LINE)),
  'bad-extended-rail': pageOf('bad-extended-rail',
    '- button "Home Tab 1 of 3"', '- button "Search Tab 2 of 3"', '- button "Profile Tab 3 of 3"', textLine(HOME)),
  'bad-fixed-height': pageOf('bad-fixed-height', textLine(PARAGRAPH)),
};

/** The stops VoiceOver reads above the "Example" heading of `slug`'s screen. */
export const screenStops = (slug) => {
  const [title, ...lines] = EXAMPLE_SCREENS[slug];
  return [`heading level 1 ${title}`, ...lines];
};

/**
 * The role a help message names: "image" for "You are currently on an
 * image, …". Both of VoiceOver's wordings, "You are currently on a …" and
 * "You are currently in a …" (VO_HELP); "empty group" in the second, as
 * S08's ninth recording heard it, is taken as a group (S12's rule).
 */
export function helpRole(phrase) {
  const m = /^You are currently (?:on|in) (?:an? )?(.+?)(?:,| inside of |\.)/.exec(phrase);
  return m ? m[1].trim().replace(/^empty /, '') : null;
}

/**
 * The role VoiceOver spoke in a reading, from the role part of the reading
 * only, never from the element's name: "heading level 1" for "heading
 * level 1 Tags that wrap" (a heading's role comes first, its level kept,
 * as S17's copy of this judge on main has it, so that a help message is
 * matched to the role as VoiceOver spoke it); "image" for "Uploaded
 * image"; "button" for a button's reading (the rail's destinations);
 * "tab" for a tab's (the bar's), as VoiceOver reads one, "Search tab, 2 of
 * 3", and not for "Search tab", a form it did not read. Null for a reading with no role part,
 * such as a plain text: such a stop allows no help message after it.
 */
export function spokenRole(reading) {
  const heading = /^(heading level \d+) \S/.exec(reading);
  if (heading) return heading[1];
  if (/\S image$/.test(reading)) return 'image';
  if (/\S button$/.test(reading)) return 'button';
  if (/\S tab, \d+ of \d+$/.test(reading)) return 'tab';
  return null;
}

/**
 * Whether stop `i` of a walk is a help message about the stop before it:
 * VO_HELP, the cursor at the same position as for stop `i - 1` (from
 * `positions`, the walk's record of where the cursor was at each stop), the
 * stop before it a reading, neither empty nor a help message, and the role
 * the help names the same as the role spoken in that reading (spokenRole),
 * never a word of the element's name. False whenever any of that cannot be
 * shown, `positions` missing included.
 */
export function helpAfterStop(stops, positions, i) {
  if (!VO_HELP.test(stops[i]) || i === 0 || !Array.isArray(positions)) return false;
  if (positions.length !== stops.length || positions[i] !== positions[i - 1]) return false;
  const before = stops[i - 1];
  if (before === '' || VO_HELP.test(before)) return false;
  // S17's rule (s17_vo_walks.js on main): the help's role, in either case,
  // is the reading's, and help about "a heading" or "a heading level N" is
  // tied to a heading's reading of that level.
  const named = helpRole(stops[i]);
  const spoken = spokenRole(before);
  if (named === null || spoken === null) return false;
  const role = named.toLowerCase();
  return role === spoken || (role === 'heading' && spoken.startsWith('heading level '));
}

/**
 * Every row name of a transcript (`<row>-walk-<n>`), with the stops its
 * walk must read after the "Example" heading (`expected`) and the screen's
 * own stops before it (`screen`): one per example.
 */
export const TRANSCRIPT_ROWS = Object.fromEntries(Object.entries(EXPECTED_STOPS)
  .map(([slug, expected]) => [slug, { expected, screen: screenStops(slug) }]));

/**
 * Judges one walk of an example screen with no gaps: `walked`, its stops in
 * order, whether the walk reached the end of the screen, `expected`,
 * everything VoiceOver must say after the "Example" heading to the end of
 * the screen, in order, `screen`, the stops the screen has before the
 * heading (screenStops), and `positions`, the cursor's position at each
 * stop, when the walk recorded them. The walk must read the whole screen:
 * `screen`, then the heading, then `expected`, every stop in its place and
 * nothing else. S08's judge, as S16's copy has it. Returns
 * `{ verdict, reason }`, the verdict one of:
 *
 * - "wrong": a stop past the last expected one, empty or not, which is
 *   looked for before anything else (an empty phrase there is an element
 *   the screen does not have, not a failed capture of one it does); a stop
 *   that READ something other than the one expected in its place; or a walk
 *   that reached the end with any expected stop not read. A walk with a
 *   wrong reading is wrong even if a capture in it also failed.
 * - "incomplete": a stop read as an empty phrase (a failed capture, which
 *   holds the place of the stop expected there), with nothing wrong read;
 *   or a walk that did not reach its end, every stop so far right (judgeWalk
 *   makes that one wrong: a walk that ran out of moves is wrong for good).
 *   No expected stop is empty, so an empty phrase never passes.
 * - "complete": the walk reached the end and read exactly the whole screen,
 *   with no empty stop.
 *
 * A help message (VO_HELP) is left out only when helpAfterStop ties it to
 * the stop before it; any other is a stop like any other, and since no
 * expected stop is a help message it is wrong.
 */
export function judgeExampleWalk(walked, reachedEnd, expected, screen = [], positions = undefined) {
  const stops = walked.filter((stop, i) => !helpAfterStop(walked, positions, i));
  const whole = [...screen, EXAMPLE_HEADING, ...expected];
  const empty = [];
  for (let i = 0; i < stops.length; i++) {
    if (i >= whole.length) {
      return { verdict: 'wrong', reason: `"${stops[i]}" was read after the last expected stop` };
    }
    if (stops[i] === '') {
      empty.push(i + 1);
      continue;
    }
    if (stops[i] !== whole[i]) {
      return { verdict: 'wrong', reason: `stop ${i + 1} was "${stops[i]}" where "${whole[i]}" was expected` };
    }
  }
  if (reachedEnd && stops.length < whole.length) {
    return {
      verdict: 'wrong',
      reason: `the walk reached the end after ${stops.length} of the ${whole.length} expected stops; "${whole[stops.length]}" was never read`,
    };
  }
  if (empty.length > 0) {
    return {
      verdict: 'incomplete',
      reason: `the capture failed: stop${empty.length > 1 ? 's' : ''} ${empty.join(', ')} read as an empty phrase, nothing else wrong`,
    };
  }
  if (stops.length === whole.length) {
    return reachedEnd
      ? { verdict: 'complete', reason: 'the whole screen, every stop in its place' }
      : { verdict: 'incomplete', reason: 'every expected stop was read, but the walk did not reach the end' };
  }
  return { verdict: 'incomplete', reason: `the walk was cut short after ${stops.length} of the ${whole.length} expected stops, all right so far` };
}

/**
 * Walks up to `tries` times with `walkOnce()`, which resolves to
 * `{ stops, reachedEnd }`, and judges each walk with
 * `judge(stops, reachedEnd)`. `log(walk, stops, judged)` is called for
 * every try, so every attempt is kept. Stops at the first walk that is
 * "wrong" or "complete" and returns its verdict, with the number of walks
 * made; if no try was either, "incomplete". A wrong walk is never followed
 * by another try, so a later correct walk cannot hide it.
 */
export async function runWalks(walkOnce, judge, { tries = 3, log = () => {} } = {}) {
  let judged = { verdict: 'incomplete', reason: 'no walk was made' };
  for (let walk = 1; walk <= tries; walk++) {
    const { stops, reachedEnd } = await walkOnce();
    judged = judge(stops, reachedEnd);
    log(walk, stops, judged);
    if (judged.verdict !== 'incomplete') return { ...judged, walks: walk };
  }
  return { ...judged, walks: tries };
}

/**
 * VoiceOver's announcement as its cursor leaves a group, "end of group".
 * S17's sixth web recording (2026-12-03) read it in Chromium after the last
 * expected stop of two walks of five, at the page's own bounds, not on an
 * element; none of S17's earlier recordings had it. Every example screen's
 * content column (PageScaffold, lib/app/screens.dart) is one element with
 * role="group", so each example's last element is inside a group. The
 * principal's decision of 2026-12-03: this trailing announcement is
 * VoiceOver's own and varies between recordings, so it is recorded and not
 * judged, on the examples marked for it (GROUP_END_EXAMPLES), with its own
 * end witness (groupEnd). S17's rule (s17_vo_walks.js, on S17's
 * branch, read, not imported).
 */
export const END_OF_GROUP = 'end of group';

/**
 * The examples whose last element is inside a role="group" element on the
 * web: all nine, as the web tree spec measures for each of them ("the last
 * element of each example marked for "end of group" is inside a group").
 * For these, and only these, the judges accept the expected list followed
 * by exactly one final "end of group".
 */
export const GROUP_END_EXAMPLES = new Set(Object.keys(EXPECTED_STOPS));

/**
 * The browser and example in which a move back from "end of group" may go to
 * the walk's start and still close the walk (closesAtStart). Measured in the
 * recording of 2026-12-25, 16:30, and in the trial of 17:55 (docs/evidence/
 * probes/v06): in all four of their Chromium walks of bad-scroll-row "end of
 * group" was read, and from there VoiceOver's cursor went to Back at the top of
 * the page, whether two moves past "end of group" came before it or none. In
 * the two Chromium walks of it recorded before them, and in every WebKit walk
 * of all of these, "end of group" was not read, and the move back read "Low
 * salt". On the other examples the move back from "end of group" read the last
 * stop. Why is not known.
 */
export const START_AGAIN_EXAMPLES = new Set(['chromium bad-scroll-row']);

// --- The phrases of a stop ---------------------------------------------------
//
// VoiceOver can say more than one phrase at a stop, and what it says of the
// stop before can come late. A stop keeps every phrase, in order, as one
// string: a phrase a line, and a tab before one that is the stop before's.
// (No phrase holds either: a read's white space is made single spaces.) So a
// stop of one phrase is that phrase. The rows write it as `phrasesText`.
//
// What is judged is `ownWords`: the phrases of the stop before left out,
// wherever they came, and the same words said again counted once. Whatever
// else was heard is there, so that a stop with any other words is not the
// expected one, whether they came before its own or after. A stop of which
// only the stop before's words were heard is an empty phrase: its own were
// not heard. No recording has a stop with two phrases of its own, "end of
// group" and "end of table" included, so none is let pass.
//
// A macOS notification is no word of the page's: its phrase stays in the row,
// as fixed words, and is no part of the stop's own words. A walk in which one
// was read is at best incomplete (`atBest`), and is made again.

/**
 * What VoiceOver says with the cursor on Back, with the window's title before
 * it, as the recordings of 2026-12-25 read it in WebKit; the walk's own title
 * and no other's.
 */
const backOf = (title) => `Playwright 🎭 Playwright: ${title} - Flutter A11Y Techniques window Back button has keyboard focus`;
const BACK = Object.values(EXAMPLE_SCREENS).map(([title]) => backOf(title));
/** Every other way in which the kept recordings have Back (docs/evidence/probes/v06): the tooltip's text comes with it. */
const BACK_FORMS = ['Back button', 'Back button group', 'Back Back', 'Back', 'Back Back button'];

/** Whether `phrase` is Back's, on the page with the title `title`: by these fixed forms, whatever a walk's start row holds. */
const ofBack = (phrase, title) => BACK_FORMS.includes(phrase) || (title !== undefined && phrase === backOf(title));

/**
 * Before the help that still stood in the end witness where nothing new was
 * heard. The stop's words, and the empty phrase before help that is the same
 * again, can have fallen between two reads: such a side shows nothing, and
 * is no fault (`assumed`).
 */
const STILL = '\v';

/** Before TABLE_HELP where it is the table's help. */
const HELPS = '\f';

/** For the words of a stop that neither the walk nor its end witness heard (`assumed`). In no row. */
const UNHEARD = '\0';

const phrasesOf = (stop) => (stop === '' ? [] : stop.split('\n'));

/** A phrase without its mark. */
const bare = (phrase) => phrase.replace(/^[\t\v\f]/, '');

/** Whether a notification was read in any of `stops`. */
const toldOf = (...stops) => stops.some((stop) => phrasesOf(stop).some((p) => isNotification(bare(p))));

/** `stop` with the fixed words of a notification after its phrases, where one was `told` of and none is there. */
const withTold = (stop, told) => (told && !toldOf(stop) ? [...phrasesOf(stop), WITHHELD].join('\n') : stop);

/** The words that may still come late after the walk's start capture: its own, and Back's (`start.title` is the walk's own title). */
const startWords = (start) => ({
  has: (words) => ofBack(words, start?.title) || phrasesOf(start?.phrase ?? '').includes(words),
});

/** `stop`, as heard, with every phrase that is in `before`, what was heard of the stop before, marked so, and the table's help. */
const marked = (stop, before) => {
  let own = null; // the last of its own
  return phrasesOf(stop).map((p) => {
    if (before.has(p)) return `\t${p}`;
    if (isNotification(p)) return p;
    const helps = p === TABLE_HELP && own === TABLE[0];
    own = p;
    return helps ? HELPS + p : p;
  }).join('\n');
};

/**
 * A stop's own phrases, a notification left out. One marked as the stop before's
 * that is not in `before` stays, with its mark, and so does help that is not the
 * table's. The same words said again count once. Not so for a last tab's of AGAIN:
 * each time counts, and nothing said on the same move is the stop before's.
 */
const ownPhrases = (stop, before) => phrasesOf(stop)
  .filter((p) => !p.startsWith(STILL) && !isNotification(bare(p)))
  .filter((p, i, all) => !(p.startsWith('\t') && before.has(p.slice(1)) && !all.some((q) => AGAIN.has(q))))
  .filter((p, i, all) => !(p === HELPS + TABLE_HELP && all[i - 1] === TABLE[0]))
  .map((p) => p.replace('\t', BEFORE).replace(HELPS, HELP))
  .filter((p, i, all) => p !== all[i - 1] || AGAIN.has(p));

/** What may still be heard of a stop at the next one: its own phrases, and the table's help. Never a last tab's words of AGAIN. */
const lateOf = (stop, before) => new Set([...ownPhrases(stop, before).filter((p) => !AGAIN.has(p)),
  ...(phrasesOf(stop).includes(HELPS + TABLE_HELP) ? [TABLE_HELP] : [])]);

/** What is judged of a stop: its own words, or an empty phrase. */
const ownWords = (stop, before) => ownPhrases(stop, before).join(' + ');

/** The own words of each of a walk's `stops`, and of its end `witness`, from what the rows keep. */
export function ownWalk(stops, start, witness = null) {
  let before = startWords(start);
  const own = stops.map((stop) => {
    const words = ownWords(stop, before);
    before = lateOf(stop, before);
    return words;
  });
  if (!witness) return { stops: own, witness };
  const back = ownWords(witness.back.phrase, before);
  const forward = ownWords(witness.forward.phrase, lateOf(witness.back.phrase, before));
  return { stops: own, witness: { back: { ...witness.back, phrase: back }, forward: { ...witness.forward, phrase: forward } } };
}

/** Whether a side of the end witness, its own words in `words`, has none of the page's: nothing was heard, or VoiceOver's help alone. */
const wordless = (words) => words === '' || words.split(' + ').every((p) => VO_HELP.test(p));

/**
 * The end witness `witness`, as ownWalk gives it, with the words of the stop
 * it should have read on each side that is `wordless`, where the cursor stood
 * at exactly that stop's recorded position; and `assumed`, whether there is
 * such a side: a lost capture, as it is in the middle of a walk. A walk with
 * one is judged with it and is at best incomplete. A stop that was not heard in
 * the walk either has UNHEARD for its words.
 *
 * Not so for a move back that read the help of the stop before the last by its
 * role, which holds as it is (witnessBackHolds), but not from "end of group",
 * nor where the last tab was said `again` (tabAgain).
 */
export function assumed(witness, stops, positions, again = false) {
  if (!witness || !Array.isArray(positions) || positions.length !== stops.length) return { witness, assumed: false };
  let any = false;
  const side = (own, i) => {
    if (!wordless(own.phrase) || stops.at(i) === undefined || own.position !== positions.at(i)) return own;
    if (i === -2 && stops.at(-1) !== END_OF_GROUP && !again && helpAfterStop([stops.at(i), own.phrase], ['', ''], 1)) return own;
    any = true;
    return { ...own, phrase: stops.at(i) || UNHEARD };
  };
  const filled = { back: side(witness.back, -2), forward: side(witness.forward, -1) };
  return { witness: filled, assumed: any };
}

const NOTHING_HEARD = 'the end witness did not hear a stop\'s words in its place';
const TOLD = 'a notification was read';
const NO_GROUP_END = `"${END_OF_GROUP}" was not heard`;

/** `judged`, but incomplete where it is complete and one of `why` holds, a list of [whether, reason]. */
const atBest = (judged, ...why) => {
  const reasons = why.filter(([holds]) => holds).map(([, reason]) => reason);
  return reasons.length > 0 && judged.verdict === 'complete'
    ? { verdict: 'incomplete', reason: `${judged.reason}, but ${reasons.join(', and ')}` } : judged;
};

/** Whether a notification was read anywhere in `walk` but in its start capture. */
const toldIn = ({ stops, unresolved = [], witness }) => toldOf(...stops, ...unresolved.map((u) => u.phrase),
  ...(witness ? [witness.back.phrase, witness.forward.phrase] : []));

/**
 * `own`, the stops' own words, with "end of group" for one last stop straight
 * after the last expected one, on an example marked for it, of which no words
 * were heard (`heard`, the stops as they were): that announcement is the one
 * thing that can be there, and its capture was lost. The last expected stop
 * may have been lost too, where the walk has one stop more than the `screen`
 * and `expected`. `unheard` says what was heard there instead, for the reasons,
 * and is null where nothing was put in. The walk is then at best incomplete.
 */
const withGroupEnd = (own, heard, expected, screen, { endOfGroup = false } = {}) => {
  const lost = endOfGroup && own.length > 1 && own.at(-1) === '' && (own.at(-2) === expected.at(-1)
    || (own.at(-2) === '' && own.length === screen.length + 1 + expected.length + 1));
  return lost ? { stops: [...own.slice(0, -1), END_OF_GROUP], unheard: `a stop of which ${toldOf(heard.at(-1)) ? 'only a notification was' : 'no words were'} heard` }
    : { stops: own, unheard: null };
};

/** A tab's phrase, "<name> tab, N of M" or "<name> selected tab, N of M", in two parts: up to "tab", and its place. */
const TAB = /^(\S.* tab)(, \d+ of \d+)$/;

/** The words in which VoiceOver said the tab with the phrase `phrase` again, ", group" after "tab"; null for a phrase that is no tab's. */
const againOf = (phrase) => (TAB.test(phrase) ? phrase.replace(TAB, '$1, group$2') : null);

/** Whether the last of `stops`, by its words, is the tab before it said again. */
const endsInTabAgain = (stops) => againOf(stops.at(-2)) === stops.at(-1);

/** The words of the last of `stops` where it is the tab before it said again, or null. */
const wasAgain = (stops) => (endsInTabAgain(stops) ? stops.at(-1) : null);

/** The examples' last stops, where a tab said again is looked for (tabAgain). */
const LAST_STOPS = new Set(Object.values(EXPECTED_STOPS).map((stops) => stops.at(-1)));

/**
 * The words in which a last tab may be said again. One recording has them, once
 * in a walk and with no other words on their move, so each time they are heard
 * counts: they are never the words of the stop before come late (lateOf), nor the
 * same words said twice, and no other words come late beside them (ownPhrases).
 * Heard on a later move, they are a stop of their own, and the walk is wrong. What
 * is taken as heard once: the words, and then the same with help after them, on
 * one move (heardYet).
 */
const AGAIN = new Set([...LAST_STOPS].map(againOf).filter((words) => words !== null));

/** The words in which the last of `stops` may be said again on a move on, or was: a last tab's; null after any other stop. */
const mayBeAgain = (stops) => wasAgain(stops) ?? (LAST_STOPS.has(stops.at(-1)) ? againOf(stops.at(-1)) : null);

/**
 * The gaps of a walk's unresolved reads, each the number of stops before it.
 * One after a last "end of group", or after a last tab said again, on which a
 * notification was read is none: the silent moves there are the end.
 */
const gapsOf = (unresolved, own) => unresolved
  .filter((u) => !(toldOf(u.phrase) && u.after === own.length && (own.at(-1) === END_OF_GROUP || endsInTabAgain(own)))).map((u) => u.after);

/** The options judgeCollectedWalk takes for example `slug` in `browser`. */
export const judgeOptions = (slug, browser) => ({
  endOfGroup: GROUP_END_EXAMPLES.has(slug), startAgain: START_AGAIN_EXAMPLES.has(`${browser} ${slug}`),
});

/**
 * A walk whose last stop is "end of group" straight after the last
 * expected stop, on an example marked for it (`endOfGroup`): the stop is
 * taken off before the walk is judged, and the result says so. Returns
 * `{ stops, positions, gaps, groupEnd, problem }`: the stops, positions and
 * gaps to judge, whether "end of group" was taken off, and, when it was
 * there but its end does not hold, why (wrong for good). Taken off only
 * when: the stop before it is the expected list's last, with no lost read
 * after it (`gaps`, each "after stop K"), and the end witness (`witness`,
 * `{ back, forward }`, each `{ phrase, position }`) read, back, the last
 * expected stop at exactly its recorded position and, forward, "end of
 * group" at its own. The last expected stop may have been read as an empty
 * phrase in the walk, if the move back read it there, or nothing (`assumed`):
 * the walk is then incomplete for it. Anything else after the last expected stop stays a
 * stop and is judged wrong: another phrase, "end of group" twice, "end of
 * group" mid-walk or with the last expected stop missing, on an example
 * not marked. Where it was put in for a stop of which no words were heard
 * (withGroupEnd), `unheard` says so, and so does the problem.
 */
export function groupEnd({ stops, positions, gaps = [], witness, unheard = null }, expected, { endOfGroup = false } = {}) {
  const last = stops.length - 1;
  const lastExpected = expected[expected.length - 1];
  // The last expected stop read as an empty phrase, and by the move back in
  // its place: "end of group" is taken off all the same, and the empty stop
  // keeps the walk incomplete.
  const lost = last >= 1 && stops[last - 1] === '' && [lastExpected, UNHEARD].includes(witness?.back.phrase);
  if (!endOfGroup || last < 1 || stops[last] !== END_OF_GROUP || (stops[last - 1] !== lastExpected && !lost)) {
    return { stops, positions, gaps, groupEnd: false, problem: null };
  }
  if (gaps.some((after) => after > last)) {
    return { stops, positions, gaps, groupEnd: false, problem: `a lost read after ${unheard ?? `"${END_OF_GROUP}"`}` };
  }
  if (!Array.isArray(positions) || positions.length !== stops.length || !witness
    || (witness.back.phrase !== stops[last - 1] && !lost) || witness.back.position !== positions[last - 1]
    || witness.forward.phrase !== END_OF_GROUP || witness.forward.position !== positions[last]) {
    return {
      stops, positions, gaps, groupEnd: false,
      problem: `the end witness after ${unheard ?? `"${END_OF_GROUP}"`} did not read "${stops[last - 1]}" back at ${positions?.[last - 1]} and "${END_OF_GROUP}" forward at ${positions?.[last]}`,
    };
  }
  return { stops: stops.slice(0, last), positions: positions.slice(0, last), gaps, groupEnd: true, problem: null };
}

/** Whether `position` is the place of something on the screen: cursor bounds with a width and a height. VoiceOver's cursor had "0, 0, 0, 0" in another program. */
const onScreen = (position) => {
  if (!BOUNDS.test(position)) return false;
  const [left, top, right, bottom] = position.split(', ').map(Number);
  return right > left && bottom > top;
};

/**
 * A walk whose last stop is the last tab said again, "Profile tab, group, 3 of
 * 3" straight after "Profile tab, 3 of 3": the stop is taken off before the
 * walk is judged, and the result says so. Heard in the recording of 2026-12-28
 * (docs/evidence/probes/v06/voiceover-web-2026-12-28-fail.md.txt), in Chromium
 * on good-navigation-by-width, on a move on from the last tab: at the same
 * place, and the end witness then read, back, "Search tab, 2 of 3" and,
 * forward, "Profile tab, 3 of 3", each in its place. So VoiceOver's cursor had
 * not left the last tab. Why VoiceOver says it is not known.
 *
 * Returns `{ stops, positions, gaps, witness, assumed, again }`: the stops,
 * positions, gaps and end witness to judge, the witness as `assumed` gives it,
 * and the words of the stop that was taken off, or null: the walk is then as
 * it was, and that stop is one like any other, so it is wrong. Taken off only
 * when: the last of the `expected` stops is a tab's phrase (TAB), and the stop
 * before the last is exactly it; the last is that phrase with ", group" after
 * "tab" (againOf), heard once, with no other words on its move (AGAIN); both
 * were read at the same bounds, on the screen (onScreen); there is no lost read after it (`gaps`, as groupEnd has them: one
 * before it is a gap like any other, and the walk incomplete); and the end
 * witness read, back, the stop before the last tab at exactly its recorded
 * position and, forward, the last tab, in either wording, at its own. A side on
 * which no words were heard in its place leaves the walk incomplete (`assumed`),
 * and so does a stop before the last tab that the walk had read as an empty
 * phrase, whose words lostStopProblem then judges. A walk that was cut has no
 * end witness, so nothing is taken off it.
 *
 * While the walk is collected its `expected` stops are not known. They are then
 * its own, all but the last: that shows where the cursor was and no more, and
 * the judges, which know them, look again.
 */
export function tabAgain({ stops, positions, gaps = [], witness }, expected = stops.slice(0, -1)) {
  const asRead = { stops, positions, gaps, ...assumed(witness, stops, positions), again: null };
  const last = stops.length - 1;
  if (!endsInTabAgain(stops) || stops[last - 1] !== expected.at(-1) || !witness || !Array.isArray(positions) || positions.length !== stops.length
    || !onScreen(positions[last]) || positions[last - 1] !== positions[last] || gaps.some((after) => after > last)) return asRead;
  const kept = { stops: stops.slice(0, last), positions: positions.slice(0, last), gaps };
  const { witness: { back, forward: heard }, assumed: isAssumed } = assumed(witness, kept.stops, kept.positions, true);
  const forward = heard.phrase === stops[last] ? { ...heard, phrase: stops[last - 1] } : heard;
  if (back.position !== positions[last - 2] || !witnessBackHolds(back, kept.stops, kept.positions) || !witnessForwardHolds(forward, kept.stops, kept.positions)) return asRead;
  return { ...kept, witness: { back, forward }, assumed: isAssumed, again: stops[last] };
}

/** What the reason of a walk says where the last tab was said again. */
const TAB_AGAIN = 'the last tab said again as';

/** `judged`, a walk's without the last tab said `again`, with that in its reason. */
const withTabAgain = (judged, again) => (again === null ? judged : { ...judged, reason: `${judged.reason}; then ${TAB_AGAIN} "${again}", recorded, not judged` });

/** How the VoiceOver spec logs an empty phrase, and a walk with no stops. */
export const EMPTY_STOP = '(empty)';
export const NO_STOPS = '(nothing)';

/** The browsers every V06 recording walks in, each once. */
export const BROWSERS = ['chromium', 'webkit'];

/**
 * A cursor position as VoiceOver's AppleScript gives it, "left, top, right,
 * bottom" (cursorBounds in vo_helpers.js): four whole numbers. A position
 * in a transcript row that is not one is malformed.
 */
export const BOUNDS = /^-?\d+, -?\d+, -?\d+, -?\d+$/;

const ROW = /^\| `([a-z-]+)-walk-(\d+)` \| (.*) \((complete|wrong|incomplete): (.*)\) \|$/;
const END_ROW = /^\| `([a-z-]+)-walk-(\d+)-end` \| back "(.*)" at (.*) \/ forward "(.*)" at (.*) \|$/;
/** Why a walk was cut that heard nothing on SILENT_MOVES moves in a row. */
const SILENT = 'nothing was heard on three moves in a row';
/** The moves a walk can stop on, by which what it had heard there is judged (judgeCut). */
const ON = 'the move on';
const BACK_AGAIN = 'the move back';
const ON_AGAIN = 'the move on again';
const CUT_ROW = /^\| `([a-z-]+)-walk-(\d+)-end` \| ended: ([^;|]+?)((?: ; heard on [a-z ]+: ".*?"(?: at [-\d, ]+)?)*) \|$/;
/** What a stopped walk had heard, from its end row's text; null when that is malformed. */
const restOf = (text) => {
  const rest = text.split(' ; heard on ').slice(1).map((t) => /^(the move on|the move back|the move on again): "(.*)"(?: at (-?\d+, -?\d+, -?\d+, -?\d+))?$/.exec(t));
  return rest.includes(null) ? null : rest.map(([, move, phrase, position]) => ({ move, phrase: phrasesRead(phrase), ...(position && { position }) }));
};
/** The place of VoiceOver's cursor where a walk stopped before it was read. */
const NOT_READ = 'not read';
const PAGE_ROW = /^\| `([a-z-]+)-walk-(\d+)-(page|page-end)` \| (.*) \|$/;
const UNRESOLVED_ROW = /^\| `([a-z-]+)-walk-(\d+)-unresolved` \| (.*) \|$/;
const START_ROW = /^\| `([a-z-]+)-walk-(\d+)-start` \| "(.*)" at (.*) \|$/;
const POSITIONS_ROW = /^\| `([a-z-]+)-walk-(\d+)-positions` \| (.*) \|$/;

/** `snapshot`, a page's, on one line, as its row has it; null where it was not read. */
export const pageText = (snapshot) => (snapshot === null ? NOT_READ : snapshot.split('\n').join(' ¶ '));

/** What the page's snapshot is while the build loads: nothing, then the engine's own button (docs/evidence/probes/v06/web_loading.txt). */
const LOADING = ['', '- button "Enable accessibility"'];

/** The width every walk's page has: 1.4.10's. */
export const PAGE_WIDTH = 320;

/** How long Back's tooltip may take to close, the pointer once moved away. It took some 200 ms, headless. */
export const TOOLTIP_MS = 10_000;

/**
 * Whether `seen`, a snapshot, is the page of `slug` but for Back's own tooltip:
 * Back's name then has the tooltip's text after it, and while the tooltip
 * opens its text is on the page as well (measured headless in Chromium and
 * WebKit, 2026-12-25; the web tree spec holds it).
 */
export function tooltipOpen(slug, seen) {
  if (seen === EXPECTED_PAGES[slug]) return false;
  const lines = seen.split('\n');
  const text = lines.indexOf('- text: Back');
  if (text >= 0) lines.splice(text, 1);
  return lines.join('\n').replace(/^- button "Back(?: Back"|": Back Back)$/m, '- button "Back"') === EXPECTED_PAGES[slug];
}

/**
 * What a walk and the presses read of the page itself, each call with its end
 * (`bound`, v06_vo_session.js), `page()` the page there is now: `width()`, and
 * `snapshot()`. VoiceOver takes the pointer along, and its cursor is on Back
 * once the page has loaded, so Back's tooltip may be open, and it is on the
 * page. So the pointer is first moved to the window's corner, where no element
 * has a tooltip, and the snapshot is read again until no tooltip is in it. One
 * that does not close leaves the page not read: that ends the attempt alone
 * (Stopped).
 */
export function pageReads({ slug, page, bound }) {
  const away = bound('moving the pointer off the page', () => page().mouse.move(0, 0));
  const read = bound('reading the page', () => page().locator('body').ariaSnapshot());
  return {
    width: bound('reading the page\'s width', () => page().evaluate(() => window.innerWidth)),
    async snapshot() {
      await away();
      let seen = await read();
      if (!tooltipOpen(slug, seen)) return seen;
      let over = false;
      const closed = bound('waiting for Back\'s tooltip to close', async () => {
        while (!over && tooltipOpen(slug, seen)) {
          await page().waitForTimeout(100);
          seen = await read();
        }
      }, TOOLTIP_MS);
      try {
        await closed();
      } finally {
        over = true;
      }
      return seen;
    },
  };
}

/**
 * What opens a walk's page, or the presses', and compares it, before VoiceOver is sent anything:
 * `open()` loads it anew, `shown()` waits for the example's screen, `snapshot()`
 * is Playwright's own ariaSnapshot() of its body (roles, names, states,
 * nesting, order and count; pageReads'), and `width()` the page's, in CSS pixels. The whole
 * snapshot must be EXPECTED_PAGES'. Another page is a fault of the page and no
 * walk: `log` is told what was read, and the error is not one that ends an
 * attempt (Stopped), so it ends the test, and no later call or attempt can hide
 * it. So does another width. Where the example's screen did not come, the
 * snapshot is read all the same: another page is then as wrong, and only one
 * that was still loading (LOADING), could not be read, or is the example's
 * after all, ends the attempt alone. Gives the snapshot, for the walk's page
 * row. It is read once more after the walk, by the walk itself, and judged by
 * judgeExample.
 */
export const openedPage = ({ slug, open, shown, snapshot, width, log }) => async () => {
  await open();
  let late = null;
  try {
    await shown();
  } catch (error) {
    if (!(error instanceof Stopped)) throw error;
    late = error;
  }
  const seen = await snapshot();
  if (seen !== EXPECTED_PAGES[slug]) {
    if (late && LOADING.includes(seen)) throw late;
    log(pageText(seen));
    throw new Error(`the page of ${slug} is not the expected one:\n${seen}\nwhere this was expected:\n${EXPECTED_PAGES[slug]}`);
  }
  if (late) throw late;
  const wide = await width();
  if (wide !== PAGE_WIDTH) {
    log(`the example's page, ${wide} CSS pixels wide`);
    throw new Error(`the page of ${slug} is ${wide} CSS pixels wide, where ${PAGE_WIDTH} was expected`);
  }
  return seen;
};

/**
 * The tests one recording runs: one per browser and example.
 */
export const RECORDED_TESTS = BROWSERS.length * Object.keys(EXPECTED_STOPS).length;

/**
 * What is wrong with a transcript's overall result line; empty when it is
 * right. tool/voiceover_web.py writes one line, "Result: PASS (<summary>)"
 * or "Result: FAIL (<summary>)", the summary Playwright's count lines
 * joined by "; ", such as "18 passed (4.2m)". It is right only when it is
 * there exactly once, a pass, and its summary is exactly one count line,
 * "<RECORDED_TESTS> passed", with nothing failed, flaky, skipped, or did
 * not run beside it. A line that starts "Result" any other way is a line in
 * another form, and fails too.
 */
export function resultProblems(text) {
  const lines = text.split('\n').filter((l) => /^Result\b/.test(l));
  if (lines.length === 0) return ['no result line'];
  if (lines.length > 1) return [`${lines.length} result lines, where one is written: ${lines.join(' | ')}`];
  const m = /^Result: (PASS|FAIL) \((.*)\)$/.exec(lines[0]);
  if (!m) return [`a result line not in the tool's form: ${lines[0]}`];
  const problems = [];
  if (m[1] !== 'PASS') problems.push(`the recording's result is ${m[1]}: ${lines[0]}`);
  const counts = m[2].split('; ');
  const pass = new RegExp(`^${RECORDED_TESTS} passed( \\([^)]*\\))?$`);
  if (counts.length !== 1 || !pass.test(counts[0])) {
    problems.push(`the result's counts are "${m[2]}", where "${RECORDED_TESTS} passed", one per browser and example, and nothing else is written`);
  }
  return problems;
}

/**
 * Judges a committed web VoiceOver transcript (docs/evidence/V06/voiceover-web.md)
 * again, from its rows alone, never from stops rebuilt from the
 * expectations. The VoiceOver spec logs every try whole, the screen's own
 * stops included, as `<row>-walk-<n>`, and with it the walk's start
 * capture (`-start`), the cursor's position at each stop (`-positions`), its
 * unresolved reads (`-unresolved`), and, when it read one, its end witness
 * (`-end`); tool/voiceover_web.py writes them under a heading per browser.
 * `<row>` is a key of TRANSCRIPT_ROWS. Returns the problems found, empty
 * when the transcript is right. S16's judgeTranscript (s16_vo_walks.js,
 * read, not imported), with S17's positions row and the checks S17's
 * judgeTranscript makes with it (s17_vo_walks.js, on S17's branch, read,
 * not imported): an unresolved read must be at the position before it, and
 * the end witness's move forward at the last stop's recorded position and
 * its move back elsewhere:
 *
 * - every table row must be one of the seven kinds or a press row, in a known browser's
 *   section; a malformed one, or one outside a browser's section, is a
 *   problem; a section for an unknown browser is a problem;
 * - every browser in BROWSERS and every row in TRANSCRIPT_ROWS must have
 *   walks, numbered 1, 2, … with no gap and no repeat, at most three, and
 *   nothing else may have any; so an empty transcript fails, and so do
 *   fourteen copies of one row;
 * - every walk must have its start row, once (the capture before its first
 *   move, at cursor bounds), its positions row, once (one cursor bounds per
 *   stop), and its unresolved-reads row, once ("none", or each read "after
 *   stop K"); an unresolved read whose phrase is not empty and not the
 *   phrase of the stop it came after (or of the start, after none) hides
 *   words, and fails, and so does one after a stop the walk does not have,
 *   or at a position other than the one before it (the start's, or the
 *   stop's it came after); and the last walk its end witness row: the move
 *   back read the stop before the last, not empty, at a position other
 *   than the last stop's, and the move forward read the last stop at its
 *   recorded position; every position must be cursor bounds (BOUNDS). An earlier walk has an end row when it reached its end
 *   (the VoiceOver spec logs every witness); one without has not, and
 *   judges wrong. So a transcript with any kind of row removed fails;
 * - every walk is judged again by judgeWalk on the stops it recorded, with
 *   its positions, its gaps, and whether it was witnessed at its end: the
 *   last must be recorded complete and judge complete; every earlier one
 *   must be recorded incomplete and judge incomplete, so a wrong earlier
 *   walk, or one that ran out of moves, fails the transcript, whatever came
 *   after;
 * - every walk must have its page row (`-page`), once: the page's snapshot,
 *   the whole of EXPECTED_PAGES'. Only a walk that stopped before it began may
 *   have "not read" there. And the same row for the page after the walk
 *   (`-page-end`), once: another page there is wrong, whatever the walk read,
 *   and one that was not read leaves the walk incomplete;
 * - a walk whose move back went to its start is complete only where
 *   closesAtStart holds, and its reason says so;
 * - the last tab said again at the end of a walk is taken off where tabAgain
 *   holds, and only there; the walk's reason must then be the one it is judged
 *   by here, and no other walk's may tell of it.
 *
 * Because the positions are recorded, a help message is judged here by the
 * rule the walk was judged by (helpAfterStop): left out only at the
 * position of the stop before it, whose spoken role is the one it names. A
 * walk whose positions row is malformed is judged with no positions, so
 * that every help message in it is a stop, and fails.
 *
 * And, added for V06 (resultProblems): the transcript's overall result
 * line must be there exactly once and be a pass of every browser and
 * example pair, so that a recording the tool wrote with "Result: FAIL"
 * (its walks complete, its run failed, for one, by a VoiceOver cleanup
 * that failed) fails here whatever its rows say.
 *
 * And every browser must have good-scrolling-table's press rows, right by
 * their own judge (pressProblems in v06_vo_presses.js).
 */
export function judgeTranscript(text) {
  const problems = [...resultProblems(text)];
  const walks = new Map(); // "browser row" -> Map(n -> { stops, was })
  const ends = new Map(); // "browser row n" -> the end witness
  const cuts = new Map(); // "browser row n" of each walk that was cut -> { why, rest }
  const unresolvedRows = new Map(); // "browser row n" -> "none" or the reads
  const starts = new Map(); // "browser row n" -> the start capture
  const pageRows = new Map(); // "browser row n page", "… page-end" -> the page's snapshot, as text
  const positionRows = new Map(); // "browser row n" -> the positions' text
  const presses = new Map(BROWSERS.map((b) => [b, []])); // browser -> its press rows
  let browser = null;
  const known = (slug) => BROWSERS.includes(browser) && Object.hasOwn(TRANSCRIPT_ROWS, slug);
  for (const line of text.split('\n')) {
    const section = /^## (\S+)$/.exec(line);
    if (section) {
      browser = section[1];
      if (!BROWSERS.includes(browser)) problems.push(`a section for an unknown browser, "${browser}"`);
      continue;
    }
    if (!line.startsWith('| ') || line.startsWith('| Example |') || line.startsWith('| --- |')) continue;
    if (isPressLine(line)) {
      if (presses.has(browser)) presses.get(browser).push(line);
      else problems.push(`a press row outside a browser's section: ${line}`);
      continue;
    }
    const startRow = START_ROW.exec(line);
    if (startRow) {
      const [, slug, n, phrase, position] = startRow;
      const key = `${browser} ${slug} ${n}`;
      if (!known(slug)) {
        problems.push(`a start row for an unknown browser or example: ${line}`);
      } else if (!BOUNDS.test(position) && position !== NOT_READ) {
        problems.push(`${browser} ${slug}: walk ${n}'s start row has a position that is not cursor bounds: ${line}`);
      } else if (starts.has(key)) {
        problems.push(`${browser} ${slug}: the start of walk ${n} appears twice`);
      } else {
        starts.set(key, { phrase: phrasesRead(phrase), position });
      }
      continue;
    }
    const positionsRow = POSITIONS_ROW.exec(line);
    if (positionsRow) {
      const [, slug, n, shown] = positionsRow;
      const key = `${browser} ${slug} ${n}`;
      if (!known(slug)) {
        problems.push(`a positions row for an unknown browser or example: ${line}`);
      } else if (positionRows.has(key)) {
        problems.push(`${browser} ${slug}: the positions of walk ${n} appear twice`);
      } else {
        positionRows.set(key, shown);
      }
      continue;
    }
    const pageLine = PAGE_ROW.exec(line);
    if (pageLine) {
      const [, slug, n, which, shown] = pageLine;
      const key = `${browser} ${slug} ${n} ${which}`;
      if (!known(slug)) problems.push(`a page row for an unknown browser or example: ${line}`);
      else if (pageRows.has(key)) problems.push(`${browser} ${slug}: the ${which} row of walk ${n} appears twice`);
      else pageRows.set(key, shown);
      continue;
    }
    const unresolvedRow = UNRESOLVED_ROW.exec(line);
    if (unresolvedRow) {
      const [, slug, n, reads] = unresolvedRow;
      const key = `${browser} ${slug} ${n}`;
      if (!known(slug)) {
        problems.push(`an unresolved-reads row for an unknown browser or example: ${line}`);
      } else if (unresolvedRows.has(key)) {
        problems.push(`${browser} ${slug}: the unresolved reads of walk ${n} appear twice`);
      } else {
        unresolvedRows.set(key, reads);
      }
      continue;
    }
    const cutRow = CUT_ROW.exec(line);
    if (cutRow) {
      const key = `${browser} ${cutRow[1]} ${cutRow[2]}`;
      if (!known(cutRow[1])) problems.push(`an end row for an unknown browser or example: ${line}`);
      else if (cuts.has(key)) problems.push(`${browser} ${cutRow[1]}: the end of walk ${cutRow[2]} appears twice`);
      else cuts.set(key, { why: cutRow[3], rest: restOf(cutRow[4]) });
      continue;
    }
    const end = END_ROW.exec(line);
    if (end) {
      const [, slug, n, back, backAt, forward, forwardAt] = end;
      const key = `${browser} ${slug}`;
      if (!known(slug)) {
        problems.push(`an end row for an unknown browser or example: ${line}`);
      } else if (!BOUNDS.test(backAt) || !BOUNDS.test(forwardAt)) {
        problems.push(`${key}: walk ${n}'s end row has positions that are not cursor bounds: ${line}`);
      } else if (ends.has(`${key} ${n}`)) {
        problems.push(`${key}: the end of walk ${n} appears twice`);
      } else {
        ends.set(`${key} ${n}`, {
          back: { phrase: phrasesRead(back), position: backAt }, forward: { phrase: phrasesRead(forward), position: forwardAt },
        });
      }
      continue;
    }
    const m = ROW.exec(line);
    if (!m) {
      problems.push(`a malformed row: ${line}`);
      continue;
    }
    const [, slug, n, shown, was, why] = m;
    if (!BROWSERS.includes(browser)) {
      problems.push(`a row outside a browser's section: ${line}`);
      continue;
    }
    if (!Object.hasOwn(TRANSCRIPT_ROWS, slug)) {
      problems.push(`${browser}: a row for an unknown example, "${slug}"`);
      continue;
    }
    const key = `${browser} ${slug}`;
    if (!walks.has(key)) walks.set(key, new Map());
    if (walks.get(key).has(Number(n))) {
      problems.push(`${key}: walk ${n} appears twice`);
      continue;
    }
    const stops = stopsOf(shown);
    walks.get(key).set(Number(n), { stops, was, why });
  }
  for (const b of BROWSERS) {
    for (const [slug, { expected, screen }] of Object.entries(TRANSCRIPT_ROWS)) {
      const key = `${b} ${slug}`;
      const tries = walks.get(key);
      if (!tries) {
        problems.push(`${key}: no walk`);
        continue;
      }
      const numbers = [...tries.keys()].sort((x, y) => x - y);
      if (numbers.some((n, i) => n !== i + 1) || numbers.length > 3) {
        problems.push(`${key}: walks numbered ${numbers.join(', ')}`);
        continue;
      }
      for (const n of numbers) {
        const { stops: heard, was, why } = tries.get(n);
        const last = n === numbers.length;
        const reads = unresolvedRows.get(`${key} ${n}`);
        unresolvedRows.delete(`${key} ${n}`);
        if (reads === undefined) problems.push(`${key}: walk ${n} has no unresolved-reads row`);
        const start = starts.has(`${key} ${n}`) ? { ...starts.get(`${key} ${n}`), title: EXAMPLE_SCREENS[slug][0] } : undefined;
        starts.delete(`${key} ${n}`);
        if (!start) problems.push(`${key}: walk ${n} has no start row`);
        const endAsHeard = ends.get(`${key} ${n}`);
        ends.delete(`${key} ${n}`);
        const cut = cuts.get(`${key} ${n}`) ?? null;
        cuts.delete(`${key} ${n}`);
        if (cut && cut.why !== SILENT && !STOPPED.test(cut.why)) problems.push(`${key}: walk ${n} ended for no known reason: ${cut.why}`);
        if (cut && cut.rest === null) problems.push(`${key}: walk ${n}'s end row is malformed`);
        if (start?.position === NOT_READ && (!cut || cut.why === SILENT || heard.length > 0)) {
          problems.push(`${key}: walk ${n} begins at no position and goes on`);
        }
        // The page is the example's, whole; not read only where the walk had not begun.
        // After the walk it may be, and the walk is then incomplete.
        const [page, pageEnd] = ['page', 'page-end'].map((which) => {
          const shown = pageRows.get(`${key} ${n} ${which}`);
          pageRows.delete(`${key} ${n} ${which}`);
          if (shown === undefined) problems.push(`${key}: walk ${n} has no ${which} row`);
          return shown;
        });
        const unbegun = Boolean(cut) && start?.position === NOT_READ && heard.length === 0;
        if (page !== undefined && page !== pageText(EXPECTED_PAGES[slug]) && !(page === NOT_READ && unbegun)) {
          problems.push(`${key}: walk ${n}'s page is not the example's: ${page}`);
        }
        if (pageEnd !== undefined && ![pageText(EXPECTED_PAGES[slug]), NOT_READ].includes(pageEnd)) {
          problems.push(`${key}: walk ${n}'s page was not the example's after it: ${pageEnd}`);
        }
        if (cut && endAsHeard) problems.push(`${key}: walk ${n} has an end witness and an end without one`);
        const options = judgeOptions(slug, b);
        const own = ownWalk(heard, start, endAsHeard);
        const { stops, unheard } = withGroupEnd(own.stops, heard, expected, screen, options);
        const shownAt = positionRows.get(`${key} ${n}`);
        positionRows.delete(`${key} ${n}`);
        if (shownAt === undefined) problems.push(`${key}: walk ${n} has no positions row`);
        const at = shownAt === undefined ? null : positionsOf(shownAt);
        if (shownAt !== undefined && (at === null || at.length !== stops.length)) {
          problems.push(`${key}: walk ${n}'s positions row does not give cursor bounds for each of its ${stops.length} stops: ${shownAt}`);
        }
        const positions = at !== null && at.length === stops.length ? at : undefined;
        const read = reads === undefined ? [] : readsOf(reads);
        if (read === null) problems.push(`${key}: walk ${n}'s unresolved-reads row is malformed: ${reads}`);
        // An unresolved read hides no words: its phrase is empty, or the
        // phrase of the stop it came after (or of the start, after none), or
        // a notification.
        for (const r of read ?? []) {
          const before = r.after === 0 ? start?.phrase : stops[r.after - 1];
          const known = r.after === 0 ? startWords(start) : new Set([before, ...(phrasesOf(heard[r.after - 1] ?? '').includes(HELPS + TABLE_HELP) ? [TABLE_HELP] : [])]);
          if (phrasesOf(r.phrase).some((p) => !known.has(p.replace('\t', '')) && !isNotification(bare(p)))) {
            problems.push(`${key}: walk ${n}'s unresolved read after stop ${r.after} read "${phrasesText(r.phrase)}", where only "" or "${before}" is a gap: those words are a stop`);
          }
        }
        // An unresolved read is an unchanged read: after a stop the walk
        // has, at the position the cursor had before it (the start's, or
        // the stop's before it). S17's check (s17_vo_walks.js, read, not
        // imported).
        for (const r of read ?? []) {
          const prior = r.after === 0 ? start?.position : positions?.[r.after - 1];
          if (r.after > stops.length || (prior !== undefined && r.position !== prior)) {
            problems.push(`${key}: walk ${n} has an unresolved read that is not an unchanged one: after stop ${r.after} at ${r.position}`);
          }
        }
        // The last tab said again is taken off first (tabAgain): the end
        // witness and the walk are judged without it.
        const { again, witness: end, assumed: isAssumed, ...kept } = tabAgain({ stops, positions, gaps: gapsOf(read ?? [], stops), witness: own.witness }, expected);
        const { gaps } = kept;
        const told = toldIn({ stops: heard, unresolved: read ?? [], witness: endAsHeard });
        // Three silent moves, from the rows: the empty stops at the end, and the unresolved reads among them.
        const silent = (read ?? []).filter((r) => !toldOf(r.phrase)).map((r) => r.after);
        const heardLast = heard.findLastIndex((stop) => stop !== '') + 1;
        if (cut?.why === SILENT && (heardLast === heard.length || heard.length - heardLast + silent.filter((g) => g >= heardLast).length < SILENT_MOVES)) {
          problems.push(`${key}: walk ${n} is ended by three silent moves, and its rows do not have them`);
        }
        // The walk reached its end only if its end row is there and is a
        // witness: the move back read the stop before the last, not empty,
        // at a position other than the last stop's, and the move forward
        // read the last stop at its recorded position (S17's check, from
        // the positions row; with no usable positions row, S16's: the two
        // readings at different positions).
        const before = kept.stops[kept.stops.length - 2];
        const lastStop = kept.stops[kept.stops.length - 1];
        // The move back is judged by witnessBackHolds, from the positions
        // row, a stop before the last read as empty included (its words
        // are then judged by lostStopProblem); with no usable positions
        // row, by S16's rule only (the stop
        // before the last, at a position other than the move forward's),
        // so a help message there then fails.
        // With no positions, the words alone, and never where they do not
        // name one element (sharedWords).
        const backHolds = Boolean(end) && (positions === undefined
          ? end.back.phrase !== '' && end.back.phrase === before && end.back.position !== end.forward.position
            && !sharedWords(stops)
          : witnessBackHolds(end.back, kept.stops, kept.positions));
        const witnessed = Boolean(end) && kept.stops.length >= 2 && backHolds && (positions === undefined
          ? end.forward.phrase === lastStop : witnessForwardHolds(end.forward, kept.stops, kept.positions));
        const lost = witnessed || cut ? null : lostCursor({ stops, witness: own.witness, start, positions, gaps, unheard }, expected, screen, options);
        const closes = lost?.verdict === 'complete';
        if (was === 'complete' && why.includes(AT_START) !== closes) {
          problems.push(`${key}: walk ${n}'s reason and its rows do not agree on whether its move back went to its start`);
        }
        if (end && !witnessed && !lost) {
          problems.push(`${key}: walk ${n}'s end witness read back "${end.back.phrase}" at ${end.back.position} and forward "${end.forward.phrase}" at ${end.forward.position}, where "${before}" and then "${lastStop}" at another position were expected`);
        }
        if (last && !end && !cut) problems.push(`${key}: the last walk, ${n}, has no end witness`);
        // Every walk judged again with judgeWalk, its gaps included: a wrong
        // verdict always wins, so a wrong earlier walk fails the transcript.
        // "end of group" after the last expected stop, on an example marked
        // for it: taken off by the walk's own rule (groupEnd), from the
        // positions row and the end row.
        const g = cut ? null : groupEnd({ ...kept, unheard, witness: end }, expected, options);
        const problem = g && (g.problem ?? (g.groupEnd ? null : lostStopProblem(g.stops, end, expected, screen)));
        if (problem && !lost) problems.push(`${key}: walk ${n}: ${problem}`);
        const { verdict: judged, reason } = withPageEnd(slug, pageEnd === undefined || pageEnd === NOT_READ ? null : pageEnd, lost ? atBest(lost, [told, TOLD])
          : problem ? { verdict: 'wrong', reason: problem }
          : cut ? judgeCut({ stops: heard, start, positions, unresolved: read ?? [], why: cut.why, rest: cut.rest ?? [] }, expected, screen, options)
            : withTabAgain(atBest(judgeWalk(g.stops, witnessed, expected, screen, g.positions, g.gaps), [unheard !== null, NO_GROUP_END], [isAssumed, NOTHING_HEARD], [told, TOLD]), again));
        if (was === judged && (again === null ? why.includes(TAB_AGAIN) : why !== reason)) {
          problems.push(`${key}: walk ${n}'s reason and its rows do not agree on whether the last tab was said again`);
        }
        if (last && (was !== 'complete' || judged !== 'complete')) {
          problems.push(`${key}: the last walk, ${n}, was recorded ${was} and judges ${judged}`);
        }
        if (!last && (was !== 'incomplete' || judged !== 'incomplete')) {
          problems.push(`${key}: walk ${n}, before the last, was recorded ${was} and judges ${judged}`);
        }
      }
    }
  }
  for (const [b, lines] of presses) {
    for (const problem of pressProblems(lines)) problems.push(`${b} ${PRESS_EXAMPLE}: ${problem}`);
  }
  for (const key of cuts.keys()) problems.push(`${key}: an end row for a walk that does not exist`);
  for (const key of ends.keys()) problems.push(`${key}: an end witness for a walk that does not exist`);
  for (const key of unresolvedRows.keys()) problems.push(`${key}: an unresolved-reads row for a walk that does not exist`);
  for (const key of starts.keys()) problems.push(`${key}: a start row for a walk that does not exist`);
  for (const key of pageRows.keys()) problems.push(`${key}: a page row for a walk that does not exist`);
  for (const key of positionRows.keys()) problems.push(`${key}: a positions row for a walk that does not exist`);
  return problems;
}

const BEFORE = '[the stop before:] ';
const STILL_HELP = '[nothing new, still:] ';
const HELP = '[VoiceOver\'s help:] ';

/**
 * A stop's phrases as the rows write them: " + " between two, one that is
 * the stop before's after "[the stop before:] ", help that still stood after
 * "[nothing new, still:] ", the table's help after "[VoiceOver's help:] ", and every backslash, "/",
 * "+" and "[" of a phrase with a backslash before it. Every phrase of a
 * walk becomes text here, a notification as fixed words (`withheld`).
 */
export function phrasesText(stop) {
  return phrasesOf(stop).map((p) => (p.startsWith('\t') ? BEFORE : p.startsWith(STILL) ? STILL_HELP : p.startsWith(HELPS) ? HELP : '') + withheld(p.replace(/^[\t\v\f]/, '')).replace(/[\\/+[]/g, '\\$&')).join(' + ');
}

/** The stop of a row's text (phrasesText). Any other backslash is kept as it is. */
export function phrasesRead(shown) {
  return shown.split(' + ').map((p) => (p.startsWith(BEFORE) ? `\t${p.slice(BEFORE.length)}`
    : p.startsWith(STILL_HELP) ? `${STILL}${p.slice(STILL_HELP.length)}`
      : p.startsWith(HELP) ? `${HELPS}${p.slice(HELP.length)}` : p)
    .replace(/\\([\\/+[])/g, '$1')).join('\n');
}

/**
 * A walk's stops as its row writes them: " / " between two stops, an empty
 * phrase "(empty)", no stops "(nothing)", and each stop as phrasesText
 * writes it, so that " / " only ever separates two stops. Not in S16's: S10's bad-merged reads "Rating: 3.4 /
 * 5 Reviews: 856 68 68% progress indicator", which S16's row would split
 * into two stops.
 */
export function stopsText(stops) {
  return stops.map((s) => (s === '' ? EMPTY_STOP : phrasesText(s))).join(' / ') || NO_STOPS;
}

/**
 * The stops of a walk row's text (stopsText), each as it was heard.
 */
export function stopsOf(shown) {
  if (shown === NO_STOPS) return [];
  return shown.split(' / ').map((s) => (s === EMPTY_STOP ? '' : phrasesRead(s)));
}

/** One transcript row, as the VoiceOver spec logs a walk and the tool writes it. */
export function transcriptRow(slug, n, stops, verdict, reason) {
  return `| \`${slug}-walk-${n}\` | ${stopsText(stops)} (${verdict}: ${reason}) |`;
}

// --- The walk and its end witness -----------------------------------------
//
// S16's collector (s16_vo_walks.js, read, not imported). collectWalk moves
// VoiceOver's cursor forward through a screen and keeps every stop with the
// cursor's position. Its moves and its capture are passed in, so that the
// web tree spec can drive it with made-up screens and captures.
//
// The walk begins with a capture on Back, before the first move (its start
// row), and every move, the first included, is compared with the stop
// before it, or with that start capture. A move is a stop when the cursor
// moved or a non-empty phrase other than that one was spoken, even at
// unchanged bounds; so a move that is not a stop, an unchanged read, is an
// empty phrase or a repeat, and hides no words. An unchanged read is kept,
// never dropped:
//
// - One unchanged read followed by a move that moves on is unresolved: the
//   move may have reached an element whose capture was lost (the old
//   phrase and bounds given again, or an empty phrase at the old bounds),
//   and the next capture skips past it. A walk with any unresolved read is
//   "incomplete" whatever its stops say (they may lack an element), is
//   walked again, at most three walks, and never passes. Each walk logs
//   its unresolved reads.
// - Two unchanged reads in a row look like the end of the screen, and so
//   does a capture that froze. So the end is accepted only with a witness:
//   one move back, whose fresh capture must be the stop before the last,
//   by its phrase, not empty, at a position other than the last stop's;
//   then one move forward, whose capture must be the last stop again, by
//   its phrase and its position. The move back may instead read
//   VoiceOver's help message about the stop before the last, at exactly
//   that stop's recorded position (witnessBackHolds, the principal's
//   decision of 2026-11-28), or, where the walk read that stop as an empty
//   phrase, whatever it now says there (the walk stays incomplete). A frozen
//   capture reads the last stop at its position for the move back, and fails
//   for good ("wrong"), as other words do, and another place. A side on which
//   nothing was heard, or help alone, at the very place of the stop it should
//   have read, is a lost capture, and leaves the walk incomplete (`assumed`),
//   and so does a cursor that is back at the walk's start (lostCursor). Both
//   readings are logged as the walk's end row. Where the last stop is the last
//   tab said again at the same place, the last stop here is the tab itself
//   (tabAgain).
//
// The VoiceOver spec's moves and captures are voiceOverWalks', below, whose
// capture gives a stop's words alone and VoiceOver's help apart from them
// (`hint`). On a move forward the help is no stop: a stop whose words were
// lost and whose help was heard is an empty phrase, as it was when the walk
// read before the help came. The witness's two moves keep the help where no
// words were heard.
//
// An unchanged read on which only a notification was heard is unresolved at
// once, and is no sign of the end: the next read decides. Not so where only
// VoiceOver's help told of one (`told`): that read is what it is with any other
// help, and the fixed words are added to the stop where the cursor still is, so
// that they leave the walk incomplete and make no wrong one better. Before the
// first stop they are an unresolved read, for want of a stop. After the last tab
// said again (tabAgain) an unchanged read on which help was newly heard, and no
// words, is unresolved too: it may be the help of those words said once more,
// themselves not heard, or their first help, late. Which, cannot be told, so the
// walk is not complete.
//
// What the witness cannot show: that the last stop is the screen's last
// element. If the capture froze exactly at the screen's last element, or
// VoiceOver stops moving early while elements follow, the walk ends there,
// and the judge fails it only if an element it needed is missing.

/**
 * The moves in a row on which nothing is heard, neither words nor help, that
 * end a walk whose cursor still moves: it is `cut`, and incomplete.
 */
const SILENT_MOVES = 3;

/**
 * Walks forward with `next()` (one move), reading `capture()` (resolves to
 * `{ phrase, position }`, `hint` where the capture keeps the help apart, and
 * `told`, whether a notification was told of, in the phrase or by help that is
 * not in it; it is given the words in which the last tab may be said again there,
 * or was, or null: mayBeAgain, wasAgain) after each, from `start`, the capture
 * before the first move (`{ phrase, position }`, where the walk begins, on Back); at
 * most `max` moves. At the apparent end, moves back with `previous()` and
 * forward again with `next()`, capturing after each (the witness). Resolves
 * to `{ stops, positions, reachedEnd, witness, problem, unresolved, start, cut }`:
 * `witness` is `{ back, forward }`, each a capture, when it was read;
 * `cut` is null, or, for a walk that did not go to its end, `{ why, rest }`:
 * three silent moves, or a call that stopped it (Stopped), and `rest`, what
 * had been heard on the last move by then (`heardYet()`), a list of
 * `{ move, phrase }`, with its `position` where the move back was read whole;
 * `problem` says why the walk failed for good, or is null; `unresolved`
 * lists the unresolved reads. Every phrase heard is kept, those of the stop
 * before marked so (`marked`); what is compared is each stop's own words.
 */
export async function collectWalk({ next, previous, capture, start, max = 40, heardYet = () => '' }) {
  const heard = []; // the stops, every phrase of each
  const stops = []; // their own words
  const positions = [];
  const unresolved = [];
  let before = startWords(start); // the words of the stop before
  let position = start.position;
  let unmoved = 0;
  let pending = null;
  let silent = 0; // the moves in a row on which nothing was heard
  let wentBack = null; // the witness's move back, once read whole
  let move = ON;
  const done = (reachedEnd, witness, problem, cut = null) => ({
    stops: heard, positions, reachedEnd, witness, problem, unresolved, start, cut,
  });
  // The end witness: a move back and a move forward again.
  const witnessed = async () => {
    if (stops.length < 2) return done(false, null, 'the end is not witnessed: fewer than two stops');
    move = BACK_AGAIN;
    await previous();
    const there = await capture(wasAgain(stops));
    move = ON_AGAIN;
    // What was heard, and the help where no words of its own were, new or still standing.
    const sideOf = ({ phrase, hint, still, told }, late) => {
      if (phrase === '' && !hint && still) return STILL + still;
      const said = withTold(marked(phrase, late), told);
      return hint && ownWords(said, late) === '' ? [...phrasesOf(said), hint].join('\n') : said;
    };
    const backSaid = sideOf(there, before);
    wentBack = { phrase: backSaid, position: there.position };
    await next();
    const again = await capture(wasAgain(stops));
    const witness = { back: wentBack, forward: { phrase: sideOf(again, lateOf(backSaid, before)), position: again.position } };
    // Without the last tab said again, where the walk ends in it. The judges
    // look again, at the gaps too.
    const { stops: kept, positions: places, witness: { back, forward } } = tabAgain({ stops, positions, witness: ownWalk(heard, start, witness).witness });
    const beforeLast = kept[kept.length - 2];
    const last = kept[kept.length - 1];
    const lastAt = places[places.length - 1];
    if (!witnessBackHolds(back, kept, places)) {
      return done(false, witness,
        `the end is not witnessed: a move back read "${phrasesText(witness.back.phrase)}" at ${back.position}, where "${withheld(beforeLast)}" (or VoiceOver's help about it, at ${places[places.length - 2]}) was expected away from ${lastAt}`);
    }
    if (!witnessForwardHolds(forward, kept, places)) {
      return done(false, witness,
        `the end is not witnessed: a move forward again read "${phrasesText(witness.forward.phrase)}" at ${forward.position}, where "${withheld(last)}" was expected at ${lastAt}`);
    }
    return done(true, witness, null);
  };
  const walk = async () => {
    for (let i = 0; i < max; i++) {
      await next();
      const { phrase, position: now, hint, told } = await capture(mayBeAgain(stops));
      silent = phrase === '' && !hint && !told ? silent + 1 : 0;
      // Compared with the stop before it, or with the start capture before
      // the first stop: words other than its are a stop even where the
      // cursor's bounds did not change, so an unresolved read is only ever an
      // empty phrase or those words, and hides none.
      const said = marked(phrase, before);
      if (now === position && ownWords(said, before) === '') {
        const unchanged = { after: stops.length, phrase, position: now };
        if (toldOf(said)) {
          unresolved.push(unchanged);
          continue;
        }
        unmoved++;
        if (heard.length > 0) heard.push(withTold(heard.pop(), told));
        else unchanged.phrase = withTold(phrase, told);
        const listed = toldOf(unchanged.phrase) || (Boolean(hint) && !isNotification(hint) && wasAgain(stops) !== null);
        if (listed) unresolved.push(unchanged);
        if (unmoved < 2) {
          pending = listed ? null : unchanged;
          continue;
        }
        return witnessed();
      }
      if (unmoved === 1 && pending) unresolved.push(pending);
      unmoved = 0;
      pending = null;
      position = now;
      heard.push(withTold(said, told));
      stops.push(ownWords(said, before));
      before = lateOf(said, before);
      positions.push(now);
      if (silent >= SILENT_MOVES) return done(false, null, null, { why: SILENT, rest: [] });
    }
    return done(false, null, null);
  };
  try {
    return await walk();
  } catch (error) {
    if (!(error instanceof Stopped)) throw error;
    // An unchanged read whose next move was never heard is unresolved.
    if (move === ON && unmoved === 1 && pending) unresolved.push(pending);
    const rest = wentBack ? [{ move: BACK_AGAIN, ...wentBack }] : [];
    const phrase = heardYet();
    // Marked as a whole stop's are, by the words as they were heard.
    if (phrase !== '') rest.push({ move, phrase: move === ON ? marked(phrase, before) : phrase });
    return done(false, null, null, { why: error.message, rest });
  }
}

/**
 * Judges a walk that was cut (collectWalk), from what it had heard, each stop
 * whole: wrong when anything in it is, never complete. What was heard on the
 * move it stopped on counts too: on a move on, as the next stop; on the end
 * witness's two moves, each phrase must be the words of the stop before the
 * last or of the last, as far as the walk or the expected list has them; and
 * a move back that was read whole is judged as in a whole walk whose move
 * forward again was right. After a screen with nothing wrong in it the witness
 * may be on its way to the walk's start (lostCursor): the start's words, and
 * then the first stop's, are not wrong there. On the move on again the words
 * that the move back had read may come once more. A notification is no word.
 * Without its end witness an "end of group" after the last expected stop is
 * left out, as groupEnd leaves it out.
 */
export function judgeCut({ stops, start, positions, unresolved = [], why, rest }, expected, screen, options = {}) {
  const heard = [...stops, ...rest.filter((r) => r.move === ON).map((r) => r.phrase)];
  const all = ownWalk(heard, start).stops;
  // A stop on whose move only such words had come is none yet.
  if (all.length > stops.length && all.at(-1) === '') all.pop();
  const { stops: own, unheard } = withGroupEnd(all, heard.slice(0, all.length), expected, screen, options);
  const gaps = gapsOf(unresolved, own);
  const places = positions && [...positions, NOT_READ].slice(0, own.length);
  const last = own.length - 1;
  const ended = endsInGroup(own, expected, options);
  const judged = judgeWalk(ended ? own.slice(0, -1) : own, false, expected, screen, ended ? places?.slice(0, -1) : places,
    ended ? gaps.map((g) => Math.min(g, last)) : gaps, true);
  if (judged.verdict === 'wrong') return judged;
  const back = rest.find((r) => r.position !== undefined);
  const whole = [...screen, EXAMPLE_HEADING, ...expected, ...(ended ? [END_OF_GROUP] : [])];
  const mayRestart = beforeWitness({ stops: own, positions: places, gaps }, expected, screen, options).verdict !== 'wrong';
  const restarted = Boolean(back) && mayRestart
    && atStart(ownWalk(stops, start, { back, forward: back }).witness.back, start, positions);
  if (back && !restarted) {
    const asHeard = { back, forward: { phrase: own.at(-1), position: positions.at(-1) } };
    const { witness } = assumed(ownWalk(stops, start, asHeard).witness, own, positions);
    const g = groupEnd({ stops: own, positions, gaps, witness, unheard }, expected, options);
    const problem = !witnessBackHolds(witness.back, own, positions)
      ? `the end is not witnessed: a move back read "${phrasesText(back.phrase)}" at ${back.position}`
      : g.problem ?? (g.groupEnd ? null : lostStopProblem(g.stops, witness, expected, screen));
    if (problem) return { verdict: 'wrong', reason: problem };
  }
  const known = [own.at(-2) || whole.at(-2), own.at(-1) || whole.at(-1), ...(restarted ? [own[0] || whole[0]] : [])];
  const again = phrasesOf(back?.phrase ?? '').map(bare);
  for (const { move, phrase, position } of rest) {
    const right = (p) => isNotification(p) || known.includes(p) || (move === BACK_AGAIN ? mayRestart && ofBack(p, start?.title) : again.includes(p));
    const odd = move !== ON && !position && phrasesOf(phrase).find((p) => !right(p));
    if (odd) return { verdict: 'wrong', reason: `"${odd}" was read on ${move}, where "${known.join('" or "')}" was expected` };
  }
  return { verdict: 'incomplete', reason: `${why}, and nothing wrong was heard before it` };
}

/**
 * Whether the end witness's move back holds, for a walk's `stops` and
 * `positions`. It must read something other than an empty phrase, at a
 * position other than the last stop's, and either:
 *
 * - the stop before the last, by its phrase (S16's rule); or
 * - VoiceOver's help message about that stop (VO_HELP, either wording),
 *   whose role (helpRole) is the role spoken in that stop's reading, at
 *   exactly the position recorded for that stop during the walk
 *   (helpAfterStop, this technique's own rule, on the stop and the move
 *   back). The principal's decision, 2026-11-28, after S08's ninth and tenth
 *   web recordings read "You are currently in a empty group." there: the
 *   position recorded during the walk ties the help to that element, and a
 *   new phrase at another position than the last stop's shows the capture
 *   is live. Such a witness shows liveness and position, not the element's
 *   words.
 *
 * Where the words do not name one element (a stop before the last with the
 * words of another stop: sharedWords), the position comes first: both
 * forms, the stop's own words included, hold only at exactly that stop's
 * recorded position.
 *
 * Help of another role, help at any other position, an empty or a frozen
 * reading fail. Without positions, only the first form can hold.
 *
 * Where the walk read the stop before the last as an empty phrase, there
 * are no words to compare with: the move back then holds if it read
 * something, other than the last stop's words (a frozen phrase), at exactly
 * that stop's recorded position. (The recording of 2026-12-25, WebKit: the
 * walk lost "Search tab, 2 of 3", the move back read it in its place, and
 * the walk was judged wrong for good, on a right page.) This is no
 * weakening. The witness has to show that the capture is live and that the
 * cursor left the last stop and came back, and new words at another,
 * recorded position show that as before. It passes no walk: the empty stop
 * itself keeps it incomplete (judgeExampleWalk, judgeWalk), so a stop that
 * is silent in every walk still fails the test. And the words the move back
 * read are not let go: other words than the expected ones are wrong
 * (lostStopProblem).
 */
export function witnessBackHolds(back, stops, positions) {
  if (stops.length < 2 || back.phrase === '') return false;
  const before = stops[stops.length - 2];
  const placed = Array.isArray(positions) && positions.length === stops.length;
  const lastAt = Array.isArray(positions) ? positions[positions.length - 1] : undefined;
  if (back.position === lastAt) return false;
  if (before === '') {
    return placed && back.position === positions[positions.length - 2] && back.phrase !== stops[stops.length - 1];
  }
  // Where the words do not name one element, the position comes first:
  // wherever the stop before the last has the words of another stop of the
  // walk. The move back must then be at exactly that stop's recorded
  // position, so a move back to the other element with the same words
  // fails; with no positions it fails.
  if (sharedWords(stops)) {
    if (!placed || back.position !== positions[positions.length - 2]) return false;
    return back.phrase === before || helpAfterStop([before, back.phrase], [positions[positions.length - 2], back.position], 1);
  }
  if (back.phrase === before) return true;
  if (!placed) return false;
  return helpAfterStop([before, back.phrase], [positions[positions.length - 2], back.position], 1);
}

/**
 * Whether the end witness's move forward holds: the last stop's words, at its
 * recorded position. Of a last stop read as an empty phrase, any words there:
 * they are judged by lostStopProblem, and the walk stays incomplete.
 */
export const witnessForwardHolds = (forward, stops, positions) => forward.position === positions.at(-1)
  && (stops.at(-1) === '' || forward.phrase === stops.at(-1));

/**
 * Whether the stop before the last of `stops` has the words of another of
 * its stops: the end witness's move back cannot then tell the two apart
 * by its words (witnessBackHolds). No V06 screen ends so: its only two
 * stops with the same words are the table's, "Total 1.50 column 4 of 4",
 * and the two buttons come after them.
 */
export function sharedWords(stops) {
  const i = stops.length - 2;
  return i >= 0 && stops.some((s, j) => j !== i && s === stops[i]);
}

/**
 * What is wrong with the words the end witness read at a stop that the walk
 * read as an empty phrase, the stop before the last on the move back and the
 * last on the move forward: they are that stop's own, so they must be the ones
 * expected there, the last but one and the last of the screen. Null when
 * nothing is, or no words were heard there either.
 */
export function lostStopProblem(stops, witness, expected, screen = []) {
  if (stops.length < 2 || !witness) return null;
  const whole = [...screen, EXAMPLE_HEADING, ...expected];
  for (const [i, { phrase }, stop, move] of [[-2, witness.back, 'stop before the last', 'back'], [-1, witness.forward, 'last stop', 'forward']]) {
    if (stops.at(i) !== '' || phrase === UNHEARD || wordless(phrase) || phrase === whole.at(i)) continue;
    return `the ${stop} read as an empty phrase, and the move ${move} read "${phrase}" there, where "${whole.at(i)}" was expected`;
  }
  return null;
}

/** Whether a move back, its own words in `back`, was at the walk's start again, in the start's place and at no stop's, and read Back's words (`ofBack`) or none. */
const atStart = (back, start, positions) => BOUNDS.test(start?.position) && back.position === start.position
  && !positions.includes(start.position) && (wordless(back.phrase) || back.phrase.split(' + ').every((p) => ofBack(p, start.title)));

/** Whether a last "end of group" of `stops` comes straight after the last expected stop, that one read or lost. */
const endsInGroup = (stops, expected, { endOfGroup = false } = {}) => endOfGroup && stops.at(-1) === END_OF_GROUP
  && [expected.at(-1), ''].includes(stops.at(-2));

/** Judges what a walk read before its end witness, as if that had held: its stops, with "end of group" after them or not, and its gaps. */
const beforeWitness = ({ stops, positions, gaps }, expected, screen, options) => {
  const to = endsInGroup(stops, expected, options) ? stops.length - 1 : stops.length;
  if (!Array.isArray(positions) || positions.length !== stops.length || gaps.some((after) => after > to)) {
    return { verdict: 'wrong', reason: 'a lost read after the last stop, or no place for each stop' };
  }
  return judgeWalk(stops.slice(0, to), true, expected, screen, positions.slice(0, to), gaps);
};

/**
 * The judgement of a walk whose end witness lost VoiceOver's cursor, and so
 * shows nothing of the page; null where it did not, and a failed witness is
 * then wrong. It did where the move back was at the walk's start again, there
 * where the start was read, and the move forward at the walk's first stop, in
 * its place, each with the words of that place or with none (`wordless`), and
 * nothing the walk read before them is wrong (beforeWitness). The walk is then
 * incomplete, for a capture it had lost too; it is complete only where all of
 * it was read, both sides were heard, and closesAtStart holds.
 *
 * `stops` and `witness` are ownWalk's, `start` the start capture as heard. Its
 * place is compared, and not its words: the move back's must be Back's, by
 * their fixed forms. So a start whose words were lost is no fault, and one
 * that read another control vouches for nothing. `unheard` is withGroupEnd's.
 *
 * Heard only on bad-scroll-row in Chromium, from "end of group", in all four
 * of its walks in the 16:30 recording and the trial of 2026-12-25 (START_AGAIN_EXAMPLES;
 * docs/evidence/probes/v06/voiceover-web-2026-12-25-fail.md.txt and
 * voiceover-web-2026-12-25-trial.md.txt). Why is not known.
 * VoiceOver had scrolled the row on the way. Without VoiceOver, scrolling it
 * replaces no element and no text of the web build, in neither browser, and
 * DOM focus was on Back after it (docs/evidence/probes/v06/web_scroll_nodes.txt);
 * during a walk neither was watched.
 */
export function lostCursor({ stops, witness, start, positions, gaps, unheard = null }, expected, screen, options = {}) {
  const judged = beforeWitness({ stops, positions, gaps }, expected, screen, options);
  if (!witness || judged.verdict === 'wrong') return null;
  const { back, forward } = witness;
  const first = stops[0] || [...screen, EXAMPLE_HEADING][0];
  if (!atStart(back, start, positions) || forward.position !== positions[0] || !(wordless(forward.phrase) || forward.phrase === first)) return null;
  const lost = `the move back from the last went to the walk's start, at ${back.position}: VoiceOver's cursor was lost, and the end is not witnessed`;
  if (judged.verdict !== 'complete') return { ...judged, reason: `${judged.reason}${unheard ? `; then ${unheard}` : ''}; and ${lost}` };
  if (unheard) return { verdict: 'incomplete', reason: `every expected stop was read in its place, then ${unheard}; and ${lost}` };
  if (wordless(back.phrase) || wordless(forward.phrase) || !closesAtStart({ stops, positions }, options)) {
    return { verdict: 'incomplete', reason: `every stop was read in its place, and ${lost}` };
  }
  return { verdict: 'complete', reason: `the whole screen, every stop in its place; then "${END_OF_GROUP}"; ${AT_START}` };
}

/**
 * Whether a walk whose end witness went to its start is closed all the same: in
 * a browser and on an example marked for it (`startAgain`,
 * START_AGAIN_EXAMPLES), where "end of group" was the last stop, a stop of its
 * own at a place no other stop has. (That both sides were heard is
 * lostCursor's.)
 *
 * Why this is sound. The end witness is there to show two things. That
 * VoiceOver was live, so that the silence at the end was no frozen capture: it
 * was, for it said "end of group" at a new place, and then Back and the title,
 * each in its own. And that nothing follows: the move back to the last stop
 * never showed that by itself, and here the page does, whose whole snapshot is
 * the expected one before the walk and after it (EXPECTED_PAGES, with what it
 * does not show; judgeExample), with nothing after the row.
 *
 * The silent moves past "end of group" are no part of this: they were read at
 * its own place, the whole page's bounds, in the walk of 16:30 too, and what
 * the cursor did there is not known.
 */
export const closesAtStart = ({ stops, positions }, { startAgain = false } = {}) => startAgain
  && stops.at(-1) === END_OF_GROUP && positions.indexOf(positions.at(-1)) === positions.length - 1;

/** What the reason of such a walk says; and what it says where the page was not read again. */
export const AT_START = 'the move back went to the walk\'s start, and the end is shown by "end of group" and by the page\'s two snapshots';
const NOT_SHOWN = 'the move back went to the walk\'s start, and the page was not read again after the walk, so the end is not shown';

/** `walk` (collectWalk) with every phrase as its rows have it, so that it is judged, and told of, as they are. */
const written = (walk) => {
  const as = (phrase) => phrasesRead(phrasesText(phrase));
  const all = (list) => list.map((one) => ({ ...one, phrase: as(one.phrase) }));
  const { witness, cut } = walk;
  return {
    ...walk,
    stops: walk.stops.map(as),
    unresolved: all(walk.unresolved),
    start: walk.start && { ...walk.start, phrase: as(walk.start.phrase ?? '') },
    witness: witness && { back: all([witness.back])[0], forward: all([witness.forward])[0] },
    cut: cut && { ...cut, rest: all(cut.rest) },
  };
};

/**
 * Judges a collected walk: a failed witness is wrong for good, unless it is
 * a lost cursor (lostCursor); otherwise judgeWalk on its stops, positions,
 * whether it reached its end, and its unresolved reads as gaps. A walk with a
 * side of its witness that heard no words (`assumed`), or in which a
 * notification was read, is at best incomplete. The last tab said again
 * (tabAgain) is taken off first, and an "end of group" (groupEnd) otherwise:
 * never both.
 */
export function judgeCollectedWalk(heard, expected, screen, options = {}) {
  const walk = written(heard);
  const { start, positions, unresolved, cut } = walk;
  if (cut) return judgeCut({ stops: walk.stops, start, positions, unresolved, ...cut }, expected, screen, options);
  const own = ownWalk(walk.stops, start, walk.witness);
  const { stops, unheard } = withGroupEnd(own.stops, walk.stops, expected, screen, options);
  const gaps = gapsOf(unresolved, stops);
  const told = [toldIn(walk), TOLD];
  if (walk.problem) {
    const lost = lostCursor({ stops, witness: own.witness, start, positions, gaps, unheard }, expected, screen, options);
    return lost ? atBest(lost, told) : { verdict: 'wrong', reason: walk.problem };
  }
  const { again, assumed: isAssumed, ...kept } = tabAgain({ stops, positions, gaps, witness: own.witness }, expected);
  const g = groupEnd({ ...kept, unheard }, expected, options);
  const problem = g.problem ?? (g.groupEnd ? null : lostStopProblem(g.stops, kept.witness, expected, screen));
  if (problem) return { verdict: 'wrong', reason: problem };
  const judged = atBest(judgeWalk(g.stops, walk.reachedEnd, expected, screen, g.positions, g.gaps), [unheard !== null, NO_GROUP_END], [isAssumed, NOTHING_HEARD], told);
  return g.groupEnd ? { ...judged, reason: `${judged.reason}; then ${unheard ?? `"${END_OF_GROUP}", recorded, not judged`}` } : withTabAgain(judged, again);
}

/** `judged`, a walk's of `slug`, with its page read again after it, as its row has it, or null where it was not read. */
const withPageEnd = (slug, shown, judged) => {
  if (shown === null) {
    // Whatever the verdict: the end was not shown by a snapshot there is not.
    const reason = judged.reason.replace(AT_START, NOT_SHOWN);
    if (judged.verdict !== 'complete') return { ...judged, reason };
    return { verdict: 'incomplete', reason: reason === judged.reason ? `${reason}, but the page was not read again after the walk` : reason };
  }
  return shown === pageText(EXPECTED_PAGES[slug]) ? judged : { verdict: 'wrong', reason: 'the page was not the example\'s any more after the walk (its page-end row)' };
};

/**
 * Judges a walk of voiceOverWalks' on example `slug` in `browser`: judgeCollectedWalk, and
 * the page's snapshot after the walk. Another page there is wrong, whatever
 * the walk read or stopped on; nothing is awaited between that read and this.
 */
export const judgeExample = (slug, walk, browser) => withPageEnd(slug, walk.pageEnd === null ? null : pageText(walk.pageEnd),
  judgeCollectedWalk(walk, EXPECTED_STOPS[slug], screenStops(slug), judgeOptions(slug, browser)));

/**
 * The reads of an unresolved-reads row's text: [] for "none", each
 * "after stop K: "phrase" at position" as `{ after, phrase, position }`
 * otherwise, or null when the text is neither.
 */
export function readsOf(text) {
  if (text === 'none') return [];
  const reads = text.split(' ; ').map((r) => /^after stop (\d+): "(.*)" at (.*)$/.exec(r));
  if (reads.some((g) => !g || !BOUNDS.test(g[3]))) return null;
  return reads.map((g) => ({ after: Number(g[1]), phrase: phrasesRead(g[2]), position: g[3] }));
}

/**
 * Judges a walk's captured stops with its gaps: `gaps` lists, for each
 * unresolved read, the number of stops captured before it ("after stop
 * K"), a place where the walk may have passed an element it never
 * captured. S16's rule, in order:
 *
 * 1. A wrong verdict always wins: the captured stops are judged even when
 *    there are gaps.
 * 2. Before the first gap the stops must be the expected list (the screen's
 *    own stops, the heading, the example's) exactly, each in its place; a
 *    stop read as an empty phrase holds the place of the stop expected
 *    there (judgeExampleWalk's empty-capture rule).
 * 3. Across a gap the next captured stop must be the next expected one (the
 *    lost read was an extra or a repeated element; which, it cannot tell)
 *    or the one after it (the lost read was the next expected one); with n
 *    gaps at one place, up to n expected stops may be passed over. Any
 *    other stop is wrong for good, and so is a stop past the expected end.
 * 4. A walk that did not reach its end (it ran out of moves) is wrong for
 *    good, with or without gaps; one that reached its end with an expected
 *    stop unread, beyond what its trailing gaps may have passed over, is
 *    wrong.
 * 5. A walk with no wrong stop and at least one gap, or one stop read as an
 *    empty phrase, is incomplete: walked again, at most three walks, and
 *    never passed. Only a walk with neither is complete.
 *
 * And before any of these: a stop with the words and the recorded position of
 * an earlier one is wrong. VoiceOver's cursor was at that element again, and
 * the table has two cells with the same words.
 *
 * A walk that was `cut`, three moves in a row on which nothing was heard, is
 * incomplete where rule 4 would make it wrong for its missing end.
 *
 * With no gaps this is judgeExampleWalk, help-message rule included, except
 * that a walk that did not reach its end is wrong (4). With gaps, a help
 * message left out by judgeExampleWalk's rule is left out first, and the
 * gaps are counted in the stops that remain.
 */
export function judgeWalk(walked, reachedEnd, expected, screen = [], positions = undefined, gaps = [], cut = false) {
  const twice = Array.isArray(positions) && positions.length === walked.length
    ? walked.findIndex((stop, i) => stop !== '' && !VO_HELP.test(stop) && walked.some((s, j) => j < i && s === stop && positions[j] === positions[i])) : -1;
  if (twice >= 0) {
    return { verdict: 'wrong', reason: `stop ${twice + 1}, "${walked[twice]}", was read again at the place it was read at before, ${positions[twice]}` };
  }
  if (gaps.length === 0) {
    const judged = judgeExampleWalk(walked, reachedEnd, expected, screen, positions);
    if (!reachedEnd && !cut && judged.verdict === 'incomplete') {
      return { verdict: 'wrong', reason: `the walk did not reach its end: ${judged.reason}` };
    }
    return judged;
  }
  const keep = walked.map((_, i) => !helpAfterStop(walked, positions, i));
  const stops = walked.filter((_, i) => keep[i]);
  const at = gaps.map((after) => keep.slice(0, after).filter(Boolean).length);
  const whole = [...screen, EXAMPLE_HEADING, ...expected];
  // Every place in `whole` the walk can be at, given what it captured.
  let places = new Set([0]);
  let empty = false;
  for (let i = 0; i < stops.length; i++) {
    const lost = at.filter((g) => g === i).length;
    if (lost > 0) {
      const wider = new Set();
      for (const c of places) for (let d = 0; d <= lost; d++) wider.add(c + d);
      places = wider;
    }
    const next = new Set();
    for (const c of places) {
      if (c >= whole.length) continue;
      if (stops[i] === '' || stops[i] === whole[c]) next.add(c + 1);
    }
    if (stops[i] === '') empty = true;
    if (next.size === 0) {
      const wanted = [...places].filter((c) => c < whole.length).map((c) => `"${whole[c]}"`);
      return {
        verdict: 'wrong',
        reason: wanted.length === 0
          ? `"${stops[i]}" was read after the last expected stop`
          : `stop ${i + 1} was "${stops[i]}" where ${wanted.join(' or ')} was expected${lost > 0 ? ', across a gap' : ''}`,
      };
    }
    places = next;
  }
  if (cut) return { verdict: 'incomplete', reason: 'nothing was heard on three moves in a row, every captured stop in an expected place' };
  if (!reachedEnd) return { verdict: 'wrong', reason: 'the walk did not reach its end' };
  const trailing = at.filter((g) => g === stops.length).length;
  if (![...places].some((c) => whole.length - c <= trailing)) {
    const c = Math.max(...places);
    return { verdict: 'wrong', reason: `the walk reached the end with "${whole[c]}" never read` };
  }
  return {
    verdict: 'incomplete',
    reason: `${gaps.length} unresolved read${gaps.length > 1 ? 's' : ''} (after stop${gaps.length > 1 ? 's' : ''} ${gaps.join(', ')})${empty ? ' and an empty stop' : ''}, every captured stop in an expected place: an element may be missing, so the walk is walked again`,
  };
}

/** The transcript row's text for a walk's unresolved reads: "none", or each read. */
export function unresolvedText(unresolved) {
  if (unresolved.length === 0) return 'none';
  return unresolved.map((u) => `after stop ${u.after}: "${phrasesText(u.phrase)}" at ${u.position}`).join(' ; ');
}

/** The transcript row's text for a walk's end witness, or for a walk that was `cut` and has none. */
export function witnessText(witness, cut = null) {
  if (!witness) {
    return `ended: ${cut?.why}${(cut?.rest ?? []).map(({ move, phrase, position }) => ` ; heard on ${move}: "${phrasesText(phrase)}"${position ? ` at ${position}` : ''}`).join('')}`;
  }
  const side = (w) => `"${phrasesText(w.phrase)}" at ${w.position}`;
  return `back ${side(witness.back)} / forward ${side(witness.forward)}`;
}

/** The transcript row's text for a walk's start capture. */
export function startText(start) {
  return `"${phrasesText(start.phrase)}" at ${start.position}`;
}

/** The transcript row's text for the cursor's position at each stop of a walk. */
export function positionsText(positions) {
  return positions.join(' / ') || NO_STOPS;
}

/**
 * The positions of a positions row's text, one per stop, [] for a walk with
 * no stops; null when one of them is not cursor bounds (BOUNDS).
 */
export function positionsOf(text) {
  if (text === NO_STOPS) return [];
  const positions = text.split(' / ');
  return positions.every((p) => BOUNDS.test(p)) ? positions : null;
}

/** A walk's page row, or, as `which`, its `page-end` row: the snapshot, or null where it was not read. */
export function pageRow(slug, n, snapshot, which = 'page') {
  return `| \`${slug}-walk-${n}-${which}\` | ${pageText(snapshot)} |`;
}

/** A walk's start row: the capture before its first move. */
export function startRow(slug, n, start) {
  return `| \`${slug}-walk-${n}-start\` | ${startText(start)} |`;
}

/** A walk's positions row: the cursor's position at each of its stops. */
export function positionsRow(slug, n, positions) {
  return `| \`${slug}-walk-${n}-positions\` | ${positionsText(positions)} |`;
}

/** A walk's end witness row, as the VoiceOver spec logs it and the tool writes it. */
export function endRow(slug, n, witness, cut = null) {
  return `| \`${slug}-walk-${n}-end\` | ${witnessText(witness, cut)} |`;
}

/** A walk's unresolved-reads row, as the VoiceOver spec logs it and the tool writes it. */
export function unresolvedRow(slug, n, unresolved) {
  return `| \`${slug}-walk-${n}-unresolved\` | ${unresolvedText(unresolved)} |`;
}

// --- The commands and what is heard after each ------------------------------

/** Every text a stop of V06's can be, and Back's with the window's title. A tab said again is none: its words are looked for only after that tab (mayBeAgain). */
const TEXTS = new Set([...BACK, EXAMPLE_HEADING, END_OF_GROUP, ...Object.keys(EXPECTED_STOPS)
  .flatMap((slug) => [...screenStops(slug), ...EXPECTED_STOPS[slug]])]);

/**
 * The words in a phrase of VoiceOver's, without its help, wherever that
 * stands, and without the full stop that joins the two, after one of TEXTS or
 * after `again`, the words of the last tab said again (mayBeAgain), or null.
 */
const wordsOf = (phrase, again = null) => withoutJoin(phrase, wordsIn(phrase), again === null ? TEXTS : new Set([...TEXTS, again]));

/** The controls of the example titled `title`, each by its name and role, as VoiceOver reads them: Back, its buttons and its tabs. */
const controlsOf = (title) => ['Back button', ...Object.keys(EXPECTED_STOPS).filter((slug) => EXAMPLE_SCREENS[slug][0] === title)
  .flatMap((slug) => EXPECTED_STOPS[slug]).filter((stop) => /\b(?:button|tab)\b/.test(stop))];

/**
 * V06's walks and presses, every command sent once VoiceOver has finished
 * with the one before (speech_end.js). `end` is its speechEnd: every read
 * here is `end.readPhrase`, every command goes through `end.command`.
 * Everything awaited is passed in, so that tool/test_voiceover_web_v06.py
 * runs this on a stand-in clock and a made-up VoiceOver: `title`, the
 * example's (EXAMPLE_SCREENS); `wait()`, the pause
 * between two reads; `front()`, which brings the browser to the front;
 * `click()`, a real click on the inert "Example" heading; `focusBack()`, DOM
 * focus on Back; `next()` and `previous()`, VoiceOver's moves, returning
 * once the key is sent; `position()`, where its cursor is. `now` and `alarm`
 * are the clock (v06_vo_session.js), `onStop` is told what stopped a walk
 * or a press, and `onCall` each call.
 *
 * `walk(max, open, again)` is one walk: `open()`, which gives it its page and may resolve to
 * its snapshot (openedPage; the walk's `page`), and `again()` its snapshot after
 * the walk's last move (`pageEnd`; either null where it was not read), the start
 * vo_helpers.js's walks make, then collectWalk from the capture on Back. A
 * call that fails or does not end, in any of these, cuts the walk there.
 * `press(calls)` is runPresses, given the page's and VoiceOver's calls that
 * it needs; `calls.reload` opens the page anew before each try's start (openedPage).
 */
export function voiceOverWalks({ title, end, wait, front, click, focusBack, next, previous, position, now = Date.now, alarm, onStop, onCall }) {
  const controls = controlsOf(title);
  const bound = bounds({ alarm, onStop, onCall });
  const read = bound('reading VoiceOver\'s last phrase', () => end.readPhrase());
  const hearOut = bound('waiting for VoiceOver to finish', (hear) => end.finished(hear), WAIT_MS);
  const pause = bound('the wait between two reads', wait);
  const place = bound('reading where VoiceOver\'s cursor is', position);
  let standing = ''; // VoiceOver's last phrase when the last command was sent
  let reads = []; // every read since
  let finished = true; // whether that command has been waited for
  const step = async () => {
    await pause();
    reads.push((await read()).replace(/\s+/g, ' ').trim());
  };
  // Waits for VoiceOver to finish, which it may never do while new words come.
  // The end is that of the whole wait, all that it awaits itself included; a
  // wait that was given up reads no more.
  const heardOf = async (hear) => {
    let over = false;
    try {
      await hearOut(async () => {
        if (over) throw new Stopped('the wait is over');
        await hear();
      });
    } finally {
      over = true;
    }
    finished = true;
  };
  const finish = async () => {
    if (!finished) await heardOf(step);
  };
  const command = (send) => async () => {
    await finish();
    standing = reads.at(-1) ?? standing;
    reads = [];
    finished = false;
    await end.command(send)();
  };
  // A command, and all that VoiceOver says of it.
  const heardOut = (what, send) => async () => {
    await command(bound(what, send))();
    await finish();
  };
  const start = async () => {
    await bound('bringing the browser to the front', front)();
    await heardOut('the click on the heading', click)();
    await heardOut('the focus on Back', focusBack)();
  };
  /**
   * What was heard after the last command, once VoiceOver has finished with
   * it: every phrase, in order, a line each, without VoiceOver's help; and
   * `hint`, the last help that came alone, or null, a notification's only where
   * there was no other. A phrase is heard when it
   * differs from the read before it: what still stood from before the command
   * was not said after it. `still` is the help that stood then, or null: for
   * a command after which nothing new is heard (STILL). `again` is as wordsOf
   * has it: joined to a notification, those words are withheld with it.
   *
   * `told` is whether any phrase heard told of a notification, by its words or
   * by the help, whatever words stood before it: no such help is dropped, for
   * the fixed words are put in for it, after the page's own words (withTold).
   *
   * Help that joins the words that stand is no new phrase. For `again` that is
   * so only where those words, alone, were the phrase just heard after this
   * command, and now have help after them. With any other help, or where they
   * stood from before the command, they may have been said once more, in one
   * phrase with it, or not. Which, cannot be told, so they are taken as heard.
   * Where they only stand, with nothing new, they are not.
   */
  const heardYet = (again = null) => {
    const heard = [];
    let hint = null;
    let told = false;
    [standing, ...reads].forEach((phrase, i, all) => {
      if (i === 0 || phrase === '' || phrase === all[i - 1]) return;
      const words = wordsOf(phrase, again);
      const note = isNotification(phrase);
      told ||= note;
      const joined = words === again ? heard.at(-1) === again && all[i - 1] === again && phrase.startsWith(again) : words === wordsOf(all[i - 1], again);
      if (words === '') hint = note ? hint ?? phrase : phrase;
      // Where only the help tells of a notification, words that are not the page's own are withheld with it.
      else if (words === phrase || !joined) heard.push(...parted(note && !isNotification(words) && !TEXTS.has(words) ? phrase : words, TEXTS, controls));
    });
    return { phrase: heard.join('\n'), told, hint, still: standing !== '' && wordsOf(standing) === '' ? standing : null };
  };
  const capture = async (again) => ({ ...heardYet(again), position: await place() });
  // As one text, for the start and for a walk that stops: collectWalk does the same for each move.
  const heardWhole = ({ phrase, told } = heardYet()) => withTold(phrase, told);
  return {
    async walk(max, open = async () => {}, again = async () => null) {
      // The page after the walk, however that ended.
      const after = async () => {
        try {
          return await again();
        } catch (error) {
          if (!(error instanceof Stopped)) throw error;
          return null;
        }
      };
      let begun;
      let page = null;
      try {
        standing = reads.at(-1) ?? standing;
        reads = [];
        page = (await open()) ?? null;
        // An attempt before this one may have stopped in the middle of a wait.
        finished = true;
        await start();
        begun = await capture();
      } catch (error) {
        if (!(error instanceof Stopped)) throw error;
        return {
          stops: [], positions: [], reachedEnd: false, witness: null, problem: null, unresolved: [],
          page, pageEnd: page === null ? null : await after(), start: { phrase: heardWhole(), position: NOT_READ }, cut: { why: error.message, rest: [] },
        };
      }
      const walked = await collectWalk({
        next: heardOut('VoiceOver\'s move on', next), previous: heardOut('VoiceOver\'s move back', previous), capture,
        start: { phrase: heardWhole(begun), position: begun.position, title }, max, heardYet: () => heardWhole(),
      });
      return { ...walked, page, pageEnd: await after() };
    },
    // The rows listen for themselves (listen, v06_vo_presses.js), each
    // capture until VoiceOver has finished, so that no row hears the one before.
    press: ({ reload, focusButton, act, look, wait: rest, ...calls }) => runPresses({
      ...calls,
      now,
      open: async () => {
        await reload();
        finished = true;
        await start();
      },
      focusButton: (button) => command(bound('the focus on the button', () => focusButton(button)))(),
      previous: command(bound('VoiceOver\'s move back', previous)),
      act: command(bound('VoiceOver\'s activation', act)),
      look: bound('reading the page', look),
      wait: bound('the wait between two reads', rest),
      read,
      hearOut: heardOf,
    }),
  };
}

/**
 * What VoiceOver says at each command of one walk of `slug`, for longestWait:
 * the click and the focus on Back, each with the window's title (as the
 * recording of 2026-12-25 read Back in WebKit), the screen's stops, the table's
 * help, which is waited for as words are, "end of
 * group", three moves on which nothing new is said, each after the longest of
 * them (two find the end, three end a walk that is cut), and the witness's two.
 */
export const waitedTexts = (slug) => {
  const stops = [...screenStops(slug), EXAMPLE_HEADING, ...EXPECTED_STOPS[slug].flatMap((s) => (s === TABLE[0] ? [s, TABLE_HELP] : [s])), END_OF_GROUP];
  const window = `Playwright Playwright: ${EXAMPLE_SCREENS[slug][0]} - Flutter A11Y Techniques window`;
  return [`${window} ${EXAMPLE_HEADING}`, `${window} Back button has keyboard focus`, ...stops,
    ...Array(SILENT_MOVES).fill(stops.reduce((a, b) => (b.length > a.length ? b : a))), ...stops.slice(-2)];
};

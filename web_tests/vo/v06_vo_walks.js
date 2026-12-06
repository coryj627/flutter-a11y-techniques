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

import { VO_HELP } from './vo_logic.js';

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
// at the table's bounds, the walk's last stop.
const TABLE = [
  'table 4 columns, 3 rows',
  'Item column 1 of 4', 'Qty column 2 of 4', 'Price column 3 of 4', 'Total column 4 of 4',
  'row 2 of 3 Item Apples column 1 of 4', 'Qty 3 column 2 of 4', 'Price 0.50 column 3 of 4', 'Total 1.50 column 4 of 4',
  'row 3 of 3 Item Pears column 1 of 4', 'Qty 2 column 2 of 4', 'Price 0.75 column 3 of 4', 'Total 1.50 column 4 of 4',
  'end of table',
];
// The bar's destinations are tabs in a tab list (role tab, aria-selected):
// VoiceOver read the selected one as "selected tab" and each with its
// place, ", 1 of 3". The rail's are buttons named with their place, "Tab 1
// of 3"; the selected one has aria-current (the engine writes a selected
// state on any role but row and tab as aria-current: FL-201's mechanism),
// read "current item". Both as the first recording read them, in both
// browsers.
const BAR = ['Home selected tab, 1 of 3', 'Search tab, 2 of 3', 'Profile tab, 3 of 3'];
const RAIL = ['Home Tab 1 of 3 current item button', 'Search Tab 2 of 3 button', 'Profile Tab 3 of 3 button'];

/**
 * The table's end, as the first recording read it in both browsers: the
 * walk's last two stops (`stops`), its last cell and "end of table"; and
 * the one move back from "end of table" that the end witness accepts
 * besides the cell's own reading (`back`): VoiceOver, coming back into the
 * table from its end, read the last cell with its row's place and without
 * its header, "row 3 of 3 1.50 column 4 of 4", at exactly that cell's
 * recorded position. witnessBackHolds checks the position first, then this
 * wording exactly; any other cell's reading, this wording at any other
 * position, or after any other last two stops, fails.
 */
export const TABLE_END = {
  stops: ['Total 1.50 column 4 of 4', 'end of table'],
  back: 'row 3 of 3 1.50 column 4 of 4',
};

// slug -> everything VoiceOver speaks (web_tests/vo/v06_reflow_adaptive_layout_vo.spec.js,
// which judges each walk against it) after the "Example" heading, to the
// end of the screen, in order, one entry for each element its cursor stops
// on. Predicted before any recording, from the page's elements and
// Chromium's accessibility tree (the web tree spec): each text its words, a
// tab its name, state and role, a button its name and role; the table, the
// tabs and the rail's selected button as the first recording (2026-12-04)
// read them, in both browsers (above). Each bad example is expected to
// read as its good counterpart: a layout is not spoken.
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

/** The options judgeCollectedWalk takes for example `slug`. */
export const judgeOptions = (slug) => ({ endOfGroup: GROUP_END_EXAMPLES.has(slug) });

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
 * group" at its own. Anything else after the last expected stop stays a
 * stop and is judged wrong: another phrase, "end of group" twice, "end of
 * group" mid-walk or with the last expected stop missing, on an example
 * not marked, help text in its place.
 */
export function groupEnd({ stops, positions, gaps = [], witness }, expected, { endOfGroup = false } = {}) {
  const last = stops.length - 1;
  const lastExpected = expected[expected.length - 1];
  if (!endOfGroup || last < 1 || stops[last] !== END_OF_GROUP || stops[last - 1] !== lastExpected) {
    return { stops, positions, gaps, groupEnd: false, problem: null };
  }
  if (gaps.some((after) => after > last)) {
    return { stops, positions, gaps, groupEnd: false, problem: `a lost read after "${END_OF_GROUP}"` };
  }
  if (!Array.isArray(positions) || positions.length !== stops.length || !witness
    || witness.back.phrase !== stops[last - 1] || witness.back.position !== positions[last - 1]
    || witness.forward.phrase !== END_OF_GROUP || witness.forward.position !== positions[last]) {
    return {
      stops, positions, gaps, groupEnd: false,
      problem: `the end witness after "${END_OF_GROUP}" did not read "${stops[last - 1]}" back at ${positions?.[last - 1]} and "${END_OF_GROUP}" forward at ${positions?.[last]}`,
    };
  }
  return { stops: stops.slice(0, last), positions: positions.slice(0, last), gaps, groupEnd: true, problem: null };
}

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
const UNRESOLVED_ROW = /^\| `([a-z-]+)-walk-(\d+)-unresolved` \| (.*) \|$/;
const START_ROW = /^\| `([a-z-]+)-walk-(\d+)-start` \| "(.*)" at (.*) \|$/;
const POSITIONS_ROW = /^\| `([a-z-]+)-walk-(\d+)-positions` \| (.*) \|$/;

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
 * - every table row must be one of the five kinds, in a known browser's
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
 *   after.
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
 */
export function judgeTranscript(text) {
  const problems = [...resultProblems(text)];
  const walks = new Map(); // "browser row" -> Map(n -> { stops, was })
  const ends = new Map(); // "browser row n" -> the end witness
  const unresolvedRows = new Map(); // "browser row n" -> "none" or the reads
  const starts = new Map(); // "browser row n" -> the start capture
  const positionRows = new Map(); // "browser row n" -> the positions' text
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
    const startRow = START_ROW.exec(line);
    if (startRow) {
      const [, slug, n, phrase, position] = startRow;
      const key = `${browser} ${slug} ${n}`;
      if (!known(slug)) {
        problems.push(`a start row for an unknown browser or example: ${line}`);
      } else if (!BOUNDS.test(position)) {
        problems.push(`${browser} ${slug}: walk ${n}'s start row has a position that is not cursor bounds: ${line}`);
      } else if (starts.has(key)) {
        problems.push(`${browser} ${slug}: the start of walk ${n} appears twice`);
      } else {
        starts.set(key, { phrase, position });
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
        ends.set(`${key} ${n}`, { back, backAt, forward, forwardAt });
      }
      continue;
    }
    const m = ROW.exec(line);
    if (!m) {
      problems.push(`a malformed row: ${line}`);
      continue;
    }
    const [, slug, n, shown, was] = m;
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
    walks.get(key).set(Number(n), { stops, was });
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
        const { stops, was } = tries.get(n);
        const last = n === numbers.length;
        const reads = unresolvedRows.get(`${key} ${n}`);
        unresolvedRows.delete(`${key} ${n}`);
        if (reads === undefined) problems.push(`${key}: walk ${n} has no unresolved-reads row`);
        const start = starts.get(`${key} ${n}`);
        starts.delete(`${key} ${n}`);
        if (!start) problems.push(`${key}: walk ${n} has no start row`);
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
        // phrase of the stop it came after (or of the start, after none).
        for (const r of read ?? []) {
          const before = r.after === 0 ? start?.phrase : stops[r.after - 1];
          if (r.phrase !== '' && r.phrase !== before) {
            problems.push(`${key}: walk ${n}'s unresolved read after stop ${r.after} read "${r.phrase}", where only "" or "${before}" is a gap: those words are a stop`);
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
        const gaps = (read ?? []).map((r) => r.after);
        // The walk reached its end only if its end row is there and is a
        // witness: the move back read the stop before the last, not empty,
        // at a position other than the last stop's, and the move forward
        // read the last stop at its recorded position (S17's check, from
        // the positions row; with no usable positions row, S16's: the two
        // readings at different positions).
        const end = ends.get(`${key} ${n}`);
        ends.delete(`${key} ${n}`);
        const before = stops[stops.length - 2];
        const lastStop = stops[stops.length - 1];
        const lastAt = positions ? positions[positions.length - 1] : undefined;
        // The move back is judged by witnessBackHolds, from the positions
        // row; with no usable positions row, by S16's rule only (the stop
        // before the last, at a position other than the move forward's),
        // so a help message there then fails.
        // With no positions, the words alone, and never where they do not
        // name one element (sharedWords, the table's end).
        const backHolds = Boolean(end) && (positions === undefined
          ? end.back !== '' && end.back === before && end.backAt !== end.forwardAt
            && !sharedWords(stops) && !(before === TABLE_END.stops[0] && lastStop === TABLE_END.stops[1])
          : witnessBackHolds({ phrase: end.back, position: end.backAt }, stops, positions));
        const witnessed = Boolean(end) && stops.length >= 2 && backHolds && end.forward === lastStop
          && (positions === undefined || end.forwardAt === lastAt);
        if (end && !witnessed) {
          problems.push(`${key}: walk ${n}'s end witness read back "${end.back}" at ${end.backAt} and forward "${end.forward}" at ${end.forwardAt}, where "${before}" and then "${lastStop}" at another position were expected`);
        }
        if (last && !end) problems.push(`${key}: the last walk, ${n}, has no end witness`);
        // Every walk judged again with judgeWalk, its gaps included: a wrong
        // verdict always wins, so a wrong earlier walk fails the transcript.
        // "end of group" after the last expected stop, on an example marked
        // for it: taken off by the walk's own rule (groupEnd), from the
        // positions row and the end row.
        const g = groupEnd({
          stops, positions, gaps,
          witness: end && { back: { phrase: end.back, position: end.backAt }, forward: { phrase: end.forward, position: end.forwardAt } },
        }, expected, judgeOptions(slug));
        if (g.problem) problems.push(`${key}: walk ${n}: ${g.problem}`);
        const judged = g.problem ? 'wrong' : judgeWalk(g.stops, witnessed, expected, screen, g.positions, g.gaps).verdict;
        if (last && (was !== 'complete' || judged !== 'complete')) {
          problems.push(`${key}: the last walk, ${n}, was recorded ${was} and judges ${judged}`);
        }
        if (!last && (was !== 'incomplete' || judged !== 'incomplete')) {
          problems.push(`${key}: walk ${n}, before the last, was recorded ${was} and judges ${judged}`);
        }
      }
    }
  }
  for (const key of ends.keys()) problems.push(`${key}: an end witness for a walk that does not exist`);
  for (const key of unresolvedRows.keys()) problems.push(`${key}: an unresolved-reads row for a walk that does not exist`);
  for (const key of starts.keys()) problems.push(`${key}: a start row for a walk that does not exist`);
  for (const key of positionRows.keys()) problems.push(`${key}: a positions row for a walk that does not exist`);
  return problems;
}

/**
 * A walk's stops as its row writes them: " / " between two stops, an empty
 * phrase "(empty)", no stops "(nothing)", and in a stop every backslash
 * and "/" written with a backslash before it, so that " / " only ever
 * separates two stops. Not in S16's: S10's bad-merged reads "Rating: 3.4 /
 * 5 Reviews: 856 68 68% progress indicator", which S16's row would split
 * into two stops.
 */
export function stopsText(stops) {
  return stops.map((s) => (s === '' ? EMPTY_STOP : s.replace(/[\\/]/g, '\\$&'))).join(' / ') || NO_STOPS;
}

/**
 * The stops of a walk row's text (stopsText), each as it was read. Only
 * the two escapes stopsText writes, a backslash before a backslash or a
 * "/", are undone; any other backslash is kept as it is.
 */
export function stopsOf(shown) {
  if (shown === NO_STOPS) return [];
  return shown.split(' / ').map((s) => (s === EMPTY_STOP ? '' : s.replace(/\\([\\/])/g, '$1')));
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
//   decision of 2026-11-28). A frozen capture reads the last stop at
//   its position for the move back, an empty one reads "": either fails,
//   for good ("wrong"). Both readings are logged as the walk's end row.
//
// What the witness cannot show: that the last stop is the screen's last
// element. If the capture froze exactly at the screen's last element, or
// VoiceOver stops moving early while elements follow, the walk ends there,
// and the judge fails it only if an element it needed is missing.

/**
 * Walks forward with `next()` (one move), reading `capture()` (resolves to
 * `{ phrase, position }`) after each, from `start`, the capture before the
 * first move (`{ phrase, position }`, where the walk begins, on Back); at
 * most `max` moves. At the apparent end, moves back with `previous()` and
 * forward again with `next()`, capturing after each (the witness). Resolves
 * to `{ stops, positions, reachedEnd, witness, problem, unresolved, start }`:
 * `witness` is `{ back, forward }`, each a capture, when it was read;
 * `problem` says why the walk failed for good, or is null; `unresolved`
 * lists the unresolved reads.
 */
export async function collectWalk({ next, previous, capture, start, max = 40 }) {
  const stops = [];
  const positions = [];
  const unresolved = [];
  let position = start.position;
  let unmoved = 0;
  let pending = null;
  const done = (reachedEnd, witness, problem) => ({ stops, positions, reachedEnd, witness, problem, unresolved, start });
  for (let i = 0; i < max; i++) {
    await next();
    const { phrase, position: now } = await capture();
    // Compared with the stop before it, or with the start capture before
    // the first stop: a changed, non-empty phrase is a stop even where the
    // cursor's bounds did not change, so an unresolved read is only ever an
    // empty phrase or the previous one, and hides no words.
    const previousPhrase = stops.length > 0 ? stops[stops.length - 1] : start.phrase;
    const spokeAnew = phrase !== '' && phrase !== previousPhrase;
    if (now === position && !spokeAnew) {
      unmoved++;
      if (unmoved < 2) {
        pending = { after: stops.length, phrase, position: now };
        continue;
      }
      if (stops.length < 2) return done(false, null, 'the end is not witnessed: fewer than two stops');
      await previous();
      const back = await capture();
      await next();
      const forward = await capture();
      const witness = { back, forward };
      const before = stops[stops.length - 2];
      const last = stops[stops.length - 1];
      const lastAt = positions[positions.length - 1];
      if (!witnessBackHolds(back, stops, positions)) {
        return done(false, witness,
          `the end is not witnessed: a move back read "${back.phrase}" at ${back.position}, where "${before}" (or VoiceOver's help about it, at ${positions[positions.length - 2]}) was expected away from ${lastAt}`);
      }
      if (forward.phrase !== last || forward.position !== lastAt) {
        return done(false, witness,
          `the end is not witnessed: a move forward again read "${forward.phrase}" at ${forward.position}, where "${last}" was expected at ${lastAt}`);
      }
      return done(true, witness, null);
    }
    if (unmoved === 1 && pending) unresolved.push(pending);
    unmoved = 0;
    pending = null;
    position = now;
    stops.push(phrase);
    positions.push(now);
  }
  return done(false, null, null);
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
 * - at the table's end (TABLE_END), and only there, VoiceOver's reading of
 *   the last cell coming back into the table, "row 3 of 3 1.50 column 4 of
 *   4", at exactly that cell's recorded position: the first recording's,
 *   in both browsers.
 *
 * Where the words do not name one element (the table's end, whose last
 * cell reads as the row above's last cell, or any stop before the last
 * with the words of another stop: sharedWords), the position comes first:
 * every form, the stop's own words included, holds only at exactly that
 * stop's recorded position.
 *
 * Help of another role, help at any other position, an empty or a frozen
 * reading fail. Without positions, only the first form can hold.
 */
export function witnessBackHolds(back, stops, positions) {
  if (stops.length < 2 || back.phrase === '') return false;
  const before = stops[stops.length - 2];
  const placed = Array.isArray(positions) && positions.length === stops.length;
  const lastAt = Array.isArray(positions) ? positions[positions.length - 1] : undefined;
  if (back.position === lastAt) return false;
  // Where the words do not name one element, the position comes first:
  // at the table's end (TABLE_END), whose last cell reads as the row
  // above's last cell does, and wherever the stop before the last has the
  // words of another stop of the walk. The move back must then be at
  // exactly that stop's recorded position, so a move back to the other
  // element with the same words fails; with no positions it fails.
  const tableEnd = before === TABLE_END.stops[0] && stops[stops.length - 1] === TABLE_END.stops[1];
  if (tableEnd || sharedWords(stops)) {
    if (!placed || back.position !== positions[positions.length - 2]) return false;
    if (tableEnd) return back.phrase === before || back.phrase === TABLE_END.back;
    return back.phrase === before || helpAfterStop([before, back.phrase], [positions[positions.length - 2], back.position], 1);
  }
  if (back.phrase === before) return true;
  if (!placed) return false;
  return helpAfterStop([before, back.phrase], [positions[positions.length - 2], back.position], 1);
}

/**
 * Whether the stop before the last of `stops` has the words of another of
 * its stops: the end witness's move back cannot then tell the two apart
 * by its words (witnessBackHolds). V06's table has two such cells, each
 * "Total 1.50 column 4 of 4"; no other V06 screen has two stops with the
 * same words.
 */
export function sharedWords(stops) {
  const i = stops.length - 2;
  return i >= 0 && stops.some((s, j) => j !== i && s === stops[i]);
}

/**
 * Judges a collected walk: a failed witness is wrong for good; otherwise
 * judgeWalk on its stops, positions, whether it reached its end, and its
 * unresolved reads as gaps.
 */
export function judgeCollectedWalk(walk, expected, screen, options = {}) {
  if (walk.problem) return { verdict: 'wrong', reason: walk.problem };
  const g = groupEnd({ stops: walk.stops, positions: walk.positions, gaps: walk.unresolved.map((u) => u.after), witness: walk.witness },
    expected, options);
  if (g.problem) return { verdict: 'wrong', reason: g.problem };
  const judged = judgeWalk(g.stops, walk.reachedEnd, expected, screen, g.positions, g.gaps);
  return g.groupEnd ? { ...judged, reason: `${judged.reason}; then "${END_OF_GROUP}", recorded, not judged` } : judged;
}

/**
 * The reads of an unresolved-reads row's text: [] for "none", each
 * "after stop K: "phrase" at position" as `{ after, phrase, position }`
 * otherwise, or null when the text is neither.
 */
export function readsOf(text) {
  if (text === 'none') return [];
  const reads = text.split(' ; ').map((r) => /^after stop (\d+): "(.*)" at (.*)$/.exec(r));
  if (reads.some((g) => !g || !BOUNDS.test(g[3]))) return null;
  return reads.map((g) => ({ after: Number(g[1]), phrase: g[2], position: g[3] }));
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
 * With no gaps this is judgeExampleWalk, help-message rule included, except
 * that a walk that did not reach its end is wrong (4). With gaps, a help
 * message left out by judgeExampleWalk's rule is left out first, and the
 * gaps are counted in the stops that remain.
 */
export function judgeWalk(walked, reachedEnd, expected, screen = [], positions = undefined, gaps = []) {
  if (gaps.length === 0) {
    const judged = judgeExampleWalk(walked, reachedEnd, expected, screen, positions);
    if (!reachedEnd && judged.verdict === 'incomplete') {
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
  return unresolved.map((u) => `after stop ${u.after}: "${u.phrase}" at ${u.position}`).join(' ; ');
}

/** The transcript row's text for a walk's end witness. */
export function witnessText(witness) {
  if (!witness) return 'no witness';
  const side = (w) => `"${w.phrase}" at ${w.position}`;
  return `back ${side(witness.back)} / forward ${side(witness.forward)}`;
}

/** The transcript row's text for a walk's start capture. */
export function startText(start) {
  return `"${start.phrase}" at ${start.position}`;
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

/** A walk's start row: the capture before its first move. */
export function startRow(slug, n, start) {
  return `| \`${slug}-walk-${n}-start\` | ${startText(start)} |`;
}

/** A walk's positions row: the cursor's position at each of its stops. */
export function positionsRow(slug, n, positions) {
  return `| \`${slug}-walk-${n}-positions\` | ${positionsText(positions)} |`;
}

/** A walk's end witness row, as the VoiceOver spec logs it and the tool writes it. */
export function endRow(slug, n, witness) {
  return `| \`${slug}-walk-${n}-end\` | ${witnessText(witness)} |`;
}

/** A walk's unresolved-reads row, as the VoiceOver spec logs it and the tool writes it. */
export function unresolvedRow(slug, n, unresolved) {
  return `| \`${slug}-walk-${n}-unresolved\` | ${unresolvedText(unresolved)} |`;
}

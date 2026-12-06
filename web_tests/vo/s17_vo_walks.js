// How web_tests/vo/s17_text_direction_rtl_vo.spec.js judges and repeats
// its VoiceOver walks. Kept apart from the spec, with no VoiceOver and no
// browser, so that web_tests/s17_text_direction_rtl.spec.js can test it on
// made-up walks in CI. A copy of S08's s08_vo_walks.js (not imported: that
// file is another technique's), with S17's screens; the judge is the same,
// and spokenRole knows the roles S17's screens have: a heading and a
// button. No S17 screen has a list or a group.

import { VO_HELP } from './vo_logic.js';

/** The heading every example screen has, as VoiceOver reads it. */
export const EXAMPLE_HEADING = 'heading level 2 Example';

const GOOD = 'Good example for Text direction and RTL layout.';
const BAD = 'Bad example for Text direction and RTL layout.';

/**
 * What each S17 example screen shows above its "Example" heading, as
 * VoiceOver reads it: the screen's title as a level 1 heading, the line
 * that says whether it is a good or a bad example, and a bad example's
 * defect (ExampleScreen in lib/app/screens.dart, with the titles and
 * defects of lib/techniques/s17_text_direction_rtl/s17_text_direction_rtl.dart).
 * No S17 example is a custom solution, so no screen has the custom solution
 * note. web_tests/s17_text_direction_rtl.spec.js checks that each screen
 * shows these texts, so that a change to them is caught.
 */
export const EXAMPLE_SCREENS = {
  'good-locale': ['Steps in an Arabic locale', `${GOOD} Material.`],
  'good-number': ['A number kept left to right', `${GOOD} Widgets layer.`],
  'bad-directionality-only': [
    'Right to left with Directionality alone', `${BAD} Material.`,
    'Defect: A screen reader reads the steps 3, 2, 1.',
  ],
  'bad-fixed-direction': [
    'Steps fixed left to right', `${BAD} Material.`,
    'Defect: Step 1 is drawn on the left and read last.',
  ],
  'bad-number-mixed': [
    'A number inside Arabic text', `${BAD} Widgets layer.`,
    'Defect: The number is drawn as 0100 555 1+.',
  ],
};

/** The three steps, 1 choose, 2 pay, 3 collect, and the two buttons. */
export const STEPS = ['١ اختر', '٢ ادفع', '٣ استلم'];
export const PREVIOUS = 'السابق';
export const NEXT = 'التالي';
export const HELP_TEXT = 'للمساعدة اتصل على';
export const PHONE = '+1 555 0100';
/** The note above every example with the Arabic override (FL-360, S16). */
export const ARABIC_NOTE = 'Once opened, the app is marked as Arabic until restarted.';
const COUNTS = ['Previous: 0', 'Next: 0'];

// slug -> everything VoiceOver speaks (web_tests/vo/s17_text_direction_rtl_vo.spec.js,
// which judges each walk against it; kept here so that the web tree spec
// can judge the committed transcript with it too) after the "Example"
// heading, to the end of the screen, in order, one entry for each element
// its cursor stops on.
//
// Written as predictions from the document's order (the web tree spec's
// ORDERS) before any recording, with the role words VoiceOver used in
// S11's and C18's recordings ("button" after the name, "heading level n"
// before it). The recording of 2026-11-27 (docs/evidence/S17/voiceover-web.md)
// read exactly these lists, every example on its first walk, in Chromium
// and WebKit, with the role words in English although the page is
// lang="ar" after the override (S16's FL-360), where VoiceOver on iOS said
// them in Arabic ("زر", "عنوان").
export const EXPECTED_STOPS = {
  // The note; right to left: step 1 first, then "Previous", then "Next".
  'good-locale': [ARABIC_NOTE, ...STEPS, `${PREVIOUS} button`, `${NEXT} button`, ...COUNTS],
  // The note; the sentence, then the number, two elements.
  'good-number': [ARABIC_NOTE, HELP_TEXT, PHONE],
  // Bad examples: the defect must be audible where the web shows it.
  // No override, no note. Read from the left: 3, 2, 1, and "Next" before
  // "Previous" (FL-370).
  'bad-directionality-only': [...[...STEPS].reverse(), `${NEXT} button`, `${PREVIOUS} button`, ...COUNTS],
  // The note; step 1 drawn on the left, read last.
  'bad-fixed-direction': [ARABIC_NOTE, ...[...STEPS].reverse(), `${PREVIOUS} button`, `${NEXT} button`, ...COUNTS],
  // The note; one element, the text in its logical order: the defect is in
  // how it is drawn, which a screen reader does not show (spec, section 3).
  'bad-number-mixed': [ARABIC_NOTE, `${HELP_TEXT} ${PHONE}`],
};

/** The stops VoiceOver reads above the "Example" heading of `slug`'s screen. */
export const screenStops = (slug) => {
  const [title, ...lines] = EXAMPLE_SCREENS[slug];
  return [`heading level 1 ${title}`, ...lines];
};

/**
 * The role a help message names: "list" for "You are currently on a list,
 * …". Both of VoiceOver's wordings, "You are currently on a …" and "You are
 * currently in a …", as the shared VO_HELP matches them (vo_logic.js, after
 * S08's ninth recording; s12_vo_walks.js on main reads both too).
 */
export function helpRole(phrase) {
  const m = /^You are currently (?:on|in) (?:an? )?(.+?)(?:,| inside of |\.)/.exec(phrase);
  return m ? m[1].trim() : null;
}

/**
 * The role VoiceOver spoke in a stop's reading, from where VoiceOver puts
 * it, or null for a stop that has none: "heading level 1" for "heading
 * level 1 Steps in an Arabic locale" (a heading's role comes first),
 * "button" for "التالي button" (a button's comes last). A plain text or a
 * count, such as "١ اختر" or "Next: 0", has no role, whatever words its
 * label holds. These are the only roles on S17's screens. S08's list and
 * group roles are left out: no S17 screen has a list or a list item. The
 * heading's level is kept, as S11's copy of this judge does, so that a
 * help message is matched to the role as VoiceOver spoke it.
 */
export function spokenRole(reading) {
  const heading = /^(heading level \d+) \S/.exec(reading);
  if (heading) return heading[1];
  if (/\S button$/.test(reading)) return 'button';
  return null;
}

/**
 * Whether stop `i` of a walk is a help message about the stop before it:
 * VO_HELP, the cursor at the same position as for stop `i - 1` (from
 * `positions`, the walk's record of where the cursor was at each stop), the
 * stop before it a reading, neither empty nor a help message, and the role
 * the help names the role spoken in that reading (spokenRole): "heading
 * level 1", or "heading", for a level 1 heading's reading, "button" for a
 * button's. The help's role is matched against the reading's role, never
 * against its label. False whenever any of that cannot be shown,
 * `positions` missing included.
 */
export function helpAfterStop(stops, positions, i) {
  if (!VO_HELP.test(stops[i]) || i === 0 || !Array.isArray(positions)) return false;
  if (positions.length !== stops.length || positions[i] !== positions[i - 1]) return false;
  const before = stops[i - 1];
  if (before === '' || VO_HELP.test(before)) return false;
  const named = helpRole(stops[i]);
  const spoken = spokenRole(before);
  if (named === null || spoken === null) return false;
  const role = named.toLowerCase();
  return role === spoken || (role === 'heading' && spoken.startsWith('heading level '));
}

/**
 * Judges one walk of an example screen: `stops` in order, whether the walk
 * reached the end of the screen (two moves in a row that changed nothing),
 * `expected`, everything VoiceOver must say after the "Example" heading to
 * the end of the screen, in order, and `screen`, the stops the screen has
 * before the heading (screenStops), and `positions`, the cursor's position
 * at each stop, when the walk recorded them. It is judgeWalk for a walk
 * with no unresolved reads. The walk must read the whole screen:
 * `screen`, then the heading, then `expected`, every stop in its place and
 * nothing else. Returns `{ verdict, reason }`, the verdict one of:
 *
 * - "wrong": a stop that READ something other than the one expected in its
 *   place (a stop read in other words, a stop skipped so that a later one
 *   comes early, a stop after the last expected one), a walk that reached
 *   the end of the screen with any expected stop not read, the title, the
 *   description, the heading, or a list item included, or a walk that did
 *   not reach the end (it ran out of moves; S17's rule since S12's fourth
 *   review). This fails the test whichever try it is in, and is looked for
 *   first: a walk with a wrong reading is wrong even if a capture in it
 *   also failed.
 * - "incomplete": a walk that reached the end whose capture failed, with
 *   nothing wrong read in it: a stop read as an empty phrase (the
 *   AppleScript read of VoiceOver's last phrase gave nothing for a move
 *   that changed the cursor's position). Only such a walk may be walked
 *   again (runWalks, at most three walks, each logged), and an empty phrase
 *   never passes: no expected stop is empty, so three such walks fail the
 *   test. An empty stop past the last expected one is not a failed capture
 *   but an element the screen does not have: it is wrong, as any stop
 *   there is.
 * - "complete": the walk reached the end and read exactly the whole screen,
 *   with no empty stop.
 *
 * A stop that is VoiceOver's help message ("You are currently on a list,
 * inside of web content. …", VO_HELP) is left out only when it is tied to
 * the stop before it (helpAfterStop): `positions`, the cursor's position at
 * each stop as the walk recorded it, shows the cursor had not moved, the
 * stop before it is a reading (neither empty nor help), and the role the
 * help names ("on a list") is the role spoken in that reading, from its
 * role part only (spokenRole: "end of list" and "list 3 items" are the
 * list's; "heading level 1 Bulleted list" is a heading's, whatever its
 * name says). It is then
 * VoiceOver's speech about the element just judged. Any other help message
 * is a stop like any other, and since no expected stop is a help message it
 * is wrong and fails for good: one at a new position (an element nothing
 * else was read for), one naming a role the reading before it does not
 * have, one with no stop before it, and every help message in a walk with
 * no positions. A help message given in place of an element's own speech
 * is at a new position, and fails. The fourth recording
 * (docs/evidence/probes/s08/voiceover-web-round4-fail.md.txt, WebKit,
 * good-numbered) read every expected stop and then the list's help message
 * after "end of list"; it recorded no positions, so its walk still judges
 * wrong.
 *
 * An empty stop holds the place of the stop expected there: the walks that
 * gave one (the second and third recordings, WebKit, the screen's level 1
 * heading; docs/evidence/probes/s08/voiceover-web-round2-fail.md.txt and
 * round 3) read every later stop in its place. This is the rule the
 * principal set on 2026-11-26: an empty reading is a failed capture, walked
 * again, and a reading of the wrong words fails for good. C04's and S06's
 * judges count an empty phrase as a wrong stop; C02's lets it stand for
 * WebKit's level 1 heading. S08's lets it stand for nothing.
 */
export function judgeExampleWalk(walked, reachedEnd, expected, screen = [], positions = undefined) {
  // One judge for every walk: a walk with no unresolved reads and no end
  // witness problem, judged by judgeWalk.
  return judgeWalk({ stops: walked, positions, reachedEnd, unresolved: [], problem: null }, expected, screen);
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
 * Chromium's sixth recording (2026-12-03,
 * docs/evidence/probes/s17/voiceover-web-round6-fail.md.txt) read it after
 * the last expected stop of good-locale and bad-directionality-only, at the
 * page's own bounds (the web area, not an element), as one more stop; none
 * of the five earlier recordings had it, nor did the other three Chromium
 * walks or any WebKit walk of the sixth. The principal's decision of
 * 2026-12-03: it is VoiceOver's own navigation announcement, and varied
 * between recordings, so it is recorded and not judged, on the examples
 * whose last element is inside a group on the web (GROUP_END_EXAMPLES).
 */
export const END_OF_GROUP = 'end of group';

/**
 * The examples whose last element is inside a `role="group"` element on the
 * web: all five. Every example screen's content is one group (the
 * screen's own column, PageScaffold in lib/app/screens.dart), and each
 * example's last element (the "Next: 0" count, or the number's text) is
 * inside it, as the web tree spec measures for each of them ("the last
 * element of each example marked for "end of group" is inside a group").
 * For these, and only these, judgeWalk accepts the expected list followed
 * by exactly one final "end of group".
 */
export const GROUP_END_EXAMPLES = new Set([
  'good-locale', 'good-number', 'bad-directionality-only', 'bad-fixed-direction', 'bad-number-mixed',
]);

/** The options judgeWalk takes for example `slug`. */
export const judgeOptions = (slug) => ({ endOfGroup: GROUP_END_EXAMPLES.has(slug) });

export const EMPTY_STOP = '(empty)';
export const NO_STOPS = '(nothing)';

/** The browsers every S17 recording walks in. */
export const BROWSERS = ['chromium', 'webkit'];

const ROW = /^\| `([a-z-]+)-walk-(\d+)` \| (.*) \((complete|wrong|incomplete): (.*)\) \|$/;
const END_ROW = /^\| `([a-z-]+)-walk-(\d+)-end` \| back "(.*)" at (.*) \/ forward "(.*)" at (.*) \|$/;
const UNRESOLVED_ROW = /^\| `([a-z-]+)-walk-(\d+)-unresolved` \| (.*) \|$/;
const POSITIONS_ROW = /^\| `([a-z-]+)-walk-(\d+)-positions` \| (.*) \|$/;
const START_ROW = /^\| `([a-z-]+)-walk-(\d+)-start` \| "(.*)" at (.+) \|$/;

/**
 * A cursor position as VoiceOver's AppleScript gives it, "left, top, right,
 * bottom" (cursorBounds in vo_helpers.js): four whole numbers. A position
 * in a transcript row that is not one is malformed (as in S16's judge).
 */
export const BOUNDS = /^-?\d+, -?\d+, -?\d+, -?\d+$/;
/** The result line tool/voiceover_web.py writes for a run that passed, every test once. */
const RESULT = /^Result: PASS \((\d+) passed \((\d+(?:\.\d+)?(?:ms|s|m|h))\)\)$/;
const UNRESOLVED_READ = /^after stop (\d+): "(.*)" at (.+)$/;

/**
 * Judges a committed web VoiceOver transcript (docs/evidence/S17/voiceover-web.md)
 * again, from its rows alone, with the same function the live walk was
 * judged with (judgeWalk). The VoiceOver spec logs every try whole, as it
 * was captured: `<slug>-walk-<n>` its stops (help messages included, an
 * empty phrase "(empty)"), `-positions` the cursor's position at each stop,
 * `-start` what was captured before the first move, `-unresolved` its
 * unresolved reads ("none" or each), and `-end` its end witness when one
 * was read; tool/voiceover_web.py writes them under a
 * heading per browser. Returns the problems found, empty when the
 * transcript is right:
 *
 * - every table row must be one of those rows in a known browser's
 *   section, for a known example; a malformed one, a duplicate, or one for
 *   a walk that is not there is a problem;
 * - every browser in BROWSERS and every example in EXPECTED_STOPS must have
 *   walks, numbered 1, 2, … with no gap and no repeat, at most three;
 * - every walk must have its `-start` row, its `-positions` row, one
 *   position per stop, and its `-unresolved` row; every unresolved read
 *   must be at the position before it (the start's, or the stop's before
 *   it), as an unchanged read is, and one with words other than the phrase
 *   before it fails, and is judged as a stop (judgeWalk); every position
 *   must be cursor bounds (BOUNDS); a walk with no `-end` row did not reach its end
 *   (it ran out of moves), and one whose end row is not a witness of the
 *   end (the move back on the stop before the last, or VoiceOver's help
 *   about it at exactly its recorded position (witnessBackHolds), at
 *   another position than the last stop's; the move forward on the last
 *   stop at its own) failed it;
 * - the transcript must have exactly one result line, a pass in the form
 *   tool/voiceover_web.py writes, `Result: PASS (<n> passed (<time>))`,
 *   with `n` the number of browser and example pairs; a failed run, a
 *   flaky, skipped, or failed test, no result line, two, or another count
 *   fails;
 * - a stop's "/" is escaped in its row (stopsText), and read back whole
 *   (stopsOf);
 * - one final "end of group" after the expected list is recorded and not
 *   judged, on the examples marked for it, with its end witness
 *   (END_OF_GROUP, judgeWalk);
 * - every walk is judged again by judgeWalk from those rows, help messages
 *   left out by the same rule as in the walk (helpAfterStop, from the
 *   recorded positions): the last must be recorded complete and judge
 *   complete; every earlier one must be recorded incomplete and judge
 *   incomplete, never wrong: a wrong earlier walk fails the transcript,
 *   whatever came after it.
 *
 * (Built from S12's judgeTranscript, web_tests/vo/s12_vo_walks.js as merged
 * in #219; the start and positions rows, end rows
 * on every walk that reached its end, and judgeWalk are S17's, after S12's
 * fourth review and S16's third.)
 */
export function judgeTranscript(text) {
  const problems = [];
  // Exactly one overall result line, a pass in the form tool/voiceover_web.py
  // writes from Playwright's summary, counting every browser and example
  // pair once (V12's check, v12_vo_walks.js on its branch, read): a failed
  // run (the walks complete, say, but the fixture's VoiceOver cleanup
  // failed), a flaky, skipped, or failed test, no result line, two, or a
  // count that does not match fails.
  const results = text.split('\n').filter((line) => line.startsWith('Result:'));
  const pairs = BROWSERS.length * Object.keys(EXPECTED_STOPS).length;
  if (results.length === 0) {
    problems.push('no result line');
  } else if (results.length > 1) {
    problems.push(`${results.length} result lines: ${results.join(' / ')}`);
  } else {
    const pass = RESULT.exec(results[0]);
    if (!pass) {
      problems.push(results[0].startsWith('Result: FAIL')
        ? `the run failed: ${results[0]}`
        : `a result line not in the form the tool writes for a pass: ${results[0]}`);
    } else if (Number(pass[1]) !== pairs) {
      problems.push(`the result counts ${pass[1]} passed, where there are ${pairs} browser and example pairs: ${results[0]}`);
    }
  }
  const walks = new Map(); // "browser slug" -> Map(n -> { stops, was })
  const extras = { end: new Map(), unresolved: new Map(), positions: new Map(), start: new Map() }; // "browser slug n" -> row
  let browser = null;
  const known = (slug) => BROWSERS.includes(browser) && slug in EXPECTED_STOPS;
  const keep = (kind, slug, n, value, line) => {
    const key = `${browser} ${slug} ${n}`;
    if (!known(slug)) problems.push(`a ${kind} row for an unknown browser or example: ${line}`);
    else if (extras[kind].has(key)) problems.push(`${browser} ${slug}: the ${kind} row of walk ${n} appears twice`);
    else extras[kind].set(key, value);
  };
  for (const line of text.split('\n')) {
    const section = /^## (\S+)$/.exec(line);
    if (section) {
      browser = section[1];
      if (!BROWSERS.includes(browser)) problems.push(`a section for an unknown browser, "${browser}"`);
      continue;
    }
    if (!line.startsWith('| ') || line.startsWith('| Example |') || line.startsWith('| --- |')) continue;
    let m = UNRESOLVED_ROW.exec(line);
    if (m) {
      keep('unresolved', m[1], m[2], m[3], line);
      continue;
    }
    m = START_ROW.exec(line);
    if (m) {
      keep('start', m[1], m[2], { phrase: m[3], position: m[4] }, line);
      continue;
    }
    m = POSITIONS_ROW.exec(line);
    if (m) {
      keep('positions', m[1], m[2], m[3] === NO_STOPS ? [] : m[3].split(' / '), line);
      continue;
    }
    m = END_ROW.exec(line);
    if (m) {
      keep('end', m[1], m[2], { back: { phrase: m[3], position: m[4] }, forward: { phrase: m[5], position: m[6] } }, line);
      continue;
    }
    m = ROW.exec(line);
    if (!m) {
      problems.push(`a malformed row: ${line}`);
      continue;
    }
    const [, slug, n, shown, was] = m;
    if (!BROWSERS.includes(browser)) {
      problems.push(`a row outside a browser's section: ${line}`);
      continue;
    }
    if (!(slug in EXPECTED_STOPS)) {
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
    for (const slug of Object.keys(EXPECTED_STOPS)) {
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
        const take = (kind) => {
          const v = extras[kind].get(`${key} ${n}`);
          extras[kind].delete(`${key} ${n}`);
          return v;
        };
        const reads = take('unresolved');
        const positions = take('positions');
        const end = take('end');
        const start = take('start');
        if (start === undefined) {
          problems.push(`${key}: walk ${n} has no start row`);
          continue;
        }
        if (reads === undefined) {
          problems.push(`${key}: walk ${n} has no unresolved-reads row`);
          continue;
        }
        const unresolved = parseUnresolved(reads);
        if (unresolved === null) {
          problems.push(`${key}: walk ${n}'s unresolved-reads row is malformed: ${reads}`);
          continue;
        }
        if (positions === undefined || positions.length !== stops.length) {
          problems.push(`${key}: walk ${n} has no positions row, or one that does not have a position for each of its ${stops.length} stops`);
          continue;
        }
        const recorded = [start.position, ...positions, ...unresolved.map((u) => u.position),
          ...(end ? [end.back.position, end.forward.position] : [])];
        const notBounds = recorded.find((p) => !BOUNDS.test(p));
        if (notBounds !== undefined) {
          problems.push(`${key}: walk ${n} has a position that is not cursor bounds: "${notBounds}"`);
          continue;
        }
        // An unresolved read hides no words: collectWalk records one only
        // when its phrase is empty or the phrase before it (the start's, or
        // the stop's before it). One with other words is a stop the
        // transcript does not show as one, and fails, as in S16's judge;
        // judgeWalk then judges those words as a stop too.
        for (const u of unresolved) {
          const before = u.after === 0 ? start.phrase : stops[u.after - 1];
          if (u.after <= stops.length && u.phrase !== '' && u.phrase !== before) {
            problems.push(`${key}: walk ${n}'s unresolved read after stop ${u.after} read "${u.phrase}", where only "" or "${before}" is a gap: those words hide a stop`);
          }
        }
        // An unresolved read is an unchanged read: at the position the
        // cursor had before it (the start's, or the stop's before it), after
        // a stop the walk has.
        const misplaced = unresolved.find((u) => u.after > stops.length
          || u.position !== (u.after === 0 ? start.position : positions[u.after - 1]));
        if (misplaced) {
          problems.push(`${key}: walk ${n} has an unresolved read that is not an unchanged one: after stop ${misplaced.after} at ${misplaced.position}`);
          continue;
        }
        let problem = null;
        if (end && !witnessHolds(end, stops, positions)) {
          problem = `the end is not witnessed: back "${end.back.phrase}" at ${end.back.position}, forward "${end.forward.phrase}" at ${end.forward.position}`;
        }
        const judged = judgeWalk({ start, stops, positions, reachedEnd: Boolean(end), unresolved, problem, witness: end },
          EXPECTED_STOPS[slug], screenStops(slug), judgeOptions(slug)).verdict;
        if (last && (was !== 'complete' || judged !== 'complete')) {
          problems.push(`${key}: the last walk, ${n}, was recorded ${was} and judges ${judged}`);
        }
        if (!last && (was !== 'incomplete' || judged !== 'incomplete')) {
          problems.push(`${key}: walk ${n}, before the last, was recorded ${was} and judges ${judged}`);
        }
      }
    }
  }
  for (const kind of Object.keys(extras)) {
    for (const key of extras[kind].keys()) problems.push(`${key}: a ${kind} row for a walk that does not exist`);
  }
  return problems;
}

/** A walk's unresolved reads from its row: [] for "none", null if malformed. */
export function parseUnresolved(text) {
  if (text === 'none') return [];
  const out = [];
  for (const part of text.split(' ; ')) {
    const m = UNRESOLVED_READ.exec(part);
    if (!m) return null;
    out.push({ after: Number(m[1]), phrase: m[2], position: m[3] });
  }
  return out;
}

/**
 * Whether an end witness holds for a walk's stops and positions, as
 * collectWalk checks it: the move back holds (witnessBackHolds), and the
 * move forward read the last stop at its position.
 */
export function witnessHolds(witness, stops, positions) {
  if (stops.length < 2) return false;
  const { back, forward } = witness;
  const lastAt = positions[positions.length - 1];
  return witnessBackHolds(back, stops, positions)
    && forward.phrase === stops[stops.length - 1] && forward.position === lastAt;
}

/**
 * Whether the end witness's move back holds, for a walk's `stops` and
 * `positions` (main's s12_vo_walks.js, the principal's decision of
 * 2026-11-28, read, not imported). It must read something other than an
 * empty phrase, at a position other than the last stop's, and either:
 *
 * - the stop before the last, by its phrase; or
 * - VoiceOver's help message about that stop (VO_HELP, either wording),
 *   whose role (helpRole) is the role spoken in that stop's reading, at
 *   exactly the position recorded for that stop during the walk
 *   (helpAfterStop on the stop and the move back). Such a witness shows
 *   liveness and position, not the element's words.
 *
 * Help of another role, help at any other position, an empty or a frozen
 * reading fail. Without positions, only the first form can hold.
 */
export function witnessBackHolds(back, stops, positions) {
  if (stops.length < 2 || back.phrase === '') return false;
  const before = stops[stops.length - 2];
  const lastAt = Array.isArray(positions) ? positions[positions.length - 1] : undefined;
  if (back.position === lastAt) return false;
  if (back.phrase === before) return true;
  if (!Array.isArray(positions) || positions.length !== stops.length) return false;
  return helpAfterStop([before, back.phrase], [positions[positions.length - 2], back.position], 1);
}

/**
 * A walk's stops as its row writes them: " / " between two stops, an empty
 * phrase "(empty)", no stops "(nothing)", and in a stop every backslash and
 * "/" written with a backslash before it, so that " / " only ever separates
 * two stops (main's s12_vo_walks.js, after S10's "Rating: 3.4 / 5"). No
 * stop S17 expects has a "/"; a reading that had one would be kept whole.
 */
export function stopsText(stops) {
  return stops.map((x) => (x === '' ? EMPTY_STOP : x.replace(/[\\/]/g, '\\$&'))).join(' / ') || NO_STOPS;
}

/** The stops of a walk row's text (stopsText), each as it was read. */
export function stopsOf(shown) {
  if (shown === NO_STOPS) return [];
  return shown.split(' / ').map((x) => (x === EMPTY_STOP ? '' : x.replace(/\\(.)/g, '$1')));
}

/** One transcript row, as the VoiceOver spec logs a walk and the tool writes it. */
export function transcriptRow(slug, n, stops, verdict, reason) {
  return `| \`${slug}-walk-${n}\` | ${stopsText(stops)} (${verdict}: ${reason}) |`;
}

/** A walk's start row: what was captured before the first move. */
export function startRow(slug, n, start) {
  return `| \`${slug}-walk-${n}-start\` | "${start.phrase}" at ${start.position} |`;
}

/** A walk's positions row: the cursor's position at each stop. */
export function positionsRow(slug, n, positions) {
  return `| \`${slug}-walk-${n}-positions\` | ${positions.join(' / ') || NO_STOPS} |`;
}

// --- The walk and its end witness -----------------------------------------
//
// Built from S12's collectWalk (web_tests/vo/s12_vo_walks.js, merged in
// #219, docs/specs/S12-hiding-content.md), with the start captured before
// the first move (S16's fourth review), which S12's merged copy does not
// have yet.
// collectWalk moves VoiceOver's cursor forward through a screen and keeps
// every stop with the cursor's position. Its capture and move functions are
// passed in, so that the web tree spec can drive it with made-up screens and
// captures, and other techniques can copy it with this comment.
//
// A move is a stop when the cursor moved or a new, non-empty phrase was
// spoken; two moves in a row that do neither look like the end of the
// screen (the shared walk's rule, stopsToEnd in vo_logic.js). But a capture
// that froze looks the same: the phrase and the position stop changing
// while the cursor goes on to elements nobody reads. So the end is accepted
// only with a witness, read after those two moves:
//
// 1. one move back, whose fresh capture must be the stop before the last,
//    by its recorded phrase, at a position other than the last stop's;
// 2. one move forward, whose capture must be the last stop again, by its
//    phrase and its position.
//
// A frozen capture reads the last stop at the last position for the move
// back; an empty one reads "". Either fails the witness, and a failed
// witness fails the walk for good ("wrong"), not as an incomplete walk to
// try again: the empty-capture rule (an empty phrase in an expected place
// is a failed capture, walked again) is for the walk's own stops, which
// have a moved cursor to show they are new; at the witness an empty phrase
// cannot be told from a frozen capture, so it is not trusted. Both witness
// readings are logged with the walk.
//
// A single unchanged read mid-walk, a move that neither moved the cursor
// nor spoke a new phrase, followed by a move that does, is unresolved: the
// move may have reached an element whose capture was lost (stale speech
// and the old bounds, or an empty phrase), and the next capture skips
// past it. A real transient capture failure looks like that: the read came
// before VoiceOver had updated its last phrase and cursor, and the next
// move reads fresh. So it is treated as the empty-capture rule treats an
// empty phrase: a failed capture, not a wrong reading. It is a gap in the
// walk after the stops captured before it, and the judge (judgeWalk) lets
// the stop after it be the next expected one or the one after that; any
// other reading, before the gap or after it, is wrong for good, so a lost
// read never hides a wrong one. A walk with a gap and nothing wrong is
// "incomplete" and is walked again, at most three walks; an incomplete walk
// never passes, so three such walks fail. Each walk logs its unresolved
// reads ("none", or each with the stop it came after, its phrase, and its
// position). Two unchanged reads in a row are still the end, with its
// witness. A walk that runs out of moves before an end is wrong for good.
//
// What the witness cannot show: that the last stop is the screen's last
// element. If the capture froze exactly at the screen's real last element,
// or if VoiceOver itself stops moving early (two moves that change
// nothing) while elements follow, the move back and forward read true
// stops and the walk ends there; the elements after it are then missing
// from the walk, and the judge, which needs every expected stop, fails it
// only if one of them was expected. An element that VoiceOver never moves
// to is not seen at all.

/**
 * Walks forward with `next()` (one move), reading `capture()` (resolves to
 * `{ phrase, position }`) after each; at most `max` moves. It captures
 * the start too, before the first move (where the cursor is and what it
 * said there), so that the first move is judged as every other is: a
 * non-empty phrase other than the one before it is a stop, even at the
 * same bounds (S16's fourth review: with no phrase before the first move,
 * a wrong title read at the start's stale bounds went to the unresolved
 * reads, whatever its words). At the apparent end, moves back with
 * `previous()` and forward again with `next()`, capturing after each (the
 * witness, above). Resolves to `{ start, stops, positions, reachedEnd,
 * witness, problem, unresolved }`: `start` is the capture before the first
 * move; `witness` is `{ back, forward }`, each a capture, when it was read;
 * `problem` says why the walk failed for good, or is null.
 */
export async function collectWalk({ next, previous, capture, max = 40 }) {
  const stops = [];
  const positions = [];
  const unresolved = [];
  const start = await capture();
  let position = start.position;
  // The phrase before each move: the start's, then the last stop's.
  let said = start.phrase;
  let unmoved = 0;
  let pending = null;
  // Every return carries the start and the unresolved reads, so the log shows them.
  const done = (reachedEnd, witness, problem) => ({ start, stops, positions, reachedEnd, witness, problem, unresolved });
  for (let i = 0; i < max; i++) {
    await next();
    const { phrase, position: now } = await capture();
    const spokeAnew = phrase !== '' && phrase !== said;
    if (now === position && !spokeAnew) {
      unmoved++;
      if (unmoved < 2) {
        // An unchanged read: the start of the end, or a read that lost a
        // move. Which, only the next move shows.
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
    // The walk moved on after one unchanged read: that read is unresolved.
    // The move may have reached an element that was never captured.
    if (unmoved === 1 && pending) unresolved.push(pending);
    unmoved = 0;
    pending = null;
    position = now;
    said = phrase;
    stops.push(phrase);
    positions.push(now);
  }
  return done(false, null, null);
}

/**
 * Judges one walk, live or from its transcript rows, with gaps where its
 * unresolved reads were (S17's rule, after S12's fourth review and S16's
 * third; it replaces "any unresolved read makes the walk incomplete",
 * which let a wrong reading before a lost read be walked again and a clean
 * second walk pass):
 *
 * 1. A failed end witness (`problem`) is wrong for good. A walk that did
 *    not reach its end (it ran out of moves) is wrong for good too.
 * 2. Help messages are left out by helpAfterStop, from the positions.
 *    An unresolved read whose phrase is not empty and not the phrase
 *    before it (the start's, `walk.start`, for a read before the first
 *    stop) is not a gap but a stop, judged in its place: an unresolved read
 *    never hides words (S16's fourth review).
 * 3. Each other unresolved read is a gap after the stops captured before it
 *    (its "after stop K", counted among the stops kept). The stops are
 *    compared in order with the whole screen (`screen`, the heading, then
 *    `expected`): before the first gap they must be the expected prefix
 *    exactly. Across a gap after the stop that matched whole[i], the next
 *    stop must be whole[i + 1] (the lost read was an extra or repeated
 *    element, which cannot be told) or whole[i + 2] (the lost read was
 *    whole[i + 1]); either makes the walk incomplete. Anything else is a
 *    wrong reading. A stop past the end of the screen is wrong, empty or
 *    not; an empty phrase in an expected place is a failed capture
 *    (incomplete), as in S08's judge. A walk that reached the end with
 *    expected stops not read is wrong, unless the only one missing is the
 *    last and a gap is at the end, where it may have been lost
 *    (incomplete).
 * 4. A wrong reading always wins: it is looked for first, whatever gaps or
 *    empty stops the walk also has. Only a walk with no wrong reading and
 *    at least one gap or empty stop is incomplete, and is walked again (at
 *    most three walks); an incomplete walk never passes. Otherwise it is
 *    complete.
 */
export function judgeWalk(walk, expected, screen, { endOfGroup = false } = {}) {
  if (walk.problem) return { verdict: 'wrong', reason: walk.problem };
  if (!walk.reachedEnd) return { verdict: 'wrong', reason: 'the walk ran out of moves without an end' };
  const whole = [...screen, EXAMPLE_HEADING, ...expected];
  // An unresolved read never hides words: one whose phrase is not empty and
  // not the phrase before it (the start's, or the stop's before it) is a
  // stop, judged in its place; only the others are gaps (S16's fourth
  // review). collectWalk records no such read; a transcript may.
  const reads = [...(walk.unresolved ?? [])].sort((x, y) => x.after - y.after);
  const stops = [];
  const positions = Array.isArray(walk.positions) ? [] : undefined;
  const gapAfter = []; // per gap, how many stops (worded reads included) came before it
  let r = 0;
  const take = (phrase, position) => {
    stops.push(phrase);
    if (positions) positions.push(position);
  };
  for (let i = 0; i <= walk.stops.length; i++) {
    for (; r < reads.length && reads[r].after <= i; r++) {
      const u = reads[r];
      const before = stops.length > 0 ? stops[stops.length - 1] : walk.start?.phrase;
      if (u.phrase !== '' && u.phrase !== before) take(u.phrase, u.position);
      else gapAfter.push(stops.length);
    }
    if (i < walk.stops.length) take(walk.stops[i], positions ? walk.positions[i] : undefined);
  }
  for (; r < reads.length; r++) gapAfter.push(stops.length);
  // "end of group" (END_OF_GROUP), the principal's decision of 2026-12-03:
  // on an example marked for it (GROUP_END_EXAMPLES), the expected list may
  // be followed by exactly one final stop whose phrase is exactly "end of
  // group". It is recorded and not judged: it is taken off the end before
  // the walk is judged, but only when it comes straight after the last
  // expected stop, with no gap after it, and the end witness reads, back,
  // the last expected stop at exactly its recorded position and, forward,
  // "end of group" at its own. Anything else after the last expected stop
  // stays a stop and is wrong for good: another phrase, "end of group"
  // twice, "end of group" mid-walk, or on an example not marked.
  let groupEnd = false;
  const last = stops.length - 1;
  if (endOfGroup && last >= 1 && stops[last] === END_OF_GROUP && stops[last - 1] === whole[whole.length - 1]) {
    const w = walk.witness;
    if (gapAfter.some((after) => after > last)) {
      return { verdict: 'wrong', reason: `a lost read after "${END_OF_GROUP}"` };
    }
    if (!positions || !w || w.back.phrase !== stops[last - 1] || w.back.position !== positions[last - 1]
      || w.forward.phrase !== END_OF_GROUP || w.forward.position !== positions[last]) {
      return {
        verdict: 'wrong',
        reason: `the end witness after "${END_OF_GROUP}" did not read "${stops[last - 1]}" back at ${positions?.[last - 1]} and "${END_OF_GROUP}" forward at ${positions?.[last]}`,
      };
    }
    stops.pop();
    positions.pop();
    groupEnd = true;
  }
  const kept = [];
  stops.forEach((stop, i) => {
    if (!helpAfterStop(stops, positions, i)) kept.push({ stop, raw: i });
  });
  // gaps[k]: how many gaps came after the first k stops kept.
  const gaps = new Map();
  for (const after of gapAfter) {
    const k = kept.filter((x) => x.raw < after).length;
    gaps.set(k, (gaps.get(k) ?? 0) + 1);
  }
  let e = 0;
  // skip: how many expected stops the lost reads not yet passed may hold.
  // It is used up by the next stop that reads (an empty one holds a place
  // and leaves it for the stop after).
  let skip = 0;
  const unsure = [];
  for (let k = 0; k < kept.length; k++) {
    const lost = gaps.get(k) ?? 0;
    if (lost > 0) unsure.push(`a lost read after stop ${k}`);
    skip += lost;
    const { stop } = kept[k];
    if (e >= whole.length) {
      return { verdict: 'wrong', reason: `"${stop}" was read after the last expected stop` };
    }
    if (stop === '') {
      unsure.push(`stop ${k + 1} read as an empty phrase`);
      e += 1;
      continue;
    }
    let matched = false;
    for (let j = 0; j <= skip && e + j < whole.length; j++) {
      if (stop === whole[e + j]) {
        e += j + 1;
        matched = true;
        break;
      }
    }
    if (!matched) {
      return { verdict: 'wrong', reason: `stop ${k + 1} was "${stop}" where "${whole[e]}" was expected${skip ? ' (or the stop after it, across a lost read)' : ''}` };
    }
    skip = 0;
  }
  const tail = gaps.get(kept.length) ?? 0;
  if (tail > 0) unsure.push(`a lost read after the last stop`);
  skip += tail;
  const missing = whole.length - e;
  if (missing > 0 && missing > skip) {
    return { verdict: 'wrong', reason: `the walk reached the end after ${e} of the ${whole.length} expected stops; "${whole[e]}" was never read` };
  }
  const noted = groupEnd ? `; then "${END_OF_GROUP}", recorded, not judged` : '';
  if (unsure.length > 0) return { verdict: 'incomplete', reason: `the capture failed: ${unsure.join('; ')}; nothing read wrong${noted}` };
  return { verdict: 'complete', reason: `the whole screen, every stop in its place${noted}` };
}

/** Judges a collected walk (judgeWalk); `options` as judgeWalk's (judgeOptions). */
export function judgeCollectedWalk(walk, expected, screen, options = {}) {
  return judgeWalk(walk, expected, screen, options);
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

/** A walk's end witness row, as the VoiceOver spec logs it and the tool writes it. */
export function endRow(slug, n, witness) {
  return `| \`${slug}-walk-${n}-end\` | ${witnessText(witness)} |`;
}

/** A walk's unresolved-reads row, as the VoiceOver spec logs it and the tool writes it. */
export function unresolvedRow(slug, n, unresolved) {
  return `| \`${slug}-walk-${n}-unresolved\` | ${unresolvedText(unresolved)} |`;
}

/**
 * The stops of a collected walk as its transcript row shows them
 * (stopsText): every stop as it was captured, help messages included, an
 * empty phrase written EMPTY_STOP, a "/" escaped. Its positions go on the
 * `-positions` row, so that judgeTranscript applies the help rule as the
 * walk judge did.
 */
export function walkRowStops(walk) {
  return stopsText(walk.stops);
}

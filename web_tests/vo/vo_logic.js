// The parts of the VoiceOver helpers that need neither VoiceOver nor a
// browser, so that web_tests/vo_helpers.spec.js can test them without the
// guard in voiceover_run_guard.js. The VoiceOver specs import them through
// vo_helpers.js.
import { execFile } from 'node:child_process';

/**
 * Calls `step()` until the end of the screen. `step` moves VoiceOver forward
 * once and resolves to `{ phrase, position }`: what was spoken and where
 * VoiceOver's cursor then is. `start` is the cursor's position before the
 * first move. Returns `{ stops, reachedEnd }`: the phrase spoken at each
 * element the cursor stopped on, in order, and whether the end was reached
 * within `max` moves.
 *
 * Speech alone cannot show the end, or tell two elements that read the same
 * from one element read twice, so the cursor's position is used as well. A
 * move is a stop on a new element when the position changed, or when a
 * phrase was spoken that differs from the last stop's (two elements can sit
 * in the same place). A stop is kept even when no new phrase is reported
 * for it. A move that changes neither is not a stop, and two of those in a
 * row are the end of the screen.
 *
 * What this cannot tell apart: two elements in the same place that read the
 * same. The tree tests, which count elements, cover that case.
 */
export async function stopsToEnd(step, start, max = 40) {
  const stops = [];
  let position = start;
  let unmoved = 0;
  for (let i = 0; i < max; i++) {
    const { phrase, position: now } = await step();
    const spokeAnew = phrase !== '' && stops.length > 0 && phrase !== stops[stops.length - 1];
    if (now === position && !spokeAnew) {
      unmoved++;
      if (unmoved === 2) return { stops, reachedEnd: true };
      continue;
    }
    unmoved = 0;
    position = now;
    stops.push(phrase);
  }
  return { stops, reachedEnd: false };
}

/**
 * VoiceOver's announcement as its cursor leaves a group, "end of group".
 * The principal's decision of 2026-12-03 (S17's sixth web recording; S17's
 * and V01's walk modules): on an example whose last element is inside a
 * group on the web, one final "end of group" after the whole expected list
 * is recorded and not judged, with its own end witness. groupEndOf judges
 * that for the walks taken with stopsToEndWitnessed.
 */
export const END_OF_GROUP = 'end of group';

/**
 * stopsToEnd, keeping each stop's cursor position and, at the end, an end
 * witness: one move back and one move forward again. `step` and `start` are
 * stopsToEnd's; `back` moves VoiceOver back once and resolves to `{ phrase,
 * position }` as `step` does. Returns `{ stops, positions, reachedEnd,
 * witness }`: `stops` and `reachedEnd` exactly as stopsToEnd gives them for
 * the same moves, `positions[i]` the cursor's position when `stops[i]` was
 * read, and `witness` `{ back, forward }` when the end was reached, null
 * otherwise. Opt-in, for the walk judges that apply groupEndOf; stopsToEnd
 * itself is unchanged.
 */
export async function stopsToEndWitnessed(step, back, start, max = 40) {
  const stops = [];
  const positions = [];
  let position = start;
  let unmoved = 0;
  for (let i = 0; i < max; i++) {
    const { phrase, position: now } = await step();
    const spokeAnew = phrase !== '' && stops.length > 0 && phrase !== stops[stops.length - 1];
    if (now === position && !spokeAnew) {
      unmoved++;
      if (unmoved === 2) {
        const witness = { back: await back(), forward: await step() };
        return { stops, positions, reachedEnd: true, witness };
      }
      continue;
    }
    unmoved = 0;
    position = now;
    stops.push(phrase);
    positions.push(now);
  }
  return { stops, positions, reachedEnd: false, witness: null };
}

/**
 * The decision of 2026-12-03 for a walk taken with stopsToEndWitnessed
 * (`walk`), on an example whose expected list ends on `lastExpected`.
 * `endOfGroup` is whether the example's last element is inside a group on
 * the web, as its tree spec measures. Returns:
 *
 * - null when the rule does not apply: the example is not marked, or the
 *   walk does not end on "end of group" straight after `lastExpected`. The
 *   technique's own judge then judges the walk as it stands, so "end of
 *   group" there is a stop after the last expected one, wrong as before.
 * - `{ problem }` when it ends so but the end witness does not hold: the
 *   end was not reached, or the move back did not read `lastExpected`, not
 *   empty, at exactly its recorded position (and not at "end of group"'s),
 *   or the move forward did not read exactly "end of group" at its own.
 *   The walk is wrong for good.
 * - `{ stops, positions }`, the walk without its final "end of group", to
 *   be judged by the technique's own judge, otherwise.
 */
export function groupEndOf(walk, lastExpected, endOfGroup) {
  const { stops, positions, witness, reachedEnd } = walk;
  const n = stops.length;
  if (!endOfGroup || n < 2 || stops[n - 1] !== END_OF_GROUP || stops[n - 2] !== lastExpected) return null;
  if (!Array.isArray(positions) || positions.length !== n) {
    return { problem: `the walk ends on "${END_OF_GROUP}" with no position for each stop` };
  }
  const want = `"${lastExpected}" back at ${positions[n - 2]} and "${END_OF_GROUP}" forward at ${positions[n - 1]}`;
  if (!reachedEnd || !witness?.back || !witness?.forward) {
    return { problem: `the walk ends on "${END_OF_GROUP}" with no end witness, where ${want} were expected` };
  }
  const { back, forward } = witness;
  const holds = back.phrase === lastExpected && back.phrase !== '' && back.position === positions[n - 2]
    && back.position !== positions[n - 1]
    && forward.phrase === END_OF_GROUP && forward.position === positions[n - 1];
  if (!holds) {
    return {
      problem: `the end witness after "${END_OF_GROUP}" read back "${back.phrase}" at ${back.position} and forward "${forward.phrase}" at ${forward.position}, where ${want} were expected`,
    };
  }
  return { stops: stops.slice(0, -1), positions: positions.slice(0, -1) };
}

/** What a judge adds to a walk's reason when groupEndOf took its "end of group" off. */
export const GROUP_END_NOTE = `then "${END_OF_GROUP}", recorded, not judged`;

/**
 * Judges `walk` (stopsToEndWitnessed) with groupEndOf and the technique's
 * own `judge(stops, reachedEnd)`, which returns `{ verdict, reason }`: a
 * failed witness is wrong; a final "end of group" the rule takes off is
 * left out of what `judge` sees and noted in its reason; any other walk is
 * judged by `judge` as it stands.
 */
export function judgeWithGroupEnd(walk, lastExpected, endOfGroup, judge) {
  const taken = groupEndOf(walk, lastExpected, endOfGroup);
  if (taken === null) return judge(walk.stops, walk.reachedEnd);
  if (taken.problem) return { verdict: 'wrong', reason: taken.problem };
  const judged = judge(taken.stops, walk.reachedEnd);
  return { ...judged, reason: `${judged.reason}; ${GROUP_END_NOTE}` };
}

/** A walk's end witness as a record's text: "back "…" at … / forward "…" at …", or "no witness". */
export function witnessText(witness) {
  if (!witness) return 'no witness';
  const side = (w) => `"${w.phrase}" at ${w.position}`;
  return `back ${side(witness.back)} / forward ${side(witness.forward)}`;
}

/**
 * How VoiceOver's own help message for the element under its cursor starts:
 * "You are currently on a button, …", or "You are currently in a empty
 * group." The second wording was first captured in S08's ninth web
 * recording (2026-11-28, docs/evidence/probes/s08/voiceover-web-round9-fail.md.txt),
 * and the principal decided that it is the same kind of message.
 */
export const VO_HELP = /^You are currently (?:on|in) /;

/**
 * What to record for one move. On a text field with a description VoiceOver
 * follows the field's own speech at once with its help message ("You are
 * currently on a text field…"), which is then its last phrase. `logged` is
 * what Guidepup recorded for the same move, read straight after it, so the
 * two belong to one command. It is used only in place of a help message: a
 * failed read there is an empty phrase, which no expected list contains.
 */
export const phraseForMove = (direct, logged) => (VO_HELP.test(direct) ? logged : direct);

/**
 * Runs an AppleScript and returns its output. Rejects on any error or
 * timeout: a failed read must never look like "VoiceOver said nothing",
 * or a check for silence would pass when capture is broken.
 */
export const runAppleScript = (script) =>
  new Promise((resolve, reject) =>
    execFile('/usr/bin/osascript', ['-e', script], { timeout: 5000 }, (err, out, stderr) =>
      err
        ? reject(new Error(`AppleScript failed: ${(stderr || err.message).trim()}`))
        : resolve(out.replace(/\s+/g, ' ').trim())));

/**
 * Polls `read()` until what it returns has not changed for `quietMs`, or
 * until `limitMs` has passed. Resolves to `{ phrase, quiet }`: the last
 * value read, and whether the quiet interval was completed. `quiet` is
 * false when the limit came first. `read`, `sleep`, and `now` are passed in
 * so this can be tested without VoiceOver.
 */
export async function untilQuiet({ read, sleep, now = Date.now, quietMs, limitMs, pollMs = 250 }) {
  let phrase = await read();
  let since = now();
  const limit = now() + limitMs;
  while (now() - since < quietMs && now() < limit) {
    await sleep(pollMs);
    const latest = await read();
    if (latest !== phrase) {
      phrase = latest;
      since = now();
    }
  }
  return { phrase, quiet: now() - since >= quietMs };
}

/**
 * A transcript record with the attempt it came from: `<ID>VO <browser>
 * <key> [attempt <n>] | <spoken>`, n counted from 1 (Playwright's
 * `testInfo.retry` + 1). tool/voiceover_web.py keeps every attempt of a
 * record that carries this tag, and judges the run by all of them, so that
 * a complete capture judged wrong is not hidden by a passing retry; a
 * record without the tag is read as before, the last one per key kept.
 * The tag goes before the first " | ", the record's only separator the
 * tool relies on.
 */
export function withAttempt(line, retry) {
  const at = line.indexOf(' | ');
  if (at < 0 || !Number.isInteger(retry) || retry < 0) throw new Error(`not a record, or no retry number: ${line}`);
  return `${line.slice(0, at)} [attempt ${retry + 1}]${line.slice(at)}`;
}

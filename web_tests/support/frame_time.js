// A screenshot of a page with no text cursor drawn, however slowly the
// machine draws: the frames' time held and moved on until the cursor is off.
// Written for V01 (pull request 233); V02 kept an older copy, which waited
// for the cursor to blink off, and failed on CI as V01's had (run
// 51482198468), so both now use this one. Not a spec itself: Playwright runs
// only files named *.spec.js.

/** The real time shotWithCaretOff takes, at most, to find a screenshot with no text cursor drawn. */
export const CARET_BUDGET = 20_000;
/**
 * The steps of the frames' time, in ms, and how many: shotWithCaretOff
 * moves the time the app's frames are drawn at on by CARET_STEP and takes a
 * screenshot, up to CARET_STEPS times (3 s of the frames' time).
 *
 * Why: Cupertino's cursor fades (CupertinoTextField's cursorOpacityAnimates)
 * and is wholly off for only 0.65 s to 0.8875 s of each second of an
 * animation whose time is the frames' own, started again on a frame each
 * cycle (widgets/editable_text.dart). On CI's Linux runner, with software
 * drawing, a cursor stayed drawn for 20 s and 40 screenshots (run
 * 47520068298), and here, with every frame slowed to 260 or 300 ms, the
 * same: the frames drawn are the same few moments of each cycle, and the
 * wholly-off ones can be none of them, so no wait between screenshots finds
 * one (docs/evidence/probes/v01/web_caret.txt). A text measured with the
 * cursor drawn over it, or with the cursor's pixels left out, would be
 * measured in part; so the frames' time is moved instead. Flutter's web
 * engine takes a frame's time from the time the browser hands its
 * requestAnimationFrame callback (lib/_engine/engine/frame_service.dart),
 * and asks window.requestAnimationFrame for each frame; frameTime, installed
 * before the page loads, hands it the browser's time, or, while
 * shotWithCaretOff holds it, a held time moved on 150 ms a step, the app's
 * frames waiting between steps (so the page is idle for each screenshot, and draws one frame a
 * step). Each step's frame is drawn at a moment of the cycle 150 ms on,
 * less than the 237 ms the cursor is wholly off, so a frame with it off is
 * drawn and screenshotted within one cycle, however long the runner takes
 * to draw it. The frames are still the browser's, and the page's timers
 * run in real time: Material's cursor (on and off every 500 ms on a timer)
 * goes off as it always does, drawn at the next step. Playwright's
 * page.clock was tried first and dropped: its timer-driven frames made a
 * screenshot under software drawing take 26 s (the record).
 */
export const CARET_STEP = 150;
export const CARET_STEPS = 20;
/** The real time, in ms, a step waits for the app's frame at the new time. */
export const CARET_FRAME_WAIT = 2000;

/** The pages frameTime has run on. */
const timed = new WeakSet();

/**
 * From every load of the page on, window.requestAnimationFrame hands its
 * callbacks the browser's frame time plus an offset (0 until a time is
 * held), never less than the time last handed on. While a time is held
 * (window.__frameTime.held), a callback waits, from browser frame to browser
 * frame, until a step lets frames through (due), and is handed the held
 * time.
 */
export async function frameTime(page) {
  if (timed.has(page)) return;
  timed.add(page);
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    const f = { raf, offset: 0, held: null, due: false, real: null, given: null };
    window.__frameTime = f;
    window.requestAnimationFrame = (callback) => {
      const run = (t) => {
        f.real = t;
        if (f.held !== null && !f.due) return raf(run);
        const v = Math.max(f.held ?? t + f.offset, f.given ?? -Infinity);
        f.given = v;
        return callback(v);
      };
      return raf(run);
    };
  });
}

/**
 * Holds the frames' time at the time last handed on, moved on `step` ms,
 * lets the app's frames through until one has been handed that time (at
 * most `wait` ms), holds them again, and waits one more frame of the
 * browser's. True if the frame came.
 */
const stepFrames = (page, step, wait = CARET_FRAME_WAIT) => page.evaluate(async ({ step, wait }) => {
  const f = window.__frameTime;
  f.held = (f.held ?? f.given) + step;
  f.due = true;
  const end = performance.now() + wait;
  const next = () => new Promise((r) => f.raf(r));
  try {
    while (f.given !== f.held && performance.now() < end) await next();
  } finally {
    f.due = false;
  }
  const came = f.given === f.held;
  await next();
  return came;
}, { step, wait });

/** Lets the frames' time run again from the held time, at the browser's pace. */
const releaseFrames = (page) => page.evaluate(() => {
  const f = window.__frameTime;
  if (f.held === null) return;
  if (f.real !== null) f.offset = f.held - f.real;
  f.held = null;
  f.due = false;
});

/**
 * A screenshot with no text cursor drawn: `take` takes one, and `free` says
 * whether it has none. The first, if free of a cursor, is returned. If not,
 * the frames' time (frameTime) is held and moved on CARET_STEP ms at a time,
 * a screenshot after each step's frame, until one has no cursor drawn, for
 * at most CARET_STEPS steps or `budget` ms of real time; then the frames'
 * time runs on again from where it was held. A screenshot with the cursor
 * drawn is never returned: when the steps or the time run out it fails,
 * giving both. `label` begins the line logged for a wait that stepped.
 */
export async function shotWithCaretOff(page, { take, free, label, budget = CARET_BUDGET }) {
  const start = Date.now();
  let s = await take();
  if (free(s)) return s;
  if (!timed.has(page)) throw new Error('a text cursor is drawn, and the page\'s frame time cannot be moved (frameTime was not installed before the page loaded)');
  let late = 0;
  try {
    for (let i = 1; ; i++) {
      if (!(await stepFrames(page, CARET_STEP))) late++;
      s = await take();
      if (free(s)) {
        console.log(`${label} cursor: off after ${i} steps of ${CARET_STEP} ms of the frames' time, ${Date.now() - start} ms${late ? `, ${late} with no frame within ${CARET_FRAME_WAIT} ms` : ''}`);
        return s;
      }
      const spent = Date.now() - start;
      if (i >= CARET_STEPS || spent >= budget) {
        throw new Error(`a text cursor stayed drawn for ${spent} ms (${i + 1} screenshots, ${i} steps of ${CARET_STEP} ms of the frames' time${late ? `, ${late} with no frame within ${CARET_FRAME_WAIT} ms` : ''})`);
      }
    }
  } finally {
    await releaseFrames(page);
  }
}

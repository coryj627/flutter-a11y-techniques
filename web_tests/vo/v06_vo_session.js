// What ends a V06 web VoiceOver attempt that hangs. The recording of
// 2026-12-25, 13:20, stood still for 23 minutes: one read of VoiceOver's last
// phrase was given up after its 5 seconds, which failed the test, and closing
// the browser then never ended. Playwright gives a test's teardown as long as
// the test itself had, and V06's tests may take many minutes.
//
// So every call an attempt awaits has an end of its own (`bounds`): what
// fails, or does not return in time, stops the attempt in fixed words
// (`Stopped`), and the attempt after it gets a new browser and a new
// VoiceOver (`browserSession`). A browser that does not close is killed. And
// what happens is written down as it happens (`progressLog`), since
// tool/voiceover_web.py has the runner's own output only once it is over.
//
// No VoiceOver here: tool/test_voiceover_web_v06.py runs `bounds` on a
// stand-in clock, each call never returning, and
// web_tests/v06_reflow_adaptive_layout.spec.js runs `browserSession` on a
// headless Chromium that it stops.
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * How long a call to VoiceOver or to the page may take. An osascript is
 * killed after 5 seconds (vo_logic.js) or 6 (Guidepup), but the promise
 * waits for its process to be gone, which a kill does not promise.
 */
export const CALL_MS = 20_000;

/**
 * How long one wait for VoiceOver to finish may last (speech_end.js): it
 * ends some seconds after the last new words, so never while new ones come.
 * The longest wait with nothing amiss is some 20 seconds.
 */
export const WAIT_MS = 60_000;

/** How long the body's last call to VoiceOver may take to end, once the test is over: longer than an osascript may live. */
export const ASKS_MS = 10_000;

/** An attempt that cannot go on. Its message is in fixed words: never what VoiceOver said. */
export class Stopped extends Error {}

/** Why an attempt stopped, as its transcript row has it. */
export const STOPPED = /^[a-zA-Z' ]+ (?:failed|did not end in \d+ s)$/;

/** Calls `ring()` after `ms`, unless the function it returns is called first. */
const clockAlarm = (ms, ring) => {
  const timer = setTimeout(ring, ms);
  return () => clearTimeout(timer);
};

/**
 * Gives `bound(what, call, ms)`: `call`, with an end. It throws Stopped,
 * "<what> failed" or "<what> did not end in <n> s", and tells `onStop` that
 * and, for a failure, the error; `onCall` is told of each call as it is made.
 * What a call that was given up does later is let go. A Stopped from within
 * the call has been told already, and goes on as it is.
 */
export const bounds = ({ alarm = clockAlarm, onStop = () => {}, onCall = () => {} } = {}) => (what, call, ms = CALL_MS) => (...args) =>
  new Promise((resolve, reject) => {
    let over = false;
    onCall(what);
    const stop = (how, error) => {
      if (over) return;
      over = true;
      if (error instanceof Stopped) {
        reject(error);
        return;
      }
      const stopped = new Stopped(`${what} ${how}`);
      onStop(stopped.message, error);
      reject(stopped);
    };
    const quiet = alarm(ms, () => stop(`did not end in ${ms / 1000} s`));
    Promise.resolve().then(() => call(...args)).then(
      (value) => {
        quiet();
        if (over) return;
        over = true;
        resolve(value);
      },
      (error) => {
        quiet();
        stop('failed', error);
      });
  });

/**
 * `note`, a log's, with an end: it is waited for `ms` at most, and its
 * failure is let go. speech_end.js awaits its note.
 */
export const letGo = (note, { alarm = clockAlarm, ms = 2000 } = {}) => (line) => new Promise((resolve) => {
  const quiet = alarm(ms, resolve);
  Promise.resolve().then(() => note(line)).catch(() => {}).then(() => {
    quiet();
    resolve();
  });
});

/**
 * The kind of `error`, in fixed words, for the log: its text may quote what
 * VoiceOver said.
 */
export const kindOf = (error) => {
  const text = String(error?.message ?? '');
  if (/^AppleScript failed: Command failed/.test(text)) return 'osascript was ended, at its limit or by a signal';
  if (/^AppleScript failed/.test(text)) return 'osascript gave an error';
  if (/Timeout \d+ms exceeded/.test(text)) return 'a time limit of Playwright\'s';
  if (/has been closed/.test(text)) return 'the page or the browser was closed';
  if (/VoiceOver (?:is )?(?:not|already) running/i.test(text)) return 'VoiceOver not running, or running already';
  return error instanceof TypeError ? 'a TypeError' : 'an error of another kind';
};

/**
 * Calls that go on after they were given up, VoiceOver's starts and stops:
 * each made through `hold(what, call)` is known here until it settles.
 * `settle()` waits for all of them, `ms` at most, and gives the names of those
 * that still have not.
 */
export const heldCalls = ({ alarm = clockAlarm, ms = 30_000 } = {}) => {
  const going = new Set();
  return {
    hold: (what, call) => (...args) => {
      const made = Promise.resolve().then(() => call(...args));
      const one = { what };
      going.add(one);
      one.over = made.then(() => {}, () => {}).then(() => { going.delete(one); });
      return made;
    },
    async settle() {
      if (going.size > 0) {
        await new Promise((resolve) => {
          const quiet = alarm(ms, resolve);
          Promise.all([...going].map((one) => one.over)).then(() => {
            quiet();
            resolve();
          });
        });
      }
      return [...going].map((one) => one.what);
    },
  };
};

/**
 * A log that has each line on the disk before it returns, beside the run's
 * own log: build/evidence/<id>/voiceover-web-progress.log. Not evidence: a
 * line that cannot be written is let go.
 */
export const progressLog = (id) => (line) => {
  try {
    const folder = fileURLToPath(new URL(`../../build/evidence/${id}/`, import.meta.url));
    mkdirSync(folder, { recursive: true });
    appendFileSync(`${folder}voiceover-web-progress.log`, `${new Date().toISOString()} ${line}\n`);
  } catch {
    // The walk is worth more than its log.
  }
};

/** This process's children, by process id. */
const children = () => {
  try {
    return execFileSync('/usr/bin/pgrep', ['-P', String(process.pid)], { encoding: 'utf8', timeout: 5000 }).trim().split('\n').map(Number);
  } catch {
    return [];
  }
};

/**
 * The browser of a test's attempts, launched by the test itself, so that it
 * can end it: `browserType.launch()` inside Playwright's runner takes the
 * config's options, and `newContext()` the test's. `voiceOver` has `start()`
 * and `stop()`, both awaited with an end, and `settle()`, which waits for
 * those that were given up (heldCalls).
 *
 * - `page` is the page there is now.
 * - `ready(open, reload)` gives the attempt its page: `open(page)` on a new
 *   browser at first, and after an attempt that `stopped()`; else
 *   `reload(page)`, where given. VoiceOver is started by the first, and
 *   stopped and started by one after an attempt that stopped. None is
 *   started while an earlier start or stop is still going.
 * - `asked` is whether a start of VoiceOver was ever asked for.
 * - `launch()` starts the browser. One given up is killed, and one that
 *   comes all the same is closed, and is never the session's.
 * - `asks(what, call)` gives `call`, one of the body's to VoiceOver or to bring
 *   the browser to the front: refused once the test is over, and known here until it
 *   settles.
 * - `finish()`: the test is over. A body that ran into its limit, or whose run
 *   was told to stop, goes on; from here on it starts no browser, starts and
 *   stops no VoiceOver, opens no page, and asks VoiceOver nothing: a question to a
 *   VoiceOver that has quit may start it again. Resolves once the calls that
 *   were still going are over, or after `asksMs`.
 * - `close()` finishes, and closes the browser, or kills it after `closeMs`, and gives up
 *   one that is still starting. Never throws.
 */
export function browserSession({ browserType, voiceOver, bound, log = () => {}, closeMs = 10_000, launchMs = 90_000, asksMs = ASKS_MS }) {
  const calls = heldCalls({ ms: asksMs });
  let browser = null;
  let page = null;
  let broken = false;
  let asked = false;
  let processes = [];
  let over = false;
  let launching = null; // the launch that may still become the session's

  const kill = (pids) => {
    for (const pid of pids) {
      try {
        process.kill(-pid, 'SIGKILL');
      } catch {
        // Gone, or no group of its own.
      }
    }
  };

  const end = async (closing, pids) => {
    let timer;
    const closed = await Promise.race([
      closing.close().then(() => true, () => false),
      new Promise((resolve) => { timer = setTimeout(resolve, closeMs, false); }),
    ]);
    clearTimeout(timer);
    if (closed) return;
    log(`the browser did not close in ${closeMs / 1000} s: killed`);
    kill(pids);
  };

  const close = async () => {
    const closing = browser;
    browser = null;
    page = null;
    if (closing) await end(closing, processes);
  };

  // Playwright starts a browser as the leader of a process group, a child of this process.
  const since = (before) => children().filter((pid) => !before.has(pid));

  const start = async (mine) => {
    const started = await browserType.launch({ timeout: 60_000 });
    if (launching !== mine) {
      log('a browser came after it was given up: closed');
      await end(started, mine.processes);
      return;
    }
    browser = started;
    processes = since(mine.before);
    const made = await (await started.newContext()).newPage();
    if (launching === mine) page = made;
  };

  // Asked straight before each: what began before the end is known to `settle()`.
  const goOn = () => {
    if (over) throw new Stopped('the test is over');
  };

  const launch = async () => {
    goOn();
    const mine = { before: new Set(children()), processes: [] };
    launching = mine;
    try {
      await bound('starting the browser', () => start(mine), launchMs)();
    } catch (error) {
      launching = null;
      if (browser) await close();
      else {
        mine.processes = since(mine.before);
        kill(mine.processes);
      }
      throw error;
    }
  };

  /** Waits for VoiceOver's starts and stops that were given up. */
  const settled = async () => {
    const going = await voiceOver.settle();
    if (going.length > 0) throw new Error(`still going: ${going.join(', ')}`);
  };

  return {
    get page() { return page; },
    get asked() { return asked; },
    stopped() { broken = true; },
    asks(what, call) {
      const held = calls.hold(what, call);
      return async (...args) => {
        goOn();
        return held(...args);
      };
    },
    async finish() {
      over = true;
      const going = await calls.settle();
      if (going.length > 0) log(`still going: ${going.join(', ')}`);
    },
    close() {
      over = true;
      launching = null;
      return close();
    },
    launch,
    async ready(open, reload = null) {
      goOn();
      if (broken || !page) {
        log(asked ? 'a new browser and a new VoiceOver' : 'a new browser');
        await close();
        const settle = bound('waiting for VoiceOver\'s earlier start or stop', settled, 60_000);
        await settle();
        if (asked) {
          // One that is not running has nothing to stop.
          await bound('stopping VoiceOver', () => {
            goOn();
            return voiceOver.stop();
          }, 90_000)().catch(() => {});
          await settle();
        }
        await launch();
      }
      if (broken || !asked) {
        broken = true; // until it has started
        await bound('starting VoiceOver', () => {
          goOn();
          asked = true;
          return voiceOver.start();
        }, 150_000)();
        broken = false;
      } else if (page && reload) {
        await bound('loading the page again', () => reload(page), 60_000)();
        return;
      } else if (page && page.url() !== 'about:blank') {
        return;
      }
      await bound('opening the page', () => open(page), 60_000)();
    },
  };
}

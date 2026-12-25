// Listens to VoiceOver for the whole of a walk, whatever else the walk is
// awaiting. For any technique's web VoiceOver walk; no VoiceOver and no
// browser here, so that tool/test_vo_listener.py can run it under a stand-in
// clock that fails and slows every call.
//
// VoiceOver gives only its last phrase, so speech is heard by reading that
// again and again, and what is said and replaced between two reads is lost.
// Reading that starts and stops round each step of a walk leaves a gap at
// every edge: while a command returns, while the page is read, in the last
// wait, after a failure. So one poller starts before the first step and
// stops after the walk has ended, well or badly, and one more whole read.
//
//   await withListener({ readPhrase, wait }, async (ear) => {
//     await ear.row((phrase, late) => { ... }, () => voiceOver.next({ capture: false }), 2000);
//     await ear.quiet(2000, 10000);
//     await readThePage();     // anything else: it is still listening
//   });
//
// The rules:
// - A phrase is new when it differs from the read before it. An empty read
//   counts as a read, so the same words after one are new; it is no phrase.
//   The first read of all is only what the next is compared with.
// - A phrase belongs to the row whose action had begun when its READ began:
//   until the next row's action, that is, to the row before, and then it is
//   late. Before the first action it belongs to no row, and is not handed on.
// - One row at a time: a walk that calls the next row(), or ends, before the
//   last one has returned fails.
// - Every new phrase is handed on at once, before anything else is read:
//   judge it there, and hold what is already wrong. The handler must do its
//   work before it returns. It is not waited for, since a slow one would keep
//   the next read waiting; one that returns a promise fails the walk.
// - No failure within a row cuts it short, its action's neither: it is kept
//   as it happens, the row is listened to and closed as any other, and then
//   the first failure is thrown. (A command that failed may still have been
//   sent.) First is the first that the listener learned of; that of an action
//   which fails as it is called comes before the next wait's or read's. Only
//   a poller that has given up, below, ends a row early. Once anything has
//   failed no further row begins, and the walk fails.
//
// What is promised: a phrase that stands for one wait and two reads is never
// lost, from the first action until the walk has ended. (Two, since a read
// may look at VoiceOver as it begins, and the next one only as it ends. The
// wait counts from its call to its end.)
// What is not:
// - a phrase that stands for less, or only while a read fails;
// - anything said after `giveUpAfter` reads, or waits, have failed in a row;
// - words said again with nothing read between: they look like no speech.
//
// Give Guidepup's commands `{ capture: false }`. They then return once the
// key is sent; else each first reads VoiceOver for itself.

/**
 * Runs `walk(ear)` with VoiceOver listened to throughout, and returns what
 * it returns. `readPhrase()` gives VoiceOver's last phrase, `wait()` is the
 * pause between two reads, `now()` the time in ms. Throws the first failure:
 * the walk's own, an action's, or a read's, a wait's or a handler's, which
 * the poller survives unless `giveUpAfter` come in a row.
 */
export async function withListener({ readPhrase, wait, now = Date.now, giveUpAfter = 3 }, walk) {
  let last = null; // what the read before gave; null before the first
  let changedAt = now(); // when a read last differed from the one before it
  let row = null; // whose speech is heard: { onPhrase, late }
  let open = false; // whether a row has begun and not closed
  let failure = null;
  let gaveUp = false;
  let over = false;

  // Resolves to `then()`, called as soon as a read has ended that began
  // after this call and with `ready(when it began)` true; or once the poller
  // has given up. `then` runs between two reads, never beside one.
  let waiting = [];
  const afterRead = (ready, then) => new Promise((resolve) => {
    const done = () => resolve((async () => then())());
    if (gaveUp) done();
    else waiting.push({ ready, done, open: false });
  });
  const release = (some) => {
    const released = waiting.filter(some);
    waiting = waiting.filter((w) => !released.includes(w));
    for (const w of released) w.done();
    return released.length > 0;
  };
  // One whole turn of the event loop: what has already failed is then kept,
  // through however many promises. What is still running is not waited for.
  const turn = () => new Promise((resolve) => { setImmediate(resolve); });
  const throwFailure = () => {
    if (failure) throw failure.error;
  };
  /** Gives { value } or { error } of `call()`, and never fails. */
  const outcome = async (call) => {
    try {
      return { value: await call() };
    } catch (error) {
      return { error };
    }
  };
  /** Gives an outcome back, or null if it is a failure: that is kept, if it is the first. */
  const keep = (done) => {
    if (!('error' in done)) return done;
    failure ??= done;
    return null;
  };
  const survives = async (call) => keep(await outcome(call));
  const mustBeClosed = () => {
    if (open) failure ??= { error: new Error('a row had not closed: await each row() before the next, and before the walk ends') };
  };

  const read = async () => {
    const phrase = String((await readPhrase()) ?? '').replace(/\s+/g, ' ').trim();
    if (phrase === last) return;
    last = phrase;
    changedAt = now();
    const answer = phrase === '' ? null : row?.onPhrase(phrase, row.late);
    if (typeof answer?.then === 'function') {
      answer.then(null, () => {});
      throw new Error('onPhrase returned a promise: it must do its work before it returns');
    }
  };

  const poll = async () => {
    for (let reads = 0, waits = 0; ;) {
      const began = now();
      for (const w of waiting) w.open = w.ready(began);
      reads = (await survives(read)) ? 0 : reads + 1;
      const released = reads === 0 && release((w) => w.open);
      if (over) return;
      // Within the wait, so that the turn adds nothing to the time between two
      // reads; and a wait's failure is kept after both.
      const pause = outcome(wait);
      if (released) await turn();
      waits = keep(await pause) ? 0 : waits + 1;
      if (Math.max(reads, waits) >= giveUpAfter) {
        gaveUp = true;
        release(() => true);
        return;
      }
    }
  };

  const ear = {
    /**
     * One row: reads once more for the row before, runs `action()`, listens
     * for `ms` from when that has ended or failed, and closes with a read
     * that began after those. `onPhrase(phrase, late)` gets every new phrase
     * from the action until the next row's, `late` those after the closing
     * read; it must not be async. Returns what `action` returned. If anything failed
     * before the action, that is thrown and the action not run; if anything
     * did within the row, that is thrown once it has closed: judge a row as
     * whole only when this has returned.
     */
    row(onPhrase, action, ms) {
      mustBeClosed();
      open = true;
      const mine = { onPhrase, late: false };
      const closed = (async () => {
        const done = await afterRead(() => true, () => {
          throwFailure();
          row = mine;
          return survives(action);
        });
        const end = now() + ms;
        await afterRead((began) => began >= end, () => {
          mine.late = true;
          open = false;
          throwFailure();
        });
        return done.value;
      })();
      closed.catch(() => {}); // Kept, and thrown at the end, if the walk does not await it.
      return closed;
    },

    /**
     * Waits until VoiceOver's last phrase has not changed for `quietMs`, at
     * most `limitMs`, both to within one wait and one read. What is said
     * meanwhile is the last row's, and late. A failure is thrown by the next
     * row, or at the end.
     */
    async quiet(quietMs, limitMs) {
      const since = now();
      while (!gaveUp && now() < Math.min(Math.max(since, changedAt) + quietMs, since + limitMs)) {
        await afterRead(() => true, () => {});
      }
    },
  };

  const polling = poll();
  const done = await survives(() => walk(ear));
  mustBeClosed();
  await afterRead(() => true, () => { over = true; });
  await polling;
  throwFailure();
  return done.value;
}

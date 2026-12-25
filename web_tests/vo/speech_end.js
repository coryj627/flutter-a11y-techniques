// Waits, before each command of a web VoiceOver walk, until VoiceOver has
// finished with the stop before. For any technique's walk, with listener.js
// or without; no VoiceOver and no browser here, so that
// tool/test_vo_speech_end.py runs it on a stand-in clock.
//
// Why: a command sent too early can cost the next stop its words, which
// VoiceOver then takes back before any reader sees them, and only its help is
// heard. In a probe of I07's start (docs/evidence/probes/c27/README.md) the
// words were taken back in all five tries that sent the command 2.4 to 2.9
// seconds after the last (four times within 0.1 s, before the walk's reader
// saw them), and in none of the five that waited for the help or 8 seconds.
//
// What shows that VoiceOver has finished is its help ("You are currently on
// ..."), which it gives a pause after it has said a stop. Not:
// - a last phrase that no longer changes: a phrase still being said does not
//   change either (vo_helpers.js's waitUntilQuiet took it for quiet);
// - an empty last phrase: it came 2 seconds into a phrase whose help came at
//   3.6 seconds, as after the same phrase with no empty read, and 3 seconds
//   after a click whose help came at 8.
//
// Help does not always come, so the wait has a limit, from when the stop's
// last words were first read: limitFor(their length). In the probe the help
// came 1.7 s after 4 characters and 7.6 s after 162, some 37 ms a character
// and 1.6 s; for a text with numbers ("Q1, this year 20, last year 45
// orders") 51 ms a character. The limit allows 75 ms a character and 3 s. If
// the command had no words, it is 3 s after the command.
//
//   const end = speechEnd({ readPhrase: lastPhrase, note: waitLog('C27', title) });
//   await withListener({ readPhrase: end.readPhrase, wait }, async (ear) => {
//     await end.finished(() => ear.quiet(1, 1));
//     await ear.row(onPhrase, end.command(() => voiceOver.next({ capture: false })), 3000);
//   });
//
// Every read must go through end.readPhrase, and every command (a click, a
// focus, a key, a move) through end.command, the ones before the listener
// starts too. finished(step) comes before each command, outside the row:
// what is said meanwhile is the row's before, late, as ever. `step` is what
// makes one more read: with the listener as above; without it
// `async () => { await page.waitForTimeout(READ_EVERY_MS); await end.readPhrase(); }`.
//
// Nothing here hands on, changes or judges what is heard. A wait that ends
// at its limit is noted (`note`) and fails nothing.
import { appendFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const PAUSE_MS = 3000;
export const LETTER_MS = 75;

/** How long after a phrase of `length` characters its help is waited for, at most. */
export const limitFor = (length) => PAUSE_MS + LETTER_MS * length;

/** The most that the waits after `texts`, one phrase a stop, can take: for a walk's time limit. */
export const longestWait = (texts) => texts.reduce((sum, text) => sum + limitFor(text.length), 0);

const HELP = /\bYou are currently (?:on|in) /;

/**
 * `readPhrase()` gives VoiceOver's last phrase, `now()` the time in ms.
 * `note(text)` is given one line for each wait that ended at its limit, with
 * no speech in it, and is awaited.
 */
export function speechEnd({ readPhrase, now = Date.now, note = () => {} }) {
  let last = null; // the read before; null before the first
  let commands = 0;
  let sentAt = now();
  let words = null; // the command's last new phrase with words: { length, at }
  let helped = false; // whether help has come after them
  let reads = 0;

  const heard = (phrase) => {
    const help = phrase.search(HELP);
    if (help !== 0) {
      words = { length: phrase.length, at: now() };
      helped = false;
    }
    // Help before any words can be the old stop's, come late.
    if (help >= 0 && words) helped = true;
  };

  return {
    /** `readPhrase()`, what it gives or throws unchanged. */
    async readPhrase() {
      const during = commands;
      reads += 1;
      const gave = await readPhrase();
      const phrase = String(gave ?? '').replace(/\s+/g, ' ').trim();
      // A read that a command was sent in may show either stop: the next tells.
      if (during !== commands) return gave;
      // The first read of all, before any command, is only what the next is compared with.
      const isNew = phrase !== last && (last !== null || commands > 0);
      last = phrase;
      if (isNew && phrase !== '') heard(phrase);
      return gave;
    },

    /** `send`, noted as a command when it is called. */
    command: (send) => (...args) => {
      commands += 1;
      sentAt = now();
      words = null;
      helped = false;
      return send(...args);
    },

    /**
     * Resolves once VoiceOver has given its help for what the last command
     * made it say, to true, or at the limit, to false. `step()` must make at
     * least one more read; if it makes none (a listener that has given up),
     * this throws, or the wait would never end.
     */
    async finished(step) {
      for (;;) {
        if (helped) return true;
        if (now() >= (words ? words.at + limitFor(words.length) : sentAt + PAUSE_MS)) {
          await note(`no help ${now() - sentAt} ms after the command, ${words ? `the last words ${words.length} characters` : 'no words'}`);
          return false;
        }
        const before = reads;
        await step();
        if (reads === before) throw new Error('the wait for the end of speech reads nothing: does every read go through end.readPhrase?');
      }
    },
  };
}

/** A `note` that adds its lines to build/evidence/<id>/voiceover-web-waits.log, beside the run's own log. */
export const waitLog = (id, title) => async (line) => {
  const folder = fileURLToPath(new URL(`../../build/evidence/${id}/`, import.meta.url));
  await mkdir(folder, { recursive: true });
  await appendFile(`${folder}voiceover-web-waits.log`, `${new Date().toISOString()} ${title}: ${line}\n`);
};

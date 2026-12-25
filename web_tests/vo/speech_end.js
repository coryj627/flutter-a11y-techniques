// Waits, before each command of a web VoiceOver walk, until VoiceOver has
// finished with the stop before. For any technique's walk, with listener.js
// or without; no VoiceOver and no browser here, so that
// tool/test_vo_speech_end.py runs it on a stand-in clock.
//
// What was seen (docs/evidence/probes/c27/README.md, "The lost words on the
// web"), at one place of one page, I07's start, in Chromium: DOM focus was
// put on a slider after a click. In all five tries that sent the focus 2.4
// to 2.9 seconds after the click, the slider's words were soon replaced by an
// empty phrase: four times within 0.2 s, before the walk's reader saw them,
// so that only the help was heard. In the five tries that waited for the help
// or 8 seconds the words stood until their own help. In the same probe C27's
// moves lost nothing either way. Why the words went is not known. This file
// only keeps the next command from being sent while the stop before may still
// be going on.
//
// What is taken as the end of a stop is its help ("You are currently on
// ..."), which VoiceOver gives a pause after the stop's words. Not:
// - a last phrase that no longer changes: a phrase still being said does not
//   change either. In the probe the walk's own wait for 2 seconds without a
//   change ended on a phrase whose help comes 8 seconds after the click;
// - an empty last phrase: in the probe one came 2 seconds after a move whose
//   help came at 3.6 seconds, as it did with no empty phrase before it, and
//   one 3 seconds after a click whose help came at 8.
//
// Help does not always come, so the wait has a limit, from when the stop's
// last words were first read: limitFor(their length). In the probe the help
// came 1.7 s after 4 characters and 7.6 s after 162: some 37 ms a character
// and 1.6 s. For a text with numbers ("Q1, this year 20, last year 45
// orders") it was 51 ms a character. The limit allows 75 ms and 3 s. After a
// command with nothing new, the stop may be saying the words before it over
// again, which cannot be told from silence, so the limit is theirs, from the
// command.
//
// Two things it cannot tell or do:
// - Words that are the ones before the command are the old stop's, with help
//   or without: a new stop with the same words is waited for to its limit.
// - A wait ends only after one more whole read has brought no new words, but
//   VoiceOver can still say something between that read and the command (the
//   listener's row() reads once more there). The next stop can then lose its
//   words as before: its row is incomplete, and never right for it.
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

/**
 * The most that a walk takes from each command to the end of the wait after
 * it, for the walk's time limit. `texts` has one text for each command: the
 * words it makes VoiceOver say, or, for a command that says nothing new, the
 * words before it again, since such a press costs their limit once more. (A
 * command with several phrases needs one text for each.) Half a second a
 * command is for its words to come and for the reads that end the wait.
 */
export const longestWait = (texts) => texts.reduce((sum, text) => sum + limitFor(text.length) + 500, 0);

const HELP = /\bYou are currently (?:on|in) /;
/** The words in `phrase` before its help, if any. */
const wordsIn = (phrase) => {
  const help = phrase.search(HELP);
  return (help < 0 ? phrase : phrase.slice(0, help)).trim();
};
/** Whether two are the same words: a full stop joins help to a stop's words that end without one. */
const same = (a, b) => a.replace(/\.$/, '') === b.replace(/\.$/, '');

/**
 * `readPhrase()` gives VoiceOver's last phrase, `now()` the time in ms.
 * `note(text)` is given one line for each wait that ended at its limit, with
 * no speech in it, and is awaited.
 */
export function speechEnd({ readPhrase, now = Date.now, note = () => {} }) {
  let last = null; // the read before; null before the first
  let spoken = ''; // the last words read, whichever command's
  let old = ''; // the last words before the command
  let commands = 0;
  let sentAt = now();
  let words = null; // the command's last new words: { length, at }
  let helped = false; // whether help has come after them
  let changes = 0; // how many times new words have come
  let begun = 0; // how many reads have begun
  let whole = 0; // the number of the latest that ended well

  const heard = (phrase) => {
    const said = wordsIn(phrase);
    if (said !== '') {
      spoken = said;
      if (words === null && same(said, old)) return;
      words = { length: said.length, at: now() };
      helped = false;
      changes += 1;
    }
    // Help before any new words can be the old stop's, come late.
    if (HELP.test(phrase) && words) helped = true;
  };

  /** Runs `step` until a read that began after this call has ended well. */
  const oneMoreRead = async (step) => {
    const from = begun;
    while (whole <= from) {
      const before = begun;
      await step();
      if (begun === before) throw new Error('the wait for the end of speech reads nothing: does every read go through end.readPhrase?');
    }
  };

  return {
    /** `readPhrase()`, what it gives or throws unchanged. */
    async readPhrase() {
      const during = commands;
      begun += 1;
      const mine = begun;
      const gave = await readPhrase();
      whole = Math.max(whole, mine);
      const phrase = String(gave ?? '').replace(/\s+/g, ' ').trim();
      // A read that a command was sent in may show either stop: the next tells.
      if (during !== commands || phrase === last) return gave;
      const first = last === null && commands === 0;
      last = phrase;
      // The first read of all, before any command, is of no command's stop.
      if (first) spoken = wordsIn(phrase);
      else heard(phrase);
      return gave;
    },

    /** `send`, noted as a command when it is called. */
    command: (send) => (...args) => {
      commands += 1;
      sentAt = now();
      old = spoken;
      words = null;
      helped = false;
      return send(...args);
    },

    /**
     * Resolves once VoiceOver has given its help for what the last command
     * made it say, and one more whole read has brought no new words, to true;
     * or at the limit, to false. `step()` must make at least one more read; if
     * it makes none (a listener that has given up), this throws, or the wait
     * would never end.
     */
    async finished(step) {
      for (;;) {
        const had = helped ? changes : null;
        await oneMoreRead(step);
        if (helped && had === changes) return true;
        if (!helped && now() >= (words ? words.at + limitFor(words.length) : sentAt + limitFor(spoken.length))) {
          await note(`no help ${now() - sentAt} ms after the command, `
            + (words ? `the last words ${words.length} characters` : `no new words, the last ${spoken.length} characters`));
          return false;
        }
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

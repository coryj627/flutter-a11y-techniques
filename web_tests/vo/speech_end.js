// Waits, before each command of a web VoiceOver walk, until VoiceOver has
// finished with the stop before. For any technique's walk, with listener.js
// or without; no VoiceOver and no browser here, so that
// tool/test_vo_speech_end.py runs it on a stand-in clock.
//
// What was seen (docs/evidence/probes/c27/README.md, "The lost words on the
// web"), at one place of one page, I07's start, in Chromium: DOM focus was
// put on a slider after a click. In all five tries that sent the focus 2.4
// to 2.9 seconds after the click, the last phrase was soon empty: four times
// within 0.2 s, so that the walk's reader never saw the slider's words and
// heard only its help. In the five tries that waited for the help or 8
// seconds the words stood until their own help. In the same probe C27's
// moves lost nothing either way. Why the words went is not known. This file
// only keeps the next command from being sent while the stop before may still
// be going on.
//
// What is taken as the end of a stop is its help ("You are currently on
// ..."), which VoiceOver gives a pause after the stop's words. Only the
// sentences that the recordings have are help (HELP below); anything else is
// words, so that help in a form not known here is waited for to the limit:
// slow, and never early. Page text that begins as help does ("You are
// currently on a waiting list.") would be taken for help, so no text in lib/
// may have those words (tool/test_vo_speech_end.py). Not taken as the end:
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
// again, which cannot be told from silence, so the limit is theirs, from when
// the command was sent, and again from when it returned: a click can take
// seconds.
//
// Two things it cannot tell or do:
// - Words that were heard for the stop before are the old stop's, with help
//   or without, at any time after the command: they and their help end no
//   wait, and can only move its limit on. A new stop that says one of them
//   again is waited for to the limit, or, if it has said other words too, to
//   the help that comes alone after them.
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
 * What a command may take beside its limit: three reads of 1.3 s, the slowest
 * in the probe (phrase_probe-reads.txt: 1.08 to 1.30 s, just after a click or
 * the focus on Back; 0.17 s at most elsewhere), and the 50 ms before each.
 * One is under way as the words come, one brings them, one ends the wait.
 */
export const READS_MS = 3 * (1300 + 50);

/**
 * The most that a walk takes from when each command has returned to the end of
 * the wait after it, for the walk's time limit, which is there to catch a walk
 * that hangs: add what the commands themselves can take, if that is long.
 * `texts` has one text for each command: the words it makes VoiceOver say,
 * or, for a command that says nothing new, the words before it again, since
 * such a press costs their limit once more. (A command with several phrases
 * needs one text for each, words of the stop before said again among them.)
 */
export const longestWait = (texts) => texts.reduce((sum, text) => sum + limitFor(text.length) + READS_MS, 0);

// VoiceOver's help: "You are currently on a radio button, 1 of 4, inside of
// web content." and the sentences that can follow it, as recorded.
const HELP = new RegExp('\\bYou are currently (?:on|in) a [a-z][a-z0-9 ,]*\\.(?: (?:'
  + 'To [a-z ]+, (?:type|press [A-Z][A-Za-z -]*)'
  + '|Press Control-Option-Command-Slash to bring up the more content menu'
  + '|This item is dimmed'
  + '|This is a secure text field\\. Text typed into this field will not be displayed and will not be spoken by VoiceOver'
  + ')\\.)*(?= |$)', 'g');
/** The words in `phrase` before and after its help, if any; '' for help alone. */
export const wordsIn = (phrase) => phrase.replace(HELP, '').replace(/ +/g, ' ').trim();
/** Whether `phrase` ends with help, and so says nothing after it. */
const endsWithHelp = (phrase) => [...phrase.matchAll(HELP)].some((m) => m.index + m[0].length === phrase.length);
/** Words as they are compared: a full stop joins help to a stop's words that end without one. */
const plain = (words) => words.replace(/\.$/, '');

/**
 * `readPhrase()` gives VoiceOver's last phrase, `now()` the time in ms.
 * `note(text)` is given one line for each wait that ended at its limit, with
 * no speech in it, and is awaited.
 */
export function speechEnd({ readPhrase, now = Date.now, note = () => {} }) {
  let last = null; // the read before; null before the first
  let spoken = ''; // the last words read, whichever command's
  let said = new Set(); // all words read since the command
  let old = new Set(); // those of the command before, and the last before it
  let commands = 0;
  let sentAt = now();
  let words = null; // the length of the command's last new words
  let until = 0; // when the wait for help ends
  let helped = false; // whether help has come after them
  let changes = 0; // how many times new words have come
  let begun = 0; // how many reads have begun
  let whole = 0; // the number of the latest that ended well

  /** Moves the end of the wait on, never back, to the limit of `length` characters from now. */
  const later = (length) => { until = Math.max(until, now() + limitFor(length)); };

  const heard = (phrase) => {
    const mine = wordsIn(phrase);
    if (mine !== '') {
      spoken = mine;
      said.add(plain(mine));
      helped = false;
      if (old.has(plain(mine))) {
        later(mine.length);
        return;
      }
      words = mine.length;
      until = now() + limitFor(words);
      changes += 1;
    }
    // Help before any new words can be the old stop's, come late.
    if (words && endsWithHelp(phrase)) helped = true;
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
      if (first) {
        spoken = wordsIn(phrase);
        later(spoken.length);
      } else heard(phrase);
      return gave;
    },

    /** `send`, noted as a command when it is called and when it is done; what it gives or throws unchanged. */
    command: (send) => (...args) => {
      commands += 1;
      const mine = commands;
      const before = spoken.length;
      const done = () => { if (mine === commands && words === null) later(before); };
      sentAt = now();
      until = sentAt + limitFor(before);
      old = said.add(plain(spoken));
      said = new Set();
      words = null;
      helped = false;
      const gave = send(...args);
      if (gave instanceof Promise) gave.then(done, done);
      return gave;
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
        if (!helped && now() >= until) {
          await note(`no help ${now() - sentAt} ms after the command, `
            + (words === null ? `no new words, the last ${spoken.length} characters` : `the last words ${words} characters`));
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

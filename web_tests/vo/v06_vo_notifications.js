// What a V06 web VoiceOver row may not hold: a macOS notification read while
// the recording ran. The transcript is committed to a public repository, and
// a notification's words are its reader's own. So where a phrase becomes
// text, in a row or in a reason, one that holds a notification has fixed
// words in its place (`withheld`): the walks' in v06_vo_walks.js, the
// presses' in v06_vo_presses.js. The fixed words are never silence and never
// a right stop, so a transcript judges as its walk did.
//
// VoiceOver can join a notification to what it says of the page in one phrase.
// A stop's own words before it, or a control's name and role anywhere in it,
// are kept, as phrases of their own (`parted`), and judged. Any other words
// cannot be told from the notification: they are withheld with it.
//
// Only what can be told as a notification is withheld: VoiceOver's hint about
// the notifications menu, or a sender known to notify while a recording
// runs, "Claude, ". Another app's notification that was read only in part,
// with no hint yet, is not told, nor is the rest of one that came as a phrase
// of its own. The transcript is therefore read whole before it is committed.
import { wordsIn } from './speech_end.js';

/** A phrase that is a notification, whole or begun, or has one in it, after other words too. */
const HOLDS = /To open the notifications menu|\bClaude, /;

/** In place of a phrase that `isNotification`. */
export const WITHHELD = 'a notification, its words withheld';

/** Whether `phrase` is a notification, not the page's, or has one in it, or stands for one. */
export const isNotification = (phrase) => phrase === WITHHELD || HOLDS.test(phrase);

/** Whether `phrase` holds one, so that its words may not be written. VoiceOver's help alone has none. */
export const holdsNotification = (phrase) => HOLDS.test(phrase) && wordsIn(phrase) !== '';

/** `phrase` as it may be written. */
export const withheld = (phrase) => (holdsNotification(phrase) ? WITHHELD : phrase);

/**
 * `phrase` as the phrases it is made of, where it holds a notification: one of
 * `texts` (a Set) that stands before "Claude, ", each of `controls` (names
 * with their roles) that is in it as a whole, in order, and the fixed words for
 * the rest. Any other phrase is itself.
 */
export function parted(phrase, texts, controls) {
  if (!holdsNotification(phrase)) return [phrase];
  const [, text] = /^(.*?) Claude, /.exec(phrase) ?? [];
  const own = texts.has(text) ? [text] : [];
  let left = own.length > 0 ? ' '.repeat(text.length) + phrase.slice(text.length) : phrase;
  const found = [];
  // The longest first: a control's words may be part of another's.
  for (const control of [...controls].sort((a, b) => b.length - a.length)) {
    const whole = new RegExp(`(?<!\\w)${control.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\w)`, 'g');
    left = left.replace(whole, (words, at) => {
      found.push({ at, words });
      return ' '.repeat(words.length);
    });
  }
  const known = [...own, ...found.sort((a, b) => a.at - b.at).map((f) => f.words)];
  return known.length > 0 ? [...new Set(known), WITHHELD] : [phrase];
}

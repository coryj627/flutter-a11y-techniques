// The VoiceOver helpers must fail loudly. These checks need macOS (for
// osascript) but not VoiceOver itself.
import { test, expect } from '@playwright/test';
import {
  END_OF_GROUP, GROUP_END_NOTE, VO_HELP, groupEndOf, judgeWithGroupEnd, phraseForMove, runAppleScript, stopsToEnd,
  stopsToEndWitnessed, untilQuiet, withAttempt, witnessText,
} from './vo/vo_logic.js';

test.skip(process.platform !== 'darwin', 'osascript is macOS only');

test('a failing AppleScript rejects instead of returning empty speech', async () => {
  await expect(runAppleScript('error "capture is broken"')).rejects.toThrow(/AppleScript failed.*capture is broken/);
  await expect(runAppleScript('this is not applescript ((')).rejects.toThrow(/AppleScript failed/);
});

test('a working AppleScript returns its output, trimmed', async () => {
  await expect(runAppleScript('return "  one   two  "')).resolves.toBe('one two');
});

// stopsToEnd: the walk to the end of the screen, driven here by a list of
// made-up moves instead of VoiceOver.
const moves = (list) => {
  let i = 0;
  return async () => {
    const [phrase, position] = list[Math.min(i++, list.length - 1)];
    return { phrase, position };
  };
};

test('the walk ends when the cursor stays put twice, and keeps every stop', async () => {
  const result = await stopsToEnd(moves([['One', 'a'], ['Two', 'b'], ['Two', 'b'], ['Two', 'b']]), 'start');
  expect(result).toEqual({ stops: ['One', 'Two'], reachedEnd: true });
});

test('two elements that read the same are two stops', async () => {
  const result = await stopsToEnd(
    moves([['Name', 'a'], ['', 'b'], ['', 'b'], ['', 'b']]), 'start');
  expect(result).toEqual({ stops: ['Name', ''], reachedEnd: true });
});

test('silence or a repeat is not taken for the end when the cursor moved', async () => {
  // After "Row" VoiceOver reports nothing, then reads an image: both are
  // stops, because the cursor moved each time.
  const result = await stopsToEnd(
    moves([['Row', 'a'], ['', 'b'], ['image', 'c'], ['image', 'c'], ['image', 'c']]), 'start');
  expect(result).toEqual({ stops: ['Row', '', 'image'], reachedEnd: true });
});

test('one move that stays put is not the end', async () => {
  const result = await stopsToEnd(
    moves([['One', 'a'], ['One', 'a'], ['Two', 'b'], ['Two', 'b'], ['Two', 'b']]), 'start');
  expect(result).toEqual({ stops: ['One', 'Two'], reachedEnd: true });
});

test('a walk that runs out of moves did not reach the end', async () => {
  let n = 0;
  const result = await stopsToEnd(async () => ({ phrase: `p${n}`, position: `at${n++}` }), 'start', 5);
  expect(result.reachedEnd).toBe(false);
  expect(result.stops).toHaveLength(5);
});

test('a different phrase in the same place is a stop', async () => {
  // An image that sits exactly where the row before it does.
  const result = await stopsToEnd(
    moves([['Row', 'a'], ['unexpected image', 'a'], ['unexpected image', 'a'], ['unexpected image', 'a']]),
    'start');
  expect(result).toEqual({ stops: ['Row', 'unexpected image'], reachedEnd: true });
});

test('a different phrase after one unmoved step is still a stop', async () => {
  const result = await stopsToEnd(
    moves([['Row', 'a'], ['', 'a'], ['late image', 'a'], ['', 'a'], ['', 'a']]), 'start');
  expect(result).toEqual({ stops: ['Row', 'late image'], reachedEnd: true });
});

test('a read that fails ends the walk with its error, not with an end of screen', async () => {
  const list = [['Row', 'a']];
  let i = 0;
  const step = async () => {
    if (i >= list.length) throw new Error('AppleScript failed: no speech');
    const [phrase, position] = list[i++];
    return { phrase, position };
  };
  await expect(stopsToEnd(step, 'start')).rejects.toThrow(/AppleScript failed/);
});

// phraseForMove: the phrase logged for a move replaces VoiceOver's help
// message, and nothing else.
const HELP = 'You are currently on a text field, inside of web content.';

test('VoiceOver\'s help message is recognised in both its wordings, and only at the start of a phrase', () => {
  const cases = [
    [HELP, true],
    ['You are currently on a button, inside of web content. To click this button, press Control-Option-Space.', true],
    // S08's ninth web recording (2026-11-28).
    ['You are currently in a empty group.', true],
    ['You are currently in a list, inside of web content.', true],
    // Ordinary speech with the same words, not at the start.
    ['Note: You are currently on a trial plan', false],
    ['Order 1 You are currently in a group', false],
    ['Status: you are currently on hold', false],
    // The words without the space after "on" or "in" that the message has.
    ['You are currently online', false],
    ['You are currently inside', false],
    ['you are currently on a button', false],
    ['', false],
  ];
  for (const [phrase, help] of cases) expect(VO_HELP.test(phrase), phrase).toBe(help);
});

test('a help message is replaced by the phrase logged for the same move', () => {
  expect(phraseForMove(HELP, 'Username edit text')).toBe('Username edit text');
  expect(phraseForMove('You are currently in a empty group.', 'Bread empty group (3 of 3) 3 of 3'))
    .toBe('Bread empty group (3 of 3) 3 of 3');
  expect(phraseForMove('Note: You are currently on a trial plan', 'something else')).toBe('Note: You are currently on a trial plan');
  expect(phraseForMove('Save button', 'something else')).toBe('Save button');
  // A failed read of the log is an empty phrase, not the help message.
  expect(phraseForMove(HELP, '')).toBe('');
});

test('the logged phrase stays with its move when an earlier move is dropped', async () => {
  // The first move neither moves the cursor nor speaks anew, so it is not a
  // stop. The field comes two moves later and still gets its own phrase.
  const made = [
    { direct: '', logged: 'Back button', position: 'start' },
    { direct: 'heading level 2 Example', logged: 'heading level 2 Example', position: 'a' },
    { direct: HELP, logged: 'Username edit text', position: 'b' },
    { direct: 'Changes: 0', logged: 'Changes: 0', position: 'c' },
  ];
  let i = 0;
  const step = async () => {
    const move = made[Math.min(i++, made.length - 1)];
    return { phrase: phraseForMove(move.direct, move.logged), position: move.position };
  };
  const result = await stopsToEnd(step, 'start');
  expect(result).toEqual({
    stops: ['heading level 2 Example', 'Username edit text', 'Changes: 0'],
    reachedEnd: true,
  });
});

// untilQuiet: driven by a made-up clock and a list of phrases, one for each
// read. Every sleep moves the clock on by the time asked for.
const fakeVoiceOver = (phrases) => {
  let time = 0;
  let reads = 0;
  return {
    read: async () => phrases[Math.min(reads++, phrases.length - 1)],
    sleep: async (ms) => { time += ms; },
    now: () => time,
    elapsed: () => time,
  };
};

test('quiet is reached once the phrase has stayed the same for the whole interval', async () => {
  const vo = fakeVoiceOver(['Back button']);
  const result = await untilQuiet({ ...vo, quietMs: 2000, limitMs: 10000 });
  expect(result).toEqual({ phrase: 'Back button', quiet: true });
  expect(vo.elapsed()).toBe(2000);
});

test('each new phrase starts the quiet interval again', async () => {
  // The button, its help message a second later, then an empty phrase.
  const vo = fakeVoiceOver(['Back', 'Back', 'Back', 'Back', 'You are currently on a button', 'You are currently on a button', '']);
  const result = await untilQuiet({ ...vo, quietMs: 2000, limitMs: 10000 });
  expect(result).toEqual({ phrase: '', quiet: true });
  // Six reads to reach the empty phrase (1500 ms), then two quiet seconds.
  expect(vo.elapsed()).toBe(3500);
});

test('speech that never stops is reported as not quiet, at the limit', async () => {
  let n = 0;
  const vo = fakeVoiceOver([]);
  const result = await untilQuiet({ ...vo, read: async () => `phrase ${n++}`, quietMs: 2000, limitMs: 10000 });
  expect(result.quiet).toBe(false);
  expect(vo.elapsed()).toBe(10000);
});


// tool/voiceover_web.py reads the attempt from this tag
// (tool/test_voiceover_web_attempts.py).
test.describe('withAttempt', () => {
  test('puts the attempt, counted from 1, before the first separator', () => {
    expect(withAttempt('C16VO chromium good-material-start | Copy, button (right: Copy)', 0))
      .toBe('C16VO chromium good-material-start [attempt 1] | Copy, button (right: Copy)');
    expect(withAttempt('C16VO chromium good-material-moves | a | b (wrong: c)', 2))
      .toBe('C16VO chromium good-material-moves [attempt 3] | a | b (wrong: c)');
  });
  test('refuses a line with no separator or no retry number', () => {
    expect(() => withAttempt('C16VO chromium good-material-start', 0)).toThrow();
    expect(() => withAttempt('C16VO chromium x | y', undefined)).toThrow();
    expect(() => withAttempt('C16VO chromium x | y', -1)).toThrow();
  });
});

// stopsToEndWitnessed and groupEndOf: the decision of 2026-12-03 on a final
// "end of group", for the walks that use the shared walker.
const listed = (list) => {
  let i = 0;
  return async () => {
    if (i >= list.length) throw new Error('no move left');
    const [phrase, position] = list[i++];
    return { phrase, position };
  };
};

test('stopsToEndWitnessed gives stopsToEnd\'s stops and end, with positions and the witness', async () => {
  const forward = [['One', 'a'], ['Two', 'b'], ['', 'c'], ['', 'c'], ['', 'c'], ['Two', 'b'], ['', 'c']];
  const plain = await stopsToEnd(listed(forward.slice(0, 5)), 'start');
  const walk = await stopsToEndWitnessed(listed([...forward.slice(0, 5), forward[6]]), listed([forward[5]]), 'start');
  expect({ stops: walk.stops, reachedEnd: walk.reachedEnd }).toEqual(plain);
  expect(walk).toEqual({
    stops: ['One', 'Two', ''], positions: ['a', 'b', 'c'], reachedEnd: true,
    witness: { back: { phrase: 'Two', position: 'b' }, forward: { phrase: '', position: 'c' } },
  });
});

test('stopsToEndWitnessed that runs out of moves takes no witness', async () => {
  let backs = 0;
  const walk = await stopsToEndWitnessed(listed([['One', 'a'], ['Two', 'b'], ['Three', 'c']]),
    async () => { backs++; return { phrase: 'x', position: 'y' }; }, 'start', 3);
  expect(walk).toEqual({ stops: ['One', 'Two', 'Three'], positions: ['a', 'b', 'c'], reachedEnd: false, witness: null });
  expect(backs).toBe(0);
});

test('stopsToEndWitnessed rejects when a move fails, as stopsToEnd does', async () => {
  const failing = async () => { throw new Error('AppleScript failed'); };
  await expect(stopsToEndWitnessed(failing, failing, 'start')).rejects.toThrow(/AppleScript failed/);
  await expect(stopsToEndWitnessed(listed([['One', 'a'], ['One', 'a'], ['One', 'a']]), failing, 'start'))
    .rejects.toThrow(/AppleScript failed/);
});

const eog = (overrides = {}) => ({
  stops: ['Back button', 'Send button', END_OF_GROUP],
  positions: ['p1', 'p2', 'p3'],
  reachedEnd: true,
  witness: { back: { phrase: 'Send button', position: 'p2' }, forward: { phrase: END_OF_GROUP, position: 'p3' } },
  ...overrides,
});
const exact = (expected) => (stops, reachedEnd) => {
  const same = stops.length === expected.length && stops.every((s, i) => s === expected[i]);
  if (!same) return { verdict: 'wrong', reason: `read ${stops.join(' / ')}` };
  return reachedEnd ? { verdict: 'complete', reason: 'every stop in its place' } : { verdict: 'incomplete', reason: 'cut short' };
};
const judge = exact(['Back button', 'Send button']);

test('groupEndOf takes a witnessed final "end of group" off a marked example\'s walk', () => {
  expect(groupEndOf(eog(), 'Send button', true)).toEqual({ stops: ['Back button', 'Send button'], positions: ['p1', 'p2'] });
  expect(judgeWithGroupEnd(eog(), 'Send button', true, judge))
    .toEqual({ verdict: 'complete', reason: `every stop in its place; ${GROUP_END_NOTE}` });
  expect(GROUP_END_NOTE).toBe('then "end of group", recorded, not judged');
});

test('groupEndOf leaves every other walk to the technique\'s judge, so "end of group" there is wrong', () => {
  const cases = {
    'an example not marked': [eog(), false],
    'no "end of group"': [eog({ stops: ['Back button', 'Send button'], positions: ['p1', 'p2'] }), true],
    '"end of group" twice': [eog({ stops: ['Back button', 'Send button', END_OF_GROUP, END_OF_GROUP], positions: ['p1', 'p2', 'p3', 'p4'] }), true],
    '"end of group" mid-walk': [eog({ stops: ['Back button', END_OF_GROUP, 'Send button'], positions: ['p1', 'p3', 'p2'] }), true],
    'after another stop than the last expected one': [eog({ stops: ['Back button', END_OF_GROUP], positions: ['p1', 'p3'] }), true],
    'another phrase after the last expected stop': [eog({ stops: ['Back button', 'Send button', 'end of list'] }), true],
    '"end of group" alone': [eog({ stops: [END_OF_GROUP], positions: ['p3'] }), true],
  };
  for (const [name, [walk, marked]] of Object.entries(cases)) {
    expect(groupEndOf(walk, 'Send button', marked), name).toBeNull();
    const judged = judgeWithGroupEnd(walk, 'Send button', marked, judge);
    if (name !== 'no "end of group"') expect(judged.verdict, name).toBe('wrong');
    expect(judged.reason, name).not.toContain(GROUP_END_NOTE);
  }
});

test('groupEndOf fails a final "end of group" whose end witness does not hold', () => {
  const w = (back, forward) => ({ back: { phrase: back[0], position: back[1] }, forward: { phrase: forward[0], position: forward[1] } });
  const cases = {
    'no witness': eog({ witness: null }),
    'the end not reached': eog({ reachedEnd: false, witness: null }),
    'the end not reached, with a witness': eog({ reachedEnd: false }),
    'no back side': eog({ witness: { forward: { phrase: END_OF_GROUP, position: 'p3' } } }),
    'back at another position': eog({ witness: w(['Send button', 'p1'], [END_OF_GROUP, 'p3']) }),
    'back at "end of group"\'s position': eog({ positions: ['p1', 'p3', 'p3'], witness: w(['Send button', 'p3'], [END_OF_GROUP, 'p3']) }),
    'back empty': eog({ witness: w(['', 'p2'], [END_OF_GROUP, 'p3']) }),
    'back another phrase': eog({ witness: w(['Back button', 'p2'], [END_OF_GROUP, 'p3']) }),
    'back VoiceOver\'s help': eog({ witness: w(['You are currently on a button.', 'p2'], [END_OF_GROUP, 'p3']) }),
    'forward another phrase': eog({ witness: w(['Send button', 'p2'], ['Send button', 'p3']) }),
    'forward empty': eog({ witness: w(['Send button', 'p2'], ['', 'p3']) }),
    'forward at another position': eog({ witness: w(['Send button', 'p2'], [END_OF_GROUP, 'p2']) }),
    'no positions': eog({ positions: undefined }),
    'positions one short': eog({ positions: ['p1', 'p2'] }),
  };
  for (const [name, walk] of Object.entries(cases)) {
    const taken = groupEndOf(walk, 'Send button', true);
    expect(taken?.problem, name).toBeTruthy();
    expect(judgeWithGroupEnd(walk, 'Send button', true, judge), name).toEqual({ verdict: 'wrong', reason: taken.problem });
  }
});

test('judgeWithGroupEnd still judges the rest of the walk with the technique\'s judge', () => {
  const wrongBefore = eog({ stops: ['Close button', 'Send button', END_OF_GROUP] });
  expect(judgeWithGroupEnd(wrongBefore, 'Send button', true, judge))
    .toEqual({ verdict: 'wrong', reason: `read Close button / Send button; ${GROUP_END_NOTE}` });
});

test('witnessText shows both moves of the end witness', () => {
  expect(witnessText(eog().witness)).toBe('back "Send button" at p2 / forward "end of group" at p3');
  expect(witnessText(null)).toBe('no witness');
});

import { describe, expect, it } from 'vitest';
import { commandIn } from './commands';

describe('commandIn', () => {
  it.each(["I don't know.", 'Sorry, I do not know this one', 'Skip', 'No idea', 'Next question please', 'Um, pass',
    "I don't know about that", "I don't know about that one, sorry", "I'm not sure about that.", "Sorry sir, I can't remember", 'I have no clue',
    "I don't know. Let's skip this one."])(
    'treats %j as skip', (said) => expect(commandIn(said)).toBe('skip'));

  it.each(['Can you repeat the question?', 'Sorry, could you please repeat that', 'Pardon?', "I didn't catch that", 'Say that again please'])(
    'treats %j as repeat', (said) => expect(commandIn(said)).toBe('repeat'));

  it.each(['Values must not repeat', 'A primary key is unique', "I don't know exactly but it stores data", "I'm not sure but I think it is a key", 'No, it is not unique', 'It avoids repeating data', 'Skip list is an index structure', 'So'])(
    'treats %j as an answer', (said) => expect(commandIn(said)).toBeNull());
});

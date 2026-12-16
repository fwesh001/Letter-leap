import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createDictionary, validateWord } from '../src/game/word-rules.ts';

const dictionary = createDictionary(' Apple\r\nAPPLE\r\nearth\n el \n\n');
const baseline = { requiredLetter: 'a', minimumLength: 3, dictionary, usedWords: new Set<string>() };

test('normalizes case, CRLF, duplicates and whitespace in dictionary lines', () => {
  assert.deepEqual([...dictionary], ['apple', 'earth', 'el']);
});

test('loads known words from the real legacy dictionary', () => {
  const words = createDictionary(readFileSync(new URL('../../frontend/data/words.txt', import.meta.url), 'utf8'));
  assert.ok(words.has('apple'));
  assert.ok(words.has('earth'));
});

test('chains the final letter into the next accepted word without mutating the input state', () => {
  const first = validateWord('  ApPLE ', baseline);
  assert.deepEqual(first, { accepted: true, word: 'apple', nextLetter: 'e' });
  assert.equal(baseline.usedWords.size, 0);
  if (!first.accepted) throw new Error('Expected the first word to be accepted');
  assert.deepEqual(validateWord('Earth', { ...baseline, requiredLetter: first.nextLetter, usedWords: new Set([first.word]) }),
    { accepted: true, word: 'earth', nextLetter: 'h' });
});

test('allows an unseeded opening word for a new chain', () => {
  assert.deepEqual(validateWord('Earth', { ...baseline, requiredLetter: '' }),
    { accepted: true, word: 'earth', nextLetter: 'h' });
});

const cases = [
  ['blank input', '    ', {}, 'empty'],
  ['repeat with different casing', ' APPLE ', { usedWords: new Set(['apple']) }, 'repeated'],
  ['word below the active floor', 'el', { requiredLetter: 'E' }, 'too-short'],
  ['wrong starting letter', 'earth', {}, 'wrong-letter'],
  ['unknown word', 'azzzz', {}, 'not-in-dictionary'],
  ['Survival banned letter', 'apple', { bannedLetter: ' P ' }, 'banned-letter'],
] as const;

for (const [label, input, overrides, reason] of cases) {
  test(`rejects ${label}`, () => {
    assert.deepEqual(validateWord(input, { ...baseline, ...overrides }), { accepted: false, reason });
  });
}

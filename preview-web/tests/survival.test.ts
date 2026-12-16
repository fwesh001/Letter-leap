import assert from 'node:assert/strict';
import test from 'node:test';
import { playSurvivalBot, spendSurvivalToken, startSurvival, submitSurvival } from '../src/game/survival.ts';
import type { SurvivalRun } from '../src/game/survival.ts';

const zero = () => 0;
const e = () => 0.15;
const chain = Array.from({ length: 62 }, (_, i) =>
  `ab${'bcdfghjklm'[Math.floor(i / 10)]}${'bcdfghjklm'[i % 10]}bbbba`);
const dictionary = new Set(chain);

// These synthetic dictionary entries end with A so floor rules, not opening-letter availability, drive each step.
function play(exchanges: number, run = startSurvival('a'), words = dictionary): SurvivalRun {
  for (let index = 0; index < exchanges; index++) {
    if (run.words.length % 2) run = playSurvivalBot(run, words, e);
    else {
      const word = chain.find(candidate => !run.words.includes(candidate))!;
      const result = submitSurvival(run, word, words, e);
      assert.equal(result.result.accepted, true);
      run = result.run;
    }
  }
  return run;
}

test('starts with three hearts, two tokens and the legacy three-letter floor', () => {
  const run = startSurvival(undefined, () => 0.99);
  assert.equal(run.nextLetter, 'z');
  assert.equal(run.floor, 3);
  assert.equal(run.hearts, 3);
  assert.equal(run.tokens, 2);
  assert.equal(run.exchanges, 0);
});

test('every ten combined player and bot words raise the floor and minimum', () => {
  const nine = play(9);
  assert.equal(nine.floor, 3);
  const ten = play(1, nine);
  assert.equal(ten.floor, 4);
  assert.equal(ten.words.length, 10);
  assert.deepEqual(submitSurvival(ten, 'aba', new Set(['aba'])).result, { accepted: false, reason: 'too-short' });
  assert.equal(play(10, ten).floor, 5);
});

test('corruption begins every fifteen exchanges, lasts five and rejects affected player words', () => {
  const fifteen = play(15);
  assert.deepEqual(fifteen.corruption, { letter: 'e', remaining: 5 });
  const sixteen = play(1, fifteen);
  const rejected = submitSurvival(sixteen, 'area', new Set(['area']));
  assert.deepEqual(rejected.result, { accepted: false, reason: 'banned-letter' });
  assert.equal(rejected.run.hearts, 2);
  assert.equal(rejected.run.corruption?.remaining, 4);
  assert.equal(play(3, sixteen).corruption?.remaining, 1);
  assert.equal(play(4, sixteen).corruption, undefined);
  assert.deepEqual(play(30).corruption, { letter: 'e', remaining: 5 });
});

test('the bot prefers safe, longer replies but can fall back to a minimum-length reply', () => {
  const run = { ...startSurvival('a'), floor: 5, exchanges: 21, nextLetter: 'a', words: ['alpha'],
    corruption: { letter: 'e', remaining: 4 } };
  const candidates = new Set(['arena', 'apple', 'album', 'aardvark']);
  assert.equal(playSurvivalBot(run, candidates, zero).words.at(-1), 'aardvark');
  assert.equal(playSurvivalBot(run, new Set(['arena', 'album']), zero).words.at(-1), 'album');
  assert.equal(playSurvivalBot(run, new Set(['arena']), zero).words.at(-1), 'arena');
});

test('rare letters earn tokens, skipped turns advance the floor, and rerolls do not add words', () => {
  const rare = submitSurvival(startSurvival('q'), 'quiz', new Set(['quiz', 'zoo']), zero).run;
  assert.equal(rare.tokens, 3);
  assert.equal(spendSurvivalToken(rare, 'reset', zero), rare);
  const afterBot = playSurvivalBot(rare, new Set(['quiz','zoo']), zero);
  assert.equal(afterBot.nextLetter, 'o');
  const rerolled = spendSurvivalToken(afterBot, 'reset', zero);
  assert.equal(rerolled.nextLetter, 'a');
  assert.equal(rerolled.tokens, 2);
  assert.equal(rerolled.exchanges, 2);
  const nine = { ...play(8), exchanges: 9 };
  const skip = spendSurvivalToken(nine, 'skip', zero);
  assert.equal(skip.floor, 4);
  assert.equal(skip.tokens, 1);
  assert.equal(skip.tokensUsed, 1);
  assert.equal(skip.nextLetter, nine.nextLetter);
  assert.deepEqual(skip.words, nine.words);
  assert.equal(skip.perfectStreak, 0);
  const spent = spendSurvivalToken(skip, 'skip', zero);
  assert.equal(spendSurvivalToken(spent, 'skip', zero), spent);
});

test('fifteen perfect player turns restore one heart up to the cap', () => {
  const injured = submitSurvival(startSurvival('a'), '', dictionary).run;
  const fourteen = play(28, injured);
  assert.equal(fourteen.hearts, 2);
  assert.equal(fourteen.perfectStreak, 14);
  assert.equal(play(1, fourteen).hearts, 3);
  assert.equal(play(29).hearts, 3);
});

test('blank and repeated words cost a heart; ended and bot turns reject input', () => {
  const one = play(1);
  assert.equal(submitSurvival(one, 'word', dictionary).run, one);
  const two = play(1, one);
  const repeated = submitSurvival(two, two.words[0]!, dictionary);
  assert.deepEqual(repeated.result, { accepted: false, reason: 'repeated' });
  assert.equal(repeated.run.hearts, 2);
  assert.equal(repeated.run.perfectStreak, 0);
  const last = submitSurvival(repeated.run, '', dictionary).run;
  const ended = submitSurvival(last, 'cat', dictionary).run;
  assert.equal(ended.hearts, 0);
  assert.deepEqual(submitSurvival(ended, 'apple', dictionary).result, { accepted: false, reason: 'ended' });
  assert.equal(spendSurvivalToken(ended, 'skip'), ended);
});

test('a stuck bot ends the run without taking a heart', () => {
  const small = new Set(['apple']);
  const after = submitSurvival(startSurvival('a'), 'apple', small).run;
  const ended = playSurvivalBot(after, small, zero);
  assert.equal(ended.botStuck, true);
  assert.equal(ended.hearts, 3);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { classicMinimumLength, playClassicBot, secondsRemaining, startClassic, submitClassic } from '../src/game/classic.ts';

const dictionary = new Set(['apple', 'earth', 'hat', 'tea']);

test('the Easy default starts at 60 seconds and reaches zero without extra time', () => {
  const round = startClassic(1_000, 'A');
  assert.equal(secondsRemaining(round, 1_000), 60);
  assert.equal(secondsRemaining(round, 60_999), 1);
  assert.equal(secondsRemaining(round, 61_000), 0);
  assert.equal(secondsRemaining(round, 99_000), 0);
});

test('apple → earth → H: player waits for the bot and only player words earn points', () => {
  const initial = startClassic(0, 'A');
  const apple = submitClassic(initial, ' Apple ', dictionary, 2_000).round;
  assert.deepEqual(submitClassic(apple, 'earth', dictionary, 2_001).result, {accepted:false, reason:'bot-turn'});
  const earth = playClassicBot(apple, dictionary, 3_000, ()=>0);
  assert.deepEqual(earth, { difficulty: 'easy', streak: 1, endsAt: 70_000, nextLetter: 'h', words: ['apple','earth'], score: 5 });
  assert.equal(submitClassic(earth, 'hat', dictionary, 4_000).round.score, 8);
  assert.deepEqual(initial.words, []);
  assert.equal(initial.score, 0);
});

test('a bot may not move twice or reuse an already played word', () => {
  const initial = startClassic(0, 'a');
  assert.equal(playClassicBot(initial,dictionary,1),initial);
  const state={...initial, words:['earth','hat','apple'], nextLetter:'e'};
  const ended=playClassicBot(state,dictionary,3);
  assert.equal(ended.botStuck,true);
  assert.equal(ended.score,state.score);
  assert.deepEqual(submitClassic(ended,'earth',dictionary,4).result,{accepted:false,reason:'ended'});
});

test('player and bot are both stopped by the deadline', () => {
  const round = startClassic(2_000, 'a');
  const apple = submitClassic(round, 'apple', dictionary, 3_000).round;
  assert.equal(playClassicBot(apple,dictionary,72_000),apple);
  assert.deepEqual(submitClassic(round, 'apple', dictionary, 62_000), {
    round, result: { accepted: false, reason: 'expired' },
  });
});

test('difficulty sets the opening timer, minimum length, and time reward', () => {
  const words = new Set(['at', 'ant', 'atlas']);
  for (const [difficulty, seconds, min, bonus] of [
    ['easy', 60, 2, 10], ['medium', 40, 3, 5], ['hard', 30, 4, 5],
  ] as const) {
    const round = startClassic(1000, 'a', difficulty);
    assert.equal(secondsRemaining(round, 1000), seconds);
    assert.equal(classicMinimumLength(round), min);
    const next = submitClassic(round, 'atlas', words, round.endsAt - 1).round;
    assert.equal(next.endsAt, round.endsAt + bonus * 1000);
    if (min > 2) assert.deepEqual(submitClassic(round, 'at', words, 1001).result, { accepted: false, reason: 'too-short' });
  }
});

test('the bot’s tenth chain word raises the floor for the next player', () => {
  const round = { ...startClassic(0, 'a', 'medium'), words: ['one','two','three','four','five','six','seven','eight','nine'], nextLetter: 'e' };
  const next = playClassicBot(round, new Set(['emu', 'urn', 'unto']), 100, () => 0);
  assert.equal(next.words.at(-1), 'emu');
  assert.equal(next.endsAt, round.endsAt);
  assert.equal(classicMinimumLength(next), 4);
  assert.deepEqual(submitClassic(next, 'urn', new Set(['urn']), 200).result, { accepted: false, reason: 'too-short' });
});

test('the bot must also meet the higher minimum length after a milestone', () => {
  const initial = startClassic(0, 'a', 'medium');
  const round = { ...initial, words: Array.from({ length: 19 }, (_, index) => `word-${index}`), nextLetter: 'e' };
  // The immediately preceding player move takes the chain from 20 to 21 words.
  const beforePlayer = { ...round, words: [...round.words, 'extra'] };
  const words = new Set(['apple', 'earth', 'emu']);
  const afterPlayer = submitClassic({ ...beforePlayer, nextLetter: 'a' }, 'apple', words, 1).round;
  assert.equal(classicMinimumLength(afterPlayer), 5);
  assert.equal(playClassicBot(afterPlayer, words, 2, () => 0).words.at(-1), 'earth');
});

test('length, rare-token, long-word, and original streak awards stack', () => {
  const word = 'questionnaire';
  const words = new Set([word, 'apple']);
  for (const [streak, bonus] of [[1,0],[3,1],[5,3],[7,5],[9,0],[10,7],[14,7],[15,10],[16,10]]) {
    const round = { ...startClassic(0, 'q'), streak: streak - 1 };
    const next = submitClassic(round, word, words, 1).round;
    assert.equal(next.score, word.length + 2 + 3 + bonus);
    assert.equal(next.streak, streak);
  }
  const round = { ...startClassic(0, 'a'), streak: 2 };
  const invalid = submitClassic(round, 'wrong', words, 1).round;
  assert.equal(invalid.streak, 0);
  assert.equal(invalid.endsAt, round.endsAt);
  assert.equal(submitClassic(invalid, 'apple', words, 2).round.score, 5);
});

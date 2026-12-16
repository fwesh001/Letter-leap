import assert from 'node:assert/strict';
import test from 'node:test';
import { secondsRemaining, startClassic, submitClassic } from '../src/game/classic.ts';

const dictionary = new Set(['apple', 'earth', 'hat', 'tea']);

test('a Classic round starts at 60 seconds and ends at a fixed deadline', () => {
  const round = startClassic(1_000, 'A');
  assert.equal(secondsRemaining(round, 1_000), 60);
  assert.equal(secondsRemaining(round, 60_999), 1);
  assert.equal(secondsRemaining(round, 61_000), 0);
  assert.equal(secondsRemaining(round, 99_000), 0);
});

test('accepted words chain and earn their length without extending the deadline', () => {
  const initial = startClassic(0, 'A');
  const apple = submitClassic(initial, ' Apple ', dictionary, 2_000).round;
  const earth = submitClassic(apple, 'earth', dictionary, 4_000).round;
  assert.deepEqual(earth, { endsAt: 60_000, nextLetter: 'h', words: ['apple','earth'], score: 10 });
  assert.deepEqual(initial.words, []);
  assert.equal(initial.score, 0);
});

test('wrong starts and repeated words leave the score and chain unchanged', () => {
  const initial = startClassic(0, 'a');
  const apple = submitClassic(initial, 'apple', dictionary, 1).round;
  const wrongStart = submitClassic(apple, 'hat', dictionary, 2);
  assert.deepEqual(wrongStart.result, { accepted: false, reason: 'wrong-letter' });
  assert.equal(wrongStart.round, apple);
  const tea = ['earth','hat','tea'].reduce((round, word) => submitClassic(round, word, dictionary, 3).round, apple);
  assert.deepEqual(submitClassic(tea, 'APPLE', dictionary, 4), {
    round: tea, result: { accepted: false, reason: 'repeated' },
  });
});

test('a submission at the deadline cannot add points', () => {
  const round = startClassic(2_000, 'a');
  assert.deepEqual(submitClassic(round, 'apple', dictionary, 62_000), {
    round, result: { accepted: false, reason: 'expired' },
  });
});

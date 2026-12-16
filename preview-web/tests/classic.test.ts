import assert from 'node:assert/strict';
import test from 'node:test';
import { playClassicBot, secondsRemaining, startClassic, submitClassic } from '../src/game/classic.ts';

const dictionary = new Set(['apple', 'earth', 'hat', 'tea']);

test('a Classic round starts at 60 seconds and ends at a fixed deadline', () => {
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
  assert.deepEqual(earth, { endsAt: 60_000, nextLetter: 'h', words: ['apple','earth'], score: 5 });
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
  assert.equal(playClassicBot(apple,dictionary,62_000),apple);
  assert.deepEqual(submitClassic(round, 'apple', dictionary, 62_000), {
    round, result: { accepted: false, reason: 'expired' },
  });
});

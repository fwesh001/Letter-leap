import assert from 'node:assert/strict';
import test from 'node:test';
import { startSurvival, submitSurvival } from '../src/game/survival.ts';

const dictionary = new Set(['apple','earth','hat','tea','arc','cat','tap','pie','elk','kite','echo']);
const floors = ['apple','earth','hat','tea','arc','cat','tap','pie'];
const apply = (words: string[]) => words.reduce((run, word) => submitSurvival(run, word, dictionary).run, startSurvival('a'));

test('floor two length requirement is introduced after four accepted words', () => {
  const run = apply(floors.slice(0,4));
  assert.equal(run.floor, 2);
  assert.equal(run.wordsOnFloor, 0);
  assert.deepEqual(run.rule, {minimumLength:3});
});

test('floor three bans a letter without banning the required starting letter', () => {
  const run = apply(floors);
  assert.equal(run.floor, 3);
  assert.equal(run.nextLetter, 'e');
  assert.notEqual(run.rule.bannedLetter, 'e');
  assert.ok(run.rule.bannedLetter);
  assert.deepEqual(submitSurvival(run, 'earth', dictionary).result, {accepted:false,reason:'repeated'});
});

test('banned words cost a heart without changing the chain', () => {
  const run = apply(floors);
  const result = submitSurvival(run, 'ear', new Set([...dictionary,'ear']));
  assert.equal(result.run.hearts, 2);
  assert.deepEqual(result.result, {accepted:false,reason:'banned-letter'});
  assert.equal(result.run.words, run.words);
});

test('empty input costs nothing, and a depleted run cannot continue', () => {
  let run = startSurvival('a');
  assert.equal(submitSurvival(run, ' ', dictionary).run, run);
  for (let i=0;i<3;i++) run = submitSurvival(run, 'cat', dictionary).run;
  assert.equal(run.hearts, 0);
  assert.deepEqual(submitSurvival(run, 'apple', dictionary), {run,result:{accepted:false,reason:'ended'},advanced:false});
});

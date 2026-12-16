import assert from 'node:assert/strict';
import test from 'node:test';
import { playSurvivalBot, startSurvival, submitSurvival } from '../src/game/survival.ts';

const dictionary = new Set(['apple','earth','hat','tea','arc','cat','tap','pie','elk','kite','echo','owl','log','gap','pin','nut','tree']);
const advances = ['apple','hat','arc','tap','elk','echo','log','pin'];
const apply = (words: string[]) => words.reduce(
  (run, word) => playSurvivalBot(submitSurvival(run, word, dictionary).run, dictionary, ()=>0),
  startSurvival('a'),
);

test('four player turns, not bot words, introduce the next floor', () => {
  const run = apply(advances.slice(0,4));
  assert.equal(run.floor, 2);
  assert.equal(run.wordsOnFloor, 0);
  assert.equal(run.words.length,8);
  assert.deepEqual(run.rule, {minimumLength:3});
});

test('bot hands off the final letter and cannot play a banned word', () => {
  const run = apply(advances);
  assert.equal(run.floor, 3);
  assert.equal(run.rule.bannedLetter,'e');
  assert.equal(run.nextLetter,'t');
  assert.deepEqual(run.words.slice(-2),['pin','nut']);
  const result=submitSurvival(run,'tree',dictionary);
  assert.equal(result.run.hearts,2);
  assert.deepEqual(result.result,{accepted:false,reason:'banned-letter'});
});

test('a player cannot submit while the bot is thinking',()=>{
  const run=submitSurvival(startSurvival('a'),'apple',dictionary).run;
  const result=submitSurvival(run,'earth',dictionary);
  assert.equal(result.run,run);
  assert.deepEqual(result.result,{accepted:false,reason:'bot-turn'});
});

test('the same word cannot appear twice, even across player and bot turns',()=>{
  const after=apply(['apple','hat']);
  const result=submitSurvival(after,'apple',dictionary);
  assert.deepEqual(result.result,{accepted:false,reason:'repeated'});
  assert.equal(result.run.hearts,2);
  assert.deepEqual(result.run.words,['apple','earth','hat','tea']);
});

test('empty input costs nothing, and a depleted run cannot continue', () => {
  let run = startSurvival('a');
  assert.equal(submitSurvival(run, ' ', dictionary).run, run);
  for (let i=0;i<3;i++) run = submitSurvival(run, 'cat', dictionary).run;
  assert.equal(run.hearts, 0);
  assert.deepEqual(submitSurvival(run, 'apple', dictionary), {run,result:{accepted:false,reason:'ended'},advanced:false});
});

test('a stuck bot ends the run without taking a heart',()=>{
  const small=new Set(['apple']);
  const after=submitSurvival(startSurvival('a'),'apple',small).run;
  const ended=playSurvivalBot(after,small,()=>0);
  assert.equal(ended.botStuck,true);
  assert.equal(ended.hearts,3);
  assert.equal(ended.floor,1);
});

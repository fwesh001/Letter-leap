import test from 'node:test';
import assert from 'node:assert/strict';
import { awaitingBot, pickBotWord } from '../src/game/solo-bot.ts';

test('bot uses a new dictionary word and respects minimum and banned letters', () => {
  const context = {dictionary:new Set(['ear','eel','el','egg','earth','e-mail','pear']), requiredLetter:'e',
    minimumLength:3, usedWords:new Set(['eel']), bannedLetter:'a'};
  assert.equal(pickBotWord(context,()=>0),'egg');
  assert.equal(pickBotWord({...context,usedWords:new Set(['eel','egg'])},()=>0),undefined);
});

test('only an unfinished odd-numbered chain awaits a bot turn',()=>{
  assert.equal(awaitingBot([]),false);
  assert.equal(awaitingBot(['apple']),true);
  assert.equal(awaitingBot(['apple','earth']),false);
  assert.equal(awaitingBot(['apple'],true),false);
});

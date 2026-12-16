import assert from 'node:assert/strict';
import test from 'node:test';
import {endOnDisconnect, expireTurn, startMatch, submitMatch, TURN_MS} from '../src/game/multiplayer.ts';

const players=[{id:'a',name:'Ada'},{id:'b',name:'Bolu'}];
const dictionary=new Set(['apple','earth','hat','tea']);
test('score format ends after equal turns and reports highest score',()=>{
  let match=startMatch(players,'score',1,0);
  match=submitMatch(match,'a','apple',dictionary,1).match;
  match=submitMatch(match,'b','earth',dictionary,2).match;
  assert.equal(match.status,'finished');
  assert.deepEqual(match.winners,['a','b']);
  assert.deepEqual(match.players.map(p=>p.score),[5,5]);
});
test('score-mode timeout passes the turn without eliminating anyone',()=>{
  const match=expireTurn(startMatch(players,'score',2,0),TURN_MS);
  assert.equal(match.turn,1);
  assert.equal(match.turnsPlayed,1);
  assert.equal(match.players[0]?.active,true);
});
test('last-player-standing eliminates a timed-out player',()=>{
  const match=expireTurn(startMatch(players,'elimination',3,0),TURN_MS);
  assert.equal(match.status,'finished');
  assert.deepEqual(match.winners,['b']);
  assert.equal(match.players[0]?.active,false);
});
test('only the current player can extend the single shared chain',()=>{
  const match=startMatch(players,'score',2,0);
  assert.deepEqual(submitMatch(match,'b','apple',dictionary,1).result,{accepted:false,reason:'not-your-turn'});
  const first=submitMatch(match,'a','apple',dictionary,1).match;
  const wrong=submitMatch(first,'b','hat',dictionary,2);
  assert.equal(wrong.match,first);
  assert.deepEqual(wrong.result,{accepted:false,reason:'wrong-letter'});
});
test('late submissions cannot earn points, and disconnects finish with no winner',()=>{
  const match=startMatch(players,'score',2,0);
  assert.deepEqual(submitMatch(match,'a','apple',dictionary,TURN_MS).result,{accepted:false,reason:'expired'});
  assert.equal(endOnDisconnect(match).outcome,'disconnect');
  assert.deepEqual(endOnDisconnect(match).winners,[]);
});

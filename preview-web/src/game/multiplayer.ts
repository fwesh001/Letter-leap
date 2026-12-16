import { validateWord } from './word-rules.ts';
import type { WordResult } from './word-rules.ts';

export type MatchFormat = 'score' | 'elimination';
export const TURN_MS = 20_000;
interface Player { id: string; name: string; score: number; active: boolean }
export interface Match {
  format: MatchFormat;
  status: 'playing' | 'finished';
  players: Player[];
  turn: number;
  rounds: number;
  turnsPlayed: number;
  endsAt: number;
  nextLetter: string;
  words: { word: string; playerId: string }[];
  winners: string[];
  outcome?: 'score' | 'elimination' | 'disconnect';
}

export function startMatch(players: { id: string; name: string }[], format: MatchFormat, rounds: number, now: number): Match {
  return { format, status:'playing', players:players.map(p=>({...p,score:0,active:true})), turn:0, rounds,
    turnsPlayed:0, endsAt:now+TURN_MS, nextLetter:'a', words:[], winners:[] };
}

function advance(state: Match, now: number, timedOut: boolean): Match {
  const players = timedOut && state.format === 'elimination'
    ? state.players.map((p,i) => i === state.turn ? {...p,active:false} : p)
    : state.players;
  const turnsPlayed = state.turnsPlayed + 1;
  const active = players.filter(p=>p.active);
  const scoreMatchEnded = state.format === 'score' && turnsPlayed >= state.rounds * players.length;
  const eliminationEnded = state.format === 'elimination' && active.length <= 1;
  if (scoreMatchEnded || eliminationEnded) {
    const high = Math.max(...players.map(p=>p.score));
    const winners = scoreMatchEnded ? players.filter(p=>p.score===high).map(p=>p.id) : active.map(p=>p.id);
    return {...state, players, turnsPlayed, status:'finished', winners, outcome:state.format};
  }
  let turn = state.turn;
  do { turn = (turn+1) % players.length; } while (!players[turn]?.active);
  return {...state, players, turnsPlayed, turn, endsAt:now+TURN_MS};
}

export function expireTurn(state: Match, now: number): Match {
  return state.status === 'playing' && now >= state.endsAt ? advance(state,now,true) : state;
}

export function submitMatch(state: Match, playerId: string, word: string, dictionary: ReadonlySet<string>, now: number):
  { match: Match; result: WordResult | { accepted:false; reason:'not-your-turn' | 'expired' | 'finished' } } {
  if (state.status !== 'playing') return {match:state,result:{accepted:false,reason:'finished'}};
  if (now >= state.endsAt) return {match:expireTurn(state,now),result:{accepted:false,reason:'expired'}};
  if (state.players[state.turn]?.id !== playerId) return {match:state,result:{accepted:false,reason:'not-your-turn'}};
  const result = validateWord(word,{dictionary,minimumLength:2,requiredLetter:state.nextLetter,usedWords:new Set(state.words.map(w=>w.word))});
  if (!result.accepted) return {match:state,result};
  const players = state.players.map(p=>p.id===playerId?{...p,score:p.score+result.word.length}:p);
  const next = {...state,players,nextLetter:result.nextLetter,words:[...state.words,{word:result.word,playerId}]};
  return {match:advance(next,now,false),result};
}

export function endOnDisconnect(state: Match): Match {
  return state.status==='playing' ? {...state,status:'finished',winners:[],outcome:'disconnect'} : state;
}

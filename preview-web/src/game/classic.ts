import { normalizeWord, validateWord } from './word-rules.ts';
import { awaitingBot, pickBotWord } from './solo-bot.ts';
import type { WordResult } from './word-rules.ts';

export const CLASSIC_DURATION_MS = 60_000;
export const CLASSIC_MINIMUM_LENGTH = 2;

export interface ClassicRound {
  readonly endsAt: number;
  readonly nextLetter: string;
  readonly words: readonly string[];
  readonly score: number;
  readonly botStuck?: boolean;
}

export function startClassic(now: number, openingLetter: string): ClassicRound {
  return { endsAt: now + CLASSIC_DURATION_MS, nextLetter: normalizeWord(openingLetter), words: [], score: 0 };
}

export function secondsRemaining(round: ClassicRound, now: number): number {
  return Math.max(0, Math.ceil((round.endsAt - now) / 1000));
}

export function submitClassic(
  round: ClassicRound,
  word: string,
  dictionary: ReadonlySet<string>,
  now: number,
): { round: ClassicRound; result: WordResult | { accepted: false; reason: 'expired' | 'bot-turn' | 'ended' } } {
  if (now >= round.endsAt) return { round, result: { accepted: false, reason: 'expired' } };
  if (round.botStuck) return { round, result: { accepted: false, reason: 'ended' } };
  if (awaitingBot(round.words)) return { round, result: { accepted: false, reason: 'bot-turn' } };
  const result = validateWord(word, {
    requiredLetter: round.nextLetter,
    minimumLength: CLASSIC_MINIMUM_LENGTH,
    dictionary,
    usedWords: new Set(round.words),
  });
  if (!result.accepted) return { round, result };
  return {
    result,
    round: { ...round, words: [...round.words, result.word], score: round.score + result.word.length, nextLetter: result.nextLetter },
  };
}

export function playClassicBot(
  round: ClassicRound, dictionary: ReadonlySet<string>, now: number, random?: () => number,
): ClassicRound {
  if (now >= round.endsAt || !awaitingBot(round.words, round.botStuck)) return round;
  const word = pickBotWord({
    dictionary, requiredLetter: round.nextLetter, minimumLength: CLASSIC_MINIMUM_LENGTH,
    usedWords: new Set(round.words),
  }, random);
  if (!word) return { ...round, botStuck: true };
  return { ...round, words: [...round.words, word], nextLetter: word.slice(-1) };
}

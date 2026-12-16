import { normalizeWord, validateWord } from './word-rules.ts';
import { awaitingBot, pickBotWord } from './solo-bot.ts';
import type { WordResult } from './word-rules.ts';

export const CLASSIC_DIFFICULTIES = {
  easy: { label: 'Easy', seconds: 60, minimumLength: 2, bonusSeconds: 10 },
  medium: { label: 'Medium', seconds: 40, minimumLength: 3, bonusSeconds: 5 },
  hard: { label: 'Hard', seconds: 30, minimumLength: 4, bonusSeconds: 5 },
} as const;

export type ClassicDifficulty = keyof typeof CLASSIC_DIFFICULTIES;

const rareTokens = ['q', 'x', 'u', 'z', 'v', 'w', 'y', 'leap', 'letter'];
const streakBonus = (streak: number) =>
  streak >= 15 ? 10 : streak >= 10 ? 7 : streak === 7 ? 5 : streak === 5 ? 3 : streak === 3 ? 1 : 0;

export function classicMinimumLength(round: ClassicRound): number {
  return CLASSIC_DIFFICULTIES[round.difficulty].minimumLength + Math.floor(round.words.length / 10);
}

export interface ClassicRound {
  readonly difficulty: ClassicDifficulty;
  readonly streak: number;
  readonly endsAt: number;
  readonly nextLetter: string;
  readonly words: readonly string[];
  readonly score: number;
  readonly botStuck?: boolean;
}

export function startClassic(now: number, openingLetter: string, difficulty: ClassicDifficulty = 'easy'): ClassicRound {
  return { difficulty, streak: 0, endsAt: now + CLASSIC_DIFFICULTIES[difficulty].seconds * 1000, nextLetter: normalizeWord(openingLetter), words: [], score: 0 };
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
    minimumLength: classicMinimumLength(round),
    dictionary,
    usedWords: new Set(round.words),
  });
  if (!result.accepted) return { round: round.streak ? { ...round, streak: 0 } : round, result };
  const streak = round.streak + 1;
  const rareBonus = rareTokens.some(token => result.word.includes(token)) ? 2 : 0;
  const longBonus = result.word.length >= 12 ? 3 : 0;
  return {
    result,
    round: {
      ...round, streak,
      endsAt: round.endsAt + CLASSIC_DIFFICULTIES[round.difficulty].bonusSeconds * 1000,
      words: [...round.words, result.word],
      score: round.score + result.word.length + rareBonus + longBonus + streakBonus(streak),
      nextLetter: result.nextLetter,
    },
  };
}

export function playClassicBot(
  round: ClassicRound, dictionary: ReadonlySet<string>, now: number, random?: () => number,
): ClassicRound {
  if (now >= round.endsAt || !awaitingBot(round.words, round.botStuck)) return round;
  const word = pickBotWord({
    dictionary, requiredLetter: round.nextLetter, minimumLength: classicMinimumLength(round),
    usedWords: new Set(round.words),
  }, random);
  if (!word) return { ...round, botStuck: true };
  return { ...round, words: [...round.words, word], nextLetter: word.slice(-1) };
}

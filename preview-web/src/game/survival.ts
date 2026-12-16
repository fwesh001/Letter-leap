import { normalizeWord, validateWord } from './word-rules.ts';
import { awaitingBot, pickBotWord } from './solo-bot.ts';
import type { WordResult } from './word-rules.ts';

export const wordsPerSurvivalFloor = 10;
export const maxSurvivalHearts = 3;
export const SURVIVAL_BOT_DELAY_MS = 3000;
const STARTING_FLOOR = 3; // The legacy Endurance Run launches at Medium.
const INITIAL_TOKENS = 2;
const CORRUPTION_POOL = 'aeionrst';
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';

export interface SurvivalRun {
  readonly hearts: number;
  readonly floor: number;
  readonly exchanges: number;
  readonly perfectStreak: number;
  readonly tokens: number;
  readonly tokensUsed: number;
  readonly corruption?: { readonly letter: string; readonly remaining: number };
  readonly nextLetter: string;
  readonly words: readonly string[];
  readonly botStuck?: boolean;
}

function choose(letters: string, random: () => number) {
  return letters[Math.floor(random() * letters.length)]!;
}

export function startSurvival(openingLetter?: string, random = Math.random): SurvivalRun {
  return {
    hearts: maxSurvivalHearts, floor: STARTING_FLOOR, exchanges: 0, perfectStreak: 0,
    tokens: INITIAL_TOKENS, tokensUsed: 0,
    nextLetter: openingLetter ? normalizeWord(openingLetter) : choose(ALPHABET, random),
    words: [],
  };
}

function advance(run: SurvivalRun, random: () => number): SurvivalRun {
  const exchanges = run.exchanges + 1;
  const remaining = (run.corruption?.remaining ?? 0) - 1;
  const corruption = exchanges % 15 === 0
    ? { letter: choose(CORRUPTION_POOL, random), remaining: 5 }
    : run.corruption && remaining > 0 ? { ...run.corruption, remaining } : undefined;
  return { ...run, exchanges, floor: STARTING_FLOOR + Math.floor(exchanges / wordsPerSurvivalFloor), corruption };
}

function finished(run: SurvivalRun) { return run.hearts === 0 || run.botStuck; }

export function spendSurvivalToken(run: SurvivalRun, action: 'reset' | 'skip', random = Math.random): SurvivalRun {
  if (finished(run) || awaitingBot(run.words) || run.tokens === 0) return run;
  const spent = { ...run, tokens: run.tokens - 1, tokensUsed: run.tokensUsed + 1 };
  if (action === 'reset') return { ...spent, nextLetter: choose(ALPHABET.replace(run.nextLetter, ''), random) };
  // Safe skip counts towards the floor and corruption clock without adding a word or handing off to the bot.
  return advance({ ...spent, perfectStreak: 0 }, random);
}

export function submitSurvival(
  run: SurvivalRun, word: string, dictionary: ReadonlySet<string>, random = Math.random,
): { run: SurvivalRun; result: WordResult | { accepted: false; reason: 'ended' | 'bot-turn' }; advanced: boolean } {
  if (finished(run)) return { run, result: { accepted: false, reason: 'ended' }, advanced: false };
  if (awaitingBot(run.words)) return { run, result: { accepted: false, reason: 'bot-turn' }, advanced: false };
  const result = validateWord(word, {
    requiredLetter: run.nextLetter, usedWords: new Set(run.words), dictionary,
    minimumLength: run.floor, bannedLetter: run.corruption?.letter,
  });
  if (!result.accepted) {
    return { run: { ...run, hearts: run.hearts - 1, perfectStreak: 0 }, result, advanced: false };
  }

  const perfectStreak = run.perfectStreak + 1;
  const earnedToken = (result.word.match(/[qxuzvwy]/g)?.length ?? 0) >= 2;
  const next = advance({
    ...run,
    perfectStreak,
    hearts: Math.min(maxSurvivalHearts, run.hearts + Number(perfectStreak % 15 === 0)),
    tokens: run.tokens + Number(earnedToken), nextLetter: result.nextLetter, words: [...run.words, result.word],
  }, random);
  return { run: next, result, advanced: next.floor !== run.floor };
}

export function playSurvivalBot(run: SurvivalRun, dictionary: ReadonlySet<string>, random = Math.random): SurvivalRun {
  if (finished(run) || !awaitingBot(run.words)) return run;
  const base = { dictionary, requiredLetter: run.nextLetter, usedWords: new Set(run.words), minimumLength: run.floor };
  const extra = Math.min(2, Math.floor((run.floor - STARTING_FLOOR) / 2));
  const safe = { ...base, bannedLetter: run.corruption?.letter };
  // Like the original, prefer safe and longer words, but don't forfeit if only a basic reply exists.
  const preferred = pickBotWord({ ...safe, minimumLength: run.floor + extra }, random)
    ?? (extra > 0 ? pickBotWord(safe, random) : undefined);
  const word = preferred ?? (run.corruption
    ? (extra > 0 ? pickBotWord({ ...base, minimumLength: run.floor + extra }, random) : undefined) ?? pickBotWord(base, random)
    : undefined);
  if (!word) return { ...run, botStuck: true };
  return advance({ ...run, words: [...run.words, word], nextLetter: word.slice(-1) }, random);
}

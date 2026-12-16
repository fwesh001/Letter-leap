import type { WordContext } from './word-rules.ts';

export const BOT_DELAY_MS = 900;
const indexes = new WeakMap<ReadonlySet<string>, Map<string, string[]>>();

export function awaitingBot(words: readonly string[], botStuck = false): boolean {
  return !botStuck && words.length % 2 === 1;
}

export function pickBotWord(
  { dictionary, requiredLetter, minimumLength, usedWords, bannedLetter }: WordContext,
  random: () => number = Math.random,
): string | undefined {
  let index = indexes.get(dictionary);
  if (!index) {
    index = new Map();
    for (const word of dictionary) {
      if (!/^[a-z]+$/.test(word) || word.length > 64) continue;
      const first = word[0]!;
      const words = index.get(first) ?? [];
      words.push(word);
      index.set(first, words);
    }
    indexes.set(dictionary, index);
  }
  const candidates = (index.get(requiredLetter) ?? []).filter(word =>
    word.length >= minimumLength && !usedWords.has(word) && (!bannedLetter || !word.includes(bannedLetter)),
  );
  return candidates[Math.floor(random() * candidates.length)];
}

export interface WordContext {
  readonly requiredLetter: string;
  readonly minimumLength: number;
  readonly dictionary: ReadonlySet<string>;
  readonly usedWords: ReadonlySet<string>;
  readonly bannedLetter?: string;
}

type Rejection = 'empty' | 'repeated' | 'too-short' | 'wrong-letter' | 'not-in-dictionary' | 'banned-letter';
export type WordResult =
  | { readonly accepted: false; readonly reason: Rejection }
  | { readonly accepted: true; readonly word: string; readonly nextLetter: string };

export function normalizeWord(value: string): string {
  return value.trim().toLowerCase();
}

export function createDictionary(text: string): ReadonlySet<string> {
  return new Set(text.split(/\r?\n/).map(normalizeWord).filter(Boolean));
}

// Dictionary and used words use the same normalized representation.
export function validateWord(input: string, context: WordContext): WordResult {
  const word = normalizeWord(input);
  const required = normalizeWord(context.requiredLetter);
  const banned = normalizeWord(context.bannedLetter ?? '');
  if (!word) return { accepted: false, reason: 'empty' };
  if (context.usedWords.has(word)) return { accepted: false, reason: 'repeated' };
  if (word.length < context.minimumLength) return { accepted: false, reason: 'too-short' };
  if (required && !word.startsWith(required)) return { accepted: false, reason: 'wrong-letter' };
  if (!context.dictionary.has(word)) return { accepted: false, reason: 'not-in-dictionary' };
  if (banned && word.includes(banned)) return { accepted: false, reason: 'banned-letter' };
  return { accepted: true, word, nextLetter: word.slice(-1) };
}

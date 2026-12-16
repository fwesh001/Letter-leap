import { normalizeWord, validateWord } from './word-rules.ts';
import type { WordResult } from './word-rules.ts';

const WORDS_PER_FLOOR = 4;
const INITIAL_HEARTS = 3;
const BAN_ROTATION = ['e', 'a', 'i', 'o', 'r', 's', 't'] as const;

export interface FloorRule {
  readonly minimumLength: number;
  readonly bannedLetter?: string;
}

export interface SurvivalRun {
  readonly hearts: number;
  readonly floor: number;
  readonly wordsOnFloor: number;
  readonly rule: FloorRule;
  readonly nextLetter: string;
  readonly words: readonly string[];
}

function floorRule(floor: number, nextLetter: string): FloorRule {
  const minimumLength = Math.min(2 + Math.floor(floor / 2), 5);
  if (floor === 1 || floor === 2) return { minimumLength };
  const index = (floor - 3) % BAN_ROTATION.length;
  const first = BAN_ROTATION[index]!;
  const bannedLetter = first === nextLetter ? BAN_ROTATION[(index + 1) % BAN_ROTATION.length]! : first;
  return { minimumLength, bannedLetter };
}

export function startSurvival(openingLetter: string): SurvivalRun {
  const nextLetter = normalizeWord(openingLetter);
  return { hearts: INITIAL_HEARTS, floor: 1, wordsOnFloor: 0, rule: floorRule(1, nextLetter), nextLetter, words: [] };
}

export function submitSurvival(
  run: SurvivalRun, word: string, dictionary: ReadonlySet<string>,
): { run: SurvivalRun; result: WordResult | { accepted: false; reason: 'ended' }; advanced: boolean } {
  if (run.hearts === 0) return { run, result: { accepted: false, reason: 'ended' }, advanced: false };
  const result = validateWord(word, {
    requiredLetter: run.nextLetter,
    usedWords: new Set(run.words),
    dictionary,
    ...run.rule,
  });
  if (!result.accepted) {
    const next = result.reason === 'empty' ? run : { ...run, hearts: run.hearts - 1 };
    return { run: next, result, advanced: false };
  }

  const advanced = run.wordsOnFloor + 1 === WORDS_PER_FLOOR;
  const floor = run.floor + Number(advanced);
  return {
    advanced,
    result,
    run: {
      ...run,
      floor,
      wordsOnFloor: advanced ? 0 : run.wordsOnFloor + 1,
      rule: advanced ? floorRule(floor, result.nextLetter) : run.rule,
      nextLetter: result.nextLetter,
      words: [...run.words, result.word],
    },
  };
}

export const wordsPerSurvivalFloor = WORDS_PER_FLOOR;

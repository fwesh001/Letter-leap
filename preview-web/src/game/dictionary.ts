import dictionaryUrl from '../../../frontend/data/words.txt?url';
import { createDictionary } from './word-rules.ts';

let pending: Promise<ReadonlySet<string>> | undefined;

export function loadGameDictionary(): Promise<ReadonlySet<string>> {
  pending ??= fetch(dictionaryUrl).then(async (response) => {
    if (!response.ok) throw new Error('Dictionary unavailable');
    const dictionary = createDictionary(await response.text());
    if (!dictionary.has('apple') || !dictionary.has('earth')) throw new Error('Dictionary unavailable');
    return dictionary;
  }).catch((error: unknown) => {
    pending = undefined;
    throw error;
  });
  return pending;
}

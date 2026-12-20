export const metrics = ['classic.easy', 'classic.medium', 'classic.hard', 'survival.floor'] as const;
export type Metric = typeof metrics[number];
export type Bests = Partial<Record<Metric, number>>;
export type ProgressStorage = Pick<Storage, 'getItem' | 'setItem'>;

const legacyKeys: Record<Metric, string> = {
  'classic.easy': 'letter-leap-preview.classic-best.easy',
  'classic.medium': 'letter-leap-preview.classic-best.medium',
  'classic.hard': 'letter-leap-preview.classic-best.hard',
  'survival.floor': 'letter-leap-preview.survival-best.v2',
};

export function isMetric(value: unknown): value is Metric {
  return metrics.some(metric => metric === value);
}

export function validBest(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= 1_000_000;
}

export function mergeBests(...sources: Bests[]): Bests {
  const merged: Bests = {};
  for (const source of sources) for (const metric of metrics) {
    const score = source[metric];
    if (validBest(score) && score > (merged[metric] ?? 0)) merged[metric] = score;
  }
  return merged;
}

export function createBestStore(storage?: ProgressStorage) {
  const inMemory = new Map<string, Bests>();
  const keyFor = (owner: string, metric: Metric) => owner === 'guest'
    ? legacyKeys[metric] : `letter-leap-preview.account.${owner}.${metric}`;

  function read(owner: string): Bests {
    const persisted: Bests = {};
    for (const metric of metrics) {
      try {
        const value = Number(storage?.getItem(keyFor(owner, metric)));
        if (validBest(value)) persisted[metric] = value;
      } catch { /* This browser may disable storage. */ }
    }
    return mergeBests(inMemory.get(owner) ?? {}, persisted);
  }

  function save(owner: string, bests: Bests): Bests {
    const merged = mergeBests(read(owner), bests);
    inMemory.set(owner, merged);
    for (const metric of metrics) {
      const value = merged[metric];
      if (value !== undefined) {
        try { storage?.setItem(keyFor(owner, metric), String(value)); }
        catch { /* Keep using the in-memory record. */ }
      }
    }
    return merged;
  }

  return { read, save };
}

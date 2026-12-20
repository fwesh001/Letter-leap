import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { createBestStore, isMetric, validBest } from './bests.ts';
import type { Bests, Metric } from './bests.ts';
import { supabase } from './supabase.ts';

type Account = { id: string; email?: string };
type Sync = 'idle' | 'saving' | 'synced' | 'offline';
type Progress = {
  owner: string; account: Account | undefined; resolving: boolean; bests: Bests; sync: Sync;
  record: (owner: string, metric: Metric, value: number) => void;
  retry: () => void;
};
const ProgressContext = createContext<Progress | undefined>(undefined);

function browserStore() {
  try { return createBestStore(window.localStorage); }
  catch { return createBestStore(); }
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [store] = useState(browserStore);
  const [account, setAccount] = useState<Account>();
  const [resolving, setResolving] = useState(Boolean(supabase));
  const [revision, setRevision] = useState(0);
  const [syncState, setSync] = useState<{ owner: string; phase: Sync }>();
  const owner = account?.id ?? 'guest';
  const retry = useCallback(() => setRevision(n => n + 1), []);
  const [viewRevision, refreshView] = useState(0);

  const record = useCallback((owner: string, metric: Metric, value: number) => {
    if (!validBest(value) || value <= (store.read(owner)[metric] ?? 0)) return;
    store.save(owner, { [metric]: value });
    retry();
  }, [store, retry]);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      setAccount(user ? { id: user.id, email: user.email } : undefined);
      setResolving(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (owner === 'guest') return;
    // Another device may have improved a score while this tab was in the background.
    const onVisibility = () => { if (document.visibilityState === 'visible') retry(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', retry);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', retry);
    };
  }, [owner, retry]);

  useEffect(() => {
    const client = supabase;
    if (!client || owner === 'guest') return;
    const controller = new AbortController();
    const { signal } = controller;
    const phase = (state: Sync) => { if (!signal.aborted) setSync({ owner, phase: state }); };

    async function syncBests() {
      if (!client) return;
      phase('saving');
      const remote: Bests = {};
      const { data, error } = await client.from('letter_leap_bests').select('metric,value').eq('user_id', owner).abortSignal(signal);
      if (signal.aborted) return;
      if (error) throw error;
      for (const row of data ?? []) {
        if (isMetric(row.metric) && validBest(row.value)) remote[row.metric] = row.value;
      }
      const local = store.read(owner);
      // Keep downloaded records even if a later upload fails.
      store.save(owner, remote);
      refreshView(n => n + 1);
      for (const [metric, value] of Object.entries(local)) {
        if (!isMetric(metric) || !validBest(value) || value <= (remote[metric] ?? 0)) continue;
        if (signal.aborted) return;
        const { data: saved, error } = await client
          .rpc('letter_leap_record_best', { expected_user: owner, best_metric: metric, best_value: value }).abortSignal(signal);
        if (signal.aborted) return;
        if (error) throw error;
        if (!validBest(saved) || saved < value) throw new Error('Score was not confirmed.');
        if (saved > value) {
          store.save(owner, { [metric]: saved });
          refreshView(n => n + 1);
        }
      }
      phase('synced');
    }

    void syncBests().catch(() => phase('offline'));
    return () => controller.abort();
  }, [owner, revision, store]);

  const sync = syncState?.owner === owner ? syncState.phase : 'idle';
  // The store changes as results arrive; its snapshots are private to a single owner.
  const bests = useMemo(() => store.read(owner), [store, owner, revision, viewRevision]);
  return <ProgressContext.Provider value={{ account, resolving, owner, bests, sync, record, retry }}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
  const progress = useContext(ProgressContext);
  if (!progress) throw new Error('ProgressProvider is missing.');
  return progress;
}

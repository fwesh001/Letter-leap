import { createClient } from '@supabase/supabase-js';

function configuredClient() {
  const origin = import.meta.env.VITE_SUPABASE_URL?.trim();
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!origin || !key?.startsWith('sb_publishable_')) return undefined;
  try {
    const url = new URL(origin);
    if (url.protocol !== 'https:' || url.origin !== origin) return undefined;
    return createClient(origin, key, { auth: { flowType: 'pkce' } });
  } catch {
    return undefined;
  }
}

export const supabase = configuredClient();

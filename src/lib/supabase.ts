import { createClient } from '@supabase/supabase-js';

export function configuredSupabase(url?: string, key?: string) {
  if (!url?.trim() || !key?.trim()) return null;

  try {
    return createClient(url.trim(), key.trim());
  } catch {
    return null;
  }
}

export const supabase = configuredSupabase(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);

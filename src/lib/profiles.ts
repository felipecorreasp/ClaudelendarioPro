import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

export interface StudyProfileStats {
  current_streak: number;
  best_streak: number;
  weekly_study_minutes: number;
  last_active_date: string | null;
}

function metadataText(...values: unknown[]) {
  return values.find((value): value is string => typeof value === 'string' && value.trim().length > 0)?.trim() ?? null;
}

export async function ensureProfile(user: User) {
  if (!supabase) return null;
  const metadata = user.user_metadata;
  const displayName = metadataText(metadata.full_name, metadata.name);
  const avatarUrl = metadataText(metadata.avatar_url, metadata.picture);
  const { data, error } = await supabase.from('profiles').upsert({
    id: user.id,
    ...(displayName ? { display_name: displayName } : {}),
    ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
  }, { onConflict: 'id' }).select('id,friend_code').single();
  if (error) throw error;
  return data;
}

export async function syncStudyProfile(user: User, stats: StudyProfileStats) {
  if (!supabase) return;
  await ensureProfile(user);
  const { error } = await supabase.rpc('sync_study_activity', {
    p_current_streak: stats.current_streak,
    p_best_streak: stats.best_streak,
    p_weekly_study_minutes: stats.weekly_study_minutes,
    p_last_active_date: stats.last_active_date,
  });
  if (error) throw error;
}

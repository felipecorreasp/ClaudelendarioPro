import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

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

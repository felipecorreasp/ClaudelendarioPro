import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { ensureProfile } from '@/lib/profiles';
import { supabase } from '@/lib/supabase';

interface FriendIdentity {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
}

interface SharedFriendProgress extends FriendIdentity {
  current_streak: number;
  best_streak: number;
  weekly_study_minutes: number;
}

interface FriendshipRow {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: 'pending' | 'accepted';
}

interface FriendRelationship {
  id: string;
  profile: FriendIdentity;
}

export const progressAudiences = ['private', 'friends', 'followers'] as const;
export type ProgressAudience = (typeof progressAudiences)[number];

function errorMessage(error: unknown) {
  if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string') {
    return error.message;
  }
  return 'No se pudo completar la operación. Inténtalo nuevamente.';
}

export function useFriends(user: User) {
  const [friendCode, setFriendCode] = useState('');
  const [requests, setRequests] = useState<FriendRelationship[]>([]);
  const [friends, setFriends] = useState<FriendRelationship[]>([]);
  const [progress, setProgress] = useState<SharedFriendProgress[]>([]);
  const [audience, setAudience] = useState<ProgressAudience | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const lifecycle = useRef({ active: false, requestNumber: 0 });
  const workingRef = useRef(false);

  const refresh = useCallback(async () => {
    const current = lifecycle.current;
    const requestId = ++current.requestNumber;
    if (!supabase) { setLoading(false); return; }
    const client = supabase;
    setLoading(true);
    setProgress([]);
    setAudience(null);
    setError('');
    try {
      const profile = await ensureProfile(user);
      const [rows, directory, shared, preference] = await Promise.all([
        client.from('friendships').select('id,requester_id,addressee_id,status')
          .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
          .in('status', ['pending', 'accepted']).order('created_at', { ascending: false }),
        client.rpc('get_friend_directory'),
        client.rpc('get_shared_friend_progress'),
        client.from('friend_progress_sharing').select('audience').eq('user_id', user.id).maybeSingle(),
      ]);
      for (const result of [rows, directory, shared, preference]) {
        if (result.error) throw result.error;
      }
      if (!current.active || requestId !== current.requestNumber) return;

      const byId = new Map(((directory.data ?? []) as FriendIdentity[]).map((person) => [person.id, person]));
      const incoming: FriendRelationship[] = [];
      const accepted: FriendRelationship[] = [];
      for (const row of (rows.data ?? []) as FriendshipRow[]) {
        const otherId = row.addressee_id === user.id ? row.requester_id : row.addressee_id;
        const other = byId.get(otherId);
        if (!other) continue;
        if (row.status === 'accepted') accepted.push({ id: row.id, profile: other });
        if (row.status === 'pending' && row.addressee_id === user.id) incoming.push({ id: row.id, profile: other });
      }
      const currentAudience = preference.data?.audience;
      setFriendCode(profile?.friend_code ?? '');
      setRequests(incoming);
      setFriends(accepted);
      setProgress(((shared.data ?? []) as SharedFriendProgress[]).sort((first, second) =>
        second.weekly_study_minutes - first.weekly_study_minutes ||
        second.current_streak - first.current_streak ||
        (first.display_name ?? '').localeCompare(second.display_name ?? '', 'es')));
      setAudience(currentAudience === 'friends' || currentAudience === 'followers' ? currentAudience : 'private');
    } catch (loadError: unknown) {
      if (current.active && requestId === current.requestNumber) setError(errorMessage(loadError));
    } finally {
      if (current.active && requestId === current.requestNumber) setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const current = lifecycle.current;
    current.active = true;
    void refresh();
    const onFocus = () => { if (!workingRef.current) void refresh(); };
    window.addEventListener('focus', onFocus);
    return () => {
      current.active = false;
      current.requestNumber++;
      window.removeEventListener('focus', onFocus);
    };
  }, [refresh]);

  async function run(operation: (client: NonNullable<typeof supabase>) => Promise<string>) {
    if (!supabase || workingRef.current) return false;
    workingRef.current = true;
    setWorking(true);
    setError('');
    setNotice('');
    try {
      const message = await operation(supabase);
      if (lifecycle.current.active) {
        await refresh();
        if (lifecycle.current.active) setNotice(message);
      }
      return true;
    } catch (operationError: unknown) {
      if (lifecycle.current.active) setError(errorMessage(operationError));
      return false;
    } finally {
      workingRef.current = false;
      if (lifecycle.current.active) setWorking(false);
    }
  }

  function addFriend(code: string) {
    return run(async (client) => {
      const target_code = code.trim().toUpperCase();
      if (!target_code) throw new Error('Ingresa un código de amigo.');
      const { data, error: lookupError } = await client.rpc('find_profile_by_friend_code', { target_code });
      if (lookupError) throw lookupError;
      const match = (data as Pick<FriendIdentity, 'id' | 'display_name'>[] | null)?.[0];
      if (!match) throw new Error('No encontramos otra cuenta con ese código.');
      const { error: insertError } = await client.from('friendships').insert({ requester_id: user.id, addressee_id: match.id });
      if (insertError?.code === '23505') throw new Error('Ya existe un registro de amistad o solicitud con esta persona.');
      if (insertError) throw insertError;
      return 'Solicitud enviada' + (match.display_name ? ' a ' + match.display_name : '') + '.';
    });
  }

  function followByCode(code: string) {
    return run(async (client) => {
      const target_code = code.trim().toUpperCase();
      if (!target_code) throw new Error('Ingresa el código de la persona que quieres seguir.');
      const { data, error } = await client.rpc('follow_by_friend_code', { target_code });
      if (error) throw error;
      if (data !== true) throw new Error('No encontramos otra cuenta con ese código.');
      return 'Sigues a esta persona. Su progreso aparecerá si lo comparte con seguidores.';
    });
  }

  function respondToRequest(id: string, accept: boolean) {
    return run(async (client) => {
      const { data, error } = await client.rpc('respond_to_friend_request', { request_id: id, accept });
      if (error) throw error;
      if (data !== true) throw new Error('Esta solicitud ya no está pendiente.');
      return accept ? 'Solicitud aceptada.' : 'Solicitud rechazada.';
    });
  }

  function endFriendship(id: string) {
    return run(async (client) => {
      const { data, error } = await client.rpc('end_friendship', { friendship_id: id });
      if (error) throw error;
      if (data !== true) throw new Error('Esta amistad ya no está activa.');
      return 'Amistad eliminada.';
    });
  }

  function changeAudience(next: ProgressAudience) {
    return run(async (client) => {
      const { error } = await client.from('friend_progress_sharing')
        .upsert({ user_id: user.id, audience: next }, { onConflict: 'user_id' });
      if (error) throw error;
      return 'Preferencia de privacidad guardada.';
    });
  }

  return {
    friendCode, requests, friends, progress, audience, loading, working, error, notice,
    refresh, addFriend, followByCode, respondToRequest, endFriendship, changeAudience,
  };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { ensureProfile } from '@/lib/profiles';
import { supabase } from '@/lib/supabase';

export interface PublicFriendProfile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  current_streak: number;
  best_streak: number;
  weekly_study_minutes: number;
}

export interface IncomingFriendRequest {
  id: string;
  profile: Pick<PublicFriendProfile, 'id' | 'display_name' | 'avatar_url'>;
}

interface FriendshipRow {
  id: string;
  requester_id: string;
  addressee_id: string;
  created_at: string;
}

interface FriendCodeMatch {
  id: string;
  display_name: string | null;
}

function errorMessage(error: unknown) {
  if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string') {
    return error.message;
  }
  return 'No se pudo completar la operación. Inténtalo nuevamente.';
}

export function useFriends(user: User | null) {
  const [friendCode, setFriendCode] = useState('');
  const [requests, setRequests] = useState<IncomingFriendRequest[]>([]);
  const [friends, setFriends] = useState<PublicFriendProfile[]>([]);
  const [loading, setLoading] = useState(Boolean(user));
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const requestNumber = useRef(0);

  const refresh = useCallback(async () => {
    const requestId = ++requestNumber.current;
    if (!user || !supabase) {
      setFriendCode('');
      setRequests([]);
      setFriends([]);
      setLoading(false);
      return;
    }
    const client = supabase;
    setLoading(true);
    setError('');
    try {
      const profile = await ensureProfile(user);
      if (!profile) return;
      const [incomingResult, sentResult, acceptedResult] = await Promise.all([
        client.from('friendships').select('id,requester_id,addressee_id,created_at')
          .eq('addressee_id', user.id).eq('status', 'pending').order('created_at', { ascending: false }),
        client.from('friendships').select('id,requester_id,addressee_id,created_at')
          .eq('requester_id', user.id).eq('status', 'accepted'),
        client.from('friendships').select('id,requester_id,addressee_id,created_at')
          .eq('addressee_id', user.id).eq('status', 'accepted'),
      ]);
      if (incomingResult.error) throw incomingResult.error;
      if (sentResult.error) throw sentResult.error;
      if (acceptedResult.error) throw acceptedResult.error;

      const incoming = (incomingResult.data ?? []) as FriendshipRow[];
      const acceptedOutgoing = (sentResult.data ?? []) as FriendshipRow[];
      const acceptedIncoming = (acceptedResult.data ?? []) as FriendshipRow[];
      const friendIds = [...new Set([
        ...acceptedOutgoing.map((row) => row.addressee_id),
        ...acceptedIncoming.map((row) => row.requester_id),
      ])];
      const profileIds = [...new Set([...friendIds, ...incoming.map((row) => row.requester_id)])];
      let profiles: PublicFriendProfile[] = [];
      if (profileIds.length) {
        const { data, error: profileError } = await client.from('profiles')
          .select('id,display_name,avatar_url,current_streak,best_streak,weekly_study_minutes')
          .in('id', profileIds);
        if (profileError) throw profileError;
        profiles = (data ?? []) as PublicFriendProfile[];
      }
      if (requestId !== requestNumber.current) return;

      const byId = new Map(profiles.map((item) => [item.id, item]));
      setFriendCode(profile.friend_code ?? '');
      setRequests(incoming.flatMap((row) => {
        const requester = byId.get(row.requester_id);
        return requester ? [{ id: row.id, profile: requester }] : [];
      }));
      setFriends(friendIds.flatMap((id) => {
        const friend = byId.get(id);
        return friend ? [friend] : [];
      }).sort((first, second) =>
        second.weekly_study_minutes - first.weekly_study_minutes ||
        second.current_streak - first.current_streak ||
        (first.display_name ?? '').localeCompare(second.display_name ?? '', 'es'),
      ));
    } catch (loadError: unknown) {
      if (requestId === requestNumber.current) setError(errorMessage(loadError));
    } finally {
      if (requestId === requestNumber.current) setLoading(false);
    }
  }, [user]);

  useEffect(() => { void refresh(); }, [refresh]);

  const addFriend = async (code: string): Promise<boolean> => {
    if (!user || !supabase) return false;
    setWorking(true);
    setError('');
    setNotice('');
    try {
      const normalizedCode = code.trim().toUpperCase();
      if (!normalizedCode) {
        setError('Ingresa un código de amigo.');
        return false;
      }
      const { data, error: lookupError } = await supabase.rpc('find_profile_by_friend_code', {
        target_code: normalizedCode,
      });
      if (lookupError) throw lookupError;
      const match = (data as FriendCodeMatch[] | null)?.[0];
      if (!match) {
        setError('No encontramos una cuenta con ese código.');
        return false;
      }
      const { error: insertError } = await supabase.from('friendships').insert({
        requester_id: user.id,
        addressee_id: match.id,
      });
      if (insertError?.code === '23505') {
        setError('Ya existe una solicitud o amistad con esta persona.');
        return false;
      }
      if (insertError) throw insertError;
      setNotice('Solicitud enviada' + (match.display_name ? ' a ' + match.display_name : '') + '.');
      await refresh();
      return true;
    } catch (requestError: unknown) {
      setError(errorMessage(requestError));
      return false;
    } finally {
      setWorking(false);
    }
  };

  const respondToRequest = async (id: string, accept: boolean): Promise<boolean> => {
    if (!user || !supabase) return false;
    setWorking(true);
    setError('');
    setNotice('');
    try {
      const { data, error: responseError } = await supabase.rpc('respond_to_friend_request', {
        request_id: id,
        accept,
      });
      if (responseError) throw responseError;
      if (!data) {
        setError('Esta solicitud ya no está pendiente.');
        return false;
      }
      setNotice(accept ? 'Solicitud aceptada.' : 'Solicitud rechazada.');
      await refresh();
      return true;
    } catch (responseError: unknown) {
      setError(errorMessage(responseError));
      return false;
    } finally {
      setWorking(false);
    }
  };

  return { friendCode, requests, friends, loading, working, error, notice, refresh, addFriend, respondToRequest };
}

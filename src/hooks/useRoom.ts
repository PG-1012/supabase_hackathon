import { useEffect, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { ensureSession } from '../lib/auth';
import { errorMessage } from '../lib/errors';
import type { JoinResult, Player, Room, Take } from '../lib/types';

export interface RoomState {
  status: 'loading' | 'ready' | 'error';
  /** false while the Realtime connection is down (it retries on its own) */
  connected: boolean;
  error?: string;
  userId?: string;
  me?: JoinResult;
  room?: Room;
  takes: Take[];
  players: Player[];
}

function upsertById<T extends { id: string | number }>(list: T[], row: T): T[] {
  const i = list.findIndex((x) => x.id === row.id);
  if (i === -1) return [...list, row];
  const next = list.slice();
  next[i] = row;
  return next;
}

/**
 * Joins (player) or watches (screen) a room by code, loads it, and keeps
 * room / takes / players live via Supabase Realtime.
 */
export function useRoom(code: string, mode: 'player' | 'screen'): RoomState {
  const [state, setState] = useState<RoomState>({ status: 'loading', connected: true, takes: [], players: [] });

  useEffect(() => {
    let cancelled = false;
    let channel: RealtimeChannel | null = null;
    let resync: (() => void) | null = null;
    // Phones drop websockets when the screen locks: resync on wake-up.
    const onVisible = () => document.visibilityState === 'visible' && resync?.();
    document.addEventListener('visibilitychange', onVisible);
    setState({ status: 'loading', connected: true, takes: [], players: [] });

    (async () => {
      try {
        const userId = await ensureSession();
        const { data, error } = await supabase.rpc(mode === 'player' ? 'join_room' : 'watch_room', {
          p_code: code.toUpperCase(),
        });
        if (error) throw error;
        if (cancelled) return;
        const me = data as JoinResult;
        const roomId = me.room_id;

        const refetch = async () => {
          const [roomRes, takesRes, playersRes] = await Promise.all([
            supabase.from('rooms').select('*').eq('id', roomId).single(),
            supabase.from('takes').select('*').eq('room_id', roomId).order('created_at'),
            supabase.from('players').select('*').eq('room_id', roomId).order('joined_at'),
          ]);
          if (cancelled) return;
          const err = roomRes.error ?? takesRes.error ?? playersRes.error;
          if (err) throw err;
          setState({
            status: 'ready',
            connected: true,
            userId,
            me,
            room: roomRes.data as Room,
            takes: (takesRes.data ?? []) as Take[],
            players: (playersRes.data ?? []) as Player[],
          });
        };

        resync = () =>
          refetch().catch((e) => setState((s) => ({ ...s, status: 'error', error: errorMessage(e) })));

        channel = supabase
          .channel(`room:${roomId}:${mode}`)
          .on(
            'postgres_changes',
            { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
            (payload) => setState((s) => ({ ...s, room: payload.new as Room })),
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'takes', filter: `room_id=eq.${roomId}` },
            (payload) => {
              if (payload.eventType === 'DELETE') return;
              setState((s) => ({ ...s, takes: upsertById(s.takes, payload.new as Take) }));
            },
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'players', filter: `room_id=eq.${roomId}` },
            (payload) => {
              if (payload.eventType === 'DELETE') return;
              setState((s) => ({ ...s, players: upsertById(s.players, payload.new as Player) }));
            },
          )
          .subscribe((status) => {
            // (Re)load a full snapshot whenever the subscription is (re)established,
            // so nothing that happened before/between connections is missed.
            if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
              setState((st) => ({ ...st, connected: false }));
            }
            if (status === 'SUBSCRIBED') {
              resync?.();
            }
          });
      } catch (e) {
        if (!cancelled) setState({ status: 'error', connected: true, error: errorMessage(e), takes: [], players: [] });
      }
    })();

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      if (channel) supabase.removeChannel(channel);
    };
  }, [code, mode]);

  return state;
}

import { useEffect, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { ensureSession } from '../lib/auth';
import { errorMessage } from '../lib/errors';
import type { JoinResult, Player, Room, Take } from '../lib/types';

export interface RoomState {
  status: 'loading' | 'ready' | 'error';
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
  const [state, setState] = useState<RoomState>({ status: 'loading', takes: [], players: [] });

  useEffect(() => {
    let cancelled = false;
    let channel: RealtimeChannel | null = null;
    setState({ status: 'loading', takes: [], players: [] });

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
            userId,
            me,
            room: roomRes.data as Room,
            takes: (takesRes.data ?? []) as Take[],
            players: (playersRes.data ?? []) as Player[],
          });
        };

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
            if (status === 'SUBSCRIBED') {
              refetch().catch((e) =>
                setState((s) => ({ ...s, status: 'error', error: errorMessage(e) })),
              );
            }
          });
      } catch (e) {
        if (!cancelled) setState({ status: 'error', error: errorMessage(e), takes: [], players: [] });
      }
    })();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [code, mode]);

  return state;
}

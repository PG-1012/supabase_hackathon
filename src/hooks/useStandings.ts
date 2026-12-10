import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { LeaderboardRow, TakeResult } from '../lib/types';

export interface Award {
  nickname: string;
  points: number;
  detail?: string;
}

export interface Standings {
  rows: LeaderboardRow[]; // sorted by total, best first
  roomReader?: Award; // most guesser points
  hottestTake?: Award; // most author points (+ their best take)
  revealedCount: number;
}

const empty: Standings = { rows: [], revealedCount: 0 };

function top<T>(list: T[], score: (x: T) => number): T | undefined {
  let best: T | undefined;
  for (const x of list) if (score(x) > 0 && (!best || score(x) > score(best))) best = x;
  return best;
}

/**
 * Loads the room's leaderboard + revealed take results. `refreshKey` should
 * change whenever scores could have changed (a reveal, a new player): it is
 * driven by Realtime events from useRoom, so there's no polling.
 */
export function useStandings(roomId: string | undefined, refreshKey: string): Standings {
  const [standings, setStandings] = useState<Standings>(empty);

  useEffect(() => {
    if (!roomId) return;
    let cancelled = false;
    Promise.all([
      supabase.from('leaderboard').select('*').eq('room_id', roomId),
      supabase.from('take_results').select('*').eq('room_id', roomId),
    ]).then(([lb, tr]) => {
      if (cancelled || lb.error || tr.error) return;
      const rows = ((lb.data ?? []) as LeaderboardRow[]).sort(
        (a, b) => b.total_points - a.total_points || a.nickname.localeCompare(b.nickname),
      );
      const results = (tr.data ?? []) as TakeResult[];

      const reader = top(rows, (r) => r.guesser_points);
      const author = top(rows, (r) => r.author_points);
      const bestTake = author
        ? results
            .filter((t) => t.author_id === author.player_id && t.author_points != null)
            .sort((a, b) => (b.author_points ?? 0) - (a.author_points ?? 0))[0]
        : undefined;

      setStandings({
        rows,
        revealedCount: results.length,
        roomReader: reader && { nickname: reader.nickname, points: reader.guesser_points },
        hottestTake: author && {
          nickname: author.nickname,
          points: author.author_points,
          detail: bestTake ? `“${bestTake.text}” · ${bestTake.agree_pct}% agreed` : undefined,
        },
      });
    });
    return () => {
      cancelled = true;
    };
  }, [roomId, refreshKey]);

  return standings;
}

/** A key that changes whenever scores might have changed. */
export function standingsKey(phase: string | undefined, takeId: number | null | undefined, playerCount: number) {
  return `${phase}:${takeId}:${playerCount}`;
}

export type Phase = 'lobby' | 'voting' | 'reveal';

export interface Room {
  id: string;
  code: string;
  host_id: string;
  current_take_id: number | null;
  phase: Phase;
  created_at: string;
}

export interface Player {
  id: string;
  room_id: string;
  nickname: string;
  joined_at: string;
}

export interface Take {
  id: number;
  room_id: string;
  author_id: string | null;
  text: string;
  vote_count: number;
  revealed_at: string | null;
  created_at: string;
}

export interface Vote {
  player_id: string;
  take_id: number;
  agrees: boolean;
  guess_pct: number;
}

export interface TakeResult {
  take_id: number;
  room_id: string;
  text: string;
  author_id: string | null;
  author_nickname: string | null;
  total_votes: number;
  agree_votes: number;
  agree_pct: number | null;
  author_points: number | null;
  revealed_at: string;
}

export interface LeaderboardRow {
  room_id: string;
  player_id: string;
  nickname: string;
  guesser_points: number;
  author_points: number;
  total_points: number;
}

export interface JoinResult {
  room_id: string;
  code: string;
  nickname?: string;
  is_host: boolean;
}

export const MAX_TAKE_LENGTH = 120;

export function guesserPoints(guessPct: number, agreePct: number) {
  return 100 - Math.abs(guessPct - agreePct);
}

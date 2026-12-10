import type { Standings } from '../hooks/useStandings';
import { Card } from './ui';

export default function PhoneStandings({ standings, userId }: { standings: Standings; userId: string }) {
  if (standings.revealedCount === 0) return null;
  const { rows, roomReader, hottestTake } = standings;

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="headline flex items-baseline justify-between text-3xl uppercase">
        Leaderboard
        <span className="text-sm font-bold text-muted">total points</span>
      </h2>

      <ol className="flex flex-col gap-1.5">
        {rows.map((r, i) => {
          const me = r.player_id === userId;
          return (
            <li
              key={r.player_id}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 ${
                me ? 'bg-agree text-ink' : i === 0 ? 'bg-flame text-ink' : 'bg-panel-2'
              }`}
            >
              <span className="w-7 text-center font-mono font-bold tabular-nums">{i === 0 ? '👑' : i + 1}</span>
              <span className="flex-1 truncate font-bold">
                {r.nickname}
                {me && <span className="ml-1 font-mono text-xs">(YOU)</span>}
              </span>
              <span className="text-right font-mono text-[10px] leading-tight opacity-70 tabular-nums">
                🎯 {r.guesser_points}
                <br />
                🔥 {r.author_points}
              </span>
              <span className="headline w-14 text-right text-2xl tabular-nums">{r.total_points}</span>
            </li>
          );
        })}
      </ol>

      <div className="grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-2xl bg-panel-2 p-3">
          <p className="font-mono font-bold uppercase tracking-[0.2em] text-muted">🎯 Room Reader</p>
          <p className="mt-1 truncate font-extrabold">{roomReader?.nickname ?? 'Up for grabs'}</p>
          {roomReader && <p className="font-bold text-ember">{roomReader.points} pts</p>}
        </div>
        <div className="rounded-2xl bg-panel-2 p-3">
          <p className="font-mono font-bold uppercase tracking-[0.2em] text-muted">🔥 Hottest Take</p>
          <p className="mt-1 truncate font-extrabold">{hottestTake?.nickname ?? 'Up for grabs'}</p>
          {hottestTake && <p className="font-bold text-ember">{hottestTake.points} pts</p>}
        </div>
      </div>
      <p className="text-center text-xs text-muted">🎯 guessing the room · 🔥 writing takes that split it</p>
    </Card>
  );
}

import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { guesserPoints, type Take, type TakeResult, type Vote } from '../lib/types';
import { Card } from './ui';

export default function RevealPanel({ take, userId }: { take: Take; userId: string }) {
  const [result, setResult] = useState<TakeResult | null>(null);
  const [myVote, setMyVote] = useState<Vote | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      supabase.from('take_results').select('*').eq('take_id', take.id).maybeSingle(),
      supabase.from('votes').select('*').eq('take_id', take.id).eq('player_id', userId).maybeSingle(),
    ]).then(([r, v]) => {
      if (cancelled) return;
      setResult((r.data as TakeResult) ?? null);
      setMyVote((v.data as Vote) ?? null);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [take.id, userId]);

  if (!loaded) return <Card className="text-center text-muted">Counting the votes…</Card>;

  const pct = result?.agree_pct;
  const isMine = take.author_id === userId;

  return (
    <Card className="flex flex-col gap-4 text-center">
      {pct == null ? (
        <p className="text-2xl font-extrabold">Nobody voted 🦗</p>
      ) : (
        <>
          <p className="text-7xl font-extrabold tabular-nums text-fire">{pct}%</p>
          <p className="-mt-2 text-lg font-bold text-muted">
            agree · {result!.total_votes} {result!.total_votes === 1 ? 'vote' : 'votes'}
          </p>
          <div className="h-5 overflow-hidden rounded-full bg-disagree/30">
            <div className="h-full rounded-full bg-agree transition-[width] duration-1000" style={{ width: `${pct}%` }} />
          </div>
        </>
      )}

      <p className="text-muted">
        written by{' '}
        <span className="font-extrabold text-white">
          {take.author_id ? (result?.author_nickname ?? 'a mystery guest') : 'the 🔥 house'}
        </span>
      </p>

      {pct != null && myVote && (
        <div className="rounded-2xl bg-panel-2 p-4">
          <p className="text-sm font-bold uppercase tracking-widest text-muted">Your read</p>
          <p className="text-4xl font-extrabold text-ember">+{guesserPoints(myVote.guess_pct, pct)}</p>
          <p className="text-sm text-muted">
            You guessed {myVote.guess_pct}% · off by {Math.abs(myVote.guess_pct - pct)}
          </p>
        </div>
      )}
      {pct != null && !myVote && <p className="text-muted">You sat this one out.</p>}

      {isMine && result?.author_points != null && (
        <div className="rounded-2xl bg-flame/15 p-4">
          <p className="text-sm font-bold uppercase tracking-widest text-flame">Your take!</p>
          <p className="text-4xl font-extrabold text-flame">+{result.author_points} pts</p>
          <p className="text-sm text-muted">Split the room 50/50 for max points.</p>
        </div>
      )}
    </Card>
  );
}

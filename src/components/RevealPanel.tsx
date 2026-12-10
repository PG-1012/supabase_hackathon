import { useEffect, useState } from 'react';
import { buzz } from '../lib/buzz';
import { supabase } from '../lib/supabase';
import { guesserPoints, type Take, type TakeResult, type Vote } from '../lib/types';
import { Card } from './ui';
import RevealBar from './RevealBar';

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
      buzz(60);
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
        <p className="headline text-4xl uppercase">Nobody voted</p>
      ) : (
        <>
          <RevealBar pct={pct} delay={300} duration={1600} />
          <p className="text-sm font-bold text-muted">
            {result!.total_votes} {result!.total_votes === 1 ? 'vote' : 'votes'}
          </p>
        </>
      )}

      <p className="text-muted">
        written by{' '}
        <span className="headline text-xl text-agree uppercase">
          {take.author_id ? (result?.author_nickname ?? 'a mystery guest') : 'the 🔥 house'}
        </span>
      </p>

      {pct != null && myVote && (
        <div className="animate-pop rounded-2xl border border-line p-4">
          <p className="text-sm font-mono font-bold uppercase tracking-[0.2em] text-muted">Your read</p>
          <p className="headline text-6xl text-paper">+{guesserPoints(myVote.guess_pct, pct)}</p>
          <p className="text-sm text-muted">
            You guessed {myVote.guess_pct}% · off by {Math.abs(myVote.guess_pct - pct)}
          </p>
        </div>
      )}
      {pct != null && !myVote && <p className="text-muted">You sat this one out.</p>}

      {isMine && result?.author_points != null && (
        <div className="animate-pop rounded-2xl bg-flame p-4 text-ink">
          <p className="text-sm font-mono font-bold uppercase tracking-[0.2em] ">Your take!</p>
          <p className="headline text-6xl">+{result.author_points}</p>
          <p className="text-sm font-semibold">Split the room 50/50 for max points.</p>
        </div>
      )}
    </Card>
  );
}

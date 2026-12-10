import { useEffect, useState } from 'react';
import { buzz } from '../lib/buzz';
import { supabase } from '../lib/supabase';
import { errorMessage } from '../lib/errors';
import type { Take, Vote } from '../lib/types';
import { Button, Card, ErrorNote, Kicker } from './ui';

interface Props {
  take: Take;
  userId: string;
  playerCount: number;
}

export default function VotePanel({ take, userId, playerCount }: Props) {
  const [myVote, setMyVote] = useState<Vote | null | undefined>(undefined);
  const [agrees, setAgrees] = useState<boolean | null>(null);
  const [guess, setGuess] = useState(50);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase
      .from('votes')
      .select('*')
      .eq('take_id', take.id)
      .eq('player_id', userId)
      .maybeSingle()
      .then(({ data }) => setMyVote((data as Vote) ?? null));
  }, [take.id, userId]);

  async function submit() {
    if (agrees === null) return;
    setSaving(true);
    setError('');
    const vote: Vote = { player_id: userId, take_id: take.id, agrees, guess_pct: guess };
    const { error } = await supabase.from('votes').insert(vote);
    setSaving(false);
    // 23505 = already voted on this take (e.g. double tap); treat as locked in.
    if (error && error.code !== '23505') return setError(errorMessage(error));
    buzz(40);
    setMyVote(vote);
  }

  const counter = (
    <div className="flex items-center gap-3">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
        <div
          className="h-full rounded-full bg-paper transition-[width] duration-500"
          style={{ width: `${playerCount ? Math.min(100, (take.vote_count / playerCount) * 100) : 0}%` }}
        />
      </div>
      <span key={take.vote_count} className="animate-pop font-mono text-xs font-bold text-muted tabular-nums">
        {take.vote_count}/{playerCount} VOTED
      </span>
    </div>
  );

  if (myVote === undefined) return <Card className="text-center text-muted">Loading your vote…</Card>;

  if (myVote) {
    return (
      <Card className="flex animate-rise flex-col gap-4">
        <Kicker>Locked in</Kicker>
        <div className="grid grid-cols-2 gap-2">
          <div className={`rounded-2xl p-4 ${myVote.agrees ? 'bg-agree text-ink' : 'bg-disagree text-white'}`}>
            <p className="font-mono text-xs font-bold uppercase opacity-70">You said</p>
            <p className="headline mt-2 text-4xl uppercase">{myVote.agrees ? 'Agree' : 'Nope'}</p>
          </div>
          <div className="rounded-2xl border border-line p-4">
            <p className="font-mono text-xs font-bold uppercase text-muted">You guessed</p>
            <p className="headline mt-2 text-4xl">{myVote.guess_pct}%</p>
          </div>
        </div>
        <p className="text-muted">Waiting for the host to reveal…</p>
        {counter}
      </Card>
    );
  }

  const tile = (on: boolean, other: boolean) =>
    `rounded-2xl py-7 ${on ? 'outline-4 outline-offset-4 outline-paper' : other ? 'opacity-35' : ''}`;

  return (
    <Card className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3">
        <Button variant="agree" onClick={() => setAgrees(true)} className={tile(agrees === true, agrees === false)}>
          <span className="headline block text-4xl uppercase">Agree</span>
        </Button>
        <Button variant="disagree" onClick={() => setAgrees(false)} className={tile(agrees === false, agrees === true)}>
          <span className="headline block text-4xl uppercase">Nope</span>
        </Button>
      </div>

      <div>
        <label htmlFor="guess" className="flex items-end justify-between gap-3">
          <span className="font-semibold leading-tight text-muted">What % of the room agrees?</span>
          <span className="headline text-5xl tabular-nums text-paper">{guess}%</span>
        </label>
        <input
          id="guess"
          type="range"
          min={0}
          max={100}
          value={guess}
          onChange={(e) => setGuess(Number(e.target.value))}
          className="guess mt-3"
          style={{ ['--fill' as string]: `${guess}%` }}
        />
        <div className="flex justify-between font-mono text-[10px] font-bold text-muted">
          <span>0% · NOBODY</span>
          <span>EVERYONE · 100%</span>
        </div>
      </div>

      <Button onClick={submit} disabled={agrees === null || saving}>
        {saving ? 'Sending…' : agrees === null ? 'Pick a side first' : 'Lock it in'}
      </Button>
      <ErrorNote>{error}</ErrorNote>
      {counter}
    </Card>
  );
}

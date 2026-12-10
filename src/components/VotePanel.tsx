import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { errorMessage } from '../lib/errors';
import type { Take, Vote } from '../lib/types';
import { Button, Card, ErrorNote } from './ui';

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
    setMyVote(vote);
  }

  const counter = (
    <p className="text-center text-sm font-semibold text-muted">
      🗳️ {take.vote_count} of {playerCount} voted
    </p>
  );

  if (myVote === undefined) return <Card className="text-center text-muted">Loading your vote…</Card>;

  if (myVote) {
    return (
      <Card className="flex flex-col gap-3 text-center">
        <p className="text-sm font-bold uppercase tracking-widest text-muted">Locked in 🔒</p>
        <p className="text-2xl font-extrabold">
          You{' '}
          <span className={myVote.agrees ? 'text-agree' : 'text-disagree'}>
            {myVote.agrees ? 'agree' : 'disagree'}
          </span>{' '}
          and guessed <span className="text-ember">{myVote.guess_pct}%</span> of the room agrees.
        </p>
        <p className="text-muted">Waiting for the host to reveal…</p>
        {counter}
      </Card>
    );
  }

  return (
    <Card className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3">
        <Button
          variant="agree"
          onClick={() => setAgrees(true)}
          className={`py-6 text-2xl ${agrees === true ? 'ring-4 ring-white' : agrees === false ? 'opacity-40' : ''}`}
        >
          👍 Agree
        </Button>
        <Button
          variant="disagree"
          onClick={() => setAgrees(false)}
          className={`py-6 text-2xl ${agrees === false ? 'ring-4 ring-white' : agrees === true ? 'opacity-40' : ''}`}
        >
          👎 Nope
        </Button>
      </div>

      <div>
        <label htmlFor="guess" className="flex items-end justify-between">
          <span className="font-bold text-muted">What % of the room agrees?</span>
          <span className="text-4xl font-extrabold text-ember tabular-nums">{guess}%</span>
        </label>
        <input
          id="guess"
          type="range"
          min={0}
          max={100}
          value={guess}
          onChange={(e) => setGuess(Number(e.target.value))}
          className="guess mt-2"
        />
      </div>

      <Button onClick={submit} disabled={agrees === null || saving}>
        {saving ? 'Sending…' : agrees === null ? 'Pick a side first' : 'Lock it in 🔥'}
      </Button>
      <ErrorNote>{error}</ErrorNote>
      {counter}
    </Card>
  );
}

import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { ensureSession } from '../lib/auth';
import { errorMessage } from '../lib/errors';
import type { JoinResult } from '../lib/types';
import { Button, Card, ErrorNote, Kicker, Logo, Page } from '../components/ui';

export default function Home() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const cleanCode = code.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

  function join(e: FormEvent) {
    e.preventDefault();
    if (cleanCode.length === 4) navigate(`/r/${cleanCode}`);
  }

  async function createRoom() {
    setCreating(true);
    setError('');
    try {
      await ensureSession();
      const { data, error } = await supabase.rpc('create_room');
      if (error) throw error;
      navigate(`/r/${(data as JoinResult).code}`);
    } catch (e) {
      setError(errorMessage(e));
      setCreating(false);
    }
  }

  return (
    <Page>
      <main className="mx-auto flex max-w-md flex-col gap-6 pt-2">
        <header className="flex items-center justify-between border-b border-line pb-3">
          <Logo />
          <Kicker className="whitespace-nowrap">Party game</Kicker>
        </header>

        <h1 className="headline animate-rise pt-4 text-[4.4rem] uppercase">
          Say it.
          <br />
          <span className="text-agree">Guess</span> the room.
        </h1>
        <p className="-mt-2 text-lg text-muted">Drop your hot takes, vote, and see who really knows the crowd.</p>

        <Card className="flex flex-col gap-4">
          <form onSubmit={join} className="flex flex-col gap-4">
            <label htmlFor="code">
              <Kicker>01 — Join a room</Kicker>
            </label>
            <input
              id="code"
              value={cleanCode}
              onChange={(e) => setCode(e.target.value)}
              placeholder="ABCD"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              inputMode="text"
              maxLength={4}
              aria-label="4-letter room code"
              className="headline w-full rounded-2xl border border-line bg-ink px-4 pt-4 pb-3 text-center text-6xl tracking-[0.35em] uppercase placeholder:text-panel-2 focus:border-agree focus:outline-none"
            />
            <Button type="submit" variant="paper" disabled={cleanCode.length !== 4}>
              Jump in →
            </Button>
            <p className="text-center text-sm text-muted">No sign-up, no name. You get a secret identity.</p>
          </form>
        </Card>

        <Card className="flex flex-col gap-4">
          <Kicker>02 — Or run the show</Kicker>
          <Button onClick={createRoom} disabled={creating}>
            {creating ? 'Setting up…' : 'Host a new room'}
          </Button>
          <ErrorNote>{error}</ErrorNote>
        </Card>

        <ol className="grid grid-cols-3 gap-2 text-ink">
          <li className="rounded-2xl bg-agree p-3">
            <span className="font-mono text-xs font-bold">01</span>
            <p className="headline mt-6 text-xl uppercase">Agree or nope</p>
          </li>
          <li className="rounded-2xl bg-disagree p-3 text-white">
            <span className="font-mono text-xs font-bold">02</span>
            <p className="headline mt-6 text-xl uppercase">Guess the %</p>
          </li>
          <li className="rounded-2xl bg-flame p-3">
            <span className="font-mono text-xs font-bold">03</span>
            <p className="headline mt-6 text-xl uppercase">Split the room</p>
          </li>
        </ol>
      </main>
    </Page>
  );
}

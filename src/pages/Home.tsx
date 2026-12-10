import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { ensureSession } from '../lib/auth';
import { errorMessage } from '../lib/errors';
import type { JoinResult } from '../lib/types';
import { Button, Card, ErrorNote, Logo, Page } from '../components/ui';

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
      <main className="mx-auto flex max-w-md flex-col gap-6 pt-10">
        <header className="text-center">
          <Logo size="xl" />
          <p className="mt-3 text-lg text-muted">Drop your hot takes. Guess the room.</p>
        </header>

        <Card>
          <form onSubmit={join} className="flex flex-col gap-4">
            <label htmlFor="code" className="text-sm font-bold uppercase tracking-widest text-muted">
              Join a room
            </label>
            <input
              id="code"
              value={cleanCode}
              onChange={(e) => setCode(e.target.value)}
              placeholder="CODE"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              inputMode="text"
              maxLength={4}
              className="w-full rounded-2xl border-2 border-line bg-ink px-4 py-4 text-center text-5xl font-extrabold tracking-[0.4em] uppercase placeholder:text-line focus:border-flame focus:outline-none"
            />
            <Button type="submit" disabled={cleanCode.length !== 4}>
              Jump in 🔥
            </Button>
            <p className="text-center text-sm text-muted">No name needed. You'll get a secret identity.</p>
          </form>
        </Card>

        <div className="flex items-center gap-3 text-sm font-bold uppercase tracking-widest text-muted">
          <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
        </div>

        <Button variant="ghost" onClick={createRoom} disabled={creating}>
          {creating ? 'Lighting the grill…' : 'Host a new room'}
        </Button>
        <ErrorNote>{error}</ErrorNote>
      </main>
    </Page>
  );
}

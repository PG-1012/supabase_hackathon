import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { errorMessage } from '../lib/errors';
import type { Room, Take } from '../lib/types';
import { Button, Card, ErrorNote } from './ui';

interface Props {
  room: Room;
  takes: Take[];
  playerCount: number;
}

export default function HostControls({ room, takes, playerCount }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  const queue = takes.filter((t) => !t.revealed_at && t.id !== room.current_take_id);
  const revealed = takes.filter((t) => t.revealed_at);
  const live = takes.find((t) => t.id === room.current_take_id);

  async function run(key: string, fn: () => PromiseLike<{ error: unknown }>) {
    setBusy(key);
    setError('');
    const { error } = await fn();
    setBusy(null);
    if (error) setError(errorMessage(error));
  }

  return (
    <Card className="flex flex-col gap-4 border-flame">
      <div className="flex items-center justify-between">
        <h2 className="headline text-3xl uppercase">Host controls</h2>
        <span className="text-sm text-muted">only you see this</span>
      </div>

      <a
        href={`/r/${room.code}/screen`}
        target="_blank"
        rel="noreferrer"
        className="rounded-2xl border-2 border-dashed border-line px-4 py-3 text-center font-bold text-muted transition hover:border-ember hover:text-white"
      >
        📺 Open the big screen <span className="text-ember">/r/{room.code}/screen</span>
        <span className="block text-xs font-semibold">Put it on a laptop + projector or TV. It shows the QR code to join.</span>
      </a>

      {room.phase === 'voting' && live && (
        <Button
          onClick={() => run('reveal', () => supabase.rpc('reveal_take', { p_room_id: room.id }))}
          disabled={busy !== null}
          className="py-5 text-2xl"
        >
          {busy === 'reveal' ? 'Revealing…' : `Reveal · ${live.vote_count}/${playerCount} voted`}
        </Button>
      )}

      <div>
        <h3 className="mb-2 text-sm font-mono font-bold uppercase tracking-[0.2em] text-muted">
          Up next · {queue.length}
        </h3>
        {queue.length === 0 ? (
          <p className="rounded-2xl bg-panel-2 p-4 text-muted">
            No takes in the pile yet. Get people writing, or add some starters.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {queue.map((t) => (
              <li key={t.id} className="flex items-center gap-3 rounded-2xl bg-panel-2 p-3">
                <p className="flex-1 font-semibold leading-snug">{t.text}</p>
                <button
                  onClick={() => run(`live-${t.id}`, () => supabase.rpc('make_live', { p_take_id: t.id }))}
                  disabled={busy !== null}
                  className="shrink-0 rounded-full bg-paper px-4 py-2 text-sm font-extrabold text-ink transition active:scale-95 disabled:opacity-40"
                >
                  {busy === `live-${t.id}` ? '…' : 'Make live'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Button
        variant="ghost"
        onClick={() => run('starters', () => supabase.rpc('add_starter_takes', { p_room_id: room.id, p_count: 5 }))}
        disabled={busy !== null}
        className="py-3 text-base"
      >
        {busy === 'starters' ? 'Adding…' : '+ Add 5 starter takes'}
      </Button>

      <ErrorNote>{error}</ErrorNote>

      {revealed.length > 0 && (
        <details className="text-sm text-muted">
          <summary className="cursor-pointer font-bold">Already revealed · {revealed.length}</summary>
          <ul className="mt-2 flex flex-col gap-1">
            {revealed.map((t) => (
              <li key={t.id}>✓ {t.text}</li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}

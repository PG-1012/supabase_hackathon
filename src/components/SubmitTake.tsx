import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { errorMessage } from '../lib/errors';
import { MAX_TAKE_LENGTH, type Take } from '../lib/types';
import { Button, Card, ErrorNote } from './ui';

interface Props {
  roomId: string;
  userId: string;
  takes: Take[];
}

export default function SubmitTake({ roomId, userId, takes }: Props) {
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [justSent, setJustSent] = useState(false);

  const mine = takes.filter((t) => t.author_id === userId);
  const waiting = mine.filter((t) => !t.revealed_at).length;
  const trimmed = text.trim();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!trimmed) return;
    setSaving(true);
    setError('');
    const { error } = await supabase.from('takes').insert({ room_id: roomId, author_id: userId, text: trimmed });
    setSaving(false);
    if (error) return setError(errorMessage(error));
    setText('');
    setJustSent(true);
    setTimeout(() => setJustSent(false), 2500);
  }

  return (
    <Card>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label htmlFor="take" className="headline text-3xl uppercase">
          Got a hot take?
        </label>
        <textarea
          id="take"
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, MAX_TAKE_LENGTH))}
          rows={3}
          placeholder="Cereal is a soup."
          className="w-full resize-none rounded-2xl border-2 border-line bg-ink p-4 text-lg placeholder:text-line focus:border-flame focus:outline-none"
        />
        <div className="flex items-center justify-between text-sm text-muted">
          <span>Stays anonymous until the reveal.</span>
          <span className={`tabular-nums ${text.length >= MAX_TAKE_LENGTH ? 'text-disagree' : ''}`}>
            {text.length}/{MAX_TAKE_LENGTH}
          </span>
        </div>
        <Button type="submit" variant="paper" disabled={!trimmed || saving}>
          {saving ? 'Sending…' : justSent ? 'In the pile ✓' : 'Submit take'}
        </Button>
        <ErrorNote>{error}</ErrorNote>
        {mine.length > 0 && (
          <p className="text-center text-sm text-muted">
            You've written {mine.length} {mine.length === 1 ? 'take' : 'takes'} · {waiting} waiting in the pile
          </p>
        )}
      </form>
    </Card>
  );
}

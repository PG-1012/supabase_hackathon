import { useEffect } from 'react';
import { buzz } from '../lib/buzz';
import { Link, useParams } from 'react-router-dom';
import { useRoom } from '../hooks/useRoom';
import { standingsKey, useStandings } from '../hooks/useStandings';
import PhoneStandings from '../components/PhoneStandings';
import { Card, Kicker, Logo, Page, Spinner } from '../components/ui';
import TakeCard from '../components/TakeCard';
import VotePanel from '../components/VotePanel';
import RevealPanel from '../components/RevealPanel';
import SubmitTake from '../components/SubmitTake';
import HostControls from '../components/HostControls';

export default function PlayerView() {
  const { code = '' } = useParams();
  const { status, error, room, takes, players, me, userId, connected } = useRoom(code, 'player');
  // New live take or a reveal: jump to the top so nobody misses it.
  const stage = room && room.phase !== 'lobby' && room.current_take_id ? `${room.phase}:${room.current_take_id}` : null;
  useEffect(() => {
    if (!stage) return;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (stage.startsWith('voting')) buzz([30, 40, 30]);
  }, [stage]);
  const standings = useStandings(room?.id, standingsKey(room?.phase, room?.current_take_id, players.length));

  if (status === 'loading') {
    return (
      <Page>
        <Spinner label="Finding your seat…" />
      </Page>
    );
  }

  if (status === 'error' || !room || !userId) {
    return (
      <Page>
        <div className="mx-auto max-w-md pt-16 text-center">
          <p className="text-6xl">🧯</p>
          <h1 className="mt-4 text-3xl font-extrabold">Couldn't join {code.toUpperCase()}</h1>
          <p className="mt-2 text-muted">{error}</p>
          <Link to="/" className="mt-6 inline-block font-bold text-ember underline">
            Back to start
          </Link>
        </div>
      </Page>
    );
  }

  const isHost = room.host_id === userId;
  const nickname = players.find((p) => p.id === userId)?.nickname ?? me?.nickname ?? '…';
  const currentTake = takes.find((t) => t.id === room.current_take_id);
  const myRank = standings.rows.findIndex((r) => r.player_id === userId);

  return (
    <Page>
      <div className="mx-auto flex max-w-md flex-col gap-5">
        <header className="flex items-center justify-between border-b border-line pb-3">
          <Link to="/" aria-label="Hot Takes home">
            <Logo />
          </Link>
          <div className="text-right">
            <Kicker>Room</Kicker>
            <div className="headline text-3xl tracking-[0.15em]">{room.code}</div>
          </div>
        </header>

        {!connected && (
          <p className="animate-pulse rounded-full bg-ember px-4 py-2 text-center font-mono text-xs font-bold text-ink uppercase">
            Reconnecting…
          </p>
        )}

        <div className="flex items-end justify-between gap-3 rounded-[20px] border border-line px-4 py-3">
          <div className="min-w-0">
            <Kicker>You are</Kicker>
            <p className="headline truncate text-3xl text-agree uppercase">{nickname}</p>
          </div>
          <div className="shrink-0 text-right font-mono text-xs font-bold text-muted uppercase">
            {standings.revealedCount > 0 && myRank >= 0 ? (
              <>
                <span className="headline block text-3xl text-paper">#{myRank + 1}</span>
                {standings.rows[myRank].total_points} pts · of {players.length}
              </>
            ) : (
              <>
                <span className="headline block text-3xl text-paper">{players.length}</span>
                {players.length === 1 ? 'player' : 'players'}
              </>
            )}
          </div>
        </div>

        {room.phase === 'lobby' || !currentTake ? (
          <Card className="py-8">
            <Kicker>Lobby</Kicker>
            <h2 className="headline mt-3 text-5xl uppercase">Waiting for the first take</h2>
            <p className="mt-3 text-muted">
              {isHost
                ? 'Add takes or starters below, then make one live.'
                : 'Write a hot take below while you wait. It stays anonymous until the reveal.'}
            </p>
          </Card>
        ) : (
          <>
            <TakeCard take={currentTake} phase={room.phase} />
            {room.phase === 'voting' ? (
              <VotePanel key={currentTake.id} take={currentTake} userId={userId} playerCount={players.length} />
            ) : (
              <RevealPanel key={currentTake.id} take={currentTake} userId={userId} />
            )}
          </>
        )}

        <PhoneStandings standings={standings} userId={userId} />

        {isHost && <HostControls room={room} takes={takes} playerCount={players.length} />}

        <SubmitTake roomId={room.id} userId={userId} takes={takes} />
      </div>
    </Page>
  );
}

import { Link, useParams } from 'react-router-dom';
import { useRoom } from '../hooks/useRoom';
import { standingsKey, useStandings } from '../hooks/useStandings';
import PhoneStandings from '../components/PhoneStandings';
import { Card, Logo, Page, Spinner } from '../components/ui';
import TakeCard from '../components/TakeCard';
import VotePanel from '../components/VotePanel';
import RevealPanel from '../components/RevealPanel';
import SubmitTake from '../components/SubmitTake';
import HostControls from '../components/HostControls';

export default function PlayerView() {
  const { code = '' } = useParams();
  const { status, error, room, takes, players, me, userId } = useRoom(code, 'player');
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
        <header className="flex items-center justify-between">
          <Link to="/">
            <Logo />
          </Link>
          <div className="text-right">
            <div className="text-xs font-bold uppercase tracking-widest text-muted">Room</div>
            <div className="text-2xl font-extrabold tracking-[0.2em]">{room.code}</div>
          </div>
        </header>

        <div className="rounded-2xl bg-panel-2 px-4 py-3 text-center">
          <span className="text-muted">You are: </span>
          <span className="text-xl font-extrabold text-ember">{nickname}</span>
          <span className="ml-2 text-sm text-muted">
            ·{' '}
            {standings.revealedCount > 0 && myRank >= 0
              ? `#${myRank + 1} of ${players.length} · ${standings.rows[myRank].total_points} pts`
              : `${players.length} ${players.length === 1 ? 'player' : 'players'}`}
          </span>
        </div>

        {room.phase === 'lobby' || !currentTake ? (
          <Card className="py-10 text-center">
            <p className="text-5xl">💬</p>
            <h2 className="mt-3 text-2xl font-extrabold">Waiting for the first take…</h2>
            <p className="mt-2 text-muted">
              {isHost ? 'Pick a take below to make it live.' : 'Share your hot take below while you wait.'}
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

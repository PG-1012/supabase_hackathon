import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useRoom } from '../hooks/useRoom';
import { supabase } from '../lib/supabase';
import type { Player, Take, TakeResult } from '../lib/types';
import { Logo, Spinner } from '../components/ui';
import QRTile from '../components/QRTile';
import RevealBar from '../components/RevealBar';

/** Keep the projector laptop from dimming or sleeping mid-game. */
function useWakeLock() {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<typeof lock> } };
    const acquire = () => {
      if (document.visibilityState === 'visible' && nav.wakeLock) {
        nav.wakeLock.request('screen').then((l) => (lock = l)).catch(() => {});
      }
    };
    acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      document.removeEventListener('visibilitychange', acquire);
      lock?.release().catch(() => {});
    };
  }, []);
}

function FullscreenButton() {
  const [isFull, setIsFull] = useState(Boolean(document.fullscreenElement));
  useEffect(() => {
    const onChange = () => setIsFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  if (isFull || !document.documentElement.requestFullscreen) return null;
  return (
    <button
      onClick={() => document.documentElement.requestFullscreen().catch(() => {})}
      className="rounded-xl border border-line px-3 py-2 text-sm font-bold text-muted transition hover:text-white"
    >
      ⛶ Fullscreen
    </button>
  );
}

export default function Screen() {
  const { code = '' } = useParams();
  const { status, error, room, takes, players } = useRoom(code, 'screen');
  useWakeLock();

  if (status === 'loading') return <Spinner label="Warming up the big screen…" />;

  if (status === 'error' || !room) {
    return (
      <div className="pt-24 text-center">
        <p className="text-7xl">🧯</p>
        <h1 className="mt-4 text-4xl font-extrabold">Couldn't open room {code.toUpperCase()}</h1>
        <p className="mt-2 text-muted">{error}</p>
        <Link to="/" className="mt-6 inline-block font-bold text-ember underline">
          Back to start
        </Link>
      </div>
    );
  }

  const joinUrl = `${window.location.origin}/r/${room.code}`;
  const host = window.location.host;
  const current = takes.find((t) => t.id === room.current_take_id);
  const lobby = room.phase === 'lobby' || !current;

  return (
    <div className="flex min-h-dvh flex-col gap-[2vw] p-[max(1rem,2.5vw)] md:h-dvh md:overflow-hidden">
      <header className="flex items-center justify-between gap-4">
        <div className="text-[clamp(1.25rem,2.2vw,2.75rem)]">
          <Logo />
        </div>
        <div className="flex items-center gap-4">
          {!lobby && (
            <p className="text-[clamp(1rem,1.5vw,1.9rem)] text-muted">
              Join at <b className="text-white">{host}</b> · code{' '}
              <b className="tracking-[0.15em] text-ember">{room.code}</b>
            </p>
          )}
          <FullscreenButton />
        </div>
      </header>

      <div className="grid min-h-0 flex-1 gap-[2vw] md:grid-cols-[1fr_minmax(16rem,24vw)]">
        <main className="flex min-h-0 flex-col justify-center rounded-[2rem] border border-line bg-panel/80 p-[max(1.5rem,3vw)]">
          {lobby ? (
            <LobbyStage url={joinUrl} host={host} code={room.code} playerCount={players.length} />
          ) : room.phase === 'voting' ? (
            <VotingStage key={current.id} take={current} playerCount={players.length} />
          ) : (
            <RevealStage key={current.id} take={current} />
          )}
        </main>

        <aside className="flex min-h-0 flex-col gap-[1.5vw]">
          {!lobby && (
            <div className="flex items-center gap-4 rounded-[1.5rem] border border-line bg-panel p-4">
              <QRTile url={joinUrl} width="clamp(6rem, 9vw, 11rem)" />
              <div>
                <p className="text-sm font-bold uppercase tracking-widest text-muted">Join</p>
                <p className="text-[clamp(2rem,3.6vw,4.5rem)] font-extrabold leading-none tracking-[0.12em] text-fire">
                  {room.code}
                </p>
              </div>
            </div>
          )}
          <PlayersCard players={players} />
        </aside>
      </div>
    </div>
  );
}

function LobbyStage({ url, host, code, playerCount }: { url: string; host: string; code: string; playerCount: number }) {
  return (
    <div className="flex flex-col items-center gap-[3vw]">
      <div className="flex flex-wrap items-center justify-center gap-[4vw]">
        <QRTile url={url} width="clamp(12rem, 22vw, 28rem)" />
        <div className="text-center md:text-left">
          <p className="text-[clamp(1rem,1.6vw,2rem)] font-bold uppercase tracking-widest text-muted">
            Scan, or go to
          </p>
          <p className="text-[clamp(1.25rem,2.4vw,3rem)] font-extrabold">{host}</p>
          <p className="mt-[1vw] text-[clamp(1rem,1.6vw,2rem)] font-bold uppercase tracking-widest text-muted">
            and enter
          </p>
          <p className="text-[clamp(5rem,12vw,15rem)] leading-none font-extrabold tracking-[0.12em] text-fire">{code}</p>
        </div>
      </div>
      <p className="text-center text-[clamp(1.1rem,1.8vw,2.25rem)] text-muted">
        {playerCount === 0
          ? 'Waiting for players…'
          : `${playerCount} ${playerCount === 1 ? 'player is' : 'players are'} in · write your hot takes on your phone 🔥`}
      </p>
    </div>
  );
}

function VotingStage({ take, playerCount }: { take: Take; playerCount: number }) {
  const voted = take.vote_count;
  const total = Math.max(playerCount, voted);
  return (
    <div className="flex h-full flex-col justify-between gap-[2vw]">
      <div className="flex items-center gap-3 text-[clamp(1rem,1.5vw,1.9rem)] font-extrabold uppercase tracking-[0.25em] text-flame">
        <span className="inline-block h-[0.7em] w-[0.7em] animate-pulse rounded-full bg-flame" />
        Live take
      </div>

      <p className="animate-rise text-[clamp(2.5rem,5.4vw,7.5rem)] leading-[1.05] font-extrabold text-balance">
        “{take.text}”
      </p>

      <div>
        <div className="flex items-end justify-between gap-4">
          <p className="text-[clamp(1.1rem,1.8vw,2.25rem)] text-muted">
            On your phone: <b className="text-agree">agree</b> or <b className="text-disagree">nope</b>, then guess
            the room.
          </p>
          <p className="shrink-0 text-[clamp(2rem,4vw,5rem)] leading-none font-extrabold tabular-nums">
            <span key={voted} className="inline-block animate-pop text-ember">
              {voted}
            </span>
            <span className="text-muted">/{total}</span>
            <span className="ml-3 text-[0.45em] font-bold uppercase tracking-widest text-muted">voted</span>
          </p>
        </div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-gradient-to-r from-ember to-flame transition-[width] duration-500"
            style={{ width: `${total ? (voted / total) * 100 : 0}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function RevealStage({ take }: { take: Take }) {
  const [result, setResult] = useState<TakeResult | null | undefined>(undefined);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from('take_results')
      .select('*')
      .eq('take_id', take.id)
      .maybeSingle()
      .then(({ data }) => !cancelled && setResult((data as TakeResult) ?? null));
    return () => {
      cancelled = true;
    };
  }, [take.id]);

  const pct = result?.agree_pct;
  const author = take.author_id ? (result?.author_nickname ?? 'a mystery guest') : 'the 🔥 house';

  return (
    <div className="flex h-full flex-col justify-between gap-[2vw]">
      <div className="text-[clamp(1rem,1.5vw,1.9rem)] font-extrabold uppercase tracking-[0.25em] text-flame">
        The verdict
      </div>

      <p className="text-[clamp(1.75rem,3.4vw,4.75rem)] leading-[1.1] font-extrabold text-balance">“{take.text}”</p>

      {result === undefined ? (
        <p className="text-[clamp(1.5rem,3vw,3.5rem)] font-extrabold text-muted">Counting the votes…</p>
      ) : pct == null ? (
        <p className="text-[clamp(2rem,4vw,5rem)] font-extrabold">Nobody voted 🦗</p>
      ) : (
        <RevealBar pct={pct} size="xl" delay={900} duration={2800} onDone={() => setDone(true)} />
      )}

      <div className="flex min-h-[1.5em] items-end justify-between gap-4 text-[clamp(1.25rem,2.4vw,3rem)]">
        <p className={`transition-all duration-700 ${done || pct == null ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}>
          <span className="text-muted">written by </span>
          <span className="font-extrabold text-ember">{author}</span>
        </p>
        {result && (
          <p className="text-[0.7em] text-muted">
            {result.total_votes} {result.total_votes === 1 ? 'vote' : 'votes'}
          </p>
        )}
      </div>
    </div>
  );
}

function PlayersCard({ players }: { players: Player[] }) {
  return (
    <section className="flex min-h-0 flex-1 flex-col rounded-[1.5rem] border border-line bg-panel p-[max(1rem,1.4vw)]">
      <h2 className="mb-3 flex items-baseline justify-between text-[clamp(1rem,1.4vw,1.75rem)] font-extrabold">
        In the room
        <span className="text-[1.4em] text-ember tabular-nums">{players.length}</span>
      </h2>
      {players.length === 0 ? (
        <p className="text-muted">Nobody yet. Scan the code!</p>
      ) : (
        <ul className="flex flex-wrap content-start gap-2 overflow-hidden">
          {players
            .slice()
            .reverse()
            .map((p) => (
              <li
                key={p.id}
                className="animate-pop rounded-full bg-panel-2 px-3 py-1.5 text-[clamp(0.85rem,1.05vw,1.35rem)] font-bold"
              >
                {p.nickname}
              </li>
            ))}
        </ul>
      )}
    </section>
  );
}

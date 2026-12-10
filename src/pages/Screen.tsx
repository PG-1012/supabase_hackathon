import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useRoom } from '../hooks/useRoom';
import { standingsKey, useStandings, type Award, type Standings } from '../hooks/useStandings';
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
  // On reveal, hold the scoreboard until the bar animation lands: no spoilers.
  const liveKey = standingsKey(room?.phase, room?.current_take_id, players.length);
  const scoreKey = useDelayed(liveKey, room?.phase === 'reveal' ? 4200 : 0);
  const standings = useStandings(room?.id, scoreKey);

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
        <Logo size="screen" />
        <div className="flex items-center gap-4">
          <FullscreenButton />
        </div>
      </header>

      <div className="grid min-h-0 flex-1 gap-[2vw] md:grid-cols-[1fr_minmax(16rem,24vw)]">
        <main
          className={`flex min-h-0 flex-col justify-center rounded-[1.75rem] border p-[max(1.5rem,3vw)] transition-colors duration-500 ${
            !lobby && room.phase === 'voting' ? 'border-flame bg-flame text-ink' : 'border-line bg-panel'
          }`}
        >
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
                <p className="text-sm font-mono font-bold uppercase tracking-[0.2em] text-muted">Join</p>
                <p className="headline text-[clamp(2.25rem,4vw,5rem)] tracking-[0.12em] text-flame">
                  {room.code}
                </p>
              </div>
            </div>
          )}
          {standings.revealedCount > 0 ? (
            <>
              <TotalBoard standings={standings} />
              <div className="grid grid-cols-2 gap-[1vw]">
                <AwardCard icon="🎯" title="Room Reader" award={standings.roomReader} />
                <AwardCard icon="🔥" title="Hottest Take" award={standings.hottestTake} />
              </div>
            </>
          ) : (
            <PlayersCard players={players} />
          )}
        </aside>
      </div>

      <Ticker host={host} code={room.code} players={players.length} />
    </div>
  );
}

/** Broadcast-style crawl so latecomers always see how to join. */
function Ticker({ host, code, players }: { host: string; code: string; players: number }) {
  const items = [
    `JOIN AT ${host.toUpperCase()}`,
    `CODE ${code}`,
    `${players} IN THE ROOM`,
    'AGREE OR NOPE',
    'GUESS THE ROOM',
    'SPLIT THE ROOM 50/50 FOR MAX POINTS',
  ];
  const run = (
    <span className="flex shrink-0 items-center">
      {items.map((t) => (
        <span key={t} className="flex items-center">
          <span className="px-[1.5vw]">{t}</span>
          <span className="text-flame">●</span>
        </span>
      ))}
    </span>
  );
  return (
    <div className="-mx-[max(1rem,2.5vw)] -mb-[max(1rem,2.5vw)] overflow-hidden border-t border-line bg-paper py-[0.5vw] font-mono text-[clamp(0.85rem,1.2vw,1.5rem)] font-bold text-ink">
      <div className="flex w-max animate-ticker">
        {run}
        {run}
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
          <p className="text-[clamp(1rem,1.6vw,2rem)] font-mono font-bold uppercase tracking-[0.2em] text-muted">
            Scan, or go to
          </p>
          <p className="font-mono text-[clamp(1.25rem,2.2vw,2.75rem)] font-bold">{host}</p>
          <p className="mt-[1vw] text-[clamp(1rem,1.6vw,2rem)] font-mono font-bold uppercase tracking-[0.2em] text-muted">
            and enter
          </p>
          <p className="headline animate-slam text-[clamp(6rem,14vw,18rem)] tracking-[0.1em] text-flame">{code}</p>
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
      <div className="flex items-center gap-3 text-[clamp(1rem,1.5vw,1.9rem)] font-mono font-bold uppercase tracking-[0.2em]">
        <span className="inline-block h-[0.7em] w-[0.7em] animate-pulse rounded-full bg-ink" />
        Live take
      </div>

      <p className="headline animate-slam text-[clamp(3rem,6.6vw,9.5rem)] text-balance">{take.text}</p>

      <div>
        <div className="flex items-end justify-between gap-4">
          <p className="text-[clamp(1.1rem,1.8vw,2.25rem)] font-semibold text-ink/75">
            On your phone: <b className="text-ink">agree</b> or <b className="text-ink">nope</b>, then guess
            the room.
          </p>
          <p className="headline shrink-0 text-[clamp(2.5rem,5vw,6rem)] tabular-nums">
            <span key={voted} className="inline-block animate-pop">
              {voted}
            </span>
            <span className="text-ink/50">/{total}</span>
            <span className="ml-3 font-mono text-[0.3em] font-bold uppercase tracking-[0.2em] text-ink/60">voted</span>
          </p>
        </div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-ink/20">
          <div
            className="h-full rounded-full bg-ink transition-[width] duration-500"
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
      <div className="text-[clamp(1rem,1.5vw,1.9rem)] font-mono font-bold uppercase tracking-[0.2em] text-muted">
        The verdict
      </div>

      <p className="headline text-[clamp(2rem,4vw,5.5rem)] text-balance">{take.text}</p>

      {result === undefined ? (
        <p className="text-[clamp(1.5rem,3vw,3.5rem)] font-extrabold text-muted">Counting the votes…</p>
      ) : pct == null ? (
        <p className="text-[clamp(2rem,4vw,5rem)] font-extrabold">Nobody voted 🦗</p>
      ) : (
        <RevealBar pct={pct} size="xl" delay={900} duration={2800} onDone={() => setDone(true)} />
      )}

      <div className="flex min-h-[1.5em] items-end justify-between gap-4 text-[clamp(1.25rem,2.4vw,3rem)]">
        <p className={`transition-all duration-700 ${result !== undefined && (done || pct == null) ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}>
          <span className="text-muted">written by </span>
          <span className="headline text-[1.25em] text-agree uppercase">{author}</span>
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

/** Returns `value`, but only after it has stayed the same for `ms`. */
function useDelayed<T>(value: T, ms: number): T {
  const [delayed, setDelayed] = useState(value);
  useEffect(() => {
    if (ms <= 0) return setDelayed(value);
    const t = setTimeout(() => setDelayed(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return delayed;
}

function TotalBoard({ standings }: { standings: Standings }) {
  const rows = standings.rows.slice(0, 8);
  return (
    <section className="flex min-h-0 flex-1 flex-col rounded-[1.5rem] border border-line bg-panel p-[max(1rem,1.4vw)]">
      <h2 className="headline mb-3 flex items-baseline justify-between text-[clamp(1.5rem,2.2vw,2.75rem)] uppercase">
        Leaderboard
        <span className="font-mono text-[0.4em] font-bold text-muted">
          {standings.revealedCount} {standings.revealedCount === 1 ? 'take' : 'takes'} played
        </span>
      </h2>
      <ol className="flex min-h-0 flex-col gap-[0.5vw] overflow-hidden">
        {rows.map((r, i) => (
          <li
            key={r.player_id}
            style={{ animationDelay: `${i * 70}ms` }}
            className={`flex animate-rise items-center gap-3 rounded-xl px-3 py-[0.45vw] text-[clamp(0.9rem,1.2vw,1.6rem)] ${
              i === 0 ? 'bg-flame text-ink' : 'bg-panel-2'
            }`}
          >
            <span className={`w-[1.6em] text-center font-mono font-bold tabular-nums ${i === 0 ? '' : 'text-muted'}`}>{i === 0 ? '👑' : i + 1}</span>
            <span className="flex-1 truncate font-bold">{r.nickname}</span>
            <span className={`headline text-[1.3em] tabular-nums ${i === 0 ? '' : 'text-paper'}`}>{r.total_points}</span>
          </li>
        ))}
      </ol>
      {standings.rows.length > rows.length && (
        <p className="mt-2 text-sm text-muted">+{standings.rows.length - rows.length} more</p>
      )}
    </section>
  );
}

function AwardCard({ icon, title, award }: { icon: string; title: string; award?: Award }) {
  return (
    <section className="min-w-0 rounded-[1.25rem] border border-line bg-panel p-[max(0.75rem,1vw)]">
      <p className="text-[clamp(0.7rem,0.85vw,1.1rem)] font-mono font-bold uppercase tracking-[0.2em] text-muted">
        {icon} {title}
      </p>
      {award ? (
        <>
          <p className="mt-1 truncate text-[clamp(0.95rem,1.25vw,1.7rem)] font-extrabold">{award.nickname}</p>
          <p className="text-[clamp(0.8rem,1vw,1.35rem)] font-bold text-ember">{award.points} pts</p>
          {award.detail && (
            <p className="mt-1 line-clamp-2 text-[clamp(0.7rem,0.85vw,1.1rem)] text-muted">{award.detail}</p>
          )}
        </>
      ) : (
        <p className="mt-1 text-[clamp(0.8rem,1vw,1.35rem)] text-muted">Up for grabs</p>
      )}
    </section>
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

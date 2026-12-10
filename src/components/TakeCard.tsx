import type { Phase, Take } from '../lib/types';

/** The live take: a flame colour-block with headline type. */
export default function TakeCard({ take, phase }: { take: Take; phase: Phase }) {
  const live = phase === 'voting';
  return (
    <section
      key={take.id}
      className={`animate-slam rounded-[20px] p-6 ${live ? 'bg-flame text-ink' : 'border border-line bg-panel text-paper'}`}
    >
      <div className="mb-4 flex items-center justify-between font-mono text-xs font-bold uppercase tracking-[0.2em]">
        <span className="flex items-center gap-2">
          <span className={`inline-block h-2 w-2 rounded-full ${live ? 'animate-pulse bg-ink' : 'bg-flame'}`} />
          {live ? 'Live take' : 'The verdict'}
        </span>
        <span className={live ? 'opacity-60' : 'text-muted'}>#{take.id}</span>
      </div>
      <p className="headline text-[2.6rem] text-balance">{take.text}</p>
    </section>
  );
}

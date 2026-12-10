import type { Phase, Take } from '../lib/types';

export default function TakeCard({ take, phase }: { take: Take; phase: Phase }) {
  return (
    <section className="relative overflow-hidden rounded-3xl border-2 border-flame/60 bg-panel p-6">
      <div className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.25em] text-flame">
        <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-flame" />
        {phase === 'reveal' ? 'The verdict' : 'Live take'}
      </div>
      <p className="text-3xl leading-tight font-extrabold text-balance">“{take.text}”</p>
    </section>
  );
}

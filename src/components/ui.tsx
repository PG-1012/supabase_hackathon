import type { ButtonHTMLAttributes, ReactNode } from 'react';

export function Page({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-12">{children}</div>;
}

/** Wordmark: condensed headline type with a flame block. */
export function Logo({ size = 'md' }: { size?: 'md' | 'xl' | 'screen' }) {
  const sizes = { md: 'text-2xl', xl: 'text-[5.5rem]', screen: 'text-[clamp(1.75rem,2.8vw,3.5rem)]' };
  return (
    <span className={`headline inline-flex items-center gap-[0.2em] uppercase ${sizes[size]}`}>
      <span className="rounded-[0.18em] bg-flame px-[0.18em] pt-[0.06em] text-ink">Hot</span>
      <span>Takes</span>
    </span>
  );
}

/** Small uppercase mono label: the "kicker" above a headline. */
export function Kicker({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <p className={`font-mono text-xs font-bold uppercase tracking-[0.2em] text-muted ${className}`}>{children}</p>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-[20px] border border-line bg-panel p-5 ${className}`}>{children}</section>;
}

type Variant = 'fire' | 'ghost' | 'agree' | 'disagree' | 'paper';

const variants: Record<Variant, string> = {
  fire: 'bg-flame text-ink hover:bg-[#ff7236]',
  paper: 'bg-paper text-ink hover:bg-white',
  ghost: 'border border-line bg-transparent text-paper hover:border-paper',
  agree: 'bg-agree text-ink',
  disagree: 'bg-disagree text-white',
};

export function Button({
  variant = 'fire',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={`rounded-full px-6 py-4 text-lg font-extrabold tracking-tight transition-[transform,background-color,border-color,opacity] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-35 ${variants[variant]} ${className}`}
    />
  );
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center gap-4 py-24">
      <span className="flex gap-1.5" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-3 w-3 animate-bounce rounded-full bg-flame"
            style={{ animationDelay: `${i * 120}ms` }}
          />
        ))}
      </span>
      <Kicker>{label}</Kicker>
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-xl border border-disagree px-4 py-3 text-sm font-semibold text-[#b49bff]">
      {children}
    </p>
  );
}

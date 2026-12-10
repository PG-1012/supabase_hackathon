import type { ButtonHTMLAttributes, ReactNode } from 'react';

export function Page({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-10">{children}</div>;
}

export function Logo({ size = 'md' }: { size?: 'md' | 'xl' | 'screen' }) {
  const sizes = { md: 'text-xl', xl: 'text-6xl', screen: 'text-[clamp(1.5rem,2.6vw,3.25rem)]' };
  return (
    <span className={`font-extrabold tracking-tight ${sizes[size]}`}>
      <span aria-hidden>🔥</span> <span className="text-fire">HOT TAKES</span>
    </span>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-3xl border border-line bg-panel p-5 ${className}`}>{children}</section>;
}

type Variant = 'fire' | 'ghost' | 'agree' | 'disagree';

const variants: Record<Variant, string> = {
  fire: 'bg-gradient-to-r from-ember to-flame text-ink shadow-[0_8px_30px_-8px_rgb(255_90_31/0.7)]',
  ghost: 'border-2 border-line bg-panel-2 text-white',
  agree: 'bg-agree text-ink',
  disagree: 'bg-disagree text-ink',
};

export function Button({
  variant = 'fire',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={`rounded-2xl px-5 py-4 text-lg font-extrabold transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 ${variants[variant]} ${className}`}
    />
  );
}

export function Spinner({ label = 'Heating up…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-20 text-muted">
      <span className="animate-bounce text-5xl">🔥</span>
      <span className="text-lg font-semibold">{label}</span>
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-xl bg-disagree/15 px-4 py-3 text-sm font-semibold text-disagree">
      {children}
    </p>
  );
}

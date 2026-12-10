import { useEffect, useRef, useState } from 'react';

interface Props {
  pct: number;
  size?: 'md' | 'xl';
  /** ms of suspense before the bar starts filling */
  delay?: number;
  duration?: number;
  onDone?: () => void;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Agree % that counts up while a bar fills to it. */
export default function RevealBar({ pct, size = 'md', delay = 400, duration = 2200, onDone }: Props) {
  const [shown, setShown] = useState(0);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(pct);
      onDoneRef.current?.();
      return;
    }
    let raf = 0;
    let start: number | null = null;
    setShown(0);
    const step = (t: number) => {
      if (start === null) start = t;
      const p = Math.min(1, (t - start) / duration);
      setShown((1 - Math.pow(1 - p, 3)) * pct); // ease-out cubic
      if (p < 1) raf = requestAnimationFrame(step);
      else onDoneRef.current?.();
    };
    const timer = setTimeout(() => (raf = requestAnimationFrame(step)), delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [pct, delay, duration]);

  const agree = Math.round(shown);
  const xl = size === 'xl';

  return (
    <div className="w-full">
      <div className="flex items-end justify-between gap-4">
        <div className="text-left">
          <div
            className={`font-extrabold leading-none tabular-nums text-agree ${
              xl ? 'text-[clamp(4rem,10vw,12rem)]' : 'text-7xl'
            }`}
          >
            {agree}%
          </div>
          <div className={`font-bold uppercase tracking-widest text-agree/80 ${xl ? 'text-[clamp(1rem,1.6vw,2rem)]' : 'text-sm'}`}>
            agree
          </div>
        </div>
        <div className="text-right">
          <div
            className={`font-extrabold leading-none tabular-nums text-disagree ${
              xl ? 'text-[clamp(2rem,5vw,6rem)]' : 'text-4xl'
            }`}
          >
            {100 - agree}%
          </div>
          <div className={`font-bold uppercase tracking-widest text-disagree/80 ${xl ? 'text-[clamp(1rem,1.6vw,2rem)]' : 'text-sm'}`}>
            nope
          </div>
        </div>
      </div>
      <div
        className={`relative mt-3 overflow-hidden rounded-full bg-disagree/25 ${xl ? 'h-[clamp(2rem,4.5vw,5rem)]' : 'h-6'}`}
        role="img"
        aria-label={`${pct}% agree`}
      >
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-agree to-[#9bffd4] shadow-[0_0_40px_rgb(46_229_157/0.6)]"
          style={{ width: `${shown}%` }}
        />
        {/* 50/50 marker */}
        <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white/40" />
      </div>
    </div>
  );
}

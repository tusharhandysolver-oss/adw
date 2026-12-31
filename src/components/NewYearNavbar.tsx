import { createContext, useContext, useEffect, useRef, useState, type RefObject } from 'react';
import './newYear.css';

const API = 'https://festival-api-coral.vercel.app/api/festival';
const APP = 'adw';
const FONT = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,700;1,700&display=swap';

/** undefined = still asking, null = not New Year, otherwise the year. */
export type NewYear = string | null | undefined;
export const NewYearContext = createContext<NewYear>(null);
export const useNewYear = () => useContext(NewYearContext);

// Local calendar date; toISOString() would give the UTC day.
function localDate(d = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function useNewYearLookup(): NewYear {
  const [year, setYear] = useState<NewYear>(undefined);
  useEffect(() => {
    let loadedFor = '';
    let request: AbortController | undefined;
    let timeout: number | undefined;
    const check = async () => {
      const date = localDate();
      if (document.hidden || date === loadedFor) return;
      loadedFor = date;
      request?.abort();
      const mine = (request = new AbortController());
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => mine.abort(), 8000);
      try {
        const query = new URLSearchParams({ app: APP, date });
        const preview = new URLSearchParams(window.location.search).get('festival');
        if (preview) query.set('festival', preview);
        const res = await fetch(`${API}?${query}`, { signal: mine.signal, credentials: 'omit' });
        const body = res.ok ? await res.json() : null;
        const match = /^new-year-(\d{4})$/.exec(String(body?.festival?.id ?? ''));
        if (request === mine) setYear(match ? match[1] : null);
      } catch {
        if (request !== mine) return;
        loadedFor = ''; // try again later; until then the normal navbar
        setYear(null);
      }
    };
    check();
    const timer = window.setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(timeout);
      document.removeEventListener('visibilitychange', check);
      const last = request;
      request = undefined;
      last?.abort();
    };
  }, []);
  return year;
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)');

/** Very slight 3D tilt of the navbar following the mouse. */
export function useNewYearTilt(ref: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!active || !el) return;
    const wrap = el.parentElement!;
    const vars = ['--ny-rx', '--ny-ry', '--ny-px', '--ny-py'];
    const reset = () => vars.forEach((v) => el.style.removeProperty(v));
    const move = (e: PointerEvent) => {
      // Stay flat over the user menu so it does not move under the pointer
      if (e.pointerType !== 'mouse' || reducedMotion()?.matches || (e.target as Element).closest('.ny-right')) return reset();
      const box = wrap.getBoundingClientRect();
      const x = Math.max(-0.5, Math.min(0.5, (e.clientX - box.left) / box.width - 0.5));
      const y = Math.max(-0.5, Math.min(0.5, (e.clientY - box.top) / box.height - 0.5));
      [`${-y * 10}deg`, `${x * 3}deg`, `${x * 10}px`, `${y * 4}px`].forEach((value, i) => el.style.setProperty(vars[i], value));
    };
    wrap.addEventListener('pointermove', move);
    wrap.addEventListener('pointerleave', reset);
    return () => {
      wrap.removeEventListener('pointermove', move);
      wrap.removeEventListener('pointerleave', reset);
      reset();
    };
  }, [ref, active]);
}

type Burst = { x: number; y: number; radius: number; born: number };
const LIFE = 2200;
const GAP = 1500;
const COLOURS = ['#c29a45', '#d9b462', '#97722a'];
// Points spread evenly over a unit sphere
const SPHERE = Array.from({ length: 56 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 56;
  const r = Math.sqrt(1 - y * y);
  const a = i * Math.PI * (3 - Math.sqrt(5));
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});

function Fireworks() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    const motion = reducedMotion();
    if (!canvas || !ctx || !motion) return;
    let width = 0, height = 0, frame = 0, clock = 0, last = 0, next = 0;
    let bursts: Burst[] = [];
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      clock += last ? Math.min(now - last, 50) : 0;
      last = now;
      if (!width) return; // hidden on phones
      if (clock >= next) {
        next = clock + GAP;
        bursts.push({ x: width * (0.12 + Math.random() * 0.76), y: height * (0.3 + Math.random() * 0.35), radius: 34 + Math.random() * 22, born: clock });
      }
      bursts = bursts.filter((b) => clock - b.born < LIFE);
      ctx.clearRect(0, 0, width, height);
      for (const b of bursts) {
        const t = (clock - b.born) / LIFE;
        const spread = b.radius * (1 - Math.pow(1 - t, 3));
        const spin = t * 0.8;
        SPHERE.forEach(([sx, sy, sz], i) => {
          const x = (sx * Math.cos(spin) - sz * Math.sin(spin)) * spread;
          const z = (sx * Math.sin(spin) + sz * Math.cos(spin)) * spread;
          const scale = 110 / (110 + z); // nearer (negative z) looks bigger
          ctx.globalAlpha = Math.min(1, (1 - t) * 1.4) * Math.min(0.75, 0.45 * scale);
          ctx.fillStyle = COLOURS[i % COLOURS.length];
          ctx.beginPath();
          ctx.arc(b.x + x * scale, b.y + (sy * spread + t * t * 14) * scale, 1.1 * scale, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      ctx.globalAlpha = 1;
    };
    const stop = () => { cancelAnimationFrame(frame); frame = 0; last = 0; };
    const sync = () => {
      stop();
      if (motion.matches) { bursts = []; ctx.clearRect(0, 0, width, height); }
      else if (!document.hidden) frame = requestAnimationFrame(draw);
    };
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
    observer?.observe(canvas);
    resize();
    sync();
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener?.('change', sync);
    return () => {
      stop();
      observer?.disconnect();
      document.removeEventListener('visibilitychange', sync);
      motion.removeEventListener?.('change', sync);
    };
  }, []);
  return <canvas ref={ref} className="ny-canvas" />;
}

export function NewYearDecor({ year }: { year: string }) {
  useEffect(() => {
    if (document.querySelector(`link[href="${FONT}"]`)) return;
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: FONT });
    document.head.appendChild(link);
  }, []);
  return (
    <>
      <div className="ny-decor" aria-hidden="true">
        <Fireworks />
        <div className="ny-sweep" />
        <div className="ny-line" />
      </div>
      <div className="ny-greeting">
        <span className="ny-rule" />
        <span className="ny-gyro" aria-hidden="true">
          <span className="ny-rings"><i /><i /><i /></span>
          <span className="ny-core" />
        </span>
        <span className="ny-words" role="img" aria-label={`Happy New Year ${year}`}>
          <span className="ny-hello">Happy New Year</span>
          <span className="ny-year">
            {year.split('').map((digit, i) => (
              <span key={i} className="ny-digit" style={{ animationDelay: `${i * 0.18}s` }}>{digit}</span>
            ))}
          </span>
        </span>
        <span className="ny-rule" />
      </div>
    </>
  );
}

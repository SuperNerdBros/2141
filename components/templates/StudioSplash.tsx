'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from 'react';
import { liftBootScreen } from '@/lib/bootScreen';
import { SPLASH_CARDS, shouldShowSplash, splashTimings } from '@/lib/studioSplash';

type Phase = 'in' | 'hold' | 'out';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

function subscribeReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function readReducedMotion(): boolean {
  return window.matchMedia(REDUCED_MOTION).matches;
}

/**
 * Boot splash: Hall of the Gods → Majora D → Chem X → For The XP.
 * Any key or tap fades the current card early. Calls `onDone` after the last card.
 */
export function StudioSplash({ onDone }: { onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('out');
  const reduced = useSyncExternalStore(subscribeReducedMotion, readReducedMotion, () => false);
  const timings = splashTimings(reduced);

  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const skipping = useRef(false);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  const card = SPLASH_CARDS[index] ?? SPLASH_CARDS[0];

  const clearTimers = useCallback(() => {
    for (const t of timers.current) clearTimeout(t);
    timers.current.clear();
  }, []);

  const after = useCallback((ms: number, then: () => void) => {
    const t = setTimeout(() => {
      timers.current.delete(t);
      then();
    }, ms);
    timers.current.add(t);
  }, []);

  const fadeOut = useCallback(() => {
    clearTimers();
    setPhase('out');
    after(timings.fadeOut, () => {
      skipping.current = false;
      if (index >= SPLASH_CARDS.length - 1) {
        onDoneRef.current();
      } else {
        setIndex(index + 1);
      }
    });
  }, [after, clearTimers, index, timings.fadeOut]);

  // Run each card: fade in, hold, fade out.
  useEffect(() => {
    clearTimers();
    skipping.current = false;
    const hold = card.hold ?? timings.hold;
    const raf = requestAnimationFrame(() => {
      if (!shouldShowSplash(window.location.search)) {
        onDoneRef.current();
        return;
      }
      setPhase('in');
      after(timings.fadeIn, () => setPhase('hold'));
      after(timings.fadeIn + hold, fadeOut);
    });
    return () => {
      cancelAnimationFrame(raf);
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  // Any key or tap skips the current card; swallow it so the game never sees it.
  useEffect(() => {
    const skip = (event: Event) => {
      event.stopPropagation();
      event.preventDefault();
      if (skipping.current) return;
      skipping.current = true;
      fadeOut();
    };
    window.addEventListener('keydown', skip, { capture: true });
    window.addEventListener('pointerdown', skip, { capture: true });
    return () => {
      window.removeEventListener('keydown', skip, { capture: true });
      window.removeEventListener('pointerdown', skip, { capture: true });
    };
  }, [fadeOut]);

  // The app is up: lift the static boot screen, and preload every card so transitions never stall.
  useEffect(() => {
    liftBootScreen();
    for (const c of SPLASH_CARDS) {
      const img = new Image();
      img.src = c.image;
    }
  }, []);

  const style = {
    '--fade-in': `${timings.fadeIn}ms`,
    '--fade-out': `${timings.fadeOut}ms`,
    backgroundColor: card.bg ?? '#000000',
  } as CSSProperties;

  return (
    <section
      className={`studio-splash is-${phase}${reduced ? ' is-static' : ''}`}
      style={style}
      role="img"
      aria-label={card.ariaLabel}
    >
      <div key={card.id} className="studio-splash-mark">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className={`studio-splash-logo${card.title ? '' : ' is-banner'}`}
          src={card.image}
          alt={card.ariaLabel}
        />
        {card.kicker && <p className="studio-splash-presents">{card.kicker}</p>}
        {card.title && <p className="studio-splash-name">{card.title}</p>}
      </div>
      <div className="studio-splash-scanlines" aria-hidden="true" />
    </section>
  );
}

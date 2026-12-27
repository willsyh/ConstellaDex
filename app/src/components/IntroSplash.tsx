import { useCallback, useEffect, useRef, useState } from 'react';
import { createIntro, INTRO_END, INTRO_REVEAL, INTRO_START, type IntroEngine } from '../vfx/introEngine';
import { introCover } from '../vfx/introCover';

/**
 * Full-screen intro, rendered live (no video): on first open the full flight past the
 * constellations into a black hole (16.4 s); on later opens just the dive (3.6 s). The hole
 * then opens onto the app itself, which is already running behind this layer.
 *
 * It should feel like part of the app: silent and without controls.
 */

const LINES = [
  { from: 1.1, to: 5.3, text: <>Di langit malam, ada <em>88 rasi bintang</em>.</> },
  { from: 5.9, to: 9.7, text: <>Masing-masing menyimpan kisahnya sendiri.</> },
  { from: 10.3, to: 12.8, text: <>Ikuti cahayanya…</> },
];

const ease = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;

export default function IntroSplash({
  short,
  onReveal,
  onDone,
}: {
  short: boolean;
  /** The black hole starts opening onto the app. */
  onReveal: () => void;
  onDone: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const lines = useRef<(HTMLParagraphElement | null)[]>([]);
  const [leaving, setLeaving] = useState(false);

  const bail = useCallback(() => {
    introCover.active = false;
    setLeaving(true);
    window.setTimeout(onDone, 600);
  }, [onDone]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      bail();
      return;
    }

    const start = short ? INTRO_START.short : INTRO_START.full;
    // A canvas per run: a lost WebGL context can't be revived on the same element.
    const canvas = document.createElement('canvas');
    el.prepend(canvas);
    let engine: IntroEngine;
    try {
      engine = createIntro(canvas);
      engine.render(start, start);
    } catch (e) {
      console.warn('Intro VFX unavailable', e);
      canvas.remove();
      bail();
      return;
    }

    introCover.active = true;
    let raf = 0;
    let t = start;
    let last = 0;
    let slow = 0;
    let revealed = false;
    let stopped = false;

    const show = (time: number) => {
      engine.render(time, start);
      LINES.forEach((l, i) => {
        const p = lines.current[i];
        if (!p) return;
        const a = Math.min(ease((time - l.from) / 0.9), 1 - ease((time - (l.to - 0.7)) / 0.7));
        p.style.opacity = String(a);
        p.style.transform = `translateY(${(time < l.to - 0.7 ? 1 - a : a - 1) * 10}px)`;
      });
      if (time >= INTRO_REVEAL - 0.25) introCover.active = false; // give the sky a few frames to draw
      if (time >= INTRO_REVEAL && !revealed) {
        revealed = true;
        el.style.background = 'none';
        onReveal();
      }
    };

    const frame = (now: number) => {
      if (stopped) return;
      const dt = last ? (now - last) / 1000 : 0;
      last = now;
      // Clamped, so a hiccup or a trip to another app pauses the film instead of skipping it.
      t += Math.min(dt, 0.1);
      // Sustained slowness (not one hitch) costs resolution.
      slow = dt > 0.024 && dt < 0.5 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 10) {
        engine.degrade();
        slow = 0;
      }
      if (t >= INTRO_END) {
        stopped = true;
        onDone();
        return;
      }
      show(t);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const lost = (e: Event) => {
      e.preventDefault();
      if (stopped) return;
      stopped = true;
      bail();
    };
    canvas.addEventListener('webglcontextlost', lost);

    if (import.meta.env.DEV) {
      // Freeze on any moment while tuning: __intro.seek(14.2)
      (window as unknown as Record<string, unknown>).__intro = {
        seek: (time: number) => {
          stopped = true;
          show(time);
        },
        canvas,
      };
    }

    return () => {
      stopped = true;
      introCover.active = false;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost', lost);
      engine.destroy();
      canvas.remove();
    };
  }, [short, bail, onReveal, onDone]);

  return (
    <div ref={host} className={`intro ${leaving ? 'leaving' : ''}`} aria-hidden="true">
      {!short &&
        LINES.map((l, i) => (
          <p
            key={l.from}
            ref={(n) => {
              lines.current[i] = n;
            }}
          >
            {l.text}
          </p>
        ))}
    </div>
  );
}

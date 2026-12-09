import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Sparkles } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { formatDuration } from '../utils/audioMath';
import { playSoftTickSound, triggerHaptic } from '../utils/haptics';

/**
 * Immersive preview card inside the continuous scroll flow.
 * Best practice (poster/preview + tap-to-expand): the heavy 3D scene only
 * runs in fullscreen; here a lightweight CSS aurora poster animates only
 * while on screen (IntersectionObserver pause off-screen).
 */
export const ImmersivePreview: React.FC = () => {
  const { enterImmersive, targetHz, activeBand, sessionName, remainingSeconds, status, settings, resolvedSurfaceTheme } =
    useStudio();
  const ref = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => setInView(entries[0]?.isIntersecting ?? false),
      { rootMargin: '80px 0px', threshold: 0.15 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const enter = () => {
    triggerHaptic(10);
    playSoftTickSound();
    enterImmersive();
    // Fullscreen where allowed; in-app overlay is the fallback.
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    const request = root.requestFullscreen?.bind(root) ?? root.webkitRequestFullscreen?.bind(root);
    if (request) {
      try {
        void Promise.resolve(request()).catch(() => undefined);
      } catch {
        // Overlay fallback already active.
      }
    }
  };

  const animated = inView && !settings.reducedMotion;

  return (
    <div ref={ref} data-testid="immersive-preview" data-in-view={inView ? 'true' : 'false'}>
      <div className="mb-3 flex items-end justify-between gap-3 px-1">
        <div>
          <h2 className="ios-title2 text-white">Immersive</h2>
          <p className="ios-subhead text-white/60">
            Fullscreen visual session — tap to enter, double-tap to exit.
          </p>
        </div>
        <span className="font-mono-ios shrink-0 rounded-[9px] bg-[var(--ios-bg-tertiary)]/90 px-2.5 py-1.5 text-[12px] font-bold text-white/90 tabular-nums">
          {targetHz.toFixed(1)} Hz
        </span>
      </div>

      <button
        type="button"
        onClick={enter}
        aria-label="Enter Immersive fullscreen"
        data-testid="immersive-enter"
        className="group relative block w-full cursor-pointer overflow-hidden rounded-[28px] text-left shadow-[0_24px_60px_rgba(2,10,40,0.45)] ring-1 ring-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
        style={{ touchAction: 'pan-y' }}
      >
        {/* Aurora poster (CSS only, paused off-screen) */}
        <div
          aria-hidden="true"
          className="immersive-dark relative flex min-h-[320px] items-center justify-center overflow-hidden sm:min-h-[380px]"
          style={{ backgroundColor: '#05060f' }}
        >
          <div
            className={`absolute h-[340px] w-[340px] rounded-full opacity-45 blur-3xl ${animated ? 'ma-aurora-drift' : ''}`}
            style={{
              background:
                'radial-gradient(circle at 35% 35%, rgba(45,212,191,0.85), rgba(99,102,241,0.55) 55%, transparent 72%)',
            }}
          />
          <div
            className={`absolute h-[220px] w-[220px] rounded-full opacity-40 blur-2xl ${animated ? 'ma-aurora-drift-rev' : ''}`}
            style={{
              background:
                'radial-gradient(circle at 60% 40%, rgba(217,70,239,0.7), rgba(56,189,248,0.4) 60%, transparent 75%)',
            }}
          />
          <div aria-hidden="true" className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(3,5,18,0.25), rgba(3,5,18,0.55))' }} />
          {/* Pearl orb + M wave symbol */}
          <div className="relative z-10 flex flex-col items-center gap-4 px-6 text-center">
            <img
              src={resolvedSurfaceTheme === 'pearl-light' ? '/logo-light-v114.png' : '/logo-dark-v114.png'}
              alt=""
              width={92}
              height={92}
              className="h-[92px] w-[92px] rounded-[26px] object-cover shadow-[0_18px_44px_rgba(0,0,0,0.55)] ring-1 ring-white/30"
            />
            <div>
              <div className="text-[22px] font-semibold leading-tight text-white">{sessionName}</div>
              <div className="mt-1 text-[13px] font-medium uppercase tracking-[0.18em] text-white/65">
                {activeBand} · {targetHz.toFixed(1)} Hz · {formatDuration(remainingSeconds)}
                {status === 'playing' ? ' · Playing' : ''}
              </div>
            </div>
            <span className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-slate-950 shadow-[0_10px_30px_rgba(255,255,255,0.25)] transition-transform duration-200 group-hover:scale-[1.03] group-active:scale-[0.98]">
              <Maximize2 className="h-[18px] w-[18px]" strokeWidth={2.5} />
              Enter Immersive
            </span>
            <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-white/55">
              <Sparkles className="h-3.5 w-3.5" strokeWidth={2.5} />
              Single tap hides controls · Double-tap exits
            </span>
          </div>
        </div>
      </button>
    </div>
  );
};

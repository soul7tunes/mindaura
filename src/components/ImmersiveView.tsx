import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { calculateBeatDifference, formatDuration } from '../utils/audioMath';
import { triggerHaptic } from '../utils/haptics';
import {
  IOSPlayPauseIcon,
  IOS_SPRING_RELEASE,
  IOS_TAP_GESTURE,
} from './ios/IOSSpringControls';
import { ScrollWheelNumber } from './ios/ScrollWheelNumber';
const ImmersiveScene3D = lazy(() =>
  import('./three/ImmersiveScene3D').then((m) => ({ default: m.ImmersiveScene3D }))
);

export const ImmersiveView: React.FC = () => {
  const {
    exitImmersive,
    status,
    playSession,
    pauseSession,
    targetHz,
    activeTheme,
    remainingSeconds,
    method,
    binaural,
    setBinauralBeat,
    updateIsochronic,
    updatePure,
    settings,
  } = useStudio();

  const [uiHidden, setUiHidden] = useState(false);
  const [swipeOffsetY, setSwipeOffsetY] = useState(0);
  const lastTapAtRef = useRef<number>(0);
  const singleTapTimerRef = useRef<number | null>(null);
  const swipeGestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    swipingDown: boolean;
    moved: boolean;
  } | null>(null);

  const isPlaying = status === 'playing';
  const beatHz = calculateBeatDifference(binaural.leftFrequency, binaural.rightFrequency);

  const adjustTargetHz = (nextHz: number) => {
    if (method === 'binaural') setBinauralBeat(nextHz);
    else if (method === 'isochronic') updateIsochronic({ pulseFrequency: nextHz });
    else updatePure({ frequency: nextHz });
  };

  const handleExitImmersive = useCallback(() => {
    triggerHaptic(10);
    setSwipeOffsetY(0);
    exitImmersive();
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {
        // Ignore fullscreen exit failure
      });
    }
  }, [exitImmersive]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleExitImmersive();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleExitImmersive]);

  // Auto-hide controls after idle (best practice for immersive players).
  useEffect(() => {
    if (uiHidden) return;
    const timer = window.setTimeout(() => setUiHidden(true), 4000);
    return () => window.clearTimeout(timer);
  }, [uiHidden]);

  // Browser/Android back exits immersive instead of leaving the app.
  useEffect(() => {
    window.history.pushState({ maImmersive: true }, '');
    const onPop = () => handleExitImmersive();
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [handleExitImmersive]);

  const toggleMinimalUi = useCallback(() => {
    triggerHaptic(8);
    setUiHidden((prev) => !prev);
  }, []);

  const handleRootPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, [data-scroll-picker="true"], [data-slider="true"]')) {
      return;
    }
    swipeGestureRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      swipingDown: false,
      moved: false,
    };
  };

  const handleRootPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = swipeGestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    const dy = e.clientY - g.startY;
    const dx = Math.abs(e.clientX - g.startX);

    if (Math.abs(dy) > 8 || dx > 8) {
      g.moved = true;
    }

    if (!g.swipingDown) {
      if (dy > 16 && dy > dx * 1.25) {
        g.swipingDown = true;
      } else if (dx > 18 && dx > Math.abs(dy)) {
        swipeGestureRef.current = null;
        return;
      }
    }

    if (g.swipingDown) {
      setSwipeOffsetY(Math.max(0, Math.min(200, dy)));
    }
  };

  const handleRootPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = swipeGestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    swipeGestureRef.current = null;

    const dy = e.clientY - g.startY;
    if (g.swipingDown && dy >= 70) {
      handleExitImmersive();
      return;
    }
    setSwipeOffsetY(0);

    // Single tap = hide/show controls; double-tap = exit (user's rule).
    // Single tap is delayed briefly so a double-tap can win.
    if (!g.moved) {
      const now = Date.now();
      if (now - lastTapAtRef.current <= 320) {
        lastTapAtRef.current = 0;
        if (singleTapTimerRef.current) window.clearTimeout(singleTapTimerRef.current);
        handleExitImmersive();
      } else {
        lastTapAtRef.current = now;
        singleTapTimerRef.current = window.setTimeout(() => toggleMinimalUi(), 330);
      }
    }
  };

  return (
    <div
      data-testid="immersive-view"
      data-theme={activeTheme}
      data-ui-hidden={uiHidden ? 'true' : 'false'}
      onPointerDown={handleRootPointerDown}
      onPointerMove={handleRootPointerMove}
      onPointerUp={handleRootPointerEnd}
      onPointerCancel={handleRootPointerEnd}
      style={{
        touchAction: 'none',
        transform: swipeOffsetY > 0 ? `translateY(${swipeOffsetY}px)` : undefined,
        opacity: swipeOffsetY > 0 ? Math.max(0.45, 1 - swipeOffsetY / 260) : 1,
        transition: swipeOffsetY === 0 ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease' : 'none',
      }}
      className="immersive-dark relative h-full w-full overflow-hidden bg-[#040406] text-white select-none"
    >
      {/* Fullscreen Three.js 3D Audio-Reactive Sphere + Orbiting Particles */}
      <Suspense fallback={null}>
        <ImmersiveScene3D
          theme={activeTheme}
          targetHz={targetHz}
          status={status}
          reducedMotion={settings.reducedMotion}
        />
      </Suspense>

      {/* Minimalist Top-Right Thick Semi-Transparent Exit "X" (SF Symbols Style, 62px Safe Area) */}
      <div
        style={{ top: 'max(62px, env(safe-area-inset-top, 62px))' }}
        className="pointer-events-none absolute right-4 z-30 flex justify-end"
      >
        <motion.button
          type="button"
          data-testid="immersive-exit-button"
          aria-label="Exit Immersive"
          whileTap={IOS_TAP_GESTURE}
          whileHover={{ opacity: 0.9 }}
          animate={{ opacity: uiHidden ? 0.36 : 0.6 }}
          transition={IOS_SPRING_RELEASE}
          onClick={handleExitImmersive}
          className="pointer-events-auto inline-flex h-[44px] w-[44px] items-center justify-center rounded-full bg-white/[0.10] backdrop-blur-md text-white cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <X className="h-[22px] w-[22px]" strokeWidth={2.85} />
        </motion.button>
      </div>

      {/* Subtle Exit / Reveal Hint when UI is hidden via double-tap */}
      <AnimatePresence>
        {uiHidden && (
          <motion.div
            key="immersive-hidden-hint"
            data-testid="immersive-hidden-hint"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 0.45, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.25 }}
            style={{ bottom: 'max(20px, env(safe-area-inset-bottom, 20px))' }}
            className="pointer-events-none fixed inset-x-0 z-20 flex justify-center"
          >
            <span className="ios-caption text-white tracking-wide">
              Tap to show controls · Double-tap to exit
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Ultra-Minimal Floating Liquid Glass Dock (Play/Pause + Frequency + Timer only) */}
      <motion.div
        data-testid="immersive-controls-dock"
        animate={{
          opacity: uiHidden ? 0 : 1,
          y: uiHidden ? 18 : 0,
        }}
        transition={{ type: 'spring', stiffness: 280, damping: 24 }}
        style={{ bottom: 'max(20px, env(safe-area-inset-bottom, 20px))' }}
        className={`absolute inset-x-4 z-20 mx-auto max-w-xs ${
          uiHidden ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
      >
        <div className="rounded-full ios-liquid-glass px-3 py-2 flex items-center justify-between gap-2.5">
          <motion.button
            type="button"
            data-testid="immersive-play-pause"
            aria-label={isPlaying ? 'Pause session' : 'Play session'}
            whileTap={IOS_TAP_GESTURE}
            transition={IOS_SPRING_RELEASE}
            onClick={() => {
              triggerHaptic(10);
              if (isPlaying) {
                void pauseSession();
              } else {
                void playSession();
              }
            }}
            className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full contrast-on-accent specular-sheen cursor-pointer theme-morph"
          >
            <IOSPlayPauseIcon isPlaying={isPlaying} size={18} />
          </motion.button>

          <ScrollWheelNumber
            label="Immersive Frequency Hz"
            testId="immersive-scroll-hz"
            value={method === 'binaural' ? beatHz : targetHz}
            min={method === 'pure' ? 20 : 0.5}
            max={method === 'pure' ? 1200 : 60}
            step={0.5}
            unit="Hz"
            decimals={1}
            onChange={adjustTargetHz}
            className="rounded-full bg-white/[0.06] border-0"
          />

          <span className="font-mono-ios text-[15px] text-white/80 pr-2 tabular-nums">
            {formatDuration(remainingSeconds)}
          </span>
        </div>
      </motion.div>
    </div>
  );
};

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { formatDeltaBadge, snapToStep } from '../../utils/audioMath';
import { playSoftTickSound, triggerHaptic } from '../../utils/haptics';
import { IOS_SPRING_RELEASE } from './IOSSpringControls';

export interface ScrollWheelNumberProps {
  value: number;
  onChange: (nextValue: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  decimals?: number;
  label: string;
  size?: 'sm' | 'md' | 'lg' | 'hero';
  formatValue?: (val: number) => string;
  testId?: string;
  className?: string;
}

export const ScrollWheelNumber: React.FC<ScrollWheelNumberProps> = ({
  value,
  onChange,
  min,
  max,
  step = 0.5,
  unit = '',
  decimals,
  label,
  size = 'md',
  formatValue,
  testId,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [isActive, setIsActive] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [deltaBadge, setDeltaBadge] = useState('');
  const [badgeVisible, setBadgeVisible] = useState(false);
  const [tickPulse, setTickPulse] = useState(0);

  const valueRef = useRef(value);
  valueRef.current = value;

  // Rolling 3s delta window + 2s fade-out tracking
  const windowAnchorRef = useRef<{ val: number; startedAt: number }>({ val: value, startedAt: 0 });
  const fadeTimerRef = useRef<number>(0);
  const activeIdleTimerRef = useRef<number>(0);

  const dragStateRef = useRef<{
    active: boolean;
    startY: number;
    lastY: number;
    accumPx: number;
    velocityPxPerSec: number;
    lastTime: number;
    moved: boolean;
  }>({
    active: false,
    startY: 0,
    lastY: 0,
    accumPx: 0,
    velocityPxPerSec: 0,
    lastTime: 0,
    moved: false,
  });
  const momentumRafRef = useRef<number>(0);

  const inferredDecimals =
    decimals !== undefined ? decimals : step < 1 ? Math.min(2, String(step).split('.')[1]?.length ?? 1) : 0;

  const clearTimers = useCallback(() => {
    if (fadeTimerRef.current) window.clearTimeout(fadeTimerRef.current);
    if (activeIdleTimerRef.current) window.clearTimeout(activeIdleTimerRef.current);
    if (momentumRafRef.current) window.cancelAnimationFrame(momentumRafRef.current);
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useEffect(() => {
    if (!isActive) return;
    const onDocDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsActive(false);
        setIsTyping(false);
      }
    };
    document.addEventListener('pointerdown', onDocDown);
    return () => document.removeEventListener('pointerdown', onDocDown);
  }, [isActive]);

  const applySteps = useCallback(
    (stepCount: number) => {
      if (stepCount === 0) return;
      const prev = valueRef.current;
      const rawNext = prev + stepCount * step;
      const next = snapToStep(rawNext, step, min, max);
      if (next === prev) return;

      valueRef.current = next;
      triggerHaptic(10);
      playSoftTickSound();
      onChange(next);
      setIsActive(true);
      setTickPulse((n) => n + 1);

      const now = Date.now();
      if (now - windowAnchorRef.current.startedAt > 3000 || windowAnchorRef.current.startedAt === 0) {
        windowAnchorRef.current = { val: prev, startedAt: now };
      }

      const cumulative = next - windowAnchorRef.current.val;
      const badge = formatDeltaBadge(cumulative, step, unit);
      if (badge) {
        setDeltaBadge(badge);
        setBadgeVisible(true);
      }

      if (fadeTimerRef.current) window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = window.setTimeout(() => {
        setBadgeVisible(false);
        windowAnchorRef.current.startedAt = 0;
      }, 2000);

      if (activeIdleTimerRef.current) window.clearTimeout(activeIdleTimerRef.current);
      activeIdleTimerRef.current = window.setTimeout(() => {
        setIsActive(false);
      }, 4500);
    },
    [max, min, onChange, step, unit]
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      if (isTyping) return;
      e.preventDefault();
      e.stopPropagation();

      if (momentumRafRef.current) {
        window.cancelAnimationFrame(momentumRafRef.current);
        momentumRafRef.current = 0;
      }

      const absDelta = Math.abs(e.deltaY);
      const direction = e.deltaY < 0 ? 1 : e.deltaY > 0 ? -1 : 0;
      if (direction === 0) return;

      const magnitude = absDelta >= 180 ? 3 : absDelta >= 90 ? 2 : 1;
      applySteps(direction * magnitude);
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [applySteps, isTyping]);

  const startMomentumScroll = useCallback(() => {
    let vel = dragStateRef.current.velocityPxPerSec;
    if (Math.abs(vel) < 160) return;

    let residualPx = 0;
    let lastTs = performance.now();
    const pxPerStep = 14;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      residualPx += vel * dt;
      vel *= Math.pow(0.035, dt);

      const steps = Math.trunc(residualPx / pxPerStep);
      if (steps !== 0) {
        residualPx -= steps * pxPerStep;
        applySteps(steps);
      }

      if (Math.abs(vel) > 95) {
        momentumRafRef.current = window.requestAnimationFrame(frame);
      } else {
        momentumRafRef.current = 0;
      }
    };

    momentumRafRef.current = window.requestAnimationFrame(frame);
  }, [applySteps]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isTyping) return;
    e.stopPropagation();
    if (momentumRafRef.current) {
      window.cancelAnimationFrame(momentumRafRef.current);
      momentumRafRef.current = 0;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      startY: e.clientY,
      lastY: e.clientY,
      accumPx: 0,
      velocityPxPerSec: 0,
      lastTime: performance.now(),
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    if (!ds.active || isTyping) return;
    e.stopPropagation();

    const dy = ds.lastY - e.clientY;
    const now = performance.now();
    const dt = Math.max(0.008, (now - ds.lastTime) / 1000);

    if (Math.abs(e.clientY - ds.startY) > 4) {
      ds.moved = true;
    }

    ds.accumPx += dy;
    const instantVel = dy / dt;
    ds.velocityPxPerSec = ds.velocityPxPerSec * 0.6 + instantVel * 0.4;
    ds.lastY = e.clientY;
    ds.lastTime = now;

    const pxPerStep = 12;
    const stepDelta = Math.trunc(ds.accumPx / pxPerStep);
    if (stepDelta !== 0) {
      ds.accumPx -= stepDelta * pxPerStep;
      applySteps(stepDelta);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    if (!ds.active) return;
    ds.active = false;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    if (!ds.moved) {
      if (!isActive) {
        setIsActive(true);
        if (activeIdleTimerRef.current) window.clearTimeout(activeIdleTimerRef.current);
        activeIdleTimerRef.current = window.setTimeout(() => setIsActive(false), 5000);
      } else {
        setDraftText(value.toFixed(inferredDecimals));
        setIsTyping(true);
        window.setTimeout(() => inputRef.current?.select(), 20);
      }
    } else {
      startMomentumScroll();
    }
  };

  const commitTypedValue = () => {
    const parsed = Number.parseFloat(draftText);
    if (Number.isFinite(parsed)) {
      const snapped = snapToStep(parsed, step, min, max);
      if (snapped !== valueRef.current) {
        triggerHaptic(10);
        playSoftTickSound();
        setTickPulse((n) => n + 1);
        onChange(snapped);
      }
    }
    setIsTyping(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (isTyping) return;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      applySteps(1);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      applySteps(-1);
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      applySteps(5);
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      applySteps(-5);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      setDraftText(value.toFixed(inferredDecimals));
      setIsTyping(true);
      window.setTimeout(() => inputRef.current?.select(), 20);
    }
  };

  const displayText = formatValue
    ? formatValue(value)
    : unit === '%'
    ? `${value.toFixed(inferredDecimals)}%`
    : unit
    ? `${value.toFixed(inferredDecimals)} ${unit}`
    : value.toFixed(inferredDecimals);

  const sizeClass =
    size === 'hero'
      ? 'min-h-[48px] min-w-[44px] px-3.5 py-1.5 text-[28px] font-bold tracking-tight rounded-[11px]'
      : size === 'lg'
      ? 'min-h-[44px] min-w-[44px] px-3 py-1.5 text-[20px] font-semibold rounded-[10px]'
      : size === 'sm'
      ? 'min-h-[44px] min-w-[44px] px-2.5 py-1 text-[13px] font-semibold rounded-[9px]'
      : 'min-h-[44px] min-w-[44px] px-3 py-1.5 text-[15px] font-semibold rounded-[10px]';

  return (
    <div
      ref={containerRef}
      role="spinbutton"
      tabIndex={0}
      data-testid={testId}
      data-scroll-picker="true"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      title={`${label} — scroll wheel or drag up/down to adjust`}
      className={`relative inline-flex items-center justify-center select-none touch-none cursor-ns-resize theme-morph ${sizeClass} ${
        isActive
          ? 'selected-glass-tint text-white specular-sheen ring-2 ring-[var(--env-accent-primary)]'
          : 'bg-[var(--ios-bg-tertiary)] text-white specular-sheen hover:bg-[#272730]'
      } ${className}`}
    >
      {/* Animated Cumulative Delta Badge (Slides down & fades in, then slides up & fades out after 2s) */}
      <AnimatePresence>
        {badgeVisible && deltaBadge && (
          <motion.span
            key="delta-badge"
            data-testid={testId ? `${testId}-delta` : undefined}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 z-30 whitespace-nowrap rounded-[7px] contrast-on-accent px-2 py-0.5 text-[11px] font-semibold font-mono-ios shadow-[0_6px_16px_rgba(0,0,0,0.45)]"
          >
            {deltaBadge}
          </motion.span>
        )}
      </AnimatePresence>

      {isTyping ? (
        <input
          ref={inputRef}
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          max={max}
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          onBlur={commitTypedValue}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commitTypedValue();
            } else if (e.key === 'Escape') {
              setIsTyping(false);
            }
          }}
          className="w-20 min-w-[5rem] bg-transparent text-center font-mono-ios text-[16px] text-white focus:outline-none"
        />
      ) : (
        <motion.div
          key={tickPulse}
          initial={tickPulse > 0 ? { scale: 1.1 } : false}
          animate={{ scale: 1 }}
          transition={IOS_SPRING_RELEASE}
          className="flex items-center gap-1.5 font-mono-ios tabular-nums whitespace-nowrap"
        >
          <span>{displayText}</span>
          <span
            aria-hidden="true"
            className={`text-[10px] leading-none transition-opacity ${
              isActive ? 'text-[var(--env-accent-primary)] opacity-100' : 'text-white/45 opacity-80'
            }`}
          >
            ↕
          </span>
        </motion.div>
      )}
    </div>
  );
};

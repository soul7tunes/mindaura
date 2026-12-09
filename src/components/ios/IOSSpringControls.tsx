import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, type PanInfo } from 'motion/react';
import { snapToStep } from '../../utils/audioMath';
import { playSoftTickSound, triggerHaptic } from '../../utils/haptics';

/* -------------------------------------------------------------------------- */
/* Apple iOS 26 Spring Physics Constants                                      */
/* -------------------------------------------------------------------------- */

export const IOS_TAP_GESTURE = {
  scale: 0.96,
  y: 1,
  opacity: 0.85,
  transition: { duration: 0.08 },
};

export const IOS_SPRING_RELEASE = {
  type: 'spring' as const,
  stiffness: 300,
  damping: 15,
};

/* -------------------------------------------------------------------------- */
/* 0. Liquid Glass Panel (@yu-cq/apple-ui GlassPanel Pattern)                 */
/* -------------------------------------------------------------------------- */

export interface GlassPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export const GlassPanel: React.FC<GlassPanelProps> = ({
  children,
  className = '',
  ...rest
}) => (
  <div
    className={`ios-liquid-glass rounded-[14px] ${className}`}
    {...rest}
  >
    {children}
  </div>
);

/* -------------------------------------------------------------------------- */
/* 1. iOS Spring Haptic Button (0.96 / 0.8 tap, stiffness 300 damping 20)     */
/* -------------------------------------------------------------------------- */

export interface IOSButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'tinted' | 'plain' | 'destructive';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

export const IOSButton: React.FC<IOSButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  className = '',
  disabled = false,
  children,
  onClick,
  style,
  type = 'button',
  ...rest
}) => {
  const variantClass =
    variant === 'primary'
      ? 'contrast-on-accent specular-sheen font-semibold'
      : variant === 'tinted'
      ? 'bg-white/[0.10] text-white specular-sheen font-semibold hover:bg-white/[0.15]'
      : variant === 'destructive'
      ? 'bg-[#FF453A]/18 text-[#FF453A] font-semibold'
      : variant === 'plain'
      ? 'bg-transparent text-white/85 hover:text-white font-medium'
      : 'bg-[var(--ios-bg-tertiary)] text-white specular-sheen font-medium hover:bg-[#272730]';

  const sizeClass =
    size === 'lg'
      ? 'min-h-[48px] min-w-[44px] px-5 py-2.5 text-[16px] rounded-[11px]'
      : size === 'sm'
      ? 'min-h-[44px] min-w-[44px] px-3.5 py-2 text-[14px] rounded-[10px]'
      : 'min-h-[44px] min-w-[44px] px-4 py-2.5 text-[15px] rounded-[11px]';

  return (
    <motion.button
      type={type}
      disabled={disabled}
      whileTap={disabled ? undefined : IOS_TAP_GESTURE}
      transition={IOS_SPRING_RELEASE}
      onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
        if (!disabled) triggerHaptic(10);
        onClick?.(e);
      }}
      style={style}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap select-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed theme-morph ${variantClass} ${sizeClass} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </motion.button>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. iOS Toggle Switch (Framer Motion Spring + 44x44+ Target)                */
/* -------------------------------------------------------------------------- */

interface IOSToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel: string;
  accentColor?: string;
}

export const IOSToggle: React.FC<IOSToggleProps> = ({
  checked,
  onChange,
  ariaLabel,
  accentColor = 'var(--env-accent-primary)',
}) => {
  return (
    <motion.button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      whileTap={IOS_TAP_GESTURE}
      transition={IOS_SPRING_RELEASE}
      onClick={() => {
        triggerHaptic(10);
        onChange(!checked);
      }}
      className="relative inline-flex min-h-[44px] min-w-[52px] items-center justify-center cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded-full"
    >
      <span
        className="relative inline-flex h-[31px] w-[51px] items-center rounded-full p-[2px] theme-morph"
        style={{
          backgroundColor: checked ? accentColor : 'rgba(120, 120, 128, 0.36)',
        }}
      >
        <motion.div
          animate={{ x: checked ? 20 : 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 24 }}
          className="h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
        />
      </span>
    </motion.button>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. iOS Segmented Control (@yu-cq/apple-ui layoutId Spring Pill)            */
/* -------------------------------------------------------------------------- */

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
}

interface IOSSegmentedControlProps<T extends string> {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}

export function IOSSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: IOSSegmentedControlProps<T>) {
  const layoutGroupId = useId();
  const count = Math.max(1, options.length);
  const dense = count >= 5;
  const hasLongLabels = options.some((o) => o.label.length > 10);

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="relative grid rounded-[12px] bg-[var(--ios-bg-tertiary)] p-[3px] min-h-[44px] items-center shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] theme-morph"
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <motion.button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            whileTap={IOS_TAP_GESTURE}
            transition={IOS_SPRING_RELEASE}
            onClick={() => {
              if (opt.id !== value) triggerHaptic(10);
              onChange(opt.id);
            }}
            style={active ? { color: 'var(--env-on-accent, #FFFFFF)' } : undefined}
            className={`relative z-10 min-h-[44px] cursor-pointer flex items-center justify-center rounded-[9px] text-center ${
              dense
                ? 'px-1 text-[11.5px] sm:text-[13px] whitespace-nowrap'
                : hasLongLabels
                ? 'px-1.5 py-1 text-[12px] sm:text-[13.5px] leading-[1.15] whitespace-normal'
                : 'px-2.5 text-[14px] whitespace-nowrap truncate'
            } ${active ? 'font-semibold' : 'font-medium text-white/60 hover:text-white/90'}`}
          >
            {active && (
              <motion.span
                layoutId={`segmented-pill-${layoutGroupId}`}
                transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                aria-hidden="true"
                className="segmented-pill absolute inset-0 rounded-[9px] specular-sheen"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Monochrome Matte Slider (touch-action: none, intentional thumb drag)    */
/* -------------------------------------------------------------------------- */

interface IOSSliderProps {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  ariaLabel: string;
  accentColor?: string;
}

export const IOSSlider: React.FC<IOSSliderProps> = ({
  value,
  min,
  max,
  step,
  onChange,
  ariaLabel,
  accentColor = 'var(--env-accent-primary)',
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const draggingRef = useRef(false);
  const valueRef = useRef(value);
  valueRef.current = value;

  const pendingGestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastY: number;
    onThumb: boolean;
    mode: 'pending' | 'drag-thumb' | 'scroll-page';
  } | null>(null);

  const momentumRafRef = useRef<number>(0);
  const velocityRef = useRef<number>(0);
  const lastMoveRef = useRef<{ val: number; time: number } | null>(null);

  const stopMomentum = useCallback(() => {
    if (momentumRafRef.current) {
      window.cancelAnimationFrame(momentumRafRef.current);
      momentumRafRef.current = 0;
    }
  }, []);

  useEffect(() => () => stopMomentum(), [stopMomentum]);

  const ratio = max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0;

  const valueFromClientX = useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!el) return valueRef.current;
      const rect = el.getBoundingClientRect();
      const usableW = Math.max(1, rect.width - 28);
      const localX = clientX - rect.left - 14;
      const pct = Math.min(1, Math.max(0, localX / usableW));
      const raw = min + pct * (max - min);
      return snapToStep(raw, step, min, max);
    },
    [min, max, step]
  );

  const startMomentumCoast = useCallback(() => {
    let vel = velocityRef.current;
    if (Math.abs(vel) < (max - min) * 0.05) return;
    let current = valueRef.current;
    let lastTs = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      current += vel * dt;
      vel *= Math.pow(0.04, dt);

      const snapped = snapToStep(current, step, min, max);
      if (snapped !== valueRef.current) {
        playSoftTickSound();
        onChange(snapped);
      }

      if (Math.abs(vel) > (max - min) * 0.03 && current > min && current < max) {
        momentumRafRef.current = window.requestAnimationFrame(frame);
      } else {
        momentumRafRef.current = 0;
      }
    };

    momentumRafRef.current = window.requestAnimationFrame(frame);
  }, [max, min, onChange, step]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    stopMomentum();

    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const usableW = Math.max(1, rect.width - 28);
    const thumbCenterX = rect.left + 14 + ratio * usableW;
    const onThumb = Math.abs(e.clientX - thumbCenterX) <= 24;

    if (!onThumb) {
      pendingGestureRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastY: e.clientY,
        onThumb: false,
        mode: 'scroll-page',
      };
      return;
    }

    pendingGestureRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastY: e.clientY,
      onThumb: true,
      mode: 'pending',
    };
    velocityRef.current = 0;
    lastMoveRef.current = { val: valueRef.current, time: performance.now() };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = pendingGestureRef.current;
    if (!g) return;
    e.stopPropagation();

    const dx = Math.abs(e.clientX - g.startX);
    const dy = Math.abs(e.clientY - g.startY);

    if (g.mode === 'pending') {
      if (dy > 5 && dy > dx) {
        g.mode = 'scroll-page';
        draggingRef.current = false;
        setDragging(false);
        const stepY = e.clientY - g.lastY;
        g.lastY = e.clientY;
        if (Math.abs(stepY) > 0) document.getElementById('ma-main-scroll')?.scrollBy(0, -stepY);
        return;
      }

      if (dx >= 3 && dx >= dy) {
        g.mode = 'drag-thumb';
        draggingRef.current = true;
        setDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
      } else {
        return;
      }
    }

    if (g.mode === 'scroll-page') {
      const stepY = e.clientY - g.lastY;
      g.lastY = e.clientY;
      if (Math.abs(stepY) > 0) document.getElementById('ma-main-scroll')?.scrollBy(0, -stepY);
      return;
    }

    if (g.mode === 'drag-thumb') {
      const next = valueFromClientX(e.clientX);
      const now = performance.now();
      if (lastMoveRef.current) {
        const dt = Math.max(0.008, (now - lastMoveRef.current.time) / 1000);
        const instantVel = (next - lastMoveRef.current.val) / dt;
        velocityRef.current = velocityRef.current * 0.55 + instantVel * 0.45;
      }
      lastMoveRef.current = { val: next, time: now };
      if (next !== valueRef.current) {
        playSoftTickSound();
        triggerHaptic(6);
        onChange(next);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = pendingGestureRef.current;
    pendingGestureRef.current = null;
    if (!g) return;
    e.stopPropagation();

    if (draggingRef.current) {
      draggingRef.current = false;
      setDragging(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      startMomentumCoast();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    let delta = 0;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') delta = step;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') delta = -step;
    else if (e.key === 'PageUp') delta = step * 5;
    else if (e.key === 'PageDown') delta = -step * 5;
    else if (e.key === 'Home') {
      e.preventDefault();
      playSoftTickSound();
      triggerHaptic(10);
      onChange(min);
      return;
    } else if (e.key === 'End') {
      e.preventDefault();
      playSoftTickSound();
      triggerHaptic(10);
      onChange(max);
      return;
    }
    if (delta !== 0) {
      e.preventDefault();
      const snapped = snapToStep(value + delta, step, min, max);
      if (snapped !== value) {
        playSoftTickSound();
        triggerHaptic(10);
        onChange(snapped);
      }
    }
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={0}
      data-slider="true"
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      style={{ touchAction: 'none' }}
      className="relative flex h-[44px] w-full items-center touch-none select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded-[8px]"
    >
      {/* 4px Monochrome Track */}
      <div className="relative h-[4px] w-full rounded-full bg-white/14 overflow-hidden pointer-events-none">
        <div
          className="absolute inset-y-0 left-0 rounded-full theme-morph"
          style={{
            width: `${ratio * 100}%`,
            backgroundColor: accentColor,
          }}
        />
      </div>

      {/* 28px Circular Thumb */}
      <motion.div
        animate={{ scale: dragging ? 1.1 : 1 }}
        transition={IOS_SPRING_RELEASE}
        style={{
          left: `calc(${ratio * 100}% - ${ratio * 28}px)`,
        }}
        className="pointer-events-none absolute top-1/2 -mt-[14px] h-[28px] w-[28px] rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.45)] border border-black/15 cursor-grab"
      />
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. Morphing Play / Pause SVG Icon (Spring Path Interpolation)              */
/* -------------------------------------------------------------------------- */

export const IOSPlayPauseIcon: React.FC<{ isPlaying: boolean; size?: number; className?: string }> = ({
  isPlaying,
  size = 18,
  className = '',
}) => {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      initial={false}
      animate={{ scale: isPlaying ? [0.92, 1] : [0.92, 1] }}
      transition={IOS_SPRING_RELEASE}
    >
      {isPlaying ? (
        <>
          <rect x="5" y="4" width="4.5" height="16" rx="1.2" />
          <rect x="14.5" y="4" width="4.5" height="16" rx="1.2" />
        </>
      ) : (
        <polygon points="6,4 20,12 6,20" />
      )}
    </motion.svg>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. Liquid Glass Bottom Sheet (Framer Motion Slide + Swipe-to-Dismiss)      */
/* -------------------------------------------------------------------------- */

interface IOSBottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export const IOSBottomSheet: React.FC<IOSBottomSheetProps> = ({ open, onClose, title, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 100 || info.velocity.y > 480) {
      triggerHaptic(10);
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[10000] flex items-end justify-center sm:items-center sm:p-4">
          {/* Backdrop Blur Overlay */}
          <motion.div
            key="sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => {
              triggerHaptic(10);
              onClose();
            }}
            style={{ backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)' }}
            className="fixed inset-0 bg-black/60"
            aria-hidden="true"
          />

          {/* Spring Slide-Up Sheet with Swipe-to-Dismiss */}
          <motion.div
            key="sheet-body"
            data-testid="bottom-sheet-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={title || 'Sheet'}
            initial={{ y: '100%', opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.85 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            drag="y"
            dragConstraints={{ top: 0 }}
            dragElastic={{ top: 0.06, bottom: 0.5 }}
            dragSnapToOrigin
            onDragEnd={handleDragEnd}
            className="relative z-10 w-full max-w-lg rounded-t-[16px] sm:rounded-[16px] ios-liquid-glass overflow-hidden pb-safe touch-pan-x"
          >
            {/* Grab Handle Header */}
            <div
              data-testid="bottom-sheet-handle"
              className="flex flex-col items-center pt-3 pb-2 cursor-grab active:cursor-grabbing"
            >
              <div
                className="h-[5px] w-[38px] rounded-full bg-white/30"
                aria-hidden="true"
              />
              {title && (
                <div className="mt-3 flex w-full items-center justify-between px-4 pb-2 border-b border-white/10">
                  <h3 className="ios-headline text-white">{title}</h3>
                  <motion.button
                    type="button"
                    whileTap={IOS_TAP_GESTURE}
                    transition={IOS_SPRING_RELEASE}
                    onClick={() => {
                      triggerHaptic(10);
                      onClose();
                    }}
                    className="min-h-[44px] min-w-[44px] px-2 text-[15px] font-semibold text-white/90 hover:text-white cursor-pointer flex items-center justify-end"
                  >
                    Done
                  </motion.button>
                </div>
              )}
            </div>

            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="max-h-[76vh] overflow-y-auto px-4 pb-5"
            >
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

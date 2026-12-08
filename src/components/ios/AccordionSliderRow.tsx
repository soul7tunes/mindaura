import React, { createContext, useCallback, useContext, useEffect, useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, Minus, Plus, RotateCcw } from 'lucide-react';
import { triggerHaptic } from '../../utils/haptics';
import { IOS_SPRING_RELEASE, IOS_TAP_GESTURE, IOSSlider } from './IOSSpringControls';

/* -------------------------------------------------------------------------- */
/* Exclusive Accordion Group Context (only ONE row open at a time)          */
/* -------------------------------------------------------------------------- */

interface AccordionGroupContextValue {
  openId: string | null;
  toggleId: (id: string) => void;
  closeAll: () => void;
}

const AccordionGroupContext = createContext<AccordionGroupContextValue | null>(null);

export const AccordionGroup: React.FC<{
  children: React.ReactNode;
  defaultOpenId?: string | null;
  onAnyExpand?: () => void;
}> = ({ children, defaultOpenId = null, onAnyExpand }) => {
  const [openId, setOpenId] = useState<string | null>(defaultOpenId);

  const toggleId = useCallback((id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  }, []);

  const closeAll = useCallback(() => {
    setOpenId(null);
  }, []);

  useEffect(() => {
    if (openId !== null) {
      onAnyExpand?.();
    }
  }, [openId, onAnyExpand]);

  return (
    <AccordionGroupContext.Provider value={{ openId, toggleId, closeAll }}>
      {children}
    </AccordionGroupContext.Provider>
  );
};

/* -------------------------------------------------------------------------- */
/* AccordionSliderRow (Layout Spring Stiffness 250 / Damping 25)              */
/* -------------------------------------------------------------------------- */

export interface AccordionSliderRowProps {
  id?: string;
  label: string;
  subtitle?: string;
  value: number;
  defaultValue: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  decimals?: number;
  formatValue?: (val: number) => string;
  onChange: (value: number) => void;
  accentColor?: string;
  testId?: string;
  leadingSlot?: React.ReactNode;
  expandedExtraAction?: React.ReactNode;
  isOpen?: boolean;
  onToggleOpen?: () => void;
  className?: string;
}

export const AccordionSliderRow: React.FC<AccordionSliderRowProps> = ({
  id,
  label,
  subtitle,
  value,
  defaultValue,
  min,
  max,
  step,
  unit = '',
  decimals,
  formatValue,
  onChange,
  accentColor = 'var(--env-accent-primary)',
  testId,
  leadingSlot,
  expandedExtraAction,
  isOpen: controlledOpen,
  onToggleOpen,
  className = '',
}) => {
  const autoId = useId();
  const rowId = id ?? autoId;
  const group = useContext(AccordionGroupContext);
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);

  const isOpen =
    controlledOpen !== undefined
      ? controlledOpen
      : group
      ? group.openId === rowId
      : uncontrolledOpen;

  const handleToggle = () => {
    triggerHaptic(10);
    if (onToggleOpen) {
      onToggleOpen();
    } else if (group) {
      group.toggleId(rowId);
    } else {
      setUncontrolledOpen((prev) => !prev);
    }
  };

  const inferredDecimals =
    decimals !== undefined ? decimals : step < 1 ? Math.min(2, String(step).split('.')[1]?.length ?? 1) : 0;

  const formattedValue = formatValue
    ? formatValue(value)
    : unit === '%'
    ? `${value.toFixed(inferredDecimals)}%`
    : unit
    ? `${value.toFixed(inferredDecimals)} ${unit}`
    : value.toFixed(inferredDecimals);

  const formattedDefault = formatValue
    ? formatValue(defaultValue)
    : unit === '%'
    ? `${defaultValue.toFixed(inferredDecimals)}%`
    : unit
    ? `${defaultValue.toFixed(inferredDecimals)} ${unit}`
    : defaultValue.toFixed(inferredDecimals);

  const isAtDefault = Math.abs(value - defaultValue) < Math.max(step * 0.01, 0.0001);

  return (
    <div
      data-testid={testId ? `${testId}-row` : undefined}
      data-accordion-open={isOpen ? 'true' : 'false'}
      className={`rounded-[12px] theme-morph ${
        isOpen ? 'bg-[var(--ios-bg-tertiary)]/60' : 'hover:bg-white/[0.03]'
      } ${className}`}
    >
      {/* Closed / Header Row: Label, optional toggle, current value, Chevron */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 min-h-[54px]">
        {leadingSlot && (
          // biome-ignore lint/a11y/noStaticElementInteractions: click shield only
          // biome-ignore lint/a11y/useKeyWithClickEvents: click shield only
          <div
            className="shrink-0"
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {leadingSlot}
          </div>
        )}

        <motion.button
          type="button"
          aria-expanded={isOpen}
          data-testid={testId ? `${testId}-trigger` : undefined}
          whileTap={IOS_TAP_GESTURE}
          transition={IOS_SPRING_RELEASE}
          onClick={handleToggle}
          className="flex flex-1 min-w-0 min-h-[44px] items-center justify-between gap-3 text-left cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded-[8px] px-1 -mx-1"
        >
          <div className="min-w-0">
            <div className="ios-subhead font-semibold text-white truncate">{label}</div>
            {subtitle && (
              <div className="ios-caption text-white/55 truncate">{subtitle}</div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              data-testid={testId ? `${testId}-value` : undefined}
              className="font-mono-ios text-[15px] font-semibold tabular-nums theme-morph"
              style={{ color: isOpen ? accentColor : 'var(--ios-label)' }}
            >
              {formattedValue}
            </span>
            <motion.span
              animate={{ rotate: isOpen ? 180 : 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 22 }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.07] text-white/70"
              aria-hidden="true"
            >
              <ChevronDown className="h-4 w-4" />
            </motion.span>
          </div>
        </motion.button>
      </div>

      {/* Expanded Slider Drawer (Height Spring Stiffness 250 / Damping 25, 0.1s Delayed Content Fade) */}
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="drawer"
            initial={{ height: 0, opacity: 0 }}
            animate={{
              height: 'auto',
              opacity: 1,
              transition: {
                height: { type: 'spring', stiffness: 250, damping: 25 },
                opacity: { duration: 0.18 },
              },
            }}
            exit={{
              height: 0,
              opacity: 0,
              transition: {
                height: { duration: 0.18, ease: [0.4, 0, 0.2, 1] },
                opacity: { duration: 0.12 },
              },
            }}
            style={{ overflow: 'hidden' }}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 0.2, delay: 0.1 } }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              className="px-3.5 pb-3.5 pt-1 border-t border-white/10 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 pt-1.5">
                <span className="ios-caption text-white/55">Value</span>
                <span className="font-mono-ios text-[14px] font-semibold tabular-nums text-white">
                  {formattedValue}
                </span>
                {expandedExtraAction && <div className="shrink-0">{expandedExtraAction}</div>}
              </div>

              {/* One clean line: - | slider | + | reset (reset space reserved) */}
              <div className="flex items-center gap-1.5">
                <motion.button
                  type="button"
                  aria-label={`Decrease ${label}`}
                  whileTap={IOS_TAP_GESTURE}
                  transition={IOS_SPRING_RELEASE}
                  onClick={() => { triggerHaptic(10); onChange(Math.max(min, value - step)); }}
                  className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[10px] bg-white/[0.07] text-white cursor-pointer"
                >
                  <Minus className="h-4 w-4" strokeWidth={2.4} />
                </motion.button>
                <div className="min-w-0 flex-1">
                  <IOSSlider
                    ariaLabel={label}
                    value={value}
                    min={min}
                    max={max}
                    step={step}
                    onChange={onChange}
                    accentColor={accentColor}
                  />
                </div>
                <motion.button
                  type="button"
                  aria-label={`Increase ${label}`}
                  whileTap={IOS_TAP_GESTURE}
                  transition={IOS_SPRING_RELEASE}
                  onClick={() => { triggerHaptic(10); onChange(Math.min(max, value + step)); }}
                  className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[10px] bg-white/[0.07] text-white cursor-pointer"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.4} />
                </motion.button>
                <motion.button
                  type="button"
                  data-testid={testId ? `${testId}-reset` : undefined}
                  aria-label={`Reset ${label} to ${formattedDefault}`}
                  aria-hidden={isAtDefault}
                  tabIndex={isAtDefault ? -1 : 0}
                  title={`Reset to ${formattedDefault}`}
                  whileTap={IOS_TAP_GESTURE}
                  transition={IOS_SPRING_RELEASE}
                  onClick={() => {
                    triggerHaptic(10);
                    onChange(defaultValue);
                  }}
                  className={`inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[10px] cursor-pointer theme-morph contrast-on-accent ${
                    isAtDefault ? 'invisible pointer-events-none' : ''
                  }`}
                >
                  <RotateCcw className="h-4 w-4" strokeWidth={2.2} />
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

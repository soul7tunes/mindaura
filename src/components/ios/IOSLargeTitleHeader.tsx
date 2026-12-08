import React, { useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';

interface IOSLargeTitleHeaderProps {
  title: string;
  eyebrow?: string;
  eyebrowColor?: string;
  rightAccessory?: React.ReactNode;
  testId?: string;
}

/**
 * Native iOS 18/26 Large Title header driven by Framer Motion useScroll + useTransform.
 * Smoothly scales from 34px down to 17px (scale 1 -> 0.5) and fades into the sticky
 * navigation bar as the user scrolls down.
 */
export const IOSLargeTitleHeader: React.FC<IOSLargeTitleHeaderProps> = ({
  title,
  eyebrow,
  eyebrowColor,
  rightAccessory,
  testId,
}) => {
  const containerRef = useRef<HTMLElement | null>(null);
  if (!containerRef.current && typeof document !== 'undefined') {
    containerRef.current = document.getElementById('ma-main-scroll');
  }
  const { scrollY } = useScroll({ container: containerRef });
  const titleScale = useTransform(scrollY, [0, 64], [1, 0.5]);
  const titleOpacity = useTransform(scrollY, [0, 52], [1, 0]);
  const titleY = useTransform(scrollY, [0, 64], [0, -10]);

  return (
    <div
      data-testid={testId}
      className="flex flex-wrap items-end justify-between gap-4 pt-1"
    >
      <div className="min-w-0">
        {eyebrow && (
          <p
            className="ios-caption uppercase tracking-wider text-white/60"
            style={eyebrowColor ? { color: eyebrowColor } : undefined}
          >
            {eyebrow}
          </p>
        )}
        <motion.h1
          style={{
            scale: titleScale,
            opacity: titleOpacity,
            y: titleY,
            transformOrigin: 'left center',
          }}
          className="ios-large-title text-white mt-0.5 will-change-transform"
        >
          {title}
        </motion.h1>
      </div>

      {rightAccessory && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {rightAccessory}
        </div>
      )}
    </div>
  );
};

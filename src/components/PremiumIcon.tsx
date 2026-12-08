import React from 'react';

/**
 * PremiumIcon — Ultimate Luxury UI Framework §14.
 * No flat Lucide icon directly: 2.5px stroke, subtle drop-shadow 3D pop,
 * squircle container with inner shadow + outer highlight, gradient fill
 * when active, contrast-paired symbol (dark tile -> light symbol and back).
 */
export const PremiumIcon: React.FC<{
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  active?: boolean;
  size?: 'sm' | 'md';
}> = ({ icon: Icon, active = false, size = 'md' }) => (
  <span
    aria-hidden="true"
    className={`premium-icon ${active ? 'premium-icon-active' : ''} ${
      size === 'sm' ? 'premium-icon-sm' : ''
    }`}
  >
    <Icon className="premium-icon-glyph" strokeWidth={2.5} />
  </span>
);

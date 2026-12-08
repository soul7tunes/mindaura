import type {
  AudioPreset,
  BrainwaveBandId,
  PulseShape,
} from '../types/audio';

export const SAFE_DEFAULT_VOLUME = 0.35;
export const SLEEP_FADE_DURATION_SECONDS = 30;
export const MAX_CARRIER_HZ = 1200;
export const MIN_CARRIER_HZ = 40;
export const MAX_BEAT_HZ = 100;
export const MIN_BEAT_HZ = 0.5;

export function roundTo(value: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function clampVolume(volume: number): number {
  return roundTo(clamp(volume, 0, 1), 3);
}

export function clampFrequency(hz: number, min = MIN_CARRIER_HZ, max = MAX_CARRIER_HZ): number {
  return roundTo(clamp(hz, min, max), 2);
}

/**
 * Calculates the binaural beat frequency difference between left and right ears.
 */
export function calculateBeatDifference(leftHz: number, rightHz: number): number {
  return roundTo(Math.abs(rightHz - leftHz), 2);
}

/**
 * Computes the right-channel frequency given a left carrier and desired beat difference.
 */
export function computeRightFromBeat(leftHz: number, beatHz: number): number {
  const safeLeft = clampFrequency(leftHz);
  const safeBeat = clamp(beatHz, 0, MAX_BEAT_HZ);
  return roundTo(clamp(safeLeft + safeBeat, MIN_CARRIER_HZ, MAX_CARRIER_HZ + MAX_BEAT_HZ), 2);
}

/**
 * Classifies a modulation or beat frequency into approximate EEG rhythm ranges.
 * Educational reference only; listening does not guarantee a brainwave state.
 */
export function classifyBrainwaveBand(hz: number): BrainwaveBandId {
  const absHz = Math.abs(hz);
  if (absHz < 4) return 'delta';
  if (absHz < 8) return 'theta';
  if (absHz < 13) return 'alpha';
  if (absHz < 30) return 'beta';
  return 'gamma';
}

/**
 * Computes stereo left/right channel gain multipliers from a balance parameter (-1 to +1).
 */
export function computeChannelBalances(balance: number): { leftGain: number; rightGain: number } {
  const b = clamp(balance, -1, 1);
  // Balance 0 -> L: 1.0, R: 1.0. Balance -1 -> L: 1.0, R: 0.0. Balance +1 -> L: 0.0, R: 1.0.
  const leftGain = roundTo(b <= 0 ? 1 : 1 - b, 3);
  const rightGain = roundTo(b >= 0 ? 1 : 1 + b, 3);
  return { leftGain, rightGain };
}

/**
 * Computes normalized modulation envelope [1 - depth, 1] for an isochronic pulse at phase [0..1).
 */
export function computeIsochronicEnvelope(
  phase: number,
  depth: number,
  shape: PulseShape
): number {
  const d = clamp(depth, 0, 1);
  const p = ((phase % 1) + 1) % 1;
  let wave = 0; // normalized [0, 1]

  if (shape === 'sine') {
    wave = 0.5 * (1 - Math.cos(2 * Math.PI * p));
  } else if (shape === 'triangle') {
    wave = p < 0.5 ? p * 2 : (1 - p) * 2;
  } else {
    // smooth-square: raised cosine edges
    if (p < 0.1) {
      wave = 0.5 * (1 - Math.cos((p / 0.1) * Math.PI));
    } else if (p < 0.5) {
      wave = 1;
    } else if (p < 0.6) {
      wave = 0.5 * (1 + Math.cos(((p - 0.5) / 0.1) * Math.PI));
    } else {
      wave = 0;
    }
  }

  return roundTo(1 - d + d * wave, 4);
}

/**
 * Formats seconds into MM:SS or HH:MM:SS for session timers.
 */
export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Validates custom preset input before saving.
 */
export function validatePresetInput(input: {
  name?: string;
  durationMinutes?: number;
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const trimmed = (input.name ?? '').trim();
  if (!trimmed) {
    errors.push('Preset name is required.');
  } else if (trimmed.length > 60) {
    errors.push('Preset name must be 60 characters or fewer.');
  }

  const dur = input.durationMinutes ?? 0;
  if (!Number.isFinite(dur) || dur < 1 || dur > 240) {
    errors.push('Duration must be between 1 and 240 minutes.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Resolves the effective target frequency (in Hz) for a given preset.
 */
export function getPresetTargetHz(preset: Pick<AudioPreset, 'method' | 'binaural' | 'isochronic' | 'pure'>): number {
  if (preset.method === 'binaural') {
    return calculateBeatDifference(preset.binaural.leftFrequency, preset.binaural.rightFrequency);
  }
  if (preset.method === 'isochronic') {
    return preset.isochronic.pulseFrequency;
  }
  return preset.pure.frequency;
}

/**
 * Snaps a continuous or stepped numeric adjustment cleanly to discrete steps within [min, max].
 */
export function snapToStep(value: number, step: number, min: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(step) || step <= 0) {
    return clamp(min, min, max);
  }
  const decimals = step < 1 ? Math.min(4, Math.max(1, String(step).split('.')[1]?.length ?? 2)) : 0;
  const clamped = clamp(value, min, max);
  const steps = Math.round((clamped - min) / step);
  const snapped = min + steps * step;
  return roundTo(clamp(snapped, min, max), decimals);
}

/**
 * Formats a cumulative adjustment delta badge (e.g., "▲ +2.5 Hz", "▼ −1%").
 */
export function formatDeltaBadge(delta: number, step: number, unit = ''): string {
  if (!Number.isFinite(delta) || Math.abs(delta) < step * 0.25) {
    return '';
  }
  const decimals = step < 1 ? Math.min(2, String(step).split('.')[1]?.length ?? 1) : 0;
  const rounded = roundTo(delta, decimals);
  if (rounded === 0) return '';
  const arrow = rounded > 0 ? '▲ +' : '▼ −';
  const mag = Math.abs(rounded).toFixed(decimals);
  const trimmedUnit = unit.trim();
  if (!trimmedUnit) {
    return `${arrow}${mag}`;
  }
  return trimmedUnit === '%' ? `${arrow}${mag}%` : `${arrow}${mag} ${trimmedUnit}`;
}

/**
 * Linear interpolation helper for smooth audio visualizer & particle transitions.
 */
export function lerp(start: number, end: number, t: number): number {
  const safeT = clamp(t, 0, 1);
  return start + (end - start) * safeT;
}

function channelRelativeLuminance(channel255: number): number {
  const s = channel255 / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/**
 * Computes WCAG 2.1 contrast ratio between two hex colors (#RRGGBB).
 */
export function getContrastRatio(hexA: string, hexB: string): number {
  const parse = (hex: string) => {
    const clean = hex.replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const r = Number.parseInt(full.slice(0, 2), 16) || 0;
    const g = Number.parseInt(full.slice(2, 4), 16) || 0;
    const b = Number.parseInt(full.slice(4, 6), 16) || 0;
    return (
      0.2126 * channelRelativeLuminance(r) +
      0.7152 * channelRelativeLuminance(g) +
      0.0722 * channelRelativeLuminance(b)
    );
  };
  const l1 = parse(hexA);
  const l2 = parse(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return roundTo((lighter + 0.05) / (darker + 0.05), 2);
}

/**
 * Returns '#000000' or '#FFFFFF' to guarantee >= 4.5:1 WCAG contrast on dynamic theme accents.
 */
export function getContrastTextColor(bgHex: string): '#000000' | '#FFFFFF' {
  const vsWhite = getContrastRatio(bgHex, '#FFFFFF');
  const vsBlack = getContrastRatio(bgHex, '#000000');
  return vsBlack >= vsWhite ? '#000000' : '#FFFFFF';
}

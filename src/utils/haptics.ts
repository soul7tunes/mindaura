let uiTickCtx: AudioContext | null = null;
let lastTickAt = 0;
let uiSoundEffectsEnabled = true;

export function setUiSoundEffectsEnabled(enabled: boolean): void {
  uiSoundEffectsEnabled = enabled;
}

export function isUiSoundEffectsEnabled(): boolean {
  return uiSoundEffectsEnabled;
}

/**
 * Subtle tactile haptic pulse for buttons, accordions, and dial adjustments.
 * Safe no-op on browsers or devices without Vibration API support.
 */
export function triggerHaptic(durationMs = 10): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(durationMs);
    }
  } catch {
    // Ignore vibration permission or platform errors
  }
}

/**
 * Ultra-subtle, low-volume analog dial tick for slider / step adjustments.
 * Runs on an isolated AudioContext so the main Web Audio DSP graph is never touched.
 */
export function playSoftTickSound(enabled = uiSoundEffectsEnabled): void {
  if (!enabled || typeof window === 'undefined') return;
  const nowMs = performance.now();
  if (nowMs - lastTickAt < 48) return;
  lastTickAt = nowMs;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!uiTickCtx) {
      uiTickCtx = new AudioCtx();
    }
    if (uiTickCtx.state === 'suspended') {
      void uiTickCtx.resume().catch(() => {});
    }

    const t = uiTickCtx.currentTime;
    const osc = uiTickCtx.createOscillator();
    const gain = uiTickCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1150, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.016);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.016, t + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);

    osc.connect(gain);
    gain.connect(uiTickCtx.destination);

    osc.start(t);
    osc.stop(t + 0.02);
  } catch {
    // Ignore audio context autoplay restrictions
  }
}

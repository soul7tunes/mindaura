import type {
  AppSettings,
  AudioMethod,
  AudioPreset,
  BinauralConfig,
  IsochronicConfig,
  MixerLayer,
  PureToneConfig,
  SessionRecord,
} from '../types/audio';
import { SAFE_DEFAULT_VOLUME } from './audioMath';

const KEYS = {
  presets: 'mindaura_custom_presets_v1',
  sessions: 'mindaura_sessions_v1',
  settings: 'mindaura_settings_v1',
  studioState: 'mindaura_studio_state_v1',
  studioTooltipSeen: 'mindaura_studio_tooltip_seen_v1',
};

export interface PersistedStudioState {
  activePresetId: string | null;
  sessionName: string;
  method: AudioMethod;
  binaural: BinauralConfig;
  isochronic: IsochronicConfig;
  pure: PureToneConfig;
  masterVolume: number;
  durationMinutes: number;
  layers: MixerLayer[];
}

export const DEFAULT_SETTINGS: AppSettings = {
  themeMode: 'system',
  themeOverride: 'auto',
  manualTheme: 'alpha',
  defaultVisualizer: 'circular',
  animationIntensity: 'medium',
  reducedMotion: false,
  lightweightVisualizer: false,
  defaultMasterVolume: SAFE_DEFAULT_VOLUME,
  fadeInSeconds: 2.5,
  fadeOutSeconds: 3.0,
  showHeadphoneNotice: true,
  uiSoundEffects: true,
};


// --- Validation helpers -----------------------------------------------------
// localStorage can hold corrupt/legacy/hand-edited values; never cast blindly
// (a bad enum used to white-screen the app on every load).
const BANDS = ['delta', 'theta', 'alpha', 'beta', 'gamma'] as const;
const METHODS = ['binaural', 'isochronic', 'pure'] as const;
const SOUND_IDS = [
  'rain', 'ocean', 'forest', 'wind', 'stream', 'fireplace', 'night', 'birds',
  'white-noise', 'pink-noise', 'brown-noise', 'ambient-pad', 'piano-ambience',
] as const;
const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, fallback: number, min: number, max: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const str = (v: unknown, fallback: string): string =>
  typeof v === 'string' && v.length > 0 ? v.slice(0, 200) : fallback;
const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);
const oneOf = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;

function validBinaural(v: unknown): BinauralConfig | null {
  if (!isObj(v)) return null;
  return {
    leftFrequency: num(v.leftFrequency, 200, 20, 2000),
    rightFrequency: num(v.rightFrequency, 210, 20, 2000),
    balance: num(v.balance, 0, -1, 1),
    volume: num(v.volume, 0.5, 0, 1),
  };
}
function validIsochronic(v: unknown): IsochronicConfig | null {
  if (!isObj(v)) return null;
  return {
    carrierFrequency: num(v.carrierFrequency, 200, 20, 2000),
    pulseFrequency: num(v.pulseFrequency, 10, 0.1, 100),
    pulseDepth: num(v.pulseDepth, 0.8, 0, 1),
    pulseShape: oneOf(v.pulseShape, ['sine', 'smooth-square', 'triangle'] as const, 'sine'),
    volume: num(v.volume, 0.5, 0, 1),
  };
}
function validPure(v: unknown): PureToneConfig | null {
  if (!isObj(v)) return null;
  return {
    frequency: num(v.frequency, 432, 20, 20000),
    waveform: oneOf(v.waveform, ['sine', 'square', 'triangle', 'sawtooth'] as const, 'sine'),
    volume: num(v.volume, 0.5, 0, 1),
  };
}
function validLayers(v: unknown): MixerLayer[] | null {
  if (!Array.isArray(v)) return null;
  const out: MixerLayer[] = [];
  for (const item of v.slice(0, 32)) {
    if (!isObj(item)) continue;
    out.push({
      id: str(item.id, `layer-${out.length}`),
      soundId: oneOf(item.soundId, SOUND_IDS, 'rain'),
      enabled: bool(item.enabled, false),
      volume: num(item.volume, 0.3, 0, 1),
    });
  }
  return out;
}
function validPreset(v: unknown): AudioPreset | null {
  if (!isObj(v)) return null;
  const binaural = validBinaural(v.binaural);
  const isochronic = validIsochronic(v.isochronic);
  const pure = validPure(v.pure);
  const layers = validLayers(v.layers);
  if (!binaural || !isochronic || !pure || !layers) return null;
  const band = oneOf(v.band, BANDS, 'alpha');
  return {
    id: str(v.id, `preset-${Math.abs(JSON.stringify(v).length)}`),
    name: str(v.name, 'Custom Preset'),
    description: str(v.description, ''),
    band,
    method: oneOf(v.method, METHODS, 'binaural'),
    binaural,
    isochronic,
    pure,
    layers: layers.map((l) => ({ soundId: l.soundId, volume: l.volume, enabled: l.enabled })),
    theme: oneOf(v.theme, BANDS, band),
    durationMinutes: num(v.durationMinutes, 25, 1, 480),
    fadeInSeconds: num(v.fadeInSeconds, 2.5, 0, 60),
    fadeOutSeconds: num(v.fadeOutSeconds, 3, 0, 60),
    isBuiltIn: false,
    createdAt: typeof v.createdAt === 'string' ? v.createdAt : undefined,
  };
}

export function loadCustomPresets(): AudioPreset[] {
  try {
    const raw = localStorage.getItem(KEYS.presets);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(validPreset).filter((p): p is AudioPreset => p !== null).slice(0, 100);
  } catch {
    return [];
  }
}

export function saveCustomPresets(presets: AudioPreset[]): void {
  try {
    localStorage.setItem(KEYS.presets, JSON.stringify(presets));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSessions(): SessionRecord[] {
  try {
    const raw = localStorage.getItem(KEYS.sessions);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: SessionRecord[] = [];
    for (const item of parsed.slice(0, 200)) {
      if (!isObj(item)) continue;
      out.push({
        id: str(item.id, `session-${out.length}`),
        name: str(item.name, 'Session'),
        method: oneOf(item.method, METHODS, 'binaural'),
        targetHz: num(item.targetHz, 10, 0, 20000),
        band: oneOf(item.band, BANDS, 'alpha'),
        durationMinutes: num(item.durationMinutes, 25, 0, 480),
        completedMinutes: num(item.completedMinutes, 0, 0, 480),
        startedAt: str(item.startedAt, new Date(0).toISOString()),
        completed: bool(item.completed, false),
      });
    }
    return out;
  } catch {
    return [];
  }
}

export function saveSessions(sessions: SessionRecord[]): void {
  try {
    localStorage.setItem(KEYS.sessions, JSON.stringify(sessions.slice(0, 50)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEYS.settings);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed: unknown = JSON.parse(raw);
    if (!isObj(parsed)) return DEFAULT_SETTINGS;
    const d = DEFAULT_SETTINGS;
    return {
      // Migration: removed 'dynamic-frequency' and standalone Dark
      // ('system-dark') themes fall back to System.
      themeMode:
        parsed.themeMode === 'dynamic-frequency' || parsed.themeMode === 'system-dark'
          ? 'system'
          : oneOf(parsed.themeMode, ['system', 'midnight-black', 'pearl-light'] as const, d.themeMode),
      themeOverride: parsed.themeOverride === 'auto' ? 'auto' : oneOf(parsed.themeOverride, BANDS, 'auto'),
      manualTheme: oneOf(parsed.manualTheme, BANDS, d.manualTheme),
      defaultVisualizer: oneOf(parsed.defaultVisualizer, ['spectrum', 'oscilloscope', 'circular', 'particles', 'sphere', 'fluid', 'cosmic'] as const, d.defaultVisualizer),
      animationIntensity: oneOf(parsed.animationIntensity, ['low', 'medium', 'high'] as const, d.animationIntensity),
      reducedMotion: bool(parsed.reducedMotion, d.reducedMotion),
      lightweightVisualizer: bool(parsed.lightweightVisualizer, d.lightweightVisualizer),
      defaultMasterVolume: num(parsed.defaultMasterVolume, d.defaultMasterVolume, 0, 1),
      fadeInSeconds: num(parsed.fadeInSeconds, d.fadeInSeconds, 0, 60),
      fadeOutSeconds: num(parsed.fadeOutSeconds, d.fadeOutSeconds, 0, 60),
      showHeadphoneNotice: bool(parsed.showHeadphoneNotice, d.showHeadphoneNotice),
      uiSoundEffects: bool(parsed.uiSoundEffects, d.uiSoundEffects),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(KEYS.settings, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadStudioState(): Partial<PersistedStudioState> | null {
  try {
    const raw = localStorage.getItem(KEYS.studioState);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isObj(parsed)) return null;
    const out: Partial<PersistedStudioState> = {};
    if (typeof parsed.activePresetId === 'string' || parsed.activePresetId === null) {
      out.activePresetId = parsed.activePresetId;
    }
    if (typeof parsed.sessionName === 'string') out.sessionName = parsed.sessionName.slice(0, 200);
    out.method = oneOf(parsed.method, METHODS, 'binaural');
    const binaural = validBinaural(parsed.binaural);
    if (binaural) out.binaural = binaural;
    const isochronic = validIsochronic(parsed.isochronic);
    if (isochronic) out.isochronic = isochronic;
    const pure = validPure(parsed.pure);
    if (pure) out.pure = pure;
    if (typeof parsed.masterVolume === 'number' && Number.isFinite(parsed.masterVolume)) {
      out.masterVolume = num(parsed.masterVolume, SAFE_DEFAULT_VOLUME, 0, 1);
    }
    if (typeof parsed.durationMinutes === 'number' && Number.isFinite(parsed.durationMinutes)) {
      out.durationMinutes = num(parsed.durationMinutes, 25, 1, 480);
    }
    const layers = validLayers(parsed.layers);
    if (layers) out.layers = layers;
    return out;
  } catch {
    return null;
  }
}

export function saveStudioState(state: PersistedStudioState): void {
  try {
    localStorage.setItem(KEYS.studioState, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function hasSeenStudioTooltip(): boolean {
  try {
    return localStorage.getItem(KEYS.studioTooltipSeen) === '1';
  } catch {
    return false;
  }
}

export function markStudioTooltipSeen(): void {
  try {
    localStorage.setItem(KEYS.studioTooltipSeen, '1');
  } catch {
    // Ignore
  }
}

export function clearAllLocalData(): void {
  try {
    localStorage.removeItem(KEYS.presets);
    localStorage.removeItem(KEYS.sessions);
    localStorage.removeItem(KEYS.settings);
    localStorage.removeItem(KEYS.studioState);
    localStorage.removeItem(KEYS.studioTooltipSeen);
  } catch {
    // Ignore
  }
}

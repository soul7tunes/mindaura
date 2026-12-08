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
  themeMode: 'system-dark',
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

export function loadCustomPresets(): AudioPreset[] {
  try {
    const raw = localStorage.getItem(KEYS.presets);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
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
    return Array.isArray(parsed) ? parsed : [];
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
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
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
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as Partial<PersistedStudioState>;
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

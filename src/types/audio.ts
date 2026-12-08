export type AppSection =
  | 'home'
  | 'studio'
  | 'immersive'
  | 'library'
  | 'sessions'
  | 'presets'
  | 'science'
  | 'settings';

export type AudioMethod = 'binaural' | 'isochronic' | 'pure';

export type PureWaveform = 'sine' | 'square' | 'triangle' | 'sawtooth';

export type PulseShape = 'sine' | 'smooth-square' | 'triangle';

export type BrainwaveBandId = 'delta' | 'theta' | 'alpha' | 'beta' | 'gamma';

export type VisualizerMode =
  | 'spectrum'
  | 'oscilloscope'
  | 'circular'
  | 'particles'
  | 'sphere'
  | 'fluid'
  | 'cosmic';

export type SoundId =
  | 'rain'
  | 'ocean'
  | 'forest'
  | 'wind'
  | 'stream'
  | 'fireplace'
  | 'night'
  | 'birds'
  | 'white-noise'
  | 'pink-noise'
  | 'brown-noise'
  | 'ambient-pad'
  | 'piano-ambience';

export type PlaybackStatus = 'stopped' | 'playing' | 'paused';

export type AnimationIntensity = 'low' | 'medium' | 'high';

export interface BinauralConfig {
  leftFrequency: number;
  rightFrequency: number;
  balance: number; // -1 (left) to +1 (right)
  volume: number; // 0 to 1
}

export interface IsochronicConfig {
  carrierFrequency: number;
  pulseFrequency: number;
  pulseDepth: number; // 0 to 1
  pulseShape: PulseShape;
  volume: number; // 0 to 1
}

export interface PureToneConfig {
  frequency: number;
  waveform: PureWaveform;
  volume: number; // 0 to 1
}

export interface MixerLayer {
  id: string;
  soundId: SoundId;
  enabled: boolean;
  volume: number; // 0 to 1
}

export interface AudioPreset {
  id: string;
  name: string;
  description: string;
  band: BrainwaveBandId;
  method: AudioMethod;
  binaural: BinauralConfig;
  isochronic: IsochronicConfig;
  pure: PureToneConfig;
  layers: Array<{ soundId: SoundId; volume: number; enabled: boolean }>;
  theme: BrainwaveBandId;
  durationMinutes: number;
  fadeInSeconds: number;
  fadeOutSeconds: number;
  isBuiltIn?: boolean;
  createdAt?: string;
}

export interface SessionRecord {
  id: string;
  name: string;
  method: AudioMethod;
  targetHz: number;
  band: BrainwaveBandId;
  durationMinutes: number;
  completedMinutes: number;
  startedAt: string;
  completed: boolean;
}

export type ThemeMode = 'system' | 'midnight-black' | 'pearl-light';
/** Surface theme after resolving 'system' against the device color scheme.
 * 'system-dark' is internal only (System in device-dark mode), not a selectable theme. */
export type ResolvedSurfaceTheme = 'system-dark' | 'midnight-black' | 'pearl-light';

export interface AppSettings {
  themeMode: ThemeMode;
  themeOverride: BrainwaveBandId | 'auto';
  manualTheme: BrainwaveBandId;
  defaultVisualizer: VisualizerMode;
  animationIntensity: AnimationIntensity;
  reducedMotion: boolean;
  lightweightVisualizer: boolean;
  defaultMasterVolume: number;
  fadeInSeconds: number;
  fadeOutSeconds: number;
  showHeadphoneNotice: boolean;
  uiSoundEffects: boolean;
}

export interface BrainwaveBandInfo {
  id: BrainwaveBandId;
  name: string;
  rangeLabel: string;
  minHz: number;
  maxHz: number;
  summary: string;
  educationalNote: string;
  themeLabel: string;
  accentHex: string;
  defaultPresetId: string;
}

export interface SoundDefinition {
  id: SoundId;
  name: string;
  category: 'Nature' | 'Noise Colors' | 'Musical Ambience';
  description: string;
  synthesisMethod: string;
  defaultVolume: number;
}

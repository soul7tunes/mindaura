import type { BrainwaveBandId, BrainwaveBandInfo } from '../types/audio';

export const BRAINWAVE_BANDS: BrainwaveBandInfo[] = [
  {
    id: 'delta',
    name: 'Delta',
    rangeLabel: '0.5–4 Hz',
    minHz: 0.5,
    maxHz: 4,
    summary: 'Slow, high-amplitude neural oscillations most commonly recorded during deep, non-REM sleep stages.',
    educationalNote:
      'In electroencephalography (EEG), delta activity (0.5–4 Hz) predominates in slow-wave sleep. Listening to low beat frequencies does not guarantee sleep onset, though calm low-pitched audio is often used in wind-down routines.',
    themeLabel: 'Deep Indigo Night',
    accentHex: '#5E5CE6',
    defaultPresetId: 'preset-delta-night',
  },
  {
    id: 'theta',
    name: 'Theta',
    rangeLabel: '4–8 Hz',
    minHz: 4,
    maxHz: 8,
    summary: 'Mid-slow EEG rhythms observed during drowsiness, quiet daydreaming, REM phases, and meditative absorption.',
    educationalNote:
      'Theta rhythms (4–8 Hz) appear across hippocampal and cortical networks during memory encoding and inward attention. Auditory beats in this band are exploratory acoustic cues rather than proven neurological triggers.',
    themeLabel: 'Violet Twilight',
    accentHex: '#BF5AF2',
    defaultPresetId: 'preset-theta-horizon',
  },
  {
    id: 'alpha',
    name: 'Alpha',
    rangeLabel: '8–13 Hz',
    minHz: 8,
    maxHz: 13,
    summary: 'Prominent posterior cortical rhythms recorded when awake with eyes closed or during relaxed, unhurried rest.',
    educationalNote:
      'Alpha oscillations (8–13 Hz) were the first human EEG waves described by Hans Berger in 1929. They decrease during visual attention and increase during quiet rest. Audio presets around 10 Hz provide a steady acoustic backdrop.',
    themeLabel: 'Turquoise Horizon',
    accentHex: '#64D2FF',
    defaultPresetId: 'preset-alpha-flow',
  },
  {
    id: 'beta',
    name: 'Beta',
    rangeLabel: '13–30 Hz',
    minHz: 13,
    maxHz: 30,
    summary: 'Faster, lower-amplitude rhythms associated with active waking thought, sensory monitoring, and motor planning.',
    educationalNote:
      'Beta activity (13–30 Hz) spans low beta (13–15 Hz) through high beta (20–30 Hz). Evidence for cognitive enhancement from beta-range auditory stimulation remains mixed across peer-reviewed studies.',
    themeLabel: 'Electric Blue',
    accentHex: '#0A84FF',
    defaultPresetId: 'preset-beta-clarity',
  },
  {
    id: 'gamma',
    name: 'Gamma',
    rangeLabel: '30–100 Hz',
    minHz: 30,
    maxHz: 100,
    summary: 'High-frequency oscillations studied in sensory binding, rapid feature integration, and auditory steady-state responses.',
    educationalNote:
      '40 Hz auditory stimulation reliably evokes an auditory steady-state response (ASSR) in auditory cortex EEG recordings. Broader downstream clinical claims remain under active scientific investigation.',
    themeLabel: 'Solar Amber',
    accentHex: '#FF9F0A',
    defaultPresetId: 'preset-gamma-40hz',
  },
];

export const ADDITIONAL_EEG_RHYTHMS = [
  {
    name: 'Mu Rhythm',
    range: '8–13 Hz',
    region: 'Sensorimotor cortex',
    description:
      'Shares the same frequency band as Alpha but originates over the motor cortex and attenuates during physical movement or motor imagery.',
  },
  {
    name: 'Sensorimotor Rhythm (SMR)',
    range: '12–15 Hz',
    region: 'Sensorimotor strip',
    description:
      'An idle rhythm over the sensorimotor cortex associated with physical stillness and calm readiness while awake.',
  },
  {
    name: 'Sigma (Sleep Spindles)',
    range: '12–16 Hz',
    region: 'Thalamocortical loop',
    description:
      'Short 0.5–2 second bursts characteristic of Stage N2 non-REM sleep, studied for their role in sensory gating and memory consolidation.',
  },
];

export interface BandThemePalette {
  label: string;
  bgPrimary: string;
  bgSecondary: string;
  primary: string;
  onAccent: '#000000' | '#FFFFFF';
  secondary: string;
  tertiary: string;
  glowRgba: string;
  metaThemeColor: string;
}

export const THEME_META: Record<BrainwaveBandId, BandThemePalette> = {
  delta: {
    label: 'Delta · Deep Indigo',
    bgPrimary: '#050507',
    bgSecondary: '#121216',
    primary: '#5E5CE6',
    onAccent: '#FFFFFF',
    secondary: '#43419E',
    tertiary: '#8988F5',
    glowRgba: 'rgba(94, 92, 230, 0.24)',
    metaThemeColor: '#050507',
  },
  theta: {
    label: 'Theta · Violet',
    bgPrimary: '#050507',
    bgSecondary: '#141218',
    primary: '#BF5AF2',
    onAccent: '#000000',
    secondary: '#7C3AED',
    tertiary: '#D98BFF',
    glowRgba: 'rgba(191, 90, 242, 0.24)',
    metaThemeColor: '#050507',
  },
  alpha: {
    label: 'Alpha · Turquoise',
    bgPrimary: '#050507',
    bgSecondary: '#101417',
    primary: '#64D2FF',
    onAccent: '#000000',
    secondary: '#0EA5E9',
    tertiary: '#30D158',
    glowRgba: 'rgba(100, 210, 255, 0.24)',
    metaThemeColor: '#050507',
  },
  beta: {
    label: 'Beta · Electric Blue',
    bgPrimary: '#050507',
    bgSecondary: '#101318',
    primary: '#0A84FF',
    onAccent: '#000000',
    secondary: '#2563EB',
    tertiary: '#64D2FF',
    glowRgba: 'rgba(10, 132, 255, 0.24)',
    metaThemeColor: '#050507',
  },
  gamma: {
    label: 'Gamma · Solar Amber',
    bgPrimary: '#050507',
    bgSecondary: '#16130E',
    primary: '#FF9F0A',
    onAccent: '#000000',
    secondary: '#BF5AF2',
    tertiary: '#FFD60A',
    glowRgba: 'rgba(255, 159, 10, 0.24)',
    metaThemeColor: '#050507',
  },
};

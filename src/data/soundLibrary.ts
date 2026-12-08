import type { SoundDefinition } from '../types/audio';

export const SOUND_LIBRARY: SoundDefinition[] = [
  {
    id: 'rain',
    name: 'Rain',
    category: 'Nature',
    description: 'Steady rainfall across leaves using shaped pink noise and stochastic droplet transients.',
    synthesisMethod: 'Procedural Web Audio · Filtered pink noise & micro-transient droplets',
    defaultVolume: 0.35,
  },
  {
    id: 'ocean',
    name: 'Ocean Waves',
    category: 'Nature',
    description: 'Slow rhythmic surf swells modulated at 0.11 Hz with soft coastal foam texture.',
    synthesisMethod: 'Procedural Web Audio · LFO-swept lowpass noise & surf crest',
    defaultVolume: 0.35,
  },
  {
    id: 'forest',
    name: 'Forest Ambience',
    category: 'Nature',
    description: 'Gentle woodland canopy breeze with sparse, soft distant harmonic bird calls.',
    synthesisMethod: 'Procedural Web Audio · Dual-band wind canopy & melodic sine chirps',
    defaultVolume: 0.32,
  },
  {
    id: 'wind',
    name: 'Wind',
    category: 'Nature',
    description: 'Smooth mountain air currents shaped by twin slowly drifting resonant bandpass filters.',
    synthesisMethod: 'Procedural Web Audio · Dual LFO resonant bandpass noise',
    defaultVolume: 0.28,
  },
  {
    id: 'stream',
    name: 'Water Stream',
    category: 'Nature',
    description: 'Continuous babbling brook with organic mid-band water shimmer.',
    synthesisMethod: 'Procedural Web Audio · Multi-band modulated pink noise',
    defaultVolume: 0.32,
  },
  {
    id: 'fireplace',
    name: 'Fireplace',
    category: 'Nature',
    description: 'Low hearth warmth paired with gentle, irregular wood ember crackles.',
    synthesisMethod: 'Procedural Web Audio · Warm lowpass rumble & impulse crackles',
    defaultVolume: 0.34,
  },
  {
    id: 'night',
    name: 'Night Ambience',
    category: 'Nature',
    description: 'Calm nocturnal air floor with distant, soft rhythmic evening cricket pulses.',
    synthesisMethod: 'Procedural Web Audio · Soft air noise & 4.1 kHz pulsed harmonics',
    defaultVolume: 0.28,
  },
  {
    id: 'birds',
    name: 'Birds',
    category: 'Nature',
    description: 'Gentle dawn chorus using frequency-glided harmonic songbird phrases.',
    synthesisMethod: 'Procedural Web Audio · Scheduled FM pitch-contour oscillators',
    defaultVolume: 0.28,
  },
  {
    id: 'white-noise',
    name: 'White Noise',
    category: 'Noise Colors',
    description: 'Flat-spectrum acoustic masking noise with equal energy per hertz (gentle high-cut for comfort).',
    synthesisMethod: 'Procedural Web Audio · Uniform stereo buffer (lowpass 10 kHz)',
    defaultVolume: 0.22,
  },
  {
    id: 'pink-noise',
    name: 'Pink Noise',
    category: 'Noise Colors',
    description: 'Balanced 1/f noise (-3 dB per octave) perceived by human ears as natural and even.',
    synthesisMethod: 'Procedural Web Audio · Paul Kellet 7-pole pink noise filter',
    defaultVolume: 0.28,
  },
  {
    id: 'brown-noise',
    name: 'Brown Noise',
    category: 'Noise Colors',
    description: 'Deep, warm Brownian noise (-6 dB per octave) emphasizing low frequencies.',
    synthesisMethod: 'Procedural Web Audio · Integrated random walk with DC blocker',
    defaultVolume: 0.32,
  },
  {
    id: 'ambient-pad',
    name: 'Ambient Music',
    category: 'Musical Ambience',
    description: 'Slowly breathing warm harmonic synthesizer chord pad tuned in open fifths.',
    synthesisMethod: 'Procedural Web Audio · Detuned multi-voice oscillators & LFO filter',
    defaultVolume: 0.28,
  },
  {
    id: 'piano-ambience',
    name: 'Piano Ambience',
    category: 'Musical Ambience',
    description: 'Felt-soft contemplative pentatonic piano notes drifting through an echo tail.',
    synthesisMethod: 'Procedural Web Audio · Mellow damped harmonic voices & feedback delay',
    defaultVolume: 0.28,
  },
];

export interface AssetLicenseRecord {
  asset: string;
  origin: string;
  license: string;
  usage: string;
}

export const ASSET_LICENSE_REGISTER: AssetLicenseRecord[] = [
  {
    asset: 'All 13 Ambient & Noise Sounds',
    origin: 'MindAura Procedural Web Audio Synthesizer (local browser DSP)',
    license: 'Original procedural synthesis — Zero third-party copyrighted audio files',
    usage: 'Generated in real time locally via AudioBuffer and OscillatorNode DSP',
  },
  {
    asset: 'Binaural, Isochronic & Pure Tone Engine',
    origin: 'MindAura Web Audio Engine (local browser DSP)',
    license: 'Original software implementation (Apache-2.0)',
    usage: 'Real-time stereo synthesis & amplitude modulation',
  },
  {
    asset: 'Hero Acoustic Sculpture Visual',
    origin: 'Generated project asset (src/assets/images/)',
    license: 'Project-owned generated media',
    usage: 'Home screen hero backdrop',
  },
  {
    asset: 'UI Iconography (Lucide React)',
    origin: 'lucide-react open-source icon library',
    license: 'ISC License',
    usage: 'Interface navigation and transport controls',
  },
  {
    asset: 'MindAura App Icons (SVG & PNG)',
    origin: 'MindAura vector & raster emblem',
    license: 'Original project artwork',
    usage: 'PWA manifest, favicon, and Apple touch icon',
  },
];

export interface ScienceSection {
  id: string;
  title: string;
  evidenceLevel: 'Established Neuroscience' | 'Acoustic Principle' | 'Mixed / Emerging Evidence' | 'Safety & Limitations';
  summary: string;
  details: string[];
}

export interface ScienceReference {
  title: string;
  authors: string;
  journal: string;
  year: number;
  url: string;
  note: string;
}

export const SCIENCE_SECTIONS: ScienceSection[] = [
  {
    id: 'eeg-basics',
    title: 'EEG & Neural Oscillations',
    evidenceLevel: 'Established Neuroscience',
    summary:
      'Electroencephalography (EEG) measures voltage fluctuations resulting from ionic current within large populations of cortical neurons.',
    details: [
      'Brainwave frequency bands—Delta (0.5–4 Hz), Theta (4–8 Hz), Alpha (8–13 Hz), Beta (13–30 Hz), and Gamma (30–100 Hz)—are statistical summaries of rhythmic electrical activity across the scalp, not single "switches" for mental states.',
      'Healthy brains exhibit all frequency bands simultaneously in shifting proportions depending on arousal, task demand, sensory input, age, and sleep architecture.',
      'Additional specialized rhythms include the sensorimotor Mu rhythm (8–13 Hz over motor cortex), Sensorimotor Rhythm / SMR (12–15 Hz), and sleep spindle Sigma bursts (12–16 Hz).',
    ],
  },
  {
    id: 'binaural-beats',
    title: 'Binaural Beats & Carrier Frequency',
    evidenceLevel: 'Acoustic Principle',
    summary:
      'A binaural beat is an auditory illusion perceived when two slightly different pure tones are presented separately to the left and right ears via stereo headphones.',
    details: [
      'Carrier frequency is the base pitch (e.g., 200 Hz left, 210 Hz right). Beat frequency is the mathematical difference (|210 - 200| = 10 Hz).',
      'The beat sensation originates in the brainstem (superior olivary complex), which compares phase differences between the two ears. Stereo headphones or earphones are required; over loudspeakers, acoustic waves mix in the air before reaching your ears.',
      'Binaural beats become difficult to perceive as a steady beat above roughly 30–40 Hz or when carrier frequencies exceed ~1,000 Hz.',
    ],
  },
  {
    id: 'isochronic-pure',
    title: 'Isochronic Tones, Pure Tones & Auditory Modulation',
    evidenceLevel: 'Acoustic Principle',
    summary:
      'Isochronic tones turn a single carrier tone on and off (amplitude modulation) at a regular pulse rate, producing sharp acoustic contrast audible through speakers or headphones.',
    details: [
      'Unlike binaural beats, the pulse frequency in an isochronic tone is completely independent of the carrier pitch—and does not rely on stereo separation.',
      'Pure tones (sine, triangle, square, sawtooth) emit a constant unmodulated pitch. Sine waves contain only the fundamental frequency, whereas square, triangle, and sawtooth waveforms add harmonic overtones.',
      'Background sounds (pink noise, rain, ocean surf, ambient pads) serve acoustic masking and listening comfort; they help soften pure synthetic carriers.',
    ],
  },
  {
    id: 'evidence-limits',
    title: 'Current Scientific Evidence & Limitations',
    evidenceLevel: 'Mixed / Emerging Evidence',
    summary:
      'Auditory steady-state responses (ASSR) clearly show the auditory cortex can track rhythmic sound envelopes, particularly around 40 Hz—but claims of reliable "brainwave entrainment" or cognitive enhancement remain mixed.',
    details: [
      'Established: Rhythmic sounds evoke measurable frequency-following / steady-state potentials in auditory pathways (measurable with EEG/MEG).',
      'Mixed / Limited: Meta-analyses (including Garcia-Argibay et al., 2019, and Ingendoh et al., 2023) report modest, inconsistent effects on anxiety, attention, or memory, with substantial heterogeneity across study protocols, carrier frequencies, blinding, and placebo controls.',
      'Listening to a specific frequency in MindAura does NOT guarantee entering Delta sleep, Theta meditation, Alpha relaxation, Beta focus, or Gamma peak performance.',
    ],
  },
  {
    id: 'safe-listening',
    title: 'Safe Listening & Acoustic Hygiene',
    evidenceLevel: 'Safety & Limitations',
    summary:
      'Comfortable, moderate listening volume protects hearing health and improves comfort far more than loud playback.',
    details: [
      'Volume controls acoustic loudness (decibels), NOT frequency (hertz). Never raise the volume to try to "hear" a low beat frequency—beat rates below 20 Hz are perceived as a rhythmic pulse or wobble, not an audible bass pitch.',
      'Keep headphone output conservative (MindAura defaults to 35% master gain with soft fade-in/fade-out ramps and an integrated safety compressor/limiter).',
      'Individuals with photosensitive or audiogenic seizure history, tinnitus sensitivity, or implanted auditory devices should consult a qualified clinician before using modulated tones.',
    ],
  },
];

export const SCIENCE_REFERENCES: ScienceReference[] = [
  {
    title: 'Auditory beat stimulation and its effects on cognition and mood states',
    authors: 'Chaieb L, Wilpert EC, Reber TP, Fell J',
    journal: 'Frontiers in Psychiatry',
    year: 2015,
    url: 'https://doi.org/10.3389/fpsyt.2015.00070',
    note: 'Comprehensive review distinguishing auditory steady-state responses from behavioral outcomes.',
  },
  {
    title: 'Efficacy of binaural auditory beats in cognition, anxiety, and pain perception: a meta-analysis',
    authors: 'Garcia-Argibay M, Santed MA, Reales JM',
    journal: 'Psychological Research',
    year: 2019,
    url: 'https://doi.org/10.1007/s00426-018-1066-8',
    note: 'Meta-analytic overview highlighting small-to-moderate effect sizes and methodological variability.',
  },
  {
    title: 'Binaural beats to entrain the brain? A systematic review of the effects of binaural beat stimulation on brain oscillatory activity',
    authors: 'Ingendoh RM, Posny ES, Heine A',
    journal: 'PLOS ONE',
    year: 2023,
    url: 'https://doi.org/10.1371/journal.pone.0286023',
    note: 'Systematic review examining whether binaural beats consistently induce EEG entrainment.',
  },
  {
    title: 'The 40-Hz auditory steady-state response: physiological basis and applications',
    authors: 'Galambos R, Makeig S, Talmachoff PJ',
    journal: 'Proceedings of the National Academy of Sciences (PNAS)',
    year: 1981,
    url: 'https://doi.org/10.1073/pnas.78.4.2643',
    note: 'Foundational electrophysiological paper characterizing the 40 Hz auditory steady-state response.',
  },
  {
    title: 'WHO Global Standard for Safe Listening Venues and Events / Personal Audio Systems',
    authors: 'World Health Organization (WHO)',
    journal: 'WHO Guidelines',
    year: 2022,
    url: 'https://www.who.int/activities/making-listening-safe',
    note: 'Guidance on safe sound pressure levels and duration limits for headphone listening.',
  },
];

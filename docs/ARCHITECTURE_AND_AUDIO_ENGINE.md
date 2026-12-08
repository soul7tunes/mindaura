# MindAura Technical Architecture & Audio Engine Documentation

## 1. Architecture Overview

MindAura is structured as a modular React + TypeScript Single Page Application with zero backend dependencies:

- `src/types/audio.ts`: Core domain types for synthesis modes, presets, mixer layers, sessions, and settings.
- `src/utils/audioMath.ts`: Pure signal math (`calculateBeatDifference`, `computeRightFromBeat`, `classifyBrainwaveBand`, `computeChannelBalances`, `computeIsochronicEnvelope`, `formatDuration`, `validatePresetInput`). Covered by `node:test` unit tests in `src/utils/audioMath.test.ts`.
- `src/audio/AmbientSynthesizer.ts`: Real-time procedural Web Audio generator for all 13 ambient and noise channels, featuring seamless crossfaded noise buffers, Paul Kellet pink noise filtering, LFO wave modulation, and deterministic node/timer disposal.
- `src/audio/MindAuraEngine.ts`: Shared singleton Web Audio API engine managing `AudioContext`, tone synthesis buses, multi-layer ambient mixing, safety dynamics limiting, smooth gain ramps, and `AnalyserNode` telemetry.
- `src/context/StudioContext.tsx`: Central React state provider synchronizing UI controls with live Web Audio parameters, session countdown timer, theme transitions, and `localStorage` persistence (`src/utils/storage.ts`).
- `src/components/AudioVisualizer.tsx`: HiDPI Canvas 2D renderer supporting 7 audio-reactive modes, reduced-motion compliance, and lightweight Android performance mode.

## 2. Web Audio Signal Graph

```
[Binaural: L Osc -> L Gain ---\                              ]
[          R Osc -> R Gain ----+-> ChannelMerger(2) -> Bus --]
[Isochronic: Carrier -> ModGain(<- LFO * Depth) -> Bus ------+-> ToneBus --\
[Pure Tone: Osc -> Bus --------------------------------------/             +-> MasterGain -> DynamicsLimiter -> AnalyserNode(2048) -> Destination
[Ambient Layers (1..13 procedural instances) -----------------> AmbientBus /
```

### Audio Safety Guarantees
- `AudioContext` initializes and resumes only after explicit user interaction.
- Conservative default master volume (`0.35`).
- `DynamicsCompressorNode` (`threshold: -4 dB`, `ratio: 12:1`) protects against unintended summing peaks.
- All start, pause, stop, and parameter updates use smooth Web Audio automation (`linearRampToValueAtTime`, `setTargetAtTime`).
- Every stopped or removed layer cancels timers and disconnects nodes after its fade-out envelope completes.

## 3. Asset License Register

| Asset | Origin | License |
| --- | --- | --- |
| 13 Ambient & Noise Soundscapes | MindAura `AmbientSynthesizer.ts` | Original local procedural DSP |
| Binaural / Isochronic / Pure DSP | MindAura `MindAuraEngine.ts` | Original project software |
| Hero Acoustic Visual | Generated project asset (`src/assets/images/`) | Project-owned asset |
| UI Icons | `lucide-react` | ISC License |
| PWA Icons (`public/icon.svg`, PNGs) | MindAura original artwork | Project-owned asset |

## 4. Scientific References

1. Chaieb L, Wilpert EC, Reber TP, Fell J (2015). *Auditory beat stimulation and its effects on cognition and mood states.* Frontiers in Psychiatry. `https://doi.org/10.3389/fpsyt.2015.00070`
2. Garcia-Argibay M, Santed MA, Reales JM (2019). *Efficacy of binaural auditory beats in cognition, anxiety, and pain perception: a meta-analysis.* Psychological Research. `https://doi.org/10.1007/s00426-018-1066-8`
3. Ingendoh RM, Posny ES, Heine A (2023). *Binaural beats to entrain the brain? A systematic review.* PLOS ONE. `https://doi.org/10.1371/journal.pone.0286023`
4. Galambos R, Makeig S, Talmachoff PJ (1981). *The 40-Hz auditory steady-state response.* PNAS. `https://doi.org/10.1073/pnas.78.4.2643`
5. World Health Organization (2022). *WHO Global Standard for Safe Listening.* `https://www.who.int/activities/making-listening-safe`

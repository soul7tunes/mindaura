# MindAura — Brainwave Studio

**Tagline:** Your Mind. Your Rhythm.

**Live website:** https://mindaura.pages.dev (auto-deploys from `main` via Cloudflare Pages)

MindAura is a local-first Progressive Web App (PWA) and Web Audio API synthesis studio for exploring stereo binaural beats, amplitude-modulated isochronic tones, pure reference waveforms, and 13 procedurally synthesized ambient soundscapes.

## Key Capabilities

- **Three Core Synthesis Modes**:
  - **Binaural Beats**: True stereo `ChannelMergerNode(2)` routing separate left and right `OscillatorNode` frequencies, live beat-difference calculation (`|Right - Left|`), L/R balance, and headphone guidance.
  - **Isochronic Tones**: Independent carrier and amplitude-modulation pulse rate (`0.5–100 Hz`), adjustable pulse depth (`10–100%`), and selectable pulse envelopes (`sine`, `smooth-square`, `triangle`).
  - **Pure Tones**: `sine`, `triangle`, `square`, and `sawtooth` waveforms with conservative default gain.
- **13 Procedural Ambient Soundscapes**: Rain, Ocean Waves, Forest Ambience, Wind, Water Stream, Fireplace, Night Ambience, Birds, White Noise, Pink Noise, Brown Noise, Ambient Music, and Piano Ambience—all generated locally in real time without external audio files.
- **Multi-Layer Audio Mixer**: Combine active tone synthesis with multiple ambient layers, independent channel gain/mute, and custom preset persistence in `localStorage`.
- **7-Mode Audio-Reactive Visualizer**: Frequency Spectrum, Waveform Oscilloscope, Circular Audio Waves, Particle Field, Glowing Central Sphere, Fluid Wave, and Cosmic Visualization driven directly by the Web Audio `AnalyserNode` (`fftSize = 2048`).
- **Dynamic Visual Environments & Immersive Mode**: Artistic Delta, Theta, Alpha, Beta, and Gamma themes plus a distraction-free fullscreen Immersive listening view.
- **Science & Education Center**: Transparent breakdown of EEG bands (`0.5–100 Hz`), acoustic physics, established auditory steady-state findings vs. mixed cognitive evidence, safe listening guidance, and peer-reviewed references.
- **Offline-Capable PWA**: Configured with `vite-plugin-pwa`, Workbox precaching, Web App Manifest, and custom SVG/PNG icons.

## Local Development & Testing

```bash
npm install
npx --yes tsx --test src/utils/audioMath.test.ts
npm run lint
npm run build
npm run dev
```

## Static Deployment

MindAura requires no backend, database, or paid APIs. Build the static bundle and deploy `dist/` to any HTTPS static host (Cloudflare Pages, Netlify, Vercel, GitHub Pages, or Firebase Hosting):

```bash
npm run build
```

Serve the generated `dist/` directory over HTTPS so Service Worker registration and PWA installation are enabled.

## Educational Disclaimer

MindAura is an acoustic synthesis and educational tool, not a medical device or clinical treatment. Listening to a specific beat or pulse frequency does not guarantee entering any brainwave state or improving sleep, memory, focus, or health.

## Android APK (Capacitor)

MindAura is wrapped with [Capacitor](https://capacitorjs.com/) (`com.mindaura.app`).
All audio is synthesized locally, so the APK works fully offline and needs no API keys.

```bash
npm ci
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

Requires Node 22, JDK 17, and the Android SDK (platform 37 / build-tools 37).

### GitHub Actions

`.github/workflows/build-apk.yml` builds the release APK on every push to
`main` (or via manual **Run workflow**) and uploads it as the
`mindaura-release-apk` artifact. Download it from the workflow run's Artifacts
section and install it on Android (allow "install unknown apps" for your
browser/file manager).

### Release signing & updates

Release APKs are signed with MindAura's own permanent keystore (kept outside
this repo; CI receives it via GitHub Actions secrets `MINDAURA_KEYSTORE_B64`,
`MINDAURA_KEYSTORE_PASSWORD`, `MINDAURA_KEY_ALIAS`, `MINDAURA_KEY_PASSWORD`).
Certificate SHA-256 fingerprint:
`3C:29:8A:8A:91:15:B3:CD:87:7A:2B:F9:65:E9:40:F6:E7:56:F2:D1:FC:03:87:A2:3E:D8:1C:6E:AB:00:F3:0A`

- **Use the same keystore forever.** Android only installs an update over an
  existing app when the signature matches; a new key means uninstall first
  (and losing app data).
- **Bump `versionCode` (and `versionName`) in `android/app/build.gradle` for
  every release**, otherwise Android will not treat it as an update.
- **Back up the keystore + its password somewhere safe** (password manager /
  offline copy). If they are lost, no future build can update installed apps.

import React, { Suspense, lazy, useState } from 'react';
import { motion } from 'motion/react';
import {
  BookmarkPlus,
  ChevronDown,
  Headphones,
  Layers,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { BRAINWAVE_BANDS, THEME_META } from '../data/brainwaves';
import { SOUND_LIBRARY } from '../data/soundLibrary';
import type { AudioMethod, PulseShape, PureWaveform } from '../types/audio';
import { SAFE_DEFAULT_VOLUME, calculateBeatDifference, formatDuration } from '../utils/audioMath';
import { triggerHaptic } from '../utils/haptics';
import { hasSeenStudioTooltip, markStudioTooltipSeen } from '../utils/storage';
import { AudioVisualizer } from './AudioVisualizer';
import { AccordionGroup, AccordionSliderRow } from './ios/AccordionSliderRow';
import { IOSLargeTitleHeader } from './ios/IOSLargeTitleHeader';
import {
  IOSBottomSheet,
  IOSButton,
  IOSPlayPauseIcon,
  IOSSegmentedControl,
  IOSToggle,
  IOS_SPRING_RELEASE,
  IOS_TAP_GESTURE,
} from './ios/IOSSpringControls';
const StudioParticleField3D = lazy(() =>
  import('./three/StudioParticleField3D').then((m) => ({ default: m.StudioParticleField3D }))
);

const METHOD_OPTIONS: Array<{ id: AudioMethod; label: string }> = [
  { id: 'binaural', label: 'Binaural' },
  { id: 'isochronic', label: 'Isochronic' },
  { id: 'pure', label: 'Pure Tone' },
];

const PURE_WAVE_OPTIONS: Array<{ id: PureWaveform; label: string }> = [
  { id: 'sine', label: 'Sine' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'square', label: 'Square' },
  { id: 'sawtooth', label: 'Sawtooth' },
];

const PULSE_SHAPE_OPTIONS: Array<{ id: PulseShape; label: string }> = [
  { id: 'sine', label: 'Sine' },
  { id: 'smooth-square', label: 'Square' },
  { id: 'triangle', label: 'Triangle' },
];

export const StudioView: React.FC = () => {
  const {
    method,
    setMethod,
    binaural,
    updateBinaural,
    setBinauralBeat,
    isochronic,
    updateIsochronic,
    pure,
    updatePure,
    masterVolume,
    setMasterVolume,
    layers,
    addLayer,
    removeLayer,
    toggleLayer,
    setLayerVolume,
    resetMixer,
    status,
    playSession,
    pauseSession,
    stopSession,
    sessionName,
    setSessionName,
    durationMinutes,
    setDurationMinutes,
    remainingSeconds,
    isSleepFading,
    sleepFadeSecondsLeft,
    targetHz,
    activeBand,
    activeTheme,
    visualizerMode,
    setVisualizerMode,
    presets,
    activePresetId,
    saveCustomPreset,
    settings,
    enterImmersive,
  } = useStudio();

  const [saveOpen, setSaveOpen] = useState(false);
  const [presetTitle, setPresetTitle] = useState('');
  const [presetDesc, setPresetDesc] = useState('');
  const [saveNotice, setSaveNotice] = useState('');
  const [showOnboardingTooltip, setShowOnboardingTooltip] = useState<boolean>(
    () => !hasSeenStudioTooltip()
  );

  const dismissOnboardingTooltip = () => {
    markStudioTooltipSeen();
    setShowOnboardingTooltip(false);
  };

  const isPlaying = status === 'playing';
  const themeMeta = THEME_META[activeTheme];
  const currentBandInfo = BRAINWAVE_BANDS.find((b) => b.id === activeBand) ?? BRAINWAVE_BANDS[2];
  const activePreset = presets.find((p) => p.id === activePresetId) ?? presets[2];
  const beatHz = calculateBeatDifference(binaural.leftFrequency, binaural.rightFrequency);
  const defaultMasterPct = Math.round(SAFE_DEFAULT_VOLUME * 100);
  const defaultDurationMin = activePreset?.durationMinutes ?? 25;
  const defaultBeatHz = activePreset
    ? calculateBeatDifference(activePreset.binaural.leftFrequency, activePreset.binaural.rightFrequency)
    : 10;

  const handleSavePreset = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = presetTitle.trim() || sessionName.trim() || `${currentBandInfo.name} ${targetHz.toFixed(1)} Hz`;
    saveCustomPreset(clean, presetDesc.trim());
    setSaveOpen(false);
    setPresetTitle('');
    setPresetDesc('');
    setSaveNotice(`Saved "${clean}"`);
    window.setTimeout(() => setSaveNotice(''), 2600);
  };

  return (
    <AccordionGroup onAnyExpand={dismissOnboardingTooltip}>
      <div className="relative space-y-6">
        {/* Subtle Background Three.js 3D Particle Field */}
        <Suspense fallback={null}>
          <StudioParticleField3D
            theme={activeTheme}
            targetHz={targetHz}
            status={status}
            reducedMotion={settings.reducedMotion}
          />
        </Suspense>

        {/* Top iOS 26 Large Title + Quick Actions */}
        <div className="relative z-10">
          <IOSLargeTitleHeader
            title="Studio"
            eyebrow={themeMeta.label}
            eyebrowColor={'var(--env-accent-primary)'}
            rightAccessory={
              <>
                <IOSButton variant="tinted" size="sm" onClick={enterImmersive}>
                  <Sparkles className="h-[16px] w-[16px]" />
                  <span>Immersive</span>
                </IOSButton>
                <IOSButton
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setPresetTitle(sessionName);
                    setSaveOpen(true);
                  }}
                >
                  <BookmarkPlus className="h-[16px] w-[16px]" />
                  <span>Save Preset</span>
                </IOSButton>
              </>
            }
          />
        </div>

        {saveNotice && (
          <div className="relative z-10 rounded-[10px] border border-[#30D158]/40 bg-[#30D158]/15 px-4 py-2.5 ios-subhead text-[#30D158]">
            {saveNotice}
          </div>
        )}

        {settings.showHeadphoneNotice && method === 'binaural' && (
          <div className="relative z-10 ios-card flex items-center gap-3 py-3">
            <Headphones className="h-[18px] w-[18px] shrink-0 theme-morph" style={{ color: 'var(--env-accent-primary)' }} />
            <p className="ios-caption text-white/75">
              Stereo headphones deliver separated Left ({binaural.leftFrequency.toFixed(1)} Hz) & Right ({binaural.rightFrequency.toFixed(1)} Hz) carriers. Tap any parameter row below to expand its slider.
            </p>
          </div>
        )}

        {/* Main Transport + Master Controls Card */}
        <section className="relative z-10 ios-card space-y-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex-1 min-w-0 space-y-1">
              <label htmlFor="studio-session-name" className="ios-caption text-white/55 block">
                Session Label
              </label>
              <input
                id="studio-session-name"
                type="text"
                value={sessionName}
                onChange={(e) => setSessionName(e.target.value)}
                maxLength={60}
                className="w-full min-h-[44px] rounded-[10px] bg-[var(--ios-bg-tertiary)] px-3 py-2 ios-headline text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] focus:outline-none focus:ring-2 focus:ring-[var(--env-accent-primary)] theme-morph"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex flex-col items-start">
                <span className="ios-caption text-white/55 mb-1">Active Rhythm</span>
                <div className="flex items-center gap-2">
                  <span
                    data-testid="studio-target-hz"
                    className="font-mono-ios text-[22px] font-bold text-white"
                  >
                    {targetHz.toFixed(1)} Hz
                  </span>
                  <span className="contrast-on-accent rounded-[7px] px-2.5 py-1 ios-caption font-semibold theme-morph">
                    {currentBandInfo.name}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <IOSButton
                  variant={isPlaying ? 'tinted' : 'primary'}
                  size="lg"
                  onClick={isPlaying ? pauseSession : playSession}
                  aria-label={isPlaying ? 'Pause session' : 'Play session'}
                >
                  <IOSPlayPauseIcon isPlaying={isPlaying} size={18} />
                  <span>{isPlaying ? 'Pause' : status === 'paused' ? 'Resume' : 'Play'}</span>
                </IOSButton>

                {status !== 'stopped' && (
                  <IOSButton
                    variant="secondary"
                    size="lg"
                    onClick={stopSession}
                    aria-label="Stop session"
                  >
                    <Square className="h-4 w-4 fill-current" />
                  </IOSButton>
                )}
              </div>
            </div>
          </div>

          <div className="ios-separator" />

          {/* One-Time Studio Accordion Onboarding Tooltip */}
          {showOnboardingTooltip && (
            <div
              data-testid="studio-onboarding-tooltip"
              role="status"
              className="relative flex items-center justify-between gap-3 rounded-[11px] bg-[var(--ios-bg-tertiary)] px-3.5 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-black/35 theme-morph"
                  style={{ color: 'var(--env-accent-primary)' }}
                >
                  <ChevronDown className="h-4 w-4" />
                </span>
                <p className="ios-caption text-white/90 leading-[17px]">
                  Tap to expand, drag to adjust, or use the reset button.
                </p>
              </div>

              <motion.button
                type="button"
                data-testid="dismiss-studio-tooltip"
                whileTap={IOS_TAP_GESTURE}
                transition={IOS_SPRING_RELEASE}
                onClick={() => {
                  triggerHaptic(10);
                  dismissOnboardingTooltip();
                }}
                aria-label="Dismiss control tip"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-[9px] bg-[#262630] px-3 py-1.5 ios-caption font-semibold text-white/90 hover:bg-[#30303B] specular-sheen cursor-pointer"
              >
                <span>Got it</span>
                <X className="h-3.5 w-3.5 text-white/65" />
              </motion.button>
            </div>
          )}

          {/* Master Volume & Timer (Exclusive Accordion Rows) */}
          <div className="rounded-[12px] bg-black/35 overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
            <AccordionSliderRow
              id="studio-master-volume"
              testId="accordion-master-volume"
              label="Master Volume"
              value={Math.round(masterVolume * 100)}
              defaultValue={defaultMasterPct}
              min={0}
              max={100}
              step={1}
              unit="%"
              decimals={0}
              onChange={(pct) => setMasterVolume(pct / 100)}
            />
            <div className="ios-separator ml-3.5" />
            <AccordionSliderRow
              id="studio-session-timer" className="ma-timer-red"
              testId="accordion-session-timer"
              label="Session Timer"
              subtitle={
                isSleepFading
                  ? `Smart Sleep Fade · ${sleepFadeSecondsLeft}s remaining`
                  : `Remaining · ${formatDuration(remainingSeconds)}`
              }
              value={durationMinutes}
              defaultValue={defaultDurationMin}
              min={1}
              max={180}
              step={1}
              unit="min"
              decimals={0}
              onChange={setDurationMinutes}
            />
          </div>
        </section>

        {/* Core Signal Generator + Real-Time Visualizer */}
        <div className="relative z-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Signal Generator Grouped Card */}
          <section className="ios-card space-y-5 lg:col-span-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="ios-headline text-white">Signal Generator</h2>
                <span className="ios-caption text-white/55">Tap row to adjust</span>
              </div>

              <IOSSegmentedControl
                ariaLabel="Audio generation method"
                options={METHOD_OPTIONS}
                value={method}
                onChange={setMethod}
              />
            </div>

            {method === 'binaural' && (
              <div className="rounded-[12px] bg-black/35 overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                <AccordionSliderRow
                  id="studio-beat-hz"
                  testId="accordion-beat-hz"
                  label="Beat Difference"
                  subtitle={`Controls ${activeBand.toUpperCase()} theme & rhythm`}
                  value={beatHz}
                  defaultValue={defaultBeatHz}
                  min={0.5}
                  max={60}
                  step={0.5}
                  unit="Hz"
                  decimals={1}
                  onChange={setBinauralBeat}
                />
                <div className="ios-separator ml-3.5" />
                <AccordionSliderRow
                  id="studio-left-hz"
                  testId="accordion-left-hz"
                  label="Left Carrier Frequency"
                  value={binaural.leftFrequency}
                  defaultValue={activePreset?.binaural.leftFrequency ?? 200}
                  min={40}
                  max={600}
                  step={0.5}
                  unit="Hz"
                  decimals={1}
                  onChange={(v) => updateBinaural({ leftFrequency: v })}
                />
                <div className="ios-separator ml-3.5" />
                <AccordionSliderRow
                  id="studio-right-hz"
                  testId="accordion-right-hz"
                  label="Right Carrier Frequency"
                  value={binaural.rightFrequency}
                  defaultValue={activePreset?.binaural.rightFrequency ?? 210}
                  min={40}
                  max={660}
                  step={0.5}
                  unit="Hz"
                  decimals={1}
                  onChange={(v) => updateBinaural({ rightFrequency: v })}
                />
                <div className="ios-separator ml-3.5" />
                <AccordionSliderRow
                  id="studio-balance"
                  testId="accordion-balance"
                  label="L/R Balance"
                  value={Math.round(binaural.balance * 100)}
                  defaultValue={Math.round((activePreset?.binaural.balance ?? 0) * 100)}
                  min={-100}
                  max={100}
                  step={5}
                  decimals={0}
                  formatValue={(v) => (v === 0 ? 'Center' : v < 0 ? `L ${Math.abs(v)}%` : `R ${v}%`)}
                  onChange={(v) => updateBinaural({ balance: v / 100 })}
                />
                <div className="ios-separator ml-3.5" />
                <AccordionSliderRow
                  id="studio-binaural-vol"
                  testId="accordion-binaural-vol"
                  label="Tone Level"
                  value={Math.round(binaural.volume * 100)}
                  defaultValue={Math.round((activePreset?.binaural.volume ?? 0.35) * 100)}
                  min={0}
                  max={100}
                  step={1}
                  unit="%"
                  decimals={0}
                  onChange={(pct) => updateBinaural({ volume: pct / 100 })}
                />
              </div>
            )}

            {method === 'isochronic' && (
              <div className="space-y-4">
                <div className="rounded-[12px] bg-black/35 overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                  <AccordionSliderRow
                    id="studio-iso-pulse"
                    testId="accordion-iso-pulse"
                    label="Pulse Rate (Modulation)"
                    subtitle={`Controls ${activeBand.toUpperCase()} theme & rhythm`}
                    value={isochronic.pulseFrequency}
                    defaultValue={activePreset?.isochronic.pulseFrequency ?? 10}
                    min={0.5}
                    max={60}
                    step={0.5}
                    unit="Hz"
                    decimals={1}
                    onChange={(v) => updateIsochronic({ pulseFrequency: v })}
                  />
                  <div className="ios-separator ml-3.5" />
                  <AccordionSliderRow
                    id="studio-iso-carrier"
                    testId="accordion-iso-carrier"
                    label="Carrier Pitch"
                    value={isochronic.carrierFrequency}
                    defaultValue={activePreset?.isochronic.carrierFrequency ?? 200}
                    min={60}
                    max={800}
                    step={0.5}
                    unit="Hz"
                    decimals={1}
                    onChange={(v) => updateIsochronic({ carrierFrequency: v })}
                  />
                  <div className="ios-separator ml-3.5" />
                  <AccordionSliderRow
                    id="studio-iso-depth"
                    testId="accordion-iso-depth"
                    label="Modulation Depth"
                    value={Math.round(isochronic.pulseDepth * 100)}
                    defaultValue={Math.round((activePreset?.isochronic.pulseDepth ?? 0.75) * 100)}
                    min={10}
                    max={100}
                    step={1}
                    unit="%"
                    decimals={0}
                    onChange={(pct) => updateIsochronic({ pulseDepth: pct / 100 })}
                  />
                  <div className="ios-separator ml-3.5" />
                  <AccordionSliderRow
                    id="studio-iso-vol"
                    testId="accordion-iso-vol"
                    label="Tone Level"
                    value={Math.round(isochronic.volume * 100)}
                    defaultValue={Math.round((activePreset?.isochronic.volume ?? 0.32) * 100)}
                    min={0}
                    max={100}
                    step={1}
                    unit="%"
                    decimals={0}
                    onChange={(pct) => updateIsochronic({ volume: pct / 100 })}
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="ios-caption text-white/60 block">Pulse Envelope Shape</span>
                  <IOSSegmentedControl
                    ariaLabel="Isochronic pulse shape"
                    options={PULSE_SHAPE_OPTIONS}
                    value={isochronic.pulseShape}
                    onChange={(pulseShape) => updateIsochronic({ pulseShape })}
                  />
                </div>
              </div>
            )}

            {method === 'pure' && (
              <div className="space-y-4">
                <div className="rounded-[12px] bg-black/35 overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                  <AccordionSliderRow
                    id="studio-pure-hz"
                    testId="accordion-pure-hz"
                    label="Pure Frequency"
                    value={pure.frequency}
                    defaultValue={activePreset?.pure.frequency ?? 210}
                    min={20}
                    max={1200}
                    step={0.5}
                    unit="Hz"
                    decimals={1}
                    onChange={(v) => updatePure({ frequency: v })}
                  />
                  <div className="ios-separator ml-3.5" />
                  <AccordionSliderRow
                    id="studio-pure-vol"
                    testId="accordion-pure-vol"
                    label="Tone Level"
                    value={Math.round(pure.volume * 100)}
                    defaultValue={Math.round((activePreset?.pure.volume ?? 0.3) * 100)}
                    min={0}
                    max={100}
                    step={1}
                    unit="%"
                    decimals={0}
                    onChange={(pct) => updatePure({ volume: pct / 100 })}
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="ios-caption text-white/60 block">Oscillator Waveform</span>
                  <IOSSegmentedControl
                    ariaLabel="Pure tone waveform"
                    options={PURE_WAVE_OPTIONS}
                    value={pure.waveform}
                    onChange={(waveform) => updatePure({ waveform })}
                  />
                </div>
              </div>
            )}
          </section>

          {/* Real-Time Visualizer Card */}
          <section className="ios-card space-y-3 lg:col-span-6 flex min-h-0 flex-col">
            <div className="flex items-center justify-between">
              <h2 className="ios-headline text-white">Signal Monitor</h2>
              <span className="ios-caption text-white/55">Web Audio AnalyserNode</span>
            </div>

            <AudioVisualizer
              mode={visualizerMode}
              onModeChange={setVisualizerMode}
              theme={activeTheme}
              intensity={settings.animationIntensity}
              reducedMotion={settings.reducedMotion}
              lightweight={settings.lightweightVisualizer}
              status={status}
              idleTitle={sessionName}
              idleSubtitle={`${currentBandInfo.name} · ${targetHz.toFixed(1)} Hz · ${durationMinutes} min`}
            />
          </section>
        </div>

        {/* Multi-Layer Ambient Soundscape Mixer */}
        <section className="relative z-10 ios-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="ios-headline text-white">Ambient Layer Mixer</h2>
              <p className="ios-caption text-white/60 mt-0.5">
                Blend procedural nature, noise colors, and harmonic ambience alongside your tone
              </p>
            </div>
            {layers.length > 0 && (
              <IOSButton variant="secondary" size="sm" onClick={resetMixer}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear Layers</span>
              </IOSButton>
            )}
          </div>

          {layers.length > 0 ? (
            <div className="ios-card-grouped bg-[#0B0B0E]">
              {layers.map((layer, idx) => {
                const def = SOUND_LIBRARY.find((s) => s.id === layer.soundId);
                const layerDefaultPct = Math.round((def?.defaultVolume ?? 0.3) * 100);
                return (
                  <React.Fragment key={layer.id}>
                    {idx > 0 && <div className="ios-separator ml-4" />}
                    <AccordionSliderRow
                      id={`mixer-layer-${layer.id}`}
                      testId={`accordion-layer-${layer.soundId}`}
                      label={def?.name ?? layer.soundId}
                      subtitle={def?.category}
                      value={Math.round(layer.volume * 100)}
                      defaultValue={layerDefaultPct}
                      min={0}
                      max={100}
                      step={1}
                      unit="%"
                      decimals={0}
                      onChange={(pct) => setLayerVolume(layer.id, pct / 100)}
                      leadingSlot={
                        <IOSToggle
                          checked={layer.enabled}
                          onChange={() => toggleLayer(layer.id)}
                          ariaLabel={`Toggle ${def?.name ?? layer.soundId}`}
                        />
                      }
                      expandedExtraAction={
                        <motion.button
                          type="button"
                          whileTap={IOS_TAP_GESTURE}
                          transition={IOS_SPRING_RELEASE}
                          onClick={() => {
                            triggerHaptic(10);
                            removeLayer(layer.id);
                          }}
                          aria-label={`Remove ${def?.name ?? layer.soundId}`}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[9px] px-3 py-1.5 ios-caption font-medium text-[#FF453A] bg-[#FF453A]/12 hover:bg-[#FF453A]/20 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Remove</span>
                        </motion.button>
                      }
                    />
                  </React.Fragment>
                );
              })}
            </div>
          ) : (
            <div
              data-testid="empty-mixer-state"
              className="rounded-[10px] bg-[var(--ios-bg-system)]/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.07),inset_0_0_0_1px_rgba(255,255,255,0.04)] px-5 py-7 flex flex-col items-center text-center gap-2.5"
            >
              <div className="premium-icon-tile flex h-11 w-11 items-center justify-center">
                <Layers className="h-5 w-5" />
              </div>
              <div className="space-y-1 max-w-sm">
                <div className="ios-headline text-white">No Ambient Layers Active</div>
                <p className="ios-caption text-white/60 leading-[17px]">
                  Tap any procedural sound below to blend gentle rain, ocean surf, or colored noise beneath your frequency tone.
                </p>
              </div>
            </div>
          )}

          {/* Quick-Add Procedural Sounds */}
          <div className="flex flex-wrap gap-2">
            {SOUND_LIBRARY.map((sound) => {
              const layer = layers.find((l) => l.soundId === sound.id);
              const active = Boolean(layer?.enabled);
              return (
                <motion.button
                  key={sound.id}
                  type="button"
                  whileTap={IOS_TAP_GESTURE}
                  transition={IOS_SPRING_RELEASE}
                  aria-pressed={active}
                  aria-label={active ? `Remove ${sound.name}` : `Add ${sound.name}`}
                  data-testid={`mixer-chip-${sound.id}`}
                  onClick={() => {
                    triggerHaptic(10);
                    if (active && layer) {
                      removeLayer(layer.id);
                    } else {
                      addLayer(sound.id);
                    }
                  }}
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-[10px] px-3.5 py-2 ios-caption font-medium cursor-pointer theme-morph ${
                    active
                      ? 'selected-glass-tint text-white specular-sheen'
                      : 'bg-[var(--ios-bg-tertiary)] text-white/75 hover:bg-[#272730]'
                  }`}
                >
                  <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center" aria-hidden="true">
                    {active ? (
                      <Minus
                        className="h-3.5 w-3.5"
                        strokeWidth={2.6}
                        style={{ color: 'var(--env-accent-primary)' }}
                      />
                    ) : (
                      <Plus className="h-3.5 w-3.5" strokeWidth={2.6} />
                    )}
                  </span>
                  <span>{sound.name}</span>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* Save Preset iOS Bottom Sheet */}
        <IOSBottomSheet open={saveOpen} onClose={() => setSaveOpen(false)} title="Save Preset">
          <form onSubmit={handleSavePreset} className="mt-3 space-y-4">
            <div>
              <label htmlFor="preset-name-input" className="ios-caption text-white/65 block mb-1.5">
                Preset Name
              </label>
              <input
                id="preset-name-input"
                type="text"
                value={presetTitle}
                onChange={(e) => setPresetTitle(e.target.value)}
                placeholder="e.g., Evening Alpha Focus"
                maxLength={60}
                required
                className="w-full min-h-[44px] rounded-[10px] bg-[var(--ios-bg-tertiary)] px-3.5 py-3 ios-body text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.09),inset_0_0_0_1px_rgba(255,255,255,0.06)] focus:outline-none focus:ring-2 focus:ring-[var(--env-accent-primary)]"
              />
            </div>
            <div>
              <label htmlFor="preset-desc-input" className="ios-caption text-white/65 block mb-1.5">
                Notes (Optional)
              </label>
              <input
                id="preset-desc-input"
                type="text"
                value={presetDesc}
                onChange={(e) => setPresetDesc(e.target.value)}
                placeholder="Carrier, beat interval, and ambient mood"
                maxLength={120}
                className="w-full min-h-[44px] rounded-[10px] bg-[var(--ios-bg-tertiary)] px-3.5 py-3 ios-subhead text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.09),inset_0_0_0_1px_rgba(255,255,255,0.06)] focus:outline-none focus:ring-2 focus:ring-[var(--env-accent-primary)]"
              />
            </div>
            <div className="flex gap-2.5 pt-1">
              <IOSButton variant="secondary" fullWidth onClick={() => setSaveOpen(false)}>
                Cancel
              </IOSButton>
              <IOSButton type="submit" variant="primary" fullWidth>
                Save to Presets
              </IOSButton>
            </div>
          </form>
        </IOSBottomSheet>
      </div>
    </AccordionGroup>
  );
};

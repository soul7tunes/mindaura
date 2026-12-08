import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import type { AnimationIntensity, BrainwaveBandId, ThemeMode, VisualizerMode } from '../types/audio';
import { DEFAULT_SETTINGS } from '../utils/storage';
import { AccordionGroup, AccordionSliderRow } from './ios/AccordionSliderRow';
import { IOSLargeTitleHeader } from './ios/IOSLargeTitleHeader';
import { IOSButton, IOSSegmentedControl, IOSToggle } from './ios/IOSSpringControls';
import { PWAInstallButton } from './PWAInstallButton';

const THEME_MODE_OPTIONS: Array<{ id: ThemeMode; label: string }> = [
  { id: 'system', label: 'System' },
  { id: 'system-dark', label: 'Dark' },
  { id: 'midnight-black', label: 'Midnight' },
  { id: 'dynamic-frequency', label: 'Dynamic' },
  { id: 'pearl-light', label: 'Pearl' },
];

const INTENSITY_OPTIONS: Array<{ id: AnimationIntensity; label: string }> = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
];

const BAND_OVERRIDE_OPTIONS: Array<{ id: BrainwaveBandId | 'auto'; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'delta', label: 'Delta' },
  { id: 'theta', label: 'Theta' },
  { id: 'alpha', label: 'Alpha' },
  { id: 'beta', label: 'Beta' },
  { id: 'gamma', label: 'Gamma' },
];

const VISUALIZER_MODES: Array<{ id: VisualizerMode; label: string }> = [
  { id: 'circular', label: 'Circular' },
  { id: 'spectrum', label: 'Spectrum' },
  { id: 'oscilloscope', label: 'Waveform' },
  { id: 'particles', label: 'Particles' },
  { id: 'sphere', label: 'Sphere' },
  { id: 'fluid', label: 'Fluid' },
  { id: 'cosmic', label: 'Cosmic' },
];

export const SettingsView: React.FC = () => {
  const { settings, updateSettings, resetAllLocalData, activeTheme, systemPrefersDark } = useStudio();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <AccordionGroup>
      <div className="space-y-6">
        <IOSLargeTitleHeader
          title="Settings"
          eyebrow="Audio Comfort, Appearance & Storage"
          rightAccessory={<PWAInstallButton />}
        />

        {/* Dedicated Theme Section (800ms Cross-Fade) */}
        <section data-testid="settings-theme-section" className="space-y-2">
          <h2 className="ios-caption uppercase tracking-wider text-white/55 px-1">
            Theme
          </h2>
          <div className="ios-card-grouped">
            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="ios-headline text-white">Theme</span>
                <span
                  data-testid="settings-active-theme-mode"
                  className="ios-caption font-mono-ios text-[var(--env-accent-primary)] theme-morph"
                >
                  {settings.themeMode === 'system'
                    ? `System · ${systemPrefersDark ? 'Dark' : 'Pearl Light'}`
                    : settings.themeMode === 'midnight-black'
                    ? 'Midnight Black · OLED'
                    : settings.themeMode === 'dynamic-frequency'
                    ? `Dynamic · ${activeTheme.toUpperCase()}`
                    : settings.themeMode === 'pearl-light'
                    ? 'Pearl Light'
                    : 'Dark'}
                </span>
              </div>
              <p className="ios-caption text-white/60">
                System follows your device light/dark setting live. Or choose Dark, pure OLED Midnight Black, Dynamic Frequency, or Pearl Light — surfaces cross-fade over 800ms.
              </p>
              <IOSSegmentedControl
                ariaLabel="Theme"
                options={THEME_MODE_OPTIONS}
                value={settings.themeMode}
                onChange={(themeMode) => updateSettings({ themeMode })}
              />
            </div>

            <div className="ios-separator ml-4" />

            <div className="p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="ios-headline text-white">Brainwave Accent</span>
                <span className="ios-caption font-mono-ios text-white/75">
                  {activeTheme.toUpperCase()}
                </span>
              </div>
              <IOSSegmentedControl
                ariaLabel="Brainwave Accent Override"
                options={BAND_OVERRIDE_OPTIONS}
                value={settings.themeOverride}
                onChange={(themeOverride) => updateSettings({ themeOverride })}
              />
            </div>
          </div>
        </section>

        {/* Visuals & Motion */}
        <section className="space-y-2">
          <h2 className="ios-caption uppercase tracking-wider text-white/55 px-1">
            Visuals & Motion
          </h2>
          <div className="ios-card-grouped">
            <div className="p-4 space-y-2.5">
              <span className="ios-headline text-white block">Animation Intensity</span>
              <IOSSegmentedControl
                ariaLabel="Animation Intensity"
                options={INTENSITY_OPTIONS}
                value={settings.animationIntensity}
                onChange={(animationIntensity) => updateSettings({ animationIntensity })}
              />
            </div>

            <div className="ios-separator ml-4" />

            <div className="p-4 space-y-2">
              <label htmlFor="default-vis-select" className="ios-headline text-white block">
                Default Studio Visualizer
              </label>
              <select
                id="default-vis-select"
                value={settings.defaultVisualizer}
                onChange={(e) => updateSettings({ defaultVisualizer: e.target.value as VisualizerMode })}
                className="w-full min-h-[44px] rounded-[11px] bg-[var(--ios-bg-tertiary)] px-3.5 py-2.5 ios-body text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] focus:outline-none focus:ring-2 focus:ring-[var(--env-accent-primary)] theme-morph"
              >
                {VISUALIZER_MODES.map((m) => (
                  <option key={m.id} value={m.id} className="bg-[var(--ios-bg-secondary)] text-[var(--ios-label)]">
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="ios-separator ml-4" />

            <div className="flex items-center justify-between gap-4 px-4 py-3.5">
              <div>
                <div className="ios-headline text-white">Reduced Motion</div>
                <div className="ios-caption text-white/60">Disables 3D particle animations & transitions</div>
              </div>
              <IOSToggle
                checked={settings.reducedMotion}
                onChange={(reducedMotion) => updateSettings({ reducedMotion })}
                ariaLabel="Reduced Motion"
              />
            </div>

            <div className="ios-separator ml-4" />

            <div className="flex items-center justify-between gap-4 px-4 py-3.5">
              <div>
                <div className="ios-headline text-white">Battery-Saver Visualizer</div>
                <div className="ios-caption text-white/60">Lowers canvas sample density</div>
              </div>
              <IOSToggle
                checked={settings.lightweightVisualizer}
                onChange={(lightweightVisualizer) => updateSettings({ lightweightVisualizer })}
                ariaLabel="Battery-Saver Visualizer"
              />
            </div>
          </div>
        </section>

        {/* Audio Safety & Fades */}
        <section className="space-y-2">
          <h2 className="ios-caption uppercase tracking-wider text-white/55 px-1">
            Audio Comfort & Ramps
          </h2>
          <div className="ios-card-grouped">
            <AccordionSliderRow
              id="settings-default-volume"
              testId="accordion-settings-volume"
              label="Default Master Volume"
              value={Math.round(settings.defaultMasterVolume * 100)}
              defaultValue={Math.round(DEFAULT_SETTINGS.defaultMasterVolume * 100)}
              min={5}
              max={85}
              step={1}
              unit="%"
              decimals={0}
              onChange={(pct) => updateSettings({ defaultMasterVolume: pct / 100 })}
            />

            <div className="ios-separator ml-4" />

            <AccordionSliderRow
              id="settings-fade-in"
              testId="accordion-settings-fadein"
              label="Fade-In Duration"
              value={settings.fadeInSeconds}
              defaultValue={DEFAULT_SETTINGS.fadeInSeconds}
              min={0.5}
              max={10}
              step={0.5}
              unit="s"
              decimals={1}
              onChange={(fadeInSeconds) => updateSettings({ fadeInSeconds })}
            />

            <div className="ios-separator ml-4" />

            <AccordionSliderRow
              id="settings-fade-out"
              testId="accordion-settings-fadeout"
              label="Fade-Out Duration"
              value={settings.fadeOutSeconds}
              defaultValue={DEFAULT_SETTINGS.fadeOutSeconds}
              min={0.5}
              max={12}
              step={0.5}
              unit="s"
              decimals={1}
              onChange={(fadeOutSeconds) => updateSettings({ fadeOutSeconds })}
            />

            <div className="ios-separator ml-4" />

            <div className="flex items-center justify-between gap-4 px-4 py-3.5">
              <div>
                <div className="ios-headline text-white">Stereo Headphone Notice</div>
                <div className="ios-caption text-white/60">Show reminder banner in Binaural mode</div>
              </div>
              <IOSToggle
                checked={settings.showHeadphoneNotice}
                onChange={(showHeadphoneNotice) => updateSettings({ showHeadphoneNotice })}
                ariaLabel="Stereo Headphone Notice"
              />
            </div>

            <div className="ios-separator ml-4" />

            <div className="flex items-center justify-between gap-4 px-4 py-3.5">
              <div>
                <div className="ios-headline text-white">Subtle Dial Ticks</div>
                <div className="ios-caption text-white/60">Ultra-soft tactile click when adjusting sliders</div>
              </div>
              <IOSToggle
                checked={settings.uiSoundEffects}
                onChange={(uiSoundEffects) => updateSettings({ uiSoundEffects })}
                ariaLabel="Subtle Dial Ticks"
              />
            </div>
          </div>
        </section>

        {/* Reset Local Data */}
        <section className="ios-card space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="ios-headline text-white">Reset Local App Data</h2>
              <p className="ios-caption text-white/60">
                Clears saved custom presets, session logs, studio tuning values, and preferences.
              </p>
            </div>
            {!confirmReset ? (
              <IOSButton variant="destructive" size="sm" onClick={() => setConfirmReset(true)}>
                <Trash2 className="h-4 w-4" />
                <span>Reset All Data</span>
              </IOSButton>
            ) : (
              <div className="flex items-center gap-2">
                <IOSButton variant="secondary" size="sm" onClick={() => setConfirmReset(false)}>
                  Cancel
                </IOSButton>
                <IOSButton
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    resetAllLocalData();
                    setConfirmReset(false);
                  }}
                >
                  Confirm Reset
                </IOSButton>
              </div>
            )}
          </div>
        </section>
      </div>
    </AccordionGroup>
  );
};

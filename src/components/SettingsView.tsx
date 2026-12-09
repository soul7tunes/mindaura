import React, { useEffect, useState } from 'react';
import { BookmarkCheck, RotateCcw, Trash2 } from 'lucide-react';
import { playSoftTickSound, triggerHaptic } from '../utils/haptics';
import { useStudio } from '../context/StudioContext';
import type { AnimationIntensity, BrainwaveBandId, ThemeMode, VisualizerMode } from '../types/audio';
import { DEFAULT_SETTINGS } from '../utils/storage';
import { AccordionGroup, AccordionSliderRow } from './ios/AccordionSliderRow';
import { IOSLargeTitleHeader } from './ios/IOSLargeTitleHeader';
import { IOSButton, IOSSegmentedControl, IOSToggle } from './ios/IOSSpringControls';
import { PWAInstallButton } from './PWAInstallButton';

const THEME_MODE_OPTIONS: Array<{ id: ThemeMode; label: string }> = [
  { id: 'system', label: 'System' },
  { id: 'midnight-black', label: 'Midnight' },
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

const MERI_SETTING_KEY = 'mindaura-meri-setting-v1';

interface MeriSettingSnapshot {
  savedAt: number;
  settings: Record<string, unknown>;
  method: string;
  binaural: Record<string, unknown>;
  isochronic: Record<string, unknown>;
  pure: Record<string, unknown>;
  masterVolume: number;
  durationMinutes: number;
  layers: Array<{ soundId: string; volume: number; enabled: boolean }>;
}

function loadMeriSetting(): MeriSettingSnapshot | null {
  try {
    const raw = localStorage.getItem(MERI_SETTING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MeriSettingSnapshot>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.savedAt !== 'number' || typeof parsed.method !== 'string') return null;
    if (!parsed.settings || typeof parsed.settings !== 'object') return null;
    const num = (v: unknown, fallback: number) =>
      typeof v === 'number' && Number.isFinite(v) ? v : fallback;
    return {
      savedAt: parsed.savedAt,
      settings: parsed.settings,
      method: parsed.method,
      binaural: (parsed.binaural ?? {}) as Record<string, unknown>,
      isochronic: (parsed.isochronic ?? {}) as Record<string, unknown>,
      pure: (parsed.pure ?? {}) as Record<string, unknown>,
      masterVolume: Math.min(1, Math.max(0, num(parsed.masterVolume, 0.5))),
      durationMinutes: Math.min(480, Math.max(1, num(parsed.durationMinutes, 25))),
      layers: Array.isArray(parsed.layers)
        ? parsed.layers.filter(
            (l): l is MeriSettingSnapshot['layers'][number] =>
              !!l && typeof l.soundId === 'string' && typeof l.volume === 'number',
          )
        : [],
    };
  } catch {
    return null;
  }
}

const APP_ICONS = [
  { id: 'navy', label: 'Navy Glass', src: '/logo-dark-v114.png', bg: '#01061F', round: false },
  { id: 'pearl', label: 'Pearl Glass', src: '/logo-light-v114.png', bg: '#E9DEC9', round: false },
  { id: 'clear', label: 'Liquid Clear', src: '/logo-light-v114.png', bg: '#C7C7CC', round: false },
  { id: 'dark', label: 'Liquid Dark', src: '/logo-dark-v114.png', bg: '#1C1C1E', round: false },
  { id: 'pixel', label: 'Pixel Round', src: '/logo-dark-v114.png', bg: '#01061F', round: true },
  { id: 'neon', label: 'Neon Cyan', src: '/logo-dark-v114.png', bg: '#003B3B', round: false },
];

export const SettingsView: React.FC = () => {
  const {
    settings, updateSettings, resetAllLocalData, activeTheme, systemPrefersDark,
    method, setMethod, binaural, updateBinaural, isochronic, updateIsochronic,
    pure, updatePure, masterVolume, setMasterVolume, durationMinutes,
    setDurationMinutes, layers, toggleLayer, setLayerVolume,
  } = useStudio();
  const [confirmReset, setConfirmReset] = useState(false);
  const [meriSetting, setMeriSetting] = useState<MeriSettingSnapshot | null>(null);
  const [meriMessage, setMeriMessage] = useState('');
  const [appIcon, setAppIcon] = useState(() => localStorage.getItem('mindaura_app_icon') || 'navy');

  useEffect(() => { setMeriSetting(loadMeriSetting()); }, []);

  const saveMeriSetting = () => {
    const snapshot: MeriSettingSnapshot = {
      savedAt: Date.now(),
      settings: { ...settings },
      method,
      binaural: { ...binaural },
      isochronic: { ...isochronic },
      pure: { ...pure },
      masterVolume,
      durationMinutes,
      layers: layers.map((l) => ({ soundId: l.soundId, volume: l.volume, enabled: l.enabled })),
    };
    try {
      localStorage.setItem(MERI_SETTING_KEY, JSON.stringify(snapshot));
      setMeriSetting(snapshot);
      setMeriMessage('Meri Setting saved');
      triggerHaptic(12); playSoftTickSound();
    } catch {
      setMeriMessage('Save failed — storage unavailable');
    }
  };

  const restoreMeriSetting = () => {
    const snap = loadMeriSetting();
    if (!snap) { setMeriMessage('No saved Meri Setting'); return; }
    updateSettings(snap.settings as Partial<typeof settings>);
    if (snap.method === 'binaural' || snap.method === 'isochronic' || snap.method === 'pure') {
      setMethod(snap.method);
    }
    updateBinaural(snap.binaural as Partial<typeof binaural>);
    updateIsochronic(snap.isochronic as Partial<typeof isochronic>);
    updatePure(snap.pure as Partial<typeof pure>);
    setMasterVolume(snap.masterVolume);
    setDurationMinutes(snap.durationMinutes);
    for (const saved of snap.layers) {
      const current = layers.find((l) => l.soundId === saved.soundId);
      if (current) {
        if (current.enabled !== saved.enabled) toggleLayer(current.id);
        setLayerVolume(current.id, Math.min(1, Math.max(0, saved.volume)));
      }
    }
    setMeriMessage('Meri Setting restored');
    triggerHaptic(12); playSoftTickSound();
  };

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
                    : settings.themeMode === 'pearl-light'
                    ? 'Pearl Light'
                    : 'Dark'}
                </span>
              </div>
              <p className="ios-caption text-white/60">
                System follows your device light/dark setting live. Or choose pure OLED Midnight Black, or Pearl Light — surfaces cross-fade over 800ms.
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


        {/* App Icon picker (reference style) */}
        <section className="space-y-2">
          <h2 className="ios-caption uppercase tracking-wider text-white/55 px-1">App Icon</h2>
          <div className="ios-card-grouped p-4">
            <div className="flex gap-4 overflow-x-auto pb-1" role="radiogroup" aria-label="App icon">
              {APP_ICONS.map((icon) => (
                <button key={icon.id} type="button" role="radio" aria-checked={appIcon === icon.id}
                  onClick={() => { setAppIcon(icon.id); localStorage.setItem('mindaura_app_icon', icon.id); triggerHaptic(10); playSoftTickSound();
                    document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]').forEach((l) => { l.href = icon.src; });
                    const cap = (window as unknown as { Capacitor?: { Plugins?: { IconChanger?: { setIcon: (o: { icon: string }) => Promise<void> } } } }).Capacitor;
                    void cap?.Plugins?.IconChanger?.setIcon({ icon: icon.id }).catch(() => undefined); }}
                  className="shrink-0 text-center cursor-pointer">
                  <img src={icon.src} alt="" width={72} height={72}
                    className={`h-[72px] w-[72px] ${icon.round ? 'rounded-full' : 'rounded-[18px]'} object-cover ${appIcon === icon.id ? 'ring-2 ring-[var(--env-accent-primary)] ring-offset-2 ring-offset-transparent' : ''}`}
                    style={{ background: icon.bg }} />
                  <span className={`mt-1.5 block max-w-[76px] text-[11px] leading-tight ${appIcon === icon.id ? 'font-bold text-white' : 'text-white/60'}`}>{icon.label}</span>
                </button>
              ))}
            </div>
            <p className="ios-caption text-white/55 mt-2">APK me home-screen icon sach me badlega (kuch second lag sakte hain). Website par tab icon badlega.</p>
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

        {/* Meri Setting snapshot */}
        <section className="ios-card space-y-3" data-testid="meri-setting-section">
          <div>
            <h2 className="ios-headline text-white">Meri Setting</h2>
            <p className="ios-caption text-white/60">
              Apni current setting ek tap me save karo, kabhi bhi ek tap me wapas lao.
              {meriSetting
                ? ` Saved ${new Date(meriSetting.savedAt).toLocaleString()}.`
                : ' Abhi koi saved setting nahi hai.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <IOSButton variant="primary" size="sm" onClick={saveMeriSetting}>
              <BookmarkCheck className="h-4 w-4" />
              <span>Save Meri Setting</span>
            </IOSButton>
            <IOSButton
              variant="secondary"
              size="sm"
              onClick={restoreMeriSetting}
              disabled={!meriSetting}
            >
              <RotateCcw className="h-4 w-4" />
              <span>Restore</span>
            </IOSButton>
            <span aria-live="polite" className="ios-caption font-semibold text-[var(--env-accent-primary)]">
              {meriMessage}
            </span>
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

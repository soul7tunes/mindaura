import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { mindAuraEngine } from '../audio/MindAuraEngine';
import { THEME_META } from '../data/brainwaves';
import { BUILT_IN_PRESETS } from '../data/presets';
import { SOUND_LIBRARY } from '../data/soundLibrary';
import type {
  AppSection,
  AppSettings,
  AudioMethod,
  AudioPreset,
  BinauralConfig,
  BrainwaveBandId,
  IsochronicConfig,
  MixerLayer,
  PlaybackStatus,
  ResolvedSurfaceTheme,
  PureToneConfig,
  SessionRecord,
  SoundId,
  VisualizerMode,
} from '../types/audio';
import {
  SLEEP_FADE_DURATION_SECONDS,
  calculateBeatDifference,
  classifyBrainwaveBand,
  clamp,
  clampFrequency,
  clampVolume,
  computeRightFromBeat,
} from '../utils/audioMath';
import { setUiSoundEffectsEnabled } from '../utils/haptics';
import {
  clearAllLocalData,
  DEFAULT_SETTINGS,
  loadCustomPresets,
  loadSessions,
  loadSettings,
  loadStudioState,
  saveCustomPresets,
  saveSessions,
  saveSettings,
  saveStudioState,
} from '../utils/storage';

interface StudioContextValue {
  section: AppSection;
  isImmersive: boolean;
  setSection: (s: AppSection) => void;
  goBack: () => void;
  canGoBack: boolean;
  setActiveSection: (s: AppSection) => void;
  enterImmersive: () => void;
  exitImmersive: () => void;
  method: AudioMethod;
  setMethod: (m: AudioMethod) => void;
  binaural: BinauralConfig;
  updateBinaural: (patch: Partial<BinauralConfig>) => void;
  setBinauralBeat: (beatHz: number) => void;
  isochronic: IsochronicConfig;
  updateIsochronic: (patch: Partial<IsochronicConfig>) => void;
  pure: PureToneConfig;
  updatePure: (patch: Partial<PureToneConfig>) => void;
  masterVolume: number;
  setMasterVolume: (vol: number) => void;
  layers: MixerLayer[];
  addLayer: (soundId: SoundId) => void;
  removeLayer: (id: string) => void;
  toggleLayer: (id: string) => void;
  setLayerVolume: (id: string, volume: number) => void;
  resetMixer: () => void;
  status: PlaybackStatus;
  playSession: () => Promise<void>;
  pauseSession: () => Promise<void>;
  stopSession: () => void;
  sessionName: string;
  setSessionName: (name: string) => void;
  durationMinutes: number;
  setDurationMinutes: (mins: number) => void;
  remainingSeconds: number;
  stopRemainingSeconds: number;
  adjustStopTimer: (deltaMinutes: number) => void;
  seekToElapsedSeconds: (elapsed: number) => void;
  isSleepFading: boolean;
  sleepFadeSecondsLeft: number;
  targetHz: number;
  activeBand: BrainwaveBandId;
  activeTheme: BrainwaveBandId;
  visualizerMode: VisualizerMode;
  setVisualizerMode: (mode: VisualizerMode) => void;
  presets: AudioPreset[];
  activePresetId: string | null;
  loadPreset: (preset: AudioPreset, autoPlay?: boolean) => Promise<void>;
  saveCustomPreset: (name: string, description: string) => AudioPreset;
  renameCustomPreset: (id: string, newName: string) => void;
  deleteCustomPreset: (id: string) => void;
  sessions: SessionRecord[];
  clearSessions: () => void;
  settings: AppSettings;
  resolvedSurfaceTheme: ResolvedSurfaceTheme;
  systemPrefersDark: boolean;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetAllLocalData: () => void;
  previewingSoundId: SoundId | null;
  togglePreviewSound: (soundId: SoundId) => Promise<void>;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export const StudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [section, setSectionState] = useState<AppSection>('home');
  const [isImmersive, setIsImmersive] = useState<boolean>(false);
  const lastNonImmersiveSectionRef = useRef<AppSection>('studio');
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
  );

  // Follow device light/dark live (System theme + theme-aware favicon).
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    setSystemPrefersDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedSurfaceTheme: ResolvedSurfaceTheme =
    settings.themeMode === 'system'
      ? systemPrefersDark
        ? 'system-dark'
        : 'pearl-light'
      : settings.themeMode;
  const [customPresets, setCustomPresets] = useState<AudioPreset[]>(() => loadCustomPresets());
  const [sessions, setSessions] = useState<SessionRecord[]>(() => loadSessions());

  const initialPreset = BUILT_IN_PRESETS[2]; // Calm Alpha Flow
  const [savedInitial] = useState(() => loadStudioState());

  const [activePresetId, setActivePresetId] = useState<string | null>(
    savedInitial?.activePresetId !== undefined ? savedInitial.activePresetId : initialPreset.id
  );
  const [sessionName, setSessionName] = useState<string>(savedInitial?.sessionName || initialPreset.name);
  const [method, setMethod] = useState<AudioMethod>(savedInitial?.method || initialPreset.method);
  const [binaural, setBinaural] = useState<BinauralConfig>(savedInitial?.binaural || initialPreset.binaural);
  const [isochronic, setIsochronic] = useState<IsochronicConfig>(savedInitial?.isochronic || initialPreset.isochronic);
  const [pure, setPure] = useState<PureToneConfig>(savedInitial?.pure || initialPreset.pure);
  const [masterVolume, setMasterVolumeState] = useState<number>(
    savedInitial?.masterVolume !== undefined ? clampVolume(savedInitial.masterVolume) : settings.defaultMasterVolume
  );
  const [layers, setLayers] = useState<MixerLayer[]>(() =>
    Array.isArray(savedInitial?.layers)
      ? savedInitial.layers
      : initialPreset.layers.map((l, idx) => ({
          id: `layer-${l.soundId}-${idx}`,
          soundId: l.soundId,
          enabled: l.enabled,
          volume: l.volume,
        }))
  );
  const initialDuration = savedInitial?.durationMinutes ?? initialPreset.durationMinutes;
  const [durationMinutes, setDurationMinutesState] = useState<number>(initialDuration);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(initialDuration * 60);
  // Stop timer is SEPARATE from the per-track timer: fixed total, counts down
  // only while playing, never changes when a song is clicked / next / seek.
  const queueMinsFor = useCallback((id: string | null): number => {
    try { const m = JSON.parse(localStorage.getItem('ma_queue_mins') || '{}'); if (id && typeof m[id] === 'number') return m[id]; } catch { /* noop */ }
    return 25;
  }, []);
  const queueIds = useCallback((): string[] => {
    try { const o = JSON.parse(localStorage.getItem('ma_queue') || 'null'); if (Array.isArray(o) && o.length) return o; } catch { /* noop */ }
    return BUILT_IN_PRESETS.map((pr) => pr.id);
  }, []);
  const defaultStopSeconds = useCallback((): number =>
    queueIds().reduce((sum, id) => sum + queueMinsFor(id) * 60, 0), [queueIds, queueMinsFor]);
  const [stopRemainingSeconds, setStopRemainingSeconds] = useState<number>(() => {
    try {
      const o = JSON.parse(localStorage.getItem('ma_queue') || 'null');
      const m = JSON.parse(localStorage.getItem('ma_queue_mins') || '{}');
      const ids: string[] = Array.isArray(o) && o.length ? o : BUILT_IN_PRESETS.map((pr) => pr.id);
      return ids.reduce((sum, id) => sum + (typeof m[id] === 'number' ? m[id] : 25) * 60, 0);
    } catch { return BUILT_IN_PRESETS.length * 25 * 60; }
  });
  const stopRemainingRef = useRef(stopRemainingSeconds);
  useEffect(() => { stopRemainingRef.current = stopRemainingSeconds; }, [stopRemainingSeconds]);
  const adjustStopTimer = useCallback((deltaMinutes: number) => {
    setStopRemainingSeconds((prev) => clamp(prev + deltaMinutes * 60, 60, 8 * 60 * 60));
  }, []);
  const notifyPlayback = useCallback((preset: AudioPreset) => {
    const ids = queueIds();
    const idx = ids.indexOf(preset.id);
    const next = BUILT_IN_PRESETS.find((pr) => pr.id === ids[idx + 1]);
    const hz = Math.abs(preset.binaural.rightFrequency - preset.binaural.leftFrequency);
    const cap = (window as unknown as { Capacitor?: { Plugins?: { Playback?: { start: (o: { title: string; text: string }) => Promise<void> } } } }).Capacitor;
    void cap?.Plugins?.Playback?.start({
      title: `${preset.name} · ${hz.toFixed(1)} Hz`,
      text: next ? `Up next: ${next.name} · ${queueMinsFor(next.id)} min` : 'Last in Up Next',
    }).catch(() => undefined);
  }, [queueIds, queueMinsFor]);
  const [isSleepFading, setIsSleepFading] = useState<boolean>(false);
  const [sleepFadeSecondsLeft, setSleepFadeSecondsLeft] = useState<number>(0);
  const [status, setStatus] = useState<PlaybackStatus>('stopped');
  const [visualizerMode, setVisualizerMode] = useState<VisualizerMode>(settings.defaultVisualizer);
  const [previewingSoundId, setPreviewingSoundId] = useState<SoundId | null>(null);

  const sessionStartRef = useRef<string | null>(null);
  const elapsedSecondsRef = useRef<number>(0);
  const sleepFadeActiveRef = useRef<boolean>(false);

  // Continuous one-page scroll: setSection = navigate (smooth-scroll to the
  // section in the single scroll flow). Immersive here means its preview
  // section; fullscreen is enterImmersive() only.
  const [navStack, setNavStack] = useState<AppSection[]>([]);
  const sectionRef = useRef<AppSection>('home');
  const setSection = useCallback((next: AppSection) => {
    if (sectionRef.current !== next) {
      setNavStack((st) => [...st.slice(-19), sectionRef.current]);
      try { window.history.pushState({ maSection: next }, ''); } catch { /* noop */ }
    }
    sectionRef.current = next;
    setSectionState(next);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ma:scroll-to-section', { detail: next }));
    }
  }, []);

  const goBack = useCallback(() => {
    setNavStack((st) => {
      const prev = st[st.length - 1];
      if (!prev) return st;
      sectionRef.current = prev;
      setSectionState(prev);
      window.dispatchEvent(new CustomEvent('ma:scroll-to-section', { detail: prev }));
      return st.slice(0, -1);
    });
  }, []);
  useEffect(() => {
    const src = '/favicon-symbol-v166.png';
    document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]').forEach((l) => { l.href = src; });
  }, []);
  useEffect(() => {
    const onPop = () => goBack();
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [goBack]);

  // Scroll-spy updates the active section without scrolling.
  const setActiveSection = useCallback((next: AppSection) => {
    setSectionState((prev) => (prev === next ? prev : next));
  }, []);

  const enterImmersive = useCallback(() => {
    setSectionState((prev) => {
      if (prev !== 'immersive') {
        lastNonImmersiveSectionRef.current = prev;
      }
      return prev;
    });
    setIsImmersive(true);
  }, []);

  const exitImmersive = useCallback(() => {
    // Shell stays mounted under the overlay, so scroll position is preserved;
    // land back on the Immersive preview section.
    setIsImmersive(false);
    setSectionState('immersive');
  }, []);

  const targetHz = useMemo(() => {
    if (method === 'binaural') {
      return calculateBeatDifference(binaural.leftFrequency, binaural.rightFrequency);
    }
    if (method === 'isochronic') {
      return isochronic.pulseFrequency;
    }
    return pure.frequency;
  }, [method, binaural, isochronic, pure]);

  const activeBand = useMemo<BrainwaveBandId>(() => {
    return classifyBrainwaveBand(targetHz);
  }, [targetHz]);

  // Dramatic frequency-driven theme: reacts immediately whenever targetHz crosses a brainwave band
  const activeTheme = useMemo<BrainwaveBandId>(() => {
    if (settings.themeOverride !== 'auto') {
      return settings.themeOverride;
    }
    return activeBand;
  }, [settings.themeOverride, activeBand]);

  // Persist active numeric values and studio config to localStorage
  useEffect(() => {
    saveStudioState({
      activePresetId,
      sessionName,
      method,
      binaural,
      isochronic,
      pure,
      masterVolume,
      durationMinutes,
      layers,
    });
  }, [activePresetId, sessionName, method, binaural, isochronic, pure, masterVolume, durationMinutes, layers]);

  // Apply activeTheme & surface themeMode to root html attribute for 800ms transitions
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', activeTheme);
    document.documentElement.setAttribute('data-surface-theme', resolvedSurfaceTheme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        resolvedSurfaceTheme === 'midnight-black'
          ? '#000000'
          : resolvedSurfaceTheme === 'pearl-light'
          ? '#F4F2EE'
          : THEME_META[activeTheme].metaThemeColor
      );
    }
    // Favicon follows the system theme: Navy M (dark) /
    // Pearl Teal (light).
    const favicon = document.querySelector<HTMLLinkElement>('link#app-favicon');
    if (favicon) {
      favicon.href = systemPrefersDark ? '/favicon-v115-48x48.png' : '/favicon-light-v115-48x48.png';
    }
    if (settings.reducedMotion) {
      document.documentElement.classList.add('reduced-motion');
    } else {
      document.documentElement.classList.remove('reduced-motion');
    }
  }, [activeTheme, resolvedSurfaceTheme, systemPrefersDark, settings.reducedMotion]);

  useEffect(() => {
    setUiSoundEffectsEnabled(settings.uiSoundEffects);
  }, [settings.uiSoundEffects]);

  // Build snapshot for engine
  const buildSnapshot = useCallback(
    () => ({
      method,
      binaural,
      isochronic,
      pure,
      masterVolume,
      layers,
      fadeInSeconds: settings.fadeInSeconds,
      fadeOutSeconds: settings.fadeOutSeconds,
    }),
    [method, binaural, isochronic, pure, masterVolume, layers, settings.fadeInSeconds, settings.fadeOutSeconds]
  );

  // Sync live parameter changes into Web Audio engine
  useEffect(() => {
    if (status !== 'stopped') {
      mindAuraEngine.updateLiveParameters(buildSnapshot());
    }
  }, [status, buildSnapshot]);

  const recordCompletedOrStoppedSession = useCallback(
    (completed: boolean) => {
      if (!sessionStartRef.current) return;
      const elapsedMins = Math.max(0.1, Math.round((elapsedSecondsRef.current / 60) * 10) / 10);
      if (elapsedSecondsRef.current < 3) {
        sessionStartRef.current = null;
        elapsedSecondsRef.current = 0;
        return;
      }
      const entry: SessionRecord = {
        id: `sess-${Date.now()}`,
        name: sessionName.trim() || 'Studio Session',
        method,
        targetHz,
        band: activeBand,
        durationMinutes,
        completedMinutes: elapsedMins,
        startedAt: sessionStartRef.current,
        completed,
      };
      setSessions((prev) => {
        const next = [entry, ...prev].slice(0, 50);
        saveSessions(next);
        return next;
      });
      sessionStartRef.current = null;
      elapsedSecondsRef.current = 0;
    },
    [sessionName, method, targetHz, activeBand, durationMinutes]
  );

  const clearSleepFadeState = useCallback(() => {
    sleepFadeActiveRef.current = false;
    setIsSleepFading(false);
    setSleepFadeSecondsLeft(0);
    mindAuraEngine.cancelSleepFade();
  }, []);

  // Session countdown timer + 30-second smart sleep timer exponential fade-out
  // biome-ignore lint/correctness/useExhaustiveDependencies: queue auto-next
  useEffect(() => {
    if (status !== 'playing') return;

    const id = window.setInterval(() => {
      elapsedSecondsRef.current += 1;
      // Fixed stop timer: ends playback even mid-track, whatever song plays.
      if (stopRemainingRef.current <= 1) {
        setStopRemainingSeconds(0);
        mindAuraEngine.stop(0.25);
        setStatus('stopped');
        recordCompletedOrStoppedSession(true);
        const cap = (window as unknown as { Capacitor?: { Plugins?: { Playback?: { stop: () => Promise<void> } } } }).Capacitor;
        void cap?.Plugins?.Playback?.stop().catch(() => undefined);
        setStopRemainingSeconds(defaultStopSeconds());
        return;
      }
      setStopRemainingSeconds((prev) => Math.max(0, prev - 1));

      if (sleepFadeActiveRef.current) {
        setSleepFadeSecondsLeft((prev) => Math.max(0, prev - 1));
        return;
      }

      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          if (!sleepFadeActiveRef.current) {
            sleepFadeActiveRef.current = true;
            setIsSleepFading(true);
            setSleepFadeSecondsLeft(SLEEP_FADE_DURATION_SECONDS);
            mindAuraEngine.fadeOutAndPause(SLEEP_FADE_DURATION_SECONDS, () => {
              sleepFadeActiveRef.current = false;
              setIsSleepFading(false);
              setSleepFadeSecondsLeft(0);
              recordCompletedOrStoppedSession(true);
              try {
                const ids = queueIds();
                const idx = ids.indexOf(activePresetId || '');
                const nextId = ids[idx + 1]; if (!nextId) { setStatus('stopped'); return; }
                const next = presets.find((pr) => pr.id === nextId);
                // Per-track time = that track's queue time (default 25 / custom).
                // Stop timer keeps counting, it is NOT reset here.
                if (next && next.id !== activePresetId) { void loadPreset(next, true); return; }
              } catch {}
              setStatus('paused');
              setRemainingSeconds(durationMinutes * 60);
            });
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [status, durationMinutes, recordCompletedOrStoppedSession, queueIds, defaultStopSeconds]);

  const playSession = useCallback(async () => {
    if (previewingSoundId) {
      mindAuraEngine.stopSoundPreview();
      setPreviewingSoundId(null);
    }
    clearSleepFadeState();
    if (status === 'stopped') {
      sessionStartRef.current = new Date().toISOString();
      elapsedSecondsRef.current = 0;
      const trackMins = queueMinsFor(activePresetId);
      setDurationMinutesState(trackMins);
      setRemainingSeconds(trackMins * 60);
    } else if (remainingSeconds <= 0) {
      setRemainingSeconds(durationMinutes * 60);
    }
    try {
      await mindAuraEngine.play(buildSnapshot());
      setStatus('playing');
      const active = [...BUILT_IN_PRESETS, ...customPresets].find((pr) => pr.id === activePresetId);
      if (active) notifyPlayback(active);
    } catch (error) {
      console.error('MindAura playback failed to start', error);
      setStatus('stopped');
    }
  }, [previewingSoundId, clearSleepFadeState, status, remainingSeconds, durationMinutes, buildSnapshot, customPresets, activePresetId, notifyPlayback, queueMinsFor]);

  const pauseSession = useCallback(async () => {
    clearSleepFadeState();
    try {
      await mindAuraEngine.pause();
      setStatus('paused');
      const cap = (window as unknown as { Capacitor?: { Plugins?: { Playback?: { stop: () => Promise<void> } } } }).Capacitor;
      void cap?.Plugins?.Playback?.stop().catch(() => undefined);
    } catch (error) {
      console.error('MindAura pause failed', error);
    }
  }, [clearSleepFadeState]);

  const stopSession = useCallback(() => {
    clearSleepFadeState();
    mindAuraEngine.stop(0.25);
    setStatus('stopped');
    recordCompletedOrStoppedSession(false);
    setRemainingSeconds(durationMinutes * 60);
    setStopRemainingSeconds(defaultStopSeconds());
  }, [clearSleepFadeState, durationMinutes, recordCompletedOrStoppedSession, defaultStopSeconds]);

  const updateBinaural = useCallback((patch: Partial<BinauralConfig>) => {
    setBinaural((prev) => ({
      ...prev,
      ...patch,
      leftFrequency: patch.leftFrequency !== undefined ? clampFrequency(patch.leftFrequency) : prev.leftFrequency,
      rightFrequency:
        patch.rightFrequency !== undefined ? clampFrequency(patch.rightFrequency, 40, 1300) : prev.rightFrequency,
      balance: patch.balance !== undefined ? clamp(patch.balance, -1, 1) : prev.balance,
      volume: patch.volume !== undefined ? clampVolume(patch.volume) : prev.volume,
    }));
  }, []);

  const setBinauralBeat = useCallback((beatHz: number) => {
    setBinaural((prev) => ({
      ...prev,
      rightFrequency: computeRightFromBeat(prev.leftFrequency, beatHz),
    }));
  }, []);

  const updateIsochronic = useCallback((patch: Partial<IsochronicConfig>) => {
    setIsochronic((prev) => ({
      ...prev,
      ...patch,
      carrierFrequency:
        patch.carrierFrequency !== undefined ? clampFrequency(patch.carrierFrequency) : prev.carrierFrequency,
      pulseFrequency:
        patch.pulseFrequency !== undefined ? clamp(patch.pulseFrequency, 0.5, 100) : prev.pulseFrequency,
      pulseDepth: patch.pulseDepth !== undefined ? clampVolume(patch.pulseDepth) : prev.pulseDepth,
      volume: patch.volume !== undefined ? clampVolume(patch.volume) : prev.volume,
    }));
  }, []);

  const updatePure = useCallback((patch: Partial<PureToneConfig>) => {
    setPure((prev) => ({
      ...prev,
      ...patch,
      frequency: patch.frequency !== undefined ? clampFrequency(patch.frequency, 20, 2000) : prev.frequency,
      volume: patch.volume !== undefined ? clampVolume(patch.volume) : prev.volume,
    }));
  }, []);

  const setMasterVolume = useCallback((vol: number) => {
    setMasterVolumeState(clampVolume(vol));
  }, []);

  const addLayer = useCallback((soundId: SoundId) => {
    const def = SOUND_LIBRARY.find((s) => s.id === soundId);
    setLayers((prev) => {
      const existing = prev.find((l) => l.soundId === soundId);
      if (existing) {
        return prev.map((l) => (l.id === existing.id ? { ...l, enabled: true } : l));
      }
      return [
        ...prev,
        {
          id: `layer-${soundId}-${Date.now()}`,
          soundId,
          enabled: true,
          volume: def?.defaultVolume ?? 0.3,
        },
      ];
    });
  }, []);

  const removeLayer = useCallback((id: string) => {
    setLayers((prev) => prev.filter((l) => l.id !== id));
  }, []);

  const toggleLayer = useCallback((id: string) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, enabled: !l.enabled } : l)));
  }, []);

  const setLayerVolume = useCallback((id: string, volume: number) => {
    const v = clampVolume(volume);
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, volume: v } : l)));
  }, []);

  const resetMixer = useCallback(() => {
    setLayers([]);
  }, []);

  const setDurationMinutes = useCallback(
    (mins: number) => {
      const safe = clamp(Math.round(mins), 1, 240);
      setDurationMinutesState(safe);
      setRemainingSeconds((prev) => {
        if (status === 'stopped') return safe * 60;
        const elapsed = Math.max(0, durationMinutes * 60 - prev);
        return Math.max(0, safe * 60 - elapsed);
      });
    },
    [status, durationMinutes]
  );

  const seekToElapsedSeconds = useCallback(
    (elapsed: number) => {
      const total = durationMinutes * 60;
      const safeElapsed = clamp(Math.round(elapsed), 0, Math.max(0, total - 1));
      setRemainingSeconds(total - safeElapsed);
    },
    [durationMinutes]
  );

  const presets = useMemo(() => [...BUILT_IN_PRESETS, ...customPresets], [customPresets]);

  const loadPreset = useCallback(
    async (preset: AudioPreset, autoPlay = false) => {
      setActivePresetId(preset.id);
      setSessionName(preset.name);
      setMethod(preset.method);
      setBinaural(preset.binaural);
      setIsochronic(preset.isochronic);
      setPure(preset.pure);
      setLayers(
        preset.layers.map((l, idx) => ({
          id: `layer-${l.soundId}-${idx}-${Date.now()}`,
          soundId: l.soundId,
          enabled: l.enabled,
          volume: l.volume,
        }))
      );
      // Per-track timer = this track's queue time. Stop timer is separate
      // and fixed: clicking a song never changes it.
      const trackMins = queueMinsFor(preset.id);
      setDurationMinutesState(trackMins);
      setRemainingSeconds(trackMins * 60);

      if (autoPlay) {
        sessionStartRef.current = new Date().toISOString();
        elapsedSecondsRef.current = 0;
        await mindAuraEngine.play({
          method: preset.method,
          binaural: preset.binaural,
          isochronic: preset.isochronic,
          pure: preset.pure,
          masterVolume,
          layers: preset.layers.map((l, idx) => ({
            id: `layer-${l.soundId}-${idx}-${Date.now()}`,
            soundId: l.soundId,
            enabled: l.enabled,
            volume: l.volume,
          })),
          fadeInSeconds: settings.fadeInSeconds,
          fadeOutSeconds: settings.fadeOutSeconds,
        });
        setStatus('playing');
        notifyPlayback(preset);
      }
    },
    [masterVolume, settings.fadeInSeconds, settings.fadeOutSeconds, queueMinsFor, notifyPlayback]
  );

  useEffect(() => {
    const cap = (window as unknown as { Capacitor?: { Plugins?: { Playback?: { addListener: (e: string, cb: (o: { cmd: string }) => void) => Promise<{ remove: () => void }> } } } }).Capacitor;
    let handle: { remove: () => void } | undefined;
    try { void cap?.Plugins?.Playback?.addListener('control', ({ cmd }) => {
      if (cmd === 'pause') void pauseSession();
      else if (cmd === 'stop') stopSession();
      else if (cmd === 'next' || cmd === 'previous') {
        let ids = presets.map((pr) => pr.id);
        try { const o = JSON.parse(localStorage.getItem('ma_queue') || 'null'); if (Array.isArray(o) && o.length) ids = o; } catch {}
        const idx = ids.indexOf(activePresetId || '');
        const next = presets.find((pr) => pr.id === ids[(idx + (cmd === 'next' ? 1 : ids.length - 1)) % ids.length]);
        if (next) void loadPreset(next, true);
      }
    })?.then?.((h) => { handle = h; })?.catch?.(() => undefined); } catch { /* ignore */ }
    return () => handle?.remove();
  }, [pauseSession, stopSession, presets, activePresetId, loadPreset]);

  const saveCustomPreset = useCallback(
    (name: string, description: string): AudioPreset => {
      const created: AudioPreset = {
        id: `custom-${Date.now()}`,
        name: name.trim(),
        description: description.trim() || `${method} preset at ${targetHz} Hz`,
        band: activeBand,
        method,
        binaural: { ...binaural },
        isochronic: { ...isochronic },
        pure: { ...pure },
        layers: layers.map((l) => ({ soundId: l.soundId, volume: l.volume, enabled: l.enabled })),
        theme: activeBand,
        durationMinutes,
        fadeInSeconds: settings.fadeInSeconds,
        fadeOutSeconds: settings.fadeOutSeconds,
        isBuiltIn: false,
        createdAt: new Date().toISOString(),
      };
      setCustomPresets((prev) => {
        const next = [created, ...prev];
        saveCustomPresets(next);
        return next;
      });
      setActivePresetId(created.id);
      return created;
    },
    [method, targetHz, activeBand, binaural, isochronic, pure, layers, durationMinutes, settings.fadeInSeconds, settings.fadeOutSeconds]
  );

  const renameCustomPreset = useCallback((id: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setCustomPresets((prev) => {
      const next = prev.map((p) => (p.id === id ? { ...p, name: trimmed } : p));
      saveCustomPresets(next);
      return next;
    });
  }, []);

  const deleteCustomPreset = useCallback((id: string) => {
    setCustomPresets((prev) => {
      const next = prev.filter((p) => p.id !== id);
      saveCustomPresets(next);
      return next;
    });
  }, []);

  const clearSessions = useCallback(() => {
    setSessions([]);
    saveSessions([]);
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      if (patch.defaultVisualizer) {
        setVisualizerMode(patch.defaultVisualizer);
      }
      return next;
    });
  }, []);

  const resetAllLocalData = useCallback(() => {
    clearAllLocalData();
    setCustomPresets([]);
    setSessions([]);
    setSettings(DEFAULT_SETTINGS);
    setVisualizerMode(DEFAULT_SETTINGS.defaultVisualizer);
    setMasterVolumeState(DEFAULT_SETTINGS.defaultMasterVolume);
    setActivePresetId(initialPreset.id);
    setSessionName(initialPreset.name);
    setMethod(initialPreset.method);
    setBinaural(initialPreset.binaural);
    setIsochronic(initialPreset.isochronic);
    setPure(initialPreset.pure);
    setDurationMinutesState(initialPreset.durationMinutes);
    setRemainingSeconds(initialPreset.durationMinutes * 60);
    setLayers(
      initialPreset.layers.map((l, idx) => ({
        id: `layer-${l.soundId}-${idx}`,
        soundId: l.soundId,
        enabled: l.enabled,
        volume: l.volume,
      }))
    );
    // initialPreset is a stable module-level preset object.
  }, []);

  const togglePreviewSound = useCallback(async (soundId: SoundId) => {
    try {
      const active = await mindAuraEngine.toggleSoundPreview(soundId, 0.35);
      setPreviewingSoundId(active);
    } catch (error) {
      console.error('MindAura sound preview failed', error);
      setPreviewingSoundId(null);
    }
  }, []);

  useEffect(() => {
    return () => {
      mindAuraEngine.disposeAll();
    };
  }, []);

  return (
    <StudioContext.Provider
      value={{
        section,
        isImmersive,
        setSection,
        goBack,
        canGoBack: navStack.length > 0,
        setActiveSection,
        enterImmersive,
        exitImmersive,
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
        stopRemainingSeconds,
        adjustStopTimer,
        seekToElapsedSeconds,
        isSleepFading,
        sleepFadeSecondsLeft,
        targetHz,
        activeBand,
        activeTheme,
        visualizerMode,
        setVisualizerMode,
        presets,
        activePresetId,
        loadPreset,
        saveCustomPreset,
        renameCustomPreset,
        deleteCustomPreset,
        sessions,
        clearSessions,
        settings,
        resolvedSurfaceTheme,
        systemPrefersDark,
        updateSettings,
        resetAllLocalData,
        previewingSoundId,
        togglePreviewSound,
      }}
    >
      {children}
    </StudioContext.Provider>
  );
};

export function useStudio() {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside StudioProvider');
  return ctx;
}

import React, { Suspense, lazy, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AudioWaveform,
  BookOpen,
  ChevronRight,
  Clock,
  Headphones,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { BRAINWAVE_BANDS, THEME_META } from '../data/brainwaves';
import { SOUND_LIBRARY } from '../data/soundLibrary';
import { formatDuration, getPresetTargetHz } from '../utils/audioMath';
import { triggerHaptic } from '../utils/haptics';
import { IOSLargeTitleHeader } from './ios/IOSLargeTitleHeader';
import {
  IOSButton,
  IOSPlayPauseIcon,
  IOS_SPRING_RELEASE,
  IOS_TAP_GESTURE,
} from './ios/IOSSpringControls';
const RhythmMini3D = lazy(() =>
  import('./three/RhythmMini3D').then((m) => ({ default: m.RhythmMini3D }))
);

export const HomeView: React.FC = () => {
  const [show3d, setShow3d] = useState(false);
  useEffect(() => {
    const idle = window.requestIdleCallback?.(() => setShow3d(true), { timeout: 2500 });
    const timer = idle === undefined ? window.setTimeout(() => setShow3d(true), 1200) : undefined;
    return () => {
      if (idle !== undefined) window.cancelIdleCallback?.(idle);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);
  const {
    setSection,
    enterImmersive,
    presets,
    loadPreset,
    sessions,
    status,
    playSession,
    pauseSession,
    sessionName,
    targetHz,
    activeBand,
    activeTheme,
    settings,
    togglePreviewSound,
    previewingSoundId,
    remainingSeconds,
    stopRemainingSeconds,
    adjustStopTimer,
    durationMinutes,
    activePresetId,
    setDurationMinutes,
    layers,
    toggleLayer,
    seekToElapsedSeconds,
    masterVolume,
    setMasterVolume,
  } = useStudio();

  const isPlaying = status === 'playing';
  const themeMeta = THEME_META[activeTheme];
  const popularPresets = presets.slice(0, 4);
  const hz = (pr: typeof presets[number]) => Math.abs(pr.binaural.rightFrequency - pr.binaural.leftFrequency);
  const [queueOrder, setQueueOrder] = React.useState<string[]>(() => { try { const v = JSON.parse(localStorage.getItem('ma_queue') || 'null'); if (Array.isArray(v) && v.length) return v; } catch {} return [...presets].sort((a,b)=>hz(b)-hz(a)).map(pr=>pr.id); });
  React.useEffect(() => { try { localStorage.setItem('ma_queue', JSON.stringify(queueOrder)); } catch {} }, [queueOrder]);
  const [queueOpen, setQueueOpen] = React.useState(true);
  const [queueMins, setQueueMins] = React.useState<Record<string, number>>(() => { try { return JSON.parse(localStorage.getItem('ma_queue_mins') || '{}'); } catch { return {}; } });
  React.useEffect(() => { try { localStorage.setItem('ma_queue_mins', JSON.stringify(queueMins)); } catch {} }, [queueMins]);
  const queue = queueOrder.map(id=>presets.find(pr=>pr.id===id)).filter(Boolean) as typeof presets;
  const featuredSounds = SOUND_LIBRARY.slice(0, 4);
  const recentSessions = sessions.slice(0, 3);

  const handleBandTap = async (bandId: (typeof BRAINWAVE_BANDS)[number]['id'], defaultPresetId: string) => {
    triggerHaptic(10);
    const targetPreset = presets.find((p) => p.id === defaultPresetId) || presets.find((p) => p.band === bandId);
    if (targetPreset) {
      await loadPreset(targetPreset, false);
    }
  };

  return (
    <div className="space-y-7 pb-40">
      {/* UI v1.1 polish: reveal + glass selected states */}
      {/* iOS 26 Large Title Header with Scroll Scaling */}
      <IOSLargeTitleHeader
        title="MindAura"
        eyebrow="Your Mind · Your Rhythm"
        rightAccessory={
          <div className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] bg-[var(--ios-bg-secondary)] px-3.5 py-2 specular-sheen theme-morph">
            <span
              className="h-2.5 w-2.5 rounded-full theme-morph"
              style={{ backgroundColor: themeMeta.primary }}
            />
            <span className="ios-caption text-white/90 font-mono-ios">
              {themeMeta.label} · {targetHz.toFixed(1)} Hz
            </span>
          </div>
        }
      />

      {/* Primary Hero Session Card (Endel Monochrome + Active Frequency Accent) */}
      <section className="ios-card ma-hero space-y-5 ma-reveal">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5 min-w-0">
            <div
              className="ios-caption uppercase tracking-wider theme-morph"
              style={{ color: 'var(--env-accent-primary)' }}
            >
              Active Brainwave Studio · {activeBand.toUpperCase()}
            </div>
            <h2 className="ios-title1 font-display-serif text-white truncate">{sessionName}</h2>
            <p className="ios-subhead text-white/70 max-w-xl">
              Calm sound for focus and rest. Headphones recommended.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <IOSButton variant="secondary" size="lg" onClick={() => setSection('studio')}>
              <SlidersHorizontal className="h-[17px] w-[17px]" strokeWidth={1.9} />
              <span>Customize sound</span>
            </IOSButton>

            <IOSButton variant="tinted" size="lg" onClick={enterImmersive}>
              <Sparkles className="h-[17px] w-[17px]" strokeWidth={1.9} />
              <span>Full screen</span>
            </IOSButton>
          </div>
        </div>


        <div>
          <div className="mt-3 flex items-center justify-center gap-8">
            <button type="button" aria-label="Previous" className="flex h-[52px] w-[52px] items-center justify-center rounded-full text-white cursor-pointer" onClick={() => { const i = queue.findIndex((pr) => pr.id === activePresetId); const n = queue[(i - 1 + queue.length) % queue.length]; if (n) void loadPreset(n, isPlaying); }}><SkipBack className="h-7 w-7" fill="currentColor" strokeWidth={1.5} /></button>
            <button type="button" aria-label={isPlaying ? 'Pause' : 'Play'} className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-white text-black shadow-lg cursor-pointer" onClick={isPlaying ? pauseSession : playSession}>{isPlaying ? <Pause className="h-8 w-8" fill="currentColor" strokeWidth={1.5} /> : <Play className="ml-1 h-8 w-8" fill="currentColor" strokeWidth={1.5} />}</button>
            <button type="button" aria-label="Next" className="flex h-[52px] w-[52px] items-center justify-center rounded-full text-white cursor-pointer" onClick={() => { const i = queue.findIndex((pr) => pr.id === activePresetId); const n = queue[(i + 1) % queue.length]; if (n) void loadPreset(n, isPlaying); }}><SkipForward className="h-7 w-7" fill="currentColor" strokeWidth={1.5} /></button>
          </div>
          <p className="mt-5 text-center text-[12px] font-semibold uppercase tracking-wider text-white/50">Timer</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            {[10, 25, 45, 60].map((m) => (
              <button key={m} type="button" onClick={() => setDurationMinutes(m)} className={`rounded-full px-4 py-2 text-[13px] font-semibold cursor-pointer ${durationMinutes === m ? 'bg-white text-black' : 'bg-white/10 text-white'}`}>{m} min</button>
            ))}
            {layers.slice(0, 3).map((l) => (
              <button key={l.id} type="button" onClick={() => toggleLayer(l.id)} className={`rounded-full px-4 py-2 text-[13px] font-semibold cursor-pointer ${l.enabled ? 'bg-white text-black' : 'bg-white/10 text-white'}`}>{l.soundId.replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase())} {l.enabled ? '✓' : '+'}</button>
            ))}
          </div>
          <label className="mt-3 mx-auto flex max-w-[280px] items-center gap-3 px-1 text-[13px] text-white/70">
            <Volume2 className="h-5 w-5 shrink-0" />
            <span className="w-14">Volume</span>
            <input type="range" aria-label="Volume" min={0} max={100} value={Math.round(masterVolume * 100)} onChange={(e) => setMasterVolume(Number(e.target.value) / 100)} className="h-11 w-[160px] cursor-pointer accent-white" />
            <span className="w-10 text-right font-mono-ios">{Math.round(masterVolume * 100)}%</span>
          </label>
          <input
            type="range"
            aria-label="Session progress"
            min={0}
            max={durationMinutes * 60}
            value={Math.max(0, durationMinutes * 60 - remainingSeconds)}
            onChange={(e) => seekToElapsedSeconds(Number(e.target.value))}
            className="h-11 w-full cursor-pointer accent-white"
          />
          <div className="mt-1.5 flex justify-between text-[13px] text-white/60">
            <span>{Math.floor((durationMinutes * 60 - remainingSeconds) / 60)}:{String((durationMinutes * 60 - remainingSeconds) % 60).padStart(2, '0')}</span>
            <span>{Math.floor(remainingSeconds / 60)}:{String(remainingSeconds % 60).padStart(2, '0')} left · {durationMinutes} min</span>
          </div>

          <div className="mt-4 text-left">
            <button type="button" className="rounded-full bg-white px-5 py-2.5 text-[15px] font-bold text-black cursor-pointer" onClick={() => setQueueOpen(o=>!o)}>Up Next {queueOpen ? "Hide ▾" : "Show ▸"}</button>
            <p className="mt-2 flex items-center gap-2 text-[14px] text-red-400 font-bold">Stop timer · {Math.floor(stopRemainingSeconds/3600)}:{String(Math.floor(stopRemainingSeconds%3600/60)).padStart(2,'0')}:{String(stopRemainingSeconds%60).padStart(2,'0')} left
              <button type="button" aria-label="Stop timer 5 minutes less" className="rounded-full bg-white/10 px-2 py-0.5 text-white cursor-pointer" onClick={() => adjustStopTimer(-5)}>−5</button>
              <button type="button" aria-label="Stop timer 5 minutes more" className="rounded-full bg-white/10 px-2 py-0.5 text-white cursor-pointer" onClick={() => adjustStopTimer(5)}>+5</button>
            </p>
            <div className="mt-2 flex gap-2">
              <button type="button" className="rounded-full bg-white px-3 py-1.5 text-[12px] font-semibold text-black cursor-pointer" onClick={() => setQueueOrder([...presets].sort((a,b)=>hz(b)-hz(a)).map(pr=>pr.id))}>High → Low</button>
              <button type="button" className="rounded-full bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-white cursor-pointer" onClick={() => setQueueOrder([...presets].sort((a,b)=>hz(a)-hz(b)).map(pr=>pr.id))}>Low → High</button>
            </div>
            {queueOpen && queue.map((pr,i)=>(
              <div key={pr.id} className="mt-2 flex items-center gap-3 rounded-[14px] bg-white/5 px-3 py-2">
                <span className="w-5 font-bold text-white">{i+1}</span>
                <button type="button" className="flex-1 text-left cursor-pointer" onClick={() => void loadPreset(pr, true)}>
                  <span className="block text-[14px] font-semibold text-white">{pr.name}{pr.id===activePresetId && isPlaying ? ' · playing' : pr.id===activePresetId ? ' · paused' : ''}</span>
                  <span className="block text-[12px] text-white/60">{pr.method === 'pure' ? '432 Hz carrier tone' : `${hz(pr).toFixed(1)} Hz`} · {queueMins[pr.id] ?? 25} min</span>
                </button>
                <button type="button" aria-label="Less time" className="text-white cursor-pointer" onClick={() => { const v=Math.max(5,(queueMins[pr.id]??25)-5); setQueueMins(m=>({...m,[pr.id]:v})); if(pr.id===activePresetId) setDurationMinutes(v); }}>−</button>
                <button type="button" aria-label="More time" className="text-white cursor-pointer" onClick={() => { const v=(queueMins[pr.id]??25)+5; setQueueMins(m=>({...m,[pr.id]:v})); if(pr.id===activePresetId) setDurationMinutes(v); }}>+</button>
                <button type="button" aria-label="Move up" className="text-white cursor-pointer" onClick={() => setQueueOrder(o=>{const n=[...o]; if(i>0)[n[i-1],n[i]]=[n[i],n[i-1]]; return n;})}>↑</button>
                <button type="button" aria-label="Move down" className="text-white cursor-pointer" onClick={() => setQueueOrder(o=>{const n=[...o]; if(i<n.length-1)[n[i+1],n[i]]=[n[i],n[i+1]]; return n;})}>↓</button>
              </div>
            ))}
          </div>
        </div>
        <div className="ios-separator" />

        <div className="flex flex-wrap items-center justify-between gap-3 ios-caption text-white/65">
          <span className="inline-flex items-center gap-1.5">
            <Headphones className="h-4 w-4 text-white/60" />
            Stereo headphones recommended for binaural intervals
          </span>
          <span className="font-mono-ios text-white/80">
            Runs fully on your device
          </span>
        </div>
      </section>

      {/* Brainwave Rhythm Cards — Monochrome Unselected, Contrast-Graded Active Accent */}
      <section className="space-y-2.5 ma-reveal ma-reveal-1">
        <div className="flex items-center justify-between px-1">
          <h2 className="ios-headline text-white">Brainwave Rhythms</h2>
          <span className="ios-caption text-white/60">Click a rhythm to change the theme and load it.</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {BRAINWAVE_BANDS.map((band) => {
            const isSelected = activeBand === band.id;
            const meta = THEME_META[band.id];
            const cardTextColor = 'var(--ios-label)';

            return (
              <motion.button
                key={band.id}
                type="button"
                data-testid={`rhythm-card-${band.id}`}
                data-active={isSelected ? 'true' : 'false'}
                whileTap={IOS_TAP_GESTURE}
                transition={IOS_SPRING_RELEASE}
                onClick={() => handleBandTap(band.id, band.defaultPresetId)}
                className={`ios-card min-h-[44px] flex flex-col justify-between gap-3 text-left cursor-pointer theme-morph ${
                  isSelected ? 'selected-glass-tint specular-sheen' : 'hover:bg-[#191920]'
                }`}
                style={
                  isSelected
                    ? {
                        boxShadow: `inset 0 0 0 1.5px ${meta.primary}, inset 0 1px 0 rgba(255,255,255,0.14)`,
                        color: cardTextColor,
                      }
                    : undefined
                }
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <div
                      className="ios-headline"
                      style={{ color: cardTextColor }}
                    >
                      <span className="inline-flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 shrink-0 rounded-full theme-morph"
                          style={{ backgroundColor: meta.primary, opacity: isSelected ? 1 : 0.35 }}
                        />
                        {band.name}
                      </span>
                    </div>
                    <div
                      className="font-mono-ios text-[13px] font-semibold mt-0.5 whitespace-nowrap"
                      style={{ color: isSelected ? cardTextColor : 'var(--ios-label-secondary)' }}
                    >
                      {band.rangeLabel}
                    </div>
                  </div>
                  <Suspense fallback={<div aria-hidden="true" style={{ width: 64, height: 48 }} />}>
                    {show3d ? <RhythmMini3D band={band.id} reducedMotion={settings.reducedMotion} /> : null}
                  </Suspense>
                </div>

                <p
                  className="ios-caption line-clamp-3 leading-[17px]"
                  style={{ color: 'var(--ios-label-secondary)' }}
                >
                  {band.summary}
                </p>

                <div
                  className="flex items-center justify-between pt-2 border-t ios-caption"
                  style={{
                    borderColor: 'var(--ios-separator)',
                    color: 'var(--ios-label-secondary)',
                  }}
                >
                  <span className="truncate font-medium">{band.themeLabel}</span>
                  <ChevronRight className="h-4 w-4 shrink-0" />
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Two-Column iOS Grouped Lists: Popular Presets + Sound Library Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 ma-reveal ma-reveal-2">
        {/* Popular Presets */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="ios-headline text-white">Popular Presets</h2>
            <motion.button
              type="button"
              whileTap={IOS_TAP_GESTURE}
              transition={IOS_SPRING_RELEASE}
              onClick={() => {
                triggerHaptic(10);
                setSection('presets');
              }}
              className="min-h-[44px] min-w-[44px] px-2.5 text-[15px] font-medium text-white/80 hover:text-white cursor-pointer flex items-center justify-end"
            >
              See all
            </motion.button>
          </div>

          <div className="ios-card-grouped">
            {popularPresets.map((preset, idx) => {
              const hz = getPresetTargetHz(preset);
              const isPresetActive = activeBand === preset.band;
              return (
                <React.Fragment key={preset.id}>
                  {idx > 0 && <div className="ios-separator ml-4" />}
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0 theme-morph"
                          style={{
                            backgroundColor: isPresetActive
                              ? themeMeta.primary
                              : 'var(--ios-label-tertiary)',
                          }}
                        />
                        <span className="ios-headline text-white truncate">{preset.name}</span>
                      </div>
                      <div className="ios-caption text-white/60 mt-0.5 truncate">
                        {preset.method.toUpperCase()} · {hz.toFixed(1)} Hz · {preset.durationMinutes} min
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <IOSButton
                        variant="tinted"
                        size="sm"
                        onClick={async () => {
                          await loadPreset(preset, true);
                          setSection('studio');
                        }}
                      >
                        <AudioWaveform className="h-4 w-4" />
                        <span>Open</span>
                      </IOSButton>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        </section>

        {/* Sound Library Preview */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="ios-headline text-white">Sound Library</h2>
            <motion.button
              type="button"
              whileTap={IOS_TAP_GESTURE}
              transition={IOS_SPRING_RELEASE}
              onClick={() => {
                triggerHaptic(10);
                setSection('library');
              }}
              className="min-h-[44px] min-w-[44px] px-2.5 text-[15px] font-medium text-white/80 hover:text-white cursor-pointer flex items-center justify-end"
            >
              Browse all 13
            </motion.button>
          </div>

          <div className="ios-card-grouped">
            {featuredSounds.map((sound, idx) => {
              const isPreviewing = previewingSoundId === sound.id;
              return (
                <React.Fragment key={sound.id}>
                  {idx > 0 && <div className="ios-separator ml-4" />}
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--ios-bg-tertiary)] text-white/85">
                        <Music className="h-[17px] w-[17px]" />
                      </div>
                      <div className="min-w-0">
                        <div className="ios-headline text-white truncate">{sound.name}</div>
                        <div className="ios-caption text-white/60 truncate">{sound.category}</div>
                      </div>
                    </div>

                    <IOSButton
                      variant={isPreviewing ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => togglePreviewSound(sound.id)}
                    >
                      <IOSPlayPauseIcon isPlaying={isPreviewing} size={14} />
                      <span>{isPreviewing ? 'Stop' : 'Preview'}</span>
                    </IOSButton>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        </section>
      </div>

      {/* Session History & Science Highlights */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="ios-headline text-white">Recent Sessions</h2>
            <motion.button
              type="button"
              whileTap={IOS_TAP_GESTURE}
              transition={IOS_SPRING_RELEASE}
              onClick={() => {
                triggerHaptic(10);
                setSection('sessions');
              }}
              className="min-h-[44px] min-w-[44px] px-2.5 text-[15px] font-medium text-white/80 hover:text-white cursor-pointer flex items-center justify-end"
            >
              History
            </motion.button>
          </div>

          <div className="ios-card-grouped">
            {recentSessions.length === 0 ? (
              <div
                data-testid="empty-home-sessions"
                className="px-4 py-6 flex flex-col items-center text-center gap-3"
              >
                <div className="premium-icon-tile flex h-11 w-11 items-center justify-center">
                  <Clock className="h-5 w-5" />
                </div>
                <div className="space-y-1 max-w-xs">
                  <div className="ios-headline text-white">No completed sessions yet</div>
                  <p className="ios-caption text-white/60 leading-[17px]">
                    Begin any session in Studio to capture your listening duration and target rhythm locally.
                  </p>
                </div>
                <IOSButton variant="secondary" size="sm" onClick={() => setSection('studio')}>
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Open Studio</span>
                </IOSButton>
              </div>
            ) : (
              recentSessions.map((sess, idx) => (
                <React.Fragment key={sess.id}>
                  {idx > 0 && <div className="ios-separator ml-4" />}
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                    <div className="min-w-0">
                      <div className="ios-headline text-white truncate">{sess.name}</div>
                      <div className="ios-caption text-white/60">
                        {sess.band.toUpperCase()} · {sess.targetHz.toFixed(1)} Hz · {sess.completedMinutes} min
                      </div>
                    </div>
                    <span className="font-mono-ios ios-caption text-white/60">
                      {formatDuration(sess.durationMinutes * 60)}
                    </span>
                  </div>
                </React.Fragment>
              ))
            )}
          </div>
        </section>

        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="ios-headline text-white">Science & Safety</h2>
            <motion.button
              type="button"
              whileTap={IOS_TAP_GESTURE}
              transition={IOS_SPRING_RELEASE}
              onClick={() => {
                triggerHaptic(10);
                setSection('science');
              }}
              className="min-h-[44px] min-w-[44px] px-2.5 text-[15px] font-medium text-white/80 hover:text-white cursor-pointer flex items-center justify-end"
            >
              Read more
            </motion.button>
          </div>

          <motion.button
            type="button"
            whileTap={IOS_TAP_GESTURE}
            transition={IOS_SPRING_RELEASE}
            onClick={() => {
              triggerHaptic(10);
              setSection('science');
            }}
            className="ios-card specular-sheen flex min-h-[44px] w-full items-center justify-between gap-4 text-left hover:bg-[#191920] cursor-pointer"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--ios-bg-tertiary)] text-[var(--env-accent-primary)] theme-morph">
                <BookOpen className="h-[19px] w-[19px]" />
              </div>
              <div className="space-y-1">
                <div className="ios-headline text-white">Evidence-Based Auditory Research</div>
                <p className="ios-caption text-white/65 leading-[17px]">
                  Explore how stereo binaural intervals, 40 Hz steady-state responses, and safe headphone limits work — without overstated clinical claims.
                </p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 text-white/45 shrink-0" />
          </motion.button>
        </section>
      </div>
    </div>
  );
};

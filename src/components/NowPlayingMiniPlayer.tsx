import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, RotateCcw, Volume2 } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { BRAINWAVE_BANDS, THEME_META } from '../data/brainwaves';
import { SAFE_DEFAULT_VOLUME, formatDuration } from '../utils/audioMath';
import { triggerHaptic } from '../utils/haptics';
import {
  IOSPlayPauseIcon,
  IOSSlider,
  IOS_SPRING_RELEASE,
  IOS_TAP_GESTURE,
} from './ios/IOSSpringControls';

export const NowPlayingMiniPlayer: React.FC = () => {
  const {
    section,
    isImmersive,
    setSection,
    status,
    playSession,
    pauseSession,
    sessionName,
    targetHz,
    activeBand,
    activeTheme,
    masterVolume,
    setMasterVolume,
    remainingSeconds,
    isSleepFading,
    sleepFadeSecondsLeft,
    presets,
    activePresetId,
    loadPreset,
  } = useStudio();

  const [volumeOpen, setVolumeOpen] = useState(false);

  if (isImmersive) return null;

  const isPlaying = status === 'playing';
  const themeMeta = THEME_META[activeTheme];
  const bandInfo = BRAINWAVE_BANDS.find((b) => b.id === activeBand) ?? BRAINWAVE_BANDS[2];
  const volumePct = Math.round(masterVolume * 100);
  const defaultVolumePct = Math.round(SAFE_DEFAULT_VOLUME * 100);
  const isAtDefaultVol = Math.abs(volumePct - defaultVolumePct) < 1;

  const handleOpenStudio = () => {
    triggerHaptic(10);
    setSection('studio');
  };

  const handleSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-mini-control="true"]')) return;
    handleOpenStudio();
  };

  return (
    <motion.div
      layout
      transition={{ layout: { type: 'spring', stiffness: 250, damping: 25 } }}
      data-testid="now-playing-mini-player"
      onClick={handleSurfaceClick}
      style={{
        bottom: 'calc(98px + env(safe-area-inset-bottom, 0px))',
      }}
      className={`fixed inset-x-3 z-[9997] lg:inset-x-auto lg:right-6 lg:!bottom-5 lg:w-[376px] rounded-[14px] ios-liquid-glass ma-mini-player overflow-hidden cursor-pointer ${
        section === 'studio' ? 'lg:hidden' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2 min-h-[58px]">
        {/* Primary Info Area -> Opens Studio */}
        <motion.button
          type="button"
          data-testid="mini-player-open-studio"
          whileTap={IOS_TAP_GESTURE}
          transition={IOS_SPRING_RELEASE}
          onClick={handleOpenStudio}
          aria-label={`${bandInfo.name} ${targetHz.toFixed(1)} Hz, open Studio`}
          className="flex flex-1 min-w-0 items-center gap-2.5 text-left min-h-[44px] rounded-[9px] px-1 -mx-1 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full theme-morph"
            style={{ backgroundColor: themeMeta.primary }}
            aria-hidden="true"
          />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <span
                data-testid="mini-player-frequency"
                className="font-mono-ios text-[14px] font-semibold text-white truncate"
              >
                {bandInfo.name} {targetHz.toFixed(1)} Hz
              </span>
              {section === 'studio' && (
                <span className="ios-caption text-white/45 hidden sm:inline">· Studio</span>
              )}
            </div>
            <div className="ios-caption text-white/60 truncate">
              {isSleepFading ? (
                <span style={{ color: 'var(--env-accent-primary)' }}>
                  Sleep Fade · {sleepFadeSecondsLeft}s
                </span>
              ) : (
                <span>
                  {sessionName} · {formatDuration(remainingSeconds)}
                </span>
              )}
            </div>
          </div>
        </motion.button>

        {/* Controls (Never propagate click to open Studio) */}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: click shield only; inner controls are real buttons */}
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: click shield only */}
        <div
          data-mini-control="true"
          onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-1.5 shrink-0"
        >
          {/* Compact Accordion Volume Toggle */}
          <motion.button
            type="button"
            data-testid="mini-player-volume-toggle"
            aria-expanded={volumeOpen}
            aria-label={`${volumePct}% volume, toggle compact volume control`}
            whileTap={IOS_TAP_GESTURE}
            transition={IOS_SPRING_RELEASE}
            onClick={() => {
              triggerHaptic(10);
              setVolumeOpen((prev) => !prev);
            }}
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[10px] px-2.5 py-1.5 cursor-pointer ${
              volumeOpen
                ? 'bg-[#28282F] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16),inset_0_0_0_1px_rgba(255,255,255,0.10)]'
                : 'bg-white/[0.08] text-white/85 hover:bg-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.10)]'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5 text-white/80 shrink-0" />
            <span className="font-mono-ios text-[12px] font-semibold tabular-nums">
              {volumePct}%
            </span>
            <motion.span
              animate={{ rotate: volumeOpen ? 180 : 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 22 }}
              className="text-white/60"
              aria-hidden="true"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </motion.span>
          </motion.button>

          <button type="button" aria-label="Previous" className="text-white text-lg cursor-pointer px-1" onClick={(e)=>{e.stopPropagation(); const ids=(()=>{try{return JSON.parse(localStorage.getItem('ma_queue')||'null')||presets.map((pr:any)=>pr.id)}catch{return presets.map((pr:any)=>pr.id)}})(); const i=ids.indexOf(activePresetId); const n=presets.find((pr:any)=>pr.id===ids[(i-1+ids.length)%ids.length]); if(n) void loadPreset(n,isPlaying);}}>⏮</button>
          {/* Play / Pause Toggle (Uses CSS contrast-color on accent background) */}
          <motion.button
            type="button"
            data-testid="mini-player-play-pause"
            aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
            whileTap={IOS_TAP_GESTURE}
            transition={IOS_SPRING_RELEASE}
            onClick={() => {
              triggerHaptic(10);
              if (isPlaying) {
                void pauseSession();
              } else {
                void playSession();
              }
            }}
            className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-[10px] contrast-on-accent specular-sheen cursor-pointer theme-morph"
          >
            <IOSPlayPauseIcon isPlaying={isPlaying} size={17} />
          </motion.button>
          <button type="button" aria-label="Next" className="text-white text-lg cursor-pointer px-1" onClick={(e)=>{e.stopPropagation(); const ids=(()=>{try{return JSON.parse(localStorage.getItem('ma_queue')||'null')||presets.map((pr:any)=>pr.id)}catch{return presets.map((pr:any)=>pr.id)}})(); const i=ids.indexOf(activePresetId); const n=presets.find((pr:any)=>pr.id===ids[(i+1)%ids.length]); if(n) void loadPreset(n,isPlaying);}}>⏭</button>
        </div>
      </div>

      {/* Accordion-Style Compact Volume Drawer */}
      <AnimatePresence initial={false}>
        {volumeOpen && (
          <motion.div
            key="mini-volume-drawer"
            data-mini-control="true"
            onClick={(e) => e.stopPropagation()}
            initial={{ height: 0, opacity: 0 }}
            animate={{
              height: 'auto',
              opacity: 1,
              transition: {
                height: { type: 'spring', stiffness: 250, damping: 25 },
                opacity: { duration: 0.18 },
              },
            }}
            exit={{
              height: 0,
              opacity: 0,
              transition: {
                height: { duration: 0.2 },
                opacity: { duration: 0.14 },
              },
            }}
            style={{ overflow: 'hidden' }}
            className="border-t border-white/10 bg-[#101014]/90"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, delay: 0.1 }}
              className="px-3.5 py-2.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="ios-caption text-white/60">
                  Master Volume ·{' '}
                  <span className="font-mono-ios text-white font-semibold">{volumePct}%</span>
                </span>
                <motion.button
                  type="button"
                  data-testid="mini-player-volume-reset"
                  aria-label={`Reset Master Volume to ${defaultVolumePct}%`}
                  whileTap={IOS_TAP_GESTURE}
                  transition={IOS_SPRING_RELEASE}
                  onClick={() => {
                    triggerHaptic(10);
                    setMasterVolume(SAFE_DEFAULT_VOLUME);
                  }}
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-[9px] px-2.5 py-1 ios-caption font-semibold cursor-pointer theme-morph ${
                    isAtDefaultVol
                      ? 'bg-white/[0.06] text-white/55 hover:bg-white/[0.1] hover:text-white'
                      : 'contrast-on-accent'
                  }`}
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </motion.button>
              </div>
              <IOSSlider
                ariaLabel="Mini-Player Master Volume"
                value={volumePct}
                min={0}
                max={100}
                step={1}
                onChange={(pct) => setMasterVolume(pct / 100)}
                accentColor={'var(--env-accent-primary)'}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

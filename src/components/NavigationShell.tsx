import React, { useState } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import {
  Activity,
  AudioWaveform,
  BookOpen,
  Clock,
  Home,
  MoreHorizontal,
  Music,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Square,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { THEME_META } from '../data/brainwaves';
import type { AppSection } from '../types/audio';
import { formatDuration } from '../utils/audioMath';
import { triggerHaptic } from '../utils/haptics';
import {
  IOSBottomSheet,
  IOSButton,
  IOSPlayPauseIcon,
  IOS_SPRING_RELEASE,
  IOS_TAP_GESTURE,
} from './ios/IOSSpringControls';
import { NowPlayingMiniPlayer } from './NowPlayingMiniPlayer';
import { PWAInstallButton } from './PWAInstallButton';

interface NavItem {
  id: AppSection;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const ALL_NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'studio', label: 'Studio', icon: SlidersHorizontal },
  { id: 'immersive', label: 'Immersive', icon: Sparkles },
  { id: 'library', label: 'Sounds', icon: Music },
  { id: 'presets', label: 'Presets', icon: AudioWaveform },
  { id: 'sessions', label: 'Sessions', icon: Clock },
  { id: 'science', label: 'Science', icon: BookOpen },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const MOBILE_PRIMARY_TABS: NavItem[] = ALL_NAV_ITEMS.slice(0, 4);
const MOBILE_MORE_TABS: NavItem[] = ALL_NAV_ITEMS.slice(4);

const SECTION_TITLES: Record<AppSection, string> = {
  home: 'MindAura',
  studio: 'Studio',
  immersive: 'Immersive',
  library: 'Sound Library',
  presets: 'Presets',
  sessions: 'Sessions',
  science: 'Science Center',
  settings: 'Settings',
};

export const NavigationShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    section,
    isImmersive,
    setSection,
    enterImmersive,
    status,
    playSession,
    pauseSession,
    stopSession,
    sessionName,
    targetHz,
    activeBand,
    activeTheme,
    remainingSeconds,
    settings,
    resolvedSurfaceTheme,
  } = useStudio();

  const [moreOpen, setMoreOpen] = useState(false);
  const { scrollY } = useScroll();
  const headerGlassOpacity = useTransform(scrollY, [8, 52], [0, 1]);
  const stickyTitleOpacity = useTransform(scrollY, [24, 60], [0, 1]);
  const stickyTitleY = useTransform(scrollY, [24, 60], [6, 0]);

  const isPlaying = status === 'playing';
  const themeMeta = THEME_META[activeTheme];
  const inMoreSection = MOBILE_MORE_TABS.some((item) => item.id === section);

  if (isImmersive) {
    return (
      <div
        data-testid="immersive-shell"
        data-immersive="true"
        className="immersive-dark relative min-h-screen w-full overflow-hidden bg-[#050507] text-white"
      >
        {children}
      </div>
    );
  }

  return (
    <div
      data-testid="app-shell"
      data-immersive="false"
      data-theme={activeTheme}
      data-surface-theme={resolvedSurfaceTheme}
      className="ios-frequency-aura min-h-screen w-full text-white flex flex-col lg:flex-row"
    >
      {/* Subtle 3% Analog Noise Texture */}
      <div aria-hidden="true" data-testid="analog-noise-layer" className="analog-noise-layer" />

      {/* Desktop Monochrome Glass Sidebar */}
      <aside className="relative z-10 hidden lg:flex lg:w-[272px] lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-screen bg-[var(--ios-bg-system)]/90 shadow-[inset_-1px_0_0_rgba(255,255,255,0.06)] backdrop-blur-2xl px-4 py-5 justify-between theme-morph">
        <div className="space-y-5">
          {/* App Brand Header */}
          <motion.button
            type="button"
            whileTap={IOS_TAP_GESTURE}
            transition={IOS_SPRING_RELEASE}
            onClick={() => {
              triggerHaptic(10);
              setSection('home');
            }}
            className="flex w-full min-h-[44px] items-center gap-3 rounded-[12px] p-2 text-left hover:bg-white/5 cursor-pointer"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[var(--ios-bg-tertiary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),inset_0_0_0_1px_rgba(255,255,255,0.05)]">
              <Activity className="h-5 w-5 theme-morph" style={{ color: 'var(--env-accent-primary)' }} strokeWidth={2.1} />
            </div>
            <div className="min-w-0">
              <div className="ios-headline text-white leading-tight">MindAura</div>
              <div className="ios-caption text-white/55 truncate">Your Mind · Your Rhythm</div>
            </div>
          </motion.button>

          {/* Primary Navigation */}
          <nav aria-label="Primary navigation" className="space-y-1">
            {ALL_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  whileTap={IOS_TAP_GESTURE}
                  transition={IOS_SPRING_RELEASE}
                  onClick={() => {
                    triggerHaptic(10);
                    if (item.id === 'immersive') {
                      enterImmersive();
                    } else {
                      setSection(item.id);
                    }
                  }}
                  className={`flex w-full min-h-[44px] items-center gap-3 rounded-[11px] px-3 py-2 text-[15px] font-medium cursor-pointer theme-morph ${
                    active
                      ? 'bg-white/[0.10] text-white specular-sheen'
                      : 'text-white/65 hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <Icon
                    className="h-[18px] w-[18px] shrink-0"
                    strokeWidth={active ? 2.2 : 1.8}
                  />
                  <span className="truncate">{item.label}</span>
                  {item.id === 'studio' && isPlaying && (
                    <span
                      className="ml-auto h-2 w-2 rounded-full"
                      style={{ backgroundColor: themeMeta.primary }}
                    />
                  )}
                </motion.button>
              );
            })}
          </nav>
        </div>

        {/* Desktop Compact Monochrome Transport Card */}
        <div className="space-y-3">
          <div className="ios-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="ios-caption uppercase tracking-wider text-white/55">
                  {activeBand} · {targetHz.toFixed(1)} Hz
                </div>
                <div className="ios-subhead font-semibold text-white truncate">{sessionName}</div>
              </div>
              <span className="font-mono-ios text-[13px] text-white/75 tabular-nums">
                {formatDuration(remainingSeconds)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <IOSButton
                variant={isPlaying ? 'tinted' : 'primary'}
                size="sm"
                fullWidth
                onClick={isPlaying ? pauseSession : playSession}
                aria-label={isPlaying ? 'Pause session' : 'Play session'}
              >
                <IOSPlayPauseIcon isPlaying={isPlaying} size={16} />
                <span>{isPlaying ? 'Pause' : status === 'paused' ? 'Resume' : 'Play'}</span>
              </IOSButton>

              {status !== 'stopped' && (
                <IOSButton
                  variant="secondary"
                  size="sm"
                  onClick={stopSession}
                  aria-label="Stop session"
                  className="px-3"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </IOSButton>
              )}
            </div>
          </div>

          <PWAInstallButton compact />
        </div>
      </aside>

      {/* Mobile iOS 26 Sticky Liquid Glass Top Bar (62px Top Safe Area for Status Bar) */}
      <header
        data-testid="mobile-top-header"
        style={{ paddingTop: 'max(62px, env(safe-area-inset-top, 62px))' }}
        className="fixed top-0 inset-x-0 z-30 lg:hidden pointer-events-none"
      >
        <motion.div
          style={{ opacity: headerGlassOpacity }}
          aria-hidden="true"
          className="ios-nav-header-blur absolute inset-0"
        />
        <div className="relative z-10 flex min-h-[48px] items-center justify-between px-4 pb-1.5 pointer-events-auto">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--ios-bg-tertiary)]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),inset_0_0_0_1px_rgba(255,255,255,0.05)]">
              <Activity className="h-4 w-4 theme-morph" style={{ color: 'var(--env-accent-primary)' }} strokeWidth={2.2} />
            </div>
            <motion.span
              style={{ opacity: stickyTitleOpacity, y: stickyTitleY }}
              className="ios-headline text-white truncate"
            >
              {SECTION_TITLES[section]}
            </motion.span>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono-ios rounded-[9px] bg-[var(--ios-bg-tertiary)]/90 px-2.5 py-1.5 text-[12px] font-bold text-white/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),inset_0_0_0_1px_rgba(255,255,255,0.05)] tabular-nums">
              {targetHz.toFixed(1)} Hz
            </span>
            <motion.button
              type="button"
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
              aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
              className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-full contrast-on-accent specular-sheen cursor-pointer theme-morph"
            >
              <IOSPlayPauseIcon isPlaying={isPlaying} size={17} />
            </motion.button>
          </div>
        </div>
      </header>

      {/* Main Content Area (62px safe area + top bar clearance on mobile, touch-action: pan-y) */}
      <main
        className="relative z-10 flex-1 min-w-0 pt-[114px] lg:pt-0 pb-ios-tabbar lg:pb-28 touch-pan-y"
        style={{ touchAction: 'pan-y' }}
      >
        <div className="mx-auto w-full max-w-[1160px] px-4 py-3 sm:px-6 lg:px-8 lg:py-7">
          {children}
        </div>
      </main>

      {/* Global Floating Liquid Glass Now Playing Mini-Player */}
      <NowPlayingMiniPlayer />

      {/* Mobile iOS 26 Fixed Liquid Glass Bottom Tab Bar (padding-bottom: 20px, Home Indicator hidden) */}
      <nav
        aria-label="Mobile navigation"
        data-testid="mobile-bottom-nav"
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          width: '100%',
          zIndex: 9999,
          paddingBottom: 'max(20px, env(safe-area-inset-bottom, 20px))',
        }}
        className="ios-tab-bar ios-bottom-nav-fixed lg:hidden"
      >
        <div className="grid grid-cols-5 h-[50px] items-center pt-1">
          {MOBILE_PRIMARY_TABS.map((item) => {
            const Icon = item.icon;
            const active = item.id === 'immersive' ? isImmersive : !isImmersive && section === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={IOS_TAP_GESTURE}
                transition={IOS_SPRING_RELEASE}
                onClick={() => {
                  triggerHaptic(10);
                  setMoreOpen(false);
                  if (item.id === 'immersive') {
                    enterImmersive();
                  } else {
                    setSection(item.id);
                  }
                }}
                className="flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 cursor-pointer theme-morph"
                style={{ color: active ? 'var(--env-accent-primary)' : 'var(--ios-label-tertiary)' }}
              >
                <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.2 : 1.75} />
                <span className="text-[10px] font-medium leading-none">{item.label}</span>
              </motion.button>
            );
          })}

          <motion.button
            type="button"
            whileTap={IOS_TAP_GESTURE}
            transition={IOS_SPRING_RELEASE}
            onClick={() => {
              triggerHaptic(10);
              setMoreOpen(true);
            }}
            className="flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 cursor-pointer theme-morph"
            style={{ color: inMoreSection || moreOpen ? 'var(--env-accent-primary)' : 'var(--ios-label-tertiary)' }}
          >
            <MoreHorizontal className="h-[22px] w-[22px]" strokeWidth={inMoreSection ? 2.2 : 1.75} />
            <span className="text-[10px] font-medium leading-none">More</span>
          </motion.button>
        </div>
      </nav>

      {/* Mobile "More" Liquid Glass Bottom Sheet with Swipe Dismiss */}
      <IOSBottomSheet open={moreOpen} onClose={() => setMoreOpen(false)} title="More Sections">
        <div className="ios-card-grouped mt-3">
          {MOBILE_MORE_TABS.map((item, idx) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <React.Fragment key={item.id}>
                {idx > 0 && <div className="ios-separator ml-12" />}
                <motion.button
                  type="button"
                  whileTap={IOS_TAP_GESTURE}
                  transition={IOS_SPRING_RELEASE}
                  onClick={() => {
                    triggerHaptic(10);
                    setSection(item.id);
                    setMoreOpen(false);
                  }}
                  className="flex w-full min-h-[52px] items-center justify-between px-4 py-3 text-left hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-[19px] w-[19px]" strokeWidth={1.9} />
                    <span
                      className={`ios-body ${active ? 'font-semibold' : 'text-white'}`}
                      style={active ? { color: 'var(--env-accent-primary)' } : undefined}
                    >
                      {item.label}
                    </span>
                  </span>
                  {active && (
                    <span className="ios-caption font-semibold" style={{ color: 'var(--env-accent-primary)' }}>
                      Active
                    </span>
                  )}
                </motion.button>
              </React.Fragment>
            );
          })}
        </div>

        <div className="mt-4 flex justify-center">
          <PWAInstallButton />
        </div>
      </IOSBottomSheet>
    </div>
  );
};

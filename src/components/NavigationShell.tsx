import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'motion/react';
import {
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
import { playSoftTickSound, triggerHaptic } from '../utils/haptics';
import { PremiumIcon } from './PremiumIcon';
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
    resolvedSurfaceTheme,
  } = useStudio();

  const [moreOpen, setMoreOpen] = useState(false);
  const [spyLabel, setSpyLabel] = useState('');
  const mainRef = useRef<HTMLElement | null>(null);
  const scrollPositions = useRef<Partial<Record<AppSection, number>>>({});
  const prevSection = useRef<AppSection>(section);
  const reduceMotion = useReducedMotion();
  const { scrollY } = useScroll({ container: mainRef });
  const headerGlassOpacity = useTransform(scrollY, [8, 52], [0, 1]);
  const stickyTitleOpacity = useTransform(scrollY, [24, 60], [0, 1]);
  const stickyTitleY = useTransform(scrollY, [24, 60], [6, 0]);
  const [dockShrunk, setDockShrunk] = useState(false);
  const lastScrollY = useRef(0);
  const dockTimer = useRef<number | null>(null);
  useMotionValueEvent(scrollY, 'change', (y) => {
    const delta = y - lastScrollY.current;
    if (Math.abs(delta) > 6) {
      // Shrink while scrolling down, expand on scroll up or when stopped.
      setDockShrunk(delta > 0 && y > 80);
      lastScrollY.current = y;
    }
    if (dockTimer.current) window.clearTimeout(dockTimer.current);
    dockTimer.current = window.setTimeout(() => setDockShrunk(false), 900);
  });

  const isPlaying = status === 'playing';
  const logoSrc =
    resolvedSurfaceTheme === 'pearl-light' ? '/logo-light-v114.png' : '/logo-dark-v114.png';
  const themeMeta = THEME_META[activeTheme];
  const inMoreSection = MOBILE_MORE_TABS.some((item) => item.id === section);

  // Preserve each view's scroll position; restore when returning to it.
  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    if (prevSection.current !== section) {
      scrollPositions.current[prevSection.current] = main.scrollTop;
      prevSection.current = section;
    }
    const saved = scrollPositions.current[section] ?? 0;
    const raf = requestAnimationFrame(() => {
      if (mainRef.current) mainRef.current.scrollTop = saved;
    });
    return () => cancelAnimationFrame(raf);
  }, [section]);

  // Scroll-spy: IntersectionObserver (no scroll listeners) tracks the
  // sub-section currently in view inside the scrollable main area.
  // biome-ignore lint/correctness/useExhaustiveDependencies: section change must re-observe the new view's sections
  useEffect(() => {
    const main = mainRef.current;
    if (!main || isImmersive) return;
    setSpyLabel('');
    let observer: IntersectionObserver | null = null;
    const setup = () => {
      const sections = Array.from(main.querySelectorAll<HTMLElement>('section'));
      if (!sections.length) return false;
      if (!observer) {
        observer = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting && entry.target.isConnected) {
                const heading = entry.target.querySelector('h2');
                const label = heading?.textContent?.trim();
                if (label) setSpyLabel(label);
              }
            }
          },
          { root: main, rootMargin: '-25% 0px -60% 0px', threshold: 0 },
        );
      }
      sections.forEach((el) => {
        if (!el.dataset.spyObserved) { el.dataset.spyObserved = '1'; observer?.observe(el); }
      });
      return true;
    };
    // Lazy views mount after a tick; retry briefly until sections exist.
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      setup();
      if (tries > 20) window.clearInterval(timer);
    }, 150);
    return () => {
      window.clearInterval(timer);
      observer?.disconnect();
    };
  }, [section, isImmersive]);

  // Scroll-driven reveal: cards/sections fade-up as they enter the viewport.
  // biome-ignore lint/correctness/useExhaustiveDependencies: section change must re-observe the new view
  useEffect(() => {
    const main = mainRef.current;
    if (!main || isImmersive || reduceMotion) return;
    let observer: IntersectionObserver | null = null;
    const setup = () => {
      const els = Array.from(
        main.querySelectorAll<HTMLElement>('section, .ios-card, .ios-card-grouped'),
      ).filter((el) => !el.classList.contains('ma-scroll-reveal'));
      if (!els.length) return false;
      if (!observer) {
        observer = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                observer?.unobserve(entry.target);
              }
            }
          },
          { root: main, rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
        );
      }
      els.forEach((el) => { el.classList.add('ma-scroll-reveal'); observer?.observe(el); });
      return true;
    };
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      setup();
      if (tries > 20) window.clearInterval(timer);
    }, 150);
    return () => { window.clearInterval(timer); observer?.disconnect(); };
  }, [section, isImmersive, reduceMotion]);

  if (isImmersive) {
    return (
      <div
        data-testid="immersive-shell"
        data-immersive="true"
        className="immersive-dark relative h-[100dvh] w-full overflow-hidden bg-[#050507] text-white"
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
      className="ios-frequency-aura h-[100dvh] w-full overflow-hidden text-white flex flex-col lg:flex-row"
    >
      {/* Subtle 3% Analog Noise Texture */}
      <div aria-hidden="true" data-testid="analog-noise-layer" className="analog-noise-layer" />

      {/* Desktop Monochrome Glass Sidebar */}
      <aside className="ma-sidebar relative z-10 hidden lg:flex lg:w-[272px] lg:shrink-0 lg:flex-col lg:h-full lg:overflow-y-auto lg:overscroll-contain bg-[var(--ios-bg-system)]/90 shadow-[inset_-1px_0_0_rgba(255,255,255,0.06)] backdrop-blur-2xl px-4 py-5 justify-between theme-morph">
        <div className="space-y-5">
          {/* App Brand Header */}
          <motion.button
            type="button"
            whileTap={IOS_TAP_GESTURE}
            transition={IOS_SPRING_RELEASE}
            onClick={() => {
              triggerHaptic(10); playSoftTickSound();
              setSection('home');
            }}
            className="flex w-full min-h-[44px] items-center gap-3 rounded-[12px] p-2 text-left hover:bg-white/5 cursor-pointer"
          >
            <img
              src={logoSrc}
              alt=""
              width={40}
              height={40}
              className="h-10 w-10 shrink-0 rounded-[12px] object-cover shadow-[0_4px_14px_rgba(2,32,71,0.35)] ring-1 ring-white/25"
            />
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
                    triggerHaptic(10); playSoftTickSound();
                    if (item.id === 'immersive') {
                      enterImmersive();
                    } else {
                      setSection(item.id);
                    }
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex w-full min-h-[44px] items-center gap-3 rounded-[11px] px-3 py-2 text-[15px] font-medium cursor-pointer theme-morph ${
                    active ? 'text-white' : 'text-white/65 hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="ma-nav-pill"
                      aria-hidden="true"
                      transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 36 }}
                      className="ma-nav-active absolute inset-0 rounded-[11px]"
                    />
                  )}
                  <span className="relative z-10 shrink-0">
                    <PremiumIcon icon={Icon} active={active} />
                  </span>
                  <span className="relative z-10 truncate">{item.label}</span>
                  {item.id === 'studio' && isPlaying && (
                    <span
                      className="relative z-10 ml-auto h-2 w-2 rounded-full"
                      style={{ backgroundColor: themeMeta.primary }}
                    />
                  )}
                </motion.button>
              );
            })}
          </nav>

          {/* Scroll-spy: what is currently scrolling into view */}
          <div aria-live="polite" className="min-h-[20px] px-3">
            <AnimatePresence mode="wait">
              {spyLabel && (
                <motion.p
                  key={spyLabel}
                  initial={{ opacity: 0, y: reduceMotion ? 0 : 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: reduceMotion ? 0 : -6 }}
                  transition={{ duration: reduceMotion ? 0 : 0.22 }}
                  className="ios-caption truncate text-white/55"
                >
                  Now viewing · <span className="font-semibold text-white/85">{spyLabel}</span>
                </motion.p>
              )}
            </AnimatePresence>
          </div>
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
            <img
              src={logoSrc}
              alt=""
              width={32}
              height={32}
              className="h-8 w-8 shrink-0 rounded-[10px] object-cover shadow-[0_3px_10px_rgba(2,32,71,0.35)] ring-1 ring-white/25"
            />
            <motion.span
              style={{ opacity: stickyTitleOpacity, y: stickyTitleY }}
              className="ios-headline text-white truncate"
            >
              {spyLabel || SECTION_TITLES[section]}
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
                triggerHaptic(10); playSoftTickSound();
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
        ref={mainRef}
        id="ma-main-scroll"
        data-testid="main-scroll"
        className="relative z-10 flex-1 min-w-0 min-h-0 overflow-y-auto overscroll-contain scroll-smooth pt-[114px] lg:pt-0 pb-ios-tabbar lg:pb-28 touch-pan-y"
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
        className={`ios-tab-bar ios-bottom-nav-fixed ma-dock lg:hidden ${dockShrunk ? 'ma-dock-shrunk' : ''}`}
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
                  triggerHaptic(10); playSoftTickSound();
                  setMoreOpen(false);
                  if (item.id === 'immersive') {
                    enterImmersive();
                  } else {
                    setSection(item.id);
                  }
                }}
                aria-current={active ? 'page' : undefined}
                className="relative flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 cursor-pointer theme-morph"
                style={{ color: active ? 'var(--env-accent-primary)' : 'var(--ios-label-tertiary)' }}
              >
                {active && (
                  <motion.span
                    layoutId="ma-tab-pill"
                    aria-hidden="true"
                    transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 36 }}
                    className="ma-nav-active absolute inset-x-1 inset-y-0.5 rounded-[12px]"
                  />
                )}
                <span className="relative z-10"><PremiumIcon icon={Icon} active={active} size="sm" /></span>
                <span className="ma-dock-label relative z-10 text-[10px] font-medium leading-none">{item.label}</span>
              </motion.button>
            );
          })}

          <motion.button
            type="button"
            whileTap={IOS_TAP_GESTURE}
            transition={IOS_SPRING_RELEASE}
            onClick={() => {
              triggerHaptic(10); playSoftTickSound();
              setMoreOpen(true);
            }}
            className="flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 cursor-pointer theme-morph"
            style={{ color: inMoreSection || moreOpen ? 'var(--env-accent-primary)' : 'var(--ios-label-tertiary)' }}
          >
            <PremiumIcon icon={MoreHorizontal} active={inMoreSection || moreOpen} size="sm" />
            <span className="ma-dock-label text-[10px] font-medium leading-none">More</span>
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
                    triggerHaptic(10); playSoftTickSound();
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

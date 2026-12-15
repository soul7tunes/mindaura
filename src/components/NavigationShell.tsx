import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'motion/react';
import {
  AudioWaveform,
  BookOpen,
  ChevronLeft,
  Clock,
  Home,
  MoreHorizontal,
  Music,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Square,
} from 'lucide-react';
import { t } from '../utils/i18n';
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
  { id: 'home', label: t('home'), icon: Home },
  { id: 'studio', label: t('studio'), icon: SlidersHorizontal },
  { id: 'immersive', label: t('immersive'), icon: Sparkles },
  { id: 'library', label: t('sounds'), icon: Music },
  { id: 'presets', label: 'Presets', icon: AudioWaveform },
  { id: 'sessions', label: 'Sessions', icon: Clock },
  { id: 'science', label: 'Science', icon: BookOpen },
  { id: 'settings', label: t('settings'), icon: Settings },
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
    setSection,
    goBack,
    canGoBack,
    setActiveSection,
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

  // Scroll-spy: IntersectionObserver on the continuous sections updates
  // the active nav item + "Now viewing" as the user scrolls Home→Settings.
  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const sections = Array.from(main.querySelectorAll<HTMLElement>('[data-ma-section]'));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = (entry.target as HTMLElement).dataset.maSection as AppSection | undefined;
            if (id) {
              setActiveSection(id);
              setSpyLabel(SECTION_TITLES[id]);
            }
          }
        }
      },
      { root: main, rootMargin: '-28% 0px -58% 0px', threshold: 0 },
    );
    sections.forEach((el) => { observer.observe(el); });
    return () => observer.disconnect();
  }, [setActiveSection]);

  // Nav tap = smooth-scroll to the section (instant under Reduced Motion).
  useEffect(() => {
    const onScrollTo = (e: Event) => {
      const id = (e as CustomEvent<AppSection>).detail;
      const main = mainRef.current;
      const el = main?.querySelector<HTMLElement>(`[data-ma-section="${id}"]`);
      if (!main || !el) return;
      // Direct jump (user): no scrolling through in-between pages.
      // Fade out, jump instantly, re-jump after lazy sections mount,
      // fade back in at the destination.
      const jump = () => {
        const target = main.querySelector<HTMLElement>(`[data-ma-section="${id}"]`);
        if (target) main.scrollTop = target.offsetTop - 8;
      };
      if (reduceMotion) { jump(); return; }
      main.style.transition = 'opacity 160ms ease';
      main.style.opacity = '0';
      window.setTimeout(() => {
        jump();
        window.setTimeout(() => {
          jump();
          main.style.opacity = '1';
          window.setTimeout(() => { main.style.transition = ''; }, 200);
        }, 280);
      }, 170);
    };
    window.addEventListener('ma:scroll-to-section', onScrollTo);
    return () => window.removeEventListener('ma:scroll-to-section', onScrollTo);
  }, [reduceMotion]);

  // Scroll-driven reveal: cards/sections fade-up as they enter the viewport.
  useEffect(() => {
    const main = mainRef.current;
    if (!main || reduceMotion) return;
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
    setup();
    const mutation = new MutationObserver(() => setup());
    mutation.observe(main, { childList: true, subtree: true });
    return () => { mutation.disconnect(); observer?.disconnect(); };
  }, [reduceMotion]);

  return (
    <div
      data-testid="app-shell"
      data-immersive="false" data-active-section={section}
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
              alt="MindAura logo"
              width={40}
              height={40}
              className="ma-logo-edge h-10 w-10 shrink-0 rounded-[12px] object-cover shadow-[0_4px_14px_rgba(2,32,71,0.35)] ring-1 ring-white/25"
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
                    setSection(item.id);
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
        style={{ paddingTop: 'max(10px, env(safe-area-inset-top, 10px))' }}
        className="fixed top-0 inset-x-0 z-30 lg:hidden pointer-events-none"
      >
        <motion.div
          style={{ opacity: headerGlassOpacity }}
          aria-hidden="true"
          className="ios-nav-header-blur absolute inset-0"
        />
        <div className="relative z-10 flex min-h-[48px] items-center justify-between px-4 pb-1.5 pointer-events-auto">
          <div className="flex items-center gap-2.5 min-w-0">
            {canGoBack && (
              <button type="button" aria-label="Back" onClick={() => { triggerHaptic(10); playSoftTickSound(); goBack(); }}
                className="ios-liquid-glass inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full cursor-pointer">
                <ChevronLeft className="h-6 w-6" strokeWidth={2.5} />
              </button>
            )}
            <img
              src={logoSrc}
              alt="MindAura logo"
              width={32}
              height={32}
              className="ma-logo-edge h-8 w-8 shrink-0 rounded-[10px] object-cover shadow-[0_3px_10px_rgba(2,32,71,0.35)] ring-1 ring-white/25"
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
        className="relative z-10 flex-1 min-w-0 min-h-0 overflow-y-auto overscroll-contain scroll-smooth pt-[76px] lg:pt-0 pb-ios-tabbar lg:pb-16 touch-pan-y"
        style={{ touchAction: 'pan-y pinch-zoom' }}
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
          paddingBottom: 'max(14px, env(safe-area-inset-bottom, 14px))',
        }}
        className={`ios-tab-bar ios-bottom-nav-fixed ma-dock lg:hidden ${dockShrunk ? 'ma-dock-shrunk' : ''}`}
      >
        <div className="grid grid-cols-5 h-[62px] items-center px-1 pt-1.5 pb-1">
          {MOBILE_PRIMARY_TABS.map((item) => {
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
                  setMoreOpen(false);
                  setSection(item.id);
                }}
                aria-current={active ? 'page' : undefined}
                className="relative flex min-h-[54px] min-w-[44px] flex-col items-center justify-center gap-0.5 cursor-pointer theme-morph"
                style={{ color: active ? 'var(--env-accent-primary)' : 'var(--ios-label-tertiary)' }}
              >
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
            className="flex min-h-[54px] min-w-[44px] flex-col items-center justify-center gap-0.5 cursor-pointer theme-morph"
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

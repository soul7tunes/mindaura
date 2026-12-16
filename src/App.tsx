import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HomeView } from './components/HomeView';
import { ImmersivePreview } from './components/ImmersivePreview';
import { NavigationShell } from './components/NavigationShell';
import { OfflineBanner } from './components/PWAInstallButton';
import type { AppSection } from './types/audio';

// Code-split heavy screens; each mounts only when near the viewport.
const ImmersiveView = lazy(() => import('./components/ImmersiveView').then((m) => ({ default: m.ImmersiveView })));
const PresetsView = lazy(() => import('./components/PresetsAndSessionsView').then((m) => ({ default: m.PresetsView })));
const SessionsView = lazy(() => import('./components/PresetsAndSessionsView').then((m) => ({ default: m.SessionsView })));
const ScienceCenterView = lazy(() => import('./components/ScienceCenterView').then((m) => ({ default: m.ScienceCenterView })));
const SettingsView = lazy(() => import('./components/SettingsView').then((m) => ({ default: m.SettingsView })));
const SoundLibraryView = lazy(() => import('./components/SoundLibraryView').then((m) => ({ default: m.SoundLibraryView })));
const StudioView = lazy(() => import('./components/StudioView').then((m) => ({ default: m.StudioView })));
import { StudioProvider, useStudio } from './context/StudioContext';

/** Lazy-mount a section when it approaches the viewport (IO, rootMargin). */
const LazySection: React.FC<{
  id: AppSection;
  label: string;
  eager?: boolean;
  active?: boolean;
  children: React.ReactNode;
}> = ({ id, label, eager, active = true, children }) => {
  const ref = useRef<HTMLElement | null>(null);
  const [mounted, setMounted] = useState(Boolean(eager));

  useEffect(() => {
    if (mounted) return;
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) setMounted(true);
      },
      { rootMargin: '1400px 0px', threshold: 0 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [mounted]);

  return (
    <section
      ref={ref}
      id={`ma-section-${id}`}
      data-ma-section={id}
      data-testid={`section-${id}`}
      aria-label={label}
      style={{ display: active ? undefined : 'none' }}
      className={''}
    >
      {mounted || active ? (
        <Suspense
          fallback={
            <div className="ma-skeleton-wrap" aria-hidden="true">
              <div className="ma-skeleton h-8 w-44" />
              <div className="ma-skeleton h-40 w-full" />
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="ma-skeleton h-32" />
                <div className="ma-skeleton h-32" />
              </div>
            </div>
          }
        >
          {children}
        </Suspense>
      ) : (
        <div className="ma-skeleton-wrap" aria-hidden="true">
          <h2 className="ios-title2 text-white/70">{label}</h2>
          <div className="ma-skeleton h-40 w-full" />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="ma-skeleton h-32" />
            <div className="ma-skeleton h-32" />
          </div>
        </div>
      )}
    </section>
  );
};

const ActiveViewport: React.FC = () => {
  const { isImmersive, setSection, section } = useStudio();
  const [, setVisited] = useState<AppSection[]>(['home']);
  useEffect(() => { document.title = section === 'home' ? 'MindAura' : `${section[0].toUpperCase()+section.slice(1)} — MindAura`; }, [section]);
  useEffect(() => { setVisited((v) => v.includes(section) ? v : [...v, section]); }, [section]);


  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const t = window.setTimeout(() => setSection('studio'), 350);
      return () => window.clearTimeout(t);
    }
  }, [setSection]);

  return (
    <>
      <NavigationShell>
        {/* Continuous one-page scroll: Home → Settings, no tap needed. */}
        <LazySection active={section === 'home'} id="home" label="Home" eager>
          <HomeView />
        </LazySection>
        <LazySection active={section === 'studio'} id="studio" label="Studio">
          <StudioView />
        </LazySection>
        <LazySection active={section === 'immersive'} id="immersive" label="Immersive" eager>
          <ImmersivePreview />
        </LazySection>
        <LazySection active={section === 'library'} id="library" label="Sound Library">
          <SoundLibraryView />
        </LazySection>
        <LazySection active={section === 'presets'} id="presets" label="Presets">
          <PresetsView />
        </LazySection>
        <LazySection active={section === 'sessions'} id="sessions" label="Sessions">
          <SessionsView />
        </LazySection>
        <LazySection active={section === 'science'} id="science" label="Science Center">
          <ScienceCenterView />
        </LazySection>
        <LazySection active={section === 'settings'} id="settings" label="Settings">
          <SettingsView />
        </LazySection>
        <OfflineBanner />
      </NavigationShell>

      {/* Immersive fullscreen overlay: shell stays mounted underneath,
          so exit returns to the exact scroll position. */}
      <AnimatePresence>
        {isImmersive && (
          <motion.div
            key="immersive-overlay"
            data-testid="immersive-shell"
            data-immersive="true"
            initial={{ opacity: 0, scale: 0.99 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="immersive-dark fixed inset-0 z-[10000] h-[100dvh] w-full overflow-hidden bg-[#050507] text-white"
          >
            <Suspense fallback={null}>
              <ImmersiveView />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default function App() {
  return (
    <StudioProvider>
      <ActiveViewport />
    </StudioProvider>
  );
}

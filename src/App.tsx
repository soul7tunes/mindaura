import React, { Suspense, lazy, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HomeView } from './components/HomeView';
import { NavigationShell } from './components/NavigationShell';
import { OfflineBanner } from './components/PWAInstallButton';

// Code-split non-home screens so first load ships only Home + shell.
const ImmersiveView = lazy(() => import('./components/ImmersiveView').then((m) => ({ default: m.ImmersiveView })));
const PresetsView = lazy(() => import('./components/PresetsAndSessionsView').then((m) => ({ default: m.PresetsView })));
const SessionsView = lazy(() => import('./components/PresetsAndSessionsView').then((m) => ({ default: m.SessionsView })));
const ScienceCenterView = lazy(() => import('./components/ScienceCenterView').then((m) => ({ default: m.ScienceCenterView })));
const SettingsView = lazy(() => import('./components/SettingsView').then((m) => ({ default: m.SettingsView })));
const SoundLibraryView = lazy(() => import('./components/SoundLibraryView').then((m) => ({ default: m.SoundLibraryView })));
const StudioView = lazy(() => import('./components/StudioView').then((m) => ({ default: m.StudioView })));
import { StudioProvider, useStudio } from './context/StudioContext';

const ActiveViewport: React.FC = () => {
  const { section, isImmersive, setSection } = useStudio();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setSection('studio');
    }
  }, [setSection]);

  return (
    <NavigationShell>
      <AnimatePresence mode="wait">
        {isImmersive ? (
          <motion.div
            key="immersive-page"
            initial={{ opacity: 0, scale: 0.99 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            <Suspense fallback={null}><ImmersiveView /></Suspense>
          </motion.div>
        ) : (
          <motion.div
            key={section}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            {section === 'home' && <HomeView />}
            {section === 'studio' && <Suspense fallback={null}><StudioView /></Suspense>}
            {section === 'library' && <Suspense fallback={null}><SoundLibraryView /></Suspense>}
            {section === 'presets' && <Suspense fallback={null}><PresetsView /></Suspense>}
            {section === 'sessions' && <Suspense fallback={null}><SessionsView /></Suspense>}
            {section === 'science' && <Suspense fallback={null}><ScienceCenterView /></Suspense>}
            {section === 'settings' && <Suspense fallback={null}><SettingsView /></Suspense>}
          </motion.div>
        )}
      </AnimatePresence>
      <OfflineBanner />
    </NavigationShell>
  );
};

export default function App() {
  return (
    <StudioProvider>
      <ActiveViewport />
    </StudioProvider>
  );
}

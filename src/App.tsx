import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HomeView } from './components/HomeView';
import { ImmersiveView } from './components/ImmersiveView';
import { NavigationShell } from './components/NavigationShell';
import { PresetsView, SessionsView } from './components/PresetsAndSessionsView';
import { OfflineBanner } from './components/PWAInstallButton';
import { ScienceCenterView } from './components/ScienceCenterView';
import { SettingsView } from './components/SettingsView';
import { SoundLibraryView } from './components/SoundLibraryView';
import { StudioView } from './components/StudioView';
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
            <ImmersiveView />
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
            {section === 'studio' && <StudioView />}
            {section === 'library' && <SoundLibraryView />}
            {section === 'presets' && <PresetsView />}
            {section === 'sessions' && <SessionsView />}
            {section === 'science' && <ScienceCenterView />}
            {section === 'settings' && <SettingsView />}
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

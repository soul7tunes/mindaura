import React, { useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWA';
import { IOSBottomSheet, IOSButton } from './ios/IOSSpringControls';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <IOSButton
        variant="tinted"
        size={compact ? 'sm' : 'md'}
        onClick={install}
        className="whitespace-nowrap shrink-0"
      >
        <Download className="h-[17px] w-[17px]" strokeWidth={1.9} />
        <span>Install App</span>
      </IOSButton>
    );
  }

  if (isIOS) {
    return (
      <>
        <IOSButton
          variant="secondary"
          size={compact ? 'sm' : 'md'}
          onClick={() => setShowIOSGuide(true)}
          className="whitespace-nowrap shrink-0"
        >
          <Download className="h-[17px] w-[17px]" strokeWidth={1.9} />
          <span>Install on iOS</span>
        </IOSButton>

        <IOSBottomSheet
          open={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          title="Install MindAura"
        >
          <ol className="mt-3 space-y-3 ios-subhead text-white/85">
            <li className="rounded-[10px] bg-[#1C1C20] border border-white/10 px-3.5 py-3">
              1. Tap the Share icon in the Safari toolbar.
            </li>
            <li className="rounded-[10px] bg-[#1C1C20] border border-white/10 px-3.5 py-3">
              2. Scroll down and select Add to Home Screen.
            </li>
            <li className="rounded-[10px] bg-[#1C1C20] border border-white/10 px-3.5 py-3">
              3. Launch MindAura offline directly from your Home Screen.
            </li>
          </ol>
          <div className="mt-4">
            <IOSButton variant="primary" fullWidth onClick={() => setShowIOSGuide(false)}>
              Got It
            </IOSButton>
          </div>
        </IOSBottomSheet>
      </>
    );
  }

  return null;
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      style={{ bottom: 'calc(80px + max(20px, env(safe-area-inset-bottom, 20px)))' }}
      className="fixed left-4 z-[9998] flex items-center gap-2 rounded-[11px] ios-liquid-glass px-3.5 py-2 ios-caption text-[#FF9F0A] lg:!bottom-5"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>Offline Mode · Local Audio Active</span>
    </div>
  );
};

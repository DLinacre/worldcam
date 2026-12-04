'use client';

import { useEffect } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PwaRegistrarProps {
  onInstallPromptAvailable: (evt: BeforeInstallPromptEvent | null) => void;
  onOnlineChange: (online: boolean) => void;
}

export function PwaRegistrar({
  onInstallPromptAvailable,
  onOnlineChange,
}: PwaRegistrarProps) {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    onOnlineChange(window.navigator.onLine);

    const handleOnline = () => onOnlineChange(true);
    const handleOffline = () => onOnlineChange(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      onInstallPromptAvailable(e as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      onInstallPromptAvailable(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        // Non-fatal in restricted preview environments
      });
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, [onInstallPromptAvailable, onOnlineChange]);

  return null;
}

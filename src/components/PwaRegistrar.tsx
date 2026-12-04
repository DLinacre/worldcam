'use client';

import { useEffect } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PwaRegistrarProps {
  onInstallPromptAvailable: (evt: BeforeInstallPromptEvent | null) => void;
  onOnlineChange: (online: boolean) => void;
  onUpdateAvailable?: () => void;
}

export function PwaRegistrar({
  onInstallPromptAvailable,
  onOnlineChange,
  onUpdateAvailable,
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

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'WORLDCAM_SW_UPDATED') {
        onUpdateAvailable?.();
      }
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((reg) => {
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                onUpdateAvailable?.();
              }
            });
          });
        })
        .catch(() => {
          // Non-fatal in restricted preview environments
        });
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
    };
  }, [onInstallPromptAvailable, onOnlineChange, onUpdateAvailable]);

  return null;
}

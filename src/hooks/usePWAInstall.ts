import { useCallback, useEffect, useMemo, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type InstallPlatformHint =
  | 'chromium-desktop'
  | 'chromium-android'
  | 'safari-mac'
  | 'safari-ios'
  | 'firefox'
  | 'other';

function detectInstallPlatform(): {
  platformHint: InstallPlatformHint;
  osLabel: string;
  suggestedDeviceType: 'Desktop' | 'Laptop' | 'Other';
  defaultDeviceName: string;
} {
  if (typeof navigator === 'undefined') {
    return {
      platformHint: 'other',
      osLabel: 'Computer',
      suggestedDeviceType: 'Desktop',
      defaultDeviceName: 'Home Computer',
    };
  }

  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  const isMac = /Macintosh|Mac OS X/i.test(ua) && !isIOS;
  const isWindows = /Windows NT/i.test(ua);
  const isLinux = /Linux/i.test(ua) && !isAndroid;
  const isFirefox = /Firefox/i.test(ua) && !/Seamonkey/i.test(ua);
  const isSafariOnly = /Safari/i.test(ua) && !/Chrome|Chromium|Edg|CriOS|FxiOS/i.test(ua);

  let platformHint: InstallPlatformHint = 'chromium-desktop';
  if (isIOS) platformHint = 'safari-ios';
  else if (isFirefox) platformHint = 'firefox';
  else if (isMac && isSafariOnly) platformHint = 'safari-mac';
  else if (isAndroid) platformHint = 'chromium-android';
  else if (isWindows || isMac || isLinux) platformHint = 'chromium-desktop';
  else platformHint = 'other';

  const osLabel = isWindows
    ? 'Windows'
    : isMac
    ? 'Mac'
    : isLinux
    ? 'Linux / Chromebook'
    : isIOS
    ? 'iPad / iPhone'
    : isAndroid
    ? 'Android'
    : 'Computer';

  const suggestedDeviceType: 'Desktop' | 'Laptop' | 'Other' = isIOS || isAndroid
    ? 'Other'
    : isMac
    ? 'Laptop'
    : 'Desktop';

  const defaultDeviceName = isWindows
    ? 'Home Windows PC'
    : isMac
    ? 'Family Mac'
    : isIOS
    ? 'Family iPad'
    : isAndroid
    ? 'Family Tablet'
    : 'Home Desktop';

  return { platformHint, osLabel, suggestedDeviceType, defaultDeviceName };
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const standaloneMatch = window.matchMedia?.('(display-mode: standalone)').matches;
    const iosStandalone = Boolean(
      (window.navigator as Navigator & { standalone?: boolean }).standalone
    );
    return Boolean(standaloneMatch || iosStandalone);
  });
  const [installing, setInstalling] = useState(false);

  const platformInfo = useMemo(() => detectInstallPlatform(), []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)');
    const handleDisplayModeChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) setIsInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery?.addEventListener?.('change', handleDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery?.removeEventListener?.('change', handleDisplayModeChange);
    };
  }, []);

  const triggerInstallPrompt = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferredPrompt) return 'unavailable';
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
      return choice.outcome;
    } finally {
      setInstalling(false);
    }
  }, [deferredPrompt]);

  return {
    canNativeInstall: Boolean(deferredPrompt) && !isInstalled,
    isInstalled,
    installing,
    triggerInstallPrompt,
    ...platformInfo,
  };
}

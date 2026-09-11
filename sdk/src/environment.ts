// Captures lightweight browser environment metadata

import type { EnvironmentInfo } from '@ctrlplus/shared';

export function captureEnvironment(appVersion: string): EnvironmentInfo {
  // Safe defaults for non-browser environments (SSR, tests)
  const isBrowser = typeof window !== 'undefined';

  return {
    userAgent: isBrowser ? navigator.userAgent : 'unknown',
    platform: isBrowser ? navigator.platform : 'unknown',
    appVersion,
    url: isBrowser ? window.location.href : 'unknown',
    referrer: isBrowser ? document.referrer : 'unknown',
    screenWidth: isBrowser ? window.screen.width : 0,
    screenHeight: isBrowser ? window.screen.height : 0,
    language: isBrowser ? navigator.language : 'unknown',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

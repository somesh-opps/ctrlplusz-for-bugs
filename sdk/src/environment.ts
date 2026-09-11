// Captures lightweight browser environment metadata

import type { EnvironmentInfo } from '@ctrlplus/shared';

export function captureEnvironment(appVersion: string): EnvironmentInfo {
  if (typeof window === 'undefined') {
    return {
      userAgent: 'unknown',
      platform: 'unknown',
      appVersion,
      url: 'unknown',
      referrer: '',
      screenWidth: 0,
      screenHeight: 0,
      language: 'unknown',
      timezone: 'UTC',
    };
  }

  let timezone = 'UTC';
  try {
    if (typeof Intl !== 'undefined') {
      timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    }
  } catch {
    // safe fallback
  }

  let url = 'unknown';
  try {
    url = window.location.href || 'unknown';
  } catch {
    // safe fallback
  }

  let referrer = '';
  try {
    referrer = document.referrer || '';
  } catch {
    // safe fallback
  }

  return {
    userAgent: navigator?.userAgent || 'unknown',
    platform: (navigator as any)?.userAgentData?.platform || navigator?.platform || 'unknown',
    appVersion,
    url,
    referrer,
    screenWidth: window.innerWidth || 0,
    screenHeight: window.innerHeight || 0,
    language: navigator?.language || 'unknown',
    timezone,
  };
}

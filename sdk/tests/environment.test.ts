import { describe, it, expect, vi, afterEach } from 'vitest';
import { captureEnvironment } from '../src/environment.js';

describe('captureEnvironment', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('safely handles non-browser (undefined window) environments', () => {
    vi.stubGlobal('window', undefined);

    const info = captureEnvironment('1.0.0');

    expect(info).toEqual({
      userAgent: 'unknown',
      platform: 'unknown',
      appVersion: '1.0.0',
      url: 'unknown',
      referrer: '',
      screenWidth: 0,
      screenHeight: 0,
      language: 'unknown',
      timezone: 'UTC',
    });
  });

  it('collects standard browser metadata', () => {
    const info = captureEnvironment('2.5.1');

    expect(info.appVersion).toBe('2.5.1');
    expect(info.url).toBe(window.location.href);
    expect(info.screenWidth).toBe(window.innerWidth);
    expect(info.screenHeight).toBe(window.innerHeight);
  });

  it('safely falls back when optional properties are missing', () => {
    // Simulate a restricted environment
    vi.stubGlobal('navigator', {
      userAgent: undefined,
      platform: undefined,
      language: undefined,
    });

    // Simulate missing Intl
    vi.stubGlobal('Intl', undefined);

    const info = captureEnvironment('1.0.0');

    expect(info.userAgent).toBe('unknown');
    expect(info.platform).toBe('unknown');
    expect(info.language).toBe('unknown');
    expect(info.timezone).toBe('UTC');
  });

  it('avoids crashing when window.location throws (e.g. cross-origin issues)', () => {
    vi.stubGlobal('window', {
      ...window,
      get location() {
        throw new Error('SecurityError: Blocked a frame');
      },
      innerWidth: 1024,
      innerHeight: 768,
    });

    const info = captureEnvironment('1.0.0');
    expect(info.url).toBe('unknown');
    expect(info.screenWidth).toBe(1024);
  });

  it('reads userAgentData.platform if available (modern chromium)', () => {
    vi.stubGlobal('navigator', {
      userAgentData: { platform: 'macOS' },
      platform: 'MacIntel',
    });

    const info = captureEnvironment('1.0.0');
    expect(info.platform).toBe('macOS');
  });
});

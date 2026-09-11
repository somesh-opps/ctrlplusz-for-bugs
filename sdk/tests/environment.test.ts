import { describe, it, expect } from 'vitest';
import { captureEnvironment } from '../src/environment.js';

describe('captureEnvironment', () => {
  it('returns an EnvironmentInfo shaped object', () => {
    const env = captureEnvironment('2.0.0');
    expect(typeof env.userAgent).toBe('string');
    expect(typeof env.platform).toBe('string');
    expect(env.appVersion).toBe('2.0.0');
    expect(typeof env.url).toBe('string');
    expect(typeof env.screenWidth).toBe('number');
    expect(typeof env.screenHeight).toBe('number');
    expect(typeof env.language).toBe('string');
    expect(typeof env.timezone).toBe('string');
  });

  it('captures appVersion correctly', () => {
    expect(captureEnvironment('1.2.3').appVersion).toBe('1.2.3');
    expect(captureEnvironment('0.0.1').appVersion).toBe('0.0.1');
  });
});

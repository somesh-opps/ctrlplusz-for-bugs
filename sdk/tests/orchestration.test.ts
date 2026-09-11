import { describe, it, expect, vi, afterEach } from 'vitest';
import { BugReplay } from '../src/index.js';

function mockFetch(impl: any) {
  const spy = vi.spyOn(globalThis, 'fetch');
  if (impl) spy.mockImplementation(impl);
  return spy;
}

describe('BugReplay — capsule orchestration', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('constructs a complete BugCapsule honoring the exact shared contract', async () => {
    let capturedBody: string | null = null;
    mockFetch(
      vi.fn().mockImplementation(async (url: any, init?: any) => {
        capturedBody = init?.body || null;
        return Promise.resolve(new Response('{"ok":true}', { status: 200 }));
      })
    );

    const sdk = new BugReplay({
      endpoint: 'http://localhost:3000/api',
      apiKey: 'test-key',
      appVersion: '1.2.3',
    });

    // Setup rich data for the capsule
    sdk.captureState(() => ({ user: 'Alice', theme: 'dark', password: 'secret-password' }));

    sdk.init();
    sdk.track('user-action', { action: 'clicked_button' });

    // Fake a network request to populate network monitor
    try {
      await fetch('/fake-api');
    } catch {}

    // Trigger orchestration
    await (sdk as any).handleError({
      name: 'Error',
      message: 'Production Crash',
      stack: 'Error: Production Crash\n  at main.js',
    });

    expect(capturedBody).not.toBeNull();

    const capsule = JSON.parse(capturedBody!);

    console.log('--- EXAMPLE CAPSULE START ---');
    console.log(JSON.stringify(capsule, null, 2));
    console.log('--- EXAMPLE CAPSULE END ---');

    // Verify exact contract requirements
    expect(capsule.id).toBeTypeOf('string');
    expect(capsule.source).toBe('production'); // REQUIRED
    expect(capsule.status).toBe('detected'); // REQUIRED
    expect(capsule.createdAt).toBeTypeOf('number');
    expect(capsule.sessionId).toBeTypeOf('string');

    // Verify Error
    expect(capsule.error.name).toBe('Error');
    expect(capsule.error.message).toBe('Production Crash');

    // Verify Events
    expect(Array.isArray(capsule.events)).toBe(true);
    expect(capsule.events.length).toBeGreaterThan(0);
    const customEvent = capsule.events.find(
      (e: any) => e.type === 'custom' && e.data.eventType === 'user-action'
    );
    expect(customEvent.data.action).toBe('clicked_button');

    // Verify State & Sanitization
    expect(capsule.state).toBeDefined();
    expect(capsule.state.user).toBe('Alice');
    expect(capsule.state.password).toBe('[REDACTED]'); // Must be sanitized

    // Verify Network
    expect(Array.isArray(capsule.network)).toBe(true);

    // Verify Environment
    expect(capsule.environment).toBeDefined();
    expect(capsule.environment.appVersion).toBe('1.2.3');
  });

  it('safely handles subsystem failures without crashing capsule creation', async () => {
    let capturedBody: string | null = null;
    mockFetch(
      vi.fn().mockImplementation(async (url: any, init?: any) => {
        capturedBody = init?.body || null;
        return Promise.resolve(new Response('{"ok":true}', { status: 200 }));
      })
    );

    const sdk = new BugReplay({
      endpoint: 'http://localhost:3000/api',
      apiKey: 'test-key',
      appVersion: '1.2.3',
    });

    // Force a subsystem to throw
    vi.spyOn((sdk as any).recorder, 'getEvents').mockImplementation(() => {
      throw new Error('Recorder crashed');
    });

    // Trigger orchestration
    await (sdk as any).handleError({ name: 'Error', message: 'Test Subsystem Crash' });

    expect(capturedBody).not.toBeNull();
    const capsule = JSON.parse(capturedBody!);

    // Subsystem crashed, but capsule STILL successfully sent!
    expect(capsule.id).toBeDefined();
    expect(capsule.error.message).toBe('Test Subsystem Crash');
    // Events should be empty array due to fallback
    expect(capsule.events).toEqual([]);
  });
});

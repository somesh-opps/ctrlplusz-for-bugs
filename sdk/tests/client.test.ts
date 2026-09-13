import { describe, it, expect, vi, afterEach } from 'vitest';
import { ApiClient } from '../src/client.js';
import type { BugCapsule } from '@ctrlplus/shared';

function mockFetch(impl: any) {
  const spy = vi.spyOn(globalThis, 'fetch');
  if (impl) spy.mockImplementation(impl);
  return spy;
}

const DUMMY_CAPSULE = {
  id: 'test-id',
  source: 'production',
  status: 'detected',
  createdAt: 1234567890,
  timestamp: 1234567890,
  sessionId: 'test-session',
  error: { name: 'Error', message: 'test' },
  events: [],
  state: null,
  network: [],
  environment: {} as any,
} as BugCapsule;

describe('ApiClient', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('successful request includes correct headers, JSON body, and API key', async () => {
    let capturedUrl: string | URL | Request = '';
    let capturedOptions: RequestInit | undefined;

    mockFetch(
      vi.fn().mockImplementation(async (url, init) => {
        capturedUrl = url;
        capturedOptions = init;
        return Promise.resolve(new Response('{"ok":true}', { status: 200 }));
      })
    );

    const client = new ApiClient({
      endpoint: 'http://localhost:3000/api',
      apiKey: 'secret-api-key',
      debug: false,
    });

    await client.send(DUMMY_CAPSULE);

    expect(capturedUrl).toBe('http://localhost:3000/api/capsules');
    expect(capturedOptions?.method).toBe('POST');

    const headers = capturedOptions?.headers as Record<string, string>;
    expect(headers['Content-Type']).toBe('application/json');
    expect(headers['x-api-key']).toBe('secret-api-key');

    expect(capturedOptions?.body).toBe(JSON.stringify(DUMMY_CAPSULE));
  });

  it('handles endpoint with trailing slash correctly', async () => {
    let capturedUrl: string | URL | Request = '';
    mockFetch(
      vi.fn().mockImplementation(async (url) => {
        capturedUrl = url;
        return Promise.resolve(new Response('{"ok":true}', { status: 200 }));
      })
    );

    const client = new ApiClient({
      endpoint: 'http://localhost:3000/api/',
      apiKey: 'test-key',
      debug: false,
    });

    await client.send(DUMMY_CAPSULE);
    expect(capturedUrl).toBe('http://localhost:3000/api/capsules');
  });

  it('handles endpoint without trailing slash correctly', async () => {
    let capturedUrl: string | URL | Request = '';
    mockFetch(
      vi.fn().mockImplementation(async (url) => {
        capturedUrl = url;
        return Promise.resolve(new Response('{"ok":true}', { status: 200 }));
      })
    );

    const client = new ApiClient({
      endpoint: 'http://localhost:3000/api',
      apiKey: 'test-key',
      debug: false,
    });

    await client.send(DUMMY_CAPSULE);
    expect(capturedUrl).toBe('http://localhost:3000/api/capsules');
  });

  it('safely handles 4xx response without throwing', async () => {
    const fetchSpy = mockFetch(
      vi.fn().mockResolvedValue(new Response('Bad Request', { status: 400 }))
    );

    const client = new ApiClient({ endpoint: '/api', apiKey: 'test', debug: false });

    // Should not throw
    await expect(client.send(DUMMY_CAPSULE)).resolves.not.toThrow();
    expect(fetchSpy).toHaveBeenCalled();
  });

  it('safely handles 5xx response without throwing', async () => {
    const fetchSpy = mockFetch(
      vi.fn().mockResolvedValue(new Response('Internal Server Error', { status: 500 }))
    );

    const client = new ApiClient({ endpoint: '/api', apiKey: 'test', debug: false });

    // Should not throw
    await expect(client.send(DUMMY_CAPSULE)).resolves.not.toThrow();
    expect(fetchSpy).toHaveBeenCalled();
  });

  it('safely handles complete network failures without throwing', async () => {
    const fetchSpy = mockFetch(vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    const client = new ApiClient({ endpoint: '/api', apiKey: 'test', debug: false });

    // Should not throw
    await expect(client.send(DUMMY_CAPSULE)).resolves.not.toThrow();
    expect(fetchSpy).toHaveBeenCalled();
  });

  it('never logs API keys (verifies debug mode)', async () => {
    const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    mockFetch(vi.fn().mockRejectedValue(new Error('Network error')));

    const client = new ApiClient({
      endpoint: 'http://localhost/api',
      apiKey: 'SUPERSENSITIVEKEY123',
      debug: true,
    });

    await client.send(DUMMY_CAPSULE);

    const allLogs = [...consoleLogSpy.mock.calls.flat(), ...consoleWarnSpy.mock.calls.flat()].join(
      ' '
    );

    expect(allLogs).not.toContain('SUPERSENSITIVEKEY123');

    consoleLogSpy.mockRestore();
    consoleWarnSpy.mockRestore();
  });
});

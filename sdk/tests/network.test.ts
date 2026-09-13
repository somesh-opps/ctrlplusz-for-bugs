import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NetworkMonitor } from '../src/network.js';
import type { NetworkEntry } from '@ctrlplus/shared';

describe('NetworkMonitor', () => {
  let monitor: NetworkMonitor;
  let getSessionIdMock: any;
  let originalFetch: typeof window.fetch;
  const SESSION = 'test-session-id';

  beforeEach(() => {
    getSessionIdMock = vi.fn().mockReturnValue(SESSION);
    monitor = new NetworkMonitor(getSessionIdMock);

    // Polyfill a basic window.fetch mock
    originalFetch = vi.fn().mockResolvedValue(new Response('{"ok":true}', { status: 200 }));
    (window as any).fetch = originalFetch;
  });

  afterEach(() => {
    monitor.restore();
    vi.restoreAllMocks();
  });

  it('records a successful request', async () => {
    monitor.instrument();

    const res = await window.fetch('https://api.example.com/data', { method: 'POST' });
    expect(res.status).toBe(200);

    const entries = monitor.getEntries();
    expect(entries).toHaveLength(1);

    const entry = entries[0];
    expect(entry.method).toBe('POST');
    expect(entry.url).toBe('https://api.example.com/data');
    expect(entry.status).toBe(200);
    expect(typeof entry.duration).toBe('number');
    expect(typeof entry.timestamp).toBe('number');
    expect(entry.sessionId).toBe(SESSION);
  });

  it('records a failed HTTP response (e.g. 404)', async () => {
    (window as any).fetch = vi.fn().mockResolvedValue(new Response('Not Found', { status: 404 }));
    monitor.instrument();

    const res = await window.fetch('/missing-image.png');
    expect(res.status).toBe(404);

    const entries = monitor.getEntries();
    expect(entries).toHaveLength(1);
    expect(entries[0].status).toBe(404);
  });

  it('records thrown network failures with a null status and still throws', async () => {
    const error = new TypeError('Failed to fetch');
    (window as any).fetch = vi.fn().mockRejectedValue(error);
    monitor.instrument();

    await expect(window.fetch('/offline-endpoint')).rejects.toThrow('Failed to fetch');

    const entries = monitor.getEntries();
    expect(entries).toHaveLength(1);
    expect(entries[0].status).toBeNull();
    expect(entries[0].url).toBe('/offline-endpoint');
  });

  it('normalizes the HTTP method to uppercase consistently', async () => {
    monitor.instrument();

    await window.fetch('/test', { method: 'put' });
    await window.fetch('/test2', { method: 'DELETE' });

    const entries = monitor.getEntries();
    expect(entries[0].method).toBe('PUT');
    expect(entries[1].method).toBe('DELETE');
  });

  it('does not capture request or response bodies or headers', async () => {
    monitor.instrument();

    await window.fetch('/api/login', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer super-secret-token',
      },
      body: JSON.stringify({ password: 'my-password' }),
    });

    const entries = monitor.getEntries();
    expect(entries).toHaveLength(1);
    const entry = entries[0] as any; // Cast to check for absent properties
    expect(entry.body).toBeUndefined();
    expect(entry.headers).toBeUndefined();
    expect(entry.reqBody).toBeUndefined();
  });

  it('prevents double initialization and duplicate entries', async () => {
    monitor.instrument();
    monitor.instrument(); // 2nd call

    await window.fetch('/test');

    expect(monitor.getEntries()).toHaveLength(1); // Should only have recorded once
  });

  it('returns the exact original Response object', async () => {
    const mockResponse = new Response('test', { status: 201 });
    (window as any).fetch = vi.fn().mockResolvedValue(mockResponse);
    monitor.instrument();

    const res = await window.fetch('/test');
    expect(res).toBe(mockResponse); // Strict equality check
  });
});
